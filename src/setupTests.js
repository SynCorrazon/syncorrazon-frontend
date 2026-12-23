import '@testing-library/jest-dom';

// Silence React Router v6 "future flag" noise so real warnings stay visible.
const originalWarn = console.warn;
beforeAll(() => {
  jest.spyOn(console, 'warn').mockImplementation((...args) => {
    if (typeof args[0] === 'string' && args[0].includes('React Router Future Flag')) return;
    originalWarn(...args);
  });
});
