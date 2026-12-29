import {
  getSessionId,
  setSessionId,
  clearSessionId,
  onSessionInvalid,
  reportSessionInvalid,
  getDeviceLabel,
} from './deviceSession';

beforeEach(() => localStorage.clear());

describe('session id storage', () => {
  it('stores, reads and clears the id', () => {
    expect(getSessionId()).toBeNull();
    setSessionId('abc');
    expect(getSessionId()).toBe('abc');
    clearSessionId();
    expect(getSessionId()).toBeNull();
  });

  it('does not throw when storage is unavailable', () => {
    const spy = jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    expect(getSessionId()).toBeNull();
    spy.mockRestore();
  });
});

describe('invalid-session reporting', () => {
  it('notifies the registered handler and stops after unsubscribe', () => {
    const handler = jest.fn();
    const off = onSessionInvalid(handler);
    reportSessionInvalid('SESSION_REVOKED');
    expect(handler).toHaveBeenCalledWith('SESSION_REVOKED');
    off();
    reportSessionInvalid('SESSION_REVOKED');
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('a stale unsubscribe does not remove a newer handler', () => {
    const first = jest.fn();
    const second = jest.fn();
    const offFirst = onSessionInvalid(first);
    onSessionInvalid(second)
    offFirst();
    reportSessionInvalid('X');
    expect(second).toHaveBeenCalledWith('X');
  });

  it('does nothing without a handler', () => {
    expect(() => reportSessionInvalid('X')).not.toThrow();
  });
});

describe('getDeviceLabel', () => {
  const withUA = (ua) =>
    jest.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(ua);

  afterEach(() => jest.restoreAllMocks());

  it.each([
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120.0 Safari/537.36', 'Chrome on macOS'],
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0 Safari/537.36 Edg/120.0', 'Edge on Windows'],
    ['Mozilla/5.0 (Windows NT 10.0; rv:120.0) Gecko/20100101 Firefox/120.0', 'Firefox on Windows'],
    ['Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36', 'Chrome on Android'],
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Safari/604.1', 'Safari on iOS'],
  ])('labels %#', (ua, label) => {
    withUA(ua);
    expect(getDeviceLabel()).toBe(label);
  });
});
