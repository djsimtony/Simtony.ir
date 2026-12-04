export type MediaMode = 'music' | 'video';

export interface Episode {
  id: string;
  partNumber: string;
  title: string;
  subtitle: string;
  durationLabel: string;
  released: boolean;
  audioSrc?: string;
  downloadFilename?: string;
  bpm?: string;
  tag?: string;
  tracklist?: string[];
}

export interface AudioMetrics {
  bass: number;
  mid: number;
  treble: number;
  energy: number;
  bins: number[];
}

export interface YouTubeVideoItem {
  id: string;
  title: string;
  description: string;
  publishedAt: string;
  thumbnailUrl: string;
  watchUrl: string;
  embedUrl: string;
  isShort: boolean;
}
