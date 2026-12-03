import React, { useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import Navbar from "../Layout/Navbar";
import {
  authApi,
  getBackendToken,
  getConfiguredApiUrl,
  healthApi,
  roomApi,
  saveConfiguredApiUrl,
} from "../../services/api";
import "./ApiTester.css";

const unwrapApiResponse = (response) => {
  const payload = response?.data ?? response;

  // The backend wraps successful responses as { success: true, data: ... }.
  // Some API helpers return that envelope directly, while apiRequest returns
  // it inside its own { status, data } transport object.
  if (
    payload &&
    typeof payload === "object" &&
    payload.success === true &&
    Object.prototype.hasOwnProperty.call(payload, "data")
  ) {
    return payload.data;
  }

  return payload;
};

const ApiTester = () => {
  const { currentUser } = useAuth();
  const [apiUrl, setApiUrl] = useState(getConfiguredApiUrl());
  const [savedUrl, setSavedUrl] = useState(getConfiguredApiUrl());
  const [saveMessage, setSaveMessage] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [roomId, setRoomId] = useState("");
  const [pending, setPending] = useState("");
  const [results, setResults] = useState([]);

  const saveUrl = (event) => {
    event.preventDefault();
    try {
      const nextUrl = saveConfiguredApiUrl(apiUrl);
      setApiUrl(nextUrl);
      setSavedUrl(nextUrl);
      setSaveMessage("Backend URL saved in this browser.");
    } catch (error) {
      setSaveMessage(error.message);
    }
  };

  const runCheck = async (label, operation) => {
    setPending(label);
    setSaveMessage("");
    const startedAt = Date.now();

    try {
      const response = await operation();
      const data = unwrapApiResponse(response);
      setResults((previous) => [
        {
          id: `${Date.now()}-${label}`,
          label,
          ok: true,
          status: response?.status ?? 200,
          duration: Date.now() - startedAt,
          data,
        },
        ...previous,
      ].slice(0, 8));
      return data;
    } catch (error) {
      setResults((previous) => [
        {
          id: `${Date.now()}-${label}`,
          label,
          ok: false,
          status: error.status ?? "Network error",
          duration: Date.now() - startedAt,
          data: error.payload ?? { message: error.message },
        },
        ...previous,
      ].slice(0, 8));
      return null;
    } finally {
      setPending("");
    }
  };

  const withToken = async (operation) => {
    const token = await getBackendToken(currentUser);
    if (!token) throw new Error("Your Firebase session has expired. Sign in again.");
    return operation(token);
  };

  const runCreateRoom = async () => {
    const response = await runCheck("POST /api/v1/rooms", () =>
      withToken((token) => roomApi.createRoom(videoUrl.trim(), token))
    );
    const created = response;
    if (created?.id) setRoomId(created.id);
    if (created?.roomCode) setRoomCode(created.roomCode);
  };

  const runJoinRoom = async () => {
    const normalizedCode = roomCode.trim().toUpperCase();
    const response = await runCheck("POST /api/v1/rooms/join", () =>
      withToken((token) => roomApi.joinRoom(normalizedCode, token))
    );
    const joined = response;
    if (joined?.id) setRoomId(joined.id);
  };

  const runGetRoom = async () => {
    if (!roomId.trim()) {
      setSaveMessage("Enter a room ID to test this endpoint.");
      return;
    }
    await runCheck("GET /api/v1/rooms/:roomId", () =>
      withToken((token) => roomApi.getRoom(roomId.trim(), token))
    );
  };

  const runLeaveRoom = async () => {
    if (!roomId.trim()) {
      setSaveMessage("Enter a room ID to test this endpoint.");
      return;
    }
    await runCheck("POST /api/v1/rooms/:roomId/leave", () =>
      withToken((token) => roomApi.leaveRoom(roomId.trim(), token))
    );
  };

  const runDeleteRoom = async () => {
    if (!roomId.trim()) {
      setSaveMessage("Enter a room ID to test this endpoint.");
      return;
    }
    await runCheck("DELETE /api/v1/rooms/:roomId", () =>
      withToken((token) => roomApi.deleteRoom(roomId.trim(), token))
    );
  };

  const busy = Boolean(pending);

  return (
    <div className="api-tester-page">
      <Navbar />
      <main className="api-tester-content">
        <header className="api-tester-heading">
          <p className="api-tester-eyebrow">DEVELOPER TOOL</p>
          <h1>Backend test bench</h1>
          <p>
            Check the live API routes with your signed-in Firebase account. Each
            button sends a real request to the backend.
          </p>
        </header>

        <section className="api-tester-card api-tester-config" aria-labelledby="api-url-title">
          <div>
            <p className="api-tester-eyebrow">CONNECTION</p>
            <h2 id="api-url-title">Backend URL</h2>
            <p className="api-tester-help">
              Use the backend server origin, for example https://api.example.com.
              The app adds <code>/api/v1</code> for API calls.
            </p>
          </div>
          <form className="api-tester-url-form" onSubmit={saveUrl}>
            <label htmlFor="backend-url">Server origin</label>
            <div className="api-tester-inline-form">
              <input
                id="backend-url"
                type="url"
                inputMode="url"
                placeholder="https://api.example.com"
                value={apiUrl}
                onChange={(event) => setApiUrl(event.target.value)}
                required
              />
              <button type="submit" className="api-tester-button api-tester-button-secondary">
                Save URL
              </button>
            </div>
            <p className="api-tester-help">
              Active: <code>{savedUrl}</code> · saved only in this browser.
            </p>
          </form>
          {saveMessage && <p className="api-tester-message" role="status">{saveMessage}</p>}
        </section>

        <div className="api-tester-grid">
          <section className="api-tester-card" aria-labelledby="health-title">
            <p className="api-tester-eyebrow">PUBLIC ROUTE</p>
            <h2 id="health-title">Service health</h2>
            <p className="api-tester-help"><code>GET /health</code></p>
            <button
              type="button"
              className="api-tester-button"
              disabled={busy}
              onClick={() => runCheck("GET /health", healthApi.check)}
            >
              {pending === "GET /health" ? "Checking…" : "Check health"}
            </button>
          </section>

          <section className="api-tester-card" aria-labelledby="auth-title">
            <p className="api-tester-eyebrow">FIREBASE AUTH</p>
            <h2 id="auth-title">{currentUser?.email || "Signed-in account"}</h2>
            <p className="api-tester-help">
              Firebase ID tokens are sent as Bearer tokens to protected routes.
            </p>
            <div className="api-tester-actions">
              <button
                type="button"
                className="api-tester-button"
                disabled={busy}
                onClick={() => runCheck("POST /api/v1/auth", async () => {
                  const idToken = await currentUser.getIdToken();
                  return authApi.verifyToken(idToken);
                })}
              >
                {pending === "POST /api/v1/auth" ? "Checking…" : "Sync profile"}
              </button>
              <button
                type="button"
                className="api-tester-button api-tester-button-secondary"
                disabled={busy}
                onClick={() => runCheck("GET /api/v1/auth/me", () =>
                  withToken((token) => authApi.getCurrentUser(token))
                )}
              >
                {pending === "GET /api/v1/auth/me" ? "Checking…" : "Get my profile"}
              </button>
            </div>
          </section>

          <section className="api-tester-card api-tester-rooms" aria-labelledby="rooms-title">
            <p className="api-tester-eyebrow">ROOM ROUTES</p>
            <h2 id="rooms-title">Test room endpoints</h2>
            <p className="api-tester-help">
              Create, join, leave, and delete requests change Firestore room data.
              Use a test account and test room when trying those actions.
            </p>

            <div className="api-tester-actions api-tester-list-action">
              <button
                type="button"
                className="api-tester-button api-tester-button-secondary"
                disabled={busy}
                onClick={() => runCheck("GET /api/v1/rooms", () =>
                  withToken((token) => roomApi.getRooms(token))
                )}
              >
                {pending === "GET /api/v1/rooms" ? "Checking…" : "List my rooms"}
              </button>
              <span><code>GET /api/v1/rooms</code></span>
            </div>

            <div className="api-tester-field-group">
              <label htmlFor="test-video-url">YouTube URL (optional for create)</label>
              <input
                id="test-video-url"
                type="url"
                placeholder="https://youtu.be/..."
                value={videoUrl}
                onChange={(event) => setVideoUrl(event.target.value)}
                disabled={busy}
              />
              <button
                type="button"
                className="api-tester-button"
                disabled={busy}
                onClick={runCreateRoom}
              >
                {pending === "POST /api/v1/rooms" ? "Creating…" : "Create test room"}
              </button>
            </div>

            <div className="api-tester-field-group">
              <label htmlFor="test-room-code">Room code</label>
              <div className="api-tester-inline-form">
                <input
                  id="test-room-code"
                  type="text"
                  maxLength={6}
                  placeholder="ABC234"
                  value={roomCode}
                  onChange={(event) => setRoomCode(event.target.value.toUpperCase())}
                  disabled={busy}
                />
                <button
                  type="button"
                  className="api-tester-button api-tester-button-secondary"
                  disabled={busy || roomCode.trim().length !== 6}
                  onClick={runJoinRoom}
                >
                  {pending === "POST /api/v1/rooms/join" ? "Joining…" : "Join room"}
                </button>
              </div>
              <span><code>POST /api/v1/rooms/join</code></span>
            </div>

            <div className="api-tester-field-group">
              <label htmlFor="test-room-id">Room ID</label>
              <input
                id="test-room-id"
                type="text"
                placeholder="Room document ID returned by the API"
                value={roomId}
                onChange={(event) => setRoomId(event.target.value)}
                disabled={busy}
              />
              <div className="api-tester-actions">
                <button type="button" className="api-tester-button api-tester-button-secondary" disabled={busy || !roomId.trim()} onClick={runGetRoom}>
                  {pending === "GET /api/v1/rooms/:roomId" ? "Checking…" : "Get room"}
                </button>
                <button type="button" className="api-tester-button api-tester-button-secondary" disabled={busy || !roomId.trim()} onClick={runLeaveRoom}>
                  {pending === "POST /api/v1/rooms/:roomId/leave" ? "Leaving…" : "Leave room"}
                </button>
                <button type="button" className="api-tester-button api-tester-button-danger" disabled={busy || !roomId.trim()} onClick={runDeleteRoom}>
                  {pending === "DELETE /api/v1/rooms/:roomId" ? "Deleting…" : "Deactivate room"}
                </button>
              </div>
              <span>
                <code>GET</code>, <code>POST …/leave</code>, <code>DELETE</code> use the room ID ·
                delete is a soft deactivation and only works for the room creator.
              </span>
            </div>
          </section>

          <section className="api-tester-card api-tester-results" aria-labelledby="results-title">
            <div className="api-tester-results-heading">
              <div>
                <p className="api-tester-eyebrow">REQUEST LOG</p>
                <h2 id="results-title">Latest results</h2>
              </div>
              {results.length > 0 && (
                <button type="button" className="api-tester-text-button" onClick={() => setResults([])}>
                  Clear log
                </button>
              )}
            </div>
            {results.length === 0 ? (
              <p className="api-tester-empty">Run a request to see its status and response here.</p>
            ) : (
              <div className="api-tester-result-list" aria-live="polite">
                {results.map((result) => (
                  <article className="api-tester-result" key={result.id}>
                    <div className="api-tester-result-meta">
                      <strong>{result.label}</strong>
                      <span className={result.ok ? "is-success" : "is-error"}>
                        {result.ok ? "OK" : "Error"} · {result.status} · {result.duration} ms
                      </span>
                    </div>
                    <pre>{JSON.stringify(result.data, null, 2)}</pre>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
};

export default ApiTester;
