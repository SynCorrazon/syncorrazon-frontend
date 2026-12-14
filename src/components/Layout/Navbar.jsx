import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import LogoPlaceholder from '../common/LogoPlaceholder';
import './Navbar.css';

const Navbar = ({
  roomCode,
  onLeave,
  onDeactivate,
  isLeaving = false,
  isConnected,
  syncStatusMessage,
  isChatExpanded,
  onChatToggle,
}) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();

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
          <>
            <button
              className="navbar-chat-btn"
              onClick={onChatToggle}
              aria-pressed={isChatExpanded}
              aria-label={`${isChatExpanded ? 'Close' : 'Open'} room chat`}
            >
              <span className="navbar-chat-label">Chat</span>
              <span>{isChatExpanded ? 'Open' : 'Closed'}</span>
            </button>
            <span
              className={`navbar-sync-status${isConnected ? ' is-connected' : ''}`}
              aria-live="polite"
            >
              <i /> Sync <strong>{isConnected ? syncStatusMessage : 'Waiting'}</strong>
            </span>
          </>
        )}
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
                {onDeactivate && (
                  <button className="navbar-button navbar-leave-btn" onClick={onDeactivate} disabled={isLeaving}>
                    {isLeaving ? 'Ending…' : 'Deactivate Room'}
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
          </div>
        </details>
      </div>
    </nav>
  );
};

export default Navbar;
