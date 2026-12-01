import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, CheckCheck, CheckCircle2, Circle, ClipboardList, LogOut, Pencil, Plus, Save, Sparkles, Trash2, X } from 'lucide-react';
import { api } from './api.js';

function AuthScreen({ onAuth }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  async function submit(event) {
    event.preventDefault(); setError(''); setLoading(true);
    try {
      const result = await api(`/auth/${mode === 'login' ? 'login' : 'register'}`, { method: 'POST', body: JSON.stringify(form) });
      onAuth(result);
    } catch (err) { setError(err.message); } finally { setLoading(false); }
  }
  return <main className="auth-page">
    <div className="auth-art"><div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/><div className="art-mark"><Check size={29} strokeWidth={2.7}/></div><div className="art-note note-one"><CheckCircle2 size={16}/> A little progress, every day</div><div className="art-note note-two"><span className="note-dot"/> Make room for what matters</div><div className="art-copy"><span className="eyebrow light"><Sparkles size={13}/> A clearer kind of productive</span><h2>One step at a time<br/>is still moving forward.</h2><p>Collect the little things you want to get done. We'll help you keep them in view.</p></div><span className="art-caption">DAYMARK&nbsp; / &nbsp;YOUR OWN LITTLE CORNER</span></div>
    <div className="auth-form-wrap"><div className="auth-form"><a className="brand" href="#"><span className="brand-mark"><Check size={17}/></span><span>daymark<span className="brand-period">.</span></span></a><div className="auth-heading"><span className="eyebrow">YOUR PERSONAL SPACE</span><h1>{mode === 'login' ? 'Welcome back.' : 'Let’s begin.'}</h1><p>{mode === 'login' ? 'Good things are waiting on your list.' : 'Create an account to start your own list.'}</p></div><form onSubmit={submit} className="auth-fields">{mode === 'register' && <label>Your name<input required minLength="2" maxLength="80" autoComplete="name" placeholder="What should we call you?" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}/></label>}<label>Email address<input required type="email" autoComplete="email" placeholder="you@example.com" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })}/></label><label>Password<input required type="password" minLength="8" maxLength="72" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} placeholder="At least 8 characters" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })}/></label>{error && <div className="error-message">{error}</div>}<button className="button primary full" disabled={loading}>{loading ? 'Just a moment…' : mode === 'login' ? 'Sign in' : 'Create your account'}<ArrowRight size={16}/></button></form><div className="auth-switch">{mode === 'login' ? 'New around here?' : 'Already have an account?'} <button onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}>{mode === 'login' ? 'Create an account' : 'Sign in'}</button></div><div className="auth-foot"><span>PRIVATE BY DESIGN</span><span>YOUR TASKS, YOURS ALONE <span className="green-dot"/></span></div></div></div>
  </main>;
}

