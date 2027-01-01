import { useEffect, useRef, useState, useCallback, type ReactNode } from 'react';
import {
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { formatCountdownTo2027 } from '../utils/countdown2027.ts';

interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  mute: () => void;
  unMute: () => void;
  isMuted: () => boolean;
  setVolume: (vol: number) => void;
  getVolume: () => number;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  destroy: () => void;
}

interface YTGlobal {
  Player: new (
    element: HTMLElement | string,
    options: {
      host?: string;
      videoId: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (ev: { target: YTPlayerInstance }) => void;
        onStateChange?: (ev: { data: number }) => void;
        onError?: () => void;
      };
    }
  ) => YTPlayerInstance;
  PlayerState: {
    PLAYING: number;
    PAUSED: number;
    ENDED: number;
    BUFFERING: number;
  };
}

declare global {
  interface Window {
    YT?: YTGlobal;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YTGlobal> | null = null;

function loadYouTubeIframeAPI(): Promise<YTGlobal> {
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) {
    return ytApiPromise;
  }
  ytApiPromise = new Promise((resolve) => {
    const existingScript = document.querySelector(
      'script[src="https://www.youtube.com/iframe_api"]'
    );
    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (prevReady) prevReady();
      if (window.YT) resolve(window.YT);
    };
    if (!existingScript) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      document.head.appendChild(tag);
    }
  });
  return ytApiPromise;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const total = Math.floor(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

interface YouTubeCleanPlayerProps {
  youtubeId: string;
  title: string;
  displayName?: string;
  isLive?: boolean;
  startAtSec?: number;
  finaleStartSec?: number;
  mutedByDefault?: boolean;
  compact?: boolean;
  fillHeight?: boolean;
  extraControls?: ReactNode;
  countdownOffsetHours?: number;
  nowMs?: number;
}

export function YouTubeCleanPlayer({
  youtubeId,
  title,
  displayName,
  isLive = false,
  startAtSec = 0,
  finaleStartSec,
  mutedByDefault = false,
  compact = false,
  fillHeight = false,
  extraControls,
  countdownOffsetHours = 0,
  nowMs = Date.now(),
}: YouTubeCleanPlayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);

  const [ready, setReady] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(mutedByDefault);
  const [volume, setVolume] = useState(mutedByDefault ? 0 : 85);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    let active = true;
    setReady(false);
    setHasError(false);
    setCurrentTime(0);
    setDuration(0);

    loadYouTubeIframeAPI().then((YT) => {
      if (!active || !hostRef.current) return;

      hostRef.current.innerHTML = '';
      const mountEl = document.createElement('div');
      mountEl.className = 'w-full h-full';
      hostRef.current.appendChild(mountEl);

      const player = new YT.Player(mountEl, {
        host: 'https://www.youtube-nocookie.com',
        videoId: youtubeId,
        playerVars: {
          autoplay: 1,
          controls: 1,
          rel: 0,
          modestbranding: 1,
          iv_load_policy: 3,
          playsinline: 1,
          disablekb: 1,
          start: startAtSec > 0 ? Math.floor(startAtSec) : 0,
        },
        events: {
          onReady: (ev) => {
            if (!active) return;
            playerRef.current = ev.target;
            setReady(true);
            if (mutedByDefault) {
              ev.target.mute();
              setIsMuted(true);
            } else {
              ev.target.unMute();
              ev.target.setVolume(85);
              setIsMuted(false);
            }
            ev.target.playVideo();
            const d = ev.target.getDuration();
            if (d > 0) setDuration(d);
          },
          onStateChange: (ev) => {
            if (!active) return;
            if (ev.data === YT.PlayerState.PLAYING) {
              setIsPlaying(true);
              const d = playerRef.current?.getDuration() ?? 0;
              if (d > 0) setDuration(d);
            } else if (
              ev.data === YT.PlayerState.PAUSED ||
              ev.data === YT.PlayerState.ENDED
            ) {
              setIsPlaying(false);
            }
          },
          onError: (ev: { data?: number }) => {
            if (!active) return;
            setHasError(true);
            console.warn('YouTube player error', ev.data, 'for video', youtubeId);
          },
        },
      });
      playerRef.current = player;
    });

    return () => {
      active = false;
      try {
        playerRef.current?.destroy();
      } catch {
        // Ignore teardown errors
      }
      playerRef.current = null;
    };
  }, [youtubeId, startAtSec, mutedByDefault]);

  useEffect(() => {
    const p = playerRef.current;
    if (!p || !ready) return;
    if (mutedByDefault) {
      p.mute();
      setIsMuted(true);
    } else {
      p.unMute();
      p.setVolume(volume > 0 ? volume : 85);
      setIsMuted(false);
    }
  }, [mutedByDefault, ready, volume]);

  useEffect(() => {
    if (!ready || !isPlaying || isLive) return;
    const id = window.setInterval(() => {
      const p = playerRef.current;
      if (!p) return;
      try {
        const cur = p.getCurrentTime();
        const dur = p.getDuration();
        if (Number.isFinite(cur)) setCurrentTime(cur);
        if (Number.isFinite(dur) && dur > 0) setDuration(dur);
      } catch {
        // Ignore transient player state
      }
    }, 500);
    return () => window.clearInterval(id);
  }, [ready, isPlaying, isLive]);

  const togglePlay = useCallback(() => {
    const p = playerRef.current;
    if (!p) return;
    if (isPlaying) {
      p.pauseVideo();
      setIsPlaying(false);
    } else {
      p.playVideo();
      setIsPlaying(true);
    }
  }, [isPlaying]);

  const toggleMute = useCallback(() => {
    const p = playerRef.current;
    if (!p) return;
    if (isMuted) {
      p.unMute();
      const nextVol = volume === 0 ? 80 : volume;
      p.setVolume(nextVol);
      setVolume(nextVol);
      setIsMuted(false);
    } else {
      p.mute();
      setIsMuted(true);
    }
  }, [isMuted, volume]);

  const handleVolumeChange = useCallback((val: number) => {
    const p = playerRef.current;
    setVolume(val);
    if (!p) return;
    if (val === 0) {
      p.mute();
      setIsMuted(true);
    } else {
      p.unMute();
      p.setVolume(val);
      setIsMuted(false);
    }
  }, []);

  const handleSeek = useCallback((sec: number) => {
    const p = playerRef.current;
    if (!p) return;
    p.seekTo(sec, true);
    setCurrentTime(sec);
  }, []);

  useEffect(() => {
    const syncFullscreen = () => setIsFullscreen(document.fullscreenElement === containerRef.current);
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => document.removeEventListener('fullscreenchange', syncFullscreen);
  }, []);

  const handleFullscreen = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      el.requestFullscreen().catch(() => {});
    }
  }, []);

  return (
    <div
      ref={containerRef}
      className={`flex w-full flex-col overflow-hidden bg-[#05070B] ${
        fillHeight ? 'h-full' : 'h-full rounded-xl border border-slate-800'
      }`}
    >
      {/* Video Stage */}
      <div
        className={`relative w-full bg-black ${
          fillHeight ? 'min-h-[180px] flex-1 md:min-h-0' : 'aspect-video flex-1'
        }`}
      >
        <div ref={hostRef} className="h-full w-full [&_iframe]:h-full [&_iframe]:w-full" />

        {isFullscreen && (
          <div className="pointer-events-none absolute right-4 top-4 z-30 rounded-xl border border-orange-300/60 bg-gradient-to-r from-red-600/95 via-orange-500/95 to-yellow-400/95 px-4 py-2.5 text-right shadow-[0_8px_30px_rgba(0,0,0,0.45)] backdrop-blur-md">
            <div className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-white/90">Countdown to 2027 · {title}</div>
            <div className="mt-0.5 font-mono text-lg font-black tabular-nums tracking-wide text-white drop-shadow-sm sm:text-2xl">
              {formatCountdownTo2027(countdownOffsetHours, nowMs)}
            </div>
          </div>
        )}

        {/* Native YouTube controls stay enabled so supported devices can expose Cast. */}

        {!ready && !hasError && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#07090E]/90 text-slate-300">
            <div className="h-7 w-7 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" />
            <span className="mt-2.5 text-xs text-slate-400">
              Loading privacy-enhanced stream...
            </span>
          </div>
        )}

        {hasError && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#07090E] p-6 text-center">
            <p className="text-sm font-medium text-slate-200">
              Stream could not be embedded inline.
            </p>
            <p className="mt-1 text-xs text-slate-400">
              This video may be unavailable, blocked in your region, or have embedding disabled. Try opening it directly on YouTube.
            </p>
            <a
              href={`https://www.youtube.com/watch?v=${youtubeId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 rounded-lg bg-amber-400 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-300"
            >
              Open Direct Broadcast
            </a>
          </div>
        )}
      </div>

      {/* Unified Bottom Control Bar */}
      <div
        className={`flex items-center justify-between gap-2 border-t border-slate-800/90 bg-[#0B0F18] ${
          compact ? 'px-2.5 py-1.5' : 'flex-wrap px-4 py-2.5'
        }`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <button
            type="button"
            onClick={togglePlay}
            disabled={!ready}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-slate-800 text-slate-100 transition-colors hover:bg-slate-700 disabled:opacity-40"
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 fill-current" />}
          </button>

          <button
            type="button"
            onClick={toggleMute}
            disabled={!ready}
            aria-label={isMuted ? 'Unmute' : 'Mute'}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-slate-800 text-slate-200 transition-colors hover:bg-slate-700 disabled:opacity-40"
          >
            {isMuted ? (
              <VolumeX className="h-3.5 w-3.5 text-slate-400" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 text-amber-400" />
            )}
          </button>

          {!compact && (
            <input
              type="range"
              min={0}
              max={100}
              value={isMuted ? 0 : volume}
              onChange={(e) => handleVolumeChange(Number(e.target.value))}
              aria-label="Volume"
              className="h-1.5 w-20 cursor-pointer accent-amber-400"
            />
          )}

          {displayName && (
            <span className="truncate font-display text-xs font-semibold text-white">
              {displayName}
            </span>
          )}

          {!displayName && !isLive && duration > 0 && (
            <span className="ml-1 font-mono text-[11px] text-slate-400">
              {formatTime(currentTime)} / {formatTime(duration)}
            </span>
          )}

          {!displayName && isLive && (
            <span className="ml-1 font-mono text-[11px] font-medium text-rose-400">
              LIVE FEED
            </span>
          )}
        </div>

        {!isLive && !compact && duration > 0 && (
          <div className="order-last w-full sm:order-none sm:flex-1 sm:px-2">
            <input
              type="range"
              min={0}
              max={Math.floor(duration)}
              value={Math.min(Math.floor(currentTime), Math.floor(duration))}
              onChange={(e) => handleSeek(Number(e.target.value))}
              aria-label="Seek timeline"
              className="h-1.5 w-full cursor-pointer accent-amber-400"
            />
          </div>
        )}

        <div className="flex shrink-0 items-center gap-1.5">
          {!isLive && typeof finaleStartSec === 'number' && !compact && (
            <button
              type="button"
              onClick={() => handleSeek(finaleStartSec)}
              disabled={!ready}
              className="flex items-center gap-1.5 rounded-md border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 text-xs font-medium text-amber-300 transition-colors hover:bg-amber-400/20 disabled:opacity-40 whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Jump to Finale
            </button>
          )}

          {!isLive && !compact && (
            <button
              type="button"
              onClick={() => handleSeek(0)}
              disabled={!ready}
              aria-label="Restart broadcast"
              className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-800 bg-slate-900 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white disabled:opacity-40"
              title="Restart from beginning"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}

          {extraControls}

          <button
            type="button"
            onClick={handleFullscreen}
            aria-label="Fullscreen"
            className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-800 bg-slate-900 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
            title="Full screen this stream"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
