import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AdminAuth from './AdminAuth';
import { useAuth } from '../../contexts/AuthContext';

jest.mock('../../contexts/AuthContext', () => ({ useAuth: jest.fn() }));

// Mimics Firebase: a successful sign-in also makes the user the current user.
const credential = (admin) => {
  const user = { getIdTokenResult: jest.fn().mockResolvedValue({ claims: { admin } }) };
  if (admin) {
    auth.currentUser = user;
    auth.sessionReady = true;
  }
  return { user };
};

let auth;
beforeEach(() => {
  auth = {
    currentUser: null,
    loading: false,
    sessionReady: false,
    login: jest.fn(),
    loginWithGoogle: jest.fn(),
    logout: jest.fn().mockResolvedValue(),
  };
  useAuth.mockImplementation(() => auth);
});

const renderGate = () =>
  render(
    <AdminAuth>
      <div>Admin panel</div>
    </AdminAuth>
  );

const googleBtn = () => screen.getByRole('button', { name: /sign in with google/i });

describe('AdminAuth Google sign-in', () => {
  it('offers both email/password and Google sign-in', () => {
    renderGate();
    expect(screen.getByRole('button', { name: /sign in to admin/i })).toBeInTheDocument();
    expect(googleBtn()).toBeInTheDocument();
  });

  it('lets an admin Google account in', async () => {
    auth.loginWithGoogle.mockImplementation(async () => credential(true));
    renderGate();
    await userEvent.click(googleBtn());
    expect(await screen.findByText('Admin panel')).toBeInTheDocument();
  });

  it('rejects and signs out a Google account without the admin claim', async () => {
    auth.loginWithGoogle.mockImplementation(async () => credential(false));
    renderGate();
    await userEvent.click(googleBtn());
    expect(await screen.findByRole('alert')).toHaveTextContent(/does not have administrator access/i);
    expect(auth.logout).toHaveBeenCalled();
    expect(screen.queryByText('Admin panel')).not.toBeInTheDocument();
  });

  it('stays quiet when the user closes the Google popup', async () => {
    auth.loginWithGoogle.mockRejectedValue(Object.assign(new Error('closed'), { code: 'auth/popup-closed-by-user' }));
    renderGate();
    await userEvent.click(googleBtn());
    await waitFor(() => expect(googleBtn()).toBeEnabled());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows other Google errors', async () => {
    auth.loginWithGoogle.mockRejectedValue(new Error('Popup blocked'));
    renderGate();
    await userEvent.click(googleBtn());
    expect(await screen.findByRole('alert')).toHaveTextContent('Popup blocked');
  });
});

describe('AdminAuth email/password sign-in', () => {
  it('still works for admins', async () => {
    auth.login.mockImplementation(async () => credential(true));
    renderGate();
    await userEvent.type(screen.getByLabelText('Admin email'), 'a@b.com');
    await userEvent.type(screen.getByLabelText('Password'), 'secret12');
    await userEvent.click(screen.getByRole('button', { name: /sign in to admin/i }));
    expect(await screen.findByText('Admin panel')).toBeInTheDocument();
    expect(auth.login).toHaveBeenCalledWith('a@b.com', 'secret12');
  });

  it('rejects non-admins', async () => {
    auth.login.mockImplementation(async () => credential(false));
    renderGate();
    await userEvent.type(screen.getByLabelText('Admin email'), 'a@b.com');
    await userEvent.type(screen.getByLabelText('Password'), 'secret12');
    await userEvent.click(screen.getByRole('button', { name: /sign in to admin/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/administrator access/i);
    expect(auth.logout).toHaveBeenCalled();
  });

  it('shows a friendly message for wrong credentials', async () => {
    auth.login.mockRejectedValue(Object.assign(new Error('x'), { code: 'auth/invalid-credential' }));
    renderGate();
    await userEvent.type(screen.getByLabelText('Admin email'), 'a@b.com');
    await userEvent.type(screen.getByLabelText('Password'), 'bad');
    await userEvent.click(screen.getByRole('button', { name: /sign in to admin/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('The email or password is incorrect.');
  });
});

describe('AdminAuth existing session', () => {
  it('renders children for a signed-in admin', async () => {
    auth = {
      ...auth,
      currentUser: { getIdTokenResult: jest.fn().mockResolvedValue({ claims: { admin: true } }) },
      sessionReady: true,
    };
    renderGate();
    expect(await screen.findByText('Admin panel')).toBeInTheDocument();
  });

  it('does not render children for a signed-in non-admin', async () => {
    auth = {
      ...auth,
      currentUser: { getIdTokenResult: jest.fn().mockResolvedValue({ claims: {} }) },
      sessionReady: true,
    };
    renderGate();
    expect(await screen.findByRole('button', { name: /sign in with google/i })).toBeInTheDocument();
    expect(screen.queryByText('Admin panel')).not.toBeInTheDocument();
  });
});
