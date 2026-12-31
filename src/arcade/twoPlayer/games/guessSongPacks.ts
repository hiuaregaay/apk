export interface DeezerTrack {
  id: number;
  title: string;
  artist: string;
  preview: string;
  cover: string;
}

export type PackTab = 'genres' | 'eras' | 'artists';

export interface SongPack {
  id: string;
  tab: PackTab;
  label: string;
  emoji: string;
  /** Subtitle shown on picker card */
  subtitle?: string;
  /** Color accent for selected card/badge */
  accent?: string;
  /** Full list of Deezer API URLs; first batch loads immediately, rest expand pool in background */
  urls: string[];
  /** If true, shuffle urls before batching so every rematch explores fresh sub-pools */
  shuffleUrls?: boolean;
  /** If true, prioritize exact artist-matched top tracks for single-artist packs */
  singleArtist?: boolean;
}

const dzArtistTop = (id: number, limit = 50) =>
  `https://api.deezer.com/artist/${id}/top?limit=${limit}`;

const dzSearch = (q: string, limit = 60, index = 0) =>
  `https://api.deezer.com/search?q=${encodeURIComponent(q)}&limit=${limit}&index=${index}`;

const dzChart = (genreId = 0, limit = 100) =>
  `https://api.deezer.com/chart/${genreId}/tracks?limit=${limit}`;

/** Verified Deezer artist IDs for fast, clean, official top-track pools */
const ARTIST_IDS = {
  taylorSwift: 12246,
  oliviaRodrigo: 11152580,
  arianaGrande: 1562681,
  theWeeknd: 4050205,
  brunoMars: 429675,
  billieEilish: 9635624,
  bts: 6982223,
  drake: 246791,
  sabrinaCarpenter: 1176900,
  edSheeran: 384236,
  duaLipa: 8706544,
  justinBieber: 288166,
  katyPerry: 144227,
  rihanna: 564,
  ladyGaga: 75491,
  kendrickLamar: 525046,
  oneDirection: 1007876,
  adele: 75798,
  coldplay: 892,
  blackpink: 10803980,
  sza: 5531258,
  badBunny: 10583405,
  postMalone: 7543848,
  eminem: 13,
  queen: 412,
  michaelJackson: 259,
  maroon5: 1188,
  imagineDragons: 416239,
  dojaCat: 5578942,
  avicii: 293585,
  calvinHarris: 12178,
  whitneyHouston: 174,
  madonna: 290,
  abba: 180,
  eltonJohn: 413,
  linkinPark: 92,
  beyonce: 145,
  frankOcean: 1350335,
  morganWallen: 7188840,
  lukeCombs: 9626504,
  benAndBen: 11819305,
  britneySpears: 483,
  backstreetBoys: 330,
  usher: 17,
  nirvana: 415,
  greenDay: 52,
  travisScott: 4495513,
  twice: 161553,
  newJeans: 178008437,
  lanaDelRey: 1424821,
  harryStyles: 5313805,
  mileyCyrus: 12436,
  selenaGomez: 292185,
  shakira: 160,
  jBalvin: 4860761,
  bini: 320392011,
  kanyeWest: 230,
  nickiMinaj: 382937,
  charliXcx: 1462230,
  chappellRoan: 12945219,
  tateMcRae: 13817211,
  pitbull: 776,
  floRida: 64333,
  blackEyedPeas: 1020109,
};

