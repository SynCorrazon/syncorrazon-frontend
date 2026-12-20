// Device session: the backend allows a limited number of signed-in devices per
// plan (one on the free plan). This module remembers which session this browser
// owns and lets the API layer report when the backend says it is no longer valid.

const SESSION_KEY = "syncorrazon_session_id";

export const getSessionId = () => {
  try {
    return window.localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
};

export const setSessionId = (id) => {
  try {
    window.localStorage.setItem(SESSION_KEY, id);
  } catch {
    /* storage unavailable: the session then lasts until the next page load */
  }
};

export const clearSessionId = () => {
  try {
    window.localStorage.removeItem(SESSION_KEY);
  } catch {
    /* ignore */
  }
};

let invalidHandler = null;

/** AuthContext registers here so api.js can report SESSION_REVOKED / SESSION_REQUIRED responses. */
export const onSessionInvalid = (handler) => {
  invalidHandler = handler;
  return () => {
    if (invalidHandler === handler) invalidHandler = null;
  };
};

export const reportSessionInvalid = (code) => {
  if (invalidHandler) invalidHandler(code);
};

/** A short human label such as "Chrome on macOS", shown to the user on their other device. */
export const getDeviceLabel = () => {
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  const browser =
    /Edg\//.test(ua) ? "Edge"
    : /OPR\//.test(ua) ? "Opera"
    : /Firefox\//.test(ua) ? "Firefox"
    : /Chrome\//.test(ua) ? "Chrome"
    : /Safari\//.test(ua) ? "Safari"
    : "Browser";
  const os =
    /Windows/.test(ua) ? "Windows"
    : /iPhone|iPad|iPod/.test(ua) ? "iOS"
    : /Android/.test(ua) ? "Android"
    : /Mac OS X/.test(ua) ? "macOS"
    : /Linux/.test(ua) ? "Linux"
    : "an unknown system";
  return `${browser} on ${os}`;
};
