import React, { useEffect, useState } from 'react';
import { getBackendToken, roomReviewApi } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import './RoomExitReview.css';

const DAY_MS = 24 * 60 * 60 * 1000;
const getScheduleKey = (userId) => `syncorrazon_room_review_prompt_${userId}`;

const shouldPrompt = (userId) => {
  if (!userId || typeof window === 'undefined') return false;
  try {
    const saved = window.localStorage.getItem(getScheduleKey(userId));
    if (!saved) return true;
    const schedule = JSON.parse(saved);
    return !schedule.nextPromptAt || Date.now() >= schedule.nextPromptAt;
  } catch {
    return true;
  }
};

const saveNextPrompt = (userId, days) => {
  if (!userId || typeof window === 'undefined') return;
  window.localStorage.setItem(
    getScheduleKey(userId),
    JSON.stringify({ nextPromptAt: Date.now() + days * DAY_MS })
  );
};

const RoomExitReview = ({ userId, roomId, currentUser, onComplete }) => {
  const [isDue] = useState(() => shouldPrompt(userId));
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!isDue) onComplete();
  }, [isDue, onComplete]);

  if (!isDue) return null;

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!rating || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const token = await getBackendToken(currentUser);
      if (!token) throw new Error('Your session has expired. Please sign in again.');
      await roomReviewApi.create({
        roomId,
        rating,
        comment: comment.trim(),
      }, token);
      saveNextPrompt(userId, 30);
      setSubmitted(true);
    } catch (requestError) {
      setError(requestError.message || 'We could not submit your review. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemindLater = () => {
    saveNextPrompt(userId, 7);
    onComplete();
  };

  const handleNotNow = () => {
    saveNextPrompt(userId, 30);
    onComplete();
  };

  return (
    <div className="room-review-backdrop" role="presentation">
      <section
        className="room-review-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="room-review-title"
      >
        {submitted ? (
          <div className="room-review-thanks">
            <div className="room-review-thanks-icon" aria-hidden="true">💛</div>
            <h2 id="room-review-title">Thank you for your review!</h2>
            <p>We appreciate you sharing your experience. We'll check in again in a month to keep track of how things are going.</p>
            <button type="button" className="room-review-primary" onClick={onComplete}>
              Continue
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="room-review-eyebrow">ROOM EXPERIENCE</div>
            <h2 id="room-review-title">How was your experience?</h2>
            <p className="room-review-description">
              Your feedback helps us make watching together better.
            </p>

            <div className="room-review-rating" role="group" aria-label="Rate your room experience">
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  className={`room-review-star${rating >= value ? ' is-selected' : ''}`}
                  onClick={() => setRating(value)}
                  aria-label={`${value} out of 5 stars`}
                  aria-pressed={rating === value}
                >
                  ★
                </button>
              ))}
            </div>
            <div className="room-review-rating-label">
              {rating ? ['','Not good','Could be better','It was okay','Really good','Loved it'][rating] : 'Tap a star to rate'}
            </div>

            <label className="room-review-comment-label" htmlFor="room-review-comment">
              Anything else you'd like to tell us? <span>Optional</span>
            </label>
            <textarea
              id="room-review-comment"
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              placeholder="What did you enjoy, or what could we improve?"
              rows={3}
              maxLength={1000}
            />

            {error && <p className="room-review-error" role="alert">{error}</p>}

            <button
              type="submit"
              className="room-review-primary"
              disabled={!rating || submitting}
            >
              {submitting ? 'Submitting…' : 'Submit review'}
            </button>
            <button type="button" className="room-review-secondary" onClick={handleRemindLater}>
              Remind me in a week
            </button>
            <button type="button" className="room-review-text-button" onClick={handleNotNow}>
              Not now
            </button>
            <p className="room-review-footnote">You won't be asked again before your next reminder.</p>
          </form>
        )}
      </section>
    </div>
  );
};

export default RoomExitReview;
