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
  unreadCount = 0,
}) => {
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [internalExpanded, setInternalExpanded] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [panelDragOffset, setPanelDragOffset] = useState({ x: 0, y: 0 });
  const [panelHeight, setPanelHeight] = useState(null);
  const panelResizeRef = useRef(null);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const bubbleDragRef = useRef(null);
  const panelDragRef = useRef(null);
  const suppressBubbleClickRef = useRef(false);
  const toast = useToast();
  const chatExpanded =
    typeof isExpanded === 'boolean' ? isExpanded : internalExpanded;

  const handleBubblePointerDown = (event) => {
    if (event.button !== 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    bubbleDragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: dragOffset.x,
      originY: dragOffset.y,
      rect,
      moved: false,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const handleBubblePointerMove = (event) => {
    const drag = bubbleDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    const deltaX = event.clientX - drag.startX;
    const deltaY = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(deltaX, deltaY) < 5) return;

    drag.moved = true;
    suppressBubbleClickRef.current = true;
    const baseLeft = drag.rect.left - drag.originX;
    const baseRight = drag.rect.right - drag.originX;
    const baseTop = drag.rect.top - drag.originY;
    const baseBottom = drag.rect.bottom - drag.originY;
    const viewport = window.visualViewport;
    const viewportWidth = viewport?.width ?? window.innerWidth;
    const viewportHeight = viewport?.height ?? window.innerHeight;
    const viewportLeft = viewport?.offsetLeft ?? 0;
    const viewportTop = viewport?.offsetTop ?? 0;
    const minX = viewportLeft + 8 - baseLeft;
    const maxX = viewportLeft + viewportWidth - 8 - baseRight;
    const minY = viewportTop + 8 - baseTop;
    const maxY = viewportTop + viewportHeight - 8 - baseBottom;

    setDragOffset({
      x: Math.min(maxX, Math.max(minX, drag.originX + deltaX)),
      y: Math.min(maxY, Math.max(minY, drag.originY + deltaY)),
    });
  };

  const handleBubblePointerUp = (event) => {
    if (bubbleDragRef.current?.pointerId !== event.pointerId) return;
    if (bubbleDragRef.current.moved) suppressBubbleClickRef.current = true;
    bubbleDragRef.current = null;
  };

  const handleBubbleClick = (event) => {
    if (suppressBubbleClickRef.current) {
      suppressBubbleClickRef.current = false;
      event.preventDefault();
      return;
    }
    toggleChat();
  };

  const handlePanelResizePointerDown = (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.stopPropagation();
    const panel = event.currentTarget.closest('.chat-panel');
    if (!panel) return;
    panelResizeRef.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      startHeight: panel.getBoundingClientRect().height,
    };
    panel.setPointerCapture?.(event.pointerId);
    event.preventDefault();
  };

  const handlePanelResizePointerMove = (event) => {
    const resize = panelResizeRef.current;
    if (!resize || resize.pointerId !== event.pointerId) return;
    event.preventDefault();
    const minHeight = window.matchMedia('(max-width: 768px)').matches ? 120 : 150;
    const maxHeight = Math.max(minHeight, Math.min(window.innerHeight * 0.75, window.innerHeight - 96));
    const nextHeight = resize.startHeight + resize.startY - event.clientY;
    setPanelHeight(Math.min(maxHeight, Math.max(minHeight, nextHeight)));
  };

  const handlePanelResizePointerUp = (event) => {
    if (panelResizeRef.current?.pointerId === event.pointerId) panelResizeRef.current = null;
  };

  const handlePanelPointerDown = (event) => {
    if (event.button !== 0 || event.target.closest('button')) return;
    panelDragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: panelDragOffset.x,
      originY: panelDragOffset.y,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const handlePanelPointerMove = (event) => {
    const drag = panelDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const panel = event.currentTarget.closest('.chat-overlay')?.querySelector('.chat-panel');
    if (!panel) return;
    const rect = panel.getBoundingClientRect();
    const nextX = drag.originX + event.clientX - drag.startX;
    const nextY = drag.originY + event.clientY - drag.startY;
    const viewport = window.visualViewport;
    const viewportWidth = viewport?.width ?? window.innerWidth;
    const viewportHeight = viewport?.height ?? window.innerHeight;
    const viewportLeft = viewport?.offsetLeft ?? 0;
    const viewportTop = viewport?.offsetTop ?? 0;
    // Keep the entire panel reachable so a swipe cannot throw it off-screen.
    const minX = viewportLeft + 8 - (rect.left - panelDragOffset.x);
    const maxX = viewportLeft + viewportWidth - 8 - (rect.right - panelDragOffset.x);
    const minY = viewportTop + 8 - (rect.top - panelDragOffset.y);
    const maxY = viewportTop + viewportHeight - 8 - (rect.bottom - panelDragOffset.y);
    setPanelDragOffset({
      x: Math.min(maxX, Math.max(minX, nextX)),
      y: Math.min(maxY, Math.max(minY, nextY)),
    });
  };

  const handlePanelPointerUp = (event) => {
    if (panelDragRef.current?.pointerId === event.pointerId) panelDragRef.current = null;
  };

  const toggleChat = () => {
    const nextExpanded = !chatExpanded;
    setIsExpanded?.(nextExpanded);
    if (typeof isExpanded !== 'boolean') setInternalExpanded(nextExpanded);
    if (!nextExpanded) {
      setPanelHeight(null);
      setPanelDragOffset({ x: 0, y: 0 });
    }
    // On touch devices, focusing the input raises the keyboard immediately, which
    // collapses the panel to its input-only layout and hides the resize handle.
    // Let people tap the input themselves; keep autofocus for mouse/keyboard users.
    const isTouchDevice = window.matchMedia?.('(pointer: coarse)').matches;
    if (nextExpanded && !isTouchDevice) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  };

  // Auto-scroll to bottom when messages update
  useEffect(() => {
    if (messagesEndRef.current && chatExpanded) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, chatExpanded]);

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
      style={!chatExpanded ? { transform: `translate(${dragOffset.x}px, ${dragOffset.y}px)` } : undefined}
    >
      {/* Collapsed state – bubble icon */}
      {!chatExpanded && (
        <button
          className="chat-bubble"
          onClick={handleBubbleClick}
          onPointerDown={handleBubblePointerDown}
          onPointerMove={handleBubblePointerMove}
          onPointerUp={handleBubblePointerUp}
          onPointerCancel={handleBubblePointerUp}
          aria-label={unreadCount > 0 ? `Open watch chat, ${unreadCount} unread messages. Drag to move.` : 'Open watch chat. Drag to move.'}
          title="Drag to move"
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
            <span className="chat-bubble-badge" aria-label={`${unreadCount} unread messages`}>
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>
      )}

      {/* Expanded state – chat panel */}
      {chatExpanded && (
        <div
          className="chat-panel"
          onPointerMove={handlePanelResizePointerMove}
          onPointerUp={handlePanelResizePointerUp}
          onPointerCancel={handlePanelResizePointerUp}
          style={{
            '--chat-drag-x': `${panelDragOffset.x}px`,
            '--chat-drag-y': `${panelDragOffset.y}px`,
            ...(panelHeight ? { '--chat-panel-height': `${panelHeight}px` } : {}),
          }}
        >
          <button
            type="button"
            className="chat-resize-handle"
            aria-label="Resize chat panel. Drag up to expand and down to shrink."
            title="Drag up to expand, down to shrink"
            onPointerDown={handlePanelResizePointerDown}
            onKeyDown={(event) => {
              if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
              event.preventDefault();
              const panel = event.currentTarget.closest('.chat-panel');
              const currentHeight = panel?.getBoundingClientRect().height || 190;
              const minHeight = 150;
              const maxHeight = Math.max(minHeight, Math.min(window.innerHeight * 0.75, window.innerHeight - 96));
              const delta = event.key === 'ArrowUp' ? 24 : -24;
              setPanelHeight(Math.min(maxHeight, Math.max(minHeight, currentHeight + delta)));
            }}
          />
          {/* Header */}
          <div
            className="chat-header"
            onPointerDown={handlePanelPointerDown}
            onPointerMove={handlePanelPointerMove}
            onPointerUp={handlePanelPointerUp}
            onPointerCancel={handlePanelPointerUp}
          >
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
      {chatExpanded && (panelDragOffset.x !== 0 || panelDragOffset.y !== 0) && (
        <button
          type="button"
          className="chat-bubble chat-recovery-bubble"
          onClick={() => setPanelDragOffset({ x: 0, y: 0 })}
          aria-label="Bring watch chat back to its default position"
          title="Bring chat back"
        >
          <svg className="chat-bubble-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-6.5A7.5 7.5 0 1 1 20 11.5Z" />
          </svg>
        </button>
      )}
    </div>
  );
};

export default ChatOverlay;

