import { useEffect, useMemo, useRef, useState } from 'react';
import { Bookmark, BookmarkCheck, Maximize2, Minimize2, Search, Radio, Clock3 } from 'lucide-react';
import { FIREWORKS_PLACES } from '../data/fireworksPlaces.ts';
import { formatCountdownToNewYear } from '../utils/countdown2027.ts';

interface Props { pinnedPlaceIds: string[]; onTogglePlace: (id: string) => void; nowMs: number; }
type Place = readonly [string, string];
interface FoundStream { youtubeId: string; title: string; channel: string; status: 'live' | 'replay'; }

const TIMEZONES: Record<string, string> = {
  'Sydney|Australia':'Australia/Sydney','Melbourne|Australia':'Australia/Melbourne','Brisbane|Australia':'Australia/Brisbane','Perth|Australia':'Australia/Perth',
  'Auckland|New Zealand':'Pacific/Auckland','Wellington|New Zealand':'Pacific/Auckland','Tokyo|Japan':'Asia/Tokyo','Osaka|Japan':'Asia/Tokyo',
  'Seoul|South Korea':'Asia/Seoul','Taipei|Taiwan':'Asia/Taipei','Hong Kong|Hong Kong':'Asia/Hong_Kong','Singapore|Singapore':'Asia/Singapore',
  'Bangkok|Thailand':'Asia/Bangkok','Manila|Philippines':'Asia/Manila','Jakarta|Indonesia':'Asia/Jakarta','Kuala Lumpur|Malaysia':'Asia/Kuala_Lumpur',
  'Dubai|United Arab Emirates':'Asia/Dubai','Doha|Qatar':'Asia/Qatar','Riyadh|Saudi Arabia':'Asia/Riyadh','London|United Kingdom':'Europe/London',
  'Edinburgh|United Kingdom':'Europe/London','Paris|France':'Europe/Paris','Berlin|Germany':'Europe/Berlin','Amsterdam|Netherlands':'Europe/Amsterdam',
  'Rome|Italy':'Europe/Rome','Madrid|Spain':'Europe/Madrid','Istanbul|Türkiye':'Europe/Istanbul','Cape Town|South Africa':'Africa/Johannesburg',
  'Johannesburg|South Africa':'Africa/Johannesburg','Nairobi|Kenya':'Africa/Nairobi','New York|United States':'America/New_York','Chicago|United States':'America/Chicago',
  'Las Vegas|United States':'America/Los_Angeles','Los Angeles|United States':'America/Los_Angeles','San Francisco|United States':'America/Los_Angeles',
  'Toronto|Canada':'America/Toronto','Vancouver|Canada':'America/Vancouver','Montreal|Canada':'America/Toronto','Mexico City|Mexico':'America/Mexico_City',
  'Cancun|Mexico':'America/Cancun','Rio de Janeiro|Brazil':'America/Sao_Paulo','Buenos Aires|Argentina':'America/Argentina/Buenos_Aires','Santiago|Chile':'America/Santiago',
};

