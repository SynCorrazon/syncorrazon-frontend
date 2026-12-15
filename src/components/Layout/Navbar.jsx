import React from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { getBackendToken, roomApi } from '../../services/api';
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
  const { currentUser } = useAuth();
  const { mode, toggleMode } = useTheme();
  const nextMode = mode === 'dark' ? 'light' : 'dark';

  const handleBackToRoom = async () => {
    const lobby = () => navigate('/lobby');
    if (!currentUser?.uid) return lobby();
    const storageKey = `syncorrazon-last-room-${currentUser.uid}`;
    let savedRoom;
    try { savedRoom = JSON.parse(window.localStorage.getItem(storageKey) || 'null'); } catch { savedRoom = null; }
    if (!savedRoom?.roomCode) return lobby();
    try {
      const token = await getBackendToken(currentUser);
      if (!token) return lobby();
      const room = await roomApi.getRoom(savedRoom.roomCode, token);
      if (!room?.isActive || !room.participants?.includes(currentUser.uid)) {
        window.localStorage.removeItem(storageKey);
        return lobby();
      }
      navigate(`/room/${room.roomCode || savedRoom.roomCode}`);
    } catch {
      window.localStorage.removeItem(storageKey);
      lobby();
    }
  };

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
      {roomCode && (
        <div className={`navbar-sync-indicator sync-health-${syncStatus}`} role="status" aria-live="polite">
          <i aria-hidden="true" />
          <span>{syncStatusMessage}</span>
        </div>
      )}

      <div className="navbar-right">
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
                <path d="M3 8.5 12 2l9 6.5" />
                <path d="M3 8.5V19h18V8.5" />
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
          <span className="navbar-mode-icon" aria-hidden="true">{mode === 'dark' ? <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
  <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.8" />
  <path d="M12 2v2.2M12 19.8V22M4.93 4.93l1.56 1.56m11.02 11.02 1.56 1.56M2 12h2.2m15.6 0H22M4.93 19.07l1.56-1.56M17.51 6.49l1.56-1.56" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
</svg> : <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
  <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5 8.5 8.5 0 1 0 20.5 14.5Z" fill="currentColor" />
</svg>}</span>
        </button>

        <details className="navbar-menu">
          <summary aria-label="Open navigation menu" title="Menu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18" /></svg></summary>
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
            {!roomCode && pathname !== '/lobby' && (
              <button className="navbar-button navbar-api-btn" onClick={handleBackToRoom}>
                Back to room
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
