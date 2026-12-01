# Daymark Task Manager

A small three tier task management app built with React and Vite, Node.js and Express, and PostgreSQL. Each account has its own private task list. The project is intentionally kept straightforward for hands-on DevSecOps practice.

## Project structure

```text
Three-Tier-Application/
├── backend/          # Express REST API, authentication, and task routes
├── database/         # PostgreSQL schema
├── frontend/         # React + Vite single-page application
├── .env.example      # Docker Compose settings template
└── docker-compose.yml
```

## Run with Docker Compose

Requirements: Docker Desktop with Docker Compose.

1. Copy `.env.example` to `.env` in the project root. Change the sample database password and JWT secret for your local environment.
2. Start the application from the project root:

   ```sh
   docker compose up --build
   ```

3. Open [http://localhost:5173](http://localhost:5173). The REST API is at `http://localhost:4000/api` and its health endpoint is `http://localhost:4000/api/health`.
4. Register an account and start adding tasks.
5. Stop the services with `Ctrl+C`, or run `docker compose down`. To also remove the local database data, run `docker compose down -v`.

Compose waits for PostgreSQL to pass its health check before starting the API, and waits for the API health check before starting the frontend.

## Run locally without Docker

You need Node.js 20 or newer and a running PostgreSQL 16 database.

1. Create a database and user, then apply the schema:

   ```sh
   psql -U postgres -c "CREATE USER taskapp WITH PASSWORD 'taskapp-local-password';"
   psql -U postgres -c "CREATE DATABASE taskapp OWNER taskapp;"
   psql -U taskapp -d taskapp -f database/init.sql
   ```

2. In `backend`, copy `.env.example` to `.env` and set `DATABASE_URL` to match your PostgreSQL settings and `JWT_SECRET` to a long random value.

   ```sh
   cd backend
   npm install
   npm run dev
   ```

3. In a second terminal, set up and start the frontend:

   ```sh
   cd frontend
   npm install
   npm run dev
   ```

4. Open the Vite URL shown in the terminal (usually [http://localhost:5173](http://localhost:5173)). The frontend calls the API at `http://localhost:4000/api` by default. To change that, set `VITE_API_URL` in `frontend/.env` before starting Vite.

## REST API

All task endpoints require `Authorization: Bearer <token>`.

| Method | Path | Description |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Create an account and receive a token |
| `POST` | `/api/auth/login` | Sign in and receive a token |
| `GET` | `/api/tasks` | List the signed-in user's tasks |
| `POST` | `/api/tasks` | Create a task (`title`, optional `description`) |
| `PATCH` | `/api/tasks/:id` | Update a task's `title`, `description`, or `completed` status |
| `DELETE` | `/api/tasks/:id` | Delete a task |
| `GET` | `/api/health` | API health check |

Passwords are hashed with bcrypt. The API uses parameterized SQL and scopes task reads, edits, and deletes to the user ID from the verified JWT. Validation errors return a short JSON `error` message.

## Configuration

The root `.env` configures Compose: `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `JWT_SECRET`, and `FRONTEND_PORT`. The API uses `DATABASE_URL`, `JWT_SECRET`, `PORT`, and `FRONTEND_ORIGIN`; see `backend/.env.example`. The frontend uses `VITE_API_URL`; see `frontend/.env.example`.

The SQL in `database/init.sql` is applied automatically when Compose creates a fresh database volume. PostgreSQL's initialization scripts do not rerun when the existing data volume is reused. Back up any data before removing the volume.
