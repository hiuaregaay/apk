export type SquadSportId =
  | 'squad_basketball_4v4'
  | 'rune_rugby_4v4'
  | 'hover_discs_4v4'
  | 'magma_poktapok_4v4'
  | 'aqua_polo_4v4'
  | 'dragon_egg_4v4';

export interface SquadSportTheme {
  id: SquadSportId;
  title: string;
  tagline: string;
  winScore: number;
  shotClockSec: number;
  bgHex: number;
  apronHex: number;
  floorMode: 'maple' | 'rune_stone' | 'cyber_grid' | 'aztec_lava' | 'aqua_pool' | 'galleon_wood';
  goalMode: 'hoop' | 'rune_portal' | 'plasma_pylon' | 'stone_ring' | 'polo_cage' | 'dragon_nest';
  ballMode: 'basketball' | 'chaos_orb' | 'cyber_disc' | 'magma_ball' | 'hydro_ball' | 'dragon_egg';
  hatMode: 'headband' | 'knight_helm' | 'cyber_visor' | 'feather_crown' | 'swim_cap' | 'bandana';
  goalHeight: number;
  goalRadius: number;
  /** Carrier move speed multiplier (<1 encourages ultimate-frisbee passing, >1 fast carry) */
  carrierSpeedMult: number;
  /** Whether carrying across the opponent goal box grants an Endzone Rush score */
  allowEndzoneRush: boolean;
  /** Mid-court obstacle pillars that bounce balls & passes */
  hasMidPillars: boolean;
  /** Low-drag water glide feel */
  waterGlide: boolean;
  /** Disc flies flatter with lower gravity */
  flatFlight: boolean;
  blueColor: string;
  blueDark: string;
  blueAccentHex: number;
  redColor: string;
  redDark: string;
  redAccentHex: number;
  rimHex: number;
  scoreTerms: {
    twoPt: string;
    threePt: string;
    close: string;
    pass: string;
    steal: string;
    juke: string;
    block: string;
    shotLabel: string;
    closeLabel: string;
    dunkLabel: string;
  };
}

