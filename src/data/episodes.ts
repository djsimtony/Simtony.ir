import type { Episode } from '../types/mix';

export const MIX_META = {
  title: 'SUNLIGHT',
  artist: 'DJSIMTONY',
  edition: 'EP 01',
  coverSrc:
    'https://simtonydl.ir/Download/Sunlight/DJ%20SIMTONY%20-%20SUNLIGHT%20EP%2001%20Cover.webp',
  logoSrc:
    'https://simtonydl.ir/Download/Sunlight/Simtony%20LOGO%20Colored%20Small.png',
  bootPortraitSrc:
    'https://simtonydl.ir/Download/Sunlight/Samaneh%20PNG%20Black.png',
  musicPortraitSrc:
    'https://simtonydl.ir/Download/Sunlight/Samaneh%20PNG%20Night.png'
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
    slug: 'sunlight-ep-01',
    partNumber: '01',
    title: 'SUNLIGHT EP 01',
    subtitle: 'Melodic Dusk & Peak Horizon',
    durationLabel: '19:50',
    releaseDate: '2026-09-01',
    released: true,
    audioSrc:
      'https://simtonydl.ir/Download/Sunlight/DJ%20Simtony%20-%20Sunlight%20EP%2001.mp3',
    downloadFilename: 'DJ Simtony - Sunlight EP 01.mp3',
    tag: 'Released',
    seoTitle: 'SUNLIGHT EP 01 — DJ SIMTONY | Deep House & Deep Tech Setmix',
    seoDescription:
      'Listen to SUNLIGHT EP 01 by DJ SIMTONY — a Deep House & Deep Tech journey from Melodic Dusk into Peak Horizon featuring classics and Persian favorites.',
    descriptionEn: [
      'SUNLIGHT EP 01 marks the debut episode of a new DJ mix series by DJ SIMTONY—a deeply personal journey blending the warm pulse of Deep House and Deep Tech with the atmospheric, emotional shift from Melodic Dusk into Peak Horizon. Crafted with quiet devotion and shaped by the lingering memory of a beloved companion, Tony, this set weaves timeless classics and Persian favorites into seamless, late-evening electronic grooves.',
      'From soulful, nostalgic vocals to driving underground rhythms, every transition is designed to carry you smoothly from golden hour reflections straight into peak-time energy. Press play, let the music breathe, and immerse yourself in the story.'
    ],
    hashtagsEn:
      '#DJSIMTONY #SunlightEP01 #DeepHouse #DeepTech #MelodicHouse #DJSet #SETMIX #PersianRemix',
    descriptionFa: [
      'ست‌میکس SUNLIGHT EP 01 نخستین قسمت از مجموعه ست میکس‌های DJ SIMTONY است؛ سفری موسیقایی و صمیمی که ضرباهنگ گرم Deep House و Deep Tech را با اتمسفر احساسی Melodic Dusk و انرژی اوج‌گیرنده Peak Horizon پیوند می‌دهد. این مجموعه با عشقی آرام و به یاد همراه همیشگی و دوست‌داشتنی، «تونی»، شکل گرفته و ترکیبی از آثار ماندگار جهانی و قطعات خاطره‌انگیز فارسی را در بستری یکدست و الکترونیک روایت می‌کند.',
      'از وکال‌های عمیق و نوستالژیک گرفته تا ریتم‌های کوبنده و مدرن، تمام ترنزیشن‌های این ست طوری چیده شده‌اند که شما را از آرامش غروب به اوج انرژی شبانه ببرند. هدفون‌ها را بگذارید، پلی کنید و با جریان موسیقی همراه شوید.'
    ],
    hashtagsFa:
      '#DJSIMTONY #SunlightEP01 #DeepHouse #DeepTech #SETMIX #ست_میکس #دیپ_هاوس #میکس',
    tracklist: SUNLIGHT_EP01_TRACKLIST
  },
  {
    id: 'sunlight-ep-02',
    slug: 'sunlight-ep-02',
    partNumber: '02',
    title: 'SUNLIGHT EP 02',
    subtitle: 'Coming Soon — Next Setmix Journey',
    durationLabel: '--:--',
    releaseDate: '2026-12-21',
    released: false,
    tag: 'Coming Soon'
  }
];

export function getEpisodeBySlug(slug: string): Episode | undefined {
  return EPISODES.find((ep) => ep.slug === slug || ep.id === slug);
}
