import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Award, Gamepad2, Home, RotateCcw, X } from 'lucide-react';
import { ArcadeAudio } from './arcade/audio/ArcadeAudio';
import { AdventureBoardStage } from './arcade/components/AdventureBoardStage';
import { AdventureSetupConfig, AdventureSetupModal } from './arcade/components/AdventureSetupModal';
import { ArcadeLauncher } from './arcade/components/ArcadeLauncher';
import { ArcadeSettingsModal, SettingsModalTab } from './arcade/components/ArcadeSettingsModal';
import { BootSplashScreen } from './arcade/components/BootSplashScreen';
import { CelebrationPodium, PodiumRewardEntry } from './arcade/components/CelebrationPodium';
import { OfflineIndicator } from './arcade/components/FullscreenInstallControls';
import { GameStage } from './arcade/components/GameStage';
import { GameTransitionCurtain, TransitionPayload } from './arcade/components/GameTransitionCurtain';
import { MatchSetupModal } from './arcade/components/MatchSetupModal';
import { PartyCupModal } from './arcade/components/PartyCupModal';
import { StartMenu } from './arcade/components/StartMenu';
import { ADVENTURE_BOARDS, getRaceProgressPct, pickNextTrophyNodeId } from './arcade/data/adventureBoards';
import { MAX_ADVENTURE_ITEMS, pickRandomAdventureItem } from './arcade/data/adventureItems';
import { pickTieredAdventureReward, EQUIPMENT_CATALOG } from './arcade/data/equipmentCatalog';
import { GAMES_CATALOG, PLAYER_COLORS } from './arcade/data/gamesCatalog';
import {
  ArcadeStats,
  awardBonusCrowns,
  clearAdventureMatch,
  completeDailyChallenge,
  DailyChallengeState,
  getDailyChallengeSpec,
  getTodayDateKey,
  loadAdventureMatch,
  loadArcadeSettings,
  loadArcadeStats,
  loadDailyChallengeState,
  loadPlayerCharacters,
  loadPlayerLoadouts,
  loadUnlockedEquipment,
  recordArcadeMatch,
  resetArcadeStats,
  saveAdventureMatch,
  saveArcadeSettings,
  savePlayerCharacters,
  savePlayerLoadouts,
  saveUnlockedEquipment,
} from './arcade/storage';
import { StickmanSoloStage } from './arcade/solo/games/StickmanSoloGames';
import { SOLO_GAMES, SoloGameId } from './arcade/solo/soloCatalog';
import { TWO_PLAYER_GAMES } from './arcade/twoPlayer/twoPlayerCatalog';
import { TwoPlayerStage } from './arcade/twoPlayer/TwoPlayerStage';
import {
  AdventureCoinPayout,
  AdventureMatchState,
  ArcadeSettings,
  BoardPlayerState,
  BotDifficulty,
  CharacterId,
  EquipmentItemId,
  GameId,
  MatchSettings,
  PlayerEquipmentLoadout,
  PlayerProfile,
  RoundResult,
  TournamentState,
  TwoPlayerGameId,
  TwoPlayerOpponentMode,
} from './arcade/types';

function pickRandomN<T>(items: T[], count = 7): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, Math.min(count, copy.length));
}

function pickRandomSeven<T>(items: T[]): T[] {
  return pickRandomN(items, 7);
}

const DUEL_ID_SET = new Set<string>(TWO_PLAYER_GAMES.map((g) => g.id));
function isDuelId(id: GameId | TwoPlayerGameId): id is TwoPlayerGameId {
  return DUEL_ID_SET.has(id);
}
const ALL_GAME_IDS: (GameId | TwoPlayerGameId)[] = [
  ...TWO_PLAYER_GAMES.map((g) => g.id),
  ...GAMES_CATALOG.map((g) => g.id),
];

function computeAdventurePlayerSortKey(state: AdventureMatchState, p: BoardPlayerState): number {
  if (state.winMode === 'race_to_end') {
    if (state.winnerIndex === p.playerIndex) {
      return 1000000 + p.coins;
    }
    const pct = getRaceProgressPct(state.mapId, p.currentNodeId);
    return pct * 1000 + p.coins;
  }
  return p.trophies * 10000 + p.coins;
}

