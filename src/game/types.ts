export type GameScreen =
  | 'main_menu'
  | 'playing'
  | 'paused'
  | 'game_over'
  | 'ending'
  | 'settings'
  | 'extras'
  | 'credits';

export type TimePhase = 'day' | 'evening' | 'night' | 'lockdown';

export type ChapterId = 1 | 2 | 3 | 4 | 5;

export type MonsterState =
  | 'dormant'
  | 'patrol'
  | 'investigate'
  | 'stalk'
  | 'chase'
  | 'search';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export interface KeyBindings {
  forward: string;
  backward: string;
  left: string;
  right: string;
  sprint: string;
  crouch: string;
  jump: string;
  flashlight: string;
  interact: string;
  inventory: string;
  music: string;
}

export interface GameSettings {
  graphicsQuality: GraphicsQuality;
  sensitivity: number; // 0.2 to 2.5
  masterVolume: number; // 0 to 1
  musicVolume: number; // 0 to 1
  sfxVolume: number; // 0 to 1
  brightness: number; // 0.6 to 1.6
  showTouchControls: 'auto' | 'always' | 'off';
  invertY: boolean;
  fov: number; // 60 to 95
  keyBindings: KeyBindings;
}

export interface InventoryItem {
  id: string;
  name: string;
  description: string;
  category: 'key' | 'tool' | 'consumable' | 'evidence';
  quantity: number;
  icon: string;
}

export interface DialogueChoice {
  label: string;
  nextNodeId?: string;
  action?: () => void;
}

export interface DialogueNode {
  id: string;
  speaker: string;
  role: string;
  text: string;
  choices?: DialogueChoice[];
}

export interface ObjectiveState {
  id: string;
  title: string;
  detail: string;
  chapter: ChapterId;
  completed: boolean;
}

export interface MusicTrackSlot {
  slotIndex: number; // 0..9
  id: string;
  title: string;
  artist: string;
  styleTag: string;
  bpm: number;
  isFeatured?: boolean;
  customFileName?: string;
  customUrl?: string;
  synthPreset:
    | 'midnight_sun'
    | 'weezer_alt'
    | 'taylor_synth'
    | 'sabrina_pop'
    | 'weezer_power'
    | 'campus_lofi'
    | 'after_hours'
    | 'red_lockdown'
    | 'corridor_piano'
    | 'custom_ambient';
}

export interface InspectDocument {
  title: string;
  subtitle: string;
  body: string[];
}

export type EndingType = 'escape' | 'containment';

export interface SaveGameData {
  version: number;
  timestamp: number;
  chapter: ChapterId;
  timePhase: TimePhase;
  playerPos: [number, number, number];
  playerYaw: number;
  playerPitch: number;
  health: number;
  stamina: number;
  battery: number;
  flashlightUnlocked: boolean;
  flashlightOn: boolean;
  inventory: InventoryItem[];
  flags: Record<string, boolean>;
  currentObjectiveId: string;
  collectedTapes: number;
  playTimeSeconds: number;
  monsterAggression: number;
}

export interface HudSnapshot {
  health: number;
  stamina: number;
  battery: number;
  flashlightUnlocked: boolean;
  flashlightOn: boolean;
  isCrouching: boolean;
  isHiding: boolean;
  hidingLabel: string;
  chapter: ChapterId;
  timePhase: TimePhase;
  clockText: string;
  zoneName: string;
  objectiveTitle: string;
  objectiveDetail: string;
  promptText: string | null;
  promptActionLabel: string | null;
  monsterDistance: number;
  monsterState: MonsterState;
  distortionLevel: number; // 0..1
  activeTrackTitle: string;
  activeTrackArtist: string;
  musicPlaying: boolean;
  musicMuted: boolean;
  collectedTapes: number;
  notificationText: string | null;
  pointerLocked: boolean;
  isTouchDevice: boolean;
  breathHold: number; // 0..1 when hiding
}
