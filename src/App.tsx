import { useState, useEffect, useMemo, useCallback } from 'react';
import type { CSSProperties } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import {
  Bookmark,
  BookmarkCheck,
  Clock,
  MapPin,
  Play,
  Plus,
  Radio,
  Search,
  Sparkles,
  LocateFixed,
} from 'lucide-react';
import { FIREWORKS_2027_CATALOG } from './data/fireworksCatalog.ts';
import type {
  DiscoveredStreamCandidate,
  FireworksStream,
  RegionGroup,
} from './types/fireworks.ts';
import { formatCountdownTo2027 } from './utils/countdown2027.ts';
import { FireworksMap } from './components/FireworksMap.tsx';
import { StreamTheaterModal } from './components/StreamTheaterModal.tsx';
import { PinnedWallView } from './components/PinnedWallView.tsx';
import { AddCustomPinModal } from './components/AddCustomPinModal.tsx';
import {
  DiscoverStreamsModal,
  candidateToStream,
} from './components/DiscoverStreamsModal.tsx';

type ActiveView = 'map' | 'sweep' | 'wall';
type FilterMode = 'All' | 'Pinned' | 'Live' | RegionGroup;

const PINNED_STORAGE_KEY = 'firepinlive_pinned_ids_v2';
const CUSTOM_STORAGE_KEY = 'firepinlive_custom_streams_v2';
const DEFAULT_PINNED_IDS: string[] = [];

