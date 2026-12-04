import type { Episode } from '../types/mix';

export const MIX_META = {
  title: 'SUNLIGHT',
  artist: 'DJSIMTONY',
  edition: 'Series I',
  coverSrc: './cover.jpg',
  logoSrc: './logo.png'
} as const;

export const EPISODES: Episode[] = [
  {
    id: 'sunlight-part-01',
    partNumber: '01',
    title: 'SUNLIGHT — Part 01',
    subtitle: 'Melodic Dusk & Peak Horizon',
    durationLabel: '58:24',
    released: true,
    audioSrc: './sunlight-part-01.mp3',
    downloadFilename: 'DJSIMTONY - SUNLIGHT (Part 01).mp3',
    bpm: '124 BPM',
    tag: 'Released'
  }
];
