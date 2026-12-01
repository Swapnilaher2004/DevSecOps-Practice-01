require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('./db');
const { requireAuth } = require('./auth');

const app = express();
const port = Number(process.env.PORT) || 4000;

if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET must be set.');
app.use(cors({ origin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '20kb' }));

function validEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 255;
}

function issueToken(user) {
  return jwt.sign({ name: user.name, email: user.email }, process.env.JWT_SECRET, {
    subject: String(user.id), expiresIn: '7d',
  });
}

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

app.post('/api/auth/register', async (req, res, next) => {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = req.body.password;
    if (name.length < 2 || name.length > 80) return res.status(400).json({ error: 'Name must be between 2 and 80 characters.' });
    if (!validEmail(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
    if (typeof password !== 'string' || password.length < 8 || password.length > 72) {
      return res.status(400).json({ error: 'Password must be between 8 and 72 characters.' });
    }
    const passwordHash = await bcrypt.hash(password, 12);
    const { rows } = await pool.query(
      'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, name, email',
      [name, email, passwordHash],
    );
    const user = rows[0];
    return res.status(201).json({ token: issueToken(user), user });
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ error: 'An account with this email already exists.' });
    return next(error);
  }
});

app.post('/api/auth/login', async (req, res, next) => {
  try {
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = req.body.password;
    if (!validEmail(email) || typeof password !== 'string' || password.length > 72) {
      return res.status(400).json({ error: 'Enter a valid email and password.' });
    }
    const { rows } = await pool.query('SELECT id, name, email, password_hash FROM users WHERE email = $1', [email]);
    if (!rows[0] || !(await bcrypt.compare(password, rows[0].password_hash))) {
      return res.status(401).json({ error: 'Email or password is incorrect.' });
    }
    const { id, name, email: userEmail } = rows[0];
    const user = { id, name, email: userEmail };
    return res.json({ token: issueToken(user), user });
  } catch (error) { return next(error); }
});

app.get('/api/tasks', requireAuth, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      'SELECT id, title, description, completed, created_at, updated_at FROM tasks WHERE user_id = $1 ORDER BY created_at DESC',
      [req.user.id],
    );
    return res.json(rows);
  } catch (error) { return next(error); }
});

app.post('/api/tasks', requireAuth, async (req, res, next) => {
  try {
    const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
    const description = typeof req.body.description === 'string' ? req.body.description.trim() : '';
    if (!title || title.length > 160) return res.status(400).json({ error: 'Task title is required and must be 160 characters or fewer.' });
    if (description.length > 1000) return res.status(400).json({ error: 'Description must be 1000 characters or fewer.' });
    const { rows } = await pool.query(
      'INSERT INTO tasks (user_id, title, description) VALUES ($1, $2, $3) RETURNING id, title, description, completed, created_at, updated_at',
      [req.user.id, title, description],
    );
    return res.status(201).json(rows[0]);
  } catch (error) { return next(error); }
});

app.patch('/api/tasks/:id', requireAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid task id.' });
    const fields = [];
    const values = [id, req.user.id];
    if (Object.hasOwn(req.body, 'title')) {
      const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
      if (!title || title.length > 160) return res.status(400).json({ error: 'Task title is required and must be 160 characters or fewer.' });
      values.push(title); fields.push(`title = $${values.length}`);
    }
    if (Object.hasOwn(req.body, 'description')) {
      const description = typeof req.body.description === 'string' ? req.body.description.trim() : null;
      if (description === null || description.length > 1000) return res.status(400).json({ error: 'Description must be 1000 characters or fewer.' });
      values.push(description); fields.push(`description = $${values.length}`);
    }
    if (Object.hasOwn(req.body, 'completed')) {
      if (typeof req.body.completed !== 'boolean') return res.status(400).json({ error: 'Completed must be true or false.' });
      values.push(req.body.completed); fields.push(`completed = $${values.length}`);
    }
    if (!fields.length) return res.status(400).json({ error: 'Add a title, description, or completed value to update.' });
    fields.push('updated_at = NOW()');
    const { rows } = await pool.query(
      `UPDATE tasks SET ${fields.join(', ')} WHERE id = $1 AND user_id = $2 RETURNING id, title, description, completed, created_at, updated_at`,
      values,
    );
    if (!rows[0]) return res.status(404).json({ error: 'Task not found.' });
    return res.json(rows[0]);
  } catch (error) { return next(error); }
});

app.delete('/api/tasks/:id', requireAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid task id.' });
    const result = await pool.query('DELETE FROM tasks WHERE id = $1 AND user_id = $2', [id, req.user.id]);
    if (!result.rowCount) return res.status(404).json({ error: 'Task not found.' });
    return res.status(204).end();
  } catch (error) { return next(error); }
});

app.use((error, _req, res, _next) => {
  console.error(error);
  return res.status(500).json({ error: 'Something went wrong. Please try again.' });
});

app.listen(port, () => console.log(`Task Manager API listening on port ${port}`));
