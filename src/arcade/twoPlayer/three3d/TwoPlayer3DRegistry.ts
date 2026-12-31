import { TwoPlayerGameId } from '../../types';

/**
 * Only Basketball 2P stays in native Three.js WebGL;
 * all newly rebuilt 2P duels and PokéStack 2D run in crisp custom 2.5D Canvas.
 */
export const TWO_PLAYER_3D_IDS: ReadonlySet<TwoPlayerGameId> = new Set<TwoPlayerGameId>([
  'basketball_2p',
]);

export function isTwoPlayerGame3D(id: TwoPlayerGameId): boolean {
  return TWO_PLAYER_3D_IDS.has(id);
}
