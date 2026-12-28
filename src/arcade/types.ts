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
  | 'bumper_drag_2p'
  | 'laser_maze_2p'
  | 'gravity_duel_2p'
  | 'rocket_soccer_2p'
  | 'bomb_volley_2p'
  | 'paint_duel_2p'
  | 'kart_drift_2p'
  | 'tron_cycles_2p'
  | 'dodgeball_2p'
  | 'ice_curling_2p'
  | 'sky_tiles_2p'
  | 'turret_clash_2p'
  | 'laser_tag_2p'
  | 'crown_dash_2p'
  | 'pirate_cannons_2p'
  | 'meteor_arena_2p'
  | 'pinball_duel_2p'
  | 'magnet_puck_2p'
  | 'marble_knockout_2p'
  | 'boat_race_2p'
  | 'chain_pop_2p'
  | 'word_blitz_2p'
  | 'hook_grab_2p'
  | 'piano_clash_2p'
  | 'bomb_sweeper_2p'
  | 'cannon_angle_2p'
  | 'poke_stack_2p'
  | 'mlbb_stack_2p'
  | 'fruit_slice_2p'
  | 'dino_sprint_2p'
  | 'block_drop_2p'
  | 'flappy_race_2p'
  | 'block_blast_2p'
  | 'shadow_draw_2p'
  | 'gravity_sling_2p'
  | 'sand_dig_2p'
  | 'rope_cut_2p'
  | 'magnet_maze_2p'
  | 'blind_spy_2p'
  | 'laser_prism_2p'
  | 'pipe_panic_2p'
  | 'territory_slice_2p'
  | 'auction_bluff_2p'
  | 'wind_sail_2p'
  | 'balance_scale_2p'
  | 'sonar_sub_2p'
  | 'sound_lock_2p'
  | 'chain_domino_2p'
  | 'hex_conquer_2p'
  | 'portal_pong_2p'
  | 'clock_slice_2p'
  | 'tether_climb_2p'
  | 'color_mix_2p'
  | 'guess_the_song_2p'
  | 'guess_the_flag_2p'
  | 'real_fake_flag_2p'
  | 'squad_basketball_4v4'
  | 'rune_rugby_4v4'
  | 'hover_discs_4v4'
  | 'magma_poktapok_4v4'
  | 'aqua_polo_4v4'
  | 'dragon_egg_4v4';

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

