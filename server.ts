import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { EPISODES, MIX_META, getEpisodeBySlug } from './src/data/episodes.ts';
import type { Episode } from './src/types/mix.ts';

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

function escapeHtmlAttr(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function getBaseOrigin(req: express.Request): string {
  if (process.env.APP_URL) {
    return process.env.APP_URL.replace(/\/+$/, '');
  }
  const proto = req.get('x-forwarded-proto') || req.protocol || 'https';
  const host = req.get('host') || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

function buildEpisodeSeoHead(episode: Episode, origin: string): string {
  const canonicalUrl = `${origin}/setmix/${episode.slug}`;
  const title = episode.seoTitle ?? `${episode.title} — ${MIX_META.artist}`;
  const description = episode.seoDescription ?? episode.subtitle;
  const coverImage = MIX_META.coverSrc;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'MusicPlaylist',
    name: episode.title,
    datePublished: episode.releaseDate,
    description: episode.descriptionEn?.join(' ') ?? description,
    url: canonicalUrl,
    image: coverImage,
    numTracks: episode.tracklist?.length ?? 0,
    associatedMedia: episode.audioSrc
      ? {
          '@type': 'AudioObject',
          contentUrl: episode.audioSrc,
          encodingFormat: 'audio/mpeg'
        }
      : undefined,
    isPartOf: {
      '@type': 'CreativeWorkSeries',
      name: `${MIX_META.title} SETMIX SERIES`,
      url: origin
    },
    creator: {
      '@type': 'Person',
      name: 'Samaneh Beikzadeh',
      alternateName: MIX_META.artist
    },
    track: (episode.tracklist ?? []).map((trackName, idx) => ({
      '@type': 'MusicRecording',
      position: idx + 1,
      name: trackName
    }))
  };

  return `
    <base href="/" />
    <title>${escapeHtmlAttr(title)}</title>
    <meta name="description" content="${escapeHtmlAttr(description)}" />
    <link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />
    <meta property="og:type" content="music.playlist" />
    <meta property="og:site_name" content="${escapeHtmlAttr(`${MIX_META.title} — ${MIX_META.artist}`)}" />
    <meta property="og:url" content="${escapeHtmlAttr(canonicalUrl)}" />
    <meta property="og:title" content="${escapeHtmlAttr(title)}" />
    <meta property="og:description" content="${escapeHtmlAttr(description)}" />
    <meta property="og:image" content="${escapeHtmlAttr(coverImage)}" />
    ${episode.audioSrc ? `<meta property="og:audio" content="${escapeHtmlAttr(episode.audioSrc)}" />` : ''}
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtmlAttr(title)}" />
    <meta name="twitter:description" content="${escapeHtmlAttr(description)}" />
    <meta name="twitter:image" content="${escapeHtmlAttr(coverImage)}" />
    <script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>
  `;
}

function buildEpisodeCrawlableNoscript(episode: Episode, origin: string): string {
  const canonicalUrl = `${origin}/setmix/${episode.slug}`;
  const tracksHtml = (episode.tracklist ?? [])
    .map((t) => `<li>${escapeHtmlAttr(t)}</li>`)
    .join('');
  const enHtml = (episode.descriptionEn ?? [])
    .map((p) => `<p>${escapeHtmlAttr(p)}</p>`)
    .join('');
  const faHtml = (episode.descriptionFa ?? [])
    .map((p) => `<p dir="rtl" lang="fa">${escapeHtmlAttr(p)}</p>`)
    .join('');

  return `
    <noscript>
      <article>
        <h1>${escapeHtmlAttr(episode.title)} — ${escapeHtmlAttr(MIX_META.artist)}</h1>
        <p>${escapeHtmlAttr(episode.subtitle)} (${escapeHtmlAttr(episode.durationLabel)})</p>
        <p><a href="${escapeHtmlAttr(canonicalUrl)}">${escapeHtmlAttr(canonicalUrl)}</a></p>
        ${enHtml}
        ${episode.hashtagsEn ? `<p>${escapeHtmlAttr(episode.hashtagsEn)}</p>` : ''}
        ${faHtml}
        ${episode.hashtagsFa ? `<p dir="rtl">${escapeHtmlAttr(episode.hashtagsFa)}</p>` : ''}
        ${tracksHtml ? `<ol>${tracksHtml}</ol>` : ''}
      </article>
    </noscript>
  `;
}

function injectEpisodeSeoIntoHtml(
  htmlTemplate: string,
  episode: Episode,
  origin: string
): string {
  // Remove existing title, description, canonical, og:*, twitter:*, and base JSON-LD before injecting episode-specific tags
  const cleaned = htmlTemplate
    .replace(/<title>[\s\S]*?<\/title>/gi, '')
    .replace(/<meta[^>]+name="(?:description|twitter:[^"]+)"[^>]*>/gi, '')
    .replace(/<meta[^>]+property="og:[^"]+"[^>]*>/gi, '')
    .replace(/<link[^>]+rel="canonical"[^>]*>/gi, '')
    .replace(/<script[^>]+type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/gi, '');

  const headInject = buildEpisodeSeoHead(episode, origin);
  const bodyInject = buildEpisodeCrawlableNoscript(episode, origin);

  return cleaned
    .replace(/<head>/i, `<head>\n${headInject}`)
    .replace(/<div id="root"><\/div>/i, `<div id="root"></div>\n${bodyInject}`);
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

interface SocialTrackPreview {
  title: string;
  url: string;
  artworkUrl: string;
  publishedAt: string;
  duration?: string;
}

interface SocialPreviewPayload {
  updatedDate: string;
  updatedAt: string;
  instagram: {
    handle: string;
    displayName: string;
    bio: string;
    avatarUrl: string;
    featuredImageUrl: string;
    featuredTitle: string;
    profileUrl: string;
  };
  youtube: {
    handle: string;
    displayName: string;
    videoCount: number;
    avatarUrl: string;
    profileUrl: string;
    latestVideos: Array<{
      id: string;
      title: string;
      thumbnailUrl: string;
      watchUrl: string;
      publishedAt: string;
      isShort: boolean;
    }>;
  };
  soundcloud: {
    handle: string;
    displayName: string;
    bio: string;
    avatarUrl: string;
    trackCount: number;
    profileUrl: string;
    latestTracks: SocialTrackPreview[];
  };
}

let cachedSocialPreview: SocialPreviewPayload | null = null;

function getTehranDateKey(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tehran',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());
}

function stripCdata(input: string): string {
  return decodeXmlEntities(
    input.replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/, '$1').trim()
  );
}