export const SONG_PACKS: SongPack[] = [
  // ──────────────────────────── GENRES ────────────────────────────
  {
    id: 'chart',
    tab: 'genres',
    label: 'Top Hits',
    emoji: '🔥',
    subtitle: 'Global Charts',
    accent: '#F97316',
    shuffleUrls: true,
    urls: [
      dzChart(0, 100),
      dzChart(132, 80), // Pop chart
      dzChart(116, 60), // Rap/Hip-Hop chart
      dzChart(165, 60), // R&B chart
      dzChart(152, 60), // Rock chart
      dzChart(106, 60), // Electro/Dance chart
      dzSearch('viral hits 2025', 50),
    ],
  },
  {
    id: 'pop',
    tab: 'genres',
    label: 'Pop',
    emoji: '🎤',
    subtitle: 'Radio Anthems',
    accent: '#EC4899',
    shuffleUrls: true,
    urls: [
      dzArtistTop(ARTIST_IDS.taylorSwift, 45),
      dzArtistTop(ARTIST_IDS.arianaGrande, 45),
      dzArtistTop(ARTIST_IDS.sabrinaCarpenter, 40),
      dzArtistTop(ARTIST_IDS.duaLipa, 45),
      dzArtistTop(ARTIST_IDS.oliviaRodrigo, 40),
      dzArtistTop(ARTIST_IDS.harryStyles, 40),
      dzArtistTop(ARTIST_IDS.katyPerry, 45),
      dzArtistTop(ARTIST_IDS.mileyCyrus, 40),
      dzArtistTop(ARTIST_IDS.brunoMars, 45),
      dzArtistTop(ARTIST_IDS.edSheeran, 45),
      dzArtistTop(ARTIST_IDS.selenaGomez, 35),
      dzArtistTop(ARTIST_IDS.ladyGaga, 40),
    ],
  },
  {
    id: 'hiphop',
    tab: 'genres',
    label: 'Hip-Hop',
    emoji: '🎧',
    subtitle: 'Rap & Trap',
    accent: '#F59E0B',
    shuffleUrls: true,
    urls: [
      dzArtistTop(ARTIST_IDS.drake, 50),
      dzArtistTop(ARTIST_IDS.kendrickLamar, 45),
      dzArtistTop(ARTIST_IDS.travisScott, 45),
      dzArtistTop(ARTIST_IDS.kanyeWest, 45),
      dzArtistTop(ARTIST_IDS.eminem, 50),
      dzArtistTop(ARTIST_IDS.nickiMinaj, 40),
      dzArtistTop(ARTIST_IDS.postMalone, 45),
      dzChart(116, 60),
    ],
  },
  {
    id: 'rnb',
    tab: 'genres',
    label: 'R&B / Soul',
    emoji: '💜',
    subtitle: 'Smooth Vibes',
    accent: '#A855F7',
    shuffleUrls: true,
    urls: [
      dzArtistTop(ARTIST_IDS.theWeeknd, 50),
      dzArtistTop(ARTIST_IDS.sza, 45),
      dzArtistTop(ARTIST_IDS.frankOcean, 40),
      dzArtistTop(ARTIST_IDS.beyonce, 45),
      dzArtistTop(ARTIST_IDS.usher, 40),
      dzArtistTop(ARTIST_IDS.rihanna, 45),
      dzArtistTop(ARTIST_IDS.dojaCat, 40),
      dzChart(165, 50),
    ],
  },
  {
    id: 'rock',
    tab: 'genres',
    label: 'Rock',
    emoji: '🎸',
    subtitle: 'Classics & Alt',
    accent: '#EF4444',
    shuffleUrls: true,
    urls: [
      dzArtistTop(ARTIST_IDS.coldplay, 45),
      dzArtistTop(ARTIST_IDS.linkinPark, 45),
      dzArtistTop(ARTIST_IDS.greenDay, 45),
      dzArtistTop(ARTIST_IDS.nirvana, 40),
      dzArtistTop(ARTIST_IDS.queen, 50),
      dzArtistTop(ARTIST_IDS.imagineDragons, 45),
      dzChart(152, 60),
    ],
  },
  {
    id: 'edm',
    tab: 'genres',
    label: 'EDM & Dance',
    emoji: '⚡',
    subtitle: 'Party Drops',
    accent: '#06B6D4',
    shuffleUrls: true,
    urls: [
      dzArtistTop(ARTIST_IDS.avicii, 45),
      dzArtistTop(ARTIST_IDS.calvinHarris, 45),
      dzArtistTop(ARTIST_IDS.pitbull, 40),
      dzArtistTop(ARTIST_IDS.floRida, 35),
      dzArtistTop(ARTIST_IDS.charliXcx, 35),
      dzArtistTop(ARTIST_IDS.duaLipa, 35),
      dzChart(106, 60),
      dzSearch('dance party hits', 50),
    ],
  },
  {
    id: 'kpop',
    tab: 'genres',
    label: 'K-Pop',
    emoji: '✨',
    subtitle: 'Idol Bangers',
    accent: '#F472B6',
    shuffleUrls: true,
    urls: [
      dzArtistTop(ARTIST_IDS.bts, 50),
      dzArtistTop(ARTIST_IDS.blackpink, 45),
      dzArtistTop(ARTIST_IDS.twice, 45),
      dzArtistTop(ARTIST_IDS.newJeans, 35),
      dzSearch('kpop hits', 50),
      dzSearch('stray kids', 35),
      dzSearch('aespa', 35),
    ],
  },
  {
    id: 'latin',
    tab: 'genres',
    label: 'Latin',
    emoji: '💃',
    subtitle: 'Reggaeton & Pop',
    accent: '#FB923C',
    shuffleUrls: true,
    urls: [
      dzArtistTop(ARTIST_IDS.badBunny, 50),
      dzArtistTop(ARTIST_IDS.shakira, 45),
      dzArtistTop(ARTIST_IDS.jBalvin, 40),
      dzChart(197, 60),
      dzSearch('reggaeton hits', 50),
    ],
  },
  {
    id: 'country',
    tab: 'genres',
    label: 'Country',
    emoji: '🤠',
    subtitle: 'Modern & Classic',
    accent: '#D97706',
    shuffleUrls: true,
    urls: [
      dzArtistTop(ARTIST_IDS.morganWallen, 45),
      dzArtistTop(ARTIST_IDS.lukeCombs, 45),
      dzChart(84, 60),
      dzSearch('country hits', 50),
      dzSearch('taylor swift fearless', 25),
    ],
  },
  {
    id: 'opm',
    tab: 'genres',
    label: 'OPM / Pinoy',
    emoji: '🇵🇭',
    subtitle: 'Original Pilipino',
    accent: '#2563EB',
    shuffleUrls: true,
    urls: [
      dzArtistTop(ARTIST_IDS.benAndBen, 45),
      dzArtistTop(ARTIST_IDS.bini, 30),
      dzSearch('OPM hits', 60),
      dzSearch('OPM throwback', 50),
      dzSearch('Pinoy pop hits', 50),
    ],
  },
  {
    id: 'anime',
    tab: 'genres',
    label: 'Anime & J-Pop',
    emoji: '🗾',
    subtitle: 'Openings & OST',
    accent: '#E11D48',
    shuffleUrls: true,
    urls: [
      dzSearch('anime opening', 60),
      dzSearch('YOASOBI', 35),
      dzSearch('jpop hits', 50),
      dzSearch('LiSA anime', 35),
      dzSearch('naruto opening', 35),
    ],
  },
  {
    id: 'movies',
    tab: 'genres',
    label: 'Disney & Film',
    emoji: '🎬',
    subtitle: 'Iconic Soundtracks',
    accent: '#38BDF8',
    shuffleUrls: true,
    urls: [
      dzSearch('disney soundtrack', 60),
      dzSearch('movie theme hits', 50),
      dzSearch('frozen soundtrack', 30),
      dzSearch('pixar soundtrack', 30),
      dzSearch('greatest showman', 25),
    ],
  },

  // ──────────────────────────── ERAS ────────────────────────────
  {
    id: 'era_2020s',
    tab: 'eras',
    label: '2020s',
    emoji: '🚀',
    subtitle: 'Modern Viral Hits',
    accent: '#38BDF8',
    shuffleUrls: true,
    urls: [
      dzArtistTop(ARTIST_IDS.oliviaRodrigo, 45),
      dzArtistTop(ARTIST_IDS.sabrinaCarpenter, 45),
      dzArtistTop(ARTIST_IDS.chappellRoan, 30),
      dzArtistTop(ARTIST_IDS.tateMcRae, 35),
      dzArtistTop(ARTIST_IDS.billieEilish, 45),
      dzArtistTop(ARTIST_IDS.dojaCat, 45),
      dzArtistTop(ARTIST_IDS.sza, 45),
      dzArtistTop(ARTIST_IDS.duaLipa, 45),
      dzArtistTop(ARTIST_IDS.taylorSwift, 45),
      dzArtistTop(ARTIST_IDS.theWeeknd, 45),
    ],
  },
  {
    id: 'era_2010s',
    tab: 'eras',
    label: '2010s',
    emoji: '💿',
    subtitle: 'Golden Pop Era',
    accent: '#EC4899',
    shuffleUrls: true,
    urls: [
      dzArtistTop(ARTIST_IDS.katyPerry, 45),
      dzArtistTop(ARTIST_IDS.rihanna, 45),
      dzArtistTop(ARTIST_IDS.brunoMars, 45),
      dzArtistTop(ARTIST_IDS.justinBieber, 45),
      dzArtistTop(ARTIST_IDS.oneDirection, 45),
      dzArtistTop(ARTIST_IDS.adele, 40),
      dzArtistTop(ARTIST_IDS.maroon5, 45),
      dzArtistTop(ARTIST_IDS.avicii, 45),
      dzArtistTop(ARTIST_IDS.edSheeran, 45),
      dzArtistTop(ARTIST_IDS.ladyGaga, 45),
      dzArtistTop(ARTIST_IDS.pitbull, 40),
      dzArtistTop(ARTIST_IDS.taylorSwift, 45),
    ],
  },
  {
    id: 'era_2000s',
    tab: 'eras',
    label: '2000s',
    emoji: '📼',
    subtitle: 'Y2K Classics',
    accent: '#8B5CF6',
    shuffleUrls: true,
    urls: [
      dzArtistTop(ARTIST_IDS.blackEyedPeas, 45),
      dzArtistTop(ARTIST_IDS.usher, 45),
      dzArtistTop(ARTIST_IDS.beyonce, 45),
      dzArtistTop(ARTIST_IDS.eminem, 45),
      dzArtistTop(ARTIST_IDS.linkinPark, 45),
      dzArtistTop(ARTIST_IDS.coldplay, 45),
      dzArtistTop(ARTIST_IDS.greenDay, 40),
      dzArtistTop(ARTIST_IDS.britneySpears, 45),
      dzArtistTop(ARTIST_IDS.rihanna, 35),
      dzSearch('2000s hits', 50),
    ],
  },
  {
    id: 'era_90s',
    tab: 'eras',
    label: '90s',
    emoji: '📻',
    subtitle: 'Boybands & Grunge',
    accent: '#10B981',
    shuffleUrls: true,
    urls: [
      dzArtistTop(ARTIST_IDS.nirvana, 45),
      dzArtistTop(ARTIST_IDS.backstreetBoys, 45),
      dzArtistTop(ARTIST_IDS.whitneyHouston, 45),
      dzArtistTop(ARTIST_IDS.britneySpears, 35),
      dzArtistTop(ARTIST_IDS.greenDay, 35),
      dzSearch('90s hits', 60),
      dzSearch('90s pop hits', 50),
    ],
  },
  {
    id: 'era_80s',
    tab: 'eras',
    label: '80s',
    emoji: '🕹️',
    subtitle: 'Synth & Legends',
    accent: '#F43F5E',
    shuffleUrls: true,
    urls: [
      dzArtistTop(ARTIST_IDS.michaelJackson, 50),
      dzArtistTop(ARTIST_IDS.madonna, 45),
      dzArtistTop(ARTIST_IDS.whitneyHouston, 40),
      dzArtistTop(ARTIST_IDS.queen, 45),
      dzArtistTop(ARTIST_IDS.eltonJohn, 40),
      dzSearch('80s hits', 60),
      dzSearch('80s synthpop', 50),
    ],
  },
  {
    id: 'era_70s',
    tab: 'eras',
    label: '70s & Retro',
    emoji: '🪩',
    subtitle: 'Disco & Rock',
    accent: '#FACC15',
    shuffleUrls: true,
    urls: [
      dzArtistTop(ARTIST_IDS.queen, 50),
      dzArtistTop(ARTIST_IDS.abba, 50),
      dzArtistTop(ARTIST_IDS.eltonJohn, 50),
      dzSearch('70s hits', 60),
      dzSearch('disco classics', 50),
    ],
  },

  // ──────────────────────────── ARTISTS ────────────────────────────
  {
    id: 'art_taylor',
    tab: 'artists',
    label: 'Taylor Swift',
    emoji: '💜',
    subtitle: 'Eras Catalog',
    accent: '#A855F7',
    singleArtist: true,
    urls: [dzArtistTop(ARTIST_IDS.taylorSwift, 100)],
  },
  {
    id: 'art_olivia',
    tab: 'artists',
    label: 'Olivia Rodrigo',
    emoji: '🦋',
    subtitle: 'SOUR & GUTS',
    accent: '#8B5CF6',
    singleArtist: true,
    urls: [dzArtistTop(ARTIST_IDS.oliviaRodrigo, 80)],
  },
  {
    id: 'art_sabrina',
    tab: 'artists',
    label: 'Sabrina Carpenter',
    emoji: '💋',
    subtitle: 'Sweet Pop Hits',
    accent: '#38BDF8',
    singleArtist: true,
    urls: [dzArtistTop(ARTIST_IDS.sabrinaCarpenter, 80)],
  },
  {
    id: 'art_ariana',
    tab: 'artists',
    label: 'Ariana Grande',
    emoji: '☁️',
    subtitle: 'Vocal Anthems',
    accent: '#F472B6',
    singleArtist: true,
    urls: [dzArtistTop(ARTIST_IDS.arianaGrande, 100)],
  },
  {
    id: 'art_billie',
    tab: 'artists',
    label: 'Billie Eilish',
    emoji: '💚',
    subtitle: 'Dark Alt-Pop',
    accent: '#22C55E',
    singleArtist: true,
    urls: [dzArtistTop(ARTIST_IDS.billieEilish, 80)],
  },
  {
    id: 'art_weeknd',
    tab: 'artists',
    label: 'The Weeknd',
    emoji: '🌙',
    subtitle: 'After Hours & More',
    accent: '#EF4444',
    singleArtist: true,
    urls: [dzArtistTop(ARTIST_IDS.theWeeknd, 100)],
  },
  {
    id: 'art_bruno',
    tab: 'artists',
    label: 'Bruno Mars',
    emoji: '🎩',
    subtitle: 'Funk & Soul Hits',
    accent: '#F59E0B',
    singleArtist: true,
    urls: [dzArtistTop(ARTIST_IDS.brunoMars, 80)],
  },
  {
    id: 'art_dua',
    tab: 'artists',
    label: 'Dua Lipa',
    emoji: '🪩',
    subtitle: 'Dance-Pop',
    accent: '#06B6D4',
    singleArtist: true,
    urls: [dzArtistTop(ARTIST_IDS.duaLipa, 80)],
  },
  {
    id: 'art_bieber',
    tab: 'artists',
    label: 'Justin Bieber',
    emoji: '🔥',
    subtitle: 'Pop Essentials',
    accent: '#FB923C',
    singleArtist: true,
    urls: [dzArtistTop(ARTIST_IDS.justinBieber, 100)],
  },
  {
    id: 'art_ed',
    tab: 'artists',
    label: 'Ed Sheeran',
    emoji: '🎸',
    subtitle: 'Acoustic & Pop',
    accent: '#10B981',
    singleArtist: true,
    urls: [dzArtistTop(ARTIST_IDS.edSheeran, 100)],
  },
  {
    id: 'art_bts',
    tab: 'artists',
    label: 'BTS',
    emoji: '💜',
    subtitle: 'Bangtan Hits',
    accent: '#9333EA',
    singleArtist: true,
    urls: [dzArtistTop(ARTIST_IDS.bts, 100)],
  },
  {
    id: 'art_blackpink',
    tab: 'artists',
    label: 'BLACKPINK',
    emoji: '🩷',
    subtitle: 'Girl Crush Pop',
    accent: '#EC4899',
    singleArtist: true,
    urls: [dzArtistTop(ARTIST_IDS.blackpink, 60)],
  },
  {
    id: 'art_drake',
    tab: 'artists',
    label: 'Drake',
    emoji: '🦉',
    subtitle: 'OVO Classics',
    accent: '#EAB308',
    singleArtist: true,
    urls: [dzArtistTop(ARTIST_IDS.drake, 100)],
  },
  {
    id: 'art_kendrick',
    tab: 'artists',
    label: 'Kendrick Lamar',
    emoji: '👑',
    subtitle: 'Hip-Hop Icons',
    accent: '#DC2626',
    singleArtist: true,
    urls: [dzArtistTop(ARTIST_IDS.kendrickLamar, 80)],
  },
  {
    id: 'art_rihanna',
    tab: 'artists',
    label: 'Rihanna',
    emoji: '💎',
    subtitle: 'Fenty Anthems',
    accent: '#0EA5E9',
    singleArtist: true,
    urls: [dzArtistTop(ARTIST_IDS.rihanna, 100)],
  },
  {
    id: 'art_gaga',
    tab: 'artists',
    label: 'Lady Gaga',
    emoji: '⚡',
    subtitle: 'Little Monsters',
    accent: '#F43F5E',
    singleArtist: true,
    urls: [dzArtistTop(ARTIST_IDS.ladyGaga, 100)],
  },
  {
    id: 'art_katy',
    tab: 'artists',
    label: 'Katy Perry',
    emoji: '🍭',
    subtitle: 'Teenage Dream+',
    accent: '#EC4899',
    singleArtist: true,
    urls: [dzArtistTop(ARTIST_IDS.katyPerry, 100)],
  },
  {
    id: 'art_lana',
    tab: 'artists',
    label: 'Lana Del Rey',
    emoji: '🌹',
    subtitle: 'Dreamy Pop',
    accent: '#BE123C',
    singleArtist: true,
    urls: [dzArtistTop(ARTIST_IDS.lanaDelRey, 100)],
  },
  {
    id: 'art_mj',
    tab: 'artists',
    label: 'Michael Jackson',
    emoji: '🧤',
    subtitle: 'King of Pop',
    accent: '#FACC15',
    singleArtist: true,
    urls: [dzArtistTop(ARTIST_IDS.michaelJackson, 100)],
  },
  {
    id: 'art_queen',
    tab: 'artists',
    label: 'Queen',
    emoji: '👑',
    subtitle: 'Stadium Rock',
    accent: '#F59E0B',
    singleArtist: true,
    urls: [dzArtistTop(ARTIST_IDS.queen, 100)],
  },
  {
    id: 'art_sza',
    tab: 'artists',
    label: 'SZA',
    emoji: '🌊',
    subtitle: 'CTRL & SOS',
    accent: '#14B8A6',
    singleArtist: true,
    urls: [dzArtistTop(ARTIST_IDS.sza, 80)],
  },
  {
    id: 'art_badbunny',
    tab: 'artists',
    label: 'Bad Bunny',
    emoji: '🐰',
    subtitle: 'Latin Superstar',
    accent: '#FB7185',
    singleArtist: true,
    urls: [dzArtistTop(ARTIST_IDS.badBunny, 100)],
  },
  {
    id: 'art_coldplay',
    tab: 'artists',
    label: 'Coldplay',
    emoji: '🌌',
    subtitle: 'Arena Anthems',
    accent: '#6366F1',
    singleArtist: true,
    urls: [dzArtistTop(ARTIST_IDS.coldplay, 100)],
  },
  {
    id: 'art_eminem',
    tab: 'artists',
    label: 'Eminem',
    emoji: '🎙️',
    subtitle: 'Shady Classics',
    accent: '#94A3B8',
    singleArtist: true,
    urls: [dzArtistTop(ARTIST_IDS.eminem, 100)],
  },
];

