import { ArcadeSettings, CharacterId } from './types';

const ARCADE_SETTINGS_KEY = 'quadblitz_arcade_settings_v2';
const ARCADE_CHARS_KEY = 'quadblitz_characters_v1';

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