async function fetchSoundCloudPreview() {
  const profileUrl = 'https://soundcloud.com/djsimtony';
  let displayName = 'DJ SIMTONY';
  let bio = 'DJ SIMTONY UPCOMING WITH SUNLIGHT SET MIX';
  let avatarUrl: string = MIX_META.logoSrc;
  let trackCount = 1;
  let userId = '1497842171';
  const latestTracks: SocialTrackPreview[] = [];

  try {
    const res = await fetch(profileUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36'
      }
    });
    if (res.ok) {
      const html = await res.text();
      const hydrationMatch = html.match(
        /window\.__sc_hydration\s*=\s*(\[[\s\S]*?\]);/
      );
      if (hydrationMatch) {
        const hydration = JSON.parse(hydrationMatch[1]) as Array<{
          hydratable?: string;
          data?: {
            id?: number | string;
            username?: string;
            description?: string;
            avatar_url?: string;
            track_count?: number;
          };
        }>;
        const userObj = hydration.find((h) => h.hydratable === 'user')?.data;
        if (userObj) {
          if (userObj.id) userId = String(userObj.id);
          if (userObj.username) displayName = userObj.username;
          if (userObj.description) bio = userObj.description;
          if (userObj.avatar_url) {
            avatarUrl = userObj.avatar_url.replace('-large.', '-t500x500.');
          }
          if (typeof userObj.track_count === 'number') {
            trackCount = userObj.track_count;
          }
        }
      }
    }
  } catch {
    // Keep graceful baseline profile info
  }

  try {
    const rssRes = await fetch(
      `https://feeds.soundcloud.com/users/soundcloud:users:${userId}/sounds.rss`
    );
    if (rssRes.ok) {
      const xml = await rssRes.text();
      const items = xml.match(/<item>[\s\S]*?<\/item>/g) ?? [];
      for (const item of items.slice(0, 3)) {
        const rawTitle = extractTag(item, 'title');
        const title = stripCdata(rawTitle);
        const url = stripCdata(extractTag(item, 'link')) || profileUrl;
        const publishedAt = stripCdata(extractTag(item, 'pubDate'));
        const duration = stripCdata(extractTag(item, 'itunes:duration'));
        const artMatch = item.match(/<itunes:image[^>]+href="([^"]+)"/i);
        const artworkUrl = artMatch?.[1] ?? avatarUrl ?? MIX_META.coverSrc;
        if (title) {
          latestTracks.push({ title, url, artworkUrl, publishedAt, duration });
        }
      }
    }
  } catch {
    // Ignore RSS network error
  }

  return {
    handle: '@djsimtony',
    displayName,
    bio,
    avatarUrl,
    trackCount: Math.max(trackCount, latestTracks.length),
    profileUrl,
    latestTracks
  };
}

