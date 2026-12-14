import React, {
  createContext,
  useContext,
  useLayoutEffect,
  useState,
} from 'react';

const THEME_STORAGE_KEY = 'syncorrazon-theme';
const MODE_STORAGE_KEY = 'syncorrazon-mode';
const THEMES = [
  'minimalist',
  'glass',
  'bold',
  'warm',
  'crimson-circuit',
  'rosewave',
  'verdant-pulse',
  'silver-noir',
  'ember-grove',
];

const ThemeContext = createContext(null);

const getStoredValue = (key, allowedValues, fallback) => {
  try {
    const value = window.localStorage.getItem(key);
    return allowedValues.includes(value) ? value : fallback;
  } catch {
    return fallback;
  }
};

const getInitialTheme = () =>
  getStoredValue(THEME_STORAGE_KEY, THEMES, 'minimalist');

const getInitialMode = () =>
  getStoredValue(MODE_STORAGE_KEY, ['dark', 'light'], 'dark');

export const ThemeProvider = ({ children }) => {
  const [theme, setTheme] = useState(getInitialTheme);
  const [mode, setMode] = useState(getInitialMode);

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.mode = mode;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
      window.localStorage.setItem(MODE_STORAGE_KEY, mode);
    } catch {
      // The selected appearance still works when storage is unavailable.
    }
  }, [theme, mode]);

  const toggleMode = () => {
    setMode((currentMode) => (currentMode === 'dark' ? 'light' : 'dark'));
  };

  return (
    <ThemeContext.Provider value={{ theme, setTheme, mode, setMode, toggleMode }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
