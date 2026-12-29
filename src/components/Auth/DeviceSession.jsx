import React, { useEffect, useState } from "react";
import "./DeviceSession.css";

const useCountdown = (expiresAt) => {
  const [seconds, setSeconds] = useState(() =>
    Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000))
  );
  useEffect(() => {
    if (!expiresAt) return undefined;
    const tick = () => setSeconds(Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [expiresAt]);
  return seconds;
};

const Waiting = ({ expiresAt, onCancel }) => {
  const seconds = useCountdown(expiresAt);
  return (
    <>
      <h1 id="device-session-title">Waiting for approval</h1>
      <p>
        We asked your other device to let you in. Approve the request there, or this device will
        be signed in automatically in <strong>{seconds}s</strong> if there is no answer.
      </p>
      <div className="device-session-actions">
        <button type="button" className="device-session-btn" onClick={onCancel}>Cancel</button>
      </div>
    </>
  );
};

/**
 * Full-screen prompt shown on a device that cannot sign in because the account is
 * already in use on another device (the free plan allows one at a time).
 */
export const DeviceSwitchGate = ({ session, onSwitch, onCancel }) => {
  const { phase, activeDevice, message, expiresAt } = session;

  return (
    <div className="device-session-overlay" role="dialog" aria-modal="true" aria-labelledby="device-session-title">
      <div className="device-session-card">
        {phase === "checking" && (
          <>
            <h1 id="device-session-title">Checking your account…</h1>
            <span className="app-loading-indicator" aria-hidden="true" />
          </>
        )}

        {phase === "blocked" && (
          <>
            <h1 id="device-session-title">Signed in on another device</h1>
            <p>
              Your plan allows one device at a time, and this account is currently in use
              {activeDevice?.deviceLabel ? <> on <strong>{activeDevice.deviceLabel}</strong></> : null}.
              Switch to this device? The other device will be asked to approve and will be signed out.
            </p>
            {message && <p className="device-session-error" role="alert">{message}</p>}
            <div className="device-session-actions">
              <button type="button" className="device-session-btn" onClick={onCancel}>Sign out</button>
              <button type="button" className="device-session-btn primary" onClick={onSwitch}>Switch to this device</button>
            </div>
          </>
        )}

        {phase === "waiting" && <Waiting expiresAt={expiresAt} onCancel={onCancel} />}

        {phase === "denied" && (
          <>
            <h1 id="device-session-title">Request declined</h1>
            <p>The other device chose to stay signed in. You can try again or sign out.</p>
            <div className="device-session-actions">
              <button type="button" className="device-session-btn" onClick={onCancel}>Sign out</button>
              <button type="button" className="device-session-btn primary" onClick={onSwitch}>Try again</button>
            </div>
          </>
        )}

        {phase === "error" && (
          <>
            <h1 id="device-session-title">Couldn’t verify this device</h1>
            <p className="device-session-error" role="alert">{message}</p>
            <div className="device-session-actions">
              <button type="button" className="device-session-btn" onClick={onCancel}>Sign out</button>
              <button type="button" className="device-session-btn primary" onClick={onSwitch}>Try again</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

/** Shown on the signed-in device when another device asks to take over. */
export const TakeoverApprovalPrompt = ({ request, busy, onRespond }) => {
  const seconds = useCountdown(request.expiresAt);
  return (
    <div className="device-session-overlay" role="alertdialog" aria-modal="true" aria-labelledby="takeover-title">
      <div className="device-session-card">
        <h1 id="takeover-title">Sign in on another device?</h1>
        <p>
          <strong>{request.deviceLabel}</strong> is trying to use your account. If you continue,
          you’ll be signed out here. If you don’t answer, it will be let in automatically in{" "}
          <strong>{seconds}s</strong>.
        </p>
        <div className="device-session-actions">
          <button type="button" className="device-session-btn" disabled={busy} onClick={() => onRespond(false)}>
            No, stay here
          </button>
          <button type="button" className="device-session-btn primary" disabled={busy} onClick={() => onRespond(true)}>
            Yes, switch
          </button>
        </div>
      </div>
    </div>
  );
};