export default function App() {
  const audioRef = useRef<ArcadeAudio | null>(null);
  if (!audioRef.current) {
    audioRef.current = new ArcadeAudio();
  }
  const audio = audioRef.current;

  const [arcadeSettings, setArcadeSettings] = useState<ArcadeSettings>(() => loadArcadeSettings());
  const [playerChars, setPlayerChars] = useState<CharacterId[]>(() => loadPlayerCharacters());
  const [soloMode, setSoloMode] = useState(false);
  const [activeSoloGameId, setActiveSoloGameId] = useState<SoloGameId | null>(null);
  const [playerCount, setPlayerCount] = useState<2 | 3 | 4>(2);
  const [twoPlayerOpponent, setTwoPlayerOpponent] = useState<TwoPlayerOpponentMode>('local_2p');
  const [botDifficulty, setBotDifficulty] = useState<BotDifficulty>('normal');
  const [sessionScores, setSessionScores] = useState<{ p1: number; p2: number }>({ p1: 0, p2: 0 });

  const [booting, setBooting] = useState(true);
  const [transition, setTransition] = useState<TransitionPayload | null>(null);
  const transitionTimers = useRef<number[]>([]);

  const [screen, setScreen] = useState<'menu' | 'hub'>('hub');
  const [activeTwoPlayerGameId, setActiveTwoPlayerGameId] = useState<TwoPlayerGameId | null>(null);
  const [setupGameId, setSetupGameId] = useState<GameId | null>(null);
  const [activeMatch, setActiveMatch] = useState<MatchSettings | null>(null);
  const [tournament, setTournament] = useState<TournamentState | null>(null);

  const [savedAdventure, setSavedAdventure] = useState<AdventureMatchState | null>(() => loadAdventureMatch());
  const [showAdventureSetup, setShowAdventureSetup] = useState(false);
  const [adventureMatch, setAdventureMatch] = useState<AdventureMatchState | null>(null);
  const [adventureMiniGameMatch, setAdventureMiniGameMatch] = useState<MatchSettings | null>(null);
  const [unlockedGear, setUnlockedGear] = useState<EquipmentItemId[]>(() => loadUnlockedEquipment());
  const [playerLoadouts, setPlayerLoadouts] = useState<PlayerEquipmentLoadout[]>(() =>
    loadPlayerLoadouts(),
  );
  const [adventureRewards, setAdventureRewards] = useState<PodiumRewardEntry[]>([]);

  const [showSettings, setShowSettings] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsModalTab>('settings');
  const [arcadeStats, setArcadeStats] = useState<ArcadeStats>(() => loadArcadeStats());
  const [dailyState, setDailyState] = useState<DailyChallengeState>(() => loadDailyChallengeState());
  const [activeDailyBots, setActiveDailyBots] = useState<number[] | undefined>(undefined);
  const [dailyRewardSummary, setDailyRewardSummary] = useState<{
    headline: string;
    subline: string;
    rewardEntry?: PodiumRewardEntry;
  } | null>(null);
  const [showCredits, setShowCredits] = useState(false);

  const todayKey = getTodayDateKey();
  const dailySpec = useMemo(() => getDailyChallengeSpec(todayKey), [todayKey]);
  const dailyGameMeta = useMemo(
    () => GAMES_CATALOG.find((g) => g.id === dailySpec.gameId) ?? GAMES_CATALOG[0],
    [dailySpec.gameId],
  );
  const dailyCompletedToday =
    dailyState.lastCompletedDate === todayKey || dailyState.completedDates.includes(todayKey);

  const runTransition = useCallback(
    (title: string, subtitle: string, accent: string, swap: () => void, holdMs = 260) => {
      transitionTimers.current.forEach((id) => window.clearTimeout(id));
      transitionTimers.current = [];
      setTransition({ title, subtitle, accent, phase: 'closing' });

      const t1 = window.setTimeout(() => {
        swap();
        setTransition({ title, subtitle, accent, phase: 'hold' });
      }, 210);

      const t2 = window.setTimeout(() => {
        setTransition({ title, subtitle, accent, phase: 'opening' });
      }, 210 + holdMs);

      const t3 = window.setTimeout(() => {
        setTransition(null);
      }, 210 + holdMs + 240);

      transitionTimers.current = [t1, t2, t3];
    },
    [],
  );

  useEffect(() => {
    audio.applySettings(arcadeSettings);
  }, [audio, arcadeSettings]);

  useEffect(() => {
    return () => {
      transitionTimers.current.forEach((id) => window.clearTimeout(id));
      audio.dispose();
    };
  }, [audio]);

  const handleUpdateSettings = useCallback(
    (next: ArcadeSettings) => {
      setArcadeSettings(next);
      saveArcadeSettings(next);
      audio.applySettings(next);
    },
    [audio],
  );

  const handleToggleMute = useCallback(() => {
    audio.unlock();
    handleUpdateSettings({ ...arcadeSettings, muted: !arcadeSettings.muted });
  }, [audio, arcadeSettings, handleUpdateSettings]);

  const handleUpdateLoadouts = useCallback((next: PlayerEquipmentLoadout[]) => {
    setPlayerLoadouts(next);
    savePlayerLoadouts(next);
  }, []);

  const handleEnterSolo = useCallback(() => {
    audio.unlock();
    audio.playPowerup();
    runTransition(
      '1P SOLO',
      `${SOLO_GAMES.length} Rebuilt 1P Arcade Games`,
      '#22C55E',
      () => {
        setSoloMode(true);
        setScreen('hub');
      },
      240,
    );
  }, [audio, runTransition]);

  const handleSelectSoloGame = useCallback(
    (gameId: SoloGameId) => {
      audio.unlock();
      audio.playPowerup();
      const meta = SOLO_GAMES.find((g) => g.id === gameId);
      runTransition(
        meta?.title.toUpperCase() ?? '1P SOLO',
        meta ? `${meta.inspiredBy} · ${meta.aspect}` : '16:9 Solo Mode',
        meta?.accentHex ?? '#22C55E',
        () => {
          setActiveMatch(null);
          setActiveTwoPlayerGameId(null);
          setTournament(null);
          setActiveSoloGameId(gameId);
        },
        260,
      );
    },
    [audio, runTransition],
  );

  const handleEnterMode = useCallback(
    (count: 2 | 3 | 4, opponent?: TwoPlayerOpponentMode) => {
      audio.unlock();
      audio.playPowerup();
      const label = count === 2 ? (opponent === 'vs_cpu' ? '1P VS BOT' : '2P DUELS') : `${count}P ARENAS`;
      const accent = count === 2 ? '#29B6F6' : count === 3 ? '#22C55E' : '#FFC107';
      runTransition(
        label,
        count === 2
          ? opponent === 'vs_cpu'
            ? `${TWO_PLAYER_GAMES.length} Bot-Ready Duels`
            : `${TWO_PLAYER_GAMES.length} Exclusive Head-to-Head Duels`
          : `${GAMES_CATALOG.length} Exclusive Party Arenas`,
        accent,
        () => {
          setSoloMode(false);
          setPlayerCount(count);
          if (opponent) setTwoPlayerOpponent(opponent);
          setScreen('hub');
        },
        240,
      );
    },
    [audio, runTransition],
  );

  const handleStartPartyCup = useCallback(
    (count: 2 | 3 | 4, opponent?: TwoPlayerOpponentMode) => {
      audio.unlock();
      audio.playPowerup();
      setPlayerCount(count);
      const mode: '2p' | 'party' = count === 2 ? '2p' : 'party';
      const opp = opponent ?? twoPlayerOpponent;
      if (opponent) setTwoPlayerOpponent(opponent);
      const queue =
        count === 2
          ? pickRandomSeven(TWO_PLAYER_GAMES.map((g) => g.id))
          : pickRandomSeven(GAMES_CATALOG.map((g) => g.id));

      setActiveMatch(null);
      setActiveDailyBots(undefined);
      setDailyRewardSummary(null);
      setActiveTwoPlayerGameId(null);
      setSetupGameId(null);
      setTournament({
        active: true,
        mode,
        playerCount: count,
        opponentMode: opp,
        queue,
        currentIndex: 0,
        scores: Array.from({ length: count }, () => 0),
        history: [],
        phase: 'intro',
      });
    },
    [audio, twoPlayerOpponent],
  );

  const handleRerollCup = useCallback(
    (length?: 3 | 5 | 7) => {
      audio.playUiClick();
      setTournament((prev) => {
        if (!prev) return null;
        const count = length ?? prev.queue.length;
        const queue =
          prev.playerCount === 2
            ? pickRandomN(TWO_PLAYER_GAMES.map((g) => g.id), count)
            : pickRandomN(GAMES_CATALOG.map((g) => g.id), count);
        return { ...prev, queue };
      });
    },
    [audio],
  );

  const handleUpdateCupQueue = useCallback(
    (queue: (GameId | TwoPlayerGameId)[]) => {
      audio.playUiClick();
      setTournament((prev) => (prev ? { ...prev, queue } : null));
    },
    [audio],
  );

  const handleStartNextCupGame = useCallback(() => {
    audio.unlock();
    audio.playPowerup();
    if (!tournament) return;
    const nextId = tournament.queue[tournament.currentIndex];
    const nextIsDuel = isDuelId(nextId);
    const nextTitle = nextIsDuel
      ? TWO_PLAYER_GAMES.find((g) => g.id === nextId)?.title ?? 'Next Duel'
      : GAMES_CATALOG.find((g) => g.id === nextId)?.title ?? 'Next Arena';
    runTransition(
      nextTitle,
      `Party Cup Round ${tournament.currentIndex + 1} / ${tournament.queue.length}`,
      '#FFC107',
      () => {
        setTournament((prev) => {
          if (!prev) return null;
          if (isDuelId(nextId)) {
            setActiveMatch(null);
            setActiveTwoPlayerGameId(nextId);
          } else {
            const meta = GAMES_CATALOG.find((g) => g.id === nextId) ?? GAMES_CATALOG[0];
            setActiveTwoPlayerGameId(null);
            setActiveMatch({
              gameId: nextId as GameId,
              playerCount: prev.playerCount,
              roundsToWin: 1,
              roundDuration: meta.defaultDuration,
              scoreLimit: 5,
              difficulty: 'normal',
              arenaIndex: Math.floor(Math.random() * meta.arenas.length),
            });
          }
          return { ...prev, phase: 'playing' };
        });
      },
      380,
    );
  }, [audio, tournament, runTransition]);

  const handleCup2PGameComplete = useCallback(
    (winner: 1 | 2 | 'draw', reason: string) => {
      setActiveTwoPlayerGameId(null);
      setTournament((prev) => {
        if (!prev) return null;
        const gameId = prev.queue[prev.currentIndex];
        const gameTitle = TWO_PLAYER_GAMES.find((g) => g.id === gameId)?.title ?? String(gameId);
        const pointsAwarded =
          winner === 1 ? [1, 0] : winner === 2 ? [0, 1] : [1, 1];
        const winners = winner === 1 ? [0] : winner === 2 ? [1] : [0, 1];
        const nextScores = prev.scores.map((s, i) => s + (pointsAwarded[i] ?? 0));
        const nextIndex = prev.currentIndex + 1;
        const done = nextIndex >= prev.queue.length;
        if (done) {
          audio.playCupFanfare();
          const maxS = Math.max(...nextScores);
          const cupWinners = nextScores
            .map((sc, i) => (sc === maxS ? i : -1))
            .filter((i) => i >= 0);
          setArcadeStats((st) =>
            recordArcadeMatch(st, {
              title: `${prev.queue.length}-Game 2P Cup`,
              modeLabel: 'Party Cup',
              playerCount: prev.playerCount,
              winnerIndices: cupWinners,
              winnerLabel:
                cupWinners.length > 1
                  ? 'Tie!'
                  : cupWinners[0] === 0
                    ? 'P1 Crown'
                    : prev.opponentMode === 'vs_cpu'
                      ? 'BOT Crown'
                      : 'P2 Crown',
              isCrown: true,
            }),
          );
        }

        return {
          ...prev,
          scores: nextScores,
          currentIndex: nextIndex,
          history: [
            ...prev.history,
            {
              roundIndex: prev.currentIndex,
              gameId,
              gameTitle,
              winners,
              pointsAwarded,
              summary: reason,
            },
          ],
          phase: done ? 'podium' : 'standings',
        };
      });
    },
    [audio],
  );

  const handleCupPartyGameComplete = useCallback(
    (result: RoundResult) => {
      setActiveMatch(null);
      setTournament((prev) => {
        if (!prev) return null;
        const gameId = prev.queue[prev.currentIndex];
        const gameTitle = GAMES_CATALOG.find((g) => g.id === gameId)?.title ?? String(gameId);
        const pointsAwarded = Array.from({ length: prev.playerCount }, () => 0);

        result.entries.forEach((entry) => {
          const pts =
            entry.placement === 1 ? 3 : entry.placement === 2 ? 2 : entry.placement === 3 ? 1 : 0;
          pointsAwarded[entry.playerIndex] = pts;
        });

        const nextScores = prev.scores.map((s, i) => s + (pointsAwarded[i] ?? 0));
        const nextIndex = prev.currentIndex + 1;
        const done = nextIndex >= prev.queue.length;
        if (done) {
          audio.playCupFanfare();
          const maxS = Math.max(...nextScores);
          const cupWinners = nextScores
            .map((sc, i) => (sc === maxS ? i : -1))
            .filter((i) => i >= 0);
          setArcadeStats((st) =>
            recordArcadeMatch(st, {
              title: `${prev.queue.length}-Game ${prev.playerCount}P Cup`,
              modeLabel: 'Party Cup',
              playerCount: prev.playerCount,
              winnerIndices: cupWinners,
              winnerLabel:
                cupWinners.length > 1
                  ? 'Tie!'
                  : `${PLAYER_COLORS[cupWinners[0]]?.label ?? `P${cupWinners[0] + 1}`} Crown`,
              isCrown: true,
            }),
          );
        }

        return {
          ...prev,
          scores: nextScores,
          currentIndex: nextIndex,
          history: [
            ...prev.history,
            {
              roundIndex: prev.currentIndex,
              gameId,
              gameTitle,
              winners: result.winnerIndices,
              pointsAwarded,
              summary: result.reason,
            },
          ],
          phase: done ? 'podium' : 'standings',
        };
      });
    },
    [audio],
  );

  const handleCupMultiDuelComplete = useCallback(
    (placements: { playerIndex: number; placement: 1 | 2 | 3 | 4; score: number }[], reason: string) => {
      setActiveTwoPlayerGameId(null);
      setTournament((prev) => {
        if (!prev) return null;
        const gameId = prev.queue[prev.currentIndex];
        const gameTitle = TWO_PLAYER_GAMES.find((g) => g.id === gameId)?.title ?? String(gameId);
        const pointsAwarded = Array.from({ length: prev.playerCount }, () => 0);
        const winners: number[] = [];

        placements.forEach((p) => {
          const pts = p.placement === 1 ? 3 : p.placement === 2 ? 2 : p.placement === 3 ? 1 : 0;
          pointsAwarded[p.playerIndex] = pts;
          if (p.placement === 1) winners.push(p.playerIndex);
        });

        const nextScores = prev.scores.map((s, i) => s + (pointsAwarded[i] ?? 0));
        const nextIndex = prev.currentIndex + 1;
        const done = nextIndex >= prev.queue.length;
        if (done) audio.playCupFanfare();

        return {
          ...prev,
          scores: nextScores,
          currentIndex: nextIndex,
          history: [
            ...prev.history,
            {
              roundIndex: prev.currentIndex,
              gameId,
              gameTitle,
              winners,
              pointsAwarded,
              summary: reason,
            },
          ],
          phase: done ? 'podium' : 'standings',
        };
      });
    },
    [audio],
  );

  const handleExitCup = useCallback(() => {
    audio.playUiClick();
    audio.setTheme('lobby', false);
    setTournament(null);
    setActiveMatch(null);
    setActiveTwoPlayerGameId(null);
  }, [audio]);

  const handleSelectTwoPlayerGame = useCallback(
    (
      gameId: TwoPlayerGameId,
      opponentOverride?: TwoPlayerOpponentMode,
      difficultyOverride?: BotDifficulty,
    ) => {
      audio.unlock();
      audio.playPowerup();
      const opp = opponentOverride ?? twoPlayerOpponent;
      if (opponentOverride) setTwoPlayerOpponent(opponentOverride);
      if (difficultyOverride) setBotDifficulty(difficultyOverride);
      const meta = TWO_PLAYER_GAMES.find((g) => g.id === gameId);
      const subtitle =
        playerCount > 2
          ? `${playerCount}-Player ${playerCount === 4 ? 'Bracket / 2v2' : 'Round-Robin'} · Loading`
          : opp === 'vs_cpu'
            ? `1P vs Bot (${(difficultyOverride ?? botDifficulty).toUpperCase()})`
            : '2-Player Duel · Get Ready!';
      runTransition(
        meta?.title ?? 'DUEL',
        subtitle,
        '#1DA1E8',
        () => setActiveTwoPlayerGameId(gameId),
        280,
      );
    },
    [audio, playerCount, twoPlayerOpponent, botDifficulty, runTransition],
  );

  const handleMatchWinner = useCallback(
    (winner: 1 | 2 | 'draw') => {
      if (winner === 1) setSessionScores((prev) => ({ ...prev, p1: prev.p1 + 1 }));
      else if (winner === 2) setSessionScores((prev) => ({ ...prev, p2: prev.p2 + 1 }));
      const gameTitle =
        TWO_PLAYER_GAMES.find((g) => g.id === activeTwoPlayerGameId)?.title ?? '2P Duel';
      setArcadeStats((st) =>
        recordArcadeMatch(st, {
          title: gameTitle,
          modeLabel: twoPlayerOpponent === 'vs_cpu' ? '1P vs Bot' : '2P Duel',
          playerCount: 2,
          winnerIndices: winner === 1 ? [0] : winner === 2 ? [1] : [0, 1],
          winnerLabel:
            winner === 'draw'
              ? 'Draw'
              : winner === 1
                ? 'P1 Win'
                : twoPlayerOpponent === 'vs_cpu'
                  ? 'BOT Win'
                  : 'P2 Win',
        }),
      );
    },
    [activeTwoPlayerGameId, twoPlayerOpponent],
  );

  const handleSelectPartyGame = useCallback(
    (gameId: GameId) => {
      audio.unlock();
      audio.playUiClick();
      audio.setTheme('lobby', true);
      setActiveDailyBots(undefined);
      setDailyRewardSummary(null);
      setSetupGameId(gameId);
    },
    [audio],
  );

  const handleStartMatch = useCallback(
    (settings: MatchSettings, chars: CharacterId[]) => {
      audio.unlock();
      audio.playPowerup();
      const meta = GAMES_CATALOG.find((g) => g.id === settings.gameId);
      runTransition(
        meta?.title ?? 'Party Arena',
        `${settings.playerCount}-Player Match · Get Ready!`,
        settings.playerCount === 3 ? '#22C55E' : '#FFC107',
        () => {
          setPlayerCount(settings.playerCount);
          setPlayerChars(chars);
          savePlayerCharacters(chars);
          setActiveDailyBots(undefined);
          setDailyRewardSummary(null);
          setSetupGameId(null);
          setActiveMatch(settings);
        },
        360,
      );
    },
    [audio, runTransition],
  );

  const handleStartDailyChallenge = useCallback(() => {
    audio.unlock();
    audio.playPowerup();
    const botList = Array.from({ length: dailySpec.playerCount - 1 }, (_, i) => i + 1);
    runTransition(
      dailyGameMeta.title.toUpperCase(),
      `Daily ${dailySpec.playerCount}P Challenge · Beat the Bots!`,
      '#F5B422',
      () => {
        setSoloMode(false);
        setPlayerCount(dailySpec.playerCount);
        setActiveTwoPlayerGameId(null);
        setSetupGameId(null);
        setDailyRewardSummary(null);
        setActiveDailyBots(botList);
        setActiveMatch({
          gameId: dailySpec.gameId,
          playerCount: dailySpec.playerCount,
          roundsToWin: 1,
          roundDuration: dailyGameMeta.defaultDuration,
          scoreLimit: 0,
          difficulty: 'normal',
          arenaIndex: 0,
        });
      },
      340,
    );
  }, [audio, dailyGameMeta, dailySpec, runTransition]);

  const handleStandaloneMatchComplete = useCallback(
    (result: RoundResult) => {
      const gameTitle =
        GAMES_CATALOG.find((g) => g.id === activeMatch?.gameId)?.title ?? 'Party Arena';
      const winnerLabel =
        result.winnerIndices.length > 1
          ? 'Tie!'
          : `${PLAYER_COLORS[result.winnerIndices[0]]?.label ?? `P${(result.winnerIndices[0] ?? 0) + 1}`} Win`;
      const isDailyMatch =
        Boolean(activeDailyBots) || activeMatch?.gameId === dailySpec.gameId;
      setArcadeStats((st) =>
        recordArcadeMatch(st, {
          title: gameTitle,
          modeLabel: activeDailyBots ? 'Daily Challenge' : 'Party Arena',
          playerCount: activeMatch?.playerCount ?? playerCount,
          winnerIndices: result.winnerIndices,
          winnerLabel,
        }),
      );

      if (isDailyMatch && result.winnerIndices.includes(0)) {
        const res = completeDailyChallenge(todayKey);
        if (res.isNewCompletion) {
          audio.playDailyReward();
          setDailyState(res.state);
          setArcadeStats((st) => awardBonusCrowns(st, 0, res.crownsEarned));

          let rewardEntry: PodiumRewardEntry | undefined;
          const anyLocked = EQUIPMENT_CATALOG.some((it) => !unlockedGear.includes(it.id));
          if (anyLocked) {
            const reward = pickTieredAdventureReward(1, unlockedGear);
            if (reward.isNew && !unlockedGear.includes(reward.item.id)) {
              const nextGear = [...unlockedGear, reward.item.id];
              setUnlockedGear(nextGear);
              saveUnlockedEquipment(nextGear);
            }
            rewardEntry = {
              place: 1,
              item: reward.item,
              isNew: reward.isNew,
              recipientLabel: PLAYER_COLORS[0].label,
            };
          }

          setDailyRewardSummary({
            headline: res.streakMilestone ? 'STREAK MILESTONE!' : 'DAILY CROWN CLAIMED!',
            subline: `${res.state.streak}-day streak · +${res.crownsEarned} ${res.crownsEarned === 1 ? 'Crown' : 'Crowns'}${rewardEntry ? ` & ${rewardEntry.item.name}` : ''}`,
            rewardEntry,
          });
        }
      }
    },
    [
      activeDailyBots,
      activeMatch,
      audio,
      dailySpec.gameId,
      playerCount,
      todayKey,
      unlockedGear,
    ],
  );

  const handleOpenAdventure = useCallback(() => {
    audio.unlock();
    audio.playUiClick();
    setShowAdventureSetup(true);
  }, [audio]);

  const handleStartNewAdventure = useCallback(
    (config: AdventureSetupConfig) => {
      audio.unlock();
      audio.playPowerup();
      const board = ADVENTURE_BOARDS[config.mapId];
      const trophyNodeId = pickNextTrophyNodeId(config.mapId, board.startNodeId);
      const players: BoardPlayerState[] = Array.from({ length: config.playerCount }, (_, i) => ({
        playerIndex: i,
        isBot: Boolean(config.botFlags[i]),
        color: PLAYER_COLORS[i].hex,
        currentNodeId: board.startNodeId,
        coins: 10,
        trophies: 0,
        hp: 100,
        maxHp: 100,
        shield: false,
        items: [],
        rollsCount: 0,
        miniGameWins: 0,
        tilesMoved: 0,
        headgear: config.loadouts[i]?.headgear ?? 'none',
        aura: config.loadouts[i]?.aura ?? 'none',
        weapon: config.loadouts[i]?.weapon ?? 'none',
      }));
      const initialOrder = Array.from({ length: config.playerCount }, (_, i) => i);
      const newState: AdventureMatchState = {
        id: `adv_${Date.now()}`,
        mapId: config.mapId,
        winMode: config.winMode,
        playerCount: config.playerCount,
        targetTrophies: config.targetTrophies,
        players,
        turnOrder: initialOrder,
        turnOrderIndex: 0,
        roundNumber: 1,
        phase: 'TURN_ORDER_ROLL',
        trophyNodeId,
        usedMiniGameIds: [],
        traps: [],
        updatedAt: Date.now(),
      };
      setAdventureRewards([]);
      saveAdventureMatch(newState);
      setSavedAdventure(newState);
      setShowAdventureSetup(false);
      runTransition(
        board.name.toUpperCase(),
        config.winMode === 'race_to_end'
          ? `${config.playerCount}P Race to Finish · Spin Turn Order!`
          : `${config.playerCount}P Trophy Hunt · Goal: ${config.targetTrophies} Trophies`,
        board.accentHex,
        () => {
          setActiveSoloGameId(null);
          setActiveMatch(null);
          setActiveTwoPlayerGameId(null);
          setTournament(null);
          setAdventureMiniGameMatch(null);
          setAdventureMatch(newState);
        },
        360,
      );
    },
    [audio, runTransition],
  );

  const handleResumeAdventure = useCallback(() => {
    audio.unlock();
    const existing = savedAdventure ?? loadAdventureMatch();
    if (!existing) {
      handleOpenAdventure();
      return;
    }
    audio.playPowerup();
    const safePhase =
      existing.phase === 'TURN_ORDER_ROLL'
        ? 'TURN_ORDER_ROLL'
        : existing.phase === 'JUNCTION_CHOICE'
          ? 'JUNCTION_CHOICE'
          : 'TURN_START';
    const resumed: AdventureMatchState = {
      ...existing,
      phase: safePhase,
      activeMiniGameId: undefined,
      updatedAt: Date.now(),
    };
    const board = ADVENTURE_BOARDS[resumed.mapId];
    setAdventureRewards([]);
    saveAdventureMatch(resumed);
    setSavedAdventure(resumed);
    setShowAdventureSetup(false);
    runTransition(
      `RESUME ${board.name.toUpperCase()}`,
      `Round ${resumed.roundNumber} · ${resumed.playerCount} Players`,
      board.accentHex,
      () => {
        setActiveSoloGameId(null);
        setActiveMatch(null);
        setActiveTwoPlayerGameId(null);
        setTournament(null);
        setAdventureMiniGameMatch(null);
        setAdventureMatch(resumed);
      },
      320,
    );
  }, [audio, savedAdventure, handleOpenAdventure, runTransition]);

  const handleUpdateAdventureMatch = useCallback((next: AdventureMatchState) => {
    setAdventureMatch(next);
    if (next.phase === 'VICTORY') {
      clearAdventureMatch();
      setSavedAdventure(null);
    } else {
      saveAdventureMatch(next);
      setSavedAdventure(next);
    }
  }, []);

  const handleTriggerAdventureMiniGame = useCallback(
    (stateForMiniGame: AdventureMatchState) => {
      audio.unlock();
      audio.playPowerup();
      const competitiveCatalog = GAMES_CATALOG.filter((g) => !g.coopOnly);
      const sourceList = competitiveCatalog.length > 0 ? competitiveCatalog : GAMES_CATALOG;
      const unused = sourceList.filter((g) => !stateForMiniGame.usedMiniGameIds.includes(g.id));
      const pool = unused.length > 0 ? unused : sourceList;
      const picked = pool[Math.floor(Math.random() * pool.length)] ?? GAMES_CATALOG[0];
      const nextUsed =
        unused.length > 0
          ? [...stateForMiniGame.usedMiniGameIds, picked.id]
          : [picked.id];

      const updatedState: AdventureMatchState = {
        ...stateForMiniGame,
        phase: 'ROUND_MINIGAME',
        activeMiniGameId: picked.id,
        usedMiniGameIds: nextUsed,
        updatedAt: Date.now(),
      };
      saveAdventureMatch(updatedState);
      setSavedAdventure(updatedState);

      runTransition(
        picked.title.toUpperCase(),
        `Adventure Round ${stateForMiniGame.roundNumber} · Win Coins! (+10 / +6 / +3 / +1)`,
        picked.accentColor,
        () => {
          setAdventureMatch(updatedState);
          setAdventureMiniGameMatch({
            gameId: picked.id,
            playerCount: stateForMiniGame.playerCount,
            roundsToWin: 1,
            roundDuration: picked.defaultDuration,
            scoreLimit: 5,
            difficulty: 'normal',
            arenaIndex: Math.floor(Math.random() * picked.arenas.length),
          });
        },
        400,
      );
    },
    [audio, runTransition],
  );

  const handleAdventureMiniGameComplete = useCallback(
    (result: RoundResult) => {
      if (!adventureMatch) return;
      const COIN_BY_PLACE: Record<number, number> = { 1: 10, 2: 6, 3: 3, 4: 1 };
      const entryMap = new Map(result.entries.map((e) => [e.playerIndex, e]));
      const payouts: AdventureCoinPayout[] = adventureMatch.players.map((p) => {
        const entry = entryMap.get(p.playerIndex);
        const place = entry?.placement ?? 4;
        const coinsAwarded = COIN_BY_PLACE[place] ?? 1;
        const itemAwarded = place === 1 || place === 2 ? pickRandomAdventureItem(place) : undefined;
        return {
          playerIndex: p.playerIndex,
          placement: place,
          coinsAwarded,
          itemAwarded,
        };
      });
      const payoutByIdx = new Map(payouts.map((pay) => [pay.playerIndex, pay]));

      const updatedPlayers = adventureMatch.players.map((p) => {
        const pay = payoutByIdx.get(p.playerIndex);
        const wonMini = result.winnerIndices.includes(p.playerIndex);
        const currentItems = Array.isArray(p.items) ? p.items : [];
        const nextItems = pay?.itemAwarded
          ? [...currentItems, pay.itemAwarded].slice(-MAX_ADVENTURE_ITEMS)
          : currentItems;
        return {
          ...p,
          coins: p.coins + (pay?.coinsAwarded ?? 1),
          items: nextItems,
          hp: typeof p.hp === 'number' ? p.hp : 100,
          maxHp: typeof p.maxHp === 'number' ? p.maxHp : 100,
          shield: Boolean(p.shield),
          lastPlacement: pay?.placement ?? 4,
          miniGameWins: p.miniGameWins + (wonMini ? 1 : 0),
        };
      });

      const nextRoundState: AdventureMatchState = {
        ...adventureMatch,
        players: updatedPlayers,
        roundNumber: adventureMatch.roundNumber + 1,
        turnOrderIndex: 0,
        phase: 'TURN_START',
        activeMiniGameId: undefined,
        lastMiniGamePayouts: payouts,
        updatedAt: Date.now(),
      };
      saveAdventureMatch(nextRoundState);
      setSavedAdventure(nextRoundState);
      audio.setTheme('lobby', false);

      const board = ADVENTURE_BOARDS[nextRoundState.mapId];
      runTransition(
        board.name.toUpperCase(),
        `Round ${nextRoundState.roundNumber} · Coins & Items Awarded!`,
        '#FFCC00',
        () => {
          setAdventureMiniGameMatch(null);
          setAdventureMatch(nextRoundState);
        },
        320,
      );
    },
    [adventureMatch, audio, runTransition],
  );

  const handleFinishAdventureVictory = useCallback(
    (finalState: AdventureMatchState) => {
      audio.playCupFanfare();
      clearAdventureMatch();
      setSavedAdventure(null);
      setAdventureMiniGameMatch(null);

      const sorted = [...finalState.players].sort(
        (a, b) =>
          computeAdventurePlayerSortKey(finalState, b) -
          computeAdventurePlayerSortKey(finalState, a),
      );
      const topScore = sorted[0] ? computeAdventurePlayerSortKey(finalState, sorted[0]) : 0;
      const firstPlacePlayers = sorted.filter(
        (p) => computeAdventurePlayerSortKey(finalState, p) === topScore,
      );
      const remainingPlayers = sorted.filter(
        (p) => computeAdventurePlayerSortKey(finalState, p) < topScore,
      );
      const secondScore = remainingPlayers[0]
        ? computeAdventurePlayerSortKey(finalState, remainingPlayers[0])
        : -1;
      const secondPlacePlayers =
        remainingPlayers.length > 0
          ? remainingPlayers.filter(
              (p) => computeAdventurePlayerSortKey(finalState, p) === secondScore,
            )
          : [];

      const boardTitle = ADVENTURE_BOARDS[finalState.mapId]?.name ?? 'Adventure Board';
      const crownWinners = firstPlacePlayers.map((p) => p.playerIndex);
      setArcadeStats((st) =>
        recordArcadeMatch(st, {
          title: boardTitle,
          modeLabel: 'Adventure Mode',
          playerCount: finalState.players.length,
          winnerIndices: crownWinners,
          winnerLabel:
            crownWinners.length > 1
              ? 'Tie!'
              : `${PLAYER_COLORS[crownWinners[0]]?.label ?? `P${crownWinners[0] + 1}`} Crown`,
          isCrown: true,
        }),
      );

      let nextUnlocked = [...unlockedGear];
      const grantedRewards: PodiumRewardEntry[] = [];

      const firstHumans = firstPlacePlayers.filter((p) => !p.isBot);
      if (firstHumans.length > 0) {
        const r1 = pickTieredAdventureReward(1, nextUnlocked);
        if (r1.isNew && !nextUnlocked.includes(r1.item.id)) {
          nextUnlocked = [...nextUnlocked, r1.item.id];
        }
        grantedRewards.push({
          place: 1,
          item: r1.item,
          isNew: r1.isNew,
          recipientLabel: firstHumans.map((w) => PLAYER_COLORS[w.playerIndex].label).join(' & '),
        });
      }

      const secondHumans = secondPlacePlayers.filter((p) => !p.isBot);
      if (secondHumans.length > 0) {
        const r2 = pickTieredAdventureReward(2, nextUnlocked);
        if (r2.isNew && !nextUnlocked.includes(r2.item.id)) {
          nextUnlocked = [...nextUnlocked, r2.item.id];
        }
        grantedRewards.push({
          place: 2,
          item: r2.item,
          isNew: r2.isNew,
          recipientLabel: secondHumans.map((w) => PLAYER_COLORS[w.playerIndex].label).join(' & '),
        });
      }

      if (nextUnlocked.length !== unlockedGear.length) {
        setUnlockedGear(nextUnlocked);
        saveUnlockedEquipment(nextUnlocked);
      }
      setAdventureRewards(grantedRewards);

      setAdventureMatch({
        ...finalState,
        phase: 'VICTORY',
        updatedAt: Date.now(),
      });
    },
    [audio, unlockedGear],
  );

  const handleExitAndSaveAdventure = useCallback(
    (currentState: AdventureMatchState) => {
      audio.playUiClick();
      audio.setTheme('lobby', false);
      const safePhase =
        currentState.phase === 'TURN_ORDER_ROLL'
          ? 'TURN_ORDER_ROLL'
          : currentState.phase === 'JUNCTION_CHOICE'
            ? 'JUNCTION_CHOICE'
            : 'TURN_START';
      const toSave: AdventureMatchState = {
        ...currentState,
        phase: safePhase,
        activeMiniGameId: undefined,
        updatedAt: Date.now(),
      };
      saveAdventureMatch(toSave);
      setSavedAdventure(toSave);
      runTransition(
        'BOARD SAVED',
        'Resume anytime from Adventure Mode',
        '#34C759',
        () => {
          setAdventureMiniGameMatch(null);
          setAdventureMatch(null);
        },
        240,
      );
    },
    [audio, runTransition],
  );

  const handleExitToLauncher = useCallback(() => {
    audio.playUiClick();
    audio.setTheme('lobby', false);
    if (adventureMatch && adventureMatch.phase !== 'VICTORY') {
      const toSave: AdventureMatchState = {
        ...adventureMatch,
        phase: 'TURN_START',
        activeMiniGameId: undefined,
        updatedAt: Date.now(),
      };
      saveAdventureMatch(toSave);
      setSavedAdventure(toSave);
    }
    runTransition(
      'DUELBOX',
      'Back to Arcade Hub',
      '#FF3B30',
      () => {
        setActiveMatch(null);
        setActiveDailyBots(undefined);
        setDailyRewardSummary(null);
        setActiveTwoPlayerGameId(null);
        setTournament(null);
        setAdventureMiniGameMatch(null);
        setAdventureMatch(null);
      },
      220,
    );
  }, [adventureMatch, audio, runTransition]);

  const savedAdventureLabel = useMemo(() => {
    if (!savedAdventure) return undefined;
    const board = ADVENTURE_BOARDS[savedAdventure.mapId];
    return `${board.name} · Rd ${savedAdventure.roundNumber} · ${savedAdventure.playerCount}P`;
  }, [savedAdventure]);

  const profiles: PlayerProfile[] = useMemo(() => {
    const count = adventureMiniGameMatch
      ? adventureMiniGameMatch.playerCount
      : activeMatch
        ? activeMatch.playerCount
        : playerCount;
    return Array.from({ length: count }).map((_, idx) => ({
      index: idx,
      characterId: playerChars[idx] ?? 'volt_knight',
      color: PLAYER_COLORS[idx],
    }));
  }, [adventureMiniGameMatch, activeMatch, playerCount, playerChars]);

  const setupGame = setupGameId ? GAMES_CATALOG.find((g) => g.id === setupGameId) ?? null : null;
  const cupProgress =
    tournament && tournament.phase === 'playing'
      ? { current: tournament.currentIndex + 1, total: tournament.queue.length }
      : undefined;

  const isHomeIdle =
    !activeSoloGameId &&
    !activeMatch &&
    !activeTwoPlayerGameId &&
    !tournament &&
    !adventureMatch &&
    !adventureMiniGameMatch;

  return (
    <div className="relative w-full h-full bg-[#F5F9FC] text-[#232A32] overflow-hidden select-none">
      {/* Starting Menu Title Screen */}
      {isHomeIdle && screen === 'menu' && (
        <StartMenu
          muted={arcadeSettings.muted}
          twoPlayerCount={TWO_PLAYER_GAMES.length}
          partyGameCount={GAMES_CATALOG.length}
          soloGameCount={SOLO_GAMES.length}
          hasSavedAdventure={Boolean(savedAdventure)}
          savedAdventureLabel={savedAdventureLabel}
          onOpenAdventure={handleOpenAdventure}
          onResumeAdventure={handleResumeAdventure}
          onToggleMute={handleToggleMute}
          onOpenSettings={() => {
            audio.unlock();
            audio.playUiClick();
            setShowSettings(true);
          }}
          onEnterSolo={handleEnterSolo}
          onEnterMode={handleEnterMode}
          onStartPartyCup={handleStartPartyCup}
        />
      )}

      {/* 1P Solo, 2P Challenge & 3P/4P Party Hub */}
      {isHomeIdle && screen === 'hub' && (
        <ArcadeLauncher
          soloMode={soloMode}
          onEnterSoloMode={() => {
            audio.unlock();
            audio.playUiClick();
            setSoloMode(true);
          }}
          onSelectSoloGame={handleSelectSoloGame}
          playerCount={playerCount}
          onChangePlayerCount={(cnt) => {
            audio.unlock();
            audio.playUiClick();
            setSoloMode(false);
            setPlayerCount(cnt);
          }}
          twoPlayerOpponent={twoPlayerOpponent}
          onChangeTwoPlayerOpponent={(mode) => {
            audio.unlock();
            audio.playUiClick();
            setTwoPlayerOpponent(mode);
          }}
          botDifficulty={botDifficulty}
          onChangeBotDifficulty={(diff) => {
            audio.unlock();
            audio.playUiClick();
            setBotDifficulty(diff);
          }}
          sessionScores={sessionScores}
          arcadeSettings={arcadeSettings}
          hasSavedAdventure={Boolean(savedAdventure)}
          savedAdventureLabel={savedAdventureLabel}
          onOpenAdventure={handleOpenAdventure}
          onResumeAdventure={handleResumeAdventure}
          onToggleMute={handleToggleMute}
          onSelectTwoPlayerGame={handleSelectTwoPlayerGame}
          onSelectPartyGame={handleSelectPartyGame}
          onStartPartyCup={handleStartPartyCup}
          onBackToMenu={() => {
            audio.playUiClick();
            runTransition('DUELBOX', 'Main Menu', '#FFC107', () => setScreen('menu'), 180);
          }}
          onOpenSettings={() => {
            audio.unlock();
            audio.playUiClick();
            setSettingsTab('settings');
            setShowSettings(true);
          }}
          onOpenLocker={() => {
            audio.unlock();
            audio.playUiClick();
            setSettingsTab('locker');
            setShowSettings(true);
          }}
          playerStreaks={arcadeStats.currentStreak}
          dailyChallenge={{
            game: dailyGameMeta,
            playerCount: dailySpec.playerCount,
            streak: dailyState.streak,
            bestStreak: dailyState.bestStreak,
            completedToday: dailyCompletedToday,
            totalDailyCrowns: dailyState.totalDailyCrowns,
          }}
          onStartDailyChallenge={handleStartDailyChallenge}
          onOpenCredits={() => {
            audio.unlock();
            audio.playUiClick();
            setShowCredits(true);
          }}
        />
      )}

      {/* Active 1P Solo Game */}
      {activeSoloGameId && (
        <StickmanSoloStage
          gameId={activeSoloGameId}
          muted={arcadeSettings.muted}
          onToggleMute={handleToggleMute}
          onExit={() => {
            audio.playUiClick();
            runTransition(
              '1P SOLO',
              'Back to Solo Arena',
              '#22C55E',
              () => {
                setActiveSoloGameId(null);
                setSoloMode(true);
                setScreen('hub');
              },
              200,
            );
          }}
        />
      )}

      {/* Active Duel Game (2P / 3P Round-Robin / 4P Bracket & 2v2) */}
      {!activeSoloGameId && activeTwoPlayerGameId && !activeMatch && (
        <TwoPlayerStage
          gameId={activeTwoPlayerGameId}
          playerCount={tournament ? tournament.playerCount : playerCount}
          initialOpponentMode={tournament ? tournament.opponentMode : twoPlayerOpponent}
          difficulty={botDifficulty}
          flipTopDefault={arcadeSettings.tabletopFlipTopPlayers}
          muted={arcadeSettings.muted}
          audio={audio}
          cupProgress={cupProgress}
          onTournamentGameComplete={
            tournament && tournament.playerCount === 2 ? handleCup2PGameComplete : undefined
          }
          onMultiTournamentComplete={
            tournament && tournament.playerCount > 2 ? handleCupMultiDuelComplete : undefined
          }
          onMatchWinner={handleMatchWinner}
          onToggleMute={handleToggleMute}
          onSelectAnotherGame={(nextId) => setActiveTwoPlayerGameId(nextId)}
          onExit={handleExitToLauncher}
        />
      )}

      {/* Match Setup Modal (Standalone 2–4P Party Arenas) */}
      {setupGame && !activeMatch && !activeTwoPlayerGameId && (
        <MatchSetupModal
          game={setupGame}
          initialPlayerCount={playerCount}
          initialChars={playerChars}
          tabletopFlip={arcadeSettings.tabletopFlipTopPlayers}
          unlockedGear={unlockedGear}
          playerLoadouts={playerLoadouts}
          onUpdateLoadouts={handleUpdateLoadouts}
          onStartMatch={handleStartMatch}
          onBack={() => {
            audio.playUiClick();
            setSetupGameId(null);
          }}
        />
      )}

      {/* Active 3-4P Party Arena */}
      {activeMatch && (
        <GameStage
          match={activeMatch}
          profiles={profiles}
          arcadeSettings={arcadeSettings}
          audio={audio}
          cupProgress={cupProgress}
          onTournamentGameComplete={tournament ? handleCupPartyGameComplete : undefined}
          botIndices={!tournament ? activeDailyBots : undefined}
          dailyProgress={
            !tournament && activeDailyBots
              ? { streak: dailyState.streak, completed: dailyCompletedToday }
              : undefined
          }
          dailyRewardSummary={!tournament ? dailyRewardSummary : null}
          onStandaloneMatchComplete={!tournament ? handleStandaloneMatchComplete : undefined}
          onToggleMute={handleToggleMute}
          onOpenSettings={() => {
            audio.playUiClick();
            setShowSettings(true);
          }}
          onExitToLauncher={handleExitToLauncher}
        />
      )}

      {/* Adventure Mode Mini-Game Round Stage */}
      {adventureMatch && adventureMiniGameMatch && (
        <GameStage
          match={adventureMiniGameMatch}
          profiles={profiles}
          arcadeSettings={arcadeSettings}
          audio={audio}
          adventureProgress={{
            round: adventureMatch.roundNumber,
            mapName: ADVENTURE_BOARDS[adventureMatch.mapId].name,
            botIndices: adventureMatch.players
              .filter((p) => p.isBot)
              .map((p) => p.playerIndex),
          }}
          onAdventureGameComplete={handleAdventureMiniGameComplete}
          onToggleMute={handleToggleMute}
          onOpenSettings={() => {
            audio.playUiClick();
            setShowSettings(true);
          }}
          onExitToLauncher={handleExitToLauncher}
        />
      )}

      {/* Adventure Mode Interactive Board Stage */}
      {adventureMatch && adventureMatch.phase !== 'VICTORY' && !adventureMiniGameMatch && (
        <AdventureBoardStage
          match={adventureMatch}
          muted={arcadeSettings.muted}
          tabletopFlip={arcadeSettings.tabletopFlipTopPlayers}
          audio={audio}
          onUpdateMatch={handleUpdateAdventureMatch}
          onTriggerMiniGame={handleTriggerAdventureMiniGame}
          onFinishVictory={handleFinishAdventureVictory}
          onToggleMute={handleToggleMute}
          onExitAndSave={handleExitAndSaveAdventure}
        />
      )}

      {/* Adventure Mode Grand Finale Podium (Ranked by Race Finish or Trophies + Coins) */}
      {adventureMatch && adventureMatch.phase === 'VICTORY' && !adventureMiniGameMatch && (() => {
        const isRaceMode = adventureMatch.winMode === 'race_to_end';
        const sorted = [...adventureMatch.players].sort(
          (a, b) =>
            computeAdventurePlayerSortKey(adventureMatch, b) -
            computeAdventurePlayerSortKey(adventureMatch, a),
        );
        const topScore = computeAdventurePlayerSortKey(adventureMatch, sorted[0]);
        const winners = sorted.filter(
          (p) => computeAdventurePlayerSortKey(adventureMatch, p) === topScore,
        );
        const board = ADVENTURE_BOARDS[adventureMatch.mapId];
        return (
          <CelebrationPodium
            isGrandFinale
            badgeText={`${board.name} · ${isRaceMode ? 'Finish Line!' : 'Adventure Finale'}`}
            title={
              winners.length === 1
                ? `${PLAYER_COLORS[winners[0].playerIndex].label}${winners[0].isBot ? ' (BOT)' : ''} ${isRaceMode ? 'Wins the Race!' : 'Wins the Board!'}`
                : 'Tie Champions Crowned!'
            }
            subtitle={
              isRaceMode
                ? `Completed in ${adventureMatch.roundNumber} rounds · Ranked by Track Progress & Coins`
                : `Completed in ${adventureMatch.roundNumber} rounds · Ranked by Trophies & Coins`
            }
            standings={adventureMatch.players.map((p) => {
              const sortKey = computeAdventurePlayerSortKey(adventureMatch, p);
              const pct =
                adventureMatch.winnerIndex === p.playerIndex
                  ? 100
                  : getRaceProgressPct(adventureMatch.mapId, p.currentNodeId);
              return {
                playerIndex: p.playerIndex,
                label: `${PLAYER_COLORS[p.playerIndex].label}${p.isBot ? ' BOT' : ''}`,
                hex: p.color,
                score: isRaceMode ? pct : p.trophies,
                scoreUnit: isRaceMode ? '% Track' : p.trophies === 1 ? 'Trophy' : 'Trophies',
                secondaryText: `${p.coins} Coins`,
                sortKey,
                isBot: p.isBot,
                headgear: p.headgear,
                aura: p.aura,
                weapon: p.weapon,
                isWinner: sortKey === topScore,
              };
            })}
            rewardEquipments={adventureRewards}
            actions={
              <div className="flex flex-wrap gap-2.5">
                <button
                  onClick={() => {
                    audio.playUiClick();
                    setAdventureRewards([]);
                    setAdventureMatch(null);
                    setShowAdventureSetup(true);
                  }}
                  className="flex-1 min-h-[48px] py-3 rounded-2xl bg-[#34C759] hover:bg-emerald-400 text-[#1a1a2e] font-display font-bold text-base border-[3.5px] border-[#1a1a2e] shadow-[0_5px_0_#1a1a2e] active:translate-y-1 cursor-pointer flex items-center justify-center gap-2"
                >
                  <RotateCcw className="w-5 h-5" />
                  <span>New Adventure</span>
                </button>
                <button
                  onClick={() => {
                    audio.playUiClick();
                    audio.setTheme('lobby', false);
                    setAdventureRewards([]);
                    setAdventureMatch(null);
                  }}
                  className="px-5 min-h-[48px] py-3 rounded-2xl bg-white hover:bg-zinc-100 text-[#1a1a2e] font-display font-bold text-sm border-[3px] border-[#1a1a2e] shadow-[0_4px_0_#1a1a2e] active:translate-y-1 cursor-pointer flex items-center justify-center gap-2"
                >
                  <Home className="w-4 h-4" />
                  <span>Arcade Menu</span>
                </button>
              </div>
            }
          />
        );
      })()}

      {/* Adventure Setup Modal */}
      {showAdventureSetup && (
        <AdventureSetupModal
          audio={audio}
          hasSavedAdventure={Boolean(savedAdventure)}
          savedSummary={savedAdventureLabel}
          unlockedGear={unlockedGear}
          playerLoadouts={playerLoadouts}
          onUpdateLoadouts={handleUpdateLoadouts}
          onResumeSaved={handleResumeAdventure}
          onStartAdventure={handleStartNewAdventure}
          onBack={() => {
            audio.playUiClick();
            setShowAdventureSetup(false);
          }}
        />
      )}

      {/* Party Cup Tournament Modal (Intro / Standings / Winner Podium) */}
      {tournament && tournament.phase !== 'playing' && (
        <PartyCupModal
          tournament={tournament}
          onReroll={handleRerollCup}
          onUpdateQueue={handleUpdateCupQueue}
          onStartNextGame={handleStartNextCupGame}
          onNewCup={() =>
            handleStartPartyCup(
              tournament.playerCount,
              tournament.mode === '2p' ? tournament.opponentMode : undefined,
            )
          }
          onExit={handleExitCup}
        />
      )}

      {showSettings && (
        <ArcadeSettingsModal
          settings={arcadeSettings}
          initialTab={settingsTab}
          unlockedGear={unlockedGear}
          playerLoadouts={playerLoadouts}
          onUpdateLoadouts={handleUpdateLoadouts}
          stats={arcadeStats}
          dailyChallenge={{ ...dailyState, completedToday: dailyCompletedToday }}
          onResetStats={() => {
            audio.playUiClick();
            setArcadeStats(resetArcadeStats());
          }}
          onUpdate={handleUpdateSettings}
          onClose={() => {
            audio.playUiClick();
            setShowSettings(false);
          }}
        />
      )}

      {showCredits && (
        <div className="fixed inset-0 z-50 bg-[#232A32]/60 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border-[4px] border-[#232A32] rounded-[28px] overflow-hidden shadow-[0_8px_0_#232A32] text-[#232A32] animate-pop-in">
            <div className="flex items-center justify-between px-6 py-4 border-b-[3px] border-[#232A32] bg-[#EAF2FA]">
              <div className="flex items-center gap-2.5">
                <Award className="w-5 h-5 text-[#F5B422]" />
                <h2 className="font-display text-2xl font-bold text-[#232A32]">
                  DUELBOX Collection
                </h2>
              </div>
              <button
                onClick={() => setShowCredits(false)}
                className="p-2 text-zinc-700 hover:text-zinc-950 bg-white border-2 border-zinc-900 rounded-xl cursor-pointer"
                aria-label="Close Credits"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm text-zinc-700 leading-relaxed">
              <div className="flex items-start gap-3">
                <Gamepad2 className="w-5 h-5 text-sky-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-zinc-950">
                    2-Player Duels ({TWO_PLAYER_GAMES.length} Games)
                  </div>
                  <p className="text-xs text-zinc-600 mt-0.5 line-clamp-4">
                    {TWO_PLAYER_GAMES.map((g) => g.title).join(' · ')}
                  </p>
                </div>
              </div>
              <div className="border-t border-zinc-900/15 pt-3 space-y-1.5 text-xs text-zinc-600">
                <p>
                  <strong className="text-zinc-900">
                    3–4 Player Party Arenas ({GAMES_CATALOG.length} Games):
                  </strong>{' '}
                  <span className="line-clamp-3">
                    {GAMES_CATALOG.map((g) => g.title).join(', ')}.
                  </span>
                </p>
                <p>
                  <strong className="text-zinc-900">Party Cup Mode:</strong> Plays 7 unique random
                  games back-to-back with live cumulative standings and crowns the overall winner
                  with a confetti podium celebration.
                </p>
              </div>
            </div>
            <div className="px-6 py-3.5 bg-[#F6F2E9] border-t-2 border-zinc-900 flex justify-end">
              <button
                onClick={() => setShowCredits(false)}
                className="px-5 py-2 bg-sky-400 hover:bg-sky-300 text-zinc-950 text-sm font-display font-bold rounded-xl border-2 border-zinc-900 shadow-[0_3px_0_#18181b] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Boot Splash Loader & Global Open/Close Curtain */}
      {booting && <BootSplashScreen onComplete={() => setBooting(false)} />}
      <GameTransitionCurtain transition={transition} />
      <OfflineIndicator />
    </div>
  );
}
