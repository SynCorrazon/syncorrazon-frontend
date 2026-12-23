import React from 'react';
import { render, screen, act, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AuthProvider, useAuth } from './AuthContext';
import { ToastProvider } from '../components/common/ToastContainer';
import { sessionApi } from '../services/api';
import { getSessionId, setSessionId, reportSessionInvalid } from '../services/deviceSession';
import { signOut, updateProfile, onAuthStateChanged } from 'firebase/auth';
import { io } from 'socket.io-client';

let authListener;
jest.mock('firebase/auth', () => ({
  createUserWithEmailAndPassword: jest.fn(),
  signInWithEmailAndPassword: jest.fn(),
  signInWithPopup: jest.fn(),
  GoogleAuthProvider: jest.fn(),
  signOut: jest.fn(),
  updateProfile: jest.fn(),
  onAuthStateChanged: jest.fn(),
}));
jest.mock('../services/firebase', () => ({ auth: { currentUser: null } }));
jest.mock('socket.io-client', () => ({ io: jest.fn() }));
jest.mock('../services/api', () => ({
  getBackendBaseUrl: () => 'http://backend.test',
  sessionApi: {
    claim: jest.fn(),
    requestTakeover: jest.fn(),
    getTakeover: jest.fn(),
    cancelTakeover: jest.fn(),
    respondToTakeover: jest.fn(),
    heartbeat: jest.fn(),
    end: jest.fn(),
  },
}));

const { auth } = require('../services/firebase');

let socketHandlers;
const makeUser = (uid = 'u1') => ({
  uid,
  displayName: 'Tife',
  getIdToken: jest.fn().mockResolvedValue('tok'),
});

let latest;
const Probe = () => {
  latest = useAuth();
  return (
    <div>
      <span data-testid="user">{latest.currentUser?.uid || 'none'}</span>
      <span data-testid="ready">{String(latest.sessionReady)}</span>
    </div>
  );
};

const mount = () =>
  render(
    <ToastProvider>
      <AuthProvider>
        <Probe />
      </AuthProvider>
    </ToastProvider>
  );

const signInAs = async (user) => {
  await act(async () => {
    authListener(user);
  });
  // Let the session claim settle so no state updates land after the test ends.
  await act(async () => {
    for (let i = 0; i < 10; i++) await Promise.resolve();
  });
};

beforeEach(() => {
  // CRA sets resetMocks, so implementations must be (re)installed for every test.
  onAuthStateChanged.mockImplementation((_auth, cb) => {
    authListener = cb;
    return () => {};
  });
  signOut.mockResolvedValue();
  updateProfile.mockResolvedValue();
  localStorage.clear();
  socketHandlers = {};
  io.mockImplementation(() => ({
    on: (event, cb) => {
      socketHandlers[event] = cb;
    },
    disconnect: jest.fn(),
  }));
  sessionApi.claim.mockResolvedValue({ session: { id: 'sess-1' } });
  sessionApi.heartbeat.mockResolvedValue();
  sessionApi.end.mockResolvedValue();
  auth.currentUser = null;
});

