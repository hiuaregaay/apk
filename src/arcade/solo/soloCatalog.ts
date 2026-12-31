export type SoloGameId = 'solar_temple_solo' | 'sundae_slide_solo' | 'pitch_striker_solo';

export interface SoloCatalogEntry {
  id: SoloGameId;
  title: string;
  subtitle: string;
  inspiredBy: string;
  aspect: string;
  genre: string;
  accentHex: string;
  coverImage?: string;
  description: string;
  controls: { key: string; label: string }[];
  bestScoreKey: string;
  bestWaveKey: string;
  bestScoreLabel: string;
  bestWaveLabel: string;
}

export const SOLO_GAMES: SoloCatalogEntry[] = [
  {
    id: 'solar_temple_solo',
    title: 'Relic Runner',
    subtitle: 'Lava Skull Tile Dodge',
    inspiredBy: 'Top-Down 2.5D Temple',
    aspect: 'Full Arena · 1P',
    genre: 'Action Dodge',
    accentHex: '#F97316',
    description:
      'Sprint across an elevated stone skull grid dodging red stickman chasers while scooping glowing golden relics.',
    controls: [
      { key: 'WASD / DRAG', label: 'Run Stickman' },
    ],
    bestScoreKey: 'clashpop_relic_runner_best_v1',
    bestWaveKey: 'clashpop_relic_runner_wave_v1',
    bestScoreLabel: 'BEST RELICS',
    bestWaveLabel: 'BEST STAGE',
  },
  {
    id: 'sundae_slide_solo',
    title: 'Sundae Drift',
    subtitle: 'Ice Cream Bumper Rink',
    inspiredBy: 'Top-Down 2.5D Winter Rink',
    aspect: 'Full Arena · 1P',
    genre: 'Drift Arcade',
    accentHex: '#38BDF8',
    description:
      'Slide across a glossy glacial ice rink wearing a bobble hat, banking off giant frosted ice cream scoops to grab coins.',
    controls: [
      { key: 'WASD / DRAG', label: 'Drift & Steer' },
    ],
    bestScoreKey: 'clashpop_sundae_drift_best_v1',
    bestWaveKey: 'clashpop_sundae_drift_wave_v1',
    bestScoreLabel: 'BEST SCORE',
    bestWaveLabel: 'BEST RINK',
  },
  {
    id: 'pitch_striker_solo',
    title: 'Penalty Striker',
    subtitle: 'Curve Past Diving Keepers',
    inspiredBy: 'Top-Down 2.5D Pitch',
    aspect: 'Full Arena · 1P',
    genre: 'Sports Aim',
    accentHex: '#22C55E',
    description:
      'Tap or click toward open net corners to rip crisp shots past the speeding stickman goalkeeper on lush striped turf.',
    controls: [
      { key: 'CLICK / TAP', label: 'Aim & Shoot' },
    ],
    bestScoreKey: 'clashpop_penalty_striker_best_v1',
    bestWaveKey: 'clashpop_penalty_striker_wave_v1',
    bestScoreLabel: 'BEST GOALS',
    bestWaveLabel: 'STREAK',
  },
];
