// src/utils/youtube.js

/*
  INSTRUCTIONS FOR ME (CHISOM):
  1. This is the YouTube API helper – it loads the IFrame API and controls the player.
  2. It uses the YouTube IFrame Player API to embed and control YouTube videos.
  3. Functions include: loadPlayer, playVideo, pauseVideo, seekTo, getCurrentTime, getDuration.
  4. I use this in the VideoPlayer component to control the YouTube player.
  5. It loads the API asynchronously (doesn't block the rest of the app).
*/

// YouTube API script URL
const YOUTUBE_API_URL = "https://www.youtube.com/iframe_api";

export const extractYouTubeVideoId = (value) => {
  let url;
  try {
    url = new URL(value);
  } catch (error) {
    if (error.name === "TypeError") return null;
    throw error;
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") return null;

  const hostname = url.hostname.toLowerCase().replace(/^www\./, "");
  let videoId = null;

  if (hostname === "youtu.be") {
    videoId = url.pathname.split("/").filter(Boolean)[0];
  } else if (
    hostname === "youtube.com" ||
    hostname === "m.youtube.com" ||
    hostname === "youtube-nocookie.com"
  ) {
    if (url.pathname === "/watch") {
      videoId = url.searchParams.get("v");
    } else {
      videoId = url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1];
    }
  }

  return videoId && /^[\w-]{11}$/.test(videoId) ? videoId : null;
};

export const isFullscreenElement = (element) =>
  document.fullscreenElement === element ||
  document.webkitFullscreenElement === element;

export const requestFullscreenElement = (element) => {
  const requestFullscreen =
    element?.requestFullscreen || element?.webkitRequestFullscreen;
  if (!requestFullscreen) throw new Error("Fullscreen API is unavailable");
  return requestFullscreen.call(element);
};

export const exitFullscreenElement = () => {
  if (document.exitFullscreen) return document.exitFullscreen();
  if (document.webkitExitFullscreen) return document.webkitExitFullscreen();
  return Promise.resolve();
};

// Promise that resolves when the YouTube API is loaded
let apiLoaded = false;
let apiLoadingPromise = null;

// Load the YouTube IFrame API
export const loadYouTubeAPI = () => {
  if (apiLoaded || (window.YT && window.YT.Player)) {
    apiLoaded = true;
    return Promise.resolve();
  }

  // If already loading, return the existing promise
  if (apiLoadingPromise) {
    return apiLoadingPromise;
  }

  apiLoadingPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = YOUTUBE_API_URL;
    script.async = true;
    let settled = false;

    const finish = (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      if (error) {
        apiLoadingPromise = null;
        script.remove();
        reject(error);
        return;
      }
      apiLoaded = true;
      resolve();
    };

    const previousReadyCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (window.YT && window.YT.Player) finish();
      else finish(new Error("YouTube API loaded without a player constructor."));
      previousReadyCallback?.();
    };

    script.onerror = () => finish(new Error("Could not download the YouTube player API."));
    const timeout = setTimeout(() => {
      finish(new Error("Timed out while loading the YouTube player API."));
    }, 15000);

    document.head.appendChild(script);
  });

  return apiLoadingPromise;
};

// Create a YouTube player instance
export const createYouTubePlayer = (elementId, options = {}) => {
  return new Promise((resolve, reject) => {
    let player;
    let settled = false;
    let readyTimeout;
    const fail = (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(readyTimeout);
      try {
        player?.destroy?.();
      } catch (destroyError) {
        console.warn("Could not clean up the failed YouTube player:", destroyError);
      }
      reject(error);
    };

    loadYouTubeAPI().then(() => {
      try {
        player = new window.YT.Player(elementId, {
            height: options.height || "100%",
            width: options.width || "100%",
            videoId: options.videoId || "",
            playerVars: {
              autoplay: options.autoplay ? 1 : 0,
              controls: options.controls !== undefined ? options.controls : 1,
              rel: 0, // Don't show related videos
              modestbranding: 1, // No YouTube logo
              iv_load_policy: 3, // No annotations
              disablekb: 0, // Allow keyboard controls
              fs: 1, // Allow fullscreen
              ...options.playerVars,
            },
            events: {
              onReady: (event) => {
                if (settled) return;
                settled = true;
                clearTimeout(readyTimeout);
                resolve(player);
                if (options.onReady) options.onReady(event);
              },
              onStateChange: (event) => {
                if (options.onStateChange) options.onStateChange(event);
              },
              onError: (error) => {
                console.error("YouTube player error:", error);
                if (options.onError) options.onError(error);
                if (!settled) fail(new Error(`YouTube player failed before becoming ready (error ${error?.data ?? "unknown"}).`));
              },
            },
          });
        readyTimeout = setTimeout(() => {
          fail(new Error("Timed out while initializing the YouTube player."));
        }, 20000);
      } catch (error) {
        fail(error);
      }
    }).catch(fail);
  });
};

// Player control functions (to be used with a player instance)
export const playerControls = {
  play: (player) => {
    if (player && player.playVideo) {
      player.playVideo();
    }
  },
  pause: (player) => {
    if (player && player.pauseVideo) {
      player.pauseVideo();
    }
  },
  seekTo: (player, seconds, allowSeekAhead = true) => {
    if (player && player.seekTo) {
      player.seekTo(seconds, allowSeekAhead);
    }
  },
  getCurrentTime: (player) => {
    if (player && player.getCurrentTime) {
      return player.getCurrentTime();
    }
    return 0;
  },
  getDuration: (player) => {
    if (player && player.getDuration) {
      return player.getDuration();
    }
    return 0;
  },
  isPlaying: (player) => {
    if (player && player.getPlayerState) {
      return player.getPlayerState() === 1; // 1 = playing
    }
    return false;
  },
  isPaused: (player) => {
    if (player && player.getPlayerState) {
      return player.getPlayerState() === 2; // 2 = paused
    }
    return true;
  },
  getPlayerState: (player) => {
    if (player && player.getPlayerState) {
      return player.getPlayerState();
    }
    return -1;
  },
  loadVideoById: (player, videoId, startSeconds = 0) => {
    if (player && player.loadVideoById) {
      player.loadVideoById(videoId, startSeconds);
    }
  },
  cueVideoById: (player, videoId, startSeconds = 0) => {
    if (player && player.cueVideoById) {
      player.cueVideoById(videoId, startSeconds);
    }
  },
  stopVideo: (player) => {
    if (player && player.stopVideo) {
      player.stopVideo();
    }
  },
  setVolume: (player, volume) => {
    if (player && player.setVolume) {
      player.setVolume(Math.max(0, Math.min(100, volume)));
    }
  },
  getVolume: (player) => {
    if (player && player.getVolume) {
      return player.getVolume();
    }
    return 100;
  },
  mute: (player) => {
    if (player && player.mute) {
      player.mute();
    }
  },
  unMute: (player) => {
    if (player && player.unMute) {
      player.unMute();
    }
  },
  isMuted: (player) => {
    if (player && player.isMuted) {
      return player.isMuted();
    }
    return false;
  },
  destroy: (player) => {
    if (player && player.destroy) {
      player.destroy();
    }
  },
};

// YouTube player states (for reference)
export const PLAYER_STATES = {
  UNSTARTED: -1,
  ENDED: 0,
  PLAYING: 1,
  PAUSED: 2,
  BUFFERING: 3,
  CUED: 5,
};

// Default export for convenience
export default {
  loadYouTubeAPI,
  createYouTubePlayer,
  playerControls,
  PLAYER_STATES,
};

