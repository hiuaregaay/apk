import { AdventureItemId } from '../types';

export type AdventureItemKind = 'aim' | 'ride' | 'target' | 'instant';

export interface AdventureItemDef {
  id: AdventureItemId;
  name: string;
  shortName: string;
  description: string;
  badgeText: string;
  kind: AdventureItemKind;
  colorHex: string;
  accentHex: string;
  emoji: string;
  weight: number;
  damage?: number;
  heal?: number;
  steps?: number;
  coinSteal?: number;
}

export const ADVENTURE_ITEMS: Record<AdventureItemId, AdventureItemDef> = {
  grenade_launcher: {
    id: 'grenade_launcher',
    name: 'Grenade Launcher',
    shortName: 'Grenade',
    description: 'Aim with the joystick & blast any rival for -30 HP!',
    badgeText: '-30 HP',
    kind: 'aim',
    colorHex: '#FF3B30',
    accentHex: '#FF9500',
    emoji: '💣',
    weight: 16,
    damage: 30,
  },
  rocket_ship: {
    id: 'rocket_ship',
    name: 'Rocket Ship',
    shortName: 'Rocket',
    description: 'Blast ahead 10 tiles & run over rivals for -20 HP!',
    badgeText: '10 TILES',
    kind: 'ride',
    colorHex: '#FF9500',
    accentHex: '#FFCC00',
    emoji: '🚀',
    weight: 16,
    damage: 20,
    steps: 10,
  },
  teleporter: {
    id: 'teleporter',
    name: 'Teleporter',
    shortName: 'Warp',
    description: 'Pick any player and teleport straight to their tile!',
    badgeText: 'WARP',
    kind: 'target',
    colorHex: '#007AFF',
    accentHex: '#38BDF8',
    emoji: '🌀',
    weight: 15,
  },
  medkit: {
    id: 'medkit',
    name: 'Medkit',
    shortName: 'Medkit',
    description: 'Restore +35 HP immediately.',
    badgeText: '+35 HP',
    kind: 'instant',
    colorHex: '#34C759',
    accentHex: '#86EFAC',
    emoji: '🩹',
    weight: 12,
    heal: 35,
  },
  mega_potion: {
    id: 'mega_potion',
    name: 'Mega Elixir',
    shortName: 'Elixir',
    description: 'Heal +60 HP and equip a 1-hit Energy Shield!',
    badgeText: '+60+🛡',
    kind: 'instant',
    colorHex: '#10B981',
    accentHex: '#38BDF8',
    emoji: '🧪',
    weight: 8,
    heal: 60,
  },
  shield_bubble: {
    id: 'shield_bubble',
    name: 'Shield Bubble',
    shortName: 'Shield',
    description: 'Blocks the next incoming attack or trap hit!',
    badgeText: 'BLOCK',
    kind: 'instant',
    colorHex: '#38BDF8',
    accentHex: '#E0F2FE',
    emoji: '🛡️',
    weight: 11,
  },
  coin_magnet: {
    id: 'coin_magnet',
    name: 'Coin Magnet',
    shortName: 'Magnet',
    description: 'Pull up to 6 Coins from the richest rival!',
    badgeText: 'STEAL 6',
    kind: 'instant',
    colorHex: '#FFCC00',
    accentHex: '#FEF08A',
    emoji: '🧲',
    weight: 10,
    coinSteal: 6,
  },
  lightning_zap: {
    id: 'lightning_zap',
    name: 'Lightning Zap',
    shortName: 'Zap',
    description: 'Pick a rival to strike for -25 HP & -4 Coins!',
    badgeText: '-25 HP',
    kind: 'target',
    colorHex: '#FACC15',
    accentHex: '#38BDF8',
    emoji: '⚡',
    weight: 11,
    damage: 25,
    coinSteal: 4,
  },
  swap_wand: {
    id: 'swap_wand',
    name: 'Swap Wand',
    shortName: 'Swap',
    description: 'Pick any player and swap board spots with them!',
    badgeText: 'SWAP',
    kind: 'target',
    colorHex: '#A855F7',
    accentHex: '#E879F9',
    emoji: '🪄',
    weight: 9,
  },
  banana_trap: {
    id: 'banana_trap',
    name: 'Banana Bomb',
    shortName: 'Trap',
    description: 'Drop a trap on your tile (-20 HP & -4 Coins on hit)!',
    badgeText: 'TRAP',
    kind: 'instant',
    colorHex: '#EAB308',
    accentHex: '#FF3B30',
    emoji: '🍌',
    weight: 10,
    damage: 20,
    coinSteal: 4,
  },
};

export const ADVENTURE_ITEM_LIST: AdventureItemDef[] = Object.values(ADVENTURE_ITEMS);

export const MAX_ADVENTURE_ITEMS = 4;
export const ADVENTURE_MAX_HP = 100;
export const GRENADE_MAX_RANGE = 470;
export const GRENADE_BLAST_RADIUS = 82;

export function pickRandomAdventureItem(placement: number): AdventureItemId {
  // 1st place gets full pool (biased slightly to flashy offensive items);
  // 2nd place also gets a fun item so matches stay exciting and disruptive.
  const pool =
    placement === 1
      ? ADVENTURE_ITEM_LIST
      : ADVENTURE_ITEM_LIST.filter((item) => item.id !== 'mega_potion');

  const totalWeight = pool.reduce((sum, item) => sum + item.weight, 0);
  let roll = Math.random() * totalWeight;
  for (const item of pool) {
    roll -= item.weight;
    if (roll <= 0) return item.id;
  }
  return pool[0].id;
}
