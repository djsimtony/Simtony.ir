import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { EPISODES, MIX_META, getEpisodeBySlug } from './src/data/episodes.ts';
import type { Episode, TrackRequestItem, TrackRequestStatus } from './src/types/mix.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 3000;
const CHANNEL_HANDLE = '@DJSIMTONY';
const CHANNEL_ID = 'UCOkUi8FJuH-hdg_Ti9EUr3A';
const CACHE_TTL_MS = 60_000;

const DATA_DIR = path.resolve(__dirname, 'data');
const FALLBACK_DATA_DIR = path.join(os.tmpdir(), 'djsimtony-data');
const TRACK_REQUESTS_FILE = path.join(DATA_DIR, 'track-requests.json');
const FALLBACK_TRACK_REQUESTS_FILE = path.join(FALLBACK_DATA_DIR, 'track-requests.json');
const MAX_TRACK_REQUESTS = 500;
const TOKEN_TTL_MS = 4 * 60 * 60 * 1000;

const SESSION_SECRET = process.env.SESSION_SECRET
  ? Buffer.from(process.env.SESSION_SECRET, 'utf8')
  : crypto.randomBytes(32);

// Salted scrypt digests for default preview admin credentials (overridable via process.env)
const DEFAULT_ADMIN_DIGESTS = {
  username: {
    salt: 'b1d88b9b962718a225a0713b908c69c3',
    hash: '73d188ec106a02d1c6a6c63d7d37aa54900f4419ed264d9ada6bce6dbed32a75'
  },
  password1: {
    salt: '52c363633517bc27568f740b8e47a891',
    hash: 'ca532dd504751a4434a5bc7b39c60a767ea55bf78b53326ed1db4c7350271f53'
  },
  password2: {
    salt: '53b49a7a3efe56e264c2cf3fbdcd35ed',
    hash: '6bcd3a15d54498634ec298582ab5ef9d6b7b6790ed023f4464ffb73c930f3c89'
  }
} as const;

const loginAttemptsByIp = new Map<string, number[]>();

function isLoginRateLimited(ip: string): boolean {
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const recent = (loginAttemptsByIp.get(ip) ?? []).filter((ts) => now - ts < windowMs);
  if (recent.length >= 25) {
    loginAttemptsByIp.set(ip, recent);
    return true;
  }
  recent.push(now);
  loginAttemptsByIp.set(ip, recent);
  return false;
}

function safeEqualText(a: string, b: string): boolean {
  const bufA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const bufB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifySecretField(
  candidate: string,
  envValue: string | undefined,
  digest: { salt: string; hash: string }
): boolean {
  if (typeof envValue === 'string' && envValue.length > 0) {
    return safeEqualText(candidate, envValue);
  }
  const derived = crypto.scryptSync(candidate, digest.salt, 32);
  const expected = Buffer.from(digest.hash, 'hex');
  return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
}

function createAdminToken(username: string): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + TOKEN_TTL_MS;
  const payload = Buffer.from(
    JSON.stringify({ sub: username, role: 'admin', exp: expiresAt }),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return { token: `${payload}.${sig}`, expiresAt };
}

function verifyAdminToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return false;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');

  const sigBuf = Buffer.from(sigB64, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return false;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as { role?: string; exp?: number };
    return (
      parsed.role === 'admin' &&
      typeof parsed.exp === 'number' &&
      Date.now() < parsed.exp
    );
  } catch {
    return false;
  }
}

function requireAdminAuth(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): void {
  const authHeader = req.headers.authorization;
  if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  if (!verifyAdminToken(token)) {
    res.status(401).json({ error: 'Session expired or invalid.' });
    return;
  }
  next();
}

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function sanitizeHttpUrl(
  raw: unknown
): { ok: true; value: string } | { ok: false; error: string } {
  if (raw === undefined || raw === null) return { ok: true, value: '' };
  if (typeof raw !== 'string') {
    return { ok: false, error: 'URL fields must be strings.' };
  }
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: '' };
  if (trimmed.length > 500) {
    return { ok: false, error: 'URL exceeds maximum allowed length.' };
  }
  const candidate = /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { ok: false, error: 'Only http:// or https:// links are allowed.' };
    }
    return { ok: true, value: parsed.toString() };
  } catch {
    return { ok: false, error: 'Please enter a valid web URL.' };
  }
}

function readTrackRequests(): TrackRequestItem[] {
  for (const filePath of [TRACK_REQUESTS_FILE, FALLBACK_TRACK_REQUESTS_FILE]) {
    try {
      if (!fs.existsSync(filePath)) continue;
      const raw = fs.readFileSync(filePath, 'utf8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed as TrackRequestItem[];
      }
    } catch {
      // Try next storage location
    }
  }
  return [];
}

