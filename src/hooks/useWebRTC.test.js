import { renderHook, act } from '@testing-library/react';
import useWebRTC from './useWebRTC';
import io from 'socket.io-client';
import { setSessionId } from '../services/deviceSession';

const mockToast = { success: jest.fn(), error: jest.fn(), info: jest.fn(), warning: jest.fn() };

jest.mock('socket.io-client', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('../components/common/ToastContainer', () => ({ useToast: () => mockToast }));
jest.mock('../services/api', () => ({ getBackendBaseUrl: () => 'http://backend.test' }));

let socket;
const makeSocket = () => {
  const handlers = {};
  return {
    connected: true,
    handlers,
    on: jest.fn((event, cb) => {
      handlers[event] = cb;
    }),
    emit: jest.fn(),
    disconnect: jest.fn(),
    timeout: jest.fn(() => ({ emit: jest.fn() })),
    fire: (event, payload) => handlers[event](payload),
  };
};

const user = { uid: 'me', getIdToken: jest.fn() };

const setup = async (roomId = 'ROOM1') => {
  const hook = renderHook(() => useWebRTC(roomId, user));
  await act(async () => {
    await hook.result.current.joinRoom();
  });
  return hook;
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'info').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
  localStorage.clear();
  user.getIdToken.mockResolvedValue('tok');
  socket = makeSocket();
  io.mockReturnValue(socket);
});
afterEach(() => {
  console.info.mockRestore();
  console.error.mockRestore();
});

