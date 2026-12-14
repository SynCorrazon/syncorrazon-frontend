import React, { useEffect, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import './Admin.css';

const AdminAuth = ({ children }) => {
  const { currentUser, login, logout, loading: authLoading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (!email.trim() || !password) {
      setError('Enter your admin email and password.');
      return;
    }

    setSubmitting(true);
    try {
      const credential = await login(email.trim(), password);
      const tokenResult = await credential.user.getIdTokenResult(true);

      if (tokenResult.claims.admin !== true) {
        await logout();
        setError('This account does not have administrator access. Ask the system owner to grant the admin permission.');
        return;
      }

      setIsAdmin(true);
    } catch (authError) {
      setError(authError.code === 'auth/invalid-credential' || authError.code === 'auth/wrong-password'
        ? 'The email or password is incorrect.'
        : authError.message || 'Could not sign in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading || checking) {
    return <div className="admin-auth-container"><p className="admin-auth-subtitle">Checking administrator access…</p></div>;
  }

  if (currentUser && isAdmin) return children;

  return (
    <main className="admin-auth-container">
      <section className="admin-auth-card">
        <div className="admin-auth-mark" aria-hidden="true">SC</div>
        <p className="admin-auth-eyebrow">SYN CORRAZON · PRIVATE AREA</p>
        <h1 className="admin-auth-title">Admin sign in</h1>
        <p className="admin-auth-subtitle">Sign in with your administrator email and password to manage the platform.</p>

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
          <input
            id="admin-password"
            className="admin-auth-input"
            type="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            disabled={submitting}
            required
          />
          {error && <p className="admin-auth-error" role="alert">{error}</p>}
          <button className="admin-auth-btn" type="submit" disabled={submitting}>
            {submitting ? 'Signing in…' : 'Sign in to admin'}
          </button>
        </form>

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
