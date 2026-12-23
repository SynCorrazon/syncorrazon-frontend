import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import Signup from './Signup';
import { useAuth } from '../../contexts/AuthContext';
import { authApi } from '../../services/api';

const mockToast = { success: jest.fn(), error: jest.fn(), info: jest.fn() };

jest.mock('../../contexts/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('../common/ToastContainer', () => ({ useToast: () => mockToast }));
jest.mock('../../services/api', () => ({ authApi: { verifyToken: jest.fn() } }));

const Where = () => <div data-testid="where">{useLocation().pathname}</div>;

const renderSignup = () =>
  render(
    <MemoryRouter initialEntries={['/signup']}>
      <Routes>
        <Route path="/signup" element={<Signup />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>
  );

const submit = async ({ email = 'a@b.com', password = 'secret12', confirm = 'secret12' } = {}) => {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Email address'), email);
  await user.type(screen.getByLabelText('Password'), password);
  if (confirm) await user.type(screen.getByPlaceholderText('Re-enter your password'), confirm);
  await user.click(screen.getByRole('button', { name: /^create account$/i }));
};

let signup;
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'error').mockImplementation(() => {});
  signup = jest.fn().mockResolvedValue({ user: { getIdToken: jest.fn().mockResolvedValue('tok') } });
  useAuth.mockReturnValue({ signup, loginWithGoogle: jest.fn(), currentUser: null });
  authApi.verifyToken.mockResolvedValue({});
});
afterEach(() => console.error.mockRestore());

describe('Signup', () => {
  it('creates the account, verifies the token and goes to the lobby', async () => {
    renderSignup();
    await submit();
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/lobby'));
    expect(signup).toHaveBeenCalledWith('a@b.com', 'secret12');
    expect(authApi.verifyToken).toHaveBeenCalledWith('tok');
  });

  it('rejects mismatched passwords without calling signup', async () => {
    renderSignup();
    await submit({ confirm: 'different1' });
    expect(mockToast.error).toHaveBeenCalledWith('Passwords do not match');
    expect(signup).not.toHaveBeenCalled();
  });

  it('rejects passwords shorter than 6 characters', async () => {
    renderSignup();
    await submit({ password: '123', confirm: '123' });
    expect(mockToast.error).toHaveBeenCalledWith('Password must be at least 6 characters');
    expect(signup).not.toHaveBeenCalled();
  });

  it('shows the error when signup fails', async () => {
    signup.mockRejectedValue(new Error('Email already in use'));
    renderSignup();
    await submit();
    await waitFor(() => expect(mockToast.error).toHaveBeenCalledWith('Email already in use'));
    expect(authApi.verifyToken).not.toHaveBeenCalled();
  });

  it('redirects signed-in users to the lobby', async () => {
    useAuth.mockReturnValue({ signup, loginWithGoogle: jest.fn(), currentUser: { uid: '1' } });
    renderSignup();
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/lobby'));
  });
});
