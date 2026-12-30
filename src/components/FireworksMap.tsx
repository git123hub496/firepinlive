/// <reference types="google.maps" />
import { useEffect, useState, useCallback, useRef } from 'react';
import {
  Map as GoogleMap,
  AdvancedMarker,
  InfoWindow,
  useMap,
  useApiIsLoaded,
  useApiLoadingStatus,
  APILoadingStatus,
  AdvancedMarkerAnchorPoint,
  type MapMouseEvent,
} from '@vis.gl/react-google-maps';
import {
  Bookmark,
  BookmarkCheck,
  ChevronLeft,
  ChevronRight,
  Compass,
  Crosshair,
  LocateFixed,
  Globe2,
  Layers,
  Minus,
  Play,
  Plus,
  Radio,
} from 'lucide-react';
import { formatCountdownTo2027 } from '../utils/countdown2027.ts';
import type { FireworksStream } from '../types/fireworks.ts';

interface FireworksMapProps {
  streams: FireworksStream[];
  selectedStream: FireworksStream | null;
  pinnedIds: string[];
  isPickingLocation: boolean;
  pickedCoords: { lat: number; lng: number } | null;
  nowMs: number;
  deviceLocation: { lat: number; lng: number } | null;
  onSelectStream: (stream: FireworksStream) => void;
  onWatchStream: (stream: FireworksStream) => void;
  onTogglePin: (id: string) => void;
  onPickCoords: (coords: { lat: number; lng: number }) => void;
  onStepSweep: (direction: 'prev' | 'next') => void;
}

const DEFAULT_CENTER = { lat: 24, lng: 15 };
const DEFAULT_ZOOM = 2.4;

