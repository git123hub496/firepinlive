import { useState, useEffect } from 'react';
import { CheckCircle2, Crosshair, Loader2, MapPin, X } from 'lucide-react';
import type { FireworksStream, RegionGroup, StreamStatus } from '../types/fireworks.ts';

interface AddCustomPinModalProps {
  isOpen: boolean;
  pickedCoords: { lat: number; lng: number } | null;
  onStartMapPick: () => void;
  onClose: () => void;
  onAddStream: (stream: FireworksStream) => void;
}

export function AddCustomPinModal({
  isOpen,
  pickedCoords,
  onStartMapPick,
  onClose,
  onAddStream,
}: AddCustomPinModalProps) {
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [locationQuery, setLocationQuery] = useState('');
  const [status, setStatus] = useState<StreamStatus>('live');
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('');
  const [landmark, setLandmark] = useState('');
  const [region, setRegion] = useState<Exclude<RegionGroup, 'All'>>('Americas');
  const [lat, setLat] = useState('40.7580');
  const [lng, setLng] = useState('-73.9855');
  const [utcOffsetLabel, setUtcOffsetLabel] = useState('UTC-05:00');
  const [utcOffsetHours, setUtcOffsetHours] = useState(-5);

  const [resolvedVideo, setResolvedVideo] = useState<{
    videoId: string;
    title: string;
    channel: string;
  } | null>(null);
  const [isResolving, setIsResolving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (pickedCoords) {
      setLat(String(pickedCoords.lat));
      setLng(String(pickedCoords.lng));
    }
  }, [pickedCoords]);

  if (!isOpen) return null;

  const handleVerify = async () => {
    if (!youtubeUrl.trim()) {
      setError('Paste a YouTube stream URL or 11-character video ID first.');
      return;
    }
    setIsResolving(true);
    setError(null);
    try {
      const res = await fetch('/api/streams/resolve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ youtubeUrl, locationQuery }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not verify YouTube stream.');
        setResolvedVideo(null);
        return;
      }
      setResolvedVideo({
        videoId: data.videoId,
        title: data.title,
        channel: data.channel,
      });
      if (data.geo) {
        setCity(data.geo.city);
        setCountry(data.geo.country);
        setLandmark(data.geo.landmark);
        setRegion(data.geo.region);
        if (!pickedCoords) {
          setLat(String(data.geo.lat));
          setLng(String(data.geo.lng));
        }
        setUtcOffsetLabel(data.geo.utcOffsetLabel);
        setUtcOffsetHours(data.geo.utcOffsetHours);
      }
    } catch {
      setError('Network error while checking YouTube stream.');
    } finally {
      setIsResolving(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolvedVideo) {
      setError('Verify your YouTube stream link before pinning.');
      return;
    }
    const parsedLat = Number(lat);
    const parsedLng = Number(lng);
    if (!Number.isFinite(parsedLat) || !Number.isFinite(parsedLng)) {
      setError('Enter valid numeric latitude and longitude coordinates.');
      return;
    }

    const newStream: FireworksStream = {
      id: `custom-${resolvedVideo.videoId}-${Date.now()}`,
      city: city.trim() || 'Custom Location',
      country: country.trim() || 'Pinned Broadcast',
      landmark: landmark.trim() || resolvedVideo.channel,
      region,
      lat: parsedLat,
      lng: parsedLng,
      utcOffsetLabel: utcOffsetLabel.trim() || 'UTC+00:00',
      utcOffsetHours,
      youtubeId: resolvedVideo.videoId,
      title: resolvedVideo.title,
      channel: resolvedVideo.channel,
      status,
      year: 2027,
      description: `User-pinned ${status === 'live' ? 'live 2027 stream' : '2027 broadcast'} from ${resolvedVideo.channel}.`,
      isCustom: true,
    };

    onAddStream(newStream);
    setYoutubeUrl('');
    setLocationQuery('');
    setResolvedVideo(null);
    setError(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Pin custom YouTube stream"
    >
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-800 bg-[#0B0F18] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              Pin Custom Fireworks Stream
            </h2>
            <p className="text-xs text-slate-400">
              Add any live 2027 YouTube skyline cam or New Year&apos;s broadcast and place it on the map.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div>
            <label className="block text-xs font-medium text-slate-300">
              YouTube Stream URL or Video ID
            </label>
            <div className="mt-1.5 flex gap-2">
              <input
                type="text"
                value={youtubeUrl}
                onChange={(e) => setYoutubeUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=... or live link"
                className="flex-1 rounded-lg border border-slate-800 bg-[#07090E] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleVerify}
                disabled={isResolving}
                className="flex items-center gap-1.5 rounded-lg bg-slate-800 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-700 disabled:opacity-50 whitespace-nowrap"
              >
                {isResolving ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Checking
                  </>
                ) : (
                  'Verify & Locate'
                )}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">
              City or Landmark Hint (optional before verifying)
            </label>
            <input
              type="text"
              value={locationQuery}
              onChange={(e) => setLocationQuery(e.target.value)}
              placeholder="e.g. Harbor Bridge, Sydney or Shibuya Crossing, Tokyo"
              className="mt-1.5 w-full rounded-lg border border-slate-800 bg-[#07090E] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
            />
          </div>

          {resolvedVideo && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs">
              <div className="flex items-center gap-1.5 font-medium text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                Verified Embeddable Broadcast
              </div>
              <p className="mt-1 font-medium text-white">{resolvedVideo.title}</p>
              <p className="text-slate-400">Channel: {resolvedVideo.channel}</p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300">City</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="City"
                className="mt-1 w-full rounded-lg border border-slate-800 bg-[#07090E] px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300">Country</label>
              <input
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="Country"
                className="mt-1 w-full rounded-lg border border-slate-800 bg-[#07090E] px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300">Landmark</label>
              <input
                type="text"
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                placeholder="Landmark or venue"
                className="mt-1 w-full rounded-lg border border-slate-800 bg-[#07090E] px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300">Stream Type</label>
              <div className="mt-1 grid grid-cols-2 gap-1 rounded-lg border border-slate-800 bg-[#07090E] p-1">
                <button
                  type="button"
                  onClick={() => setStatus('live')}
                  className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                    status === 'live'
                      ? 'bg-rose-500/20 text-rose-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Live
                </button>
                <button
                  type="button"
                  onClick={() => setStatus('replay')}
                  className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                    status === 'replay'
                      ? 'bg-amber-400/20 text-amber-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  2027 Feed
                </button>
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="block text-xs font-medium text-slate-300">
                Coordinates (Latitude / Longitude)
              </label>
              <button
                type="button"
                onClick={onStartMapPick}
                className="flex items-center gap-1 text-xs font-medium text-sky-400 hover:text-sky-300"
              >
                <Crosshair className="h-3.5 w-3.5" />
                Pick on Map
              </button>
            </div>
            <div className="mt-1 grid grid-cols-2 gap-3">
              <input
                type="text"
                value={lat}
                onChange={(e) => setLat(e.target.value)}
                aria-label="Latitude"
                className="rounded-lg border border-slate-800 bg-[#07090E] px-3 py-2 font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
              />
              <input
                type="text"
                value={lng}
                onChange={(e) => setLng(e.target.value)}
                aria-label="Longitude"
                className="rounded-lg border border-slate-800 bg-[#07090E] px-3 py-2 font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-slate-800 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-800 px-4 py-2 text-xs font-medium text-slate-300 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex items-center gap-1.5 rounded-lg bg-amber-400 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-300"
            >
              <MapPin className="h-3.5 w-3.5" />
              Drop Pin & Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