function partsAt(timeZone: string, nowMs: number) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, year:'numeric', month:'numeric', day:'numeric', hour:'numeric', minute:'numeric', second:'numeric', hourCycle:'h23' }).formatToParts(nowMs);
  return Object.fromEntries(parts.map(p => [p.type, Number(p.value)])) as Record<string, number>;
}
function countdownAt(timeZone: string, nowMs: number) {
  const p = partsAt(timeZone, nowMs);
  const localAsUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  const offsetMs = localAsUtc - Math.floor(nowMs / 1000) * 1000;
  const targetLocalAsUtc = Date.UTC(p.year + 1, 0, 1, 0, 0, 0);
  const remaining = Math.max(0, Math.floor((targetLocalAsUtc - offsetMs - nowMs) / 1000));
  const d = Math.floor(remaining / 86400), h = Math.floor(remaining % 86400 / 3600), m = Math.floor(remaining % 3600 / 60), s = remaining % 60;
  return d ? `T-${d}d ${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}` : `T-${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
}
function getLocalOffset(timeZone: string, nowMs: number) {
  const p = partsAt(timeZone, nowMs);
  return (Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second) - Math.floor(nowMs/1000)*1000) / 3600000;
}
function FireworkOverlay() {
  return <div className="fp-firework-overlay" aria-hidden="true">
    {[0,1,2,3,4].map((burst) => <div className={`fp-burst fp-burst-${burst}`} key={burst}>
      {Array.from({length:32}, (_,i) => <i key={i} style={{'--angle':`${i*11.25}deg`, '--delay':`${(i%8)*0.025}s`} as React.CSSProperties} />)}
    </div>)}
    <div className="fp-midnight-label">HAPPY NEW YEAR!</div>
  </div>;
}

function CityLiveCard({ place, pinned, onToggle, nowMs }: { place: Place; pinned: boolean; onToggle: () => void; nowMs: number }) {
  const [stream, setStream] = useState<FoundStream | null>(null);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [showFireworks, setShowFireworks] = useState(false);
  const [muted, setMuted] = useState(true);
  const city = place[0], country = place[1], id = city + '|' + country;
  const timezone = TIMEZONES[id] || 'UTC';
  const countdown = countdownAt(timezone, nowMs);
  const local = partsAt(timezone, nowMs);
  const isMidnightWindow = local.month === 1 && local.day === 1 && local.hour === 0 && local.minute < 2;

  useEffect(() => {
    let cancelled = false;
    setLoading(true); setSearchError(false); setStream(null);
    fetch('/api/places/discover', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({city,country}) })
      .then(async res => { if (!res.ok) throw new Error('Discovery failed'); return res.json(); })
      .then(data => { if (!cancelled) setStream(data.stream || null); })
      .catch(() => { if (!cancelled) setSearchError(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [city,country,retry]);

  useEffect(() => {
    if (!isMidnightWindow) return;
    setShowFireworks(true);
    const timer = window.setTimeout(() => setShowFireworks(false), 115000);
    return () => window.clearTimeout(timer);
  }, [isMidnightWindow]);

  return <article className="relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-800 bg-[#0d111b]">
    <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-3 py-2.5">
      <div className="min-w-0"><h2 className="truncate text-sm font-bold text-white">{city}</h2><p className="text-[11px] text-slate-400">{country} · {timezone.replaceAll('_',' ')}</p></div>
      <button type="button" onClick={onToggle} aria-label={pinned ? `Unpin ${city}` : `Pin ${city}`} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-700 text-amber-300">{pinned ? <BookmarkCheck size={17}/> : <Bookmark size={17}/>}</button>
    </div>
    <div className="relative aspect-video bg-black">
      {stream ? <iframe className="h-full w-full" src={`https://www.youtube-nocookie.com/embed/${stream.youtubeId}?autoplay=0&mute=${muted ? 1 : 0}&playsinline=1&rel=0`} title={stream.title || `${city} fireworks live`} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen /> :
        <div className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center">
          {loading ? <><span className="h-6 w-6 animate-spin rounded-full border-2 border-slate-700 border-t-amber-400"/><span className="text-xs text-slate-400">Finding a fireworks livestream…</span></> :
          <><Radio className="h-7 w-7 text-slate-500"/><span className="text-xs text-slate-300">{searchError ? 'Could not reach stream discovery.' : 'No verified live stream found yet.'}</span><button type="button" onClick={() => setRetry(v=>v+1)} className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-amber-300">Search again</button><a className="text-[11px] text-slate-500 underline" href={`https://www.youtube.com/results?search_query=${encodeURIComponent(city+' '+country+' New Year fireworks live')}`} target="_blank" rel="noreferrer">Search YouTube</a></>}
        </div>}
      {showFireworks && <FireworkOverlay/>}
    </div>
    <div className="flex items-center justify-between gap-2 border-t border-slate-800 bg-[#090c13] px-3 py-2.5">
      <div className="min-w-0"><div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-500"><Clock3 size={11}/> Local countdown</div><div className="font-mono text-sm font-bold tabular-nums text-amber-300">{countdown}</div></div>
      <div className="text-right"><div className="text-[10px] text-slate-500">{String(local.hour).padStart(2,'0')}:{String(local.minute).padStart(2,'0')}:{String(local.second).padStart(2,'0')} local</div><div className="text-[10px] text-slate-500">{stream ? (stream.status === 'live' ? '● LIVE' : 'Broadcast') : 'Fireworks feed'}</div></div>
    </div>
  </article>;
}

