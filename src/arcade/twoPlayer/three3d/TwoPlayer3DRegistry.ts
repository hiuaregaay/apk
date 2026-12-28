import { TwoPlayerGameId } from '../../types';

/**
 * Spatial arena, sports, vehicle & physics games running in native 3D.
 * Classic boards, word/math quizzes, reflex taps, rhythm & 2D stackers run in crisp 2D.
 */
export const TWO_PLAYER_3D_IDS: ReadonlySet<TwoPlayerGameId> = new Set<TwoPlayerGameId>([
  // Core 3D tabletops & sports
  'air_hockey',
  'basketball_2p',
  'bowling_2p',
  'chess',
  'ping_pong',
  'pool_duel',
  'mini_golf',
  'penalty_kicks',
  'volleyball_2p',
  'rocket_soccer_2p',
  'hockey_flick_2p',
  'carrom_2p',
  'archery_2p',
  'neon_darts',
  'knife_hit',
  'sumo_ring',
  'spinner_war',
  // Action & battle 3D arenas
  'tank_duel_2p',
  'snakes_duel',
  'bomb_volley_2p',
  'road_cross_2p',
  'sword_duel',
  'balloon_pop_2p',
  'brick_breaker_2p',
  'space_duel_2p',
  'bumper_drag_2p',
  'laser_maze_2p',
  'gravity_duel_2p',
  'paint_duel_2p',
  'hook_grab_2p',
  'cannon_angle_2p',
  // Dedicated 3D arenas
  'kart_drift_2p',
  'tron_cycles_2p',
  'dodgeball_2p',
  'ice_curling_2p',
  'sky_tiles_2p',
  'turret_clash_2p',
  'laser_tag_2p',
  'crown_dash_2p',
  'pirate_cannons_2p',
  'meteor_arena_2p',
  'pinball_duel_2p',
  'magnet_puck_2p',
  'marble_knockout_2p',
  'boat_race_2p',
  // 4v4 Pass-to-Control Squad Sports
  'squad_basketball_4v4',
  'rune_rugby_4v4',
  'hover_discs_4v4',
  'magma_poktapok_4v4',
  'aqua_polo_4v4',
  'dragon_egg_4v4',
]);

export function isTwoPlayerGame3D(id: TwoPlayerGameId): boolean {
  return TWO_PLAYER_3D_IDS.has(id);
}
