import React, { useEffect, useRef, useState } from 'react';

const COMMENT_DURATION_MS = 6500;
const STAGGER_MS = 420;
const MAX_VISIBLE_COMMENTS = 3;
const SWIPE_DISMISS_PX = 64;

const LiveComments = ({ messages = [], currentUser, enabled = true, isChatConnected = false }) => {
  const [visibleComments, setVisibleComments] = useState([]);
  const [swipeOffsets, setSwipeOffsets] = useState({});
  const seenMessageIdsRef = useRef(new Set());
  const hasInitializedRef = useRef(false);
  const timersRef = useRef(new Map());
  const swipeRef = useRef(null);

  const dismissComment = (key) => {
    const timer = timersRef.current.get(key);
    if (timer) window.clearTimeout(timer);
    timersRef.current.delete(key);
    setVisibleComments((current) => current.filter((item) => item.liveCommentKey !== key));
    setSwipeOffsets((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const handlePointerDown = (event, comment) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    swipeRef.current = {
      key: comment.liveCommentKey,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      deltaX: 0,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const handlePointerMove = (event) => {
    const swipe = swipeRef.current;
    if (!swipe || swipe.pointerId !== event.pointerId) return;
    const deltaX = event.clientX - swipe.startX;
    const deltaY = event.clientY - swipe.startY;
    if (Math.abs(deltaX) < Math.abs(deltaY) && Math.abs(deltaY) > 8) return;
    swipe.deltaX = deltaX;
    setSwipeOffsets((current) => ({ ...current, [swipe.key]: deltaX }));
  };

  const handlePointerUp = (event) => {
    const swipe = swipeRef.current;
    if (!swipe || swipe.pointerId !== event.pointerId) return;
    swipeRef.current = null;
    if (Math.abs(swipe.deltaX) >= SWIPE_DISMISS_PX) {
      dismissComment(swipe.key);
    } else {
      setSwipeOffsets((current) => ({ ...current, [swipe.key]: 0 }));
    }
  };

  useEffect(() => {
    if (!hasInitializedRef.current && !isChatConnected) return undefined;
    if (!hasInitializedRef.current) {
      messages.forEach((message) => seenMessageIdsRef.current.add(message.id));
      hasInitializedRef.current = true;
      return undefined;
    }

    const incoming = messages.filter(
      (message) => message?.id && !seenMessageIdsRef.current.has(message.id)
    );
    messages.forEach((message) => {
      if (message?.id) seenMessageIdsRef.current.add(message.id);
    });

    if (!enabled || incoming.length === 0) return undefined;

    const newComments = incoming
      .filter((message) => message.userId !== currentUser?.uid && String(message.text || '').trim())
      .slice(-MAX_VISIBLE_COMMENTS)
      .map((message, index) => ({
        ...message,
        liveCommentKey: `${message.id}-${Date.now()}-${index}`,
        animationDelay: index * STAGGER_MS,
      }));

    if (newComments.length === 0) return undefined;

    setVisibleComments((current) => [...current, ...newComments].slice(-MAX_VISIBLE_COMMENTS));
    newComments.forEach((comment) => {
      const timer = window.setTimeout(() => dismissComment(comment.liveCommentKey), COMMENT_DURATION_MS + comment.animationDelay);
      timersRef.current.set(comment.liveCommentKey, timer);
    });

    return undefined;
  }, [messages, currentUser?.uid, enabled, isChatConnected]);

  useEffect(() => () => {
    timersRef.current.forEach((timer) => window.clearTimeout(timer));
    timersRef.current.clear();
  }, []);

  useEffect(() => {
    if (!enabled) {
      timersRef.current.forEach((timer) => window.clearTimeout(timer));
      timersRef.current.clear();
      setVisibleComments([]);
      setSwipeOffsets({});
    }
  }, [enabled]);

  if (!enabled || visibleComments.length === 0) return null;

  return (
    <div className="live-comments-overlay" aria-label="Live comments" aria-live="polite">
      {visibleComments.map((comment, index) => (
        <div
          className="live-comment"
          key={comment.liveCommentKey}
          style={{
            '--comment-delay': `${comment.animationDelay}ms`,
            '--comment-lane': index,
            '--swipe-x': `${swipeOffsets[comment.liveCommentKey] || 0}px`,
          }}
          onPointerDown={(event) => handlePointerDown(event, comment)}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          role="group"
          aria-label={`Live comment from ${comment.userName || 'Anonymous'}. Swipe to dismiss.`}
        >
          <button
            type="button"
            className="live-comment-dismiss"
            aria-label="Remove live comment"
            title="Remove comment"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation();
              dismissComment(comment.liveCommentKey);
            }}
          >
            ×
          </button>
          <span className="live-comment-author">{comment.userName || 'Anonymous'}</span>
          <span className="live-comment-text">{comment.text}</span>
        </div>
      ))}
    </div>
  );
};

export default LiveComments;
