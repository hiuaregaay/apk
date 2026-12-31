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
  GameId,
  PlayerEquipmentLoadout,
} from './types';

const ARCADE_SETTINGS_KEY = 'clashpop_arcade_settings_v1';
const ARCADE_CHARS_KEY = 'clashpop_characters_v1';
const ADVENTURE_SAVE_KEY = 'clashpop_adventure_match_v1';
const UNLOCKED_GEAR_KEY = 'clashpop_unlocked_gear_v1';
const PLAYER_LOADOUTS_KEY = 'clashpop_player_loadouts_v1';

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

const ARCADE_STATS_KEY = 'clashpop_arcade_stats_v1';

export interface MatchHistoryEntry {
  id: string;
  title: string;
  modeLabel: string;
  winnerIndices: number[];
  winnerLabel: string;
  timestamp: number;
}

export interface ArcadeStats {
  wins: number[]; // P1..P4 total match wins
  crowns: number[]; // P1..P4 tournament & adventure crowns
  currentStreak: number[]; // consecutive wins per player
  bestStreak: number[]; // all-time best win streak per player
  history: MatchHistoryEntry[]; // most recent 15 entries
}

export const DEFAULT_ARCADE_STATS: ArcadeStats = {
  wins: [0, 0, 0, 0],
  crowns: [0, 0, 0, 0],
  currentStreak: [0, 0, 0, 0],
  bestStreak: [0, 0, 0, 0],
  history: [],
};

export function loadArcadeStats(): ArcadeStats {
  try {
    const raw = localStorage.getItem(ARCADE_STATS_KEY);
    if (!raw) return { ...DEFAULT_ARCADE_STATS, wins: [0, 0, 0, 0], crowns: [0, 0, 0, 0], currentStreak: [0, 0, 0, 0], bestStreak: [0, 0, 0, 0], history: [] };
    const parsed = JSON.parse(raw) as Partial<ArcadeStats>;
    const norm4 = (arr?: number[]) => [0, 1, 2, 3].map((i) => (typeof arr?.[i] === 'number' ? arr[i] : 0));
    return {
      wins: norm4(parsed.wins),
      crowns: norm4(parsed.crowns),
      currentStreak: norm4(parsed.currentStreak),
      bestStreak: norm4(parsed.bestStreak),
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 15) : [],
    };
  } catch {
    return { ...DEFAULT_ARCADE_STATS, wins: [0, 0, 0, 0], crowns: [0, 0, 0, 0], currentStreak: [0, 0, 0, 0], bestStreak: [0, 0, 0, 0], history: [] };
  }
}

export function saveArcadeStats(stats: ArcadeStats): void {
  try {
    localStorage.setItem(ARCADE_STATS_KEY, JSON.stringify(stats));
  } catch {
    // ignore
  }
}

export function recordArcadeMatch(
  prev: ArcadeStats,
  params: {
    title: string;
    modeLabel: string;
    playerCount: number;
    winnerIndices: number[];
    winnerLabel: string;
    isCrown?: boolean;
  },
): ArcadeStats {
  const wins = [...prev.wins];
  const crowns = [...prev.crowns];
  const currentStreak = [...prev.currentStreak];
  const bestStreak = [...prev.bestStreak];
  const winSet = new Set(params.winnerIndices);

  for (let i = 0; i < Math.min(4, params.playerCount); i++) {
    if (winSet.has(i)) {
      wins[i] += 1;
      currentStreak[i] += 1;
      if (currentStreak[i] > bestStreak[i]) bestStreak[i] = currentStreak[i];
      if (params.isCrown) crowns[i] += 1;
    } else if (params.winnerIndices.length > 0 && params.winnerIndices.length < params.playerCount) {
      currentStreak[i] = 0;
    }
  }

  const entry: MatchHistoryEntry = {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: params.title,
    modeLabel: params.modeLabel,
    winnerIndices: params.winnerIndices,
    winnerLabel: params.winnerLabel,
    timestamp: Date.now(),
  };

  const next: ArcadeStats = {
    wins,
    crowns,
    currentStreak,
    bestStreak,
    history: [entry, ...prev.history].slice(0, 15),
  };
  saveArcadeStats(next);
  return next;
}

export function resetArcadeStats(): ArcadeStats {
  const clean: ArcadeStats = {
    wins: [0, 0, 0, 0],
    crowns: [0, 0, 0, 0],
    currentStreak: [0, 0, 0, 0],
    bestStreak: [0, 0, 0, 0],
    history: [],
  };
  saveArcadeStats(clean);
  return clean;
}

