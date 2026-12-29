import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';
import { useAuth } from '../../contexts/AuthContext';

jest.mock('../../contexts/AuthContext', () => ({ useAuth: jest.fn() }));

const renderAt = (path = '/secret') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<div>Login page</div>} />
        <Route
          path="/secret"
          element={
            <ProtectedRoute>
              <div>Secret content</div>
            </ProtectedRoute>
          }
        />
      </Routes>
    </MemoryRouter>
  );

describe('ProtectedRoute', () => {
  it('redirects signed-out users to /login', () => {
    useAuth.mockReturnValue({ currentUser: null, loading: false, sessionReady: false });
    renderAt();
    expect(screen.getByText('Login page')).toBeInTheDocument();
    expect(screen.queryByText('Secret content')).not.toBeInTheDocument();
  });

  it('shows a loading screen while auth is loading', () => {
    useAuth.mockReturnValue({ currentUser: null, loading: true, sessionReady: false });
    renderAt();
    expect(screen.getByLabelText('SynCorrazon is starting')).toBeInTheDocument();
    expect(screen.queryByText('Login page')).not.toBeInTheDocument();
  });

  it('holds the page until the device session is ready', () => {
    useAuth.mockReturnValue({ currentUser: { uid: '1' }, loading: false, sessionReady: false });
    renderAt();
    expect(screen.getByLabelText('SynCorrazon is starting')).toBeInTheDocument();
    expect(screen.queryByText('Secret content')).not.toBeInTheDocument();
  });

  it('renders children for a signed-in user with a ready session', () => {
    useAuth.mockReturnValue({ currentUser: { uid: '1' }, loading: false, sessionReady: true });
    renderAt();
    expect(screen.getByText('Secret content')).toBeInTheDocument();
  });
});
