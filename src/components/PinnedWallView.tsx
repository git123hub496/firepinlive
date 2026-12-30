import { useState, useRef, useEffect, useCallback } from 'react';
import {
  BookmarkX,
  Expand,
  Globe2,
  Maximize2,
  Minimize2,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { FireworksStream } from '../types/fireworks.ts';
import { formatCountdownTo2027 } from '../utils/countdown2027.ts';
import { YouTubeCleanPlayer } from './YouTubeCleanPlayer.tsx';

interface PinnedWallViewProps {
  pinnedStreams: FireworksStream[];
  nowMs: number;
  onWatchInTheater: (stream: FireworksStream) => void;
  onUnpin: (id: string) => void;
  onClearAll: () => void;
  onSwitchToMap: () => void;
}

function getGridContainerClasses(count: number): string {
  if (count <= 1) return 'grid-cols-1 md:grid-rows-1';
  if (count === 2) return 'grid-cols-1 md:grid-cols-2 md:grid-rows-1';
  if (count <= 4) return 'grid-cols-1 md:grid-cols-2 md:grid-rows-2';
  if (count === 5) return 'grid-cols-1 md:grid-cols-6 md:grid-rows-2';
  if (count === 6) return 'grid-cols-1 md:grid-cols-3 md:grid-rows-2';
  if (count === 7) return 'grid-cols-1 md:grid-cols-12 md:grid-rows-2';
  if (count === 8) return 'grid-cols-1 md:grid-cols-4 md:grid-rows-2';
  if (count === 9) return 'grid-cols-1 md:grid-cols-3 md:grid-rows-3';
  return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 auto-rows-fr';
}

function getCellSpanClasses(index: number, count: number): string {
  if (count === 3 && index === 0) return 'md:row-span-2';
  if (count === 5) return index < 2 ? 'md:col-span-3' : 'md:col-span-2';
  if (count === 7) return index < 3 ? 'md:col-span-4' : 'md:col-span-3';
  return '';
}

export function PinnedWallView({
  pinnedStreams,
  nowMs,
  onWatchInTheater,
  onUnpin,
  onClearAll,
  onSwitchToMap,
}: PinnedWallViewProps) {
  const wallRef = useRef<HTMLDivElement | null>(null);
  const [isGridFullscreen, setIsGridFullscreen] = useState(false);
  const [audioFocusId, setAudioFocusId] = useState<string | null>(
    pinnedStreams[0]?.id ?? null
  );

  useEffect(() => {
    if (pinnedStreams.length > 0 && !pinnedStreams.some((s) => s.id === audioFocusId)) {
      setAudioFocusId(pinnedStreams[0].id);
    }
  }, [pinnedStreams, audioFocusId]);

  useEffect(() => {
    const onFsChange = () => {
      setIsGridFullscreen(document.fullscreenElement === wallRef.current);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleGridFullscreen = useCallback(() => {
    const el = wallRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      el.requestFullscreen().catch(() => {});
    }
  }, []);

  if (pinnedStreams.length === 0) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[#07090E] p-8 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-800 bg-[#0F1420] text-amber-400">
          <Globe2 className="h-7 w-7" />
        </div>
        <h2 className="mt-4 font-display text-xl font-semibold text-white">
          No streams pinned yet
        </h2>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-400">
          Choose which live 2027 fireworks &amp; skyline streams you want to watch. Pin them from the map or add your own YouTube link, and they will scale here into a full-screen grid.
        </p>
        <button
          type="button"
          onClick={onSwitchToMap}
          className="mt-5 rounded-lg bg-amber-400 px-4 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-300"
        >
          Choose Streams on Map
        </button>
      </div>
    );
  }

  const gridClass = getGridContainerClasses(pinnedStreams.length);

  return (
    <div
      ref={wallRef}
      className="flex h-full w-full flex-col overflow-y-auto md:overflow-hidden bg-[#05070B]"
    >
      {/* Full-Bleed Scaling Grid with minimal 4px gaps and zero empty quadrants */}
      <div className={`grid min-h-0 flex-1 gap-1 p-1 ${gridClass}`}>
        {pinnedStreams.map((stream, index) => {
          const isAudioActive = audioFocusId === stream.id;
          const spanClass = getCellSpanClasses(index, pinnedStreams.length);

          return (
            <div
              key={stream.id}
              className={`flex min-h-0 flex-col overflow-hidden rounded-md border border-slate-800/90 bg-[#0B0F18] ${spanClass}`}
            >
              <YouTubeCleanPlayer
                youtubeId={stream.youtubeId}
                title={`${stream.city} — ${stream.landmark}`}
                displayName={`${stream.city} · ${stream.landmark}`}
                isLive={stream.status === 'live'}
                mutedByDefault={!isAudioActive}
                compact
                fillHeight
                extraControls={
                  <>
                    <span className="hidden xl:inline font-mono text-[10px] text-amber-300/90 px-1">
                      {formatCountdownTo2027(stream.utcOffsetHours, nowMs)}
                    </span>

                    <button
                      type="button"
                      onClick={() =>
                        setAudioFocusId(isAudioActive ? null : stream.id)
                      }
                      className={`flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors whitespace-nowrap ${
                        isAudioActive
                          ? 'border-amber-400/50 bg-amber-400/15 text-amber-300'
                          : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                      }`}
                      title={isAudioActive ? 'Mute feed' : 'Solo audio on this feed'}
                    >
                      {isAudioActive ? (
                        <Volume2 className="h-3.5 w-3.5" />
                      ) : (
                        <VolumeX className="h-3.5 w-3.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onWatchInTheater(stream)}
                      aria-label={`Theater view ${stream.city}`}
                      className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-800 bg-slate-900 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
                      title="Focus Theater"
                    >
                      <Expand className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onUnpin(stream.id)}
                      aria-label={`Unpin ${stream.city}`}
                      className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-800 bg-slate-900 text-slate-400 transition-colors hover:border-rose-500/40 hover:text-rose-400"
                      title="Unpin"
                    >
                      <BookmarkX className="h-3.5 w-3.5" />
                    </button>
                  </>
                }
              />
            </div>
          );
        })}
      </div>

      {/* Slim Bottom Bar */}
      <div className="flex h-11 shrink-0 items-center justify-between gap-3 border-t border-slate-800/90 bg-[#0A0D14] px-4">
        <div className="flex items-center gap-3 text-xs">
          <span className="font-display font-semibold text-white">
            Pinned Grid
          </span>
          <span className="font-mono text-slate-400">
            {pinnedStreams.length} {pinnedStreams.length === 1 ? 'stream' : 'streams'}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!isGridFullscreen && (
            <>
              <button
                type="button"
                onClick={onSwitchToMap}
                className="rounded-md border border-slate-800 bg-[#0F1420] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-700 hover:text-white whitespace-nowrap"
              >
                Add More on Map
              </button>
              <button
                type="button"
                onClick={onClearAll}
                className="flex items-center gap-1 rounded-md border border-slate-800 bg-[#0F1420] px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-rose-500/40 hover:text-rose-300 whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear Pins
              </button>
            </>
          )}

          <button
            type="button"
            onClick={toggleGridFullscreen}
            className="flex items-center gap-1.5 rounded-md bg-amber-400 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-300 whitespace-nowrap"
          >
            {isGridFullscreen ? (
              <>
                <Minimize2 className="h-3.5 w-3.5" />
                Exit Full Screen
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5" />
                Full Screen Grid
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
