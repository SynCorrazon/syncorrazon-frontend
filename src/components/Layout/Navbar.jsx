import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../common/ToastContainer';
import LogoPlaceholder from '../common/LogoPlaceholder';
import ThemeSelector from './ThemeSelector';
import { useTheme } from '../../contexts/ThemeContext';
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
  const { logout } = useAuth();
  const toast = useToast();
  const { mode, toggleMode } = useTheme();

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

  const handleSignOut = async () => {
    try {
      if (roomCode && onLeave) {
        const didLeave = await onLeave();
        if (didLeave === false) return;
      }
      await logout();
      navigate('/login', { replace: true });
    } catch (error) {
      console.error('Sign-out failed:', error);
      toast.error('Could not sign out. Please try again.');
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
              className={`navbar-sync-status${
                isConnected ? ' is-connected' : ''
              }`}
              aria-live="polite"
            >
              <i /> Sync{' '}
              <strong>{isConnected ? syncStatusMessage : 'Waiting'}</strong>
            </span>
          </>
        )}
        <button
          type="button"
          className="navbar-mode-toggle"
          onClick={toggleMode}
          aria-label={`Switch to ${mode === 'dark' ? 'light' : 'dark'} mode`}
          title={`Switch to ${mode === 'dark' ? 'light' : 'dark'} mode`}
        >
          <span aria-hidden="true">{mode === 'dark' ? '☀' : '☾'}</span>
          <span>{mode === 'dark' ? 'Light mode' : 'Dark mode'}</span>
        </button>
        <details className="navbar-menu">
          <summary aria-label="Open room and account options">Menu</summary>
          <div className="navbar-menu-items">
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
            <ThemeSelector placement="navbar" showModeToggle={false} />
            <button
              className="navbar-button navbar-support-btn"
              onClick={() => navigate('/report-issue', { state: { from: pathname } })}
            >
              Report an issue
            </button>
            {!roomCode && pathname !== '/my-reports' && (
              <button className="navbar-button navbar-support-btn" onClick={() => navigate('/my-reports')}>
                My reports
              </button>
            )}
            {roomCode && (
              <>
                <span className="navbar-room-code">Room: {roomCode}</span>
                <button className="navbar-button navbar-invite-btn" onClick={handleCopyInvite}>
                  Copy Link
                </button>
                {onDeactivate && (
                  <button className="navbar-button navbar-leave-btn" onClick={onDeactivate} disabled={isLeaving}>
                    {isLeaving ? 'Ending…' : 'Deactivate Room'}
                  </button>
                )}
                {onLeave && (
                  <button className="navbar-button navbar-leave-btn" onClick={handleLeave} disabled={isLeaving}>
                    {isLeaving ? 'Leaving…' : 'Leave Room'}
                  </button>
                )}
              </>
            )}
            <button className="navbar-button navbar-signout-btn" onClick={handleSignOut} disabled={isLeaving}>
              Sign out
            </button>
          </div>
        </details>
      </div>
    </nav>
  );
};

export default Navbar;
