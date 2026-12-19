import heroShowcaseImg from '../../assets/images/arcade_hero_showcase_1797494920286.jpg';
import bombPanicImg from '../../assets/images/game_bomb_panic_1797494922280.jpg';
import bugBashImg from '../../assets/images/game_bug_bash_1797500668679.jpg';
import chaosArenaImg from '../../assets/images/game_chaos_arena_1797494922640.jpg';
import colorRushImg from '../../assets/images/game_color_rush_1797494923240.jpg';
import crystalHeistImg from '../../assets/images/game_crystal_heist_1797500667508.jpg';
import gravityChaosImg from '../../assets/images/game_gravity_chaos_1797494921860.jpg';
import lavaLapsImg from '../../assets/images/game_lava_laps_1797500667868.jpg';
import pizzaPanicImg from '../../assets/images/game_pizza_panic_1797500667113.jpg';
import slimeballScrambleImg from '../../assets/images/game_slimeball_scramble_1797500666658.jpg';
import tinyTankTacticsImg from '../../assets/images/game_tiny_tank_tactics_1797500668720.jpg';
import treasureTroubleImg from '../../assets/images/game_treasure_trouble_1797494925438.jpg';
import { GameId } from '../types';

export const ARCADE_HERO_ART = heroShowcaseImg;

export const GAME_ART: Partial<Record<GameId, string>> = {
  chaos_arena: chaosArenaImg,
  bomb_panic: bombPanicImg,
  color_rush: colorRushImg,
  gravity_chaos: gravityChaosImg,
  treasure_trouble: treasureTroubleImg,
  slimeball_scramble: slimeballScrambleImg,
  pizza_panic: pizzaPanicImg,
  crystal_heist: crystalHeistImg,
  bug_bash: bugBashImg,
  lava_laps: lavaLapsImg,
  tiny_tank_tactics: tinyTankTacticsImg,
};

const imageCache = new Map<string, HTMLImageElement>();

export function getLoadedArtImage(url?: string): HTMLImageElement | null {
  if (!url || typeof Image === 'undefined') return null;
  let img = imageCache.get(url);
  if (!img) {
    img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = url;
    imageCache.set(url, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}
