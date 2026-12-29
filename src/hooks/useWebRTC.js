// src/hooks/useWebRTC.js
//
// Room connection hook. (Name kept for compatibility with existing imports.)
//
// Presence, chat AND playback-sync commands all go through the authenticated
// Socket.io connection. Sync used to ride a WebRTC data channel, but that link
// needs NAT traversal (STUN/TURN) and silently never opens on many networks,
// which left users stuck on "Waiting for your friend" while both were in the
// room. The commands are tiny JSON, so relaying them via the server is reliable.
//
// "Connected" now simply means another participant is in the room with us.

import { useState, useEffect, useRef, useCallback } from 'react';
import io from 'socket.io-client';
import { getSessionId } from '../services/deviceSession';
import { useToast } from '../components/common/ToastContainer';
import { getBackendBaseUrl } from '../services/api';

const getConnectionErrorMessage = (error) => {
  const status = Number(
    error?.description?.status || error?.context?.status || error?.status
  );

  if (status === 401 || status === 403) {
    return 'Your session may have expired. Please sign in again.';
  }

  if (status >= 500) {
    return "The room server isn't responding properly right now. Please try again shortly.";
  }

  const message = String(error?.message || '').toLowerCase();
  if (
    message.includes('xhr poll error') ||
    message.includes('websocket error') ||
    message.includes('transport error') ||
    message.includes('timeout') ||
    message.includes('network') ||
    message.includes('failed to fetch')
  ) {
    return "We're having trouble reaching the room server. Check your internet connection. We'll keep trying to reconnect.";
  }

  return "We couldn't connect to the room. Check your internet connection and try again.";
};

