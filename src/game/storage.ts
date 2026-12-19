import { GameSettings, KeyBindings, SaveGameData } from './types';

const SETTINGS_KEY = 'lockdown_settings_v1';
const SAVE_KEY = 'lockdown_save_v1';
const UNLOCKS_KEY = 'lockdown_unlocks_v1';

export const DEFAULT_KEY_BINDINGS: KeyBindings = {
  forward: 'KeyW',
  backward: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  sprint: 'ShiftLeft',
  crouch: 'KeyC',
  jump: 'Space',
  flashlight: 'KeyF',
  interact: 'KeyE',
  inventory: 'Tab',
  music: 'KeyM',
};

export const DEFAULT_SETTINGS: GameSettings = {
  graphicsQuality: 'high',
  sensitivity: 1.0,
  masterVolume: 0.85,
  musicVolume: 0.72,
  sfxVolume: 0.85,
  brightness: 1.05,
  showTouchControls: 'auto',
  invertY: false,
  fov: 75,
  keyBindings: { ...DEFAULT_KEY_BINDINGS },
};

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS, keyBindings: { ...DEFAULT_KEY_BINDINGS } };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      keyBindings: {
        ...DEFAULT_KEY_BINDINGS,
        ...(parsed.keyBindings ?? {}),
      },
    };
  } catch {
    return { ...DEFAULT_SETTINGS, keyBindings: { ...DEFAULT_KEY_BINDINGS } };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

export function loadSaveGame(): SaveGameData | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SaveGameData;
    if (!parsed || typeof parsed.chapter !== 'number' || !Array.isArray(parsed.playerPos)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveGameData(data: SaveGameData): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // ignore
  }
}

export function clearSaveGame(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // ignore
  }
}

export interface UnlocksData {
  endingsReached: string[];
  tapesFoundEver: number;
  bestEscapeTimeSeconds: number | null;
}

export function loadUnlocks(): UnlocksData {
  try {
    const raw = localStorage.getItem(UNLOCKS_KEY);
    if (!raw) return { endingsReached: [], tapesFoundEver: 0, bestEscapeTimeSeconds: null };
    return JSON.parse(raw) as UnlocksData;
  } catch {
    return { endingsReached: [], tapesFoundEver: 0, bestEscapeTimeSeconds: null };
  }
}

export function recordEndingUnlock(ending: string, tapes: number, playTime: number): void {
  try {
    const cur = loadUnlocks();
    const endings = Array.from(new Set([...cur.endingsReached, ending]));
    const best =
      cur.bestEscapeTimeSeconds === null
        ? playTime
        : Math.min(cur.bestEscapeTimeSeconds, playTime);
    localStorage.setItem(
      UNLOCKS_KEY,
      JSON.stringify({
        endingsReached: endings,
        tapesFoundEver: Math.max(cur.tapesFoundEver, tapes),
        bestEscapeTimeSeconds: best,
      }),
    );
  } catch {
    // ignore
  }
}