describe('AuthProvider', () => {
  it('shows a loading screen until Firebase reports the auth state', async () => {
    mount();
    expect(screen.getByLabelText('SynCorrazon is starting')).toBeInTheDocument();
    await act(async () => authListener(null));
    expect(screen.getByTestId('user')).toHaveTextContent('none');
    expect(screen.getByTestId('ready')).toHaveTextContent('false');
    expect(sessionApi.claim).not.toHaveBeenCalled();
  });

  it('claims a device session on sign-in and stores its id', async () => {
    mount();
    await signInAs(makeUser());
    await waitFor(() => expect(screen.getByTestId('ready')).toHaveTextContent('true'));
    expect(sessionApi.claim).toHaveBeenCalledWith(
      'tok',
      expect.objectContaining({ deviceLabel: expect.any(String) })
    );
    expect(getSessionId()).toBe('sess-1');
  });

  it('resumes an existing session id when claiming', async () => {
    setSessionId('old-sess');
    mount();
    await signInAs(makeUser());
    expect(sessionApi.claim).toHaveBeenCalledWith('tok', expect.objectContaining({ sessionId: 'old-sess' }));
  });

  it('shows the switch-device gate when the account is in use elsewhere', async () => {
    sessionApi.claim.mockRejectedValue(
      Object.assign(new Error('limit'), {
        status: 409,
        payload: { code: 'SESSION_LIMIT_REACHED', activeDevice: { deviceLabel: 'Chrome on Windows' } },
      })
    );
    mount();
    await signInAs(makeUser());
    expect(await screen.findByText('Signed in on another device')).toBeInTheDocument();
    expect(screen.getByText('Chrome on Windows')).toBeInTheDocument();
    expect(screen.getByTestId('ready')).toHaveTextContent('false');
  });

  it('becomes active after the other device approves a takeover', async () => {
    sessionApi.claim.mockRejectedValue(
      Object.assign(new Error('limit'), { status: 409, payload: { code: 'SESSION_LIMIT_REACHED' } })
    );
    sessionApi.requestTakeover.mockResolvedValue({
      status: 'approved',
      session: { id: 'sess-2' },
    });
    mount();
    await signInAs(makeUser());
    await act(async () => {
      await userEvent.click(await screen.findByRole('button', { name: /switch to this device/i }));
    });
    await waitFor(() => expect(screen.getByTestId('ready')).toHaveTextContent('true'));
    expect(getSessionId()).toBe('sess-2');
    expect(screen.queryByText('Signed in on another device')).not.toBeInTheDocument();
  });

  it('shows the declined state when the takeover is denied', async () => {
    sessionApi.claim.mockRejectedValue(
      Object.assign(new Error('limit'), { status: 409, payload: { code: 'SESSION_LIMIT_REACHED' } })
    );
    sessionApi.requestTakeover.mockResolvedValue({ status: 'denied', resolution: 'denied' });
    mount();
    await signInAs(makeUser());
    await act(async () => {
      await userEvent.click(await screen.findByRole('button', { name: /switch to this device/i }));
    });
    expect(await screen.findByText('Request declined')).toBeInTheDocument();
  });

  it('shows an error gate for unexpected claim failures', async () => {
    sessionApi.claim.mockRejectedValue(new Error('Server down'));
    mount();
    await signInAs(makeUser());
    expect(await screen.findByText(/couldn.t verify this device/i)).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Server down');
  });

  it('signs out locally when the session is revoked elsewhere', async () => {
    mount();
    await signInAs(makeUser());
    await waitFor(() => expect(screen.getByTestId('ready')).toHaveTextContent('true'));
    await act(async () => {
      reportSessionInvalid('SESSION_REVOKED');
    });
    await waitFor(() => expect(signOut).toHaveBeenCalled());
    expect(getSessionId()).toBeNull();
    expect(screen.getByText(/signed out because your account was opened on another device/i)).toBeInTheDocument();
  });

  it('re-claims the session when the backend says one is required', async () => {
    mount();
    await signInAs(makeUser());
    await waitFor(() => expect(sessionApi.claim).toHaveBeenCalledTimes(1));
    await act(async () => {
      reportSessionInvalid('SESSION_REQUIRED');
    });
    await waitFor(() => expect(sessionApi.claim).toHaveBeenCalledTimes(2));
    expect(signOut).not.toHaveBeenCalled();
  });

  it('prompts to approve an incoming takeover and sends the answer', async () => {
    sessionApi.respondToTakeover.mockResolvedValue({});
    mount();
    await signInAs(makeUser());
    await waitFor(() => expect(socketHandlers['session:takeover-request']).toBeDefined());
    await act(async () => {
      socketHandlers['session:takeover-request']({
        requestId: 'r1',
        deviceLabel: 'Safari on iOS',
        expiresAt: Date.now() + 30000,
      });
    });
    expect(screen.getByText('Safari on iOS')).toBeInTheDocument();
    await act(async () => {
      await userEvent.click(screen.getByRole('button', { name: /no, stay here/i }));
    });
    expect(sessionApi.respondToTakeover).toHaveBeenCalledWith('tok', 'r1', false);
    await waitFor(() => expect(screen.queryByText('Safari on iOS')).not.toBeInTheDocument());
  });

  it('removes the prompt when the requester cancels', async () => {
    mount();
    await signInAs(makeUser());
    await waitFor(() => expect(socketHandlers['session:takeover-request']).toBeDefined());
    await act(async () => {
      socketHandlers['session:takeover-request']({ requestId: 'r1', deviceLabel: 'X', expiresAt: Date.now() + 30000 });
    });
    await act(async () => {
      socketHandlers['session:takeover-cancelled']({ requestId: 'r1' });
    });
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('sends a session heartbeat every 30 seconds while active', async () => {
    jest.useFakeTimers();
    try {
      mount();
      await signInAs(makeUser());
      expect(screen.getByTestId('ready')).toHaveTextContent('true');
      await act(async () => {
        jest.advanceTimersByTime(30000);
      });
      expect(sessionApi.heartbeat).toHaveBeenCalledWith('tok');
    } finally {
      jest.useRealTimers();
    }
  });

  it('logout ends the session, clears the id and signs out', async () => {
    mount();
    const user = makeUser();
    await signInAs(user);
    await waitFor(() => expect(getSessionId()).toBe('sess-1'));
    auth.currentUser = user;
    await act(async () => {
      await latest.logout();
    });
    expect(sessionApi.end).toHaveBeenCalledWith('tok');
    expect(getSessionId()).toBeNull();
    expect(signOut).toHaveBeenCalled();
  });

  it('logout still signs out when the server cannot be reached', async () => {
    sessionApi.end.mockRejectedValue(new Error('offline'));
    mount();
    const user = makeUser();
    await signInAs(user);
    await waitFor(() => expect(getSessionId()).toBe('sess-1'));
    auth.currentUser = user;
    await act(async () => {
      await latest.logout();
    });
    expect(signOut).toHaveBeenCalled();
    expect(getSessionId()).toBeNull();
  });

  describe('updateDisplayName', () => {
    it('trims, validates and updates the profile', async () => {
      mount();
      const user = makeUser();
      await signInAs(user);
      await act(async () => {
        await expect(latest.updateDisplayName('  Ada  ')).resolves.toBe('Ada');
      });
      expect(updateProfile).toHaveBeenCalledWith(user, { displayName: 'Ada' });
      expect(user.getIdToken).toHaveBeenCalledWith(true);
    });

    it.each(['A', 'x'.repeat(33), '   '])('rejects %p', async (name) => {
      mount();
      await signInAs(makeUser());
      await expect(latest.updateDisplayName(name)).rejects.toThrow(/between 2 and 32/);
      expect(updateProfile).not.toHaveBeenCalled();
    });

    it('requires a signed-in user', async () => {
      mount();
      await act(async () => authListener(null));
      await expect(latest.updateDisplayName('Ada')).rejects.toThrow(/signed in/);
    });
  });

  it('useAuth throws outside the provider', () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Probe />)).toThrow(/within an AuthProvider/);
    console.error.mockRestore();
  });
});
