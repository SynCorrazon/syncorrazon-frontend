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
          <span className="theme-mode-icon" aria-hidden="true">{mode === 'dark' ? <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
  <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.8" />
  <path d="M12 2v2.2M12 19.8V22M4.93 4.93l1.56 1.56m11.02 11.02 1.56 1.56M2 12h2.2m15.6 0H22M4.93 19.07l1.56-1.56M17.51 6.49l1.56-1.56" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
</svg> : <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
  <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5 8.5 8.5 0 1 0 20.5 14.5Z" fill="currentColor" />
</svg>}</span>
          <span>{mode === 'dark' ? 'Light mode' : 'Dark mode'}</span>
        </button>
      )}
    </div>
  );
};

export default ThemeSelector;
