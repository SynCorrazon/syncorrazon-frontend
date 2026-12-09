import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Navbar from '../Layout/Navbar';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from './ToastContainer';
import { getBackendToken, supportApi } from '../../services/api';
import './SupportReport.css';

const CATEGORIES = [
  { value: 'bug', label: 'Something is broken' },
  { value: 'room', label: 'Watch room or playback' },
  { value: 'account', label: 'Sign-in or account' },
  { value: 'billing', label: 'Plan or payment' },
  { value: 'other', label: 'Something else' },
];

const SupportReport = () => {
  const [category, setCategory] = useState('bug');
  const [description, setDescription] = useState('');
  const [sending, setSending] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const { currentUser } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();

  const sourcePath = location.state?.from || '/report-issue';
  const roomMatch = sourcePath.match(/^\/room\/([A-Za-z0-9]{6})/);
  const roomCode = roomMatch?.[1]?.toUpperCase();

  const handleSubmit = async (event) => {
    event.preventDefault();
    const trimmedDescription = description.trim();
    if (trimmedDescription.length < 20) {
      toast.error('Please add a little more detail (at least 20 characters).');
      return;
    }

    setSending(true);
    try {
      const token = await getBackendToken(currentUser);
      if (!token) {
        toast.error('Your session has expired. Please sign in again.');
        navigate('/login');
        return;
      }
      const report = await supportApi.createReport({
        category,
        description: trimmedDescription,
        pagePath: sourcePath,
        ...(roomCode ? { roomCode } : {}),
      }, token);
      setReceipt(report);
      setDescription('');
    } catch (error) {
      console.error('Issue report failed:', error);
      toast.error(error.message || 'Your report could not be sent. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const copyReference = async () => {
    if (!receipt?.reference) return;
    try {
      await navigator.clipboard.writeText(receipt.reference);
      toast.success('Support reference copied.');
    } catch {
      toast.error('Could not copy the reference. Please select it and copy manually.');
    }
  };

  return (
    <div className="support-report-page">
      <Navbar />
      <main className="support-report-main">
        <section className="support-report-card" aria-labelledby="support-report-title">
          {receipt ? (
            <div className="support-report-success" role="status">
              <div className="support-report-success-icon" aria-hidden="true">✓</div>
              <p className="support-report-eyebrow">Report received</p>
              <h1 id="support-report-title">We have your report.</h1>
              <p className="support-report-copy">
                Your report is linked to this account. You can check its progress from My reports.
              </p>
              <div className="support-reference">
                <span>Support reference</span>
                <strong>{receipt.reference}</strong>
                <button type="button" onClick={copyReference}>Copy reference</button>
              </div>
              <p className="support-report-retention">
                Reports have a {receipt.retentionDays}-day retention target. Automatic deletion depends on the support data-retention policy being enabled.
              </p>
              <div className="support-report-actions">
                <button type="button" className="support-primary-button" onClick={() => setReceipt(null)}>
                  Submit another report
                </button>
                <button type="button" className="support-secondary-button" onClick={() => navigate('/my-reports')}>
                  View report status
                </button>
                <button type="button" className="support-secondary-button" onClick={() => navigate('/lobby')}>
                  Back to watch rooms
                </button>
              </div>
            </div>
          ) : (
            <>
              <p className="support-report-eyebrow">SynCorrazon support</p>
              <h1 id="support-report-title">Report an issue</h1>
              <p className="support-report-copy">
                Tell us what went wrong. You can check your report's progress from your account.
              </p>
              <form className="support-report-form" onSubmit={handleSubmit}>
                <label htmlFor="support-category">What is this about?</label>
                <select
                  id="support-category"
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                  disabled={sending}
                >
                  {CATEGORIES.map((item) => (
                    <option key={item.value} value={item.value}>{item.label}</option>
                  ))}
                </select>

                <label htmlFor="support-description">What happened?</label>
                <textarea
                  id="support-description"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="Describe what you expected and what happened instead. Please do not include passwords or payment details."
                  rows={7}
                  maxLength={2000}
                  minLength={20}
                  required
                  disabled={sending}
                />
                <div className="support-report-field-meta">
                  <span>Do not include passwords, verification codes, or payment details.</span>
                  <span>{description.length}/2000</span>
                </div>

                <div className="support-report-policy">
                  Reports are visible to the support team, linked to your signed-in account, and have a 90-day retention target.
                  Submitting a report does not guarantee an immediate response.
                </div>
                <button className="support-primary-button" type="submit" disabled={sending || description.trim().length < 20}>
                  {sending ? 'Sending report…' : 'Send issue report'}
                </button>
              </form>
            </>
          )}
        </section>
      </main>
    </div>
  );
};

export default SupportReport;