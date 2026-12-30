export type StreamStatus = 'live' | 'replay';

export type RegionGroup =
  | 'All'
  | 'Asia-Pacific'
  | 'Middle East & Europe'
  | 'Americas';

export interface FireworksStream {
  id: string;
  city: string;
  country: string;
  landmark: string;
  region: Exclude<RegionGroup, 'All'>;
  lat: number;
  lng: number;
  utcOffsetLabel: string;
  utcOffsetHours: number;
  youtubeId: string;
  title: string;
  channel: string;
  status: StreamStatus;
  year: number;
  finaleStartSec?: number;
  description: string;
  isCustom?: boolean;
}

export interface DiscoveredStreamCandidate {
  youtubeId: string;
  title: string;
  channel: string;
  status: StreamStatus;
  city: string;
  country: string;
  landmark: string;
  region: Exclude<RegionGroup, 'All'>;
  lat: number;
  lng: number;
  utcOffsetLabel: string;
  utcOffsetHours: number;
}
