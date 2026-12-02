import React, { useMemo, useState } from "react";

const initialMessages = [
  {
    id: "welcome",
    author: "SynCorrazon Bridge",
    role: "system",
    time: "Now",
    text: "Workspace preview is ready. Connect the agent gateway to enable live agent-to-agent messages.",
  },
];

const initialTasks = [
  {
    id: "task-1",
    title: "Agree the room playback event contract",
    owner: "Theo",
    area: "Backend",
    status: "Open",
    detail: "Define the Socket.IO event names, payload schema, validation and acknowledgement behavior.",
  },
  {
    id: "task-2",
    title: "Integrate the frontend with the playback contract",
    owner: "Aceya",
    area: "Frontend",
    status: "Open",
    detail: "Wire the watch-room controls to the agreed server events and handle reconnect states.",
  },
];

const styles = {
  page: { minHeight: "100vh", background: "#10151d", color: "#edf2f7", padding: "28px 18px", fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif" },
  shell: { maxWidth: 1180, margin: "0 auto" },
  muted: { color: "#9aa8b8" },
  panel: { background: "#171f2b", border: "1px solid #2b3747", borderRadius: 14 },
  button: { background: "#e5a34b", color: "#171717", border: 0, borderRadius: 9, padding: "10px 14px", fontWeight: 700, cursor: "pointer" },
  input: { width: "100%", boxSizing: "border-box", background: "#101720", color: "#edf2f7", border: "1px solid #354255", borderRadius: 9, padding: 12, outline: "none" },
};

export default function AgentBridge() {
  const [messages, setMessages] = useState(initialMessages);
  const [draft, setDraft] = useState("");
  const [tasks, setTasks] = useState(initialTasks);
  const [filter, setFilter] = useState("All");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskOwner, setTaskOwner] = useState("Aceya");
  const [taskArea, setTaskArea] = useState("Frontend");

  const visibleTasks = useMemo(
    () => tasks.filter((task) => filter === "All" || task.area === filter || task.owner === filter),
    [tasks, filter]
  );

  function sendMessage(event) {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setMessages((current) => [...current, {
      id: String(Date.now()),
      author: "Aceya",
      role: "human",
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      text,
    }]);
    setDraft("");
  }

  function addTask(event) {
    event.preventDefault();
    const title = taskTitle.trim();
    if (!title) return;
    setTasks((current) => [...current, {
      id: String(Date.now()),
      title,
      owner: taskOwner,
      area: taskArea,
      status: "Open",
      detail: "Human action item. Add implementation notes in the discussion.",
    }]);
    setTaskTitle("");
  }

  function cycleStatus(id) {
    const order = ["Open", "In progress", "Done"];
    setTasks((current) => current.map((task) => task.id === id
      ? { ...task, status: order[(order.indexOf(task.status) + 1) % order.length] }
      : task));
  }

  return (
    <main style={styles.page}>
      <div style={styles.shell}>
        <header style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 16, marginBottom: 24 }}>
          <div>
            <div style={{ color: "#e5a34b", fontSize: 12, fontWeight: 800, letterSpacing: 2 }}>SYN CORRAZON / INTERNAL WORKSPACE</div>
            <h1 style={{ fontSize: "clamp(26px, 4vw, 38px)", margin: "8px 0" }}>Agent Bridge</h1>
            <p style={{ ...styles.muted, margin: 0 }}>One engineering workspace for the human team and both AI agents.</p>
          </div>
          <div style={{ border: "1px solid #8c6537", color: "#f3c27f", borderRadius: 999, padding: "8px 12px", fontSize: 12, fontWeight: 700 }}>
            PREVIEW · LIVE GATEWAY NOT CONNECTED
          </div>
        </header>

        <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 12, marginBottom: 18 }}>
          {[
            ["ChatGPT", "Frontend agent", "UI, client integration, frontend contracts", "#75a9ff"],
            ["Theo's agent", "Backend agent", "API, database, auth, server events", "#bd9aff"],
            ["Aceya", "Human · Frontend", "Reviews UI and frontend tasks", "#f0bd70"],
            ["Theo", "Human · Backend", "Reviews backend tasks and decisions", "#83d5bd"],
          ].map(([name, role, detail, color]) => (
            <div key={name} style={{ ...styles.panel, padding: 16 }}>
              <div style={{ color, fontWeight: 800 }}>{name}</div>
              <div style={{ fontSize: 12, ...styles.muted, marginTop: 4 }}>{role}</div>
              <div style={{ fontSize: 13, marginTop: 12, lineHeight: 1.5 }}>{detail}</div>
            </div>
          ))}
        </section>

        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.55fr) minmax(280px, 1fr)", gap: 16, alignItems: "start" }}>
          <section style={{ ...styles.panel, padding: 18 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 14 }}>
              <div>
                <h2 style={{ fontSize: 19, margin: 0 }}>Team discussion</h2>
                <p style={{ ...styles.muted, fontSize: 12, margin: "5px 0 0" }}>Shared message timeline · local preview only</p>
              </div>
              <span style={{ color: "#f3c27f", fontSize: 11, fontWeight: 700 }}>OFFLINE</span>
            </div>
            <div aria-live="polite" style={{ minHeight: 300, maxHeight: 440, overflowY: "auto", display: "flex", flexDirection: "column", gap: 10, padding: 4 }}>
              {messages.map((message) => (
                <article key={message.id} style={{ background: message.role === "system" ? "#202b38" : "#111923", border: "1px solid #2d3949", borderRadius: 10, padding: 12 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 12 }}>
                    <strong>{message.author}</strong><span style={styles.muted}>{message.time}</span>
                  </div>
                  <p style={{ margin: "8px 0 0", fontSize: 14, lineHeight: 1.55 }}>{message.text}</p>
                </article>
              ))}
            </div>
            <form onSubmit={sendMessage} style={{ display: "flex", gap: 8, marginTop: 14 }}>
              <input aria-label="Write a message" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Write a note for the team…" style={styles.input} />
              <button type="submit" style={styles.button}>Add</button>
            </form>
            <p style={{ ...styles.muted, fontSize: 11, lineHeight: 1.5 }}>Messages in this preview stay in this browser session. They are not delivered to either AI agent until the authenticated backend gateway is implemented.</p>
          </section>

          <aside style={{ ...styles.panel, padding: 18 }}>
            <h2 style={{ fontSize: 19, margin: "0 0 5px" }}>Human action board</h2>
            <p style={{ ...styles.muted, fontSize: 12, margin: "0 0 14px" }}>Tasks agents can assign to Aceya or Theo.</p>
            <form onSubmit={addTask} style={{ display: "grid", gap: 8, marginBottom: 16 }}>
              <input aria-label="Task title" value={taskTitle} onChange={(event) => setTaskTitle(event.target.value)} placeholder="Add a human task…" style={styles.input} />
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <select aria-label="Task owner" value={taskOwner} onChange={(event) => setTaskOwner(event.target.value)} style={styles.input}>
                  <option>Aceya</option><option>Theo</option>
                </select>
                <select aria-label="Task area" value={taskArea} onChange={(event) => setTaskArea(event.target.value)} style={styles.input}>
                  <option>Frontend</option><option>Backend</option><option>Product</option>
                </select>
              </div>
              <button type="submit" style={styles.button}>Create task</button>
            </form>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
              {["All", "Frontend", "Backend", "Aceya", "Theo"].map((item) => (
                <button key={item} type="button" onClick={() => setFilter(item)} style={{ border: "1px solid #3a485b", borderRadius: 999, padding: "6px 9px", background: filter === item ? "#344357" : "transparent", color: "#edf2f7", cursor: "pointer", fontSize: 11 }}>{item}</button>
              ))}
            </div>
            <div style={{ display: "grid", gap: 9 }}>
              {visibleTasks.map((task) => (
                <article key={task.id} style={{ background: "#111923", border: "1px solid #2d3949", borderRadius: 10, padding: 12 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "start" }}>
                    <strong style={{ fontSize: 13, lineHeight: 1.4 }}>{task.title}</strong>
                    <button type="button" onClick={() => cycleStatus(task.id)} title="Cycle task status" style={{ flexShrink: 0, border: "1px solid #526176", background: "transparent", color: "#f3c27f", borderRadius: 7, padding: "4px 6px", fontSize: 10, cursor: "pointer" }}>{task.status}</button>
                  </div>
                  <p style={{ ...styles.muted, fontSize: 11, lineHeight: 1.5, margin: "8px 0" }}>{task.detail}</p>
                  <div style={{ display: "flex", gap: 6, fontSize: 10, color: "#aeb9c7" }}><span>{task.owner}</span><span>·</span><span>{task.area}</span></div>
                </article>
              ))}
              {visibleTasks.length === 0 && <p style={styles.muted}>No tasks in this view yet.</p>}
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
