export type GameId =
  | 'stickman_soccer'
  | 'lava_tiles'
  | 'temple_relics'
  | 'ice_cream_bumpers'
  | 'paint_splash_turf'
  | 'bomb_hot_potato'
  | 'tank_duel_arena'
  | 'crown_stadium'
  | 'cannon_raft'
  | 'boulder_canyon'
  | 'quick_draw'
  | 'ring_hop'
  // Restored classic party games
  | 'bomb_panic'
  | 'bug_bash'
  | 'coin_rush'
  | 'color_rush'
  | 'crown_capture'
  | 'crystal_heist'
  | 'ghost_grab'
  | 'gravity_chaos'
  | 'hex_drop'
  | 'hot_potato'
  | 'laser_tag'
  | 'lava_laps'
  | 'magnet_mayhem'
  | 'meteor_dodge'
  | 'pizza_panic'
  | 'slimeball_scramble'
  | 'tiny_tank_tactics'
  | 'treasure_trouble'
  | 'wacky_workshop';

export type TwoPlayerGameId =
  | 'bumper_flip_2p'
  | 'turbo_eight_2p'
  | 'wind_bow_2p'
  | 'canyon_jump_2p'
  | 'pop_range_2p'
  | 'flip_dash_2p'
  | 'chip_goal_2p'
  | 'brick_pong_2p'
  | 'bullseye_301_2p'
  | 'basketball_2p'
  | 'poke_stack_2p'
  | 'soccer_1v1_2p'
  | 'gladiator_sumo_2p'
  | 'tank_clash_2p'
  | 'temple_gem_2p'
  | 'ice_hockey_2p'
  | 'lava_duel_2p'
  | 'racket_clash_2p'
  | 'archery_duel_2p'
  | 'tug_war_2p'
  | 'reflex_slap_2p'
  // Restored classic 2-player games
  | 'air_hockey_classic'
  | 'block_blast_2p'
  | 'bowling_2p'
  | 'chess_2p'
  | 'connect_four_2p'
  | 'fruit_slice_2p'
  | 'dino_sprint_2p'
  | 'block_drop_2p'
  | 'flappy_race_2p'
  | 'darts_classic_2p'
  | 'finger_joust_2p'
  | 'guess_flag_2p'
  | 'guess_song_2p'
  | 'hero_stack_2p'
  | 'knife_hit_2p'
  | 'mini_golf_2p'
  | 'penalty_kicks_2p'
  | 'ping_pong_2p'
  | 'pool_duel_2p'
  | 'real_fake_flag_2p'
  | 'slap_hands_2p'
  | 'snakes_duel_2p'
  | 'spinner_war_2p'
  | 'sumo_ring_classic_2p'
  | 'sword_duel_2p'
  | 'tank_duel_classic_2p'
  | 'tic_tac_toe_2p'
  | 'tug_of_war_classic_2p'
  | 'checkers_2p'
  | 'reversi_2p'
  | 'memory_match_2p'
  | 'battleship_2p';

export type TwoPlayerCategory = 'All' | 'Sports & Physics' | 'Board & Strategy' | 'Reflex & Duel';
export type TwoPlayerOpponentMode = 'local_2p' | 'vs_cpu';
export type BotDifficulty = 'easy' | 'normal' | 'hard';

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
  controlMode?: 'joystick' | 'tap' | 'custom';
  isNew?: boolean;
  isClassic?: boolean;
  isTurnBased?: boolean;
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
  controlMode?: 'joystick' | 'tap' | 'custom';
  isClassic?: boolean;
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

export type BoardMapId =
  | 'sunny_island'
  | 'volcano_lava'
  | 'frosty_winter'
  | 'grand_archipelago';

export type AdventureWinMode = 'trophy_hunt' | 'race_to_end';

export type BoardTileKind = 'normal' | 'coin_bonus' | 'hazard' | 'warp' | 'finish' | 'shop';

export interface BoardNode {
  id: string;
  x: number;
  y: number;
  kind: BoardTileKind;
  nextNodeIds: string[];
  label?: string;
  coinDelta?: number;
  knockbackSteps?: number;
  warpToNodeId?: string;
  shopCost?: number;
  shopBoostSteps?: number;
  trophyCandidate?: boolean;
  raceProgress?: number; // 0..100+ track progress along Race to the End
}

export type AdventureTurnPhase =
  | 'SETUP'
  | 'TURN_ORDER_ROLL'
  | 'TURN_START'
  | 'ROLLING'
  | 'MOVING'
  | 'JUNCTION_CHOICE'
  | 'TILE_EVENT'
  | 'ROUND_MINIGAME'
  | 'VICTORY';

export type EquipmentCategory = 'headgear' | 'aura' | 'weapon';
export type HeadgearId =
  | 'none'
  | 'crown'
  | 'pirate_hat'
  | 'viking_helmet'
  | 'halo'
  | 'ninja_band'
  | 'wizard_hat';
export type AuraId =
  | 'none'
  | 'angel_wings'
  | 'jet_pack'
  | 'flame_aura'
  | 'hero_cape'
  | 'dual_jet_wings';
export type WeaponId =
  | 'none'
  | 'rocket_launcher'
  | 'grenade_launcher'
  | 'plasma_cannon'
  | 'blaster_gun'
  | 'laser_pistol'
  | 'boomerang';
export type EquipmentItemId = Exclude<HeadgearId | AuraId | WeaponId, 'none'>;

export interface PlayerEquipmentLoadout {
  headgear: HeadgearId;
  aura: AuraId;
  weapon: WeaponId;
}

export type AdventureItemId =
  | 'grenade_launcher'
  | 'rocket_ship'
  | 'teleporter'
  | 'medkit'
  | 'mega_potion'
  | 'shield_bubble'
  | 'coin_magnet'
  | 'lightning_zap'
  | 'swap_wand'
  | 'banana_trap';

export interface AdventureBoardTrap {
  id?: string;
  nodeId: string;
  ownerIndex: number;
  itemId: 'banana_trap';
}

export interface BoardPlayerState {
  playerIndex: number;
  isBot: boolean;
  color: string;
  currentNodeId: string;
  coins: number;
  trophies: number;
  hp: number;
  maxHp: number;
  shield?: boolean;
  items: AdventureItemId[];
  rollsCount: number;
  miniGameWins: number;
  tilesMoved: number;
  lastPlacement?: number;
  turnOrderRoll?: number;
  headgear?: HeadgearId;
  aura?: AuraId;
  weapon?: WeaponId;
}

export interface AdventureCoinPayout {
  playerIndex: number;
  placement: number;
  coinsAwarded: number;
  itemAwarded?: AdventureItemId;
}

export interface AdventureMatchState {
  id: string;
  mapId: BoardMapId;
  winMode: AdventureWinMode;
  playerCount: 2 | 3 | 4;
  targetTrophies: 3 | 5 | 8;
  players: BoardPlayerState[];
  /** Sorted playerIndex array from Highest -> Lowest turn-order roll */
  turnOrder: number[];
  /** Cursor index within turnOrder (0..playerCount-1) */
  turnOrderIndex: number;
  roundNumber: number;
  phase: AdventureTurnPhase;
  trophyNodeId: string;
  traps?: AdventureBoardTrap[];
  usedMiniGameIds: GameId[];
  activeMiniGameId?: GameId;
  lastMiniGamePayouts?: AdventureCoinPayout[];
  winnerIndex?: number;
  updatedAt: number;
}
