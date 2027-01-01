import { useState } from 'react';
import { Loader2, MapPin, Play, Plus, Radio, Search, X } from 'lucide-react';
import type { DiscoveredStreamCandidate, FireworksStream } from '../types/fireworks.ts';

interface DiscoverStreamsModalProps {
  isOpen: boolean;
  existingYoutubeIds: string[];
  onClose: () => void;
  onPinCandidate: (candidate: DiscoveredStreamCandidate, autoWatch: boolean) => void;
}

const PRESET_SEARCHES = [
  // Worldwide fireworks events. Users choose which discovered shows to pin.
  { label: 'Sydney', query: 'Sydney New Years Eve fireworks live stream', mode: 'live' as const },
  { label: 'Melbourne', query: 'Melbourne fireworks live stream', mode: 'live' as const },
  { label: 'Brisbane', query: 'Brisbane fireworks live stream', mode: 'live' as const },
  { label: 'Perth', query: 'Perth fireworks live stream', mode: 'live' as const },
  { label: 'Auckland', query: 'Auckland New Year fireworks live stream', mode: 'live' as const },
  { label: 'Wellington', query: 'Wellington fireworks live stream', mode: 'live' as const },
  { label: 'Tokyo', query: 'Tokyo fireworks festival live stream', mode: 'live' as const },
  { label: 'Osaka', query: 'Osaka fireworks live stream', mode: 'live' as const },
  { label: 'Seoul', query: 'Seoul fireworks festival live stream', mode: 'live' as const },
  { label: 'Taipei', query: 'Taipei 101 fireworks live stream', mode: 'live' as const },
  { label: 'Hong Kong', query: 'Hong Kong New Year fireworks live stream', mode: 'live' as const },
  { label: 'Singapore', query: 'Singapore Marina Bay fireworks live stream', mode: 'live' as const },
  { label: 'Bangkok', query: 'Bangkok fireworks live stream', mode: 'live' as const },
  { label: 'Manila', query: 'Manila fireworks live stream', mode: 'live' as const },
  { label: 'Jakarta', query: 'Jakarta fireworks live stream', mode: 'live' as const },
  { label: 'Kuala Lumpur', query: 'Kuala Lumpur fireworks live stream', mode: 'live' as const },
  { label: 'Dubai', query: 'Dubai Burj Khalifa fireworks live stream', mode: 'live' as const },
  { label: 'Doha', query: 'Doha Qatar fireworks live stream', mode: 'live' as const },
  { label: 'Riyadh', query: 'Riyadh fireworks live stream', mode: 'live' as const },
  { label: 'London', query: 'London New Year fireworks live stream', mode: 'live' as const },
  { label: 'Edinburgh', query: 'Edinburgh Hogmanay fireworks live stream', mode: 'live' as const },
  { label: 'Paris', query: 'Paris Eiffel Tower fireworks live stream', mode: 'live' as const },
  { label: 'Berlin', query: 'Berlin fireworks live stream', mode: 'live' as const },
  { label: 'Amsterdam', query: 'Amsterdam fireworks live stream', mode: 'live' as const },
  { label: 'Rome', query: 'Rome fireworks live stream', mode: 'live' as const },
  { label: 'Madrid', query: 'Madrid fireworks live stream', mode: 'live' as const },
  { label: 'Istanbul', query: 'Istanbul fireworks live stream', mode: 'live' as const },
  { label: 'Cape Town', query: 'Cape Town fireworks live stream', mode: 'live' as const },
  { label: 'Johannesburg', query: 'Johannesburg fireworks live stream', mode: 'live' as const },
  { label: 'Nairobi', query: 'Nairobi fireworks live stream', mode: 'live' as const },
  { label: 'New York', query: 'New York fireworks live stream', mode: 'live' as const },
  { label: 'Chicago', query: 'Chicago fireworks live stream', mode: 'live' as const },
  { label: 'Las Vegas', query: 'Las Vegas fireworks live stream', mode: 'live' as const },
  { label: 'Los Angeles', query: 'Los Angeles fireworks live stream', mode: 'live' as const },
  { label: 'San Francisco', query: 'San Francisco fireworks live stream', mode: 'live' as const },
  { label: 'Toronto', query: 'Toronto fireworks live stream', mode: 'live' as const },
  { label: 'Vancouver', query: 'Vancouver fireworks live stream', mode: 'live' as const },
  { label: 'Montreal', query: 'Montreal fireworks live stream', mode: 'live' as const },
  { label: 'Mexico City', query: 'Mexico City fireworks live stream', mode: 'live' as const },
  { label: 'Cancun', query: 'Cancun fireworks live stream', mode: 'live' as const },
  { label: 'Rio de Janeiro', query: 'Rio Copacabana fireworks live stream', mode: 'live' as const },
  { label: 'Buenos Aires', query: 'Buenos Aires fireworks live stream', mode: 'live' as const },
  { label: 'Santiago', query: 'Santiago Chile fireworks live stream', mode: 'live' as const },
];

