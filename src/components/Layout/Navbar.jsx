import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import LogoPlaceholder from '../common/LogoPlaceholder';
import { useTheme } from '../../contexts/ThemeContext';
import './Navbar.css';

const Navbar = ({
  roomCode,
  onLeave,
  onDeactivate,
  isLeaving = false,
  syncStatus = 'yellow',
  syncStatusMessage = 'Waiting for your friend',
}) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { mode, toggleMode } = useTheme();
  const nextMode = mode === 'dark' ? 'light' : 'dark';

  const handleCopyInvite = () => {
    const inviteLink = `${window.location.origin}/room/${roomCode}`;
    navigator.clipboard.writeText(inviteLink);
    alert('Invite link copied to clipboard!');
  };

  const handleLeave = async () => {
    if (onLeave) {
      const didLeave = await onLeave();
      if (didLeave === false) return;
    } else {
      navigate('/lobby');
    }
  };

  return (
    <nav className="navbar">
      <div className="navbar-left">
        <LogoPlaceholder />
      </div>
      <div className="navbar-right">
        <button
          type="button"
          className="navbar-icon-btn navbar-mode-toggle"
          onClick={toggleMode}
          aria-label={`Switch to ${nextMode} mode`}
          title={`Switch to ${nextMode} mode`}
        >
          <span className="navbar-mode-icon" aria-hidden="true">{mode === 'dark' ? <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
  <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.8" />
  <path d="M12 2v2.2M12 19.8V22M4.93 4.93l1.56 1.56m11.02 11.02 1.56 1.56M2 12h2.2m15.6 0H22M4.93 19.07l1.56-1.56M17.51 6.49l1.56-1.56" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
</svg> : <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
  <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5 8.5 8.5 0 1 0 20.5 14.5Z" fill="currentColor" />
</svg>}</span>
        </button>

        {roomCode ? (
          <div className="navbar-room-actions" aria-label={`Actions for room ${roomCode}`}>
            <button type="button" className="navbar-room-action" onClick={handleCopyInvite} aria-label="Copy room invite link" title="Copy invite link">
              <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></svg>
            </button>
            {onLeave && (
              <button type="button" className="navbar-room-action" onClick={handleLeave} disabled={isLeaving} aria-label="Leave room and return to lobby" title={isLeaving ? 'Leaving room…' : 'Leave room'}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/></svg>
              </button>
            )}
            {onDeactivate && (
              <button type="button" className="navbar-room-action navbar-room-action-danger" onClick={onDeactivate} disabled={isLeaving} aria-label="Deactivate room" title={isLeaving ? 'Deactivating room…' : 'Deactivate room (ends this room)'}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3"/></svg>
              </button>
            )}
          </div>
        ) : (
          <details className="navbar-menu">
            <summary aria-label="Open navigation menu" title="Menu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18" /></svg></summary>
            <div className="navbar-menu-items">
              <button className="navbar-button navbar-api-btn" onClick={() => navigate('/active-rooms')}><span aria-hidden="true">▣</span><span>Active rooms</span></button>
              <button className="navbar-button navbar-support-btn" onClick={() => navigate('/my-reports')}><span aria-hidden="true">⚑</span><span>Reports</span></button>
              {pathname !== '/settings' && <button className="navbar-button navbar-support-btn" onClick={() => navigate('/settings')}><span aria-hidden="true">⚙</span><span>Settings</span></button>}
              {pathname !== '/lobby' && <button className="navbar-button navbar-api-btn" onClick={() => navigate('/lobby')}><span aria-hidden="true">⌂</span><span>Back to lobby</span></button>}
            </div>
          </details>
        )}
      </div>
    </nav>
  );
};

export default Navbar;
