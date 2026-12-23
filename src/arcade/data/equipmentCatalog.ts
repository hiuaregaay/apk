import {
  AuraId,
  EquipmentCategory,
  EquipmentItemId,
  HeadgearId,
  PlayerEquipmentLoadout,
  WeaponId,
} from '../types';

export type RewardTier = 1 | 2 | 'starter' | 'bonus';

export interface EquipmentItem {
  id: EquipmentItemId;
  name: string;
  category: EquipmentCategory;
  rarity: 'Starter' | 'Rare' | 'Epic' | 'Legendary';
  rewardTier: RewardTier;
  description: string;
  accentHex: string;
}

export const STARTER_EQUIPMENT_IDS: EquipmentItemId[] = ['hero_cape', 'halo'];

export const EQUIPMENT_CATALOG: EquipmentItem[] = [
  // ========================
  // 1ST PLACE TIER (Heavy / Epic)
  // ========================
  {
    id: 'rocket_launcher',
    name: 'Rocket Launcher',
    category: 'weapon',
    rarity: 'Epic',
    rewardTier: 1,
    description: 'Shoulder-mounted heavy bazooka loaded with explosive rockets.',
    accentHex: '#EF4444',
  },
  {
    id: 'grenade_launcher',
    name: 'Grenade Launcher',
    category: 'weapon',
    rarity: 'Epic',
    rewardTier: 1,
    description: 'Rotary drum launcher built for big bouncing blasts.',
    accentHex: '#F97316',
  },
  {
    id: 'plasma_cannon',
    name: 'Plasma Cannon',
    category: 'weapon',
    rarity: 'Legendary',
    rewardTier: 1,
    description: 'Heavy hyper-core energy cannon pulsing with cyan plasma.',
    accentHex: '#06B6D4',
  },
  {
    id: 'crown',
    name: 'Golden Crown',
    category: 'headgear',
    rarity: 'Legendary',
    rewardTier: 1,
    description: 'Sparkling 3-peak royal crown with a ruby center gem.',
    accentHex: '#FFCC00',
  },
  {
    id: 'dual_jet_wings',
    name: 'Dual Jet-Wings',
    category: 'aura',
    rarity: 'Epic',
    rewardTier: 1,
    description: 'Twin turbo mech wings with glowing blue thrusters.',
    accentHex: '#38BDF8',
  },

  // ========================
  // 2ND PLACE TIER (Standard / Rare)
  // ========================
  {
    id: 'blaster_gun',
    name: 'Blaster Gun',
    category: 'weapon',
    rarity: 'Rare',
    rewardTier: 2,
    description: 'Punchy tactical energy blaster held ready for action.',
    accentHex: '#2563EB',
  },
  {
    id: 'laser_pistol',
    name: 'Laser Pistol',
    category: 'weapon',
    rarity: 'Rare',
    rewardTier: 2,
    description: 'Sleek neon sidearm firing razor-sharp laser beams.',
    accentHex: '#22C55E',
  },
  {
    id: 'boomerang',
    name: 'Boomerang',
    category: 'weapon',
    rarity: 'Rare',
    rewardTier: 2,
    description: 'Curved golden-trimmed throwing blade that always comes back.',
    accentHex: '#F59E0B',
  },
  {
    id: 'viking_helmet',
    name: 'Viking Helmet',
    category: 'headgear',
    rarity: 'Rare',
    rewardTier: 2,
    description: 'Polished battle helm with twin curved ivory horns.',
    accentHex: '#94A3B8',
  },
  {
    id: 'ninja_band',
    name: 'Ninja Bandana',
    category: 'headgear',
    rarity: 'Rare',
    rewardTier: 2,
    description: 'Stealthy crimson headband with twin trailing ribbons.',
    accentHex: '#DC2626',
  },

  // ========================
  // STARTER & BONUS COLLECTIBLES
  // ========================
  {
    id: 'hero_cape',
    name: 'Hero Cape',
    category: 'aura',
    rarity: 'Starter',
    rewardTier: 'starter',
    description: 'Flowing crimson champion cape that flutters on hops.',
    accentHex: '#DC2626',
  },
  {
    id: 'halo',
    name: 'Radiant Halo',
    category: 'headgear',
    rarity: 'Starter',
    rewardTier: 'starter',
    description: 'Floating ring of pure golden light above your Stickman.',
    accentHex: '#FDE047',
  },
  {
    id: 'pirate_hat',
    name: 'Pirate Tricorne',
    category: 'headgear',
    rarity: 'Rare',
    rewardTier: 'bonus',
    description: 'Bold sea captain hat with golden trim and emblem.',
    accentHex: '#F59E0B',
  },
  {
    id: 'wizard_hat',
    name: 'Wizard Hat',
    category: 'headgear',
    rarity: 'Rare',
    rewardTier: 'bonus',
    description: 'Tall starry indigo mage hat brimming with board magic.',
    accentHex: '#6366F1',
  },
  {
    id: 'angel_wings',
    name: 'Angel Wings',
    category: 'aura',
    rarity: 'Legendary',
    rewardTier: 'bonus',
    description: 'Feathered snowy wings with golden shoulder crests.',
    accentHex: '#38BDF8',
  },
  {
    id: 'jet_pack',
    name: 'Rocket Jet Pack',
    category: 'aura',
    rarity: 'Epic',
    rewardTier: 'bonus',
    description: 'Twin chrome boosters firing bright orange plasma flames.',
    accentHex: '#F97316',
  },
  {
    id: 'flame_aura',
    name: 'Flame Aura',
    category: 'aura',
    rarity: 'Legendary',
    rewardTier: 'bonus',
    description: 'Blazing golden-amber fire halo blazing behind your Stickman.',
    accentHex: '#FB923C',
  },
];

