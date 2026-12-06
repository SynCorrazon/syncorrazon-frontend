// src/components/Chat/ChatOverlay.jsx

/*
  INSTRUCTIONS FOR ME (CHISOM):
  1. This is the chat overlay – it sits on top of the video player.
  2. It receives persisted room messages from the authenticated backend socket.
  3. The backend stores messages under the canonical room document ID.
  4. It shows: user avatar, username, message text, timestamp (on hover).
  5. It collapses into a small bubble icon when not in use.
  6. It's bottom-right corner, semi-transparent with blur effect.
  7. For full-screen mode: floating keyboard + brief toast messages appear.
*/

import React, { useState, useEffect, useRef } from 'react';
import { useToast } from '../common/ToastContainer';
import './ChatOverlay.css';

const ChatOverlay = ({
  currentUser,
  messages = [],
  onSendMessage,
  isChatConnected,
  isPeerConnected,
  isExpanded,
  setIsExpanded,
  isFullscreen = false,
}) => {
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [internalExpanded, setInternalExpanded] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const seenMessageIdsRef = useRef(new Set());
  const toast = useToast();
  const chatExpanded =
    typeof isExpanded === 'boolean' ? isExpanded : internalExpanded;

  const toggleChat = () => {
    const nextExpanded = !chatExpanded;
    setIsExpanded?.(nextExpanded);
    if (typeof isExpanded !== 'boolean') setInternalExpanded(nextExpanded);
    if (nextExpanded) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  };

  useEffect(() => {
    const newMessages = messages.filter((message) => !seenMessageIdsRef.current.has(message.id));
    if (!chatExpanded && seenMessageIdsRef.current.size > 0) {
      const incomingMessages = newMessages.filter((message) => message.userId !== currentUser?.uid);
      setUnreadCount((count) => count + incomingMessages.length);
      if (isFullscreen && incomingMessages.length > 0) {
        const latestMessage = incomingMessages[incomingMessages.length - 1];
        const sender = latestMessage.userName || 'Your friend';
        const preview = String(latestMessage.text || '').trim();
        toast.info(`${sender}: ${preview.slice(0, 90)}${preview.length > 90 ? '…' : ''}`);
      }
    }
    messages.forEach((message) => seenMessageIdsRef.current.add(message.id));
  }, [messages, chatExpanded, currentUser?.uid, isFullscreen]);

  // Auto-scroll to bottom when messages update
  useEffect(() => {
    if (messagesEndRef.current && chatExpanded) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, chatExpanded]);

  // Mark messages as read when expanded
  useEffect(() => {
    if (chatExpanded) {
      setUnreadCount(0);
    }
  }, [chatExpanded]);

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!input.trim() || !onSendMessage || !isChatConnected || isSending) return;

    try {
      setIsSending(true);
      await onSendMessage(input.trim());
      setInput('');
    } catch (error) {
      console.error('Error sending message:', error);
      toast.error(error.message || 'Failed to send message.');
    } finally {
      setIsSending(false);
    }
  };

  // Format timestamp
  const formatTime = (timestamp) => {
    if (!timestamp) return '';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div
      className={`chat-overlay ${isFullscreen ? 'chat-overlay-fullscreen' : ''} ${
        chatExpanded ? 'chat-overlay-expanded' : 'chat-overlay-collapsed'
      }`}
    >
      {/* Collapsed state – bubble icon */}
      {!chatExpanded && (
        <button
          className="chat-bubble"
          onClick={toggleChat}
          aria-label="Open watch chat"
        >
          <svg
            className="chat-bubble-icon"
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-6.5A7.5 7.5 0 1 1 20 11.5Z" />
          </svg>
          {unreadCount > 0 && (
            <span className="chat-bubble-badge">{unreadCount}</span>
          )}
        </button>
      )}

      {/* Expanded state – chat panel */}
      {isExpanded && (
        <div className="chat-panel">
          {/* Header */}
          <div className="chat-header">
            <div>
              <span className="chat-header-title">Watch Chat</span>
              <span className="chat-online">
                {!isChatConnected
                  ? 'Connecting chat…'
                  : isPeerConnected
                    ? 'You’re watching together'
                    : 'Chat is ready · Waiting for your friend'}
              </span>
            </div>
            <button
              className="chat-header-close"
              onClick={toggleChat}
              aria-label="Close watch chat"
            >
              ✕
            </button>
          </div>

          {/* Messages */}
          <div className="chat-messages">
            {messages.length === 0 ? (
              <div className="chat-empty">
                <p>No messages yet</p>
                <p className="chat-empty-sub">Start the conversation! 💬</p>
              </div>
            ) : (
              messages.map((message) => {
                const isOwn = message.userId === currentUser?.uid;
                return (
                  <div
                    key={message.id}
                    className={`chat-message ${
                      isOwn ? 'chat-message-own' : 'chat-message-other'
                    }`}
                  >
                    <div className="chat-message-avatar">
                      {message.userName?.[0]?.toUpperCase() || '?'}
                    </div>
                    <div className="chat-message-content">
                      <div className="chat-message-header">
                        <span className="chat-message-username">
                          {message.userName || 'Anonymous'}
                        </span>
                        <span className="chat-message-time">
                          {formatTime(message.timestamp)}
                        </span>
                      </div>
                      <p className="chat-message-text">{message.text}</p>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <form className="chat-input-form" onSubmit={sendMessage}>
            <input
              ref={inputRef}
              type="text"
              className="chat-input"
              placeholder="Say something..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={500}
            />
            <button
              type="submit"
              className="chat-send-btn"
              disabled={!input.trim() || !isChatConnected || isSending}
            >
              Send <span aria-hidden="true">→</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

export default ChatOverlay;

