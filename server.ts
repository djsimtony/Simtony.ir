import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 3000;
const CHANNEL_HANDLE = '@DJSIMTONY';
const CHANNEL_ID = 'UCOkUi8FJuH-hdg_Ti9EUr3A';
const CACHE_TTL_MS = 60_000;

interface YouTubeItem {
  id: string;
  title: string;
  description: string;
  publishedAt: string;
  thumbnailUrl: string;
  watchUrl: string;
  embedUrl: string;
  isShort: boolean;
}

interface CachePayload {
  fetchedAt: number;
  videos: YouTubeItem[];
}

let cachedFeed: CachePayload | null = null;

function decodeXmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'");
}

function extractTag(block: string, tagName: string): string {
  const escaped = tagName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = block.match(new RegExp(`<${escaped}[^>]*>([\\s\\S]*?)<\\/${escaped}>`));
  return match ? decodeXmlEntities(match[1].trim()) : '';
}

function parseRssEntries(xml: string): YouTubeItem[] {
  const entries = xml.match(/<entry>[\s\S]*?<\/entry>/g) ?? [];
  const items: YouTubeItem[] = [];

  for (const entry of entries) {
    const id = extractTag(entry, 'yt:videoId');
    if (!id) continue;

    const title = extractTag(entry, 'title') || 'Untitled Video';
    const description = extractTag(entry, 'media:description');
    const publishedAt = extractTag(entry, 'published');
    const linkMatch = entry.match(/<link[^>]+rel="alternate"[^>]+href="([^"]+)"/);
    const watchUrl = linkMatch?.[1] ?? `https://www.youtube.com/watch?v=${id}`;
    const thumbMatch = entry.match(/<media:thumbnail[^>]+url="([^"]+)"/);
    const thumbnailUrl =
      thumbMatch?.[1] ?? `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
    const isShort = watchUrl.includes('/shorts/');

    items.push({
      id,
      title,
      description,
      publishedAt,
      thumbnailUrl,
      watchUrl,
      embedUrl: `https://www.youtube.com/embed/${id}?rel=0&modestbranding=1&playsinline=1`,
      isShort
    });
  }

  return items;
}

function walkObjectForVideos(
  node: unknown,
  found: Map<string, YouTubeItem>,
  forceShort: boolean
) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) {
      walkObjectForVideos(item, found, forceShort);
    }
    return;
  }

  const record = node as Record<string, unknown>;

  // Classic full video renderer
  if (record.videoRenderer && typeof record.videoRenderer === 'object') {
    const vr = record.videoRenderer as Record<string, unknown>;
    const videoId = typeof vr.videoId === 'string' ? vr.videoId : '';
    if (videoId && !found.has(videoId)) {
      const titleObj = vr.title as { runs?: Array<{ text?: string }>; simpleText?: string } | undefined;
      const title =
        titleObj?.runs?.map((r) => r.text ?? '').join('') ||
        titleObj?.simpleText ||
        'DJ SIMTONY Video';
      found.set(videoId, {
        id: videoId,
        title,
        description: '',
        publishedAt: '',
        thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        watchUrl: forceShort
          ? `https://www.youtube.com/shorts/${videoId}`
          : `https://www.youtube.com/watch?v=${videoId}`,
        embedUrl: `https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1&playsinline=1`,
        isShort: forceShort
      });
    }
  }

  // Shorts lockup model or reel item renderer
  if (record.reelItemRenderer && typeof record.reelItemRenderer === 'object') {
    const rr = record.reelItemRenderer as Record<string, unknown>;
    const videoId = typeof rr.videoId === 'string' ? rr.videoId : '';
    if (videoId && !found.has(videoId)) {
      const headline = rr.headline as { simpleText?: string } | undefined;
      found.set(videoId, {
        id: videoId,
        title: headline?.simpleText ?? 'DJ SIMTONY Short',
        description: '',
        publishedAt: '',
        thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        watchUrl: `https://www.youtube.com/shorts/${videoId}`,
        embedUrl: `https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1&playsinline=1`,
        isShort: true
      });
    }
  }

  if (record.shortsLockupViewModel && typeof record.shortsLockupViewModel === 'object') {
    const sl = record.shortsLockupViewModel as Record<string, unknown>;
    const onTap = sl.onTap as
      | { innertubeCommand?: { reelWatchEndpoint?: { videoId?: string } } }
      | undefined;
    const videoId = onTap?.innertubeCommand?.reelWatchEndpoint?.videoId ?? '';
    if (videoId && !found.has(videoId)) {
      const overlay = sl.overlayMetadata as
        | { primaryText?: { content?: string } }
        | undefined;
      found.set(videoId, {
        id: videoId,
        title: overlay?.primaryText?.content ?? 'DJ SIMTONY Short',
        description: '',
        publishedAt: '',
        thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        watchUrl: `https://www.youtube.com/shorts/${videoId}`,
        embedUrl: `https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1&playsinline=1`,
        isShort: true
      });
    }
  }

  for (const val of Object.values(record)) {
    if (val && typeof val === 'object') {
      walkObjectForVideos(val, found, forceShort);
    }
  }
}