export function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Strips edition/remaster/feat noise so duplicate versions of the same song
 * ("Blank Space" vs "Blank Space (Taylor's Version)") don't repeat inside a pool.
 */
export function trackDedupeKey(track: { title: string; artist: string }): string {
  const cleanTitle = track.title
    .toLowerCase()
    .replace(/\([^)]*(version|remaster|edit|live|mono|stereo|feat|ft\.|deluxe|acoustic|demo|mix|bonus)[^)]*\)/gi, '')
    .replace(/\[[^\]]*\]/g, '')
    .replace(/-\s*(remaster|radio edit|live|mono|stereo|single|acoustic|from the vault).*/gi, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  const cleanArtist = track.artist
    .toLowerCase()
    .split(/,|&|\bfeat\b|\bft\b/i)[0]
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  return `${cleanTitle}::${cleanArtist}`;
}

export function dedupeTracks(tracks: DeezerTrack[]): DeezerTrack[] {
  const seenIds = new Set<number>();
  const seenKeys = new Set<string>();
  const out: DeezerTrack[] = [];

  for (const t of tracks) {
    if (!t.id || seenIds.has(t.id)) continue;
    const key = trackDedupeKey(t);
    if (!key || key === '::' || seenKeys.has(key)) continue;
    seenIds.add(t.id);
    seenKeys.add(key);
    out.push(t);
  }
  return out;
}

