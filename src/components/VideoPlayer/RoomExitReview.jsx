import React, { useEffect, useState } from 'react';
import { getBackendToken, roomReviewApi } from '../../services/api';
import './RoomExitReview.css';

const RoomExitReview = ({ userId, roomId, currentUser, onComplete }) => {
  const [isDue, setIsDue] = useState(false);
  const [checking, setChecking] = useState(true);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    let active = true;
    const checkReminder = async () => {
      try {
        const token = await getBackendToken(currentUser);
        if (!token) throw new Error('Your session has expired. Please sign in again.');
        const status = await roomReviewApi.getPromptStatus(token);
        if (!active) return;
        const due = status?.shouldPrompt ?? status?.isDue ?? true;
        setIsDue(Boolean(due));
        if (!due) onComplete();
      } catch (requestError) {
        if (active) {
          setIsDue(true);
          setError(requestError.message || 'Could not check your review reminder.');
        }
      } finally {
        if (active) setChecking(false);
      }
    };
    checkReminder();
    return () => { active = false; };
  }, [currentUser, onComplete]);

  const getToken = async () => {
    const token = await getBackendToken(currentUser);
    if (!token) throw new Error('Your session has expired. Please sign in again.');
    return token;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!rating || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const token = await getToken();
      await roomReviewApi.create({ roomId, rating, comment: comment.trim() }, token);
      setSubmitted(true);
    } catch (requestError) {
      setError(requestError.message || 'We could not submit your review. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReminder = async (days) => {
    if (submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const token = await getToken();
      await roomReviewApi.setReminder(days, token);
      onComplete();
    } catch (requestError) {
      setError(requestError.message || 'We could not save your reminder. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (checking || !isDue) return null;

  return (
    <div className="room-review-backdrop" role="presentation">
      <section className="room-review-dialog" role="dialog" aria-modal="true" aria-labelledby="room-review-title">
        {submitted ? (
          <div className="room-review-thanks">
            <div className="room-review-thanks-icon" aria-hidden="true">💛</div>
            <h2 id="room-review-title">Thank you for your review!</h2>
            <p>We appreciate you sharing your experience. We'll check in again in a month to keep track of how things are going.</p>
            <button type="button" className="room-review-primary" onClick={onComplete}>Continue</button>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="room-review-eyebrow">ROOM EXPERIENCE</div>
            <h2 id="room-review-title">How was your experience?</h2>
            <p className="room-review-description">Your feedback helps us make watching together better.</p>
            <div className="room-review-rating" role="group" aria-label="Rate your room experience">
              {[1, 2, 3, 4, 5].map((value) => (
                <button key={value} type="button" className={`room-review-star${rating >= value ? ' is-selected' : ''}`} onClick={() => setRating(value)} aria-label={`${value} out of 5 stars`} aria-pressed={rating === value}>★</button>
              ))}
            </div>
            <div className="room-review-rating-label">
              {rating ? ['','Not good','Could be better','It was okay','Really good','Loved it'][rating] : 'Tap a star to rate'}
            </div>
            <label className="room-review-comment-label" htmlFor="room-review-comment">
              Anything else you'd like to tell us? <span>Optional</span>
            </label>
            <textarea id="room-review-comment" value={comment} onChange={(event) => setComment(event.target.value)} placeholder="What did you enjoy, or what could we improve?" rows={3} maxLength={1000} />
            {error && <p className="room-review-error" role="alert">{error}</p>}
            <button type="submit" className="room-review-primary" disabled={!rating || submitting}>
              {submitting ? 'Submitting…' : 'Submit review'}
            </button>
            <button type="button" className="room-review-secondary" onClick={() => handleReminder(7)} disabled={submitting}>Remind me in a week</button>
            <button type="button" className="room-review-text-button" onClick={() => handleReminder(30)} disabled={submitting}>Not now</button>
            <p className="room-review-footnote">You won't be asked again until your next reminder.</p>
          </form>
        )}
      </section>
    </div>
  );
};

export default RoomExitReview;
