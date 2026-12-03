import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import LogoPlaceholder from '../common/LogoPlaceholder';
import ThemeSelector from './ThemeSelector';
import { useToast } from '../common/ToastContainer';
import './Navbar.css';

const Navbar = ({
  roomCode,
  onLeave,
  isConnected,
  syncStatusMessage,
  isChatExpanded,
  onChatToggle,
}) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const toast = useToast();

  const handleCopyInvite = async () => {
    if (!roomCode) return;
    const inviteLink = `${window.location.origin}/room/${roomCode}`;
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard access is unavailable in this browser.');
      }
      await navigator.clipboard.writeText(inviteLink);
      toast.success('Invite link copied!');
    } catch (error) {
      console.error('Copy invite link error:', error);
      toast.error('Could not copy the invite link. Please copy the room code instead.');
    }
  };

  const handleLeave = () => {
    if (onLeave) {
      onLeave();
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
        {!roomCode && pathname !== '/api-test' && (
          <button
            className="navbar-button navbar-api-btn"
            onClick={() => navigate('/api-test')}
          >
            API test
          </button>
        )}
        {!roomCode && pathname === '/api-test' && (
          <button
            className="navbar-button navbar-api-btn"
            onClick={() => navigate('/lobby')}
          >
            Back to rooms
          </button>
        )}
        <ThemeSelector placement="navbar" />
        {roomCode && (
          <>
            <button
              className="navbar-chat-btn"
              onClick={onChatToggle}
              aria-pressed={isChatExpanded}
              aria-label={`${isChatExpanded ? 'Close' : 'Open'} room chat`}
            >
              <span className="navbar-chat-label">Chat</span>
              <span>{isChatExpanded ? 'Close' : 'Open'}</span>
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
            <span className="navbar-room-code">Room: {roomCode}</span>
            <button
              className="navbar-button navbar-invite-btn"
              onClick={handleCopyInvite}
            >
              Copy Link
            </button>
          </>
        )}

        {roomCode && onLeave && (
          <button
            className="navbar-button navbar-leave-btn"
            onClick={handleLeave}
          >
            Leave Room
          </button>
        )}
      </div>
    </nav>
  );
};

export default Navbar;
