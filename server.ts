import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

function extractYouTubeId(input: string): string | null {
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }
  try {
    const url = new URL(trimmed);
    const vParam = url.searchParams.get('v');
    if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) {
      return vParam;
    }
    const parts = url.pathname.split('/').filter(Boolean);
    for (let i = 0; i < parts.length; i += 1) {
      if (['embed', 'live', 'shorts', 'v'].includes(parts[i]) && parts[i + 1]) {
        const candidate = parts[i + 1].slice(0, 11);
        if (/^[a-zA-Z0-9_-]{11}$/.test(candidate)) {
          return candidate;
        }
      }
    }
    if (url.hostname === 'youtu.be' && parts[0]) {
      const candidate = parts[0].slice(0, 11);
      if (/^[a-zA-Z0-9_-]{11}$/.test(candidate)) {
        return candidate;
      }
    }
  } catch {
    // Fallback regex
  }
  const match = trimmed.match(/(?:v=|youtu\.be\/|\/live\/|\/embed\/)([a-zA-Z0-9_-]{11})/);
  return match ? match[1] : null;
}

interface YouTubeOEmbed {
  title: string;
  author_name: string;
  thumbnail_url?: string;
}

async function fetchYouTubeOEmbed(videoId: string): Promise<YouTubeOEmbed | null> {
  try {
    const target = `https://www.youtube.com/oembed?url=${encodeURIComponent(
      `https://www.youtube.com/watch?v=${videoId}`
    )}&format=json`;
    const res = await fetch(target, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as YouTubeOEmbed;
    return data;
  } catch {
    return null;
  }
}

async function searchYouTubeIds(query: string, liveOnly: boolean): Promise<Array<{ videoId: string; isLiveHint: boolean }>> {
  // sp=EgJAAQ%3D%3D filters YouTube search results to Live broadcasts
  const liveParam = liveOnly ? '&sp=EgJAAQ%3D%3D' : '';
  const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}${liveParam}`;
  const res = await fetch(searchUrl, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      'Accept-Language': 'en-US,en;q=0.9',
    },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    throw new Error(`YouTube search returned HTTP ${res.status}`);
  }
  const html = await res.text();
  const matches = html.matchAll(/"videoId":"([a-zA-Z0-9_-]{11})"/g);
  const seen = new Set<string>();
  const candidates: Array<{ videoId: string; isLiveHint: boolean }> = [];

  for (const m of matches) {
    const vid = m[1];
    if (seen.has(vid)) continue;
    const idx = m.index ?? 0;
    // YouTube places the title, channel and live badges around each videoRenderer.
    const snippet = html.slice(Math.max(0, idx - 500), idx + 2600);
    const isLiveHint =
      /"style":"LIVE"/i.test(snippet) ||
      /"text":"LIVE"/i.test(snippet) ||
      /LIVE_STREAM/i.test(snippet) ||
      /watching now|\blive now\b/i.test(snippet);
    if (liveOnly && !isLiveHint) continue;
    seen.add(vid);
    candidates.push({ videoId: vid, isLiveHint });
    if (candidates.length >= 10) break;
  }

  return candidates;
}

interface GeoMetadata {
  city: string;
  country: string;
  landmark: string;
  region: 'Asia-Pacific' | 'Middle East & Europe' | 'Americas';
  lat: number;
  lng: number;
  utcOffsetLabel: string;
  utcOffsetHours: number;
}

