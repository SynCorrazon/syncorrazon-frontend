import { generateRoomCode, isValidRoomCode } from './roomCode';

describe('roomCode', () => {
  it('generates 6-char codes without confusing characters', () => {
    for (let i = 0; i < 200; i++) {
      const code = generateRoomCode();
      expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
      expect(isValidRoomCode(code)).toBe(true);
    }
  });

  it('accepts lowercase valid codes', () => {
    expect(isValidRoomCode('abc234')).toBe(true);
  });

  it.each([null, undefined, '', 'ABC12', 'ABC1234', 'ABC0O1', 'ABC-23'])(
    'rejects %p',
    (code) => {
      expect(isValidRoomCode(code)).toBe(false);
    }
  );
});
