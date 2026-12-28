import jadeSightCover from '../../assets/images/solo_jade_fps_cover_1797937318550.jpg';
import skylineTowerCover from '../../assets/images/solo_tower_obby_cover_1797988026054.jpg';
import parrySphereCover from '../../assets/images/solo_parry_sphere_cover_1797988027452.jpg';
import hotelDoorsCover from '../../assets/images/solo_hotel_doors_cover_1797988024336.jpg';
import disasterIslandCover from '../../assets/images/solo_disaster_island_cover_1797988025304.jpg';
import gunLadderCover from '../../assets/images/solo_gun_ladder_cover_1797988027773.jpg';
import wheelDecisionsCover from '../../assets/images/wheel_decisions_cover_1798016547329.jpg';

export type SoloGameId =
  | 'jade_sight_fps'
  | 'skyline_tower'
  | 'parry_sphere'
  | 'hotel_doors'
  | 'disaster_island'
  | 'gun_ladder'
  | 'wheel_of_decisions';

export interface SoloCatalogEntry {
  id: SoloGameId;
  title: string;
  subtitle: string;
  inspiredBy: string;
  aspect: string;
  genre: string;
  accentHex: string;
  coverImage: string;
  description: string;
  controls: { key: string; label: string }[];
  bestScoreKey: string;
  bestWaveKey: string;
  bestScoreLabel: string;
  bestWaveLabel: string;
}