export function PinnedPlacesView({ pinnedPlaceIds, onTogglePlace, nowMs }: Props) {
  const [query, setQuery] = useState('');
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [localCelebration, setLocalCelebration] = useState(false);
  const viewRef = useRef<HTMLElement | null>(null);
  const localTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const offsetHours = getLocalOffset(localTimezone, nowMs);
  const localCountdown = formatCountdownToNewYear(offsetHours, nowMs);
  const localParts = partsAt(localTimezone, nowMs);
  const places = useMemo(() => FIREWORKS_PLACES.filter(([city,country]) => {
    const id = city + '|' + country;
    return (city+' '+country).toLowerCase().includes(query.toLowerCase()) && (!pinnedOnly || pinnedPlaceIds.includes(id));
  }), [query,pinnedOnly,pinnedPlaceIds]);
  const pinnedPlaces = useMemo(() => FIREWORKS_PLACES.filter(([city,country]) => pinnedPlaceIds.includes(city+'|'+country)), [pinnedPlaceIds]);

  useEffect(() => {
    const update = () => setIsFullscreen(document.fullscreenElement === viewRef.current);
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);
  useEffect(() => {
    const active = localParts.month === 1 && localParts.day === 1 && localParts.hour === 0 && localParts.minute < 2;
    if (!active) return;
    setLocalCelebration(true);
    const timer = window.setTimeout(() => setLocalCelebration(false), 115000);
    return () => window.clearTimeout(timer);
  }, [localParts.month,localParts.day,localParts.hour,localParts.minute]);
  const toggleFullscreen = async () => {
    if (!viewRef.current) return;
    try { if (document.fullscreenElement) await document.exitFullscreen(); else await viewRef.current.requestFullscreen(); } catch { /* browser may deny fullscreen */ }
  };

  return <section ref={viewRef} className="relative flex h-full min-h-0 flex-col bg-[#07090E]">
    {localCelebration && <FireworkOverlay/>}
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-4 py-3 sm:px-5">
      <div><h1 className="font-display text-xl font-semibold text-white">Worldwide Fireworks</h1><p className="mt-0.5 text-xs text-slate-400">Pin a city to find its New Year fireworks livestream and countdown.</p></div>
      <button type="button" onClick={toggleFullscreen} className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-amber-300">{isFullscreen ? <Minimize2 size={15}/> : <Maximize2 size={15}/>} {isFullscreen ? 'Exit Full Screen' : 'View Full Screen'}</button>
    </header>
    <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 px-4 py-3 sm:px-5">
      <div className="relative min-w-[190px] flex-1"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search cities or countries…" className="w-full rounded-lg border border-slate-800 bg-[#0B0F18] py-2 pl-9 pr-3 text-sm text-white"/></div>
      <button type="button" onClick={()=>setPinnedOnly(false)} className={`rounded-lg px-3 py-2 text-xs font-semibold ${!pinnedOnly?'bg-amber-400 text-black':'border border-slate-700 text-slate-300'}`}>All places</button>
      <button type="button" onClick={()=>setPinnedOnly(true)} className={`rounded-lg px-3 py-2 text-xs font-semibold ${pinnedOnly?'bg-amber-400 text-black':'border border-slate-700 text-slate-300'}`}>Pinned ({pinnedPlaceIds.length})</button>
    </div>
    <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
      {pinnedPlaces.length > 0 && !query && !pinnedOnly && <><div className="mb-3 text-xs font-semibold uppercase tracking-widest text-amber-300">Your pinned live views</div><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">{pinnedPlaces.map(place=><CityLiveCard key={place[0]+'|'+place[1]} place={place} pinned onToggle={()=>onTogglePlace(place[0]+'|'+place[1])} nowMs={nowMs}/>)}</div><div className="my-5 border-t border-slate-800"/></>}
      <div className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-400">{pinnedOnly ? 'Pinned places' : 'Browse places'}</div>
      {places.length === 0 ? <div className="py-8 text-center text-sm text-slate-500">No places match your search.</div> : <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">{places.map(([city,country])=>{const id=city+'|'+country;const pinned=pinnedPlaceIds.includes(id);return <div key={id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0F1420] px-4 py-3"><div className="min-w-0"><div className="truncate text-sm font-semibold text-white">{city}</div><div className="truncate text-xs text-slate-400">{country}</div></div><button type="button" onClick={()=>onTogglePlace(id)} aria-label={pinned?'Unpin '+city:'Pin '+city} className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${pinned?'border-amber-400/50 bg-amber-400/15 text-amber-300':'border-slate-700 bg-slate-900 text-slate-400'}`}>{pinned?<BookmarkCheck size={16}/>:<Bookmark size={16}/>}</button></div>})}</div>}
    </div>
    <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-amber-400/20 bg-[#0b0d12] px-4 py-3 sm:px-5">
      <div className="min-w-0"><div className="text-[10px] font-semibold uppercase tracking-[.2em] text-slate-500">Your local New Year countdown</div><div className="font-mono text-lg font-bold tabular-nums text-amber-300 sm:text-xl">{localCountdown}</div></div>
      <div className="text-right text-[10px] text-slate-500"><div>{localTimezone.replaceAll('_',' ')}</div><div>{localParts.month}/{localParts.day}/{localParts.year}</div></div>
    </footer>
  </section>;
}
