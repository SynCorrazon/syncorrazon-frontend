import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../Layout/Navbar';
import ThemeSelector from '../Layout/ThemeSelector';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../common/ToastContainer';
import { getBackendToken, supportApi } from '../../services/api';
import './SettingsPage.css';

const SettingsPage = () => {
  const { currentUser, updateDisplayName } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState(currentUser?.displayName || '');
  const [savingName, setSavingName] = useState(false);
  const [feedbackType, setFeedbackType] = useState('suggestion');
  const [feedback, setFeedback] = useState('');
  const [sendingFeedback, setSendingFeedback] = useState(false);
  const [feedbackSent, setFeedbackSent] = useState(false);

  useEffect(() => {
    setDisplayName(currentUser?.displayName || '');
  }, [currentUser?.displayName]);

  const handleSaveName = async (event) => {
    event.preventDefault();
    const nextName = displayName.trim();
    if (nextName.length < 2 || nextName.length > 32) {
      toast.error('Display name must be between 2 and 32 characters.');
      return;
    }
    setSavingName(true);
    try {
      await updateDisplayName(nextName);
      toast.success('Display name updated.');
    } catch (error) {
      console.error('Display name update failed:', error);
      toast.error(error.message || 'Could not update your display name.');
    } finally {
      setSavingName(false);
    }
  };

  const handleFeedback = async (event) => {
    event.preventDefault();
    const message = feedback.trim();
    if (message.length < 10) {
      toast.error('Please add a little more detail (at least 10 characters).');
      return;
    }
    setSendingFeedback(true);
    try {
      const token = await getBackendToken(currentUser);
      if (!token) {
        toast.error('Your session has expired. Please sign in again.');
        navigate('/login');
        return;
      }
      await supportApi.createReport({
        category: 'other',
        description: `[${feedbackType === 'suggestion' ? 'Suggestion' : 'General feedback'}]\n\n${message}`,
        pagePath: '/settings',
      }, token);
      setFeedback('');
      setFeedbackSent(true);
      toast.success('Thanks. Your feedback has been sent.');
    } catch (error) {
      console.error('Settings feedback failed:', error);
      toast.error(error.message || 'Could not send your feedback. Please try again.');
    } finally {
      setSendingFeedback(false);
    }
  };

  return (
    <div className="settings-page">
      <Navbar />
      <main className="settings-main">
        <header className="settings-heading">
          <p className="settings-eyebrow">Your account</p>
          <h1>Settings</h1>
          <p>Manage your profile, appearance and how you share feedback with SynCorrazon.</p>
        </header>

        <section className="settings-section" aria-labelledby="settings-profile-title">
          <div className="settings-section-heading">
            <span className="settings-section-icon" aria-hidden="true">◎</span>
            <div>
              <h2 id="settings-profile-title">Profile</h2>
              <p>Choose how your name appears to people in your watch rooms.</p>
            </div>
          </div>
          <form className="settings-profile-form" onSubmit={handleSaveName}>
            <label htmlFor="settings-display-name">Display name</label>
            <div className="settings-inline-field">
              <input
                id="settings-display-name"
                type="text"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                minLength={2}
                maxLength={32}
                autoComplete="nickname"
                placeholder="Your display name"
                disabled={savingName}
              />
              <button className="settings-primary-button" type="submit" disabled={savingName || displayName.trim() === (currentUser?.displayName || '')}>
                {savingName ? 'Saving…' : 'Save changes'}
              </button>
            </div>
            <small>2–32 characters. This is the name other participants see.</small>
          </form>
          <div className="settings-account-email">
            <span>Email address</span>
            <strong>{currentUser?.email || 'Not available'}</strong>
            <small>Your sign-in email is managed by your authentication provider.</small>
          </div>
        </section>

        <section className="settings-section" aria-labelledby="settings-appearance-title">
          <div className="settings-section-heading">
            <span className="settings-section-icon" aria-hidden="true">◐</span>
            <div>
              <h2 id="settings-appearance-title">Appearance</h2>
              <p>Pick a visual theme and choose light or dark mode.</p>
            </div>
          </div>
          <ThemeSelector placement="settings" showModeToggle />
        </section>

        <section className="settings-section" aria-labelledby="settings-feedback-title">
          <div className="settings-section-heading">
            <span className="settings-section-icon" aria-hidden="true">✳</span>
            <div>
              <h2 id="settings-feedback-title">Suggestions & feedback</h2>
              <p>Help us improve the watch-together experience. Bug reports remain in Report an issue.</p>
            </div>
          </div>
          {feedbackSent ? (
            <div className="settings-feedback-success" role="status">
              <strong>Thanks for helping us improve SynCorrazon.</strong>
              <span>Your message has been sent to the support team.</span>
              <button type="button" className="settings-text-button" onClick={() => setFeedbackSent(false)}>Send another message</button>
            </div>
          ) : (
            <form className="settings-feedback-form" onSubmit={handleFeedback}>
              <label htmlFor="settings-feedback-type">I want to share</label>
              <select id="settings-feedback-type" value={feedbackType} onChange={(event) => setFeedbackType(event.target.value)} disabled={sendingFeedback}>
                <option value="suggestion">A feature suggestion</option>
                <option value="feedback">General feedback</option>
              </select>
              <label htmlFor="settings-feedback-message">Your message</label>
              <textarea
                id="settings-feedback-message"
                value={feedback}
                onChange={(event) => setFeedback(event.target.value)}
                placeholder={feedbackType === 'suggestion' ? 'What would make SynCorrazon better?' : 'Tell us what is working well or what could be improved.'}
                rows={5}
                maxLength={2000}
                minLength={10}
                required
                disabled={sendingFeedback}
              />
              <div className="settings-feedback-meta"><span>Do not include passwords or payment details.</span><span>{feedback.length}/2000</span></div>
              <button className="settings-primary-button" type="submit" disabled={sendingFeedback || feedback.trim().length < 10}>
                {sendingFeedback ? 'Sending…' : 'Send feedback'}
              </button>
            </form>
          )}
          <button type="button" className="settings-secondary-button settings-report-link" onClick={() => navigate('/report-issue', { state: { from: '/settings' } })}>
            Report a technical issue
          </button>
        </section>

        <section className="settings-section settings-danger-section" aria-labelledby="settings-account-title">
          <div className="settings-section-heading">
            <span className="settings-section-icon" aria-hidden="true">!</span>
            <div>
              <h2 id="settings-account-title">Account</h2>
              <p>Account controls and access.</p>
            </div>
          </div>
          <div className="settings-danger-row">
            <div>
              <strong>Delete account</strong>
              <p>Account deletion is not available yet. It needs a secure server-side process to remove your sign-in and associated SynCorrazon data together.</p>
            </div>
            <button type="button" className="settings-danger-button" disabled title="Secure account deletion is not available yet">Delete account</button>
          </div>
        </section>

        <p className="settings-footer">More account and privacy controls can be added here as they become available.</p>
      </main>
    </div>
  );
};

export default SettingsPage;