async function fetchTabVideos(
  url: string,
  forceShort: boolean
): Promise<Map<string, YouTubeItem>> {
  const map = new Map<string, YouTubeItem>();
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9'
      }
    });
    if (!res.ok) return map;
    const html = await res.text();
    const match = html.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/);
    if (!match) return map;
    const parsed = JSON.parse(match[1]) as unknown;
    walkObjectForVideos(parsed, map, forceShort);
  } catch {
    // Soft fail tab scrape; RSS remains primary authoritative source
  }
  return map;
}

async function fetchChannelVideos(forceRefresh = false): Promise<YouTubeItem[]> {
  if (
    !forceRefresh &&
    cachedFeed &&
    Date.now() - cachedFeed.fetchedAt < CACHE_TTL_MS
  ) {
    return cachedFeed.videos;
  }

  const rssPromise = fetch(
    `https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL_ID}`
  ).then(async (res) => (res.ok ? parseRssEntries(await res.text()) : []));

  const [rssItems, tabVideos, tabShorts] = await Promise.all([
    rssPromise.catch(() => [] as YouTubeItem[]),
    fetchTabVideos(`https://www.youtube.com/${CHANNEL_HANDLE}/videos`, false),
    fetchTabVideos(`https://www.youtube.com/${CHANNEL_HANDLE}/shorts`, true)
  ]);

  const merged = new Map<string, YouTubeItem>();

  // Prioritize RSS items first because they include exact ISO timestamps and descriptions
  for (const item of rssItems) {
    merged.set(item.id, item);
  }

  for (const [id, item] of tabVideos) {
    if (!merged.has(id)) {
      merged.set(id, item);
    }
  }

  for (const [id, item] of tabShorts) {
    const existing = merged.get(id);
    if (!existing) {
      merged.set(id, item);
    } else if (!existing.isShort) {
      merged.set(id, {
        ...existing,
        isShort: true,
        watchUrl: `https://www.youtube.com/shorts/${id}`
      });
    }
  }

  const videos = Array.from(merged.values()).sort((a, b) => {
    const tA = a.publishedAt ? Date.parse(a.publishedAt) : 0;
    const tB = b.publishedAt ? Date.parse(b.publishedAt) : 0;
    return tB - tA;
  });

  if (videos.length > 0) {
    cachedFeed = { fetchedAt: Date.now(), videos };
  }

  return videos;
}

async function startServer() {
  const app = express();

  app.get('/api/youtube', async (req, res) => {
    try {
      const force = req.query.force === '1';
      const videos = await fetchChannelVideos(force);
      res.setHeader('Cache-Control', 'public, max-age=60');
      res.json({
        channelHandle: CHANNEL_HANDLE,
        channelId: CHANNEL_ID,
        updatedAt: new Date().toISOString(),
        videos
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to fetch YouTube feed';
      res.status(502).json({ error: message, videos: [] });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