export const SOLO_GAMES: SoloCatalogEntry[] = [
  {
    id: 'jade_sight_fps',
    title: 'Jade Sight',
    subtitle: 'Blox-Style Island Action',
    inspiredBy: 'Inspired by Blox Fruits',
    aspect: '16:9 · 3P ↔ 1P',
    genre: '3D Action RPG',
    accentHex: '#22C55E',
    coverImage: jadeSightCover,
    description:
      'Island action with 3P/1P zoom camera, Shift-Lock reticle, Dragon Storm rifle, Stats/Items/Shop menus, and twin boss waves.',
    controls: [
      { key: 'SHIFT', label: 'Toggle Shift-Lock' },
      { key: 'SCROLL / V', label: 'Zoom 3P ↔ 1P' },
      { key: '1 / 2 / 3', label: 'Combat · Blade · Gun' },
      { key: 'SPACE×2', label: 'Jump & Sky Jump' },
      { key: 'Q', label: 'Flash Dash' },
      { key: '4 / 5', label: 'Beam · Heal' },
    ],
    bestScoreKey: 'duelbox_jade_sight_best_score',
    bestWaveKey: 'duelbox_jade_sight_best_wave',
    bestScoreLabel: 'BEST SCORE',
    bestWaveLabel: 'BEST WAVE',
  },
  {
    id: 'skyline_tower',
    title: 'Skyline Tower',
    subtitle: 'Vertical Laser Obby Climb',
    inspiredBy: 'Inspired by Tower of Hell',
    aspect: '16:9 · 3P Obby',
    genre: '3D Parkour Obby',
    accentHex: '#EC4899',
    coverImage: skylineTowerCover,
    description:
      'Race a 95-second timer up 6 procedural neon obby stages with spinning laser sweepers, disappearing pads, conveyors, and coil boosts.',
    controls: [
      { key: 'WASD', label: 'Run & Climb' },
      { key: 'SPACE', label: 'Jump' },
      { key: 'SHIFT', label: 'Shift-Lock' },
      { key: 'DRAG / SCROLL', label: 'Orbit & Zoom' },
      { key: '1 / 2 / 3', label: 'Speed · Grav · Save' },
    ],
    bestScoreKey: 'duelbox_skyline_tower_best_score',
    bestWaveKey: 'duelbox_skyline_tower_best_wave',
    bestScoreLabel: 'BEST SCORE',
    bestWaveLabel: 'TOWERS CLEARED',
  },
  {
    id: 'parry_sphere',
    title: 'Parry Sphere',
    subtitle: 'Homing Blade Clash Arena',
    inspiredBy: 'Inspired by Blade Ball',
    aspect: '16:9 · 3P Arena',
    genre: 'Reflex Action',
    accentHex: '#EF4444',
    coverImage: parrySphereCover,
    description:
      'Time your blade parry when the glowing crimson sphere locks onto you — deflect it faster toward rivals and win Clash showdowns.',
    controls: [
      { key: 'CLICK / SPACE / F', label: 'Parry Ball' },
      { key: 'WASD', label: 'Arena Strafe' },
      { key: 'Q', label: 'Impulse Dash' },
      { key: 'E', label: 'Freeze Ball' },
      { key: 'SHIFT', label: 'Shift-Lock' },
    ],
    bestScoreKey: 'duelbox_parry_sphere_best_score',
    bestWaveKey: 'duelbox_parry_sphere_best_wave',
    bestScoreLabel: 'BEST SCORE',
    bestWaveLabel: 'BEST WAVE',
  },
  {
    id: 'hotel_doors',
    title: 'Hotel 100',
    subtitle: 'First-Person Room Survival',
    inspiredBy: 'Inspired by DOORS',
    aspect: '16:9 · 1P Horror',
    genre: 'First-Person Escape',
    accentHex: '#F59E0B',
    coverImage: hotelDoorsCover,
    description:
      'Escape 50 numbered hotel rooms! Grab brass keys, avoid fake Dupe doors, hide in wardrobes when lights flicker, and look away from Gaze.',
    controls: [
      { key: 'WASD', label: 'Walk' },
      { key: 'MOUSE', label: 'Look' },
      { key: 'E', label: 'Door / Hide / Key' },
      { key: 'F', label: 'Flashlight' },
      { key: '1 / 2 / 3', label: 'Vit · Heal · Pick' },
    ],
    bestScoreKey: 'duelbox_hotel_doors_best_score',
    bestWaveKey: 'duelbox_hotel_doors_best_wave',
    bestScoreLabel: 'BEST SCORE',
    bestWaveLabel: 'BEST DOOR',
  },
  {
    id: 'disaster_island',
    title: 'Disaster Island',
    subtitle: 'Blocky Survival Sandbox',
    inspiredBy: 'Inspired by Natural Disaster Survival',
    aspect: '16:9 · 3P Sandbox',
    genre: 'Disaster Survival',
    accentHex: '#38BDF8',
    coverImage: disasterIslandCover,
    description:
      'Survive back-to-back Twisters, Tsunamis, Meteor Showers, Flash Floods, and Acid Rain by climbing the Lighthouse or sheltering indoors.',
    controls: [
      { key: 'WASD', label: 'Move' },
      { key: 'SPACE', label: 'Jump' },
      { key: 'SHIFT', label: 'Shift-Lock' },
      { key: 'DRAG / SCROLL', label: 'Orbit & Zoom' },
      { key: '1 / 2', label: 'Apple · Balloon' },
    ],
    bestScoreKey: 'duelbox_disaster_island_best_score',
    bestWaveKey: 'duelbox_disaster_island_best_wave',
    bestScoreLabel: 'BEST SCORE',
    bestWaveLabel: 'ROUNDS SURVIVED',
  },
  {
    id: 'gun_ladder',
    title: 'Gun Ladder FPS',
    subtitle: '12-Weapon Gun Game Arena',
    inspiredBy: 'Inspired by Arsenal',
    aspect: '16:9 · 1P Shooter',
    genre: 'Arena FPS',
    accentHex: '#FBBF24',
    coverImage: gunLadderCover,
    description:
      'Advance through all 12 weapons — Starter Carbine, Shotguns, Rail Sniper, Rocket Launcher, and the Golden Blade finisher.',
    controls: [
      { key: 'WASD', label: 'Move' },
      { key: 'CLICK', label: 'Fire / Slash' },
      { key: 'SPACE×2', label: 'Double Jump' },
      { key: 'Q / C', label: 'Slide Dash' },
      { key: 'MOUSE', label: 'Aim & Headshot' },
    ],
    bestScoreKey: 'duelbox_gun_ladder_best_score',
    bestWaveKey: 'duelbox_gun_ladder_best_wave',
    bestScoreLabel: 'BEST SCORE',
    bestWaveLabel: 'BEST TIER',
  },
  {
    id: 'wheel_of_decisions',
    title: 'Wheel of Decisions',
    subtitle: '2–4P Live Studio Wheel',
    inspiredBy: '52-Peg Hyper-Realistic Wheel',
    aspect: '2P / 3P / 4P Couch',
    genre: 'Game Show Wheel',
    accentHex: '#F59E0B',
    coverImage: wheelDecisionsCover,
    description:
      'Play with 2, 3, or 4 friends on one screen! Grab and flick the 52-peg brass wheel with real flexing leather flapper physics and equal 1-in-6 odds on 1, 2, 5, 10, 20, and 40.',
    controls: [
      { key: 'CORNER PODS', label: '2P / 3P / 4P Simultaneous Picks' },
      { key: 'DRAG WHEEL', label: 'Flick with Real Momentum' },
      { key: 'SPACE / ENTER', label: 'Spin Wheel / Next Round' },
      { key: 'BOT / HUM', label: 'Toggle Bots Per Player' },
    ],
    bestScoreKey: 'duelbox_wheel_decisions_best_score',
    bestWaveKey: 'duelbox_wheel_decisions_best_wave',
    bestScoreLabel: 'BEST SCORE',
    bestWaveLabel: 'BEST STREAK',
  },
];
