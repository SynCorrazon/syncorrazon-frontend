import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import ThemeSelector from '../Layout/ThemeSelector';

const AdminToolbar = () => {
  const { logout } = useAuth();
  const { mode, toggleMode } = useTheme();
  const nextMode = mode === 'dark' ? 'light' : 'dark';

  return (
    <div className="admin-toolbar">
      <button
        type="button"
        className="admin-icon-button"
        onClick={toggleMode}
        aria-label={`Switch to ${nextMode} mode`}
        title={`Switch to ${nextMode} mode`}
      >
        {mode === 'dark' ? <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
  <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.8" />
  <path d="M12 2v2.2M12 19.8V22M4.93 4.93l1.56 1.56m11.02 11.02 1.56 1.56M2 12h2.2m15.6 0H22M4.93 19.07l1.56-1.56M17.51 6.49l1.56-1.56" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
</svg> : <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
  <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5 8.5 8.5 0 1 0 20.5 14.5Z" fill="currentColor" />
</svg>}
      </button>

      <details className="admin-settings-menu">
        <summary className="admin-icon-button" aria-label="Open admin settings" title="Settings">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8.2 8.2 0 0 1-1.5.9l-.3 1.8h-2.8l-.3-1.8a8.2 8.2 0 0 1-1.5-.9l-1.7.7-1.4-2.4 1.4-1.1a7.4 7.4 0 0 1 0-1.8l-1.4-1.1 1.4-2.4 1.7.7a8.2 8.2 0 0 1 1.5-.9l.3-1.8h2.8l.3 1.8a8.2 8.2 0 0 1 1.5.9l1.7-.7 1.4 2.4-1.4 1.1a7.4 7.4 0 0 1 0 1.8Z" /></svg>
        </summary>
        <div className="admin-settings-popover">
          <p className="admin-settings-title">Settings</p>
          <div className="admin-settings-theme">
            <span className="admin-settings-label">Themes</span>
            <ThemeSelector placement="admin-menu" showModeToggle={false} />
          </div>
          <Link className="admin-settings-signup" to="/admin3962/api-test">API test bench</Link>
          <Link className="admin-settings-signup" to="/create-room">Go to app</Link>
          <button type="button" className="admin-settings-signout" onClick={logout}>Sign out</button>
        </div>
      </details>
    </div>
  );
};

export default AdminToolbar;
