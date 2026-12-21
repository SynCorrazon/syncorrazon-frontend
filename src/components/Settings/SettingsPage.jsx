import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../Layout/Navbar';
import ThemeSelector from '../Layout/ThemeSelector';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../common/ToastContainer';
import { getBackendToken, supportApi } from '../../services/api';
import { enableRoomNotifications, disableRoomNotifications } from '../../services/roomNotifications';
import './SettingsPage.css';

const SETTINGS_SECTIONS = [
  { id: 'profile', label: 'Profile', description: 'Your name and account details', icon: '◎' },
  { id: 'appearance', label: 'Appearance', description: 'Themes, colours and display mode', icon: '◐' },
  { id: 'feedback', label: 'Suggestions & feedback', description: 'Help improve SynCorrazon', icon: '✳' },
  { id: 'account', label: 'Account', description: 'Sign-in and account access', icon: '⚙' },
];

const SettingsPage = () => {
  const { currentUser, updateDisplayName, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [activeSection, setActiveSection] = useState('profile');
  const [displayName, setDisplayName] = useState(currentUser?.displayName || '');
  const [savingName, setSavingName] = useState(false);
  const [feedbackType, setFeedbackType] = useState('suggestion');
  const [feedback, setFeedback] = useState('');
  const [sendingFeedback, setSendingFeedback] = useState(false);
  const [feedbackSent, setFeedbackSent] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [roomNotificationsEnabled, setRoomNotificationsEnabled] = useState(() => window.localStorage.getItem('syncorrazon-push-enabled') === 'true');
  const [savingRoomNotifications, setSavingRoomNotifications] = useState(false);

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
        description: `[${feedbackType === 'appearance' ? 'Suggest an appearance' : feedbackType === 'suggestion' ? 'Feature suggestion' : 'General feedback'}]\n\n${message}`,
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

  const handleRoomNotifications = async () => {
    setSavingRoomNotifications(true);
    try {
      if (roomNotificationsEnabled) {
        await disableRoomNotifications(currentUser);
        window.localStorage.removeItem('syncorrazon-push-enabled');
        setRoomNotificationsEnabled(false);
        toast.success('Room notifications turned off.');
      } else {
        await enableRoomNotifications(currentUser);
        window.localStorage.setItem('syncorrazon-push-enabled', 'true');
        setRoomNotificationsEnabled(true);
        toast.success('Room notifications enabled. We’ll let you know when someone joins your room.');
      }
    } catch (error) {
      console.error('Room notification settings failed:', error);
      toast.error(error.message || 'Could not update room notifications.');
    } finally {
      setSavingRoomNotifications(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch (error) {
      console.error('Sign-out failed:', error);
      toast.error(error.message || 'Could not sign out. Please try again.');
      setSigningOut(false);
    }
  };

  const activeSectionDetails = SETTINGS_SECTIONS.find((section) => section.id === activeSection);

  return (
    <div className="settings-page">
      <Navbar />
      <main className="settings-main">
        <header className="settings-heading">
          <p className="settings-eyebrow">Your account</p>
          <h1>Settings</h1>
          <p>Manage your SynCorrazon account and preferences.</p>
        </header>

        <div className="settings-layout">
          <aside className="settings-sidebar" aria-label="Settings navigation">
            <p className="settings-sidebar-label">SETTINGS</p>
            <nav className="settings-sidebar-nav">
              {SETTINGS_SECTIONS.map((section) => (
                <button
                  key={section.id}
                  type="button"
                  className={`settings-nav-item${activeSection === section.id ? ' is-active' : ''}`}
                  onClick={() => setActiveSection(section.id)}
                  aria-current={activeSection === section.id ? 'page' : undefined}
                >
                  <span className="settings-nav-icon" aria-hidden="true">{section.icon}</span>
                  <span className="settings-nav-copy">
                    <strong>{section.label}</strong>
                    <small>{section.description}</small>
                  </span>
                  <span className="settings-nav-chevron" aria-hidden="true">›</span>
                </button>
              ))}
            </nav>
          </aside>

          <section className="settings-content" aria-live="polite">
            <header className="settings-content-heading">
              <div>
                <p className="settings-eyebrow">SETTINGS / {activeSectionDetails.label.toUpperCase()}</p>
                <h2>{activeSectionDetails.label}</h2>
                <p>{activeSectionDetails.description}</p>
              </div>
            </header>

            {activeSection === 'profile' && (
              <div className="settings-panel">
                <div className="settings-panel-intro">
                  <h3>Profile information</h3>
                  <p>Choose how your name appears to people in your watch rooms.</p>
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
              </div>
            )}

            {activeSection === 'appearance' && (
              <div className="settings-panel">
                <div className="settings-panel-intro">
                  <h3>Personalise your space</h3>
                  <p>Choose a visual theme and switch between light and dark mode. Your preferences are saved automatically.</p>
                </div>
                <ThemeSelector placement="settings" />
                <div className="settings-appearance-feedback">
                  <span>Have an idea for a new colour palette or visual style?</span>
                  <button
                    type="button"
                    className="settings-text-button"
                    onClick={() => {
                      setFeedbackType('appearance');
                      setActiveSection('feedback');
                    }}
                  >
                    Suggest an appearance
                  </button>
                </div>
              </div>
            )}

            {activeSection === 'feedback' && (
              <div className="settings-panel">
                <div className="settings-panel-intro">
                  <h3>Make SynCorrazon better</h3>
                  <p>Share a feature idea or general feedback. Technical problems have their own report flow.</p>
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
                      <option value="appearance">Suggest an appearance</option>
                      <option value="feedback">General feedback</option>
                    </select>
                    <label htmlFor="settings-feedback-message">Your message</label>
                    <textarea
                      id="settings-feedback-message"
                      value={feedback}
                      onChange={(event) => setFeedback(event.target.value)}
                      placeholder={feedbackType === 'appearance' ? 'Describe the colours, theme or visual style you would like to see.' : feedbackType === 'suggestion' ? 'What would make SynCorrazon better?' : 'Tell us what is working well or what could be improved.'}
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
              </div>
            )}

            {activeSection === 'account' && (
              <div className="settings-panel settings-account-panel">
                <div className="settings-panel-intro">
                  <h3>Account access</h3>
                  <p>Manage your current session and account access.</p>
                </div>
                <div className="settings-account-row">
                  <div>
                    <strong>Room join notifications</strong>
                    <p>Get a notification when someone joins your room while you’re using another tab or app. If you’re already in that room, you’ll only see the usual in-room message.</p>
                  </div>
                  <button type="button" className="settings-secondary-button" onClick={handleRoomNotifications} disabled={savingRoomNotifications}>
                    {savingRoomNotifications ? 'Saving…' : roomNotificationsEnabled ? 'Turn off notifications' : 'Enable notifications'}
                  </button>
                </div>
                <div className="settings-account-row">
                  <div>
                    <strong>Signed in as</strong>
                    <p>{currentUser?.email || 'Email unavailable'}</p>
                  </div>
                  <button type="button" className="settings-secondary-button" onClick={handleSignOut} disabled={signingOut}>
                    {signingOut ? 'Signing out…' : 'Sign out'}
                  </button>
                </div>
                <div className="settings-danger-row">
                  <div>
                    <strong>Delete account</strong>
                    <p>Account deletion is not available yet. It needs a secure server-side process to remove your sign-in and associated SynCorrazon data together.</p>
                  </div>
                  <button type="button" className="settings-danger-button" disabled title="Secure account deletion is not available yet">Delete account</button>
                </div>
              </div>
            )}
          </section>
        </div>

        <p className="settings-footer">More account and privacy controls can be added here as they become available.</p>
      </main>
    </div>
  );
};

export default SettingsPage;
