import type { YouTubeVideoItem } from '../types/mix';

export const YOUTUBE_CHANNEL_HANDLE = '@DJSIMTONY';
export const YOUTUBE_CHANNEL_ID = 'UCOkUi8FJuH-hdg_Ti9EUr3A';
export const YOUTUBE_CHANNEL_URL = 'https://www.youtube.com/@DJSIMTONY';

// Verified initial channel snapshot from @DJSIMTONY so Video mode is ready on frame 1
export const INITIAL_YOUTUBE_VIDEOS: YouTubeVideoItem[] = [
  {
    id: 'GtK7PVxVtwg',
    title: 'Sunlight Promo EP 01-02',
    description:
      'Familiar nostalgia meets fresh underground tracks in one smooth, sun-soaked transition.',
    publishedAt: '2026-12-04T19:49:14+00:00',
    thumbnailUrl: 'https://i4.ytimg.com/vi/GtK7PVxVtwg/hqdefault.jpg',
    watchUrl: 'https://www.youtube.com/shorts/GtK7PVxVtwg',
    embedUrl:
      'https://www.youtube.com/embed/GtK7PVxVtwg?rel=0&modestbranding=1&playsinline=1',
    isShort: true
  },
  {
    id: 'XdmqOjhzC-s',
    title: 'Sunlight Promo EP 01',
    description:
      'Slow down, breathe deep, and let smooth chill house reset your headspace.',
    publishedAt: '2026-12-04T19:48:27+00:00',
    thumbnailUrl: 'https://i1.ytimg.com/vi/XdmqOjhzC-s/hqdefault.jpg',
    watchUrl: 'https://www.youtube.com/shorts/XdmqOjhzC-s',
    embedUrl:
      'https://www.youtube.com/embed/XdmqOjhzC-s?rel=0&modestbranding=1&playsinline=1',
    isShort: true
  },
  {
    id: '3zoKuon15TM',
    title: 'Sunlight Teaser 01',
    description:
      'Warm house and deep grooves built for morning movement, stretching, and staying in flow.',
    publishedAt: '2026-12-04T19:47:20+00:00',
    thumbnailUrl: 'https://i4.ytimg.com/vi/3zoKuon15TM/hqdefault.jpg',
    watchUrl: 'https://www.youtube.com/shorts/3zoKuon15TM',
    embedUrl:
      'https://www.youtube.com/embed/3zoKuon15TM?rel=0&modestbranding=1&playsinline=1',
    isShort: true
  }
];

function extractVideoIdFromLink(link: string, guid?: string): string {
  const fromGuid = guid?.match(/yt:video:([a-zA-Z0-9_-]{11})/)?.[1];
  if (fromGuid) return fromGuid;
  const fromShort = link.match(/\/shorts\/([a-zA-Z0-9_-]{11})/)?.[1];
  if (fromShort) return fromShort;
  const fromWatch = link.match(/[?&]v=([a-zA-Z0-9_-]{11})/)?.[1];
  if (fromWatch) return fromWatch;
  return '';
}

export async function fetchDjsimtonyVideos(
  forceRefresh = false
): Promise<YouTubeVideoItem[]> {
  // 1. Primary path: Express backend route syncing YouTube RSS + /videos + /shorts tabs
  try {
    const endpoint = forceRefresh ? './api/youtube?force=1' : './api/youtube';
    const res = await fetch(endpoint, { headers: { Accept: 'application/json' } });
    if (res.ok) {
      const contentType = res.headers.get('content-type') ?? '';
      if (contentType.includes('application/json')) {
        const data = (await res.json()) as { videos?: YouTubeVideoItem[] };
        if (Array.isArray(data.videos) && data.videos.length > 0) {
          return data.videos;
        }
      }
    }
  } catch {
    // Fall through to static-host CORS RSS feed bridge (GitHub Pages / Cloudflare Pages)
  }

  // 2. Static-hosting fallback: live RSS-to-JSON bridge for @DJSIMTONY channel RSS
  const rssUrl = encodeURIComponent(
    `https://www.youtube.com/feeds/videos.xml?channel_id=${YOUTUBE_CHANNEL_ID}`
  );
  const fallbackRes = await fetch(
    `https://api.rss2json.com/v1/api.json?rss_url=${rssUrl}`
  );
  if (!fallbackRes.ok) {
    throw new Error('Could not sync @DJSIMTONY YouTube channel.');
  }

  const rssData = (await fallbackRes.json()) as {
    status?: string;
    items?: Array<{
      title?: string;
      pubDate?: string;
      link?: string;
      guid?: string;
      thumbnail?: string;
      description?: string;
    }>;
  };

  if (rssData.status !== 'ok' || !Array.isArray(rssData.items)) {
    throw new Error('Invalid feed response from YouTube.');
  }

  const parsed: YouTubeVideoItem[] = [];
  for (const entry of rssData.items) {
    const link = entry.link ?? '';
    const id = extractVideoIdFromLink(link, entry.guid);
    if (!id) continue;

    parsed.push({
      id,
      title: entry.title ?? 'DJ SIMTONY Video',
      description: entry.description ?? '',
      publishedAt: entry.pubDate ?? '',
      thumbnailUrl:
        entry.thumbnail || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      watchUrl: link || `https://www.youtube.com/watch?v=${id}`,
      embedUrl: `https://www.youtube.com/embed/${id}?rel=0&modestbranding=1&playsinline=1`,
      isShort: link.includes('/shorts/')
    });
  }

  return parsed.length > 0 ? parsed : INITIAL_YOUTUBE_VIDEOS;
}