async function fetchInstagramPreview() {
  const profileUrl = 'https://www.instagram.com/DJSIMTONY/';
  let displayName = 'DJ SIMTONY · Samaneh Beikzadeh';
  let bio = 'Tehran-based DJ & Producer · Deep House & Deep Tech · SUNLIGHT Series';
  let avatarUrl: string = MIX_META.logoSrc;

  try {
    const res = await fetch(profileUrl, {
      headers: {
        'User-Agent':
          'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
        'Accept-Language': 'en-US,en;q=0.9'
      }
    });
    if (res.ok) {
      const html = await res.text();
      const ogTitle = html.match(/property="og:title"[^>]+content="([^"]+)"/i)?.[1];
      const ogDesc = html.match(
        /property="og:description"[^>]+content="([^"]+)"/i
      )?.[1];
      const ogImg = html.match(/property="og:image"[^>]+content="([^"]+)"/i)?.[1];
      if (ogTitle) displayName = decodeXmlEntities(ogTitle);
      if (ogDesc) bio = decodeXmlEntities(ogDesc);
      if (ogImg) avatarUrl = ogImg;
    }
  } catch {
    // Public fallback profile preview
  }

  return {
    handle: '@DJSIMTONY',
    displayName,
    bio,
    avatarUrl,
    featuredImageUrl: MIX_META.coverSrc,
    featuredTitle: 'SUNLIGHT EP 01 — Melodic Dusk & Peak Horizon',
    profileUrl
  };
}