const useWebRTC = (roomId, user) => {
  const [peerId, setPeerId] = useState(null);
  const [isLeader, setIsLeader] = useState(false);
  const [participants, setParticipants] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [latestIncomingMessage, setLatestIncomingMessage] = useState(null);
  const [isSocketConnected, setIsSocketConnected] = useState(false);

  const socketRef = useRef(null);
  const connectionErrorShownRef = useRef(false);
  const commandListenersRef = useRef([]);
  const toast = useToast();

  const myUid = user?.uid;
  const isConnected = participants.some((person) => person.userId !== myUid);

  const mergeChatMessages = useCallback((incoming = []) => {
    setChatMessages((current) => {
      const merged = new Map(current.map((message) => [message.id, message]));
      incoming.forEach((message) => {
        if (message?.id) merged.set(message.id, message);
      });
      return [...merged.values()].sort((a, b) => {
        const aTime = a.timestamp ? new Date(a.timestamp).getTime() : 0;
        const bTime = b.timestamp ? new Date(b.timestamp).getTime() : 0;
        return aTime - bTime;
      });
    });
  }, []);

  // Send a playback command to the rest of the room (leader only; the server
  // enforces this too).
  const sendCommand = useCallback((command) => {
    const socket = socketRef.current;
    if (!socket?.connected) return false;
    socket.emit('sync:command', command);
    return true;
  }, []);

  // Register a listener for incoming commands
  const onCommand = useCallback((listener) => {
    commandListenersRef.current.push(listener);
    return () => {
      commandListenersRef.current = commandListenersRef.current.filter(
        (l) => l !== listener
      );
    };
  }, []);

  const notifyCommand = useCallback((command) => {
    commandListenersRef.current.forEach((listener) => {
      try {
        listener(command);
      } catch (error) {
        console.error('Error in command listener:', error);
      }
    });
  }, []);

  // Join a room after the server verifies both the Firebase identity and membership.
  const joinRoom = useCallback(async () => {
    if (!roomId || !user) {
      toast.error('Cannot join room: missing room ID or user');
      return;
    }

    try {
      const token = await user.getIdToken();
      if (socketRef.current) return;
      const socket = io(getBackendBaseUrl(), { auth: { token, sessionId: getSessionId() } });
      socketRef.current = socket;

      socket.on('room-joined', (data) => {
        console.info('[room] joined', {
          isLeader: data.isLeader,
          participants: (data.participants || []).length,
        });
        setPeerId(data.peerId);
        setIsLeader(Boolean(data.isLeader));
        setParticipants(data.participants || []);
        toast.info(
          data.isLeader
            ? 'You are the leader. Share the room code with your friends.'
            : 'You are a follower. The leader controls playback.'
        );
      });

      socket.on('sync:command', (command) => notifyCommand(command));

      socket.on('participant-joined', (data) => {
        console.info('[room] participant-joined', data.userName);
        setParticipants((prev) => {
          if (prev.some((person) => person.userId === data.userId)) return prev;
          toast.info(`${data.userName} joined the room!`);
          return [...prev, data];
        });
      });

      socket.on('participant-left', (data) => {
        setParticipants((prev) => prev.filter((p) => p.userId !== data.userId));
        toast.info(`${data.userName} left the room.`);
      });

      socket.on('room-error', (error) => {
        console.error('Socket room error:', error);
        toast.error(error.message || 'Connection error. Please try again.');
      });
      socket.on('chat:history', (messages) => mergeChatMessages(messages));
      socket.on('chat:message', (message) => {
        mergeChatMessages([message]);
        if (message?.userId && message.userId !== myUid) {
          setLatestIncomingMessage(message);
        }
      });
      socket.on('chat:error', (error) =>
        toast.error(error.message || 'Chat is temporarily unavailable.')
      );
      socket.on('connect_error', (error) => {
        // Keep the technical details for debugging, but don't expose Socket.IO
        // transport jargon such as "xhr poll error" to people using the app.
        console.error('Socket connection error:', {
          message: error?.message,
          description: error?.description,
          context: error?.context,
        });
        if (!connectionErrorShownRef.current) {
          connectionErrorShownRef.current = true;
          toast.error(getConnectionErrorMessage(error));
        }
      });
      // Fires on first connect AND after an automatic reconnect, so presence is
      // restored without a manual rejoin.
      socket.on('connect', () => {
        connectionErrorShownRef.current = false;
        setIsSocketConnected(true);
        socket.emit('join-room', { roomId });
      });
      socket.on('disconnect', () => setIsSocketConnected(false));
    } catch (error) {
      console.error('Could not start room connection:', error);
      toast.error('Could not verify your session for room presence.');
    }
  }, [roomId, user, myUid, toast, notifyCommand, mergeChatMessages]);

  const sendChatMessage = useCallback(async (text) => {
    const socket = socketRef.current;
    if (!socket?.connected) throw new Error('Chat is not connected to the room.');
    const messageText = typeof text === 'string' ? text.trim() : '';
    if (!messageText || messageText.length > 500) {
      throw new Error('Enter a message up to 500 characters.');
    }

    return new Promise((resolve, reject) => {
      socket.timeout(10000).emit('chat:send', { text: messageText }, (timeoutError, response) => {
        if (timeoutError) return reject(new Error('Message could not be sent. Please try again.'));
        if (!response?.success) return reject(new Error(response?.error || 'Message could not be sent.'));
        if (response.message) mergeChatMessages([response.message]);
        resolve(response.message);
      });
    });
  }, [mergeChatMessages]);

  const leaveRoom = useCallback(() => {
    if (socketRef.current) {
      socketRef.current.emit('leave-room', { roomId });
      socketRef.current.disconnect();
      socketRef.current = null;
    }
    setPeerId(null);
    setIsLeader(false);
    setParticipants([]);
    setChatMessages([]);
    setLatestIncomingMessage(null);
    setIsSocketConnected(false);
  }, [roomId]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, []);

  return {
    isConnected,
    peerId,
    isLeader,
    participants,
    chatMessages,
    latestIncomingMessage,
    isSocketConnected,
    sendChatMessage,
    sendCommand,
    onCommand,
    joinRoom,
    leaveRoom,
  };
};

export default useWebRTC;