export default function App() {
  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [deviceLocation, setDeviceLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locationStatus, setLocationStatus] = useState('Finding your local timezone…');
  const localTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local time';
  const localCountdown = formatCountdownTo2027(-new Date(nowMs).getTimezoneOffset() / 60, nowMs);
  const localClock = new Intl.DateTimeFormat(undefined, { timeZone: localTimezone, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true }).format(nowMs);
  const localDate = new Date(nowMs);
  const isNewYearCelebration = localDate.getFullYear() === 2027 && localDate.getMonth() === 0 && localDate.getDate() === 1;

  useEffect(() => {
    if (!navigator.geolocation) {
      setLocationStatus('Using device timezone');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setDeviceLocation({ lat: coords.latitude, lng: coords.longitude });
        setLocationStatus('Location enabled');
      },
      () => setLocationStatus('Location permission unavailable · using device timezone'),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    );
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const [customStreams, setCustomStreams] = useState<FireworksStream[]>(() => {
    try {
      const saved = localStorage.getItem(CUSTOM_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as FireworksStream[]) : [];
    } catch {
      return [];
    }
  });

  const [pinnedIds, setPinnedIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(PINNED_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as string[]) : DEFAULT_PINNED_IDS;
    } catch {
      return DEFAULT_PINNED_IDS;
    }
  });

  const [activeView, setActiveView] = useState<ActiveView>('map');
  const [filterMode, setFilterMode] = useState<FilterMode>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const allStreams = useMemo(() => {
    return [...customStreams, ...FIREWORKS_2027_CATALOG].sort(
      (a, b) => b.utcOffsetHours - a.utcOffsetHours
    );
  }, [customStreams]);

  const [selectedStream, setSelectedStream] = useState<FireworksStream | null>(
    FIREWORKS_2027_CATALOG[1] // Sydney default focus
  );
  const [theaterStream, setTheaterStream] = useState<FireworksStream | null>(null);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isDiscoverModalOpen, setIsDiscoverModalOpen] = useState(false);
  const [isPickingLocation, setIsPickingLocation] = useState(false);
  const [pickedCoords, setPickedCoords] = useState<{ lat: number; lng: number } | null>(null);

  // Listen for Google Maps Demo Key quota events (Tier 1/2 defense)
  useEffect(() => {
    const onQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(PINNED_STORAGE_KEY, JSON.stringify(pinnedIds));
    } catch {
      // Ignore storage quota errors
    }
  }, [pinnedIds]);

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_STORAGE_KEY, JSON.stringify(customStreams));
    } catch {
      // Ignore storage quota errors
    }
  }, [customStreams]);

  const filteredStreams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allStreams.filter((s) => {
      if (filterMode === 'Pinned' && !pinnedIds.includes(s.id)) return false;
      if (filterMode === 'Live' && s.status !== 'live') return false;
      if (
        (filterMode === 'Asia-Pacific' ||
          filterMode === 'Middle East & Europe' ||
          filterMode === 'Americas') &&
        s.region !== filterMode
      ) {
        return false;
      }
      if (!q) return true;
      return (
        s.city.toLowerCase().includes(q) ||
        s.country.toLowerCase().includes(q) ||
        s.landmark.toLowerCase().includes(q) ||
        s.channel.toLowerCase().includes(q) ||
        s.title.toLowerCase().includes(q)
      );
    });
  }, [allStreams, filterMode, pinnedIds, searchQuery]);

  const pinnedStreams = useMemo(
    () => allStreams.filter((s) => pinnedIds.includes(s.id)),
    [allStreams, pinnedIds]
  );

  const togglePin = useCallback((id: string) => {
    setPinnedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }, []);

  const handleClearAllPins = useCallback(() => {
    setPinnedIds([]);
  }, []);

  const handleAddCustomStream = useCallback((stream: FireworksStream) => {
    setCustomStreams((prev) => [stream, ...prev]);
    setPinnedIds((prev) => (prev.includes(stream.id) ? prev : [stream.id, ...prev]));
    setSelectedStream(stream);
    setActiveView('map');
    setPickedCoords(null);
  }, []);

  const handleRemoveCustom = useCallback((id: string) => {
    setCustomStreams((prev) => prev.filter((s) => s.id !== id));
    setPinnedIds((prev) => prev.filter((pid) => pid !== id));
  }, []);

  const handlePinCandidate = useCallback(
    (candidate: DiscoveredStreamCandidate, autoWatch: boolean) => {
      const existing = allStreams.find((s) => s.youtubeId === candidate.youtubeId);
      const target = existing || candidateToStream(candidate);
      if (!existing) {
        setCustomStreams((prev) => [target, ...prev]);
      }
      setPinnedIds((prev) => (prev.includes(target.id) ? prev : [target.id, ...prev]));
      setSelectedStream(target);
      if (autoWatch) {
        setIsDiscoverModalOpen(false);
        setTheaterStream(target);
      }
    },
    [allStreams]
  );

  const handleStepSweep = useCallback(
    (direction: 'prev' | 'next') => {
      if (allStreams.length === 0) return;
      const idx = selectedStream
        ? allStreams.findIndex((s) => s.id === selectedStream.id)
        : 0;
      const safeIdx = idx === -1 ? 0 : idx;
      const nextIdx =
        direction === 'next'
          ? (safeIdx + 1) % allStreams.length
          : (safeIdx - 1 + allStreams.length) % allStreams.length;
      const nextStream = allStreams[nextIdx];
      setSelectedStream(nextStream);
      if (theaterStream) {
        setTheaterStream(nextStream);
      }
    },
    [allStreams, selectedStream, theaterStream]
  );

  const handleStartMapPick = useCallback(() => {
    setIsAddModalOpen(false);
    setActiveView('map');
    setIsPickingLocation(true);
  }, []);

  const handlePickCoords = useCallback((coords: { lat: number; lng: number }) => {
    setPickedCoords(coords);
    setIsPickingLocation(false);
    setIsAddModalOpen(true);
  }, []);

  return (
    <div className="firepin-theme relative flex h-screen w-screen flex-col overflow-hidden bg-black text-slate-100">
      {isNewYearCelebration && (
        <div className="new-year-celebration" role="status" aria-live="polite">
          <div className="celebration-vignette" />
          <div className="firework-burst burst-one">{Array.from({ length: 18 }, (_, i) => <i key={i} style={{ '--particle': i } as CSSProperties} />)}</div>
          <div className="firework-burst burst-two">{Array.from({ length: 18 }, (_, i) => <i key={i} style={{ '--particle': i } as React.CSSProperties} />)}</div>
          <div className="firework-burst burst-three">{Array.from({ length: 18 }, (_, i) => <i key={i} style={{ '--particle': i } as React.CSSProperties} />)}</div>
          <div className="celebration-copy">
            <div className="celebration-kicker">A brand new year begins</div>
            <h1>Happy New Year!!!</h1>
            <p>Here’s to a brilliant 2027</p>
          </div>
        </div>
      )}

      {/* Required Google Maps Demo Key Quota Banner */}
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Top Bar Contract: Zone 1 Brand — Zone 2 4 Nav Links — Zone 3 1 Primary CTA */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-8 border-b border-orange-950/80 bg-[#1d0b07] px-5">
        <a
          href="#atlas"
          onClick={(e) => {
            e.preventDefault();
            setActiveView('map');
          }}
          className="font-display text-lg font-semibold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          FirePinLive
        </a>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
          <button
            type="button"
            onClick={() => setActiveView('map')}
            className={`border-b-2 py-4 transition-colors whitespace-nowrap shrink-0 ${
              activeView === 'map'
                ? 'border-yellow-400 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-100'
            }`}
          >
            Atlas Map
          </button>
          <button
            type="button"
            onClick={() => setActiveView('sweep')}
            className={`border-b-2 py-4 transition-colors whitespace-nowrap shrink-0 ${
              activeView === 'sweep'
                ? 'border-amber-400 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-100'
            }`}
          >
            2027 Sweep
          </button>
          <button
            type="button"
            onClick={() => setActiveView('wall')}
            className={`border-b-2 py-4 transition-colors whitespace-nowrap shrink-0 ${
              activeView === 'wall'
                ? 'border-amber-400 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-100'
            }`}
          >
            Pinned Grid ({pinnedIds.length})
          </button>
          <button
            type="button"
            onClick={() => setIsDiscoverModalOpen(true)}
            className="border-b-2 border-transparent py-4 text-slate-400 transition-colors hover:text-slate-100 whitespace-nowrap shrink-0"
          >
            Discover Live
          </button>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center gap-1.5 rounded-lg bg-orange-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-yellow-300 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Pin Stream
          </button>
        </div>
      </header>

      {/* Mobile Navigation Strip */}
      <div className="flex items-center gap-2 overflow-x-auto border-b border-orange-950/80 bg-[#1d0b07] px-4 py-2 md:hidden">
        <button
          type="button"
          onClick={() => setActiveView('map')}
          className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
            activeView === 'map' ? 'bg-slate-800 text-white' : 'text-slate-400'
          }`}
        >
          Atlas Map
        </button>
        <button
          type="button"
          onClick={() => setActiveView('sweep')}
          className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
            activeView === 'sweep' ? 'bg-slate-800 text-white' : 'text-slate-400'
          }`}
        >
          2027 Sweep
        </button>
        <button
          type="button"
          onClick={() => setActiveView('wall')}
          className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
            activeView === 'wall' ? 'bg-slate-800 text-white' : 'text-slate-400'
          }`}
        >
          Pinned ({pinnedIds.length})
        </button>
        <button
          type="button"
          onClick={() => setIsDiscoverModalOpen(true)}
          className="rounded-md px-3 py-1.5 text-xs font-medium text-slate-400 whitespace-nowrap shrink-0"
        >
          Discover Live
        </button>
      </div>

      {/* Main Split Workspace — hides left sidebar when viewing Pinned Grid */}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Left Directory Rail (hidden in Pinned Grid view) */}
        {activeView !== 'wall' && (
          <aside className="flex h-[340px] w-full shrink-0 flex-col border-b border-slate-800/90 bg-[#1b0c08] lg:h-full lg:w-[380px] lg:border-r lg:border-b-0">
          <div className="border-b border-slate-800/80 p-4">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter city, landmark, or broadcaster..."
                className="w-full rounded-lg border border-slate-800 bg-[#160806] py-2 pr-3 pl-9 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div className="mt-3 flex items-center gap-1 overflow-x-auto pb-1">
              {(
                ['All', 'Pinned', 'Live', 'Asia-Pacific', 'Middle East & Europe', 'Americas'] as FilterMode[]
              ).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilterMode(tab)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    filterMode === tab
                      ? 'bg-slate-800 text-amber-300'
                      : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                  }`}
                >
                  {tab === 'Middle East & Europe' ? 'EMEA' : tab}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 divide-y divide-slate-800/70 overflow-y-auto">
            {filteredStreams.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-8 text-center">
                <Sparkles className="h-6 w-6 text-slate-500" />
                <p className="mt-2 text-xs text-slate-400">
                  No matching 2027 streams in this filter.
                </p>
                <button
                  type="button"
                  onClick={() => setIsDiscoverModalOpen(true)}
                  className="mt-3 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-amber-300 hover:border-slate-600"
                >
                  Search YouTube for More
                </button>
              </div>
            ) : (
              filteredStreams.map((stream) => {
                const isSelected = selectedStream?.id === stream.id;
                const isPinned = pinnedIds.includes(stream.id);
                return (
                  <div
                    key={stream.id}
                    className={`group flex items-start justify-between gap-3 px-4 py-3.5 transition-colors ${
                      isSelected ? 'bg-slate-800/55' : 'hover:bg-slate-900/60'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedStream(stream)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-400">
                        {stream.status === 'live' ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-rose-400">
                            <Radio className="h-3 w-3" /> Live
                          </span>
                        ) : (
                          <span className="text-amber-400">2027 Broadcast</span>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>{stream.utcOffsetLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-amber-300">
                          {formatCountdownTo2027(stream.utcOffsetHours, nowMs)}
                        </span>
                      </div>

                      <div className="mt-1 flex items-center gap-1.5">
                        <span className="font-display text-sm font-semibold text-white truncate">
                          {stream.city}
                        </span>
                        <span className="text-xs text-slate-400 truncate">
                          {stream.country}
                        </span>
                      </div>

                      <p className="mt-0.5 truncate text-xs text-slate-400">
                        {stream.landmark} · {stream.channel}
                      </p>
                    </button>

                    <div className="flex items-center gap-1.5 pt-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setTheaterStream(stream)}
                        aria-label={`Watch ${stream.city} stream`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-amber-300 transition-colors hover:border-amber-400/50 hover:bg-amber-400 hover:text-slate-950"
                        title="Watch Clean Stream"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                      </button>

                      <button
                        type="button"
                        onClick={() => togglePin(stream.id)}
                        aria-label={isPinned ? `Unpin ${stream.city}` : `Pin ${stream.city}`}
                        className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                          isPinned
                            ? 'border-amber-400/50 bg-amber-400/15 text-amber-300'
                            : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-700 hover:text-white'
                        }`}
                        title={isPinned ? 'Unpin' : 'Pin to wall'}
                      >
                        {isPinned ? (
                          <BookmarkCheck className="h-3.5 w-3.5" />
                        ) : (
                          <Bookmark className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-slate-800/90 bg-[#0A0D14] px-4 py-3">
            <span className="text-xs text-slate-400">
              <strong className="font-mono text-amber-300">{pinnedIds.length}</strong> pinned streams
            </span>
            <button
              type="button"
              onClick={() => setActiveView('wall')}
              className="flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-300 whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              Open Pinned Grid
            </button>
          </div>
        </aside>
        )}

        {/* Primary Stage Viewport */}
        <main className="relative flex min-h-0 flex-1 flex-col bg-[#07090E]">
          {activeView === 'sweep' && (
            <div className="flex items-center gap-2 overflow-x-auto border-b border-slate-800 bg-[#0B0F18] px-4 py-2.5">
              <div className="flex items-center gap-1.5 pr-2 font-mono text-[11px] text-amber-400 whitespace-nowrap shrink-0">
                <Clock className="h-3.5 w-3.5" />
                <span>2027 Midnight Progression</span>
              </div>
              {allStreams.map((s) => {
                const active = selectedStream?.id === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedStream(s)}
                    className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'border-amber-400 bg-amber-400 text-slate-950 font-semibold'
                        : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700 hover:text-white'
                    }`}
                  >
                    <span className="font-mono text-[10px] opacity-80">
                      {s.utcOffsetLabel.replace('UTC', '')}
                    </span>
                    <span>{s.city}</span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="relative min-h-0 flex-1">
            {activeView === 'wall' ? (
              <PinnedWallView
                pinnedStreams={pinnedStreams}
                nowMs={nowMs}
                onWatchInTheater={(s) => setTheaterStream(s)}
                onUnpin={togglePin}
                onClearAll={handleClearAllPins}
                onSwitchToMap={() => setActiveView('map')}
              />
            ) : mapsApiKey ? (
              <APIProvider
                apiKey={mapsApiKey}
                libraries={['marker', 'places']}
                language="en"
                region="US"
              >
                <FireworksMap
                  streams={filteredStreams}
                  selectedStream={selectedStream}
                  pinnedIds={pinnedIds}
                  isPickingLocation={isPickingLocation}
                  pickedCoords={pickedCoords}
                  nowMs={nowMs}
                  deviceLocation={deviceLocation}
                  onSelectStream={setSelectedStream}
                  onWatchStream={setTheaterStream}
                  onTogglePin={togglePin}
                  onPickCoords={handlePickCoords}
                  onStepSweep={handleStepSweep}
                />
              </APIProvider>
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center p-8 text-center">
                <MapPin className="h-9 w-9 text-amber-400" />
                <h3 className="mt-3 font-display text-lg font-semibold text-white">
                  Google Maps key is not configured
                </h3>
                <p className="mt-1 max-w-md text-xs text-slate-400">
                  Select a location from the left directory or open the Pinned Wall to watch streams cleanly.
                </p>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Focused Ad-Free Theater Modal */}
      <StreamTheaterModal
        stream={theaterStream}
        isPinned={theaterStream ? pinnedIds.includes(theaterStream.id) : false}
        nowMs={nowMs}
        onClose={() => setTheaterStream(null)}
        onTogglePin={togglePin}
        onRemoveCustom={handleRemoveCustom}
        onNavigate={handleStepSweep}
      />

      {/* Pin Custom Stream Modal */}
      <AddCustomPinModal
        isOpen={isAddModalOpen}
        pickedCoords={pickedCoords}
        onStartMapPick={handleStartMapPick}
        onClose={() => {
          setIsAddModalOpen(false);
          setIsPickingLocation(false);
        }}
        onAddStream={handleAddCustomStream}
      />

      {/* Live & 2027 YouTube Discovery Modal */}
      <DiscoverStreamsModal
        isOpen={isDiscoverModalOpen}
        existingYoutubeIds={allStreams.map((s) => s.youtubeId)}
        onClose={() => setIsDiscoverModalOpen(false)}
        onPinCandidate={handlePinCandidate}
      />
    </div>
  );
}
