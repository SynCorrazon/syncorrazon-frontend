import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import RoomLobby from './RoomLobby';
import { useAuth } from '../../contexts/AuthContext';
import { roomApi, getBackendToken } from '../../services/api';

const mockToast = { success: jest.fn(), error: jest.fn(), info: jest.fn() };

jest.mock('../../contexts/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('../common/ToastContainer', () => ({ useToast: () => mockToast }));
jest.mock('../Layout/Navbar', () => () => <nav data-testid="navbar" />);
jest.mock('../../services/api', () => ({
  getBackendToken: jest.fn(),
  roomApi: { joinRoom: jest.fn() },
}));

const Where = () => <div data-testid="where">{useLocation().pathname}</div>;

const renderLobby = () =>
  render(
    <MemoryRouter initialEntries={['/lobby']}>
      <Routes>
        <Route path="/lobby" element={<RoomLobby />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>
  );

const join = async (code) => {
  const user = userEvent.setup();
  if (code) await user.type(screen.getByPlaceholderText(/ABC123/), code);
  await user.click(screen.getByRole('button', { name: /join room/i }));
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'error').mockImplementation(() => {});
  useAuth.mockReturnValue({ currentUser: { displayName: 'Tife' } });
  getBackendToken.mockResolvedValue('tok');
  roomApi.joinRoom.mockResolvedValue({});
});
afterEach(() => console.error.mockRestore());

describe('RoomLobby', () => {
  it('greets the user by name', () => {
    renderLobby();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Welcome, Tife');
  });

  it('Create Room navigates to /create-room', async () => {
    renderLobby();
    await userEvent.click(screen.getByRole('button', { name: /create room/i }));
    expect(screen.getByTestId('where')).toHaveTextContent('/create-room');
  });

  it('joins a room with an upper-cased code', async () => {
    renderLobby();
    await join('abc234');
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/room/ABC234'));
    expect(roomApi.joinRoom).toHaveBeenCalledWith('ABC234', 'tok');
  });

  it('requires a code', async () => {
    renderLobby();
    await join('');
    expect(mockToast.error).toHaveBeenCalledWith('Please enter a room code');
    expect(roomApi.joinRoom).not.toHaveBeenCalled();
  });

  it('requires a 6 character code', async () => {
    renderLobby();
    await join('ABC');
    expect(mockToast.error).toHaveBeenCalledWith('Room code must be 6 characters');
    expect(roomApi.joinRoom).not.toHaveBeenCalled();
  });

  it('shows the server error and stays on the lobby when joining fails', async () => {
    roomApi.joinRoom.mockRejectedValue(new Error('Room is full'));
    renderLobby();
    await join('ABC234');
    await waitFor(() => expect(mockToast.error).toHaveBeenCalledWith('Room is full'));
    expect(screen.getByPlaceholderText(/ABC123/)).toBeInTheDocument();
  });

  it('sends the user to login when no token is available', async () => {
    getBackendToken.mockResolvedValue(null);
    renderLobby();
    await join('ABC234');
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/login'));
    expect(roomApi.joinRoom).not.toHaveBeenCalled();
  });
});
