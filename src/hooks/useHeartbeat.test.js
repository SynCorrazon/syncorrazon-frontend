import { renderHook, act } from '@testing-library/react';
import useHeartbeat from './useHeartbeat';
import { playerControls } from '../utils/youtube';

jest.mock('../utils/youtube', () => ({
  playerControls: {
    getCurrentTime: jest.fn(),
    seekTo: jest.fn(),
    play: jest.fn(),
    pause: jest.fn(),
    isPlaying: jest.fn(),
  },
}));

const setup = (isLeader) => {
  let handler;
  const sendCommand = jest.fn();
  const onCommand = jest.fn((cb) => {
    handler = cb;
    return () => {};
  });
  const playerRef = { current: {} };
  const hook = renderHook(() => useHeartbeat({ isLeader, playerRef, sendCommand, onCommand }));
  return { hook, sendCommand, emit: (c) => act(() => handler(c)) };
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  playerControls.isPlaying.mockReturnValue(true);
});
afterEach(() => jest.useRealTimers());

describe('useHeartbeat', () => {
  it('leader broadcasts its timestamp every 500ms until stopped', () => {
    playerControls.getCurrentTime.mockReturnValue(42);
    const { hook, sendCommand } = setup(true);
    act(() => hook.result.current.startHeartbeat());
    act(() => jest.advanceTimersByTime(1500));
    expect(sendCommand).toHaveBeenCalledTimes(3);
    expect(sendCommand).toHaveBeenCalledWith({ type: 'heartbeat', timestamp: 42, playing: true });

    act(() => hook.result.current.stopHeartbeat());
    act(() => jest.advanceTimersByTime(2000));
    expect(sendCommand).toHaveBeenCalledTimes(3);
  });

  it('starting twice does not create duplicate intervals', () => {
    playerControls.getCurrentTime.mockReturnValue(1);
    const { hook, sendCommand } = setup(true);
    act(() => hook.result.current.startHeartbeat());
    act(() => hook.result.current.startHeartbeat());
    act(() => jest.advanceTimersByTime(500));
    expect(sendCommand).toHaveBeenCalledTimes(1);
  });

  it('follower stays green and does not seek when drift < 1s', () => {
    playerControls.getCurrentTime.mockReturnValue(10);
    const { hook, emit } = setup(false);
    emit({ type: 'heartbeat', timestamp: 10.5 });
    expect(hook.result.current.syncStatus).toBe('green');
    expect(playerControls.seekTo).not.toHaveBeenCalled();
  });

  it('follower auto-seeks to the leader on yellow drift (1-3s)', () => {
    playerControls.getCurrentTime.mockReturnValue(10);
    const { hook, emit } = setup(false);
    emit({ type: 'heartbeat', timestamp: 12 });
    expect(hook.result.current.syncStatus).toBe('yellow');
    expect(playerControls.seekTo).toHaveBeenCalledWith(expect.anything(), 12);
  });

  it('follower seeks then plays on orange drift (3-5s)', () => {
    playerControls.getCurrentTime.mockReturnValue(10);
    const { hook, emit } = setup(false);
    emit({ type: 'heartbeat', timestamp: 14 });
    expect(hook.result.current.syncStatus).toBe('orange');
    expect(playerControls.seekTo).toHaveBeenCalledWith(expect.anything(), 14);
    act(() => jest.advanceTimersByTime(300));
    expect(playerControls.play).toHaveBeenCalled();
  });

  it('follower runs the countdown on red drift (>5s) only once', () => {
    playerControls.getCurrentTime.mockReturnValue(10);
    const { hook, emit } = setup(false);
    emit({ type: 'heartbeat', timestamp: 30 });
    expect(hook.result.current.syncStatus).toBe('red');
    emit({ type: 'heartbeat', timestamp: 30 });
    act(() => jest.advanceTimersByTime(3700));
    expect(playerControls.seekTo).toHaveBeenCalledTimes(1);
    expect(playerControls.seekTo).toHaveBeenCalledWith(expect.anything(), 30);
    expect(playerControls.play).toHaveBeenCalledTimes(1);
  });

  it('leader ignores incoming heartbeats', () => {
    playerControls.getCurrentTime.mockReturnValue(10);
    const { hook, emit } = setup(true);
    emit({ type: 'heartbeat', timestamp: 99 });
    expect(hook.result.current.drift).toBe(0);
    expect(playerControls.seekTo).not.toHaveBeenCalled();
  });

  it('leader manual resync broadcasts a seek', () => {
    playerControls.getCurrentTime.mockReturnValue(55);
    const { hook, sendCommand } = setup(true);
    act(() => hook.result.current.manualResync());
    expect(sendCommand).toHaveBeenCalledWith({ type: 'seek', timestamp: 55 });
  });

  it('follower holds a clean pause (no seek loop) while the leader is paused', () => {
    playerControls.getCurrentTime.mockReturnValue(20);
    playerControls.isPlaying.mockReturnValue(true);
    const { emit } = setup(false);
    emit({ type: 'heartbeat', timestamp: 21.5, playing: false });
    expect(playerControls.pause).toHaveBeenCalledTimes(1);
    expect(playerControls.seekTo).toHaveBeenCalledWith(expect.anything(), 21.5);
    expect(playerControls.play).not.toHaveBeenCalled();
  });

  it('manual resync does not start playback when the leader is paused', () => {
    playerControls.getCurrentTime.mockReturnValue(0);
    playerControls.isPlaying.mockReturnValue(false);
    const { hook, emit } = setup(false);
    emit({ type: 'heartbeat', timestamp: 50, playing: false });
    jest.clearAllMocks();
    act(() => hook.result.current.manualResync());
    expect(playerControls.seekTo).toHaveBeenCalledWith(expect.anything(), 50);
    expect(playerControls.play).not.toHaveBeenCalled();
  });
});
