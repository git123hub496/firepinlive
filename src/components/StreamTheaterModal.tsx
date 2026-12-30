import { useEffect } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Radio,
  Trash2,
  X,
} from 'lucide-react';
import type { FireworksStream } from '../types/fireworks.ts';
import { formatCountdownTo2027 } from '../utils/countdown2027.ts';
import { YouTubeCleanPlayer } from './YouTubeCleanPlayer.tsx';

interface StreamTheaterModalProps {
  stream: FireworksStream | null;
  isPinned: boolean;
  nowMs: number;
  onClose: () => void;
  onTogglePin: (id: string) => void;
  onRemoveCustom?: (id: string) => void;
  onNavigate: (direction: 'prev' | 'next') => void;
}

export function StreamTheaterModal({
  stream,
  isPinned,
  nowMs,
  onClose,
  onTogglePin,
  onRemoveCustom,
  onNavigate,
}: StreamTheaterModalProps) {
  useEffect(() => {
    if (!stream) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') onNavigate('prev');
      if (e.key === 'ArrowRight') onNavigate('next');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stream, onClose, onNavigate]);

  if (!stream) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm md:p-8"
      role="dialog"
      aria-modal="true"
      aria-label={`${stream.city} fireworks stream`}
    >
      <div className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-800 bg-[#0B0F18] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 px-5 py-3.5">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              {stream.status === 'live' ? (
                <span className="inline-flex items-center gap-1 font-medium text-rose-400">
                  <Radio className="h-3.5 w-3.5" /> Live Broadcast
                </span>
              ) : (
                <span className="font-medium text-amber-400">New Year 2027 Broadcast</span>
              )}
              <span aria-hidden="true">·</span>
              <span className="font-mono">{stream.utcOffsetLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-amber-300">
                {formatCountdownTo2027(stream.utcOffsetHours, nowMs)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{stream.channel}</span>
            </div>
            <h2 className="mt-0.5 truncate font-display text-lg font-semibold text-white md:text-xl">
              {stream.city}, {stream.country} — {stream.landmark}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('prev')}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
              title="Previous city"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('next')}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
              title="Next city"
            >
              <ChevronRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => onTogglePin(stream.id)}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                isPinned
                  ? 'border-amber-400/50 bg-amber-400/15 text-amber-300'
                  : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-600'
              }`}
            >
              {isPinned ? (
                <>
                  <BookmarkCheck className="h-3.5 w-3.5" /> Pinned
                </>
              ) : (
                <>
                  <Bookmark className="h-3.5 w-3.5" /> Pin to Wall
                </>
              )}
            </button>

            {stream.isCustom && onRemoveCustom && (
              <button
                type="button"
                onClick={() => {
                  onRemoveCustom(stream.id);
                  onClose();
                }}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-400 transition-colors hover:bg-rose-500/20"
                title="Remove custom pin"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close theater"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Clean Player Body */}
        <div className="p-4 md:p-5">
          <YouTubeCleanPlayer
            youtubeId={stream.youtubeId}
            title={stream.title}
            isLive={stream.status === 'live'}
            finaleStartSec={stream.finaleStartSec}
            countdownOffsetHours={stream.utcOffsetHours}
            nowMs={nowMs}
          />

          <div className="mt-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <p className="max-w-2xl text-sm leading-relaxed text-slate-300">
              {stream.description}
            </p>
            <div className="flex items-center gap-1.5 font-mono text-xs text-slate-400 shrink-0">
              <MapPin className="h-3.5 w-3.5 text-amber-400" />
              <span>
                {stream.lat.toFixed(4)}°, {stream.lng.toFixed(4)}°
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
