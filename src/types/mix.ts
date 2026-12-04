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
}

export interface AudioMetrics {
  bass: number;
  mid: number;
  treble: number;
  energy: number;
  bins: number[];
}
