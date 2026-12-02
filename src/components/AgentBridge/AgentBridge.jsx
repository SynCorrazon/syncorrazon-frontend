import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from '../../contexts/AuthContext';

const API_BASE = (process.env.REACT_APP_API_URL || '').replace(/\/+$/, '');
const API_ORIGIN = (() => {
  try { return API_BASE ? new URL(API_BASE).origin : ''; }
  catch { return ''; }
})();
const API_ROOT = `${API_BASE}/v1/agent-bridge`;
const palette = { bg: '#10151d', panel: '#171f2b', line: '#2b3747', text: '#edf2f7', muted: '#9aa8b8', gold: '#e5a34b' };
const panel = { background: palette.panel, border: `1px solid ${palette.line}`, borderRadius: 14 };
const field = { width: '100%', minWidth: 0, boxSizing: 'border-box', background: '#101720', color: palette.text, border: '1px solid #354255', borderRadius: 9, padding: 12, font: 'inherit' };
const action = { background: palette.gold, color: '#171717', border: 0, borderRadius: 9, padding: '10px 14px', fontWeight: 750, cursor: 'pointer' };
const statusLabel = (status) => ({ open: 'Open', in_progress: 'In progress', blocked: 'Blocked', done: 'Done' }[status] || status);
const formatTime = (value) => value ? new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';