function writeTrackRequests(items: TrackRequestItem[]): void {
  const payload = JSON.stringify(items.slice(0, MAX_TRACK_REQUESTS), null, 2);
  const targets = [
    { dir: DATA_DIR, file: TRACK_REQUESTS_FILE },
    { dir: FALLBACK_DATA_DIR, file: FALLBACK_TRACK_REQUESTS_FILE }
  ];

  let lastErr: unknown = null;
  for (const target of targets) {
    try {
      fs.mkdirSync(target.dir, { recursive: true });
      const tmpFile = path.join(target.dir, `track-requests.${process.pid}.tmp`);
      fs.writeFileSync(tmpFile, payload, 'utf8');
      fs.renameSync(tmpFile, target.file);
      return;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr ?? new Error('Unable to persist Track IDs');
}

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
  app.use(express.json({ limit: '64kb' }));

  // Public visitor Track ID submission endpoint
  app.post(['/api/track-requests', '/api/track-requests/'], (req, res) => {
    const body = req.body as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid submission payload.' });
      return;
    }

    const trackName = sanitizeText(body.trackName, 140);
    const senderName = sanitizeText(body.senderName, 100);
    if (!trackName || trackName.length < 2) {
      res.status(400).json({ error: 'Track Name is required.' });
      return;
    }
    if (!senderName || senderName.length < 2) {
      res.status(400).json({ error: 'Name and Last Name are required.' });
      return;
    }

    const spotifyRes = sanitizeHttpUrl(body.spotifyLink);
    if (!spotifyRes.ok) {
      res.status(400).json({ error: spotifyRes.error });
      return;
    }
    const beatportRes = sanitizeHttpUrl(body.beatportLink);
    if (!beatportRes.ok) {
      res.status(400).json({ error: beatportRes.error });
      return;
    }
    const soundCloudRes = sanitizeHttpUrl(body.soundCloudLink);
    if (!soundCloudRes.ok) {
      res.status(400).json({ error: soundCloudRes.error });
      return;
    }
    const downloadRes = sanitizeHttpUrl(body.downloadLink);
    if (!downloadRes.ok) {
      res.status(400).json({ error: downloadRes.error });
      return;
    }

    const spotifyLink = spotifyRes.value;
    const beatportLink = beatportRes.value;
    const soundCloudLink = soundCloudRes.value;
    const downloadLink = downloadRes.value;

    if (!spotifyLink && !beatportLink && !soundCloudLink && !downloadLink) {
      res.status(400).json({
        error: 'Please provide at least one Spotify, Beatport, SoundCloud, or Download link.'
      });
      return;
    }

    const entry: TrackRequestItem = {
      id: crypto.randomUUID(),
      trackName,
      spotifyLink,
      beatportLink,
      soundCloudLink,
      downloadLink,
      senderName,
      status: 'new',
      createdAt: new Date().toISOString()
    };

    try {
      const existing = readTrackRequests();
      writeTrackRequests([entry, ...existing]);
      res.status(201).json({ ok: true, id: entry.id });
    } catch {
      res.status(500).json({ error: 'Could not save your Track ID submission.' });
    }
  });

  // Admin 3-factor login endpoint (Username + Password 1 + Password 2 verified server-side)
  app.post('/api/admin/login', (req, res) => {
    const clientIp =
      (typeof req.headers['x-forwarded-for'] === 'string'
        ? req.headers['x-forwarded-for'].split(',')[0]?.trim()
        : undefined) ||
      req.ip ||
      'unknown';

    if (isLoginRateLimited(clientIp)) {
      res.status(429).json({ error: 'Too many login attempts. Please wait a few minutes.' });
      return;
    }

    const body = req.body as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid login payload.' });
      return;
    }

    const username = typeof body.username === 'string' ? body.username.trim() : '';
    const password1 = typeof body.password1 === 'string' ? body.password1 : '';
    const password2 = typeof body.password2 === 'string' ? body.password2 : '';

    const configuredUsername = process.env.ADMIN_USERNAME?.trim();
    const okUser = configuredUsername
      ? safeEqualText(username.toUpperCase(), configuredUsername.toUpperCase())
      : verifySecretField(
          username.toUpperCase(),
          undefined,
          DEFAULT_ADMIN_DIGESTS.username
        );
    const okPass1 = verifySecretField(
      password1,
      process.env.ADMIN_PASSWORD_1?.trim(),
      DEFAULT_ADMIN_DIGESTS.password1
    );
    const okPass2 = verifySecretField(
      password2,
      process.env.ADMIN_PASSWORD_2?.trim(),
      DEFAULT_ADMIN_DIGESTS.password2
    );

    if (!okUser || !okPass1 || !okPass2) {
      res.status(401).json({ error: 'Invalid username or passwords.' });
      return;
    }

    const { token, expiresAt } = createAdminToken(username);
    res.setHeader('Cache-Control', 'no-store');
    res.json({ token, expiresAt });
  });

  app.get('/api/admin/track-requests', requireAdminAuth, (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ items: readTrackRequests() });
  });

  app.patch('/api/admin/track-requests/:id', requireAdminAuth, (req, res) => {
    const targetId = req.params.id;
    const status = (req.body as { status?: unknown } | null)?.status;
    const allowedStatuses: readonly TrackRequestStatus[] = ['new', 'reviewed', 'in_crate'];
    if (
      typeof status !== 'string' ||
      !allowedStatuses.includes(status as TrackRequestStatus)
    ) {
      res.status(400).json({ error: 'Invalid status value.' });
      return;
    }

    const items = readTrackRequests();
    const idx = items.findIndex((item) => item.id === targetId);
    if (idx === -1) {
      res.status(404).json({ error: 'Track request not found.' });
      return;
    }

    items[idx] = { ...items[idx], status: status as TrackRequestStatus };
    writeTrackRequests(items);
    res.json({ item: items[idx] });
  });

  app.delete('/api/admin/track-requests/:id', requireAdminAuth, (req, res) => {
    const targetId = req.params.id;
    const items = readTrackRequests();
    const filtered = items.filter((item) => item.id !== targetId);
    if (filtered.length === items.length) {
      res.status(404).json({ error: 'Track request not found.' });
      return;
    }
    writeTrackRequests(filtered);
    res.json({ ok: true });
  });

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

  // Ensure any unknown /api/* route or JSON body parse error returns JSON instead of HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.use(
    (
      err: unknown,
      req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (req.path.startsWith('/api')) {
        const status =
          typeof (err as { status?: number })?.status === 'number'
            ? (err as { status: number }).status
            : 400;
        const message =
          err instanceof Error && err.message
            ? err.message
            : 'Invalid API request.';
        res.status(status).json({ error: message });
        return;
      }
      next(err);
    }
  );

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
