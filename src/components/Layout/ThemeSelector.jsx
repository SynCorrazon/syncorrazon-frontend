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
];

const ThemeSelector = ({ placement = 'floating' }) => {
  const { theme, setTheme } = useTheme();

  return (
    <label className={`theme-selector theme-selector--${placement}`}>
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
  );
};

export default ThemeSelector;