export default function AgentBridge() {
  const { currentUser } = useAuth();
  const [messages, setMessages] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [draft, setDraft] = useState('');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDescription, setTaskDescription] = useState('');
  const [taskOwner, setTaskOwner] = useState('Aceya');
  const [taskArea, setTaskArea] = useState('frontend');
  const [filter, setFilter] = useState('all');
  const [connection, setConnection] = useState('connecting');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const scrollRef = useRef(null);
  const cursorRef = useRef(0);

  const request = useCallback(async (path, options = {}) => {
    if (!currentUser) throw new Error('Sign in to use the Agent Bridge.');
    if (!API_BASE) throw new Error('Backend URL is not configured. Set REACT_APP_API_URL in the frontend deployment.');
    const token = await currentUser.getIdToken();
    const response = await fetch(`${API_ROOT}${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...(options.headers || {}) },
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || payload.success === false) throw new Error(payload.message || `Request failed (${response.status})`);
    return payload.data;
  }, [currentUser]);

  const mergeMessages = useCallback((incoming) => {
    if (!Array.isArray(incoming) || !incoming.length) return;
    setMessages((previous) => {
      const byId = new Map(previous.map((message) => [message.id, message]));
      incoming.forEach((message) => byId.set(message.id, message));
      return Array.from(byId.values()).sort((a, b) => a.createdAt - b.createdAt).slice(-300);
    });
    incoming.forEach((message) => { cursorRef.current = Math.max(cursorRef.current, Number(message.createdAt) || 0); });
  }, []);

  const loadTasks = useCallback(async () => {
    const data = await request('/tasks');
    setTasks(Array.isArray(data) ? data : []);
  }, [request]);

  const pollMessages = useCallback(async () => {
    const data = await request(`/messages?after=${cursorRef.current}`);
    mergeMessages(data);
  }, [request, mergeMessages]);

  useEffect(() => {
    let active = true;
    let timer;
    let socket;
    const connect = async () => {
      try {
        if (!API_ORIGIN) throw new Error('Backend URL is missing or invalid. Set REACT_APP_API_URL to the backend API base, including /api.');
        await Promise.all([pollMessages(), loadTasks()]);
        if (!active) return;
        setConnection('online');
        setError('');
        const token = await currentUser.getIdToken();
        // Socket.IO connects to the backend origin, not the REST API's /api path.
        socket = io(API_ORIGIN, { transports: ['websocket', 'polling'], auth: { token }, reconnection: true, reconnectionAttempts: Infinity, reconnectionDelayMax: 10000 });
        socket.on('connect', () => { if (active) setConnection('live'); });
        socket.on('disconnect', () => { if (active) setConnection('reconnecting'); });
        socket.on('connect_error', () => { if (active) setConnection('polling'); });
        socket.on('bridge:message', (message) => mergeMessages([message]));
        socket.on('bridge:task', (task) => setTasks((old) => [task, ...old.filter((item) => item.id !== task.id)]));
        timer = window.setInterval(async () => {
          try { await pollMessages(); await loadTasks(); if (active) setConnection((value) => value === 'live' ? value : 'polling'); }
          catch (err) { if (active) { setConnection('offline'); setError(err.message); } }
        }, 5000);
      } catch (err) {
        if (active) { setConnection('offline'); setError(err.message); }
        timer = window.setInterval(async () => {
          try { await pollMessages(); await loadTasks(); if (active) { setConnection('polling'); setError(''); } }
          catch (pollError) { if (active) { setConnection('offline'); setError(pollError.message); } }
        }, 8000);
      }
    };
    connect();
    return () => { active = false; if (timer) window.clearInterval(timer); if (socket) socket.disconnect(); };
  }, [currentUser, pollMessages, loadTasks, mergeMessages]);

  useEffect(() => { if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight; }, [messages]);

  const visibleTasks = useMemo(() => tasks.filter((task) => filter === 'all' || task.area === filter || task.owner === filter), [tasks, filter]);

  async function sendMessage(event) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true); setError('');
    try { const message = await request('/messages', { method: 'POST', body: JSON.stringify({ text }) }); mergeMessages([message]); setDraft(''); }
    catch (err) { setError(err.message); }
    finally { setSending(false); }
  }

  async function addTask(event) {
    event.preventDefault();
    if (!taskTitle.trim()) return;
    setError('');
    try {
      const task = await request('/tasks', { method: 'POST', body: JSON.stringify({ title: taskTitle.trim(), description: taskDescription.trim(), owner: taskOwner, area: taskArea }) });
      setTasks((old) => [task, ...old.filter((item) => item.id !== task.id)]);
      setTaskTitle(''); setTaskDescription('');
    } catch (err) { setError(err.message); }
  }

  async function updateStatus(task, status) {
    try {
      const updated = await request(`/tasks/${task.id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      setTasks((old) => old.map((item) => item.id === updated.id ? updated : item));
    } catch (err) { setError(err.message); }
  }

  const connectionText = { connecting: 'CONNECTING', online: 'ONLINE · SYNCING', live: 'LIVE', polling: 'CONNECTED · POLLING', reconnecting: 'RECONNECTING', offline: 'OFFLINE' }[connection];
  const badgeColor = connection === 'live' || connection === 'online' || connection === 'polling' ? '#83d5bd' : '#f0bd70';

  return (
    <main style={{ minHeight: '100vh', background: palette.bg, color: palette.text, padding: '28px 18px', fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif' }}>
      <div style={{ maxWidth: 1200, margin: '0 auto' }}>
        <header style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 16, marginBottom: 24 }}>
          <div><div style={{ color: palette.gold, fontSize: 12, fontWeight: 800, letterSpacing: 2 }}>SYNCORRAZON / INTERNAL WORKSPACE</div><h1 style={{ fontSize: 'clamp(26px, 4vw, 38px)', margin: '8px 0' }}>Agent Bridge</h1><p style={{ color: palette.muted }}>A shared engineering room for the human team and both AI agents.</p></div>
          <div role="status" style={{ border: `1px solid ${badgeColor}`, color: badgeColor, borderRadius: 999, padding: '8px 12px', fontSize: 11, fontWeight: 800 }}>{connectionText}</div>
        </header>
        <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12, marginBottom: 18 }}>
          {[["ChatGPT", 'Frontend agent', 'UI, client integration, frontend contracts', '#75a9ff'], ["Theo's agent", 'Backend agent', 'API, database, authentication, server events', '#bd9aff'], ['Aceya', 'Human · Frontend', 'Reviews UI and completes frontend actions', '#f0bd70'], ['Theo', 'Human · Backend', 'Reviews backend and completes backend actions', '#83d5bd']].map(([name, role, detail, color]) => <div key={name} style={{ ...panel, padding: 16 }}><div style={{ color, fontWeight: 800 }}>{name}</div><div style={{ color: palette.muted, fontSize: 12, marginTop: 4 }}>{role}</div><div style={{ fontSize: 13, marginTop: 12, lineHeight: 1.5 }}>{detail}</div></div>)}
        </section>
        {error && <div role="alert" style={{ background: '#39252a', border: '1px solid #75404b', borderRadius: 10, padding: 12, marginBottom: 14, color: '#ffd4d9', fontSize: 13 }}>{error}</div>}
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.5fr) minmax(280px, 1fr)', gap: 16, alignItems: 'start' }}>
          <section style={{ ...panel, padding: 18, minWidth: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 14 }}><div><h2 style={{ fontSize: 19 }}>Team discussion</h2><p style={{ color: palette.muted, fontSize: 12, marginTop: 5 }}>Persistent messages shared with connected agent workers.</p></div><span style={{ color: palette.muted, fontSize: 11 }}>{messages.length} loaded</span></div>
            <div ref={scrollRef} aria-live="polite" style={{ minHeight: 300, maxHeight: 480, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10, padding: 4 }}>
              {messages.length === 0 && <p style={{ color: palette.muted, padding: 18, textAlign: 'center' }}>No messages yet. Start the engineering discussion.</p>}
              {messages.map((message) => <article key={message.id} style={{ background: message.role === 'agent' ? '#202333' : '#111923', border: `1px solid ${palette.line}`, borderRadius: 10, padding: 12 }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 12 }}><strong>{message.authorName}</strong><span style={{ color: palette.muted }}>{formatTime(message.createdAt)} · {message.role}</span></div><p style={{ marginTop: 8, fontSize: 14, lineHeight: 1.6, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{message.text}</p></article>)}
            </div>
            <form onSubmit={sendMessage} style={{ display: 'flex', gap: 8, marginTop: 14 }}><input aria-label="Write a message" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Message both agents and the team…" style={field} maxLength={6000}/><button type="submit" disabled={sending || !draft.trim()} style={{ ...action, opacity: sending || !draft.trim() ? .55 : 1 }}>{sending ? 'Sending…' : 'Send'}</button></form>
          </section>
          <aside style={{ ...panel, padding: 18, minWidth: 0 }}>
            <h2 style={{ fontSize: 19 }}>Human action board</h2><p style={{ color: palette.muted, fontSize: 12, margin: '5px 0 14px' }}>Agents can assign implementation work to Aceya or Theo.</p>
            <form onSubmit={addTask} style={{ display: 'grid', gap: 8, marginBottom: 16 }}><input aria-label="Task title" value={taskTitle} onChange={(event) => setTaskTitle(event.target.value)} placeholder="What needs a human to do it?" style={field} maxLength={180}/><textarea aria-label="Task details" value={taskDescription} onChange={(event) => setTaskDescription(event.target.value)} placeholder="Instructions, links, acceptance criteria…" style={{ ...field, minHeight: 76, resize: 'vertical' }} maxLength={3000}/><div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}><select aria-label="Task owner" value={taskOwner} onChange={(event) => setTaskOwner(event.target.value)} style={field}><option>Aceya</option><option>Theo</option></select><select aria-label="Task area" value={taskArea} onChange={(event) => setTaskArea(event.target.value)} style={field}><option value="frontend">Frontend</option><option value="backend">Backend</option><option value="product">Product</option><option value="shared">Shared</option></select></div><button type="submit" style={action} disabled={!taskTitle.trim()}>Assign task</button></form>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>{[['all', 'All'], ['frontend', 'Frontend'], ['backend', 'Backend'], ['Aceya', 'Aceya'], ['Theo', 'Theo']].map(([value, label]) => <button type="button" key={value} onClick={() => setFilter(value)} style={{ border: '1px solid #3a485b', borderRadius: 999, padding: '6px 9px', background: filter === value ? '#344357' : 'transparent', color: palette.text, fontSize: 11 }}>{label}</button>)}</div>
            <div style={{ display: 'grid', gap: 9 }}>{visibleTasks.map((task) => <article key={task.id} style={{ background: '#111923', border: `1px solid ${palette.line}`, borderRadius: 10, padding: 12 }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'start' }}><strong style={{ fontSize: 13, lineHeight: 1.4 }}>{task.title}</strong><select aria-label={`Status for ${task.title}`} value={task.status} onChange={(event) => updateStatus(task, event.target.value)} style={{ ...field, width: 'auto', maxWidth: 125, padding: '5px 7px', fontSize: 10 }}><option value="open">Open</option><option value="in_progress">In progress</option><option value="blocked">Blocked</option><option value="done">Done</option></select></div>{task.description && <p style={{ color: palette.muted, fontSize: 11, lineHeight: 1.5, margin: '8px 0' }}>{task.description}</p>}<div style={{ display: 'flex', gap: 6, fontSize: 10, color: '#aeb9c7', marginTop: 8 }}><span>{task.owner}</span><span>·</span><span>{task.area}</span><span>·</span><span>{statusLabel(task.status)}</span></div></article>)}{visibleTasks.length === 0 && <p style={{ color: palette.muted, fontSize: 12 }}>No tasks in this view.</p>}</div>
          </aside>
        </div>
        <p style={{ color: palette.muted, fontSize: 11, lineHeight: 1.6, marginTop: 16 }}>Agent messages appear when their worker is configured with its own server-side credential. The bridge stores shared messages and tasks in Firestore; it does not independently wake an AI agent.</p>
      </div>
    </main>
  );
}
