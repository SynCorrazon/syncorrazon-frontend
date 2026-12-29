import { getSessionId, reportSessionInvalid } from "./deviceSession";

const API_URL_STORAGE_KEY = "syncorrazon_api_url";
const PRODUCTION_BACKEND_URL = "https://syncorrazon-backend.onrender.com";

export const getConfiguredApiUrl = () => {
  if (typeof window !== "undefined") {
    const savedUrl = window.localStorage.getItem(API_URL_STORAGE_KEY);
    if (savedUrl) return savedUrl;
  }

  // A deployment may point at its own backend (e.g. QA) via REACT_APP_API_URL;
  // without it, production falls back to the main backend.
  if (process.env.REACT_APP_API_URL) return process.env.REACT_APP_API_URL;
  if (process.env.NODE_ENV === "production") return PRODUCTION_BACKEND_URL;
  return "http://localhost:3000";
};

export const getBackendBaseUrl = () =>
  getConfiguredApiUrl()
    .trim()
    .replace(/\/+$/, "")
    .replace(/\/api(?:\/v1)?$/i, "");

export const saveConfiguredApiUrl = (url) => {
  const trimmedUrl = url.trim().replace(/\/+$/, "");
  if (!trimmedUrl) {
    throw new Error("Enter the backend URL first.");
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(trimmedUrl);
  } catch {
    throw new Error("Enter a complete URL, such as https://api.example.com.");
  }

  if (!["http:", "https:"].includes(parsedUrl.protocol)) {
    throw new Error("The backend URL must use HTTP or HTTPS.");
  }

  window.localStorage.setItem(API_URL_STORAGE_KEY, trimmedUrl);
  return trimmedUrl;
};

const getEndpoints = () => {
  const apiRoot = getBackendBaseUrl();
  const requestRoot =
    process.env.NODE_ENV === "production" && apiRoot === PRODUCTION_BACKEND_URL
      ? "/backend"
      : apiRoot;
  return {
    api: `${requestRoot}/api/v1`,
    health: `${requestRoot}/health`,
  };
};

const decodeJwtPart = (part) => {
  const normalized = part.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  const bytes = Uint8Array.from(window.atob(padded), (character) =>
    character.charCodeAt(0)
  );
  return JSON.parse(new TextDecoder().decode(bytes));
};

const getIdTokenMetadata = (idToken) => {
  const parts = idToken.split(".");
  const base = { segmentCount: parts.length, tokenLength: idToken.length };
  if (parts.length !== 3) return base;

  try {
    const header = decodeJwtPart(parts[0]);
    const payload = decodeJwtPart(parts[1]);
    return {
      ...base,
      algorithm: header.alg ?? null,
      keyId: header.kid ?? null,
      audience: payload.aud ?? null,
      issuer: payload.iss ?? null,
      signatureSegmentLength: parts[2].length,
    };
  } catch {
    return { ...base, metadataDecodeFailed: true };
  }
};

const fingerprintIdToken = async (idToken) => {
  if (!window.crypto?.subtle) return null;

  const digest = await window.crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(idToken)
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("");
};

const apiRequest = async (url, method = "GET", body = undefined, token = null, extraHeaders = {}) => {
  const headers = { Accept: "application/json", ...extraHeaders };
  const options = { method, headers };

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
    const sessionId = getSessionId();
    if (sessionId) headers["X-Session-Id"] = sessionId;
  }

  let response;
  try {
    response = await fetch(url, options);
  } catch (error) {
    const networkError = new Error(
      "Could not reach the backend. Check the URL, server status, and CORS settings."
    );
    networkError.cause = error;
    throw networkError;
  }

  const responseText = await response.text();
  let data = null;
  if (responseText) {
    try {
      data = JSON.parse(responseText);
    } catch {
      data = { message: responseText };
    }
  }

  if (!response.ok) {
    if (
      response.status === 401 &&
      (data?.code === "SESSION_REVOKED" || data?.code === "SESSION_REQUIRED")
    ) {
      reportSessionInvalid(data.code);
    }
    const requestError = new Error(
      data?.message || `Request failed with status ${response.status}.`
    );
    requestError.status = response.status;
    requestError.payload = data;
    throw requestError;
  }

  return { status: response.status, data };
};

export const healthApi = {
  check: async () => {
    const { health } = getEndpoints();
    return apiRequest(health);
  },
};

export const authApi = {
  requestPasswordReset: async (email) => {
    const { api } = getEndpoints();
    const result = await apiRequest(
      `${api}/auth/password-reset/request`,
      "POST",
      { email: email.trim().toLowerCase() }
    );
    return result.data;
  },
  verifyToken: async (idToken) => {
    const { api } = getEndpoints();
    const metadata = getIdTokenMetadata(idToken);
    const fingerprint = await fingerprintIdToken(idToken).catch(() => null);

    // Temporary diagnostics: metadata only; never log the token or fingerprint.
    console.info("[auth-debug] Firebase ID token metadata", {
      ...metadata,
      fingerprintGenerated: Boolean(fingerprint),
    });

    const debugHeaders = fingerprint
      ? { "X-Debug-Token-Fingerprint": fingerprint }
      : {};
    const result = await apiRequest(
      `${api}/auth`,
      "POST",
      { idToken },
      null,
      debugHeaders
    );
    return result.data;
  },
  getCurrentUser: async (token) => {
    const { api } = getEndpoints();
    const result = await apiRequest(`${api}/auth/me`, "GET", undefined, token);
    return result.data;
  },
};

