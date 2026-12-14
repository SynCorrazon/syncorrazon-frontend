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
  isChatExpanded,
  onChatToggle,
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
        {roomCode && (
          <div className={`navbar-sync-indicator sync-health-${syncStatus}`} role="status" aria-live="polite">
            <i aria-hidden="true" />
            <span>{syncStatusMessage}</span>
          </div>
        )}
        {roomCode && (
          <button
            type="button"
            className="navbar-icon-btn navbar-chat-btn"
            onClick={onChatToggle}
            aria-pressed={isChatExpanded}
            aria-label={`${isChatExpanded ? 'Close' : 'Open'} room chat`}
            title={`${isChatExpanded ? 'Close' : 'Open'} chat`}
          >
            {isChatExpanded ? (
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M3 8.5 12 15l9-6.5" />
                <path d="M3 8.5V19h18V8.5" />
                <path d="m3 8.5 2-3h14l2 3" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="3" y="5" width="18" height="14" rx="2" />
                <path d="m4 7 8 6 8-6" />
              </svg>
            )}
          </button>
        )}

        <button
          type="button"
          className="navbar-icon-btn navbar-mode-toggle"
          onClick={toggleMode}
          aria-label={`Switch to ${nextMode} mode`}
          title={`Switch to ${nextMode} mode`}
        >
          <span aria-hidden="true">{mode === 'dark' ? '☀' : '☾'}</span>
        </button>

        <details className="navbar-menu">
          <summary aria-label="Open room and account options">Menu</summary>
          <div className="navbar-menu-items">
            {roomCode && (
              <>
                <span className="navbar-room-code">Room: {roomCode}</span>
                <button className="navbar-button navbar-invite-btn" onClick={handleCopyInvite}>
                  Copy Link
                </button>
                {onLeave && (
                  <button className="navbar-button navbar-leave-btn" onClick={handleLeave} disabled={isLeaving}>
                    {isLeaving ? 'Leaving…' : 'Leave Room'}
                  </button>
                )}
              </>
            )}
            {!roomCode && pathname !== '/api-test' && (
              <button className="navbar-button navbar-api-btn" onClick={() => navigate('/api-test')}>
                API test
              </button>
            )}
            {!roomCode && pathname === '/api-test' && (
              <button className="navbar-button navbar-api-btn" onClick={() => navigate('/lobby')}>
                Back to rooms
              </button>
            )}
            <button
              className="navbar-button navbar-support-btn"
              onClick={() => navigate('/report-issue', { state: { from: pathname } })}
            >
              Report
            </button>
            {!roomCode && pathname !== '/my-reports' && (
              <button className="navbar-button navbar-support-btn" onClick={() => navigate('/my-reports')}>
                My reports
              </button>
            )}
            {pathname !== '/settings' && (
              <button className="navbar-button navbar-support-btn" onClick={() => navigate('/settings')}>
                Settings
              </button>
            )}
            {roomCode && onDeactivate && (
              <button className="navbar-button navbar-leave-btn" onClick={onDeactivate} disabled={isLeaving}>
                {isLeaving ? 'Ending…' : 'Deactivate Room'}
              </button>
            )}
          </div>
        </details>
      </div>
    </nav>
  );
};

export default Navbar;
