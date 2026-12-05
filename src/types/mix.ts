export type MediaMode = 'music' | 'video';

export interface Episode {
  id: string;
  slug: string;
  partNumber: string;
  title: string;
  subtitle: string;
  durationLabel: string;
  releaseDate: string;
  released: boolean;
  audioSrc?: string;
  downloadFilename?: string;
  tag?: string;
  seoTitle?: string;
  seoDescription?: string;
  descriptionEn?: string[];
  hashtagsEn?: string;
  descriptionFa?: string[];
  hashtagsFa?: string;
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
