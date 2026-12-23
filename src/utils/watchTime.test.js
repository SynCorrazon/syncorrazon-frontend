import {
  addWatchTime,
  getWatchTime,
  hasExceededFreeTier,
  getRemainingWatchTime,
  getRemainingWatchTimeFormatted,
  isWatchTimeLow,
  resetWatchTime,
} from './watchTime';

beforeEach(() => {
  localStorage.clear();
});

describe('watchTime', () => {
  it('starts at zero with the full 90 minute allowance', () => {
    expect(getWatchTime()).toBe(0);
    expect(getRemainingWatchTime()).toBe(90);
    expect(hasExceededFreeTier()).toBe(false);
  });

  it('accumulates minutes', () => {
    addWatchTime(10);
    addWatchTime(5);
    expect(getWatchTime()).toBe(15);
    expect(getRemainingWatchTime()).toBe(75);
  });

  it('caps at the free tier limit and flags it as exceeded', () => {
    addWatchTime(500);
    expect(getWatchTime()).toBe(90);
    expect(hasExceededFreeTier()).toBe(true);
    expect(getRemainingWatchTime()).toBe(0);
  });

  it('formats remaining time', () => {
    expect(getRemainingWatchTimeFormatted()).toBe('1h 30m');
    addWatchTime(45);
    expect(getRemainingWatchTimeFormatted()).toBe('45m');
  });

  it('flags low time when 5 minutes or fewer remain', () => {
    addWatchTime(84);
    expect(isWatchTimeLow()).toBe(false);
    addWatchTime(1);
    expect(isWatchTimeLow()).toBe(true);
    addWatchTime(10);
    expect(isWatchTimeLow()).toBe(false);
  });

  it('resets usage from a previous day', () => {
    localStorage.setItem(
      'syncorrazon_watch_time',
      JSON.stringify({ date: '2000-01-01', minutes: 80 })
    );
    expect(getWatchTime()).toBe(0);
  });

  it('survives corrupted storage', () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    localStorage.setItem('syncorrazon_watch_time', '{not json');
    expect(getWatchTime()).toBe(0);
    console.error.mockRestore();
  });

  it('resetWatchTime clears usage', () => {
    addWatchTime(30);
    resetWatchTime();
    expect(getWatchTime()).toBe(0);
  });
});