export const SQUAD_SPORT_THEMES: Record<SquadSportId, SquadSportTheme> = {
  squad_basketball_4v4: {
    id: 'squad_basketball_4v4',
    title: 'Court Switch 4v4',
    tagline: '4v4 Squad Basketball · Pass to Take Control',
    winScore: 15,
    shotClockSec: 18,
    bgHex: 0x0b1220,
    apronHex: 0x0b1220,
    floorMode: 'maple',
    goalMode: 'hoop',
    ballMode: 'basketball',
    hatMode: 'headband',
    goalHeight: 3.45,
    goalRadius: 0.54,
    carrierSpeedMult: 0.9,
    allowEndzoneRush: false,
    hasMidPillars: false,
    waterGlide: false,
    flatFlight: false,
    blueColor: '#0ea5e9',
    blueDark: '#0369a1',
    blueAccentHex: 0x38bdf8,
    redColor: '#ef4444',
    redDark: '#991b1b',
    redAccentHex: 0xf87171,
    rimHex: 0xf97316,
    scoreTerms: {
      twoPt: 'BUCKET! +2',
      threePt: 'THREE! +3',
      close: 'SLAM DUNK! +2',
      pass: 'PASS!',
      steal: 'STEAL!',
      juke: 'CROSSOVER!',
      block: 'BLOCKED!',
      shotLabel: 'SHOOT',
      closeLabel: 'LAYUP',
      dunkLabel: 'DUNK!',
    },
  },
  rune_rugby_4v4: {
    id: 'rune_rugby_4v4',
    title: 'Crystal Blitz 4v4',
    tagline: '4v4 Arcane Relic Blitz · Pass to Take Control',
    winScore: 16,
    shotClockSec: 18,
    bgHex: 0x100b24,
    apronHex: 0x0b0718,
    floorMode: 'rune_stone',
    goalMode: 'rune_portal',
    ballMode: 'chaos_orb',
    hatMode: 'knight_helm',
    goalHeight: 2.55,
    goalRadius: 0.95,
    carrierSpeedMult: 0.94,
    allowEndzoneRush: true,
    hasMidPillars: false,
    waterGlide: false,
    flatFlight: false,
    blueColor: '#2563eb',
    blueDark: '#1e3a8a',
    blueAccentHex: 0x60a5fa,
    redColor: '#dc2626',
    redDark: '#7f1d1d',
    redAccentHex: 0xfb7185,
    rimHex: 0xa855f7,
    scoreTerms: {
      twoPt: 'PORTAL GOAL! +2',
      threePt: 'ARCANE SNIPE! +3',
      close: 'BLITZ SLAM! +3',
      pass: 'RELAY!',
      steal: 'BASH STEAL!',
      juke: 'PHASE DODGE!',
      block: 'WARDED!',
      shotLabel: 'HURL',
      closeLabel: 'GATE SLAM',
      dunkLabel: 'BLITZ TD!',
    },
  },
  hover_discs_4v4: {
    id: 'hover_discs_4v4',
    title: 'Cyber Disc 4v4',
    tagline: '4v4 Ultimate Cyber Disc · Pass to Advance',
    winScore: 15,
    shotClockSec: 16,
    bgHex: 0x050a14,
    apronHex: 0x04070f,
    floorMode: 'cyber_grid',
    goalMode: 'plasma_pylon',
    ballMode: 'cyber_disc',
    hatMode: 'cyber_visor',
    goalHeight: 2.2,
    goalRadius: 0.88,
    carrierSpeedMult: 0.56,
    allowEndzoneRush: false,
    hasMidPillars: false,
    waterGlide: false,
    flatFlight: true,
    blueColor: '#06b6d4',
    blueDark: '#155e75',
    blueAccentHex: 0x22d3ee,
    redColor: '#f43f5e',
    redDark: '#881337',
    redAccentHex: 0xfb7185,
    rimHex: 0x22d3ee,
    scoreTerms: {
      twoPt: 'PYLON HIT! +2',
      threePt: 'HYPER DISC! +3',
      close: 'CORE DIVE! +2',
      pass: 'DISC PASS!',
      steal: 'INTERCEPT!',
      juke: 'BLINK!',
      block: 'DEFLECTED!',
      shotLabel: 'THROW',
      closeLabel: 'FLICK',
      dunkLabel: 'CORE SLAM!',
    },
  },
  magma_poktapok_4v4: {
    id: 'magma_poktapok_4v4',
    title: 'Volcano Crownball',
    tagline: '4v4 Aztec Lava Ringball · Pass Around Pillars',
    winScore: 15,
    shotClockSec: 18,
    bgHex: 0x1c0d07,
    apronHex: 0x140804,
    floorMode: 'aztec_lava',
    goalMode: 'stone_ring',
    ballMode: 'magma_ball',
    hatMode: 'feather_crown',
    goalHeight: 3.1,
    goalRadius: 0.72,
    carrierSpeedMult: 0.92,
    allowEndzoneRush: false,
    hasMidPillars: true,
    waterGlide: false,
    flatFlight: false,
    blueColor: '#0284c7',
    blueDark: '#0c4a6e',
    blueAccentHex: 0x38bdf8,
    redColor: '#ea580c',
    redDark: '#7c2d12',
    redAccentHex: 0xfb923c,
    rimHex: 0xfacc15,
    scoreTerms: {
      twoPt: 'RING SHOT! +2',
      threePt: 'SOLAR RING! +3',
      close: 'METEOR SLAM! +2',
      pass: 'TOSS!',
      steal: 'CHECK!',
      juke: 'DASH!',
      block: 'STONE BLOCK!',
      shotLabel: 'FIRE',
      closeLabel: 'CHIP',
      dunkLabel: 'METEOR!',
    },
  },
  aqua_polo_4v4: {
    id: 'aqua_polo_4v4',
    title: 'Splash Polo 4v4',
    tagline: '4v4 Hydro Pool Squads · Pass & Skip Shots',
    winScore: 14,
    shotClockSec: 18,
    bgHex: 0x06293d,
    apronHex: 0x0a3952,
    floorMode: 'aqua_pool',
    goalMode: 'polo_cage',
    ballMode: 'hydro_ball',
    hatMode: 'swim_cap',
    goalHeight: 1.55,
    goalRadius: 1.25,
    carrierSpeedMult: 0.88,
    allowEndzoneRush: false,
    hasMidPillars: false,
    waterGlide: true,
    flatFlight: false,
    blueColor: '#0ea5e9',
    blueDark: '#0369a1',
    blueAccentHex: 0x7dd3fc,
    redColor: '#ef4444',
    redDark: '#991b1b',
    redAccentHex: 0xfca5a5,
    rimHex: 0xfacc15,
    scoreTerms: {
      twoPt: 'SPLASH GOAL! +2',
      threePt: '5M ROCKET! +3',
      close: 'TIP-IN! +2',
      pass: 'AQUA PASS!',
      steal: 'SPLASH STEAL!',
      juke: 'HYDRO SURGE!',
      block: 'SAVED!',
      shotLabel: 'SKIP SHOT',
      closeLabel: 'TIP IN',
      dunkLabel: 'POWER TIP!',
    },
  },
  dragon_egg_4v4: {
    id: 'dragon_egg_4v4',
    title: 'Dragon Egg Dash',
    tagline: '4v4 Sky-Galleon Raid · Pass & Nest the Egg',
    winScore: 15,
    shotClockSec: 18,
    bgHex: 0x16120c,
    apronHex: 0x0c1b29,
    floorMode: 'galleon_wood',
    goalMode: 'dragon_nest',
    ballMode: 'dragon_egg',
    hatMode: 'bandana',
    goalHeight: 2.95,
    goalRadius: 0.72,
    carrierSpeedMult: 0.9,
    allowEndzoneRush: false,
    hasMidPillars: false,
    waterGlide: false,
    flatFlight: false,
    blueColor: '#0284c7',
    blueDark: '#1e3a8a',
    blueAccentHex: 0x38bdf8,
    redColor: '#e11d48',
    redDark: '#881337',
    redAccentHex: 0xfda4af,
    rimHex: 0xf59e0b,
    scoreTerms: {
      twoPt: 'NESTED! +2',
      threePt: 'LONG RAID! +3',
      close: 'NEST DROP! +2',
      pass: 'TOSS!',
      steal: 'PLUNDER!',
      juke: 'LEAP!',
      block: 'PARRIED!',
      shotLabel: 'TOSS',
      closeLabel: 'DROP',
      dunkLabel: 'NEST SLAM!',
    },
  },
};
