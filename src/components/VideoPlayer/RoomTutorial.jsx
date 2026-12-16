import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './RoomTutorial.css';

const TUTORIAL_STEPS = [
  {
    selector: '.live-comments-toggle',
    title: 'Floating live comments',
    description: 'This eye controls floating live comments. Tap it to show or hide comments, and drag it anywhere on the video to move it.',
    placement: 'bottom',
  },
  {
    selector: '.video-fullscreen-button',
    title: 'Fullscreen viewing',
    description: 'Expand your watch room to fullscreen. The control can fade while you watch; interact with the video or tap the eye to reveal it again.',
    placement: 'bottom',
  },
  {
    selector: '.video-player-content > .chat-overlay-collapsed .chat-bubble, .video-player-content > .video-player-right .chat-bubble',
    title: 'Watch Chat',
    description: 'Open Watch Chat to message your friend while you watch together. You can also drag the chat bubble to reposition it.',
    placement: 'top',
  },
];

const RoomTutorial = ({ onComplete }) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState(null);
  const tooltipRef = useRef(null);
  const activeStep = TUTORIAL_STEPS[stepIndex];

  useEffect(() => {
    const target = document.querySelector(activeStep.selector);
    if (!target) {
      setTargetRect(null);
      return undefined;
    }

    target.classList.add('room-tutorial-highlight');
    const stackingParent = target.closest('.chat-overlay-collapsed');
    stackingParent?.classList.add('room-tutorial-parent-highlight');
    const updatePosition = () => {
      const rect = target.getBoundingClientRect();
      setTargetRect({ top: rect.top, left: rect.left, width: rect.width, height: rect.height });
    };

    // Opening Watch Chat is the action this final step is teaching. Let the
    // chat button complete the tour after its own click handler has run.
    let dismissTimer;
    const handleTargetClick = () => {
      if (stepIndex === TUTORIAL_STEPS.length - 1) {
        dismissTimer = window.setTimeout(onComplete, 0);
      }
    };
    if (stepIndex === TUTORIAL_STEPS.length - 1) {
      target.addEventListener('click', handleTargetClick);
    }

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    const observer = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(updatePosition)
      : null;
    if (observer) observer.observe(target);

    return () => {
      target.classList.remove('room-tutorial-highlight');
      stackingParent?.classList.remove('room-tutorial-parent-highlight');
      target.removeEventListener('click', handleTargetClick);
      window.clearTimeout(dismissTimer);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      observer?.disconnect();
    };
  }, [activeStep.selector, stepIndex, onComplete]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onComplete();
      if (event.key === 'ArrowRight') {
        setStepIndex((current) => Math.min(TUTORIAL_STEPS.length - 1, current + 1));
      }
      if (event.key === 'ArrowLeft') {
        setStepIndex((current) => Math.max(0, current - 1));
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onComplete]);

  const tooltipWidth = Math.min(320, window.innerWidth - 32);
  const targetCenter = targetRect ? targetRect.left + targetRect.width / 2 : window.innerWidth / 2;
  const tooltipLeft = Math.max(16, Math.min(window.innerWidth - tooltipWidth - 16, targetCenter - tooltipWidth / 2));
  const tooltipHeight = tooltipRef.current?.offsetHeight || 190;
  const placeBelow = activeStep.placement === 'bottom';
  const tooltipTop = targetRect
    ? (placeBelow ? targetRect.top + targetRect.height + 18 : targetRect.top - tooltipHeight - 18)
    : Math.max(24, (window.innerHeight - tooltipHeight) / 2);
  const arrowLeft = Math.max(18, Math.min(tooltipWidth - 18, targetCenter - tooltipLeft));

  return createPortal((
    <div className="room-tutorial" role="presentation">
      <div className="room-tutorial-backdrop" />
      {targetRect && (
        <div
          className="room-tutorial-spotlight"
          aria-hidden="true"
          style={{
            top: targetRect.top - 7,
            left: targetRect.left - 7,
            width: targetRect.width + 14,
            height: targetRect.height + 14,
          }}
        />
      )}
      <section
        ref={tooltipRef}
        className={`room-tutorial-card${placeBelow ? ' arrow-top' : ' arrow-bottom'}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="room-tutorial-title"
        aria-describedby="room-tutorial-description"
        style={{ left: tooltipLeft, top: tooltipTop, width: tooltipWidth, '--tutorial-arrow-left': `${arrowLeft}px` }}
      >
        <div className="room-tutorial-card-topline">
          <span>ROOM QUICK TOUR</span>
          <button type="button" className="room-tutorial-skip" onClick={onComplete}>Skip</button>
        </div>
        <div className="room-tutorial-progress" aria-label={`Step ${stepIndex + 1} of ${TUTORIAL_STEPS.length}`}>
          {TUTORIAL_STEPS.map((step, index) => (
            <span key={step.title} className={index <= stepIndex ? 'is-active' : ''} />
          ))}
        </div>
        <p className="room-tutorial-step">Step {stepIndex + 1} of {TUTORIAL_STEPS.length}</p>
        <h2 id="room-tutorial-title">{activeStep.title}</h2>
        <p id="room-tutorial-description">{activeStep.description}</p>
        <div className="room-tutorial-actions">
          {stepIndex > 0 && (
            <button type="button" className="room-tutorial-back" onClick={() => setStepIndex((current) => current - 1)}>
              Back
            </button>
          )}
          <button
            type="button"
            className="room-tutorial-next"
            onClick={() => (stepIndex === TUTORIAL_STEPS.length - 1 ? onComplete() : setStepIndex((current) => current + 1))}
          >
            {stepIndex === TUTORIAL_STEPS.length - 1 ? 'I understand' : 'Next'}
          </button>
        </div>
      </section>
    </div>
  ), document.body);
};

export default RoomTutorial;
