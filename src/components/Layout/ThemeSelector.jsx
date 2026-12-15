import React from 'react';
import { useTheme } from '../../contexts/ThemeContext';

const THEME_OPTIONS = [
  { value: 'minimalist', label: 'Minimalist' },
  { value: 'glass', label: 'Glassmorphism' },
  { value: 'bold', label: 'Cobalt Signal' },
  { value: 'warm', label: 'Warm & Cozy' },
  { value: 'crimson-circuit', label: 'Crimson Circuit' },
  { value: 'rosewave', label: 'Rosewave' },
  { value: 'verdant-pulse', label: 'Verdant Pulse' },
  { value: 'silver-noir', label: 'Silver Noir' },
  { value: 'ember-grove', label: 'Ember Grove' },
];

const ThemeSelector = ({ placement = 'floating', showModeToggle = true }) => {
  const { theme, setTheme, mode, toggleMode } = useTheme();
  const nextMode = mode === 'dark' ? 'light' : 'dark';

  return (
    <div className={`theme-controls theme-controls--${placement}`}>
      <label className="theme-selector">
        <span>Theme</span>
        <select
          aria-label="Choose appearance theme"
          value={theme}
          onChange={(event) => setTheme(event.target.value)}
        >
          {THEME_OPTIONS.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {showModeToggle && (
        <button
          type="button"
          className="theme-mode-toggle"
          onClick={toggleMode}
          aria-label={`Switch to ${nextMode} mode`}
          title={`Switch to ${nextMode} mode`}
        >
          <span aria-hidden="true">{mode === 'dark' ? '☀' : <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fillRule="evenodd" clipRule="evenodd" d="M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20ZM7.5 3.1a8.8 8.8 0 0 1 0 17.8 7 8.9 0 0 0 0-17.8Z" /></svg>}</span>
          <span>{mode === 'dark' ? 'Light mode' : 'Dark mode'}</span>
        </button>
      )}
    </div>
  );
};

export default ThemeSelector;
