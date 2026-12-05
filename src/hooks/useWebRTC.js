// src/hooks/useWebRTC.js

/*
  INSTRUCTIONS FOR ME (CHISOM):
  1. This is the WebRTC hook – it handles P2P connections and data channels.
  2. It uses simple-peer for WebRTC connections and Socket.io for signaling.
  3. It handles: creating a peer, joining a room, sending/receiving commands, and cleanup.
  4. It emits events for the rest of the app: onCommand, onConnect, onDisconnect.
  5. The connection determines who is Leader and who is Follower.
*/

import { useState, useEffect, useRef, useCallback } from 'react';
import io from 'socket.io-client';
import Peer from 'simple-peer';
import { useToast } from '../components/common/ToastContainer';
import { getBackendBaseUrl } from '../services/api';

const useWebRTC = (roomId, user) => {
  const [isConnected, setIsConnected] = useState(false);
  const [peerId, setPeerId] = useState(null);
  const [isLeader, setIsLeader] = useState(false);
  const [participants, setParticipants] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [isSocketConnected, setIsSocketConnected] = useState(false);

  const socketRef = useRef(null);
  const peerRef = useRef(null);
  const peerIdRef = useRef(null);
  const commandListenersRef = useRef([]);
  const toast = useToast();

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

  // Send a command through the data channel
  const sendCommand = useCallback(
    (command) => {
      if (peerRef.current && isConnected) {
        try {
          peerRef.current.send(JSON.stringify(command));
          return true;
        } catch (error) {
          console.error('Error sending command:', error);
          return false;
        }
      }
      return false;
    },
    [isConnected]
  );

  // Register a listener for incoming commands
  const onCommand = useCallback((listener) => {
    commandListenersRef.current.push(listener);
    // Return unsubscribe function
    return () => {
      commandListenersRef.current = commandListenersRef.current.filter(
        (l) => l !== listener
      );
    };
  }, []);

  // Notify all listeners of a command
  const notifyCommand = useCallback((command) => {
    commandListenersRef.current.forEach((listener) => {
      try {
        listener(command);
      } catch (error) {
        console.error('Error in command listener:', error);
      }
    });
  }, []);

  // Handle incoming commands from the peer
  const handlePeerData = useCallback(
    (data) => {
      try {
        const command = JSON.parse(data);
        notifyCommand(command);
      } catch (error) {
        console.error('Error parsing peer data:', error);
      }
    },
    [notifyCommand]
  );

  // Initialize WebRTC connection
  const initializeConnection = useCallback((leader = isLeader) => {
    if (!socketRef.current) return;

    if (peerRef.current) peerRef.current.destroy();

    // Create a new peer
    const peer = new Peer({
      initiator: !leader,
      trickle: false,
    });

    peerRef.current = peer;

    // Handle peer signals (offer/answer/ICE)
    peer.on('signal', (signal) => {
      socketRef.current.emit('signal', {
        roomId,
        signal,
        userId: user?.uid,
      });
    });

    // Handle connection established
    peer.on('connect', () => {
      console.log('WebRTC connected!');
      setIsConnected(true);
      toast.success('Connected to partner! 🎉');
    });

    // Handle incoming data
    peer.on('data', handlePeerData);

    // Handle disconnection
    peer.on('close', () => {
      console.log('WebRTC disconnected');
      setIsConnected(false);
      peerRef.current = null;
      toast.info('Disconnected from partner.');
    });

    // Handle errors
    peer.on('error', (error) => {
      console.error('WebRTC error:', error);
      toast.error('Connection error. Please try rejoining.');
    });

    return peer;
  }, [roomId, user, isLeader, toast, handlePeerData]);

  // Join a room after the server verifies both the Firebase identity and membership.
  const joinRoom = useCallback(async () => {
    if (!roomId || !user) {
      toast.error('Cannot join room: missing room ID or user');
      return;
    }

    try {
      const token = await user.getIdToken();
      if (socketRef.current) return;
      const socket = io(getBackendBaseUrl(), { auth: { token } });
      socketRef.current = socket;

      // Handle room joined event
      socket.on('room-joined', (data) => {
        setPeerId(data.peerId);
        peerIdRef.current = data.peerId;
        setIsLeader(data.isLeader);
        setParticipants(data.participants || []);

        if (data.isLeader) {
          toast.info('You are the leader. Share the room code with your partner.');
        } else {
          toast.info('You are the follower. Waiting for the leader to start...');
        }

        initializeConnection(data.isLeader);
      });

      // Handle signal from other peers
      socket.on('signal', (data) => {
        if (peerRef.current && data.userId === peerIdRef.current) {
          peerRef.current.signal(data.signal);
        }
      });

      // Handle participant joined event
      socket.on('participant-joined', (data) => {
        if (!peerIdRef.current) {
          peerIdRef.current = data.userId;
          setPeerId(data.userId);
        }
        setParticipants((prev) =>
          prev.some((person) => person.userId === data.userId)
            ? prev
            : [...prev, data]
        );
        toast.info(`${data.userName} joined the room!`);
      });

      // Handle participant left event
      socket.on('participant-left', (data) => {
        setParticipants((prev) => prev.filter((p) => p.userId !== data.userId));
        toast.info(`${data.userName} left the room.`);
      });

      // Handle errors
      socket.on('room-error', (error) => {
        console.error('Socket room error:', error);
        toast.error(error.message || 'Connection error. Please try again.');
      });
      socket.on('chat:history', (messages) => mergeChatMessages(messages));
      socket.on('chat:message', (message) => mergeChatMessages([message]));
      socket.on('chat:error', (error) => toast.error(error.message || 'Chat is temporarily unavailable.'));
      socket.on('connect_error', (error) => {
        console.error('Socket connection error:', error);
        toast.error(error.message || 'Could not connect to room presence.');
      });
      socket.on('connect', () => {
        setIsSocketConnected(true);
        socket.emit('join-room', { roomId });
      });
      socket.on('disconnect', () => setIsSocketConnected(false));
    } catch (error) {
      console.error('Could not start room connection:', error);
      toast.error('Could not verify your session for room presence.');
    }
  }, [roomId, user, toast, initializeConnection, mergeChatMessages]);

  const sendChatMessage = useCallback(async (text) => {
    const socket = socketRef.current;
    if (!socket?.connected) throw new Error('Chat is not connected to the room.');
    const messageText = typeof text === 'string' ? text.trim() : '';
    if (!messageText || messageText.length > 500) throw new Error('Enter a message up to 500 characters.');

    return new Promise((resolve, reject) => {
      socket.timeout(10000).emit('chat:send', { text: messageText }, (timeoutError, response) => {
        if (timeoutError) return reject(new Error('Message could not be sent. Please try again.'));
        if (!response?.success) return reject(new Error(response?.error || 'Message could not be sent.'));
        if (response.message) mergeChatMessages([response.message]);
        resolve(response.message);
      });
    });
  }, [mergeChatMessages]);

  // Leave the room
  const leaveRoom = useCallback(() => {
    // Close peer connection
    if (peerRef.current) {
      peerRef.current.destroy();
      peerRef.current = null;
    }

    // Disconnect socket
    if (socketRef.current) {
      socketRef.current.emit('leave-room', { roomId });
      socketRef.current.disconnect();
      socketRef.current = null;
    }

    setIsConnected(false);
    setPeerId(null);
    peerIdRef.current = null;
    setIsLeader(false);
    setParticipants([]);
    setChatMessages([]);
    setIsSocketConnected(false);
  }, [roomId, user]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (peerRef.current) {
        peerRef.current.destroy();
        peerRef.current = null;
      }
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      setIsConnected(false);
      setPeerId(null);
      setIsLeader(false);
      setParticipants([]);
    };
  }, []);

  // Return the API
  return {
    isConnected,
    peerId,
    isLeader,
    participants,
    chatMessages,
    isSocketConnected,
    sendChatMessage,
    sendCommand,
    onCommand,
    joinRoom,
    leaveRoom,
  };
};

export default useWebRTC;


