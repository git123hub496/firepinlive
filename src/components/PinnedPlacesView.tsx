import { useMemo, useState } from 'react';
import { Bookmark, BookmarkCheck, Search } from 'lucide-react';
import { FIREWORKS_PLACES } from '../data/fireworksPlaces.ts';

interface Props { pinnedPlaceIds: string[]; onTogglePlace: (id: string) => void; }

export function PinnedPlacesView({ pinnedPlaceIds, onTogglePlace }: Props) {
  const [query, setQuery] = useState('');
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const places = useMemo(() => FIREWORKS_PLACES.filter(([city, country]) => {
    const id = city + '|' + country;
    return (city + ' ' + country).toLowerCase().includes(query.toLowerCase()) &&
      (!pinnedOnly || pinnedPlaceIds.includes(id));
  }), [query, pinnedOnly, pinnedPlaceIds]);

  return <section className="flex h-full min-h-0 flex-col bg-[#07090E]">
    <header className="border-b border-slate-800 px-5 py-5">
      <h1 className="font-display text-xl font-semibold text-white">Worldwide Fireworks Places</h1>
      <p className="mt-1 text-sm text-slate-400">Tap the pin beside a city to add it to your personal pinned list. No map or livestream required.</p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search cities or countries..." className="w-full rounded-lg border border-slate-800 bg-[#0B0F18] py-2 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none" />
        </div>
        <button type="button" onClick={() => setPinnedOnly(false)} className={`rounded-lg px-3 py-2 text-xs font-semibold ${!pinnedOnly ? 'bg-amber-400 text-slate-950' : 'border border-slate-700 text-slate-300'}`}>All places</button>
        <button type="button" onClick={() => setPinnedOnly(true)} className={`rounded-lg px-3 py-2 text-xs font-semibold ${pinnedOnly ? 'bg-amber-400 text-slate-950' : 'border border-slate-700 text-slate-300'}`}>Pinned ({pinnedPlaceIds.length})</button>
      </div>
    </header>
    <div className="min-h-0 flex-1 overflow-y-auto p-4">
      {places.length === 0 ? <div className="py-12 text-center text-sm text-slate-500">No places match your search.</div> :
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {places.map(([city,country]) => {
            const id = city + '|' + country;
            const pinned = pinnedPlaceIds.includes(id);
            return <div key={id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0F1420] px-4 py-3">
              <div className="min-w-0"><div className="truncate text-sm font-semibold text-white">{city}</div><div className="truncate text-xs text-slate-400">{country}</div></div>
              <button type="button" onClick={() => onTogglePlace(id)} aria-label={pinned ? 'Unpin ' + city : 'Pin ' + city} title={pinned ? 'Remove from pinned list' : 'Pin place'} className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors ${pinned ? 'border-amber-400/50 bg-amber-400/15 text-amber-300' : 'border-slate-700 bg-slate-900 text-slate-400 hover:border-amber-400/50 hover:text-amber-300'}`}>
                {pinned ? <BookmarkCheck className="h-4 w-4"/> : <Bookmark className="h-4 w-4"/>}
              </button>
            </div>;
          })}
        </div>}
    </div>
  </section>;
}
