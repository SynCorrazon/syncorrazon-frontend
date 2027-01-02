// src/components/VideoPlayer/VideoPlayer.jsx

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useToast } from '../common/ToastContainer';
import useWebRTC from '../../hooks/useWebRTC';
import useHeartbeat from '../../hooks/useHeartbeat';
import Navbar from '../Layout/Navbar';
import ChatOverlay from '../Chat/ChatOverlay';
import LiveComments from './LiveComments';
import RoomTutorial from './RoomTutorial';
import ResyncButton from './ResyncButton';
import Loader from '../common/Loader';
import {
  createYouTubePlayer,
  extractYouTubeVideoId,
  exitFullscreenElement,
  isFullscreenElement,
  playerControls,
  requestFullscreenElement,
} from '../../utils/youtube';
import { getBackendToken, roomApi } from '../../services/api';
import './VideoPlayer.css';

const formatTime = (seconds) => {
  const totalSeconds = Math.max(0, Math.floor(seconds || 0));
  const minutes = Math.floor(totalSeconds / 60);
  const remainder = String(totalSeconds % 60).padStart(2, '0');
  return `${minutes}:${remainder}`;
};

const VideoPlayer = () => {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const { theme } = useTheme();
  const toast = useToast();

  const playerRef = useRef(null);
  const playerContainerRef = useRef(null);
  const videoWrapperRef = useRef(null);

  const [videoUrl, setVideoUrl] = useState('');
  const [videoTitle, setVideoTitle] = useState('Your video');
  const [videoAuthor, setVideoAuthor] = useState('');
  const [isMovieTitleVisible, setIsMovieTitleVisible] = useState(true);
  const [playback, setPlayback] = useState({ currentTime: 0, duration: 0 });
  const [isPlaying, setIsPlaying] = useState(false);
  const [isChatExpanded, setIsChatExpanded] = useState(false);
  const [areLiveCommentsEnabled, setAreLiveCommentsEnabled] = useState(true);
  const [liveEyeOffset, setLiveEyeOffset] = useState({ x: 64, y: 16 });
  const [movieControlsIdle, setMovieControlsIdle] = useState(false);
  const [isRoomTutorialOpen, setIsRoomTutorialOpen] = useState(false);
  // Who paused the video ('You' or a name), or null while playing.
  const [pausedBy, setPausedBy] = useState(null);
  const [showResyncPrompt, setShowResyncPrompt] = useState(false);
  const resyncPromptedRef = useRef(false);
  const liveEyeDragRef = useRef(null);
  const liveEyeMovedRef = useRef(false);
  const movieControlsTimerRef = useRef(null);
  const revealMovieControls = useCallback(() => {
    setMovieControlsIdle(false);
    window.clearTimeout(movieControlsTimerRef.current);
    movieControlsTimerRef.current = window.setTimeout(() => setMovieControlsIdle(true), 2600);
  }, []);
  useEffect(() => {
    revealMovieControls();
    return () => window.clearTimeout(movieControlsTimerRef.current);
  }, [revealMovieControls]);

  useEffect(() => {
    if (isRoomTutorialOpen) revealMovieControls();
  }, [isRoomTutorialOpen, revealMovieControls]);

  const completeRoomTutorial = useCallback(() => {
    try {
      if (currentUser?.uid) {
        window.localStorage.setItem(`syncorrazon-room-tutorial-v1-${currentUser.uid}`, 'completed');
      }
    } catch { /* The tutorial can still be dismissed if storage is unavailable. */ }
    setIsRoomTutorialOpen(false);
  }, [currentUser?.uid]);

  const handleLiveEyePointerDown = (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const wrapper = videoWrapperRef.current;
    if (!wrapper) return;
    const wrapperRect = wrapper.getBoundingClientRect();
    const eyeRect = event.currentTarget.getBoundingClientRect();
    liveEyeDragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: eyeRect.left - wrapperRect.left,
      originY: eyeRect.top - wrapperRect.top,
      moved: false,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
    revealMovieControls();
  };

  const handleLiveEyePointerMove = (event) => {
    const drag = liveEyeDragRef.current;
    const wrapper = videoWrapperRef.current;
    if (!drag || drag.pointerId !== event.pointerId || !wrapper) return;
    const deltaX = event.clientX - drag.startX;
    const deltaY = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(deltaX, deltaY) < 4) return;
    drag.moved = true;
    liveEyeMovedRef.current = true;
    const eye = event.currentTarget;
    const maxX = Math.max(8, wrapper.clientWidth - eye.offsetWidth - 8);
    const maxY = Math.max(8, wrapper.clientHeight - eye.offsetHeight - 8);
    setLiveEyeOffset({
      x: Math.min(maxX, Math.max(8, drag.originX + deltaX)),
      y: Math.min(maxY, Math.max(8, drag.originY + deltaY)),
    });
    revealMovieControls();
  };

  const handleLiveEyePointerUp = (event) => {
    if (liveEyeDragRef.current?.pointerId !== event.pointerId) return;
    liveEyeDragRef.current = null;
  };
  const [isPlayerReady, setIsPlayerReady] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [room, setRoom] = useState(null);
  useEffect(() => {
    if (!room?.id || !currentUser?.uid) return;
    const tutorialKey = `syncorrazon-room-tutorial-v1-${currentUser.uid}`;
    try {
      setIsRoomTutorialOpen(window.localStorage.getItem(tutorialKey) !== 'completed');
    } catch {
      setIsRoomTutorialOpen(true);
    }
  }, [room?.id, currentUser?.uid]);
  const [leavingRoom, setLeavingRoom] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPseudoFullscreen, setIsPseudoFullscreen] = useState(false);
  const [fullscreenOrientation, setFullscreenOrientation] = useState('landscape');
  const [unreadCount, setUnreadCount] = useState(0);
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);
  const [keyboardInset, setKeyboardInset] = useState(0);
  const [visualViewportHeight, setVisualViewportHeight] = useState(() =>
    window.visualViewport?.height ?? window.innerHeight
  );
  const unreadRequestVersionRef = useRef(0);
  const processedIncomingMessageRef = useRef(null);
  const videoId = extractYouTubeVideoId(videoUrl);

  const {
    isConnected,
    peerId,
    sendCommand,
    onCommand,
    joinRoom,
    leaveRoom,
    isLeader,
    participants,
    chatMessages,
    latestIncomingMessage,
    isSocketConnected,
    sendChatMessage,
  } = useWebRTC(roomId, currentUser);

  const refreshUnreadCount = useCallback(async (incrementOnFailure = false) => {
    if (!room?.id || !currentUser) return;
    const requestVersion = ++unreadRequestVersionRef.current;
    try {
      const token = await getBackendToken(currentUser);
      if (!token) return;
      const count = await roomApi.getUnreadChatCount(room.id, token);
      if (requestVersion === unreadRequestVersionRef.current) setUnreadCount(count);
    } catch (error) {
      if (requestVersion === unreadRequestVersionRef.current && incrementOnFailure) {
        setUnreadCount((count) => count + 1);
      }
      console.warn('Could not refresh unread chat count:', error.message);
    }
  }, [room?.id, currentUser]);

  const markChatAsRead = useCallback(async () => {
    unreadRequestVersionRef.current += 1;
    setUnreadCount(0);
    if (!room?.id || !currentUser) return;
    try {
      const token = await getBackendToken(currentUser);
      if (token) await roomApi.markChatRead(room.id, token);
    } catch (error) {
      console.warn('Could not save chat read state:', error.message);
    }
  }, [room?.id, currentUser]);

  const handleChatExpandedChange = (expanded) => {
    if (expanded) {
      void markChatAsRead();
      if (!isFullscreen && window.matchMedia('(max-width: 1024px)').matches) {
        videoWrapperRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
    setIsChatExpanded(expanded);
  };

  useEffect(() => {
    if (!room?.id || !currentUser) return;
    if (isChatExpanded) void markChatAsRead();
    else void refreshUnreadCount();
  }, [room?.id, currentUser, isChatExpanded, markChatAsRead, refreshUnreadCount]);

  useEffect(() => {
    const incoming = latestIncomingMessage;
    if (!incoming?.id || processedIncomingMessageRef.current === incoming.id) return;
    processedIncomingMessageRef.current = incoming.id;
    if (isChatExpanded) {
      void markChatAsRead();
      return;
    }
    void refreshUnreadCount(true);
    if (isFullscreen) {
      const preview = String(incoming.text || '').trim();
      toast.info(`${incoming.userName || 'Your friend'}: ${preview.slice(0, 90)}${preview.length > 90 ? '…' : ''}`);
    }
  }, [latestIncomingMessage, isChatExpanded, isFullscreen, markChatAsRead, refreshUnreadCount, toast]);

  useEffect(() => {
    processedIncomingMessageRef.current = null;
    unreadRequestVersionRef.current += 1;
    setUnreadCount(0);
  }, [roomId]);

  useEffect(() => {
    const viewport = window.visualViewport;
    let baselineViewportHeight = viewport?.height ?? window.innerHeight;
    const updateKeyboardState = () => {
      const isMobile = window.matchMedia('(max-width: 1024px)').matches ||
        window.matchMedia('(pointer: coarse)').matches;
      const isTextEntryFocused = Boolean(document.activeElement?.matches?.(
        'input, textarea, [contenteditable="true"]'
      ));
      const viewportHeight = viewport?.height ?? window.innerHeight;
      if (!isTextEntryFocused) baselineViewportHeight = viewportHeight;
      const heightLoss = Math.max(
        0,
        baselineViewportHeight - viewportHeight,
        window.innerHeight - viewportHeight
      );
      const keyboardOpen = isMobile && isTextEntryFocused && heightLoss > 100;
      const inset = keyboardOpen && viewport
        ? Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)
        : 0;
      setIsKeyboardOpen(keyboardOpen);
      setKeyboardInset(inset);
      setVisualViewportHeight(viewportHeight);
    };

    viewport?.addEventListener('resize', updateKeyboardState);
    viewport?.addEventListener('scroll', updateKeyboardState);
    document.addEventListener('focusin', updateKeyboardState);
    document.addEventListener('focusout', updateKeyboardState);
    window.addEventListener('resize', updateKeyboardState);
    updateKeyboardState();

    return () => {
      viewport?.removeEventListener('resize', updateKeyboardState);
      viewport?.removeEventListener('scroll', updateKeyboardState);
      document.removeEventListener('focusin', updateKeyboardState);
      document.removeEventListener('focusout', updateKeyboardState);
      window.removeEventListener('resize', updateKeyboardState);
    };
  }, []);

  const syncStateRef = useRef({ isLeader, isConnected, sendCommand });
  useEffect(() => {
    syncStateRef.current = { isLeader, isConnected, sendCommand };
  }, [isLeader, isConnected, sendCommand]);

  const {
    drift,
    syncStatus,
    syncStatusMessage,
    startHeartbeat,
    stopHeartbeat,
    manualResync,
  } = useHeartbeat({
    isLeader,
    playerRef,
    sendCommand,
    onCommand,
    driftThresholds: {
      green: 1,
      yellow: 3,
      orange: 5,
    },
  });

  // Reuse the existing sync-health signal for the compact movie-screen indicator.
  // The indicator is a sync-health proxy, not an independent network-quality probe.
  const peerConnectionStatus = !isConnected
    ? 'unknown'
    : ({ green: 'green', yellow: 'blue', orange: 'yellow', red: 'red' }[syncStatus] || 'unknown');
  const peerConnectionMessage = !isConnected
    ? 'Waiting for your friend'
    : ({
        green: 'Connection healthy',
        blue: 'Slight sync instability',
        yellow: 'Significant sync disruption',
        red: 'Critical sync disruption',
      }[peerConnectionStatus] || 'Connection status unavailable');


  // Fetch room info from backend
  useEffect(() => {
    const fetchRoomInfo = async () => {
      if (!roomId) return;

      const token = await getBackendToken(currentUser);
      if (!token) {
        toast.error('Please log in again');
        navigate('/login');
        return;
      }

      try {
        // The room code in an invitation is the authorization to request
        // membership. Joining is idempotent for existing participants.
        const result = await roomApi.joinRoom(roomId, token);
        const roomData = result.data || result;
        setRoom(roomData);
        try {
          window.localStorage.setItem(`syncorrazon-last-room-${currentUser.uid}`, JSON.stringify({ roomCode: roomData.roomCode || roomId }));
        } catch { /* Room navigation still works when storage is unavailable. */ }
        setVideoUrl(roomData.videoUrl || '');
      } catch (error) {
        console.error('Error fetching room:', error);
        toast.error(error.message || 'Failed to load room info');
        navigate('/lobby', { replace: true });
      }
    };

    fetchRoomInfo();
  }, [roomId, currentUser, toast, navigate]);

  // Refresh the authoritative room membership count from the REST API.
  // The room socket currently does not provide presence events on the deployed
  // backend, so relying only on the Socket.IO participant list can leave this
  // count stuck at zero.
  useEffect(() => {
    if (!roomId || !currentUser) return undefined;

    let cancelled = false;
    let refreshInFlight = false;

    const refreshRoomMembership = async () => {
      if (refreshInFlight) return;
      refreshInFlight = true;
      try {
        const token = await getBackendToken(currentUser);
        if (!token) return;
        const result = await roomApi.getRoom(roomId, token);
        const roomData = result?.data || result;
        if (!cancelled && roomData) {
          setRoom((current) => ({
            ...current,
            ...roomData,
          }));
        }
      } catch (error) {
        // Keep the last known count visible during temporary network failures.
        console.warn('Could not refresh room participant count:', error);
      } finally {
        refreshInFlight = false;
      }
    };

    void refreshRoomMembership();
    const intervalId = window.setInterval(refreshRoomMembership, 10000);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [roomId, currentUser]);

  // Keep the latest toast API without making player lifecycle depend on its identity.
  const toastRef = useRef(toast);
  useEffect(() => {
    toastRef.current = toast;
  }, [toast]);

  // Initialise the player only when the room changes or its actual video changes.
  // Room metadata (including the 10-second participant refresh) must not recreate it.
  useEffect(() => {
    if (!room?.id) return undefined;
    if (!videoUrl) {
      setIsPlayerReady(false);
      setIsLoading(false);
      toastRef.current.info('This room has no video yet.');
      return undefined;
    }
    if (!videoId) {
      setIsPlayerReady(false);
      setIsLoading(false);
      toastRef.current.error('This room does not contain a valid YouTube video.');
      return undefined;
    }

    let cancelled = false;
    setIsPlayerReady(false);
    setIsLoading(true);

    const initPlayer = async () => {
      try {
        const player = await createYouTubePlayer('youtube-player', {
          height: '100%',
          width: '100%',
          videoId,
          playerVars: {
            controls: 1,
            rel: 0,
            modestbranding: 1,
            iv_load_policy: 3,
            disablekb: 0,
            fs: 0,
          },
          onReady: () => {
            if (cancelled) return;
            setIsPlayerReady(true);
            setIsLoading(false);
            toastRef.current.info('YouTube player ready! 🎬');
          },
          onStateChange: (event) => {
            if (cancelled) return;
            setIsPlaying(event.data === 1);
            const syncState = syncStateRef.current;
            if (syncState.isLeader) {
              if (event.data === 2) setPausedBy('You');
              else if (event.data === 1) setPausedBy(null);
            }
            if (event.data === 1 && syncState.isLeader && syncState.isConnected) {
              syncState.sendCommand({
                type: 'play',
                timestamp: playerControls.getCurrentTime(player),
              });
            } else if (event.data === 2 && syncState.isLeader && syncState.isConnected) {
              syncState.sendCommand({
                type: 'pause',
                timestamp: playerControls.getCurrentTime(player),
              });
            }
          },
          onError: (event) => {
            if (cancelled) return;
            const errorCode = event?.data;
            const errorMessages = {
              2: 'The saved YouTube video ID is invalid.',
              5: 'YouTube could not play this video in the embedded player.',
              100: 'This YouTube video was removed or is unavailable.',
              101: 'The video owner does not allow embedded playback.',
              150: 'The video owner does not allow embedded playback.',
              153: 'YouTube could not verify the page requesting this video.',
            };
            console.error('YouTube player error:', event);
            setIsLoading(false);
            toastRef.current.error(errorMessages[errorCode] || `YouTube player failed to load (error ${errorCode ?? 'unknown'}).`);
          },
        });

        if (cancelled) {
          playerControls.destroy(player);
          return;
        }
        playerRef.current = player;
      } catch (error) {
        if (cancelled) return;
        console.error('Error initializing YouTube player:', error);
        toastRef.current.error(error.message || 'Failed to initialize YouTube player.');
        setIsLoading(false);
      }
    };

    void initPlayer();

    return () => {
      cancelled = true;
      if (playerRef.current) {
        playerControls.destroy(playerRef.current);
        playerRef.current = null;
      }
    };
  }, [room?.id, videoId, Boolean(videoUrl)]);

  useEffect(() => {
    if (!isPlayerReady || !playerRef.current) return undefined;

    const updatePlaybackDetails = () => {
      const player = playerRef.current;
      if (!player) return;

      const videoData = player.getVideoData?.();
      if (videoData?.title) setVideoTitle(videoData.title);
      if (videoData?.author) setVideoAuthor(videoData.author);
      setPlayback({
        currentTime: playerControls.getCurrentTime(player),
        duration: playerControls.getDuration(player),
      });
      setIsPlaying(playerControls.isPlaying(player));
    };

    updatePlaybackDetails();
    const intervalId = window.setInterval(updatePlaybackDetails, 1000);
    return () => window.clearInterval(intervalId);
  }, [isPlayerReady]);

  useEffect(() => {
    const wrapper = videoWrapperRef.current;
    const updateFullscreenState = () => {
      const wrapperIsFullscreen = isFullscreenElement(wrapper);
      setIsFullscreen(wrapperIsFullscreen || isPseudoFullscreen);

      if (wrapperIsFullscreen && window.matchMedia('(max-width: 1024px)').matches) {
        try {
          const lockResult = window.screen?.orientation?.lock?.('landscape');
          lockResult?.catch((error) => {
            console.info('Landscape orientation lock is not supported here:', error);
          });
        } catch (error) {
          console.info('Landscape orientation lock is not supported here:', error);
        }
      } else if (!wrapperIsFullscreen && !isPseudoFullscreen) {
        window.screen?.orientation?.unlock?.();
        setFullscreenOrientation('landscape');
      }
    };

    const handleEscape = (event) => {
      if (event.key === 'Escape' && isPseudoFullscreen) {
        setIsPseudoFullscreen(false);
        setIsFullscreen(false);
        window.screen?.orientation?.unlock?.();
        setFullscreenOrientation('landscape');
      }
    };

    document.addEventListener('fullscreenchange', updateFullscreenState);
    document.addEventListener('webkitfullscreenchange', updateFullscreenState);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('fullscreenchange', updateFullscreenState);
      document.removeEventListener('webkitfullscreenchange', updateFullscreenState);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isPseudoFullscreen]);

  const handleFullscreenToggle = async () => {
    const wrapper = videoWrapperRef.current;
    if (!wrapper) return;

    const wrapperIsFullscreen = isFullscreenElement(wrapper);
    if (wrapperIsFullscreen) {
      await exitFullscreenElement();
      return;
    }

    if (isPseudoFullscreen) {
      setIsPseudoFullscreen(false);
      setIsFullscreen(false);
      window.screen?.orientation?.unlock?.();
      setFullscreenOrientation('landscape');
      return;
    }

    try {
      await requestFullscreenElement(wrapper);
    } catch (error) {
      // Keep a room-level fullscreen surface on browsers that cannot fullscreen
      // a regular element. The video and chat remain in the same app-owned UI.
      console.info('Using app fullscreen fallback:', error);
      setIsPseudoFullscreen(true);
      setIsFullscreen(true);
    }

    if (window.matchMedia('(max-width: 1024px)').matches) {
      try {
        await window.screen?.orientation?.lock?.('landscape');
      } catch (error) {
        console.info('Landscape orientation lock is not supported here:', error);
      }
    }
  };

  useEffect(() => {
    if (!isPseudoFullscreen) return undefined;

    const wrapper = videoWrapperRef.current;
    const viewport = window.visualViewport;
    const syncFallbackViewport = () => {
      if (!wrapper) return;
      const width = viewport?.width ?? window.innerWidth;
      const height = viewport?.height ?? window.innerHeight;
      const left = viewport?.offsetLeft ?? 0;
      const top = viewport?.offsetTop ?? 0;
      wrapper.style.setProperty('--app-fullscreen-width', `${width}px`);
      wrapper.style.setProperty('--app-fullscreen-height', `${height}px`);
      wrapper.style.setProperty('--app-fullscreen-left', `${left}px`);
      wrapper.style.setProperty('--app-fullscreen-top', `${top}px`);
    };

    syncFallbackViewport();
    viewport?.addEventListener('resize', syncFallbackViewport);
    viewport?.addEventListener('scroll', syncFallbackViewport);
    window.addEventListener('resize', syncFallbackViewport);
    return () => {
      viewport?.removeEventListener('resize', syncFallbackViewport);
      viewport?.removeEventListener('scroll', syncFallbackViewport);
      window.removeEventListener('resize', syncFallbackViewport);
      wrapper?.style.removeProperty('--app-fullscreen-width');
      wrapper?.style.removeProperty('--app-fullscreen-height');
      wrapper?.style.removeProperty('--app-fullscreen-left');
      wrapper?.style.removeProperty('--app-fullscreen-top');
    };
  }, [isPseudoFullscreen]);

  const toggleFullscreenOrientation = async () => {
    const nextOrientation = fullscreenOrientation === 'landscape' ? 'portrait' : 'landscape';
    setFullscreenOrientation(nextOrientation);

    try {
      if ((document.fullscreenElement || isPseudoFullscreen) && window.screen?.orientation?.lock) {
        await window.screen.orientation.lock(nextOrientation);
      }
    } catch (error) {
      // Keep the selected video presentation even when the browser cannot
      // physically rotate the device (notably on some iOS browsers).
      console.info(`Could not lock the device to ${nextOrientation}:`, error);
    }
  };

  // Open the room socket (presence, chat, WebRTC signaling) as soon as the room
  // is loaded; it must not depend on the YouTube player becoming ready.
  useEffect(() => {
    if (currentUser && roomId && room) {
      joinRoom();
    }
  }, [currentUser, roomId, room, joinRoom]);

  // Start heartbeat when connected
  useEffect(() => {
    if (isConnected && isPlayerReady) {
      startHeartbeat();
    } else {
      stopHeartbeat();
    }
  }, [isConnected, isPlayerReady, startHeartbeat, stopHeartbeat]);

  // Listen for incoming commands
  useEffect(() => {
    if (!isConnected) return;

    const handleCommand = (command) => {
      if (!playerRef.current) return;

      switch (command.type) {
        case 'play':
          playerControls.play(playerRef.current);
          setPausedBy(null);
          break;
        case 'pause':
          playerControls.pause(playerRef.current);
          setPausedBy(command.by || 'Your friend');
          break;
        case 'heartbeat':
          // Heartbeats carry the leader's play state, which keeps the pause
          // notice right for late joiners and after a missed play/pause.
          if (command.playing === false) setPausedBy((by) => by || command.by || 'Your friend');
          else if (command.playing === true) setPausedBy(null);
          // First sign of the host: offer to jump to where they are.
          if (!resyncPromptedRef.current && command.timestamp > 0) {
            resyncPromptedRef.current = true;
            setShowResyncPrompt(true);
          }
          break;
        case 'seek':
          playerControls.seekTo(playerRef.current, command.timestamp);
          break;
        default:
          break;
      }
    };

    const unsubscribe = onCommand(handleCommand);
    return unsubscribe;
  }, [isConnected, onCommand]);

  const handleLeaveRoom = async () => {
    if (leavingRoom) return false;
    setLeavingRoom(true);
    try {
      const token = await getBackendToken(currentUser);
      if (!token) {
        throw new Error('Your session has expired. Please sign in again.');
      }
      await roomApi.leaveRoom(roomId, token);
      try { window.localStorage.removeItem(`syncorrazon-last-room-${currentUser.uid}`); } catch { /* Ignore unavailable storage. */ }
      leaveRoom();
      stopHeartbeat();
      navigate('/lobby', { replace: true });
      return true;
    } catch (error) {
      console.error('Leave room error:', error);
      toast.error(error.message || 'Could not leave the room. Please try again.');
      return false;
    } finally {
      setLeavingRoom(false);
    }
  };

  const handleDeactivateRoom = async () => {
    if (!room || room.creatorUid !== currentUser?.uid) return;
    if (
      !window.confirm('Deactivate this room? This ends the room for everyone and prevents anyone from joining again. You will be returned to the lobby. This cannot be undone. Continue?')
    ) {
      return;
    }

    setLeavingRoom(true);
    try {
      const token = await getBackendToken(currentUser);
      if (!token) {
        throw new Error('Your session has expired. Please sign in again.');
      }
      await roomApi.deactivateRoom(room.id || roomId, token);
      try { window.localStorage.removeItem(`syncorrazon-last-room-${currentUser.uid}`); } catch { /* Ignore unavailable storage. */ }
      leaveRoom();
      stopHeartbeat();
      navigate('/lobby', { replace: true });
    } catch (error) {
      console.error('Deactivate room error:', error);
      toast.error(error.message || 'Could not deactivate the room. Please try again.');
    } finally {
      setLeavingRoom(false);
    }
  };

  // A fresh room (or new video) gets its own arrival prompt.
  useEffect(() => {
    resyncPromptedRef.current = false;
    setShowResyncPrompt(false);
    setPausedBy(null);
  }, [roomId]);

  // The host never needs the prompt.
  useEffect(() => {
    if (isLeader) {
      resyncPromptedRef.current = true;
      setShowResyncPrompt(false);
    }
  }, [isLeader]);

  const handleResync = () => {
    setShowResyncPrompt(false);
    manualResync();
    toast.info('Syncing... 🔄');
  };

  const onlineParticipants = participants.map((participant) =>
    participant.userId === currentUser?.uid && currentUser?.displayName
      ? { ...participant, userName: currentUser.displayName }
      : participant
  );
  const progressPercent =
    playback.duration > 0
      ? Math.min(100, (playback.currentTime / playback.duration) * 100)
      : 0;

  // Keep the page mounted while loading: the YouTube player needs #youtube-player
  // in the DOM to become ready, so the loader is an overlay, not an early return.
  return (
    <div
      className={`video-player-container theme-${theme}${isKeyboardOpen ? ' keyboard-open' : ''}`}
      style={{
        '--keyboard-inset': `${keyboardInset}px`,
        '--visual-viewport-height': `${visualViewportHeight}px`,
      }}
    >
      {isLoading && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#0F0F1A',
          }}
        >
          <Loader />
        </div>
      )}
      <Navbar
        roomCode={roomId}
        onLeave={handleLeaveRoom}
        onDeactivate={
          room?.creatorUid === currentUser?.uid
            ? handleDeactivateRoom
            : undefined
        }
        isLeaving={leavingRoom}
        syncStatus={isConnected ? syncStatus : 'yellow'}
        syncStatusMessage={isConnected ? syncStatusMessage : 'Waiting for your friend'}
      />

      <div
        className={`video-player-content${
          isChatExpanded ? ' chat-expanded' : ''
        }`}
      >
        <div className="video-player-left">
          <div
            ref={videoWrapperRef}
            onPointerMove={revealMovieControls}
            onPointerDown={revealMovieControls}
            onTouchStart={revealMovieControls}
            className={"video-player-wrapper" + (isFullscreen ? " fullscreen-" + fullscreenOrientation : "") + (isPseudoFullscreen ? " app-fullscreen" : "") + (movieControlsIdle ? " controls-idle" : "") + (isRoomTutorialOpen ? " room-tutorial-active" : "")}
          >
            <span
              className={`peer-connection-indicator peer-connection-${peerConnectionStatus}`}
              role="status"
              aria-label={peerConnectionMessage}
              title={peerConnectionMessage}
            />
            {pausedBy && isPlayerReady && (
              <div className="pause-notice" role="status" aria-live="polite">
                <span className="pause-notice-icon" aria-hidden="true">Ⅱ</span>
                {pausedBy === 'You' ? 'You paused the video' : `${pausedBy} paused the video`}
              </div>
            )}
            {showResyncPrompt && !isLeader && (
              <div className="resync-prompt" role="dialog" aria-label="Sync with the host">
                <p className="resync-prompt-title">Sync up with the host?</p>
                <p className="resync-prompt-text">
                  You may not be at the same spot. Resync to jump to where they are now. You can do this anytime with the Resync button.
                </p>
                <div className="resync-prompt-actions">
                  <button type="button" className="resync-prompt-primary" onClick={handleResync}>Resync now</button>
                  <button type="button" className="resync-prompt-secondary" onClick={() => setShowResyncPrompt(false)}>Not now</button>
                </div>
              </div>
            )}
            <div className="fullscreen-video-canvas">
              <div
                id="youtube-player"
                ref={playerContainerRef}
                className="youtube-player"
              />
              <LiveComments
                messages={chatMessages}
                currentUser={currentUser}
                enabled={areLiveCommentsEnabled}
                isChatConnected={isSocketConnected}
              />
            </div>
            <button
              type="button"
              className="video-fullscreen-button"
              onClick={handleFullscreenToggle}
              aria-label={isFullscreen ? 'Exit fullscreen video' : 'Enter fullscreen video'}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={isFullscreen ? "M8 3v5H3M16 3v5h5M8 21v-5H3m13 5v-5h5" : "M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6"} /></svg>
            </button>
            <button
              type="button"
              className={`live-comments-toggle${areLiveCommentsEnabled ? ' is-enabled' : ''}`}
              style={{ left: liveEyeOffset.x + "px", top: liveEyeOffset.y + "px" }}
              onPointerDown={handleLiveEyePointerDown}
              onPointerMove={handleLiveEyePointerMove}
              onPointerUp={handleLiveEyePointerUp}
              onPointerCancel={handleLiveEyePointerUp}
              onClick={(event) => { if (liveEyeMovedRef.current) { liveEyeMovedRef.current = false; event.preventDefault(); return; } setAreLiveCommentsEnabled((enabled) => !enabled); }}
              aria-pressed={areLiveCommentsEnabled}
              aria-label={`${areLiveCommentsEnabled ? 'Turn off' : 'Turn on'} floating live comments`}
              title={`${areLiveCommentsEnabled ? 'Hide' : 'Show'} live comments`}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>
            </button>
            {isKeyboardOpen && (
              <button
                type="button"
                className="mini-player-restore"
                onClick={() => document.activeElement?.blur?.()}
                aria-label="Close keyboard and return to the full video"
              >
                Expand video
              </button>
            )}
            {isFullscreen && (
              <button
                type="button"
                className="fullscreen-orientation-toggle"
                onClick={toggleFullscreenOrientation}
                aria-label={`Switch video to ${fullscreenOrientation === 'landscape' ? 'portrait' : 'landscape'} orientation`}
                title={`Switch to ${fullscreenOrientation === 'landscape' ? 'portrait' : 'landscape'}`}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="3" width="10" height="18" rx="2" transform={fullscreenOrientation === 'landscape' ? 'rotate(90 12 12)' : undefined}/><path d="M10 6h4"/></svg>
              </button>
            )}
              {isFullscreen && (
                <div className="fullscreen-playback-controls" aria-label="Video playback controls">
                  <button
                    type="button"
                    className="fullscreen-playback-toggle"
                    onClick={() => {
                      if (!playerRef.current) return;
                      if (isPlaying) playerControls.pause(playerRef.current);
                      else playerControls.play(playerRef.current);
                    }}
                    aria-label={isPlaying ? 'Pause video' : 'Play video'}
                  >
                    {isPlaying ? 'Ⅱ' : '▶'}
                  </button>
                  <input
                    className="fullscreen-seek"
                    type="range"
                    min="0"
                    max={Math.max(playback.duration, 1)}
                    step="0.1"
                    value={Math.min(playback.currentTime, playback.duration || 1)}
                    onChange={(event) => {
                      const seconds = Number(event.target.value);
                      if (!playerRef.current || !Number.isFinite(seconds)) return;
                      playerControls.seekTo(playerRef.current, seconds);
                      setPlayback((current) => ({ ...current, currentTime: seconds }));
                      const syncState = syncStateRef.current;
                      if (syncState.isLeader && syncState.isConnected) {
                        syncState.sendCommand({ type: 'seek', timestamp: seconds });
                      }
                    }}
                    aria-label="Seek video"
                  />
                  <span className="fullscreen-playback-time">
                    {formatTime(playback.currentTime)} / {formatTime(playback.duration)}
                  </span>
                </div>
              )}
            {isFullscreen && (
              <div className="fullscreen-chat-controls">
                <ChatOverlay
                  currentUser={currentUser}
                  messages={chatMessages}
                  onSendMessage={sendChatMessage}
                  isChatConnected={isSocketConnected}
                  isPeerConnected={isConnected}
                  isExpanded={isChatExpanded}
                  setIsExpanded={handleChatExpandedChange}
                  unreadCount={unreadCount}
                  isFullscreen
                />
              </div>
            )}
          </div>

          <div className={`video-meta${isMovieTitleVisible ? '' : ' movie-title-hidden'}`}>
            <div className="video-title-details" aria-live="polite">
              {isMovieTitleVisible && (
                <>
                  <h1>{videoTitle}</h1>
                  {videoAuthor && <p>{videoAuthor}</p>}
                </>
              )}
            </div>
            <div className="video-meta-actions">
              <button
                type="button"
                className="video-title-toggle"
                onClick={() => setIsMovieTitleVisible((visible) => !visible)}
                aria-pressed={!isMovieTitleVisible}
                aria-label={isMovieTitleVisible ? 'Hide movie title' : 'Show movie title'}
                title={isMovieTitleVisible ? 'Hide movie title' : 'Show movie title'}
              >
                <svg
                  className="video-title-toggle-icon"
                  viewBox="0 0 24 24"
                  width="19"
                  height="19"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  {isMovieTitleVisible ? (
                    <>
                      <path d="M2.5 12s3.4-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.4 6.5-9.5 6.5S2.5 12 2.5 12Z" />
                      <circle cx="12" cy="12" r="2.6" />
                    </>
                  ) : (
                    <>
                      <path d="M3 12c2.2-2.6 5.2-4 9-4s6.8 1.4 9 4" />
                      <path d="M5 12c1.8 1.9 4.1 3 7 3s5.2-1.1 7-3" />
                      <path d="M4 6.5 2.5 5M20 6.5 21.5 5" />
                    </>
                  )}
                </svg>
              </button>

            </div>
          </div>

          <div className="sync-status-bar" aria-live="polite">
            <span className="watching-badge">
              {isConnected ? 'Watching together' : (
                <>
                  <span className="waiting-status-full">Waiting for your friend</span>
                  <span className="waiting-status-compact">Waiting</span>
                </>
              )}
            </span>
            <ResyncButton onClick={handleResync} isConnected={isConnected} />
          </div>

          <div className="participant-row" aria-live="polite">
            <strong className="participant-count">
              In this room now · {onlineParticipants.length}
            </strong>
            {onlineParticipants.map((participant) => (
              <div className="participant-chip" key={participant.userId}>
                <span className="participant-avatar">
                  {(participant.userName || 'P').charAt(0).toUpperCase()}
                </span>
                <span>{participant.userName}{participant.userId === currentUser?.uid ? ' (you)' : ''}</span>
                {participant.userId === currentUser?.uid && (
                  <span className="participant-play" aria-label={isPlaying ? 'Playing' : 'Paused'}>
                    {isPlaying ? '▶' : 'Ⅱ'} {formatTime(playback.currentTime)}
                  </span>
                )}
              </div>
            ))}
            <span className="participant-drift">
              {isConnected ? `Drift ${Math.abs(drift).toFixed(1)}s` : 'Sync waiting'}
            </span>
          </div>

          {playback.duration > 0 && (
            <div
              className="video-progress"
              role="progressbar"
              aria-label="Video playback progress"
              aria-valuenow={Math.round(progressPercent)}
              aria-valuemin="0"
              aria-valuemax="100"
            >
              <span style={{ width: `${progressPercent}%` }} />
            </div>
          )}
        </div>

        {!isFullscreen && isChatExpanded && (
          <div className="video-player-right">
            <ChatOverlay
              currentUser={currentUser}
              messages={chatMessages}
              onSendMessage={sendChatMessage}
              isChatConnected={isSocketConnected}
              isPeerConnected={isConnected}
              isExpanded={isChatExpanded}
              setIsExpanded={handleChatExpandedChange}
              unreadCount={unreadCount}
            />
          </div>
        )}
        {!isFullscreen && !isChatExpanded && (
          <ChatOverlay
            currentUser={currentUser}
            messages={chatMessages}
            onSendMessage={sendChatMessage}
            isChatConnected={isSocketConnected}
            isPeerConnected={isConnected}
            isExpanded={isChatExpanded}
            setIsExpanded={handleChatExpandedChange}
            unreadCount={unreadCount}
          />
        )}
      </div>
      {isRoomTutorialOpen && <RoomTutorial onComplete={completeRoomTutorial} />}
    </div>
  );
};

export default VideoPlayer;


