import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { io } from 'socket.io-client';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  onAuthStateChanged,
  updateProfile,
} from 'firebase/auth';
import { auth } from '../services/firebase';
import { getBackendBaseUrl, sessionApi } from '../services/api';
import {
  clearSessionId,
  getDeviceLabel,
  getSessionId,
  onSessionInvalid,
  reportSessionInvalid,
  setSessionId,
} from '../services/deviceSession';
import { useToast } from '../components/common/ToastContainer';
import { DeviceSwitchGate, TakeoverApprovalPrompt } from '../components/Auth/DeviceSession';

const HEARTBEAT_MS = 30000;
const POLL_MS = 2000;
const GATE_PHASES = ['blocked', 'waiting', 'denied', 'error'];

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const toast = useToast();
  const [currentUser, setCurrentUser] = useState(null);
  const [, setUserVersion] = useState(0);
  const [loading, setLoading] = useState(true);
  // phase: idle (signed out) | checking | active | blocked | waiting | denied | error
  const [session, setSession] = useState({ phase: 'idle' });
  const [incomingTakeover, setIncomingTakeover] = useState(null);
  const [responding, setResponding] = useState(false);

  const currentUserRef = useRef(null);
  const ignoreInvalidRef = useRef(false);

  const signup = (email, password) => {
    return createUserWithEmailAndPassword(auth, email, password);
  };

  const login = (email, password) => {
    return signInWithEmailAndPassword(auth, email, password);
  };

  const loginWithGoogle = () => {
    const provider = new GoogleAuthProvider();
    return signInWithPopup(auth, provider);
  };

  const logout = async () => {
    // Free this device's slot first so the account can be used elsewhere straight away.
    ignoreInvalidRef.current = true;
    try {
      if (auth.currentUser && getSessionId()) {
        await sessionApi.end(await auth.currentUser.getIdToken());
      }
    } catch {
      /* signing out must work even if the server can't be reached */
    }
    clearSessionId();
    try {
      return await signOut(auth);
    } finally {
      ignoreInvalidRef.current = false;
    }
  };

  const updateDisplayName = async (displayName) => {
    if (!currentUser) throw new Error('You must be signed in to update your profile.');
    const normalizedName = displayName.trim();
    if (normalizedName.length < 2 || normalizedName.length > 32) {
      throw new Error('Display name must be between 2 and 32 characters.');
    }
    await updateProfile(currentUser, { displayName: normalizedName });
    // Refresh the Firebase ID token so room presence receives the new name claim.
    await currentUser.getIdToken(true);
    setUserVersion((version) => version + 1);
    return normalizedName;
  };

  // ---- device session ---------------------------------------------------------

  /** Claim (or resume) this device's session. Shows the switch prompt if the account is in use elsewhere. */
  const establishSession = useCallback(async (user) => {
    setSession({ phase: 'checking' });
    try {
      const token = await user.getIdToken();
      const result = await sessionApi.claim(token, {
        deviceLabel: getDeviceLabel(),
        sessionId: getSessionId(),
      });
      if (currentUserRef.current?.uid !== user.uid) return;
      setSessionId(result.session.id);
      setSession({ phase: 'active' });
    } catch (error) {
      if (currentUserRef.current?.uid !== user.uid) return;
      if (error.status === 409 && error.payload?.code === 'SESSION_LIMIT_REACHED') {
        setSession({ phase: 'blocked', activeDevice: error.payload.activeDevice });
      } else {
        setSession({ phase: 'error', message: error.message });
      }
    }
  }, []);

  const handleTakeoverView = useCallback((view) => {
    if (view.status === 'approved' && view.session) {
      setSessionId(view.session.id);
      setSession({ phase: 'active' });
    } else if (view.status === 'denied') {
      setSession((current) =>
        view.resolution === 'cancelled' ? current : { phase: 'denied' }
      );
    } else {
      setSession({ phase: 'waiting', requestId: view.requestId, expiresAt: view.expiresAt });
    }
  }, []);

  const startSwitch = useCallback(async () => {
    const user = currentUserRef.current;
    if (!user) return;
    setSession({ phase: 'waiting', expiresAt: Date.now() + 30000 });
    try {
      const view = await sessionApi.requestTakeover(await user.getIdToken(), getDeviceLabel());
      handleTakeoverView(view);
    } catch (error) {
      const code = error.payload?.code;
      if (code === 'TAKEOVER_COOLDOWN' || code === 'CONFLICT') {
        setSession({ phase: 'blocked', message: error.message });
      } else {
        setSession({ phase: 'error', message: error.message });
      }
    }
  }, [handleTakeoverView]);

  /** Leave the switch prompt: tell the other device to stand down, then sign out. */
  const cancelSwitch = useCallback(async () => {
    const user = currentUserRef.current;
    ignoreInvalidRef.current = true;
    try {
      if (user && session.requestId) {
        await sessionApi.cancelTakeover(await user.getIdToken(), session.requestId);
      }
    } catch {
      /* best effort */
    }
    clearSessionId();
    try {
      await signOut(auth);
    } finally {
      ignoreInvalidRef.current = false;
    }
  }, [session.requestId]);

  // The backend says this device's session is no longer valid.
  useEffect(
    () =>
      onSessionInvalid(async (code) => {
        if (ignoreInvalidRef.current) return;
        if (code === 'SESSION_REVOKED') {
          ignoreInvalidRef.current = true;
          clearSessionId();
          toast.info('You were signed out because your account was opened on another device.', 8000);
          setIncomingTakeover(null);
          try {
            await signOut(auth);
          } finally {
            ignoreInvalidRef.current = false;
          }
        } else if (currentUserRef.current) {
          establishSession(currentUserRef.current);
        }
      }),
    [establishSession, toast]
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      currentUserRef.current = user;
      setCurrentUser(user);
      setIncomingTakeover(null);
      if (user) {
        establishSession(user);
      } else {
        setSession({ phase: 'idle' });
      }
      setLoading(false);
    });
    return unsubscribe;
  }, [establishSession]);

  // Waiting device: poll until the other device answers (or the request times out server-side).
  useEffect(() => {
    if (session.phase !== 'waiting' || !session.requestId) return undefined;
    let stopped = false;
    const timer = setInterval(async () => {
      const user = currentUserRef.current;
      if (!user) return;
      try {
        const view = await sessionApi.getTakeover(await user.getIdToken(), session.requestId);
        if (!stopped) handleTakeoverView(view);
      } catch (error) {
        if (!stopped) setSession({ phase: 'error', message: error.message });
      }
    }, POLL_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [session.phase, session.requestId, handleTakeoverView]);

  const activeUid = currentUser?.uid;
  const sessionActive = session.phase === 'active';

  // Active device: keep the session alive and listen for takeover requests / forced sign-out.
  useEffect(() => {
    if (!activeUid || !sessionActive) return undefined;

    const beat = async () => {
      const user = currentUserRef.current;
      if (!user) return;
      try {
        await sessionApi.heartbeat(await user.getIdToken());
      } catch {
        /* an invalid session is reported by the API layer; network blips are retried */
      }
    };
    const timer = setInterval(beat, HEARTBEAT_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') beat();
    };
    document.addEventListener('visibilitychange', onVisible);

    const socket = io(getBackendBaseUrl(), {
      auth: (callback) => {
        const user = currentUserRef.current;
        if (!user) return callback({});
        user
          .getIdToken()
          .then((token) => callback({ token, sessionId: getSessionId() }))
          .catch(() => callback({}));
      },
    });
    socket.on('session:takeover-request', setIncomingTakeover);
    socket.on('session:takeover-cancelled', ({ requestId }) =>
      setIncomingTakeover((current) => (current?.requestId === requestId ? null : current))
    );
    socket.on('session:revoked', () => {
      // Same path as a 401 SESSION_REVOKED.
      reportSessionInvalid('SESSION_REVOKED');
    });
    socket.on('connect_error', (error) => {
      if (error.message === 'SESSION_REVOKED' || error.message === 'SESSION_REQUIRED') {
        reportSessionInvalid(error.message);
      }
    });

    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      socket.disconnect();
    };
  }, [activeUid, sessionActive]);

  const respondToTakeover = async (approve) => {
    const request = incomingTakeover;
    const user = currentUserRef.current;
    if (!request || !user) return;
    setResponding(true);
    try {
      await sessionApi.respondToTakeover(await user.getIdToken(), request.requestId, approve);
    } catch {
      /* if it already resolved, the revoke/cancel event settles this device */
    } finally {
      setResponding(false);
      setIncomingTakeover(null);
    }
  };

  const value = {
    currentUser,
    loading,
    sessionReady: sessionActive,
    signup,
    login,
    loginWithGoogle,
    logout,
    updateDisplayName,
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading ? (
        <>
          {children}
          {currentUser && GATE_PHASES.includes(session.phase) && (
            <DeviceSwitchGate session={session} onSwitch={startSwitch} onCancel={cancelSwitch} />
          )}
          {incomingTakeover && sessionActive && (
            <TakeoverApprovalPrompt
              key={incomingTakeover.requestId}
              request={incomingTakeover}
              busy={responding}
              onRespond={respondToTakeover}
            />
          )}
        </>
      ) : (
        <div className="app-loading-screen" aria-label="SynCorrazon is starting">
          <span className="app-loading-wordmark">SynCorrazon</span>
          <span className="app-loading-indicator" aria-hidden="true" />
        </div>
      )}
    </AuthContext.Provider>
  );
};