export function FireworksMap({
  streams,
  selectedStream,
  pinnedIds,
  isPickingLocation,
  pickedCoords,
  nowMs,
  deviceLocation,
  onSelectStream,
  onWatchStream,
  onTogglePin,
  onPickCoords,
  onStepSweep,
}: FireworksMapProps) {
  const map = useMap();
  const isLoaded = useApiIsLoaded();
  const loadingStatus = useApiLoadingStatus();

  const [mapTypeId, setMapTypeId] = useState<'roadmap' | 'hybrid'>('roadmap');
  const [infoWindowOpen, setInfoWindowOpen] = useState(false);
  const [activeMarkerEl, setActiveMarkerEl] =
    useState<google.maps.marker.AdvancedMarkerElement | null>(null);
  const markerRefs = useRef<Record<string, google.maps.marker.AdvancedMarkerElement | null>>({});

  const handleMyLocation = useCallback(() => {
    if (!map || !deviceLocation) return;
    map.panTo(deviceLocation);
    map.setZoom(10);
    setInfoWindowOpen(false);
  }, [map, deviceLocation]);

  // Smoothly pan & zoom when selectedStream changes
  useEffect(() => {
    if (!map || !selectedStream) return;
    map.panTo({ lat: selectedStream.lat, lng: selectedStream.lng });
    const currentZoom = map.getZoom() ?? 2;
    if (currentZoom < 5) {
      map.setZoom(6);
    }
    const marker = markerRefs.current[selectedStream.id] ?? null;
    setActiveMarkerEl(marker);
    setInfoWindowOpen(true);
  }, [map, selectedStream]);

  const handleResetView = useCallback(() => {
    if (!map) return;
    map.panTo(DEFAULT_CENTER);
    map.setZoom(DEFAULT_ZOOM);
    setInfoWindowOpen(false);
  }, [map]);

  const handleZoom = useCallback(
    (delta: number) => {
      if (!map) return;
      const z = map.getZoom() ?? DEFAULT_ZOOM;
      map.setZoom(Math.min(18, Math.max(2, z + delta)));
    },
    [map]
  );

  const handleMapClick = useCallback(
    (ev: MapMouseEvent) => {
      if (!isPickingLocation) return;
      const latLng = ev.detail?.latLng;
      if (latLng) {
        onPickCoords({ lat: Number(latLng.lat.toFixed(5)), lng: Number(latLng.lng.toFixed(5)) });
      }
    },
    [isPickingLocation, onPickCoords]
  );

  const registerMarkerRef = useCallback(
    (id: string) => (el: google.maps.marker.AdvancedMarkerElement | null) => {
      markerRefs.current[id] = el;
      if (selectedStream?.id === id && el) {
        setActiveMarkerEl(el);
      }
    },
    [selectedStream?.id]
  );

  if (loadingStatus === APILoadingStatus.FAILED || loadingStatus === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[#07090E] p-8 text-center">
        <Compass className="mb-3 h-10 w-10 text-amber-400" />
        <h3 className="font-display text-lg font-semibold text-slate-100">
          Map could not be initialized
        </h3>
        <p className="mt-1.5 max-w-md text-sm text-slate-400">
          Verify your Google Maps API key configuration or switch to the Pinned Wall view to continue watching streams.
        </p>
      </div>
    );
  }

  return (
    <div className={`relative h-full w-full bg-[#07090E] ${isPickingLocation ? 'cursor-crosshair' : ''}`}>
      {!isLoaded && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#07090E]">
          <div className="flex items-center gap-3 text-sm text-slate-400">
            <Globe2 className="h-5 w-5 animate-spin text-amber-400" />
            <span>Initializing Midnight Atlas...</span>
          </div>
        </div>
      )}

      <GoogleMap
        mapId="DEMO_MAP_ID"
        colorScheme="DARK"
        mapTypeId={mapTypeId}
        defaultCenter={DEFAULT_CENTER}
        defaultZoom={DEFAULT_ZOOM}
        minZoom={2}
        maxZoom={18}
        gestureHandling="greedy"
        disableDefaultUI={true}
        onClick={handleMapClick}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        className="h-full w-full"
      >
        {deviceLocation && (
          <AdvancedMarker position={deviceLocation} title="Your device location" zIndex={1500}>
            <div className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-red-600 text-white shadow-[0_0_18px_rgba(239,68,68,0.8)]">
              <Crosshair className="h-4 w-4" />
            </div>
          </AdvancedMarker>
        )}
        {streams.map((stream) => {
          const isSelected = selectedStream?.id === stream.id;
          const isPinned = pinnedIds.includes(stream.id);
          const isLive = stream.status === 'live';

          return (
            <AdvancedMarker
              key={stream.id}
              ref={registerMarkerRef(stream.id)}
              position={{ lat: stream.lat, lng: stream.lng }}
              anchorPoint={AdvancedMarkerAnchorPoint.CENTER}
              zIndex={isSelected ? 1000 : isPinned ? 500 : 100}
              onClick={() => {
                onSelectStream(stream);
                const marker = markerRefs.current[stream.id] ?? null;
                setActiveMarkerEl(marker);
                setInfoWindowOpen(true);
              }}
              title={`${stream.city} — ${stream.landmark}`}
            >
              <div className="group relative flex flex-col items-center select-none">
                {/* Burst beacon */}
                <div
                  className={`relative flex items-center justify-center rounded-full transition-transform duration-150 ${
                    isSelected
                      ? 'h-9 w-9 scale-110 bg-amber-400 text-slate-950 shadow-[0_0_24px_rgba(245,158,11,0.7)] ring-2 ring-white'
                      : isLive
                        ? 'h-7 w-7 bg-rose-500 text-white shadow-[0_0_16px_rgba(244,63,94,0.6)] ring-2 ring-rose-200/70 group-hover:scale-110'
                        : isPinned
                          ? 'h-7 w-7 bg-amber-500/90 text-slate-950 shadow-[0_0_14px_rgba(245,158,11,0.45)] ring-1 ring-amber-200/80 group-hover:scale-110'
                          : 'h-6 w-6 bg-slate-900/95 text-amber-300 ring-1 ring-amber-400/60 group-hover:scale-110 group-hover:ring-amber-300'
                  }`}
                >
                  {/* Custom geometric starburst SVG */}
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path d="M12 2v4M12 18v4M2 12h4M18 12h4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M19.07 4.93l-2.83 2.83M7.76 16.24l-2.83 2.83" />
                    <circle cx="12" cy="12" r="2" fill="currentColor" />
                  </svg>
                  {isLive && (
                    <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-rose-400 ring-2 ring-[#07090E]" />
                  )}
                </div>

                {/* City label */}
                <div
                  className={`mt-1 whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-medium tracking-tight transition-colors ${
                    isSelected
                      ? 'bg-amber-400 text-slate-950 font-semibold'
                      : 'bg-[#07090E]/85 text-slate-200 border border-slate-800/90 group-hover:text-white'
                  }`}
                >
                  {stream.city}
                  {isLive ? ' · LIVE' : ''}
                </div>
              </div>
            </AdvancedMarker>
          );
        })}

        {isPickingLocation && pickedCoords && (
          <AdvancedMarker
            position={pickedCoords}
            anchorPoint={AdvancedMarkerAnchorPoint.CENTER}
            zIndex={1200}
            title="New custom stream coordinates"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-sky-400 text-slate-950 shadow-[0_0_20px_rgba(56,189,248,0.8)] ring-2 ring-white">
              <Crosshair className="h-4 w-4" />
            </div>
          </AdvancedMarker>
        )}

        {infoWindowOpen && selectedStream && activeMarkerEl && !isPickingLocation && (
          <InfoWindow
            anchor={activeMarkerEl}
            pixelOffset={[0, -14]}
            onCloseClick={() => setInfoWindowOpen(false)}
          >
            <div className="w-[280px] p-3.5 text-slate-100">
              <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-400">
                {selectedStream.status === 'live' ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-rose-400">
                    <Radio className="h-3 w-3" /> Live
                  </span>
                ) : (
                  <span className="text-amber-400">2027 Broadcast</span>
                )}
                <span aria-hidden="true">·</span>
                <span>{selectedStream.utcOffsetLabel}</span>
                <span aria-hidden="true">·</span>
                <span className="text-amber-300">
                  {formatCountdownTo2027(selectedStream.utcOffsetHours, nowMs)}
                </span>
              </div>

              <h4 className="mt-1 font-display text-base font-semibold text-white">
                {selectedStream.city}, {selectedStream.country}
              </h4>
              <p className="text-xs text-slate-400 truncate">{selectedStream.landmark}</p>

              <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-300">
                {selectedStream.title}
              </p>

              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onWatchStream(selectedStream)}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-300 whitespace-nowrap"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Watch Clean Stream
                </button>
                <button
                  type="button"
                  onClick={() => onTogglePin(selectedStream.id)}
                  aria-label={pinnedIds.includes(selectedStream.id) ? 'Unpin location' : 'Pin location'}
                  className={`flex items-center justify-center rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
                    pinnedIds.includes(selectedStream.id)
                      ? 'border-amber-400/50 bg-amber-400/15 text-amber-300'
                      : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:border-slate-600 hover:text-white'
                  }`}
                >
                  {pinnedIds.includes(selectedStream.id) ? (
                    <BookmarkCheck className="h-3.5 w-3.5" />
                  ) : (
                    <Bookmark className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>
          </InfoWindow>
        )}
      </GoogleMap>

      {/* Pick-location banner */}
      {isPickingLocation && (
        <div className="pointer-events-none absolute top-4 left-1/2 z-20 -translate-x-1/2">
          <div className="pointer-events-auto flex items-center gap-2 rounded-lg border border-sky-400/40 bg-[#0F1420]/95 px-4 py-2 text-xs text-sky-200 shadow-lg backdrop-blur">
            <Crosshair className="h-4 w-4 text-sky-400" />
            <span>
              Click anywhere on the map to drop your fireworks pin
              {pickedCoords ? ` (${pickedCoords.lat.toFixed(3)}, ${pickedCoords.lng.toFixed(3)})` : ''}
            </span>
          </div>
        </div>
      )}

      {/* Top-right Map Style & Reset HUD */}
      <div className="absolute top-4 right-4 z-10 flex items-center gap-2">
        <div className="flex items-center rounded-lg border border-slate-800 bg-[#0F1420]/95 p-1 backdrop-blur">
          <button
            type="button"
            onClick={() => setMapTypeId('roadmap')}
            className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              mapTypeId === 'roadmap'
                ? 'bg-slate-800 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            Dark Atlas
          </button>
          <button
            type="button"
            onClick={() => setMapTypeId('hybrid')}
            className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              mapTypeId === 'hybrid'
                ? 'bg-slate-800 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Satellite
          </button>
        </div>

        {deviceLocation && (
          <button type="button" onClick={handleMyLocation} className="flex items-center gap-1.5 rounded-lg border border-red-900 bg-[#24100a]/95 px-3 py-2 text-xs font-medium text-orange-200 backdrop-blur hover:border-orange-500 whitespace-nowrap">
            <LocateFixed className="h-3.5 w-3.5 text-yellow-400" /> My Location
          </button>
        )}
        <button
          type="button"
          onClick={handleResetView}
          className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0F1420]/95 px-3 py-2 text-xs font-medium text-slate-300 backdrop-blur transition-colors hover:border-slate-700 hover:text-white whitespace-nowrap"
        >
          <Globe2 className="h-3.5 w-3.5 text-amber-400" />
          Global View
        </button>
      </div>

      {/* Bottom-left Timezone Sweep & Bottom-right Zoom Controls */}
      <div className="absolute bottom-4 left-4 z-10 flex items-center gap-1 rounded-lg border border-slate-800 bg-[#0F1420]/95 p-1 backdrop-blur">
        <button
          type="button"
          onClick={() => onStepSweep('prev')}
          className="flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white whitespace-nowrap"
          title="Previous timezone east"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          East
        </button>
        <span className="px-2 font-mono text-[11px] text-slate-400 whitespace-nowrap">
          Midnight Sweep
        </span>
        <button
          type="button"
          onClick={() => onStepSweep('next')}
          className="flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white whitespace-nowrap"
          title="Next timezone west"
        >
          West
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="absolute right-4 bottom-4 z-10 flex flex-col overflow-hidden rounded-lg border border-slate-800 bg-[#0F1420]/95 backdrop-blur">
        <button
          type="button"
          onClick={() => handleZoom(1)}
          aria-label="Zoom in"
          className="flex h-9 w-9 items-center justify-center border-b border-slate-800 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
        >
          <Plus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => handleZoom(-1)}
          aria-label="Zoom out"
          className="flex h-9 w-9 items-center justify-center text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
        >
          <Minus className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
