import {
  DEFAULT_PLAYER_LOADOUTS,
  EQUIPMENT_CATALOG,
  STARTER_EQUIPMENT_IDS,
} from './data/equipmentCatalog';
import {
  AdventureMatchState,
  ArcadeSettings,
  CharacterId,
  EquipmentItemId,
  PlayerEquipmentLoadout,
} from './types';

const ARCADE_SETTINGS_KEY = 'quadblitz_arcade_settings_v2';
const ARCADE_CHARS_KEY = 'quadblitz_characters_v1';
const ADVENTURE_SAVE_KEY = 'duelbox_adventure_match_v1';
const UNLOCKED_GEAR_KEY = 'duelbox_unlocked_gear_v1';
const PLAYER_LOADOUTS_KEY = 'duelbox_player_loadouts_v1';

export const DEFAULT_ARCADE_SETTINGS: ArcadeSettings = {
  masterVolume: 0.8,
  musicVolume: 0.55,
  sfxVolume: 0.85,
  muted: false,
  screenShake: true,
  graphicsQuality: 'medium',
  tabletopFlipTopPlayers: true,
  showTouchControls: 'auto',
  joystickSize: 'medium',
  buttonSize: 'medium',
  buttonLayout: 'buttons_right',
  joystickSensitivity: 1.15,
  simplifiedControls: true,
};

export const DEFAULT_CHARACTERS: CharacterId[] = [
  'volt_knight',
  'blaze_fox',
  'nova_bot',
  'shadow_ninja',
];

export function loadArcadeSettings(): ArcadeSettings {
  try {
    const raw = localStorage.getItem(ARCADE_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_ARCADE_SETTINGS };
    return { ...DEFAULT_ARCADE_SETTINGS, ...(JSON.parse(raw) as Partial<ArcadeSettings>) };
  } catch {
    return { ...DEFAULT_ARCADE_SETTINGS };
  }
}

export function saveArcadeSettings(settings: ArcadeSettings): void {
  try {
    localStorage.setItem(ARCADE_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function loadPlayerCharacters(): CharacterId[] {
  try {
    const raw = localStorage.getItem(ARCADE_CHARS_KEY);
    if (!raw) return [...DEFAULT_CHARACTERS];
    const parsed = JSON.parse(raw) as CharacterId[];
    if (!Array.isArray(parsed) || parsed.length !== 4) return [...DEFAULT_CHARACTERS];
    return parsed;
  } catch {
    return [...DEFAULT_CHARACTERS];
  }
}

export function savePlayerCharacters(chars: CharacterId[]): void {
  try {
    localStorage.setItem(ARCADE_CHARS_KEY, JSON.stringify(chars));
  } catch {
    // ignore
  }
}

export function loadAdventureMatch(): AdventureMatchState | null {
  try {
    const raw = localStorage.getItem(ADVENTURE_SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AdventureMatchState> | null;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !parsed.mapId ||
      !Array.isArray(parsed.players) ||
      parsed.players.length < 2 ||
      parsed.players.length > 4 ||
      !parsed.trophyNodeId ||
      parsed.phase === 'VICTORY'
    ) {
      return null;
    }
    const players = parsed.players.map((p, idx) => ({
      ...p,
      hp: typeof p.hp === 'number' ? p.hp : 100,
      maxHp: typeof p.maxHp === 'number' ? p.maxHp : 100,
      shield: Boolean(p.shield),
      items: Array.isArray(p.items) ? p.items : [],
      weapon: p.weapon ?? 'none',
      headgear: p.headgear ?? 'none',
      aura: p.aura ?? 'none',
      playerIndex: p.playerIndex ?? idx,
    }));
    const turnOrder =
      Array.isArray(parsed.turnOrder) && parsed.turnOrder.length === players.length
        ? parsed.turnOrder
        : players.map((_, i) => i);
    return {
      ...(parsed as AdventureMatchState),
      winMode: parsed.winMode ?? 'trophy_hunt',
      traps: Array.isArray(parsed.traps) ? parsed.traps : [],
      turnOrder,
      players,
    };
  } catch {
    return null;
  }
}

export function saveAdventureMatch(state: AdventureMatchState): void {
  try {
    if (state.phase === 'VICTORY') {
      localStorage.removeItem(ADVENTURE_SAVE_KEY);
      return;
    }
    localStorage.setItem(ADVENTURE_SAVE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export function clearAdventureMatch(): void {
  try {
    localStorage.removeItem(ADVENTURE_SAVE_KEY);
  } catch {
    // ignore
  }
}

const VALID_GEAR_SET = new Set<string>(EQUIPMENT_CATALOG.map((g) => g.id));

export function loadUnlockedEquipment(): EquipmentItemId[] {
  try {
    const raw = localStorage.getItem(UNLOCKED_GEAR_KEY);
    if (!raw) return [...STARTER_EQUIPMENT_IDS];
    const parsed = JSON.parse(raw) as string[];
    if (!Array.isArray(parsed)) return [...STARTER_EQUIPMENT_IDS];
    const combined = new Set<EquipmentItemId>(STARTER_EQUIPMENT_IDS);
    for (const id of parsed) {
      if (VALID_GEAR_SET.has(id)) combined.add(id as EquipmentItemId);
    }
    return Array.from(combined);
  } catch {
    return [...STARTER_EQUIPMENT_IDS];
  }
}

export function saveUnlockedEquipment(ids: EquipmentItemId[]): void {
  try {
    localStorage.setItem(UNLOCKED_GEAR_KEY, JSON.stringify(Array.from(new Set(ids))));
  } catch {
    // ignore
  }
}

export function loadPlayerLoadouts(): PlayerEquipmentLoadout[] {
  try {
    const raw = localStorage.getItem(PLAYER_LOADOUTS_KEY);
    if (!raw) return DEFAULT_PLAYER_LOADOUTS.map((l) => ({ ...l }));
    const parsed = JSON.parse(raw) as Partial<PlayerEquipmentLoadout>[];
    if (!Array.isArray(parsed) || parsed.length !== 4) {
      return DEFAULT_PLAYER_LOADOUTS.map((l) => ({ ...l }));
    }
    return parsed.map((item) => ({
      headgear: item?.headgear ?? 'none',
      aura: item?.aura ?? 'none',
      weapon: item?.weapon ?? 'none',
    }));
  } catch {
    return DEFAULT_PLAYER_LOADOUTS.map((l) => ({ ...l }));
  }
}

export function savePlayerLoadouts(loadouts: PlayerEquipmentLoadout[]): void {
  try {
    localStorage.setItem(PLAYER_LOADOUTS_KEY, JSON.stringify(loadouts));
  } catch {
    // ignore
  }
}