export function fetchDeezerJsonpRaw<T = Record<string, unknown>>(baseUrl: string, timeoutMs = 9500): Promise<T[]> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') {
      reject(new Error('Window unavailable'));
      return;
    }
    const cbName = `__dzCb_${Date.now()}_${Math.floor(Math.random() * 1e7)}`;
    const script = document.createElement('script');
    const win = window as unknown as Record<string, unknown>;
    let settled = false;

    const cleanup = () => {
      try {
        delete win[cbName];
      } catch {
        win[cbName] = undefined;
      }
      script.remove();
    };

    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('Deezer request timed out'));
    }, timeoutMs);

    win[cbName] = (payload: { data?: T[]; error?: { message?: string } }) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      cleanup();

      if (payload?.error) {
        reject(new Error(payload.error.message || 'Deezer API error'));
        return;
      }
      resolve(Array.isArray(payload?.data) ? payload.data : []);
    };

    script.onerror = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      cleanup();
      reject(new Error('Unable to reach Deezer. Check your internet connection.'));
    };

    const sep = baseUrl.includes('?') ? '&' : '?';
    script.src = `${baseUrl}${sep}output=jsonp&callback=${cbName}`;
    script.async = true;
    document.body.appendChild(script);
  });
}

function mapRawTracks(raw: Array<Record<string, unknown>>): DeezerTrack[] {
  const out: DeezerTrack[] = [];
  for (const item of raw) {
    const id = Number(item?.id);
    const preview = typeof item?.preview === 'string' ? item.preview : '';
    const titleRaw =
      typeof item?.title_short === 'string' && item.title_short.trim()
        ? item.title_short.trim()
        : typeof item?.title === 'string'
          ? item.title.trim()
          : '';
    const artistObj = item?.artist as { name?: string } | undefined;
    const albumObj = item?.album as { cover_medium?: string; cover?: string } | undefined;
    const artist = typeof artistObj?.name === 'string' ? artistObj.name.trim() : 'Unknown Artist';
    const cover =
      typeof albumObj?.cover_medium === 'string'
        ? albumObj.cover_medium
        : typeof albumObj?.cover === 'string'
          ? albumObj.cover
          : '';

    if (!id || !preview.startsWith('http') || !titleRaw) continue;
    // Skip ultra-spammy titles or pure karaoke covers
    if (titleRaw.length > 72) continue;
    if (/karaoke|originally performed by|made famous by|8-bit|lullaby version/i.test(titleRaw)) continue;
    out.push({ id, title: titleRaw, artist, preview, cover });
  }
  return out;
}

