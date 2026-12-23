import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import RoomCreation from './RoomCreation';
import { useAuth } from '../../contexts/AuthContext';
import { roomApi, getBackendToken } from '../../services/api';

const mockToast = { success: jest.fn(), error: jest.fn(), info: jest.fn() };

jest.mock('../../contexts/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('../common/ToastContainer', () => ({ useToast: () => mockToast }));
jest.mock('../Layout/Navbar', () => () => <nav />);
jest.mock('../../services/api', () => ({
  getBackendToken: jest.fn(),
  roomApi: { createRoom: jest.fn() },
}));

const VALID = 'https://youtu.be/abcdefghijk';
const Where = () => <div data-testid="where">{useLocation().pathname}</div>;

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/create-room']}>
      <Routes>
        <Route path="/create-room" element={<RoomCreation />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>
  );

const typeUrl = (url) => userEvent.type(screen.getByLabelText(/youtube video link/i), url);
const createBtn = () => screen.getByRole('button', { name: /create watch room|deactivate active room/i });

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'error').mockImplementation(() => {});
  useAuth.mockReturnValue({ currentUser: { uid: '1' } });
  getBackendToken.mockResolvedValue('tok');
});
afterEach(() => console.error.mockRestore());

describe('RoomCreation', () => {
  it('keeps the create button disabled until the link is a valid YouTube URL', async () => {
    renderPage();
    expect(createBtn()).toBeDisabled();
    await typeUrl('https://example.com/watch?v=abcdefghijk');
    expect(createBtn()).toBeDisabled();
    expect(screen.getByText(/paste a valid youtube video link/i)).toBeInTheDocument();
  });

  it('creates a room and shows its code, then enters the room', async () => {
    roomApi.createRoom.mockResolvedValue({ data: { roomCode: 'ABC234' } });
    renderPage();
    await typeUrl(VALID);
    expect(createBtn()).toBeEnabled();
    await userEvent.click(createBtn());
    expect(await screen.findByText('ABC234')).toBeInTheDocument();
    expect(roomApi.createRoom).toHaveBeenCalledWith(VALID, 'tok');

    await userEvent.click(screen.getByRole('button', { name: /enter your room/i }));
    expect(screen.getByTestId('where')).toHaveTextContent('/room/ABC234');
  });

  it('accepts a top-level roomCode response shape', async () => {
    roomApi.createRoom.mockResolvedValue({ roomCode: 'ZZZ999' });
    renderPage();
    await typeUrl(VALID);
    await userEvent.click(createBtn());
    expect(await screen.findByText('ZZZ999')).toBeInTheDocument();
  });

  it('errors when the server returns no room code', async () => {
    roomApi.createRoom.mockResolvedValue({});
    renderPage();
    await typeUrl(VALID);
    await userEvent.click(createBtn());
    await waitFor(() =>
      expect(mockToast.error).toHaveBeenCalledWith('The server did not return a room code.')
    );
  });

  it('offers the existing active room on a 409 and blocks creating another', async () => {
    const err = Object.assign(new Error('conflict'), {
      status: 409,
      payload: { activeRoom: { roomCode: 'OLD234' } },
    });
    roomApi.createRoom.mockRejectedValue(err);
    renderPage();
    await typeUrl(VALID);
    await userEvent.click(createBtn());
    expect(await screen.findByText('OLD234')).toBeInTheDocument();
    expect(createBtn()).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: /open active room/i }));
    expect(screen.getByTestId('where')).toHaveTextContent('/room/OLD234');
  });

  it('shows other errors as a toast', async () => {
    roomApi.createRoom.mockRejectedValue(new Error('Server exploded'));
    renderPage();
    await typeUrl(VALID);
    await userEvent.click(createBtn());
    await waitFor(() => expect(mockToast.error).toHaveBeenCalledWith('Server exploded'));
  });

  it('copies the invite link', async () => {
    roomApi.createRoom.mockResolvedValue({ roomCode: 'ABC234' });
    const writeText = jest.fn().mockResolvedValue();
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    renderPage();
    await typeUrl(VALID);
    await userEvent.click(createBtn());
    await userEvent.click(await screen.findByRole('button', { name: /copy invite link/i }));
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/room/ABC234`);
    expect(mockToast.success).toHaveBeenCalledWith('Invite link copied!');
  });

  it('goes back to the lobby', async () => {
    renderPage();
    await userEvent.click(screen.getByRole('button', { name: /back to your rooms/i }));
    expect(screen.getByTestId('where')).toHaveTextContent('/lobby');
  });
});