async function geocodeStreamsWithGemini(
  items: Array<{ videoId: string; title: string; channel: string; locationHint?: string }>
): Promise<Record<string, GeoMetadata>> {
  if (!ai || items.length === 0) return {};

  const prompt = `These are YouTube videos discovered by searching for fireworks displays. Resolve the actual fireworks launch/show location for each video: geographic coordinates (latitude, longitude), city, country, landmark, region ('Asia-Pacific', 'Middle East & Europe', or 'Americas'), and UTC offset.
Prioritize the fireworks event location, not the broadcaster's studio or a generic webcam location. Use the title, channel, and location hint as evidence. Never invent a city, landmark, or coordinates, and never assign London as a default. If the event location cannot be identified confidently, omit that video from the geocoded results.
Videos:
${JSON.stringify(items, null, 2)}`;

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: prompt,
    store: false,
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            videoId: { type: 'string' },
            city: { type: 'string' },
            country: { type: 'string' },
            landmark: { type: 'string' },
            region: {
              type: 'string',
              enum: ['Asia-Pacific', 'Middle East & Europe', 'Americas'],
            },
            lat: { type: 'number' },
            lng: { type: 'number' },
            utcOffsetLabel: { type: 'string', description: 'Format like UTC+08:00 or UTC-05:00' },
            utcOffsetHours: { type: 'number' },
          },
          required: [
            'videoId',
            'city',
            'country',
            'landmark',
            'region',
            'lat',
            'lng',
            'utcOffsetLabel',
            'utcOffsetHours',
          ],
        },
      },
    },
  });

  const text = interaction.output_text?.trim() || '[]';
  const parsed = JSON.parse(text) as Array<GeoMetadata & { videoId: string }>;
  const map: Record<string, GeoMetadata> = {};
  for (const row of parsed) {
    map[row.videoId] = {
      city: row.city,
      country: row.country,
      landmark: row.landmark,
      region: row.region,
      lat: row.lat,
      lng: row.lng,
      utcOffsetLabel: row.utcOffsetLabel,
      utcOffsetHours: row.utcOffsetHours,
    };
  }
  return map;
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/streams/resolve', async (req, res) => {
    try {
      const { youtubeUrl, locationQuery } = req.body as {
        youtubeUrl?: string;
        locationQuery?: string;
      };

      if (!youtubeUrl) {
        res.status(400).json({ error: 'Please provide a YouTube URL or video ID.' });
        return;
      }

      const videoId = extractYouTubeId(youtubeUrl);
      if (!videoId) {
        res.status(400).json({ error: 'Could not extract a valid 11-character YouTube video ID.' });
        return;
      }

      const oembed = await fetchYouTubeOEmbed(videoId);
      if (!oembed) {
        res.status(404).json({
          error: 'Video was not found or embedding is disabled by the uploader.',
        });
        return;
      }

      let geo: GeoMetadata | null = null;
      if (ai) {
        try {
          const geoMap = await geocodeStreamsWithGemini([
            {
              videoId,
              title: oembed.title,
              channel: oembed.author_name,
              locationHint: locationQuery || undefined,
            },
          ]);
          geo = geoMap[videoId] || null;
        } catch (err) {
          console.error('Gemini geocode error:', err);
        }
      }

      res.json({
        videoId,
        title: oembed.title,
        channel: oembed.author_name,
        geo,
      });
    } catch (error) {
      console.error('Resolve stream error:', error);
      res.status(500).json({ error: 'Failed to resolve YouTube stream.' });
    }
  });

  // Lightweight city lookup for the pinned-place dashboard. This intentionally
  // does not require Gemini geocoding because the city is already known.
  app.post('/api/places/discover', async (req, res) => {
    try {
      const city = String(req.body?.city || '').trim().slice(0, 100);
      const country = String(req.body?.country || '').trim().slice(0, 100);
      if (!city || !country) {
        res.status(400).json({ error: 'A city and country are required.' });
        return;
      }
      const query = `${city} ${country} New Year fireworks live stream`;
      const candidates = await searchYouTubeIds(query, true);
      if (candidates.length > 0) {
        const candidate = candidates[0];
        const metadata = await fetchYouTubeOEmbed(candidate.videoId);
        res.json({
          stream: {
            youtubeId: candidate.videoId,
            title: metadata?.title || `${city} fireworks live stream`,
            channel: metadata?.author_name || 'YouTube',
            status: 'live',
          },
        });
        return;
      }
      res.json({ stream: null });
    } catch (error) {
      console.error('Pinned city stream discovery error:', error);
      res.status(500).json({ error: 'Could not discover a live stream.' });
    }
  });

  app.post('/api/streams/discover', async (req, res) => {
    try {
      const { query, mode = 'any' } = req.body as {
        query?: string;
        mode?: 'live' | 'replay' | 'any';
      };

      const cleanQuery = (query || '').trim();
      const searchString =
        mode === 'live'
          ? `${cleanQuery || 'New Year fireworks'} fireworks display live stream OR fireworks show live`
          : cleanQuery
            ? `${cleanQuery} fireworks display full show`
            : 'worldwide New Year fireworks display live stream';

      const rawCandidates = await searchYouTubeIds(searchString, mode === 'live');
      const verified: Array<{
        videoId: string;
        title: string;
        channel: string;
        status: 'live' | 'replay';
      }> = [];

      await Promise.all(
        rawCandidates.slice(0, 8).map(async (c) => {
          // oEmbed is useful for clean metadata, but it can fail for otherwise
          // valid live broadcasts. Do not discard a search result just because
          // the optional metadata endpoint refuses it.
          const oe = await fetchYouTubeOEmbed(c.videoId);
          const isLive = c.isLiveHint;
          if (mode === 'live' && !isLive) return;
          verified.push({
            videoId: c.videoId,
            title: oe?.title || `YouTube ${isLive ? 'Live' : 'Video'} · ${cleanQuery || 'Local broadcast'}`,
            channel: oe?.author_name || 'YouTube channel',
            status: isLive ? 'live' : 'replay',
          });
        })
      );

      const topVerified = verified.slice(0, 6);
      let geoMap: Record<string, GeoMetadata> = {};
      if (ai && topVerified.length > 0) {
        try {
          geoMap = await geocodeStreamsWithGemini(
            topVerified.map((v) => ({
              videoId: v.videoId,
              title: v.title,
              channel: v.channel,
              locationHint: cleanQuery || undefined,
            }))
          );
        } catch (err) {
          console.error('Gemini batch geocode error:', err);
        }
      }

      // Only return results with a defensible event location; never fake a map pin.
      const results = topVerified.flatMap((v) => {
        const g = geoMap[v.videoId];
        if (!g || !Number.isFinite(g.lat) || !Number.isFinite(g.lng)) return [];
        return [{
          youtubeId: v.videoId,
          title: v.title,
          channel: v.channel,
          status: v.status,
          ...g,
        }];
      });

      res.json({ results });
    } catch (error) {
      console.error('Discover streams error:', error);
      res.status(500).json({ error: 'Unable to discover streams right now. Please try another query.' });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FirePinLive server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