export async function fetchTracksFromUrls(urls: string[]): Promise<DeezerTrack[]> {
  const results = await Promise.allSettled(urls.map((u) => fetchDeezerJsonpRaw(u)));
  const combined: DeezerTrack[] = [];
  for (const res of results) {
    if (res.status === 'fulfilled') {
      combined.push(...mapRawTracks(res.value));
    }
  }
  return dedupeTracks(combined);
}

/**
 * Smart custom search: checks if query matches a real Deezer artist first
 * so searching "Taylor Swift", "NewJeans", or "Arthur Nery" loads their real top tracks
 * without spammy search results. Falls back / merges with song search for genres/vibes!
 */
export async function searchCustomPack(query: string): Promise<{ tracks: DeezerTrack[]; displayTitle: string }> {
  const trimmed = query.trim();
  const qNorm = trimmed.toLowerCase();

  let artistTracks: DeezerTrack[] = [];
  let matchedArtistName = '';

  try {
    const artistResults = await fetchDeezerJsonpRaw<Record<string, unknown>>(
      `https://api.deezer.com/search/artist?q=${encodeURIComponent(trimmed)}&limit=5`,
    );
    const exact =
      artistResults.find((a) => typeof a?.name === 'string' && a.name.trim().toLowerCase() === qNorm) ??
      artistResults.find(
        (a) => typeof a?.name === 'string' && a.name.trim().toLowerCase().includes(qNorm) && Number(a?.nb_fan ?? 0) > 25000,
      );
    if (exact?.id) {
      matchedArtistName = String(exact.name);
      artistTracks = await fetchTracksFromUrls([dzArtistTop(Number(exact.id), 100)]);
    }
  } catch {
    // Ignore artist lookup errors and fall back to general track search
  }

  // If we found a strong artist discography (>= 12 songs), use it directly for clean artist quizzes
  if (artistTracks.length >= 12) {
    return { tracks: artistTracks, displayTitle: matchedArtistName || trimmed };
  }

  const searchTracks = await fetchTracksFromUrls([dzSearch(trimmed, 80, 0), dzSearch(`${trimmed} hits`, 50, 0)]);
  const merged = dedupeTracks([...artistTracks, ...searchTracks]);
  return { tracks: merged, displayTitle: trimmed };
}

