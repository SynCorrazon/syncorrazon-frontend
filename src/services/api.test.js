import { roomApi, authApi, sessionApi, getBackendToken, saveConfiguredApiUrl, getBackendBaseUrl, supportApi } from './api';
import { setSessionId, onSessionInvalid } from './deviceSession';

const respond = (status, body) => ({
  ok: status >= 200 && status < 300,
  status,
  text: () => Promise.resolve(body === undefined ? '' : JSON.stringify(body)),
});

beforeEach(() => {
  localStorage.clear();
  global.fetch = jest.fn();
});

describe('apiRequest behaviour (via roomApi)', () => {
  it('sends the bearer token and session id and returns parsed data', async () => {
    setSessionId('sess-1');
    fetch.mockResolvedValue(respond(200, { roomCode: 'ABC234' }));
    const data = await roomApi.joinRoom('ABC234', 'tok');
    expect(data).toEqual({ roomCode: 'ABC234' });
    const [url, options] = fetch.mock.calls[0];
    expect(url).toMatch(/\/api\/v1\/rooms\/join$/);
    expect(options.method).toBe('POST');
    expect(options.headers.Authorization).toBe('Bearer tok');
    expect(options.headers['X-Session-Id']).toBe('sess-1');
    expect(JSON.parse(options.body)).toEqual({ roomCode: 'ABC234' });
  });

  it('omits auth headers when there is no token', async () => {
    fetch.mockResolvedValue(respond(200, {}));
    await authApi.requestPasswordReset(' A@B.com ');
    const [, options] = fetch.mock.calls[0];
    expect(options.headers.Authorization).toBeUndefined();
    expect(JSON.parse(options.body)).toEqual({ email: 'a@b.com' });
  });

  it('throws an error carrying status and payload on failure', async () => {
    fetch.mockResolvedValue(respond(409, { message: 'Already active', activeRoom: { id: 1 } }));
    await expect(roomApi.createRoom('https://youtu.be/abcdefghijk', 't')).rejects.toMatchObject({
      message: 'Already active',
      status: 409,
      payload: { activeRoom: { id: 1 } },
    });
  });

  it('falls back to a generic message', async () => {
    fetch.mockResolvedValue(respond(500, undefined));
    await expect(roomApi.getRooms('t')).rejects.toThrow('Request failed with status 500.');
  });

  it('reports a friendly error on network failure', async () => {
    fetch.mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(roomApi.getRooms('t')).rejects.toThrow(/Could not reach the backend/);
  });

  it.each(['SESSION_REVOKED', 'SESSION_REQUIRED'])('reports %s 401s to the session layer', async (code) => {
    const handler = jest.fn();
    const off = onSessionInvalid(handler);
    fetch.mockResolvedValue(respond(401, { code, message: 'no' }));
    await expect(roomApi.getRooms('t')).rejects.toThrow('no');
    expect(handler).toHaveBeenCalledWith(code);
    off();
  });

  it('does not report ordinary 401s as session problems', async () => {
    const handler = jest.fn();
    const off = onSessionInvalid(handler);
    fetch.mockResolvedValue(respond(401, { code: 'TOKEN_EXPIRED', message: 'expired' }));
    await expect(roomApi.getRooms('t')).rejects.toThrow('expired');
    expect(handler).not.toHaveBeenCalled();
    off();
  });

  it('url-encodes ids in paths', async () => {
    fetch.mockResolvedValue(respond(200, {}));
    await roomApi.getRoom('a/b c', 't');
    expect(fetch.mock.calls[0][0]).toMatch(/rooms\/a%2Fb%20c$/);
  });
});

describe('endpoint helpers', () => {
  it('createRoom omits the body url when none is given', async () => {
    fetch.mockResolvedValue(respond(200, {}));
    await roomApi.createRoom(undefined, 't');
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({});
  });

  it('sessionApi.requestTakeover unwraps the takeover', async () => {
    fetch.mockResolvedValue(respond(200, { takeover: { requestId: 'r1' } }));
    await expect(sessionApi.requestTakeover('t', 'Chrome on macOS')).resolves.toEqual({ requestId: 'r1' });
  });

  it('getUnreadChatCount defaults to 0', async () => {
    fetch.mockResolvedValue(respond(200, {}));
    await expect(roomApi.getUnreadChatCount('r', 't')).resolves.toBe(0);
  });

  it('getAdminReports builds a query from truthy filters only', async () => {
    fetch.mockResolvedValue(respond(200, { data: [] }));
    await supportApi.getAdminReports('t', { status: 'open', q: '' });
    expect(fetch.mock.calls[0][0]).toMatch(/support-reports\/admin\?status=open$/);
  });

  it('getBackendToken returns null without a user, otherwise the id token', async () => {
    await expect(getBackendToken(null)).resolves.toBeNull();
    await expect(getBackendToken({ getIdToken: () => Promise.resolve('x') })).resolves.toBe('x');
  });
});

describe('saveConfiguredApiUrl', () => {
  it('saves a trimmed url without trailing slash and uses it', () => {
    expect(saveConfiguredApiUrl(' https://api.example.com/// ')).toBe('https://api.example.com');
    expect(getBackendBaseUrl()).toBe('https://api.example.com');
  });

  it('strips a trailing /api/v1 from the base url', () => {
    saveConfiguredApiUrl('https://api.example.com/api/v1');
    expect(getBackendBaseUrl()).toBe('https://api.example.com');
  });

  it.each([
    ['', /Enter the backend URL/],
    ['not a url', /complete URL/],
    ['ftp://x.com', /HTTP or HTTPS/],
  ])('rejects %p', (value, message) => {
    expect(() => saveConfiguredApiUrl(value)).toThrow(message);
  });
});
