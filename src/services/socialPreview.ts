import { MIX_META } from '../data/episodes';

export interface SocialTrackPreview {
  title: string;
  url: string;
  artworkUrl: string;
  publishedAt: string;
  duration?: string;
}

export interface SocialPreviewData {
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

const STORAGE_KEY = 'djsimtony_daily_social_preview_v1';

function getTodayTehranKey(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Tehran',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export const INITIAL_SOCIAL_PREVIEW: SocialPreviewData = {
  updatedDate: getTodayTehranKey(),
  updatedAt: new Date().toISOString(),
  instagram: {
    handle: '@DJSIMTONY',
    displayName: 'DJ SIMTONY · Samaneh Beikzadeh',
    bio: 'Tehran-based DJ & Producer · Deep House & Deep Tech · SUNLIGHT Series',
    avatarUrl: MIX_META.logoSrc,
    featuredImageUrl: MIX_META.coverSrc,
    featuredTitle: 'SUNLIGHT EP 01 — Melodic Dusk & Peak Horizon',
    profileUrl: 'https://www.instagram.com/DJSIMTONY/'
  },
  youtube: {
    handle: '@DJSIMTONY',
    displayName: 'DJ SIMTONY',
    videoCount: 0,
    avatarUrl: MIX_META.logoSrc,
    profileUrl: 'https://www.youtube.com/@DJSIMTONY',
    latestVideos: []
  },
  soundcloud: {
    handle: '@djsimtony',
    displayName: 'DJ SIMTONY',
    bio: 'DJ SIMTONY UPCOMING WITH SUNLIGHT SET MIX',
    avatarUrl: MIX_META.logoSrc,
    trackCount: 1,
    profileUrl: 'https://soundcloud.com/djsimtony',
    latestTracks: [
      {
        title: 'DJ Simtony - Sunlight EP 01',
        url: 'https://soundcloud.com/djsimtony',
        artworkUrl: MIX_META.coverSrc,
        publishedAt: '2026-09-01'
      }
    ]
  }
};

export async function fetchDailySocialPreview(): Promise<SocialPreviewData> {
  const today = getTodayTehranKey();

  try {
    const cachedRaw = window.localStorage.getItem(STORAGE_KEY);
    if (cachedRaw) {
      const parsed = JSON.parse(cachedRaw) as SocialPreviewData;
      if (parsed.updatedDate === today) {
        return parsed;
      }
    }
  } catch {
    // Ignore localStorage failures
  }

  const res = await fetch('/api/social-preview');
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const data = (await res.json()) as SocialPreviewData;

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota errors
  }

  return data;
}
