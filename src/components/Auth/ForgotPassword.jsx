import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '../common/ToastContainer';
import { authApi } from '../../services/api';
import './Auth.css';

const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const toast = useToast();

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    try {
      const response = await authApi.requestPasswordReset(email);
      setSubmitted(true);
      toast.success(response?.message || 'If an account exists for that email, a reset link will be sent shortly.');
    } catch (error) {
      toast.error(error.message || 'Unable to request a password reset. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        <div className="auth-header">
          <h1 className="auth-title">Forgot your password?</h1>
          <p className="auth-subtitle">
            Enter the email address associated with your account and we'll send you a reset link.
          </p>
        </div>

        {submitted ? (
          <div className="auth-form" role="status" aria-live="polite">
            <p className="auth-subtitle">
              If an account exists for <strong>{email}</strong>, you'll receive an email with instructions to reset your password.
            </p>
            <button type="button" className="auth-btn auth-btn-primary" onClick={() => setSubmitted(false)}>
              Try another email
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="auth-form">
            <div className="form-group">
              <label htmlFor="reset-email">Email address</label>
              <input
                id="reset-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={loading}
                required
              />
            </div>
            <button type="submit" className="auth-btn auth-btn-primary" disabled={loading}>
              {loading ? 'Sending...' : 'Send reset link'}
            </button>
          </form>
        )}

        <p className="auth-footer"><Link to="/login">Back to sign in</Link></p>
      </div>
    </div>
  );
};

export default ForgotPassword;