export function DiscoverStreamsModal({
  isOpen,
  existingYoutubeIds,
  onClose,
  onPinCandidate,
}: DiscoverStreamsModalProps) {
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<'live' | 'replay'>('live');
  const [results, setResults] = useState<DiscoveredStreamCandidate[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const runSearch = async (searchText: string, searchMode: 'live' | 'replay') => {
    setIsLoading(true);
    setError(null);
    setHasSearched(true);
    try {
      const res = await fetch('/api/streams/discover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: searchText, mode: searchMode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Discovery search failed.');
        setResults([]);
        return;
      }
      setResults(data.results || []);
    } catch {
      setError('Network error while searching YouTube broadcasts.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runSearch(query, mode);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Discover live or past fireworks streams"
    >
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-800 bg-[#0B0F18] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              Discover Live &amp; 2027 Fireworks Broadcasts
            </h2>
            <p className="text-xs text-slate-400">
              Discover live fireworks broadcasts from cities around the world. Choose the shows you want and pin them to your map.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close discover modal"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-slate-800 p-5">
          <form onSubmit={handleSubmit} className="flex flex-wrap gap-2">
            <div className="flex rounded-lg border border-slate-800 bg-[#07090E] p-1">
              <button
                type="button"
                onClick={() => setMode('live')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  mode === 'live'
                    ? 'bg-rose-500/20 text-rose-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Live Fireworks
              </button>
              <button
                type="button"
                onClick={() => setMode('replay')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  mode === 'replay'
                    ? 'bg-amber-400/20 text-amber-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Fireworks Replays
              </button>
            </div>

            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="City or fireworks event (e.g. Sydney, London, Dubai)..."
                className="w-full rounded-lg border border-slate-800 bg-[#07090E] py-2 pr-3 pl-9 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="flex items-center gap-1.5 rounded-lg bg-amber-400 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-300 disabled:opacity-50 whitespace-nowrap"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Searching
                </>
              ) : (
                'Search YouTube'
              )}
            </button>
          </form>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-slate-500">Quick picks:</span>
            {PRESET_SEARCHES.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setQuery(p.query);
                  setMode(p.mode);
                  runSearch(p.query, p.mode);
                }}
                className="rounded-md border border-slate-800 bg-slate-900/90 px-2.5 py-1 text-[11px] text-slate-300 transition-colors hover:border-slate-700 hover:text-white"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {error && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
              {error}
            </div>
          )}

          {isLoading && (
            <div className="flex flex-col items-center justify-center py-14 text-slate-400">
              <Loader2 className="h-7 w-7 animate-spin text-amber-400" />
              <p className="mt-3 text-xs">
                Finding fireworks broadcasts and locating each show...
              </p>
            </div>
          )}

          {!isLoading && !hasSearched && (
            <div className="py-12 text-center text-sm text-slate-400">
              Choose a worldwide fireworks preset or search for a city, event, or landmark. Pin only the fireworks streams you want on your map.
            </div>
          )}

          {!isLoading && hasSearched && results.length === 0 && !error && (
            <div className="py-12 text-center text-sm text-slate-400">
              No matching fireworks streams were found. Try another city or a broader fireworks search.
            </div>
          )}

          {!isLoading && results.length > 0 && (
            <div className="space-y-3">
              {results.map((item) => {
                const alreadyAdded = existingYoutubeIds.includes(item.youtubeId);
                return (
                  <div
                    key={item.youtubeId}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-slate-800 bg-[#0F1420] p-4 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400">
                        {item.status === 'live' ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-rose-400">
                            <Radio className="h-3 w-3" /> Live
                          </span>
                        ) : (
                          <span className="text-amber-400">2027 Broadcast</span>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>{item.utcOffsetLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{item.channel}</span>
                      </div>

                      <h3 className="mt-1 truncate font-display text-sm font-semibold text-white">
                        {item.title}
                      </h3>

                      <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-400">
                        <MapPin className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                        <span className="truncate">
                          {item.city}, {item.country} — {item.landmark}
                        </span>
                        <span className="font-mono text-[11px] text-slate-500">
                          ({item.lat.toFixed(2)}, {item.lng.toFixed(2)})
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onPinCandidate(item, false)}
                        disabled={alreadyAdded}
                        className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-600 hover:text-white disabled:opacity-45 whitespace-nowrap"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        {alreadyAdded ? 'On Map' : 'Pin to Map'}
                      </button>

                      <button
                        type="button"
                        onClick={() => onPinCandidate(item, true)}
                        className="flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-300 whitespace-nowrap"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        Watch Now
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function candidateToStream(item: DiscoveredStreamCandidate): FireworksStream {
  return {
    id: `discovered-${item.youtubeId}`,
    city: item.city,
    country: item.country,
    landmark: item.landmark,
    region: item.region,
    lat: item.lat,
    lng: item.lng,
    utcOffsetLabel: item.utcOffsetLabel,
    utcOffsetHours: item.utcOffsetHours,
    youtubeId: item.youtubeId,
    title: item.title,
    channel: item.channel,
    status: item.status,
    year: 2027,
    description: `Discovered ${item.status === 'live' ? 'live 2027 YouTube feed' : '2027 broadcast'} from ${item.channel} in ${item.city}.`,
    isCustom: true,
  };
}
