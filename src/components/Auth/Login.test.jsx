import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import Login from './Login';
import { useAuth } from '../../contexts/AuthContext';
import { authApi } from '../../services/api';

const mockToast = { success: jest.fn(), error: jest.fn(), info: jest.fn() };

jest.mock('../../contexts/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('../common/ToastContainer', () => ({ useToast: () => mockToast }));
jest.mock('../../services/api', () => ({ authApi: { verifyToken: jest.fn() } }));

const Where = () => <div data-testid="where">{useLocation().pathname}</div>;

const renderLogin = (state) =>
  render(
    <MemoryRouter initialEntries={[{ pathname: '/login', state }]}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>
  );

const fill = async (email, password) => {
  const user = userEvent.setup();
  if (email) await user.type(screen.getByLabelText('Email address'), email);
  if (password) await user.type(screen.getByLabelText('Password'), password);
  await user.click(screen.getByRole('button', { name: /^sign in$|^log in$/i }));
};

let login;
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'error').mockImplementation(() => {});
  login = jest.fn().mockResolvedValue({
    user: { getIdToken: jest.fn().mockResolvedValue('tok') },
  });
  useAuth.mockReturnValue({ login, loginWithGoogle: jest.fn(), currentUser: null });
  authApi.verifyToken.mockResolvedValue({});
});
afterEach(() => console.error.mockRestore());

describe('Login', () => {
  it('logs in, verifies the token and goes to /lobby by default', async () => {
    renderLogin();
    await fill('a@b.com', 'secret12');
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/lobby'));
    expect(login).toHaveBeenCalledWith('a@b.com', 'secret12');
    expect(authApi.verifyToken).toHaveBeenCalledWith('tok');
    expect(mockToast.success).toHaveBeenCalled();
  });

  it('returns the user to the page they originally requested', async () => {
    renderLogin({ from: { pathname: '/room/ABC234', search: '?x=1' } });
    await fill('a@b.com', 'secret12');
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/room/ABC234'));
  });

  it('ignores open-redirect style return paths', async () => {
    renderLogin({ from: { pathname: '//evil.example' } });
    await fill('a@b.com', 'secret12');
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/lobby'));
  });

  it('shows an error toast when login fails and stays on the form', async () => {
    login.mockRejectedValue(new Error('Wrong password'));
    renderLogin();
    await fill('a@b.com', 'badpass1');
    await waitFor(() => expect(mockToast.error).toHaveBeenCalledWith('Wrong password'));
    expect(authApi.verifyToken).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Email address')).toBeInTheDocument();
  });

  it('redirects immediately if already signed in', async () => {
    useAuth.mockReturnValue({ login, loginWithGoogle: jest.fn(), currentUser: { uid: '1' } });
    renderLogin();
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/lobby'));
  });
});