async function fetchDailySocialPreview(force = false): Promise<SocialPreviewPayload> {
  const todayKey = getTehranDateKey();
  if (!force && cachedSocialPreview && cachedSocialPreview.updatedDate === todayKey) {
    return cachedSocialPreview;
  }

  const [videos, soundcloud, instagram] = await Promise.all([
    fetchChannelVideos(force),
    fetchSoundCloudPreview(),
    fetchInstagramPreview()
  ]);

  const payload: SocialPreviewPayload = {
    updatedDate: todayKey,
    updatedAt: new Date().toISOString(),
    instagram,
    youtube: {
      handle: CHANNEL_HANDLE,
      displayName: 'DJ SIMTONY',
      videoCount: videos.length,
      avatarUrl: MIX_META.logoSrc,
      profileUrl: `https://www.youtube.com/${CHANNEL_HANDLE}`,
      latestVideos: videos.slice(0, 3).map((v) => ({
        id: v.id,
        title: v.title,
        thumbnailUrl: v.thumbnailUrl,
        watchUrl: v.watchUrl,
        publishedAt: v.publishedAt,
        isShort: v.isShort
      }))
    },
    soundcloud
  };

  cachedSocialPreview = payload;
  return payload;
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

  // Daily-updated social channels hover preview feed (keyed by Asia/Tehran date)
  app.get('/api/social-preview', async (req, res) => {
    try {
      const force = req.query.force === '1';
      const preview = await fetchDailySocialPreview(force);
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.json(preview);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to fetch social preview';
      res.status(502).json({ error: message });
    }
  });

  // Same-origin audio proxy with Range support so Web Audio GainNode & AnalyserNode work on iOS/mobile & desktop
  const handleAudioStream = async (req: express.Request, res: express.Response) => {
    const episode = getEpisodeBySlug(req.params.slug);
    if (!episode || !episode.released || !episode.audioSrc) {
      res.status(404).end();
      return;
    }

    const controller = new AbortController();
    req.on('close', () => controller.abort());

    try {
      const upstreamHeaders: Record<string, string> = {};
      if (typeof req.headers.range === 'string') {
        upstreamHeaders.Range = req.headers.range;
      }

      const upstream = await fetch(episode.audioSrc, {
        method: req.method === 'HEAD' ? 'HEAD' : 'GET',
        headers: upstreamHeaders,
        signal: controller.signal
      });

      if (!upstream.ok && upstream.status !== 206) {
        res.status(upstream.status).end();
        return;
      }

      res.status(upstream.status);
      const copyHeaders = [
        'content-type',
        'content-length',
        'content-range',
        'accept-ranges',
        'etag',
        'last-modified'
      ];
      for (const h of copyHeaders) {
        const val = upstream.headers.get(h);
        if (val) res.setHeader(h, val);
      }
      if (!res.getHeader('content-type')) {
        res.setHeader('content-type', 'audio/mpeg');
      }
      if (!res.getHeader('accept-ranges')) {
        res.setHeader('accept-ranges', 'bytes');
      }
      res.setHeader('Cache-Control', 'public, max-age=86400');

      if (req.method === 'HEAD' || !upstream.body) {
        res.end();
        return;
      }

      const nodeStream = Readable.fromWeb(
        upstream.body as unknown as import('node:stream/web').ReadableStream<Uint8Array>
      );
      nodeStream.on('error', () => {
        if (!res.headersSent) res.status(502);
        res.end();
      });
      nodeStream.pipe(res);
    } catch {
      if (!controller.signal.aborted && !res.headersSent) {
        res.status(502).json({ error: 'Audio stream unavailable' });
      }
    }
  };

  app.get('/api/audio-stream/:slug', handleAudioStream);
  app.head('/api/audio-stream/:slug', handleAudioStream);

  // Search Engine Crawl Rules
  app.get('/robots.txt', (req, res) => {
    const origin = getBaseOrigin(req);
    res.type('text/plain').send(`User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
  });

  // Dynamic XML Sitemap indexing main showcase & every dedicated setmix episode page
  app.get('/sitemap.xml', (req, res) => {
    const origin = getBaseOrigin(req);
    const urls = [
      {
        loc: `${origin}/`,
        lastmod: new Date().toISOString().slice(0, 10),
        changefreq: 'weekly',
        priority: '1.0'
      },
      ...EPISODES.filter((ep) => ep.released).map((ep) => ({
        loc: `${origin}/setmix/${ep.slug}`,
        lastmod: ep.releaseDate,
        changefreq: 'monthly',
        priority: '0.9'
      }))
    ];

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map(
        (u) =>
          `  <url>\n    <loc>${escapeHtmlAttr(u.loc)}</loc>\n    <lastmod>${u.lastmod}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
      )
      .join('\n')}\n</urlset>\n`;

    res.type('application/xml').send(xml);
  });

  // Legacy redirect from /podcast/:slug to /setmix/:slug
  app.get('/podcast/:slug', (req, res) => {
    res.redirect(301, `/setmix/${encodeURIComponent(req.params.slug)}`);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });

    // Serve dedicated crawlable HTML per setmix slug in dev mode
    app.get('/setmix/:slug', async (req, res, next) => {
      try {
        const episode = getEpisodeBySlug(req.params.slug);
        if (!episode) {
          return next();
        }
        const indexPath = path.resolve(__dirname, 'index.html');
        const rawHtml = fs.readFileSync(indexPath, 'utf-8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        const origin = getBaseOrigin(req);
        const seoHtml = injectEpisodeSeoIntoHtml(transformed, episode, origin);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(seoHtml);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));

    // Serve dedicated crawlable HTML per setmix slug in production
    app.get('/setmix/:slug', (req, res, next) => {
      const indexFile = path.join(distDir, 'index.html');
      if (!fs.existsSync(indexFile)) {
        return res.status(404).send('Build not found. Run npm run build first.');
      }
      const episode = getEpisodeBySlug(req.params.slug);
      if (!episode) {
        return next();
      }
      const rawHtml = fs.readFileSync(indexFile, 'utf-8');
      const origin = getBaseOrigin(req);
      const seoHtml = injectEpisodeSeoIntoHtml(rawHtml, episode, origin);
      res.status(200).set({ 'Content-Type': 'text/html' }).end(seoHtml);
    });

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