function App() {
  const [session, setSession] = useState(() => { try { return JSON.parse(localStorage.getItem('daymark-session')); } catch { return null; } });
  const [tasks, setTasks] = useState([]);
  const [filter, setFilter] = useState('all');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({ title: '', description: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  useEffect(() => { if (session) localStorage.setItem('daymark-session', JSON.stringify(session)); else localStorage.removeItem('daymark-session'); }, [session]);
  useEffect(() => {
    if (!session) return;
    api('/tasks', { token: session.token }).then(setTasks).catch(err => { setError(err.message); if (err.message.toLowerCase().includes('session')) setSession(null); });
  }, [session]);
  const counts = useMemo(() => ({ all: tasks.length, pending: tasks.filter(t => !t.completed).length, completed: tasks.filter(t => t.completed).length }), [tasks]);
  const visible = tasks.filter(task => filter === 'all' || (filter === 'pending' ? !task.completed : task.completed));
  const completion = counts.all ? Math.round(counts.completed / counts.all * 100) : 0;
  async function addTask(event) {
    event.preventDefault(); if (!title.trim()) return;
    setLoading(true); setError('');
    try { const created = await api('/tasks', { token: session.token, method: 'POST', body: JSON.stringify({ title, description }) }); setTasks(prev => [created, ...prev]); setTitle(''); setDescription(''); }
    catch (err) { setError(err.message); } finally { setLoading(false); }
  }
  async function toggleTask(task) {
    setError('');
    try { const updated = await api(`/tasks/${task.id}`, { token: session.token, method: 'PATCH', body: JSON.stringify({ completed: !task.completed }) }); setTasks(prev => prev.map(item => item.id === task.id ? updated : item)); }
    catch (err) { setError(err.message); }
  }
  async function deleteTask(task) {
    setError('');
    try { await api(`/tasks/${task.id}`, { token: session.token, method: 'DELETE' }); setTasks(prev => prev.filter(item => item.id !== task.id)); }
    catch (err) { setError(err.message); }
  }
  function startEdit(task) { setEditingId(task.id); setEditForm({ title: task.title, description: task.description || '' }); }
  async function saveTask(task) {
    setError('');
    try {
      const updated = await api(`/tasks/${task.id}`, { token: session.token, method: 'PATCH', body: JSON.stringify(editForm) });
      setTasks(prev => prev.map(item => item.id === task.id ? updated : item)); setEditingId(null);
    } catch (err) { setError(err.message); }
  }
  if (!session) return <AuthScreen onAuth={setSession}/>;
  const greeting = session.user.name.split(' ')[0];
  return <div className="app-shell"><aside className="sidebar"><a className="brand" href="#"><span className="brand-mark"><Check size={17}/></span><span>daymark<span className="brand-period">.</span></span></a><div className="side-section"><div className="side-label">WORKSPACE</div><button className="side-link active"><ClipboardList size={17}/><span>My tasks</span><span className="side-count">{counts.all}</span></button></div><div className="sidebar-bottom"><div className="sidebar-tip"><span className="tip-icon"><Sparkles size={16}/></span><div><b>A gentle reminder</b><p>Small steps add up to big things.</p></div></div><div className="profile-row"><div className="avatar">{greeting.slice(0, 1).toUpperCase()}</div><div className="profile-info"><b>{session.user.name}</b><span>{session.user.email}</span></div><button className="icon-button signout" title="Sign out" aria-label="Sign out" onClick={() => setSession(null)}><LogOut size={16}/></button></div></div></aside>
    <main className="main-area"><header className="topbar"><span>MY WORKSPACE <span className="crumb-slash">/</span> <b>MY TASKS</b></span><div className="topbar-right"><span className="today-dot"/> JUST FOR YOU</div></header><div className="content"><section className="welcome"><div><span className="eyebrow">YOUR DAY, AT YOUR PACE</span><h1>Hello, {greeting}<span className="wave">.</span></h1><p>Let’s make a little progress today.</p></div><div className="date-pill"><span className="date-sun">✳</span>{new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' }).format(new Date())}</div></section>
      <section className="stats-row"><div className="stat-card"><div className="stat-icon lavender"><ClipboardList size={18}/></div><div><span className="stat-label">ALL TASKS</span><b>{counts.all.toString().padStart(2, '0')}</b></div><span className="stat-note">in your list</span></div><div className="stat-card"><div className="stat-icon peach"><Circle size={18}/></div><div><span className="stat-label">TO DO</span><b>{counts.pending.toString().padStart(2, '0')}</b></div><span className="stat-note">one at a time</span></div><div className="stat-card"><div className="stat-icon mint"><CheckCircle2 size={18}/></div><div><span className="stat-label">COMPLETED</span><b>{counts.completed.toString().padStart(2, '0')}</b></div><span className="stat-note">look at you go</span></div></section>
      <section className="progress-card"><div className="progress-copy"><div><span className="eyebrow">YOUR LITTLE WINS</span><h3>You’re making headway.</h3></div><div className="progress-number">{completion}<span>%</span></div></div><div className="progress-track"><div className="progress-fill" style={{ width: `${completion}%` }}/></div><div className="progress-caption"><span>{counts.completed} of {counts.all} things checked off</span><span>{counts.all && counts.pending === 0 ? 'Everything is done — lovely!' : 'Keep going at your own pace'}</span></div></section>
      <div className="task-layout"><section className="task-main"><div className="section-heading"><div><span className="eyebrow">THE IMPORTANT LITTLE THINGS</span><h2>Your tasks <span className="heading-count">{counts.all}</span></h2></div><div className="filters">{['all', 'pending', 'completed'].map(item => <button key={item} className={filter === item ? 'filter active' : 'filter'} onClick={() => setFilter(item)}>{item[0].toUpperCase() + item.slice(1)}<span>{counts[item]}</span></button>)}</div></div>
      {error && <div className="error-banner">{error}<button onClick={() => setError('')}>Dismiss</button></div>}
      <div className="task-list">{visible.length ? visible.map((task, index) => <article className={`task-card ${task.completed ? 'is-complete' : ''}`} key={task.id} style={{ animationDelay: `${index * 45}ms` }}><button className="task-check" aria-label={task.completed ? 'Mark as pending' : 'Mark as completed'} onClick={() => toggleTask(task)}>{task.completed ? <Check size={14}/> : null}</button><div className="task-copy">{editingId === task.id ? <div className="edit-fields"><input aria-label="Task title" maxLength="160" value={editForm.title} onChange={e => setEditForm({ ...editForm, title: e.target.value })}/><textarea aria-label="Task description" maxLength="1000" rows="2" placeholder="Add a few details (optional)" value={editForm.description} onChange={e => setEditForm({ ...editForm, description: e.target.value })}/></div> : <><h3>{task.title}</h3>{task.description && <p>{task.description}</p>}</>}</div><div className="task-meta"><span className={`status-chip ${task.completed ? 'done' : ''}`}><span/>{task.completed ? 'Completed' : 'In progress'}</span>{editingId === task.id ? <><button className="icon-button task-action" aria-label="Save changes" title="Save changes" onClick={() => saveTask(task)}><Save size={15}/></button><button className="icon-button task-action" aria-label="Cancel editing" title="Cancel editing" onClick={() => setEditingId(null)}><X size={15}/></button></> : <><button className="icon-button task-action" aria-label={`Edit ${task.title}`} title="Edit task" onClick={() => startEdit(task)}><Pencil size={14}/></button><button className="icon-button delete-button" aria-label={`Delete ${task.title}`} title="Delete task" onClick={() => deleteTask(task)}><Trash2 size={15}/></button></>}</div></article>) : <div className="empty-state"><div className="empty-icon"><CheckCheck size={24}/></div><h3>{filter === 'all' ? 'A little room to breathe.' : `No ${filter} tasks right now.`}</h3><p>{filter === 'all' ? 'Add something you’d like to remember, big or small.' : 'Try another view or add something new to your list.'}</p></div>}</div></section>
      <aside className="add-panel"><div className="add-panel-top"><div className="add-icon"><Plus size={18}/></div><span className="eyebrow">MAKE A NOTE</span><h3>What’s on your mind?</h3><p>Get it out of your head and onto your list.</p></div><form onSubmit={addTask} className="add-form"><label htmlFor="task-title">A little thing to do</label><input id="task-title" required maxLength="160" placeholder="e.g. Water the plants" value={title} onChange={e => setTitle(e.target.value)}/><label htmlFor="task-description">A few more details <span>(optional)</span></label><textarea id="task-description" maxLength="1000" rows="4" placeholder="Anything you’d like to remember…" value={description} onChange={e => setDescription(e.target.value)}/><button className="button primary full" disabled={loading || !title.trim()}>{loading ? 'Adding…' : 'Add to my list'}<ArrowRight size={16}/></button></form><div className="add-panel-foot"><span className="lock-icon">✳</span> Just for you, always.</div></aside></div>
      <footer className="page-foot"><span>A little progress is still progress.</span><span>MADE FOR YOUR EVERYDAY <span className="foot-star">✳</span></span></footer></div></main></div>;
}

export default App;