export const DEFAULT_PLAYER_LOADOUTS: PlayerEquipmentLoadout[] = [
  { headgear: 'none', aura: 'none', weapon: 'none' },
  { headgear: 'none', aura: 'none', weapon: 'none' },
  { headgear: 'none', aura: 'none', weapon: 'none' },
  { headgear: 'none', aura: 'none', weapon: 'none' },
];

export function getEquipmentById(id: EquipmentItemId | 'none' | undefined): EquipmentItem | undefined {
  if (!id || id === 'none') return undefined;
  return EQUIPMENT_CATALOG.find((item) => item.id === id);
}

export function getHeadgearOptions(): EquipmentItem[] {
  return EQUIPMENT_CATALOG.filter((item) => item.category === 'headgear');
}

export function getAuraOptions(): EquipmentItem[] {
  return EQUIPMENT_CATALOG.filter((item) => item.category === 'aura');
}

export function getWeaponOptions(): EquipmentItem[] {
  return EQUIPMENT_CATALOG.filter((item) => item.category === 'weapon');
}

export function pickTieredAdventureReward(
  tier: 1 | 2,
  alreadyUnlocked: EquipmentItemId[],
): { item: EquipmentItem; isNew: boolean } {
  const tierItems = EQUIPMENT_CATALOG.filter((item) => item.rewardTier === tier);
  const lockedTier = tierItems.filter((item) => !alreadyUnlocked.includes(item.id));
  if (lockedTier.length > 0) {
    const picked = lockedTier[Math.floor(Math.random() * lockedTier.length)];
    return { item: picked, isNew: true };
  }
  const anyLocked = EQUIPMENT_CATALOG.filter((item) => !alreadyUnlocked.includes(item.id));
  if (anyLocked.length > 0) {
    const picked = anyLocked[Math.floor(Math.random() * anyLocked.length)];
    return { item: picked, isNew: true };
  }
  const pool = tierItems.length > 0 ? tierItems : EQUIPMENT_CATALOG;
  const fallback = pool[Math.floor(Math.random() * pool.length)];
  return { item: fallback, isNew: false };
}

export function cycleUnlockedHeadgear(
  current: HeadgearId,
  unlocked: EquipmentItemId[],
): HeadgearId {
  const choices: HeadgearId[] = [
    'none',
    ...getHeadgearOptions()
      .filter((it) => unlocked.includes(it.id))
      .map((it) => it.id as HeadgearId),
  ];
  const idx = choices.indexOf(current);
  return choices[(idx + 1) % choices.length];
}

export function cycleUnlockedAura(
  current: AuraId,
  unlocked: EquipmentItemId[],
): AuraId {
  const choices: AuraId[] = [
    'none',
    ...getAuraOptions()
      .filter((it) => unlocked.includes(it.id))
      .map((it) => it.id as AuraId),
  ];
  const idx = choices.indexOf(current);
  return choices[(idx + 1) % choices.length];
}

export function cycleUnlockedWeapon(
  current: WeaponId,
  unlocked: EquipmentItemId[],
): WeaponId {
  const choices: WeaponId[] = [
    'none',
    ...getWeaponOptions()
      .filter((it) => unlocked.includes(it.id))
      .map((it) => it.id as WeaponId),
  ];
  const idx = choices.indexOf(current);
  return choices[(idx + 1) % choices.length];
}
