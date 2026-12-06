import React, { useEffect, useRef, useState } from 'react';

const COMMENT_DURATION_MS = 6500;
const MAX_VISIBLE_COMMENTS = 5;

const LiveComments = ({ messages = [], currentUser, enabled = true, isChatConnected = false }) => {
  const [visibleComments, setVisibleComments] = useState([]);
  const seenMessageIdsRef = useRef(new Set());
  const hasInitializedRef = useRef(false);
  const timersRef = useRef(new Map());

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
        lane: Math.floor(Math.random() * 4),
      }));

    if (newComments.length === 0) return undefined;

    setVisibleComments((current) => [...current, ...newComments].slice(-MAX_VISIBLE_COMMENTS));
    newComments.forEach((comment) => {
      const timer = window.setTimeout(() => {
        setVisibleComments((current) => current.filter((item) => item.liveCommentKey !== comment.liveCommentKey));
        timersRef.current.delete(comment.liveCommentKey);
      }, COMMENT_DURATION_MS);
      timersRef.current.set(comment.liveCommentKey, timer);
    });

    return undefined;
  }, [messages, currentUser?.uid, enabled, isChatConnected]);

  useEffect(() => () => {
    timersRef.current.forEach((timer) => window.clearTimeout(timer));
    timersRef.current.clear();
  }, []);

  useEffect(() => {
    if (!enabled) setVisibleComments([]);
  }, [enabled]);

  if (!enabled || visibleComments.length === 0) return null;

  return (
    <div className="live-comments-overlay" aria-label="Live comments" aria-live="polite">
      {visibleComments.map((comment) => (
        <div
          className="live-comment"
          key={comment.liveCommentKey}
          style={{ '--comment-lane': comment.lane }}
        >
          <span className="live-comment-author">{comment.userName || 'Anonymous'}</span>
          <span className="live-comment-text">{comment.text}</span>
        </div>
      ))}
    </div>
  );
};

export default LiveComments;