export const sessionApi = {
  claim: async (token, { deviceLabel, sessionId }) => {
    const { api } = getEndpoints();
    const result = await apiRequest(`${api}/sessions`, "POST", { deviceLabel, sessionId: sessionId || "" }, token);
    return result.data;
  },
  requestTakeover: async (token, deviceLabel) => {
    const { api } = getEndpoints();
    const result = await apiRequest(`${api}/sessions/takeover`, "POST", { deviceLabel }, token);
    return result.data.takeover;
  },
  cancelTakeover: async (token, requestId) => {
    const { api } = getEndpoints();
    await apiRequest(
      `${api}/sessions/takeover/${encodeURIComponent(requestId)}`,
      "DELETE",
      undefined,
      token
    );
  },
  getTakeover: async (token, requestId) => {
    const { api } = getEndpoints();
    const result = await apiRequest(
      `${api}/sessions/takeover/${encodeURIComponent(requestId)}`,
      "GET",
      undefined,
      token
    );
    return result.data.takeover;
  },
  respondToTakeover: async (token, requestId, approve) => {
    const { api } = getEndpoints();
    const result = await apiRequest(
      `${api}/sessions/takeover/${encodeURIComponent(requestId)}/respond`,
      "POST",
      { approve },
      token
    );
    return result.data.takeover;
  },
  heartbeat: async (token) => {
    const { api } = getEndpoints();
    await apiRequest(`${api}/sessions/heartbeat`, "POST", undefined, token);
  },
  end: async (token) => {
    const { api } = getEndpoints();
    await apiRequest(`${api}/sessions/current`, "DELETE", undefined, token);
  },
};

// The API expects the Firebase ID token in the Bearer header. Firebase refreshes
// it as needed, so the browser should not keep a stale copy in localStorage.
export const getBackendToken = async (currentUser) => {
  if (!currentUser) return null;
  return currentUser.getIdToken();
};

export const roomApi = {
  createRoom: async (videoUrl, token) => {
    const { api } = getEndpoints();
    const body = videoUrl ? { videoUrl } : {};
    const result = await apiRequest(`${api}/rooms`, "POST", body, token);
    return result.data;
  },
  getRooms: async (token) => {
    const { api } = getEndpoints();
    const result = await apiRequest(`${api}/rooms`, "GET", undefined, token);
    return result.data;
  },
  getRoom: async (roomId, token) => {
    const { api } = getEndpoints();
    const result = await apiRequest(
      `${api}/rooms/${encodeURIComponent(roomId)}`,
      "GET",
      undefined,
      token
    );
    return result.data;
  },
  joinRoom: async (roomCode, token) => {
    const { api } = getEndpoints();
    const result = await apiRequest(
      `${api}/rooms/join`,
      "POST",
      { roomCode },
      token
    );
    return result.data;
  },
  leaveRoom: async (roomId, token) => {
    const { api } = getEndpoints();
    const result = await apiRequest(
      `${api}/rooms/${encodeURIComponent(roomId)}/leave`,
      "POST",
      undefined,
      token
    );
    return result.data;
  },
  deleteRoom: async (roomId, token) => {
    const { api } = getEndpoints();
    const result = await apiRequest(
      `${api}/rooms/${encodeURIComponent(roomId)}`,
      "DELETE",
      undefined,
      token
    );
    return result.data;
  },
  deactivateRoom: async (roomId, token) => roomApi.deleteRoom(roomId, token),
  getUnreadChatCount: async (roomId, token) => {
    const { api } = getEndpoints();
    const result = await apiRequest(
      `${api}/rooms/${encodeURIComponent(roomId)}/chat/unread-count`,
      "GET",
      undefined,
      token
    );
    return result.data?.data?.unreadCount ?? 0;
  },
  markChatRead: async (roomId, token) => {
    const { api } = getEndpoints();
    const result = await apiRequest(
      `${api}/rooms/${encodeURIComponent(roomId)}/chat/read`,
      "POST",
      undefined,
      token
    );
    return result.data?.data;
  },
};

export const supportApi = {
  createReport: async (report, token) => {
    const { api } = getEndpoints();
    const result = await apiRequest(`${api}/support-reports`, "POST", report, token);
    return result.data?.data;
  },
  getMyReports: async (token) => {
    const { api } = getEndpoints();
    const result = await apiRequest(`${api}/support-reports/mine`, "GET", undefined, token);
    return result.data?.data || [];
  },
  getAdminReports: async (token, filters = {}) => {
    const { api } = getEndpoints();
    const query = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value) query.set(key, value);
    });
    const suffix = query.toString() ? `?${query.toString()}` : "";
    const result = await apiRequest(`${api}/support-reports/admin${suffix}`, "GET", undefined, token);
    return result.data?.data || [];
  },
  getAdminReport: async (reference, token) => {
    const { api } = getEndpoints();
    const result = await apiRequest(`${api}/support-reports/admin/${encodeURIComponent(reference)}`, "GET", undefined, token);
    return result.data?.data;
  },
  updateAdminReport: async (reference, updates, token) => {
    const { api } = getEndpoints();
    const result = await apiRequest(`${api}/support-reports/admin/${encodeURIComponent(reference)}/status`, "PATCH", updates, token);
    return result.data?.data;
  },
  addAdminNote: async (reference, note, token) => {
    const { api } = getEndpoints();
    const result = await apiRequest(`${api}/support-reports/admin/${encodeURIComponent(reference)}/notes`, "POST", { note }, token);
    return result.data?.data;
  },
};

export default {
  health: healthApi,
  auth: authApi,
  room: roomApi,
  support: supportApi,
};