// ──────────────────── Persistent Anti-Repeat History ────────────────────
const STORAGE_KEY = 'clashpop_gts_used_v1';
const MAX_IDS_PER_PACK = 400;

type UsedStore = Record<string, string[]>;

function readUsedStore(): UsedStore {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as UsedStore) : {};
  } catch {
    return {};
  }
}

function writeUsedStore(store: UsedStore) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadPlayedKeys(packId: string): Set<string> {
  if (typeof window === 'undefined') return new Set();
  const store = readUsedStore();
  const list = Array.isArray(store[packId]) ? store[packId] : [];
  return new Set(list);
}

export function savePlayedKeys(packId: string, keys: Set<string>) {
  if (typeof window === 'undefined') return;
  const store = readUsedStore();
  const arr = Array.from(keys);
  store[packId] = arr.length > MAX_IDS_PER_PACK ? arr.slice(arr.length - MAX_IDS_PER_PACK) : arr;
  writeUsedStore(store);
}

export function clearPlayedKeys(packId?: string) {
  if (typeof window === 'undefined') return;
  if (!packId) {
    writeUsedStore({});
    return;
  }
  const store = readUsedStore();
  delete store[packId];
  writeUsedStore(store);
}

export function getPlayedCounts(): Record<string, number> {
  if (typeof window === 'undefined') return {};
  const store = readUsedStore();
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(store)) {
    if (Array.isArray(v)) out[k] = v.length;
  }
  return out;
}