describe('useWebRTC (room socket)', () => {
  it('connects with the token and session id, and joins the room on connect', async () => {
    setSessionId('sess-9');
    await setup();
    expect(io).toHaveBeenCalledWith('http://backend.test', {
      auth: { token: 'tok', sessionId: 'sess-9' },
    });
    act(() => socket.fire('connect'));
    expect(socket.emit).toHaveBeenCalledWith('join-room', { roomId: 'ROOM1' });
  });

  it('refuses to join without a room id or user', async () => {
    const hook = renderHook(() => useWebRTC('', user));
    await act(async () => {
      await hook.result.current.joinRoom();
    });
    expect(io).not.toHaveBeenCalled();
    expect(mockToast.error).toHaveBeenCalled();
  });

  it('only opens one socket if joinRoom is called twice', async () => {
    const hook = await setup();
    await act(async () => {
      await hook.result.current.joinRoom();
    });
    expect(io).toHaveBeenCalledTimes(1);
  });

  it('applies leader state and participants from room-joined', async () => {
    const hook = await setup();
    act(() =>
      socket.fire('room-joined', {
        peerId: 'p1',
        isLeader: true,
        participants: [{ userId: 'me' }],
      })
    );
    expect(hook.result.current.isLeader).toBe(true);
    expect(hook.result.current.peerId).toBe('p1');
    expect(hook.result.current.isConnected).toBe(false);
  });

  it('is connected only when another participant is present', async () => {
    const hook = await setup();
    act(() => socket.fire('room-joined', { isLeader: true, participants: [{ userId: 'me' }] }));
    act(() => socket.fire('participant-joined', { userId: 'friend', userName: 'Ada' }));
    expect(hook.result.current.isConnected).toBe(true);
    expect(mockToast.info).toHaveBeenCalledWith('Ada joined the room!');

    act(() => socket.fire('participant-left', { userId: 'friend', userName: 'Ada' }));
    expect(hook.result.current.isConnected).toBe(false);
  });

  it('does not duplicate a participant that joins twice', async () => {
    const hook = await setup();
    act(() => socket.fire('room-joined', { participants: [] }));
    act(() => socket.fire('participant-joined', { userId: 'f', userName: 'A' }));
    act(() => socket.fire('participant-joined', { userId: 'f', userName: 'A' }));
    expect(hook.result.current.participants).toHaveLength(1);
  });

  it('forwards sync commands to registered listeners until they unsubscribe', async () => {
    const hook = await setup();
    const listener = jest.fn();
    let off;
    act(() => {
      off = hook.result.current.onCommand(listener);
    });
    act(() => socket.fire('sync:command', { type: 'play', timestamp: 3 }));
    expect(listener).toHaveBeenCalledWith({ type: 'play', timestamp: 3 });
    off();
    act(() => socket.fire('sync:command', { type: 'pause' }));
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('a throwing listener does not stop others', async () => {
    const hook = await setup();
    const good = jest.fn();
    act(() => {
      hook.result.current.onCommand(() => {
        throw new Error('bad');
      });
      hook.result.current.onCommand(good);
    });
    act(() => socket.fire('sync:command', { type: 'play' }));
    expect(good).toHaveBeenCalled();
  });

  it('sendCommand emits only while connected', async () => {
    const hook = await setup();
    expect(hook.result.current.sendCommand({ type: 'play' })).toBe(true);
    expect(socket.emit).toHaveBeenCalledWith('sync:command', { type: 'play' });
    socket.connected = false;
    expect(hook.result.current.sendCommand({ type: 'play' })).toBe(false);
  });

  it('tracks connection state', async () => {
    const hook = await setup();
    act(() => socket.fire('connect'));
    expect(hook.result.current.isSocketConnected).toBe(true);
    act(() => socket.fire('disconnect'));
    expect(hook.result.current.isSocketConnected).toBe(false);
  });

  it('merges chat history and messages without duplicates, sorted by time', async () => {
    const hook = await setup();
    act(() =>
      socket.fire('chat:history', [
        { id: 'b', timestamp: '2024-01-01T00:00:02Z', text: 'two' },
        { id: 'a', timestamp: '2024-01-01T00:00:01Z', text: 'one' },
      ])
    );
    act(() => socket.fire('chat:message', { id: 'b', timestamp: '2024-01-01T00:00:02Z', text: 'two', userId: 'f' }));
    expect(hook.result.current.chatMessages.map((m) => m.id)).toEqual(['a', 'b']);
  });

  it('flags only messages from others as incoming', async () => {
    const hook = await setup();
    act(() => socket.fire('chat:message', { id: '1', userId: 'me', text: 'mine' }));
    expect(hook.result.current.latestIncomingMessage).toBeNull();
    act(() => socket.fire('chat:message', { id: '2', userId: 'friend', text: 'hi' }));
    expect(hook.result.current.latestIncomingMessage).toMatchObject({ id: '2' });
  });

  it('shows a friendly connection error once until reconnected', async () => {
    await setup();
    act(() => socket.fire('connect_error', { message: 'xhr poll error' }));
    act(() => socket.fire('connect_error', { message: 'xhr poll error' }));
    expect(mockToast.error).toHaveBeenCalledTimes(1);
    expect(mockToast.error.mock.calls[0][0]).toMatch(/trouble reaching the room server/);
    act(() => socket.fire('connect'));
    act(() => socket.fire('connect_error', { message: 'xhr poll error' }));
    expect(mockToast.error).toHaveBeenCalledTimes(2);
  });

  it('maps auth failures to a sign-in message', async () => {
    await setup();
    act(() => socket.fire('connect_error', { message: 'x', description: { status: 401 } }));
    expect(mockToast.error).toHaveBeenCalledWith('Your session may have expired. Please sign in again.');
  });

  describe('sendChatMessage', () => {
    it('rejects when not connected, empty, or too long', async () => {
      const hook = await setup();
      await expect(hook.result.current.sendChatMessage('   ')).rejects.toThrow(/up to 500/);
      await expect(hook.result.current.sendChatMessage('x'.repeat(501))).rejects.toThrow(/up to 500/);
      socket.connected = false;
      await expect(hook.result.current.sendChatMessage('hi')).rejects.toThrow(/not connected/);
    });

    it('resolves with the stored message on success', async () => {
      const hook = await setup();
      const emit = jest.fn((event, payload, cb) => cb(null, { success: true, message: { id: 'm1', text: 'hi' } }));
      socket.timeout.mockReturnValue({ emit });
      let result;
      await act(async () => {
        result = await hook.result.current.sendChatMessage('  hi ');
      });
      expect(emit.mock.calls[0][1]).toEqual({ text: 'hi' });
      expect(result).toEqual({ id: 'm1', text: 'hi' });
      expect(hook.result.current.chatMessages).toHaveLength(1);
    });

    it('rejects with the server error', async () => {
      const hook = await setup();
      socket.timeout.mockReturnValue({
        emit: (e, p, cb) => cb(null, { success: false, error: 'Rate limited' }),
      });
      await expect(hook.result.current.sendChatMessage('hi')).rejects.toThrow('Rate limited');
    });
  });

  it('leaveRoom emits leave, disconnects and resets state', async () => {
    const hook = await setup();
    act(() => socket.fire('room-joined', { isLeader: true, participants: [{ userId: 'f' }] }));
    act(() => hook.result.current.leaveRoom());
    expect(socket.emit).toHaveBeenCalledWith('leave-room', { roomId: 'ROOM1' });
    expect(socket.disconnect).toHaveBeenCalled();
    expect(hook.result.current.participants).toEqual([]);
    expect(hook.result.current.isLeader).toBe(false);
  });

  it('disconnects on unmount', async () => {
    const hook = await setup();
    hook.unmount();
    expect(socket.disconnect).toHaveBeenCalled();
  });

  it('reports a failure to get the id token', async () => {
    user.getIdToken.mockRejectedValue(new Error('no token'));
    await setup();
    expect(io).not.toHaveBeenCalled();
    expect(mockToast.error).toHaveBeenCalledWith('Could not verify your session for room presence.');
  });
});
