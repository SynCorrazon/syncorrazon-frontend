import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../Layout/Navbar';
import { useAuth } from '../../contexts/AuthContext';
import { getBackendToken, roomApi } from '../../services/api';
import { useToast } from '../common/ToastContainer';
import Loader from '../common/Loader';
import './ActiveRooms.css';

const ActiveRooms = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [leavingId, setLeavingId] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [joining, setJoining] = useState(false);

  const loadRooms = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getBackendToken(currentUser);
      if (!token) throw new Error('Please sign in again.');
      const response = await roomApi.getRooms(token);
      setRooms(Array.isArray(response?.data) ? response.data : Array.isArray(response) ? response : []);
    } catch (error) {
      toast.error(error.message || 'Could not load your active rooms.');
    } finally {
      setLoading(false);
    }
  }, [currentUser, toast]);

  useEffect(() => { void loadRooms(); }, [loadRooms]);

  const handleLeave = async (room) => {
    setLeavingId(room.id);
    try {
      const token = await getBackendToken(currentUser);
      await roomApi.leaveRoom(room.id, token);
      toast.success('You left the room.');
      await loadRooms();
    } catch (error) {
      toast.error(error.message || 'Could not leave this room.');
    } finally {
      setLeavingId('');
    }
  };

  const handleJoin = async (event) => {
    event.preventDefault();
    const code = roomCode.trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(code)) {
      toast.error('Enter a valid 6-character room code.');
      return;
    }
    setJoining(true);
    try {
      const token = await getBackendToken(currentUser);
      await roomApi.joinRoom(code, token);
      navigate(`/room/${code}`);
    } catch (error) {
      toast.error(error.message || 'Could not join that room.');
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="active-rooms-page">
      <Navbar />
      <main className="active-rooms-main">
        <header className="active-rooms-heading">
          <div><p className="active-rooms-eyebrow">Your watch spaces</p><h1>Active rooms</h1>
            <p>Return to a room you're part of, or leave one when you're finished.</p></div>
          <button type="button" className="active-rooms-refresh" onClick={loadRooms} disabled={loading}>↻ Refresh</button>
        </header>
        <form className="active-rooms-join" onSubmit={handleJoin}>
          <label htmlFor="active-room-code">Join another room</label>
          <div><input id="active-room-code" value={roomCode} onChange={(event) => setRoomCode(event.target.value.toUpperCase().slice(0, 6))} placeholder="Enter 6-character code" maxLength={6} />
            <button type="submit" disabled={joining || roomCode.trim().length !== 6}>{joining ? 'Joining…' : 'Join room'}</button></div>
        </form>
        {loading ? <Loader /> : rooms.length === 0 ? (
          <section className="active-rooms-empty" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}><span aria-hidden="true">🎬</span><h2>No active rooms yet</h2><p>Join a friend's room or create a new one to start watching together.</p><button type="button" onClick={() => navigate('/lobby')}>Go to lobby</button></section>
        ) : (
          <section className="active-rooms-grid" aria-label="Your active rooms">
            {rooms.map((room) => (
              <article className="active-room-card" key={room.id}>
                <div className="active-room-card-top"><span className="active-room-status"><i /> Active</span><strong>{room.roomCode}</strong></div>
                <h2>{room.creatorUid === currentUser?.uid ? 'Your room' : 'Shared room'}</h2>
                <p>{room.participantCount ?? room.participants?.length ?? 0} member{(room.participantCount ?? room.participants?.length ?? 0) === 1 ? '' : 's'} joined</p>
                <div className="active-room-actions"><button type="button" onClick={() => navigate(`/room/${room.roomCode || room.id}`)}>Open room</button>
                  <button type="button" className="active-room-leave" onClick={() => handleLeave(room)} disabled={leavingId === room.id}>{leavingId === room.id ? 'Leaving…' : 'Leave'}</button></div>
              </article>
            ))}
          </section>
        )}
      </main>
    </div>
  );
};

export default ActiveRooms;