export function awardBonusCrowns(
  prev: ArcadeStats,
  playerIndex: number,
  delta: number,
): ArcadeStats {
  const crowns = [...prev.crowns];
  if (playerIndex >= 0 && playerIndex < crowns.length) {
    crowns[playerIndex] = Math.max(0, crowns[playerIndex] + delta);
  }
  const next: ArcadeStats = { ...prev, crowns };
  saveArcadeStats(next);
  return next;
}

const DAILY_CHALLENGE_KEY = 'clashpop_daily_challenge_v1';

export interface DailyChallengeSpec {
  dateKey: string;
  gameId: GameId;
  playerCount: 3 | 4;
  rewardCrowns: number;
}

export interface DailyChallengeState {
  streak: number;
  bestStreak: number;
  lastCompletedDate: string | null;
  completedDates: string[];
  totalDailyCrowns: number;
}

const DEFAULT_DAILY_STATE: DailyChallengeState = {
  streak: 0,
  bestStreak: 0,
  lastCompletedDate: null,
  completedDates: [],
  totalDailyCrowns: 0,
};

export const DAILY_PARTY_POOL: GameId[] = [
  'stickman_soccer',
  'lava_tiles',
  'temple_relics',
  'ice_cream_bumpers',
  'paint_splash_turf',
  'bomb_hot_potato',
  'tank_duel_arena',
  'crown_stadium',
  'cannon_raft',
  'boulder_canyon',
  'quick_draw',
  'ring_hop',
];

export function getTodayDateKey(d = new Date()): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getYesterdayDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map((v) => parseInt(v, 10));
  if (!y || !m || !d) return '';
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() - 1);
  return getTodayDateKey(dt);
}

export function getDailyChallengeSpec(dateKey = getTodayDateKey()): DailyChallengeSpec {
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  const gameId = DAILY_PARTY_POOL[hash % DAILY_PARTY_POOL.length];
  const playerCount: 3 | 4 = (hash >> 3) % 2 === 0 ? 4 : 3;
  return {
    dateKey,
    gameId,
    playerCount,
    rewardCrowns: 1,
  };
}

export function loadDailyChallengeState(): DailyChallengeState {
  try {
    const raw = localStorage.getItem(DAILY_CHALLENGE_KEY);
    if (!raw) return { ...DEFAULT_DAILY_STATE, completedDates: [] };
    const parsed = JSON.parse(raw) as Partial<DailyChallengeState>;
    return {
      streak: typeof parsed.streak === 'number' ? parsed.streak : 0,
      bestStreak: typeof parsed.bestStreak === 'number' ? parsed.bestStreak : 0,
      lastCompletedDate:
        typeof parsed.lastCompletedDate === 'string' ? parsed.lastCompletedDate : null,
      completedDates: Array.isArray(parsed.completedDates)
        ? parsed.completedDates.filter((d): d is string => typeof d === 'string').slice(-30)
        : [],
      totalDailyCrowns:
        typeof parsed.totalDailyCrowns === 'number' ? parsed.totalDailyCrowns : 0,
    };
  } catch {
    return { ...DEFAULT_DAILY_STATE, completedDates: [] };
  }
}

export function saveDailyChallengeState(state: DailyChallengeState): void {
  try {
    localStorage.setItem(DAILY_CHALLENGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export function completeDailyChallenge(dateKey = getTodayDateKey()): {
  state: DailyChallengeState;
  isNewCompletion: boolean;
  crownsEarned: number;
  streakMilestone: boolean;
} {
  const prev = loadDailyChallengeState();
  if (prev.lastCompletedDate === dateKey || prev.completedDates.includes(dateKey)) {
    return {
      state: prev,
      isNewCompletion: false,
      crownsEarned: 0,
      streakMilestone: false,
    };
  }
  const yesterdayKey = getYesterdayDateKey(dateKey);
  const streak = prev.lastCompletedDate === yesterdayKey ? prev.streak + 1 : 1;
  const bestStreak = Math.max(prev.bestStreak, streak);
  const streakMilestone = streak > 0 && streak % 3 === 0;
  const crownsEarned = streakMilestone ? 2 : 1;
  const next: DailyChallengeState = {
    streak,
    bestStreak,
    lastCompletedDate: dateKey,
    completedDates: [...prev.completedDates, dateKey].slice(-30),
    totalDailyCrowns: prev.totalDailyCrowns + crownsEarned,
  };
  saveDailyChallengeState(next);
  return {
    state: next,
    isNewCompletion: true,
    crownsEarned,
    streakMilestone,
  };
}




