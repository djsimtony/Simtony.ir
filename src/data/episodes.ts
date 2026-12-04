import type { Episode } from '../types/mix';

export const MIX_META = {
  title: 'SUNLIGHT',
  artist: 'DJSIMTONY',
  edition: 'EP 01',
  coverSrc:
    'https://solahangs.ir/wp-content/uploads/2026/09/DJ-Simtony-Sunlight-1-podcast.jpg.webp',
  logoSrc: './logo.png'
} as const;

export const SUNLIGHT_EP01_TRACKLIST: string[] = [
  'Carla Morrison – Disfruto',
  'Shirley Bassey – if you go away',
  'Adele – some one like you',
  'Amirali Bahadori – Dooroftade',
  'Fama – saaghi',
  'Madonna – La isla bonita',
  'Billie Eilish, khalid – lovely',
  'Eran Hersh – Yums',
  'Xaniar – Cheraghaye shahr',
  'Matt Lange – so cliche',
  'Sijal & Sephr khalse & Canis – saghi',
  'Amir Tataloo – ki mesle to',
  'Sogand & Hiphopologist – marize ham',
  'Space Motion & Stylo — Dreamers',
  'Ha ye deh – gole sangam',
  'All we can do is – Deerivee Arla Dusha'
];

export const EPISODES: Episode[] = [
  {
    id: 'sunlight-ep-01',
    partNumber: '01',
    title: 'SUNLIGHT EP 01',
    subtitle: 'Melodic Dusk & Peak Horizon',
    durationLabel: '19:50',
    released: true,
    audioSrc:
      'https://solahangs.musitraf.com/Podcast/1405/06/DJ%20Simtony/320/DJ%20Simtony%20-%20%20Sunlight%201%20Podcast%20%28320%29.mp3',
    downloadFilename: 'DJ Simtony - Sunlight EP 01 (320).mp3',
    bpm: '124 BPM',
    tag: 'Released',
    tracklist: SUNLIGHT_EP01_TRACKLIST
  }
];
