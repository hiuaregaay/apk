export type GameId =
  | 'chaos_arena'
  | 'bomb_panic'
  | 'color_rush'
  | 'gravity_chaos'
  | 'treasure_trouble'
  | 'slimeball_scramble'
  | 'pizza_panic'
  | 'crystal_heist'
  | 'bug_bash'
  | 'magnet_mayhem'
  | 'lava_laps'
  | 'ghost_grab'
  | 'tiny_tank_tactics'
  | 'wacky_workshop'
  | 'hot_potato'
  | 'crown_capture'
  | 'meteor_dodge'
  | 'coin_rush'
  | 'laser_tag'
  | 'hex_drop'
  | 'bumper_cars'
  | 'ice_slide'
  | 'sumo_splash'
  | 'bouncy_castle'
  | 'cannon_royale'
  | 'snowball_fight'
  | 'laser_floor'
  | 'tornado_escape'
  | 'asteroid_field'
  | 'gold_train'
  | 'donut_dash'
  | 'sushi_catch'
  | 'bubble_pop_party'
  | 'flag_frenzy'
  | 'star_chaser'
  | 'carpet_race'
  | 'pinball_brawl'
  | 'sheep_herd'
  | 'paint_bomb'
  | 'rhythm_floor';

export type TwoPlayerGameId =
  | 'ping_pong'
  | 'air_hockey'
  | 'tug_of_war'
  | 'chess'
  | 'tic_tac_toe'
  | 'connect_four'
  | 'spinner_war'
  | 'sumo_ring'
  | 'snakes_duel'
  | 'pool_duel'
  | 'penalty_kicks'
  | 'sword_duel'
  | 'mini_golf'
  | 'knife_hit'
  | 'slap_hands'
  | 'basketball_2p'
  | 'tank_duel_2p'
  | 'bowling_2p'
  | 'neon_darts'
  | 'finger_joust'
  | 'checkers_2p'
  | 'reversi_2p'
  | 'memory_match_2p'
  | 'battleship_2p'
  | 'reaction_duel_2p'
  | 'math_sprint_2p'
  | 'color_tap_2p'
  | 'rps_duel_2p'
  | 'whack_mole_2p'
  | 'simon_echo_2p'
  | 'hockey_flick_2p'
  | 'volleyball_2p'
  | 'carrom_2p'
  | 'archery_2p'
  | 'balloon_pop_2p'
  | 'brick_breaker_2p'
  | 'space_duel_2p'
  | 'road_cross_2p'
  | 'tower_stack_2p'
  | 'bumper_drag_2p';

export type TwoPlayerCategory = 'All' | 'Sports & Physics' | 'Board & Strategy' | 'Reflex & Duel';
export type TwoPlayerOpponentMode = 'local_2p' | 'vs_cpu';

export interface TournamentHistoryEntry {
  roundIndex: number;
  gameId: GameId | TwoPlayerGameId;
  gameTitle: string;
  winners: number[]; // 0-based player indices
  pointsAwarded: number[]; // length === playerCount
  summary: string;
}

export interface TournamentState {
  active: boolean;
  mode: '2p' | 'party';
  playerCount: 2 | 3 | 4;
  opponentMode: TwoPlayerOpponentMode;
  queue: (GameId | TwoPlayerGameId)[];
  currentIndex: number; // 0..6
  scores: number[]; // cumulative tournament points per player
  history: TournamentHistoryEntry[];
  phase: 'intro' | 'playing' | 'standings' | 'podium';
}

export interface TwoPlayerCatalogEntry {
  id: TwoPlayerGameId;
  title: string;
  tagline: string;
  category: Exclude<TwoPlayerCategory, 'All'>;
  controlStyle: string;
  description: string;
  accentColor: string;
  cardBg: string;
  winTarget: string;
  howToPlay: string[];
  previewImage?: string;
}

export type GameCategory = 'All' | 'Action' | 'Party' | 'Sports' | 'Co-op' | 'Racing';

export type CharacterId =
  | 'volt_knight'
  | 'blaze_fox'
  | 'nova_bot'
  | 'shadow_ninja'
  | 'astro_bear'
  | 'turbo_mech';

export type DifficultyLevel = 'chill' | 'normal' | 'mayhem';

export interface PlayerColorSpec {
  index: number; // 0..3
  label: string; // P1..P4
  hex: string;
  darkHex: string;
  lightHex: string;
  glowHex: string;
  keyHintMove: string;
  keyHintAct1: string;
  keyHintAct2: string;
}

export interface PlayerProfile {
  index: number;
  characterId: CharacterId;
  color: PlayerColorSpec;
}

export interface MatchSettings {
  gameId: GameId;
  playerCount: 2 | 3 | 4;
  roundsToWin: 1 | 3 | 5;
  roundDuration: 45 | 60 | 90;
  scoreLimit: number;
  difficulty: DifficultyLevel;
  arenaIndex: number;
  teamMode?: boolean;
  coopMode?: boolean;
}

export type ControlSize = 'compact' | 'medium' | 'large';
export type ButtonLayoutMode = 'buttons_right' | 'buttons_left';
export type GraphicsQuality = 'low' | 'medium' | 'high';

export interface ArcadeSettings {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
  screenShake: boolean;
  graphicsQuality: GraphicsQuality;
  tabletopFlipTopPlayers: boolean;
  showTouchControls: 'auto' | 'always' | 'off';
  joystickSize: ControlSize;
  buttonSize: ControlSize;
  buttonLayout: ButtonLayoutMode;
  joystickSensitivity: number;
  simplifiedControls: boolean;
}

export interface GameCatalogEntry {
  id: GameId;
  title: string;
  tagline: string;
  genre: string;
  category: Exclude<GameCategory, 'All'>;
  description: string;
  coverImage?: string;
  minPlayers: number;
  maxPlayers: number;
  accentColor: string;
  bgGradient: string;
  action1Label: string;
  action2Label: string;
  arenas: { name: string; subtitle: string }[];
  howToPlay: string[];
  defaultDuration: 45 | 60 | 90;
  scoreLabel: string;
  supportsTeamMode?: boolean;
  teamModeLabel?: string;
  supportsCoopToggle?: boolean;
  coopToggleLabel?: string;
  coopOnly?: boolean;
}

export interface PlayerInputState {
  moveX: number; // -1..1
  moveY: number; // -1..1
  action1Held: boolean;
  action1Pressed: boolean;
  action2Held: boolean;
  action2Pressed: boolean;
}

export interface RoundScoreEntry {
  playerIndex: number;
  roundScore: number;
  alive: boolean;
  placement: number;
  statText: string;
}

export interface RoundResult {
  winnerIndices: number[];
  reason: string;
  entries: RoundScoreEntry[];
  isCoopWin?: boolean;
}

export interface HudPlayerSnapshot {
  index: number;
  label: string;
  hex: string;
  alive: boolean;
  hp: number;
  score: number;
  roundWins: number;
  statusTag?: string;
}

export interface ArcadeHudSnapshot {
  timeRemaining: number;
  roundNumber: number;
  totalRoundsToWin: number;
  bannerText: string | null;
  players: HudPlayerSnapshot[];
  territoryPcts?: number[];
  gravityLabel?: string;
  teamScores?: [number, number];
  coopProgress?: { score: number; target: number; label: string };
  orders?: string[];
  waveLabel?: string;
}
