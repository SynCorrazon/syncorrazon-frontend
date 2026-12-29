import React, { useEffect, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import './Admin.css';

const AdminAuth = ({ children }) => {
  const { currentUser, login, loginWithGoogle, logout, loading: authLoading, sessionReady } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [checking, setChecking] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    const verify = async () => {
      if (!currentUser) {
        if (active) {
          setIsAdmin(false);
          setChecking(false);
        }
        return;
      }

      if (active) setChecking(true);
      try {
        const tokenResult = await currentUser.getIdTokenResult(true);
        if (active) setIsAdmin(tokenResult.claims.admin === true);
      } catch {
        if (active) setIsAdmin(false);
      } finally {
        if (active) setChecking(false);
      }
    };

    verify();
    return () => { active = false; };
  }, [currentUser]);

  // Shared by email/password and Google: only accounts with the admin claim get in.
  const finishAdminSignIn = async (credential) => {
    const tokenResult = await credential.user.getIdTokenResult(true);

    if (tokenResult.claims.admin !== true) {
      await logout();
      setError('This account does not have administrator access. Ask the system owner to grant the admin permission.');
      return;
    }

    setIsAdmin(true);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (!email.trim() || !password) {
      setError('Enter your admin email and password.');
      return;
    }

    setSubmitting(true);
    try {
      await finishAdminSignIn(await login(email.trim(), password));
    } catch (authError) {
      setError(authError.code === 'auth/invalid-credential' || authError.code === 'auth/wrong-password'
        ? 'The email or password is incorrect.'
        : authError.message || 'Could not sign in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setSubmitting(true);
    try {
      await finishAdminSignIn(await loginWithGoogle());
    } catch (authError) {
      if (
        authError.code !== 'auth/popup-closed-by-user' &&
        authError.code !== 'auth/cancelled-popup-request'
      ) {
        setError(authError.message || 'Could not sign in with Google. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading || checking || (currentUser && !sessionReady)) {
    return <div className="admin-auth-container"><p className="admin-auth-subtitle">Checking administrator access…</p></div>;
  }

  if (currentUser && isAdmin) return children;

  return (
    <main className="admin-auth-container">
      <section className="admin-auth-card">
        <div className="admin-auth-mark" aria-hidden="true">SC</div>
        <p className="admin-auth-eyebrow">SYN CORRAZON · PRIVATE AREA</p>
        <h1 className="admin-auth-title">Admin sign in</h1>
        <p className="admin-auth-subtitle">Sign in with your administrator account to manage the platform.</p>

        <form className="admin-auth-form" onSubmit={handleSubmit}>
          <label className="admin-auth-label" htmlFor="admin-email">Admin email</label>
          <input
            id="admin-email"
            className="admin-auth-input"
            type="email"
            autoComplete="username"
            placeholder="admin@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={submitting}
            required
          />
          <label className="admin-auth-label" htmlFor="admin-password">Password</label>
          <div style={{ position: 'relative', width: '100%' }}>
            <input
              id="admin-password"
              className="admin-auth-input"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={submitting}
              required
              style={{ paddingRight: '48px' }}
            />
            <button
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              title={showPassword ? 'Hide password' : 'Show password'}
              disabled={submitting}
              style={{
                position: 'absolute',
                right: '10px',
                top: '50%',
                transform: 'translateY(-50%)',
                display: 'grid',
                placeItems: 'center',
                width: '30px',
                height: '30px',
                padding: 0,
                border: 0,
                borderRadius: '6px',
                color: 'var(--theme-muted)',
                background: 'transparent',
                cursor: submitting ? 'not-allowed' : 'pointer',
              }}
            >
              <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {showPassword ? (
                  <>
                    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
                    <circle cx="12" cy="12" r="3" />
                  </>
                ) : (
                  <>
                    <path d="M3 3l18 18" />
                    <path d="M10.6 5.1A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a15.8 15.8 0 0 1-3.1 3.9" />
                    <path d="M6.2 6.2C3.5 8 2 12 2 12s3.6 7 10 7c1.2 0 2.3-.3 3.3-.7" />
                  </>
                )}
              </svg>
            </button>
          </div>
          {error && <p className="admin-auth-error" role="alert">{error}</p>}
          <button className="admin-auth-btn" type="submit" disabled={submitting}>
            {submitting ? 'Signing in…' : 'Sign in to admin'}
          </button>
        </form>

        <div className="admin-auth-divider"><span>or</span></div>
        <button
          className="admin-auth-google"
          type="button"
          onClick={handleGoogleSignIn}
          disabled={submitting}
        >
          <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#EA4335" d="M24 9.5C27.1 9.5 29.9 10.6 32.1 12.5L38.3 6.3C34.6 3.1 29.7 1 24 1C14.8 1 7 6.5 3.5 14.2L10.8 19.9C12.5 13.8 17.8 9.5 24 9.5Z" />
            <path fill="#4285F4" d="M46.5 24.5C46.5 22.5 46.3 20.9 45.9 19.4H24V30.1H36.6C35.8 33.6 33.5 36.6 30.2 38.4L37.4 44C43.1 38.9 46.5 31.3 46.5 24.5Z" />
            <path fill="#FBBC05" d="M10.8 28.1C10.2 26.1 9.9 23.9 9.9 21.7C9.9 19.5 10.2 17.3 10.8 15.3L3.5 9.6C1.3 14.1 0 19.2 0 24.5C0 29.8 1.3 34.9 3.5 39.4L10.8 33.7C10.2 31.7 9.9 29.5 10.8 28.1Z" />
            <path fill="#34A853" d="M24 47C29.7 47 34.6 45.2 38.3 41.8L31.1 36.2C28.9 37.8 26.1 38.8 24 38.8C17.8 38.8 12.5 34.5 10.8 28.4L3.5 34.1C7 41.8 14.8 47 24 47Z" />
          </svg>
          Sign in with Google
        </button>

        {currentUser && (
          <button className="admin-auth-switch" type="button" onClick={logout}>
            Sign out of this account
          </button>
        )}
        <p className="admin-auth-footnote">Administrator access is restricted to accounts approved by the system owner.</p>
      </section>
    </main>
  );
};

export default AdminAuth;
