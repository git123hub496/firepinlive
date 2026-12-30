import { useState } from 'react';
import { Loader2, MapPin, Play, Radio, Search, X } from 'lucide-react';
import type { DiscoveredStreamCandidate, FireworksStream } from '../types/fireworks.ts';

interface AddCustomPinModalProps {
  isOpen: boolean;
  pickedCoords: { lat: number; lng: number } | null;
  onStartMapPick: () => void;
  onClose: () => void;
  onAddStream: (stream: FireworksStream) => void;
}

export function AddCustomPinModal({
  isOpen,
  onClose,
  onAddStream,
}: AddCustomPinModalProps) {
  const [placeName, setPlaceName] = useState('');
  const [mode, setMode] = useState<'live' | 'replay'>('live');
  const [results, setResults] = useState<DiscoveredStreamCandidate[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  if (!isOpen) return null;

  const searchPlace = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = placeName.trim();
    if (!name) {
      setError('Enter a city, landmark, venue, or place name.');
      return;
    }
    setIsSearching(true);
    setError(null);
    setHasSearched(true);
    setResults([]);
    try {
      const res = await fetch('/api/streams/discover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: name, mode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not find streams for that place.');
        return;
      }
      setResults(Array.isArray(data.results) ? data.results : []);
    } catch {
      setError('Network error while searching for that place. Please try again.');
    } finally {
      setIsSearching(false);
    }
  };

  const addResult = (item: DiscoveredStreamCandidate) => {
    const stream: FireworksStream = {
      id: `place-${item.youtubeId}`,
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
      year: new Date().getFullYear(),
      description: `YouTube broadcast found for ${placeName.trim()}.`,
      isCustom: true,
    };
    onAddStream(stream);
    setPlaceName('');
    setResults([]);
    setHasSearched(false);
    setError(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Add a place to FirePinLive">
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-800 bg-[#0B0F18] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">Add a Place</h2>
            <p className="text-xs text-slate-400">Enter a place name. FirePinLive will find matching YouTube broadcasts and locate them automatically.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close modal" className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-slate-400 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-slate-800 p-5">
          <form onSubmit={searchPlace} className="space-y-3">
            <label className="block text-xs font-medium text-slate-300" htmlFor="firepin-place-name">Place name</label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative min-w-0 flex-1">
                <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input id="firepin-place-name" value={placeName} onChange={(e) => setPlaceName(e.target.value)} placeholder="e.g. Tokyo, Times Square, Sydney Harbour" className="w-full rounded-lg border border-slate-800 bg-[#07090E] py-2.5 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none" />
              </div>
              <button type="submit" disabled={isSearching} className="flex items-center justify-center gap-2 rounded-lg bg-amber-400 px-4 py-2.5 text-xs font-semibold text-slate-950 hover:bg-amber-300 disabled:opacity-50">
                {isSearching ? <><Loader2 className="h-4 w-4 animate-spin" /> Searching</> : <><Search className="h-4 w-4" /> Find this place</>}
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setMode('live')} className={`rounded-md px-3 py-1.5 text-xs font-medium ${mode === 'live' ? 'bg-rose-500/20 text-rose-300' : 'bg-slate-900 text-slate-400'}`}>Live streams</button>
              <button type="button" onClick={() => setMode('replay')} className={`rounded-md px-3 py-1.5 text-xs font-medium ${mode === 'replay' ? 'bg-amber-400/20 text-amber-300' : 'bg-slate-900 text-slate-400'}`}>Recorded feeds</button>
            </div>
          </form>
          {error && <p className="mt-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">{error}</p>}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          {isSearching && <div className="flex flex-col items-center py-10 text-slate-400"><Loader2 className="h-7 w-7 animate-spin text-amber-400" /><p className="mt-3 text-xs">Finding broadcasts and identifying the place…</p></div>}
          {!isSearching && !hasSearched && <p className="py-10 text-center text-sm text-slate-400">Try a city, landmark, stadium, bridge, or other well-known place.</p>}
          {!isSearching && hasSearched && results.length === 0 && !error && <p className="py-10 text-center text-sm text-slate-400">No matching embeddable YouTube streams found. Try a more specific or broader place name.</p>}
          {!isSearching && results.length > 0 && <div className="space-y-3">
            <p className="text-xs text-slate-400">Choose a broadcast to add it to your four-panel grid.</p>
            {results.map((item) => <div key={item.youtubeId} className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-[#0F1420] p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[11px] text-slate-400">
                  {item.status === 'live' ? <span className="inline-flex items-center gap-1 font-semibold text-rose-400"><Radio className="h-3 w-3" /> Live</span> : <span className="text-amber-300">Recorded feed</span>}
                  <span>·</span><span>{item.utcOffsetLabel}</span>
                </div>
                <p className="mt-1 truncate text-sm font-semibold text-white">{item.title}</p>
                <p className="mt-1 text-xs text-slate-400">{item.city}, {item.country} · {item.landmark}</p>
                <p className="text-xs text-slate-500">Channel: {item.channel}</p>
              </div>
              <button type="button" onClick={() => addResult(item)} className="flex shrink-0 items-center justify-center gap-2 rounded-lg bg-amber-400 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-300"><Play className="h-3.5 w-3.5 fill-current" /> Add to grid</button>
            </div>)}
          </div>}
        </div>
      </div>
    </div>
  );
}
