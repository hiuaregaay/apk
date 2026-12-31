import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bot,
  ChevronLeft,
  FlipVertical2,
  HelpCircle,
  RotateCcw,
  Shuffle,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ArcadeAudio } from '../audio/ArcadeAudio';
import { CelebrationPodium } from '../components/CelebrationPodium';
import { FullscreenButton } from '../components/FullscreenInstallControls';
import { BotDifficulty, TwoPlayerGameId, TwoPlayerOpponentMode } from '../types';
import { TWO_PLAYER_GAMES } from './twoPlayerCatalog';
import { TwoPlayerCoverArt } from './TwoPlayerCoverArt';
import {
  MultiDuelFormat,
  MultiDuelOverlay,
  MultiDuelPodiumActions,
  MultiDuelState,
  advanceMultiDuelState,
  computeMultiPlacements,
  createInitialMultiDuelState,
  getPlayerColor,
} from './components/MultiDuelOverlay';
import { Basketball2P } from './games/Basketball2P';
import { PokeStack2D } from './games/PokeStack2D';
import {
  GladiatorSumoDuel,
  IceHockeyDuel,
  LavaDuel2P,
  Soccer1v1Duel,
  TankClashDuel,
  TempleGemDuel,
} from './games/rebuilt/StickmanDuels2P';
import { ArcheryDuel2P, RacketClashDuel } from './games/rebuilt/StickmanExtraDuels2P';
import { ReflexSlapDuel2P, TugWarDuel2P } from './games/rebuilt/StickmanTapDuels2P';
import { BrickPongGame } from './games/vector/BrickPongGame';
import { BullseyeGame } from './games/vector/BullseyeGame';
import { BumperFlipGame } from './games/vector/BumperFlipGame';
import { CanyonJumpGame } from './games/vector/CanyonJumpGame';
import { ChipGoalGame } from './games/vector/ChipGoalGame';
import { FlipDashGame } from './games/vector/FlipDashGame';
import { PopRangeGame } from './games/vector/PopRangeGame';
import { TurboEightGame } from './games/vector/TurboEightGame';
import { WindBowGame } from './games/vector/WindBowGame';
import { AirHockey2P } from './games/AirHockey2P';
import { BlockBlast2D } from './games/BlockBlast2D';
import { Bowling2P } from './games/Bowling2P';
import { Chess2P } from './games/Chess2P';
import { ConnectFour2P } from './games/ConnectFour2P';
import { BlockDrop2D, DinoSprint2D, FlappyRace2D, FruitSlice2D } from './games/CreativePack2D';
import { Darts2P } from './games/Darts2P';
import { FingerJoust2P } from './games/FingerJoust2P';
import { GuessTheFlag2P } from './games/GuessTheFlag2P';
import { GuessTheSong2P } from './games/GuessTheSong2P';
import { HeroStack2D } from './games/HeroStack2D';
import { KnifeHit2P } from './games/KnifeHit2P';
import { MiniGolf2P } from './games/MiniGolf2P';
import { PenaltyKicks2P } from './games/PenaltyKicks2P';
import { PingPong2P } from './games/PingPong2P';
import { PoolDuel2P } from './games/PoolDuel2P';
import { RealOrFakeFlag2P } from './games/RealOrFakeFlag2P';
import { SlapHands2P } from './games/SlapHands2P';
import { SnakesDuel2P } from './games/SnakesDuel2P';
import { SpinnerWar2P } from './games/SpinnerWar2P';
import { SumoRing2P } from './games/SumoRing2P';
import { SwordDuel2P } from './games/SwordDuel2P';
import { TankDuel2P } from './games/TankDuel2P';
import { TicTacToe2P } from './games/TicTacToe2P';
import { TugOfWar2P } from './games/TugOfWar2P';
import { Battleship2P, Checkers2P, MemoryMatch2P, Reversi2P } from './games/bonus/BoardDuelPack';

interface TwoPlayerStageProps {
  gameId: TwoPlayerGameId;
  playerCount?: 2 | 3 | 4;
  initialOpponentMode: TwoPlayerOpponentMode;
  difficulty?: BotDifficulty;
  flipTopDefault: boolean;
  muted: boolean;
  audio: ArcadeAudio;
  cupProgress?: { current: number; total: number };
  onTournamentGameComplete?: (
    winner: 1 | 2 | 'draw',
    reason: string,
    p1Score: number,
    p2Score: number,
  ) => void;
  onMultiTournamentComplete?: (
    placements: { playerIndex: number; placement: 1 | 2 | 3 | 4; score: number }[],
    reason: string,
  ) => void;
  onMatchWinner?: (winner: 1 | 2 | 'draw') => void;
  onToggleMute: () => void;
  onSelectAnotherGame: (id: TwoPlayerGameId) => void;
  onExit: () => void;
}

export const NATIVE_MULTI_GAMES = new Set<TwoPlayerGameId>([]);

const TEAM_ONLY_NATIVE_GAMES = new Set<TwoPlayerGameId>([]);

export const TwoPlayerStage: React.FC<TwoPlayerStageProps> = ({
  gameId,
  playerCount = 2,
  initialOpponentMode,
  difficulty = 'normal',
  flipTopDefault,
  muted,
  audio,
  cupProgress,
  onTournamentGameComplete,
  onMultiTournamentComplete,
  onMatchWinner,
  onToggleMute,
  onSelectAnotherGame,
  onExit,
}) => {
  const isMulti = playerCount > 2;
  const game = TWO_PLAYER_GAMES.find((g) => g.id === gameId) ?? TWO_PLAYER_GAMES[0];
  const isNativeMulti = isMulti && NATIVE_MULTI_GAMES.has(game.id);
  const isTeamOnlyNative = TEAM_ONLY_NATIVE_GAMES.has(game.id);
  const [nativeTeamMode, setNativeTeamMode] = useState<boolean>(playerCount === 4);
  const isTeamActive = isNativeMulti
    ? isTeamOnlyNative
      ? playerCount === 4
      : playerCount === 4 && nativeTeamMode
    : false;

  const [opponentMode, setOpponentMode] = useState<TwoPlayerOpponentMode>(
    isMulti ? 'local_2p' : initialOpponentMode,
  );
  const [flipTop, setFlipTop] = useState<boolean>(flipTopDefault);
  const [roundKey, setRoundKey] = useState(1);
  const [countdown, setCountdown] = useState<number>(game.isTurnBased ? 0 : 3);
  const [showGo, setShowGo] = useState(false);
  const [scores, setScores] = useState({ p1: 0, p2: 0, hint: game.winTarget });
  const [multiScores, setMultiScores] = useState<number[]>([0, 0, 0, 0]);
  const [nativeMultiResult, setNativeMultiResult] = useState<{
    placements: { playerIndex: number; placement: 1 | 2 | 3 | 4; score: number }[];
    reason: string;
    isTeam: boolean;
  } | null>(null);
  const [matchResult, setMatchResult] = useState<{
    winner: 1 | 2 | 'draw';
    reason: string;
    p1Score: number;
    p2Score: number;
  } | null>(null);
  const [multiState, setMultiState] = useState<MultiDuelState | null>(() =>
    !isNativeMulti && (playerCount === 3 || playerCount === 4)
      ? createInitialMultiDuelState(playerCount)
      : null,
  );
  const [showRules, setShowRules] = useState(false);
  const [winCurtain, setWinCurtain] = useState<boolean>(false);
  const winCurtainTimerRef = useRef<number | null>(null);
  const shakeWrapRef = useRef<HTMLDivElement>(null);

  const pulseShake = useCallback(() => {
    const el = shakeWrapRef.current;
    if (!el) return;
    el.classList.remove('animate-clash-shake');
    void el.offsetWidth;
    el.classList.add('animate-clash-shake');
  }, []);

  useEffect(() => {
    return () => {
      if (winCurtainTimerRef.current !== null) {
        window.clearTimeout(winCurtainTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const nextIsNative = playerCount > 2 && NATIVE_MULTI_GAMES.has(gameId);
    if (winCurtainTimerRef.current !== null) {
      window.clearTimeout(winCurtainTimerRef.current);
      winCurtainTimerRef.current = null;
    }
    setWinCurtain(false);
    setRoundKey((k) => k + 1);
    setMatchResult(null);
    setNativeMultiResult(null);
    setMultiScores([0, 0, 0, 0]);
    setNativeTeamMode(playerCount === 4);
    setScores({ p1: 0, p2: 0, hint: game.winTarget });
    setOpponentMode(playerCount > 2 ? 'local_2p' : initialOpponentMode);
    setMultiState(
      !nextIsNative && (playerCount === 3 || playerCount === 4)
        ? createInitialMultiDuelState(playerCount)
        : null,
    );
    audio.unlock();
    audio.setTheme('lobby', false);
  }, [gameId, game.winTarget, playerCount, initialOpponentMode, audio]);

  // Video-matched 3-2-1-GO! countdown before action duels (500ms cadence, zero early play!)
  useEffect(() => {
    if (game.isTurnBased || (isMulti && !isNativeMulti && multiState?.phase !== 'playing')) {
      setCountdown(0);
      setShowGo(false);
      return;
    }
    const useWhistleGo = new Set<TwoPlayerGameId>([
      'brick_pong_2p',
      'bumper_flip_2p',
      'canyon_jump_2p',
      'pop_range_2p',
      'flip_dash_2p',
      'chip_goal_2p',
      'soccer_1v1_2p',
      'gladiator_sumo_2p',
      'ice_hockey_2p',
      'racket_clash_2p',
      'tug_war_2p',
      'tug_of_war_classic_2p',
      'sumo_ring_classic_2p',
      'air_hockey_classic',
      'ping_pong_2p',
      'penalty_kicks_2p',
    ]).has(gameId);
    setCountdown(3);
    setShowGo(false);
    audio.unlock();
    audio.playCountdownTick(3);
    let goTimeout: number | null = null;
    const id = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          if (useWhistleGo) audio.playWhistle();
          else audio.playCountdownGo();
          setShowGo(true);
          goTimeout = window.setTimeout(() => setShowGo(false), 460);
          return 0;
        }
        const next = prev - 1;
        audio.playCountdownTick(next === 2 ? 2 : 1);
        return next;
      });
    }, 500);
    return () => {
      window.clearInterval(id);
      if (goTimeout !== null) window.clearTimeout(goTimeout);
    };
  }, [roundKey, gameId, game.isTurnBased, isMulti, isNativeMulti, multiState?.phase, audio]);

  // Block keyboard inputs during countdown so no player can trigger early moves
  useEffect(() => {
    if (countdown <= 0) return;
    const blockKeys = (e: KeyboardEvent) => {
      if (e.code === 'Escape') return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    window.addEventListener('keydown', blockKeys, true);
    window.addEventListener('keyup', blockKeys, true);
    return () => {
      window.removeEventListener('keydown', blockKeys, true);
      window.removeEventListener('keyup', blockKeys, true);
    };
  }, [countdown]);

  const handleScoreChange = useCallback(
    (p1: number, p2: number, statusHint?: string) => {
      setScores((prev) => {
        if ((p1 > prev.p1 || p2 > prev.p2) && !game.isTurnBased) {
          audio.playScorePop(Math.max(p1, p2) - 1);
          pulseShake();
        }
        return {
          p1,
          p2,
          hint: statusHint ?? prev.hint,
        };
      });
    },
    [audio, game.isTurnBased, pulseShake],
  );

  const handleMultiScoreChange = useCallback((nextScores: number[], statusHint?: string) => {
    setMultiScores(nextScores);
    if (statusHint) {
      setScores((prev) => ({ ...prev, hint: statusHint }));
    }
  }, []);

  const handleMultiGameOver = useCallback(
    (
      placements: { playerIndex: number; placement: 1 | 2 | 3 | 4; score: number }[],
      reason: string,
    ) => {
      setNativeMultiResult({ placements, reason, isTeam: false });
    },
    [],
  );

  const handleGameOver = useCallback(
    (winner: 1 | 2 | 'draw', reason: string, p1Score: number, p2Score: number) => {
      if (isNativeMulti) {
        if (playerCount === 4) {
          const blueWon = winner === 1;
          const tie = winner === 'draw';
          const placements = [0, 1, 2, 3].map((pIdx) => {
            const isBlue = pIdx === 0 || pIdx === 2;
            const won = tie || (isBlue ? blueWon : !blueWon);
            return {
              playerIndex: pIdx,
              placement: (won ? 1 : 3) as 1 | 2 | 3 | 4,
              score: isBlue ? p1Score : p2Score,
            };
          });
          setNativeMultiResult({ placements, reason, isTeam: true });
        } else {
          // 3P 2v1 balanced (P1+P3 vs solo P2)
          const duoWon = winner === 1;
          const tie = winner === 'draw';
          const placements = [0, 2, 1].map((pIdx) => {
            const isDuo = pIdx === 0 || pIdx === 2;
            const won = tie || (isDuo ? duoWon : !duoWon);
            return {
              playerIndex: pIdx,
              placement: (won ? 1 : 2) as 1 | 2 | 3 | 4,
              score: isDuo ? p1Score : p2Score,
            };
          });
          setNativeMultiResult({ placements, reason, isTeam: true });
        }
        return;
      }

      if (isMulti) {
        setMultiState((prev) => {
          if (!prev) return prev;
          if (prev.format === 'teams_2v2') {
            const blueW = winner === 1 ? 1 : winner === 'draw' ? 0.5 : 0;
            const redW = winner === 2 ? 1 : winner === 'draw' ? 0.5 : 0;
            return {
              ...prev,
              wins: [blueW, redW, blueW, redW],
              diff: [p1Score - p2Score, p2Score - p1Score, p1Score - p2Score, p2Score - p1Score],
              phase: 'done',
              lastWinnerLabel: reason,
            };
          }
          return advanceMultiDuelState(prev, winner, p1Score, p2Score);
        });
        return;
      }
      audio.playImpactCrunch(true);
      audio.playVictory();
      pulseShake();
      if (!cupProgress && onMatchWinner) {
        onMatchWinner(winner);
      }
      if (winCurtainTimerRef.current !== null) {
        window.clearTimeout(winCurtainTimerRef.current);
      }
      setWinCurtain(true);
      setMatchResult({ winner, reason, p1Score, p2Score });
      winCurtainTimerRef.current = window.setTimeout(() => {
        setWinCurtain(false);
        winCurtainTimerRef.current = null;
      }, 850);
    },
    [audio, isMulti, isNativeMulti, playerCount, cupProgress, onMatchWinner, pulseShake],
  );

  const handleRestart = () => {
    audio.playUiClick();
    if (winCurtainTimerRef.current !== null) {
      window.clearTimeout(winCurtainTimerRef.current);
      winCurtainTimerRef.current = null;
    }
    setWinCurtain(false);
    setMatchResult(null);
    setNativeMultiResult(null);
    setMultiScores([0, 0, 0, 0]);
    setScores({ p1: 0, p2: 0, hint: game.winTarget });
    if (isMulti && !isNativeMulti && (playerCount === 3 || playerCount === 4)) {
      setMultiState((prev) =>
        createInitialMultiDuelState(playerCount, prev?.format ?? (playerCount === 4 ? 'teams_2v2' : 'bracket')),
      );
    }
    setRoundKey((k) => k + 1);
  };

  const handleNextRandom = () => {
    audio.playUiClick();
    const others = TWO_PLAYER_GAMES.filter((g) => g.id !== game.id);
    const pick = others[Math.floor(Math.random() * others.length)];
    onSelectAnotherGame(pick.id);
  };

  const activeSlot = multiState ? multiState.matches[multiState.matchIndex] : null;
  const bottomBadge = isNativeMulti
    ? { label: isTeamActive || (playerCount === 3 && isTeamOnlyNative) ? 'P1+P3' : 'P1', hex: '#29B6F6' }
    : isMulti && multiState
      ? multiState.format === 'teams_2v2'
        ? { label: 'P1+P3', hex: '#29B6F6' }
        : {
            label: getPlayerColor(activeSlot?.bottomIdx ?? 0).label,
            hex: getPlayerColor(activeSlot?.bottomIdx ?? 0).hex,
          }
      : { label: 'P1', hex: '#29B6F6' };

  const topBadge = isNativeMulti
    ? { label: isTeamActive ? 'P2+P4' : 'P2', hex: '#FF3B30' }
    : isMulti && multiState
      ? multiState.format === 'teams_2v2'
        ? { label: 'P2+P4', hex: '#FF3B30' }
        : {
            label: getPlayerColor(activeSlot?.topIdx ?? 1).label,
            hex: getPlayerColor(activeSlot?.topIdx ?? 1).hex,
          }
      : { label: opponentMode === 'vs_cpu' ? 'CPU' : 'P2', hex: '#FF3B30' };

  const renderGame = () => {
    const props = {
      mode: opponentMode,
      difficulty,
      playerCount,
      teamMode: isTeamActive,
      flipTopPlayer: flipTop,
      paused: countdown > 0,
      audio,
      roundKey,
      onScoreChange: handleScoreChange,
      onGameOver: handleGameOver,
      onMultiScoreChange: handleMultiScoreChange,
      onMultiGameOver: handleMultiGameOver,
    };

    switch (game.id) {
      case 'bumper_flip_2p':
        return <BumperFlipGame {...props} />;
      case 'turbo_eight_2p':
        return <TurboEightGame {...props} />;
      case 'wind_bow_2p':
        return <WindBowGame {...props} />;
      case 'canyon_jump_2p':
        return <CanyonJumpGame {...props} />;
      case 'pop_range_2p':
        return <PopRangeGame {...props} />;
      case 'flip_dash_2p':
        return <FlipDashGame {...props} />;
      case 'chip_goal_2p':
        return <ChipGoalGame {...props} />;
      case 'brick_pong_2p':
        return <BrickPongGame {...props} />;
      case 'bullseye_301_2p':
        return <BullseyeGame {...props} />;
      case 'basketball_2p':
        return <Basketball2P {...props} />;
      case 'poke_stack_2p':
        return <PokeStack2D {...props} />;
      case 'soccer_1v1_2p':
        return <Soccer1v1Duel {...props} />;
      case 'gladiator_sumo_2p':
        return <GladiatorSumoDuel {...props} />;
      case 'tank_clash_2p':
        return <TankClashDuel {...props} />;
      case 'temple_gem_2p':
        return <TempleGemDuel {...props} />;
      case 'ice_hockey_2p':
        return <IceHockeyDuel {...props} />;
      case 'lava_duel_2p':
        return <LavaDuel2P {...props} />;
      case 'racket_clash_2p':
        return <RacketClashDuel {...props} />;
      case 'archery_duel_2p':
        return <ArcheryDuel2P {...props} />;
      case 'tug_war_2p':
        return <TugWarDuel2P {...props} />;
      case 'reflex_slap_2p':
        return <ReflexSlapDuel2P {...props} />;
      case 'air_hockey_classic':
        return <AirHockey2P {...props} />;
      case 'block_blast_2p':
        return <BlockBlast2D {...props} />;
      case 'bowling_2p':
        return <Bowling2P {...props} />;
      case 'chess_2p':
        return <Chess2P {...props} />;
      case 'connect_four_2p':
        return <ConnectFour2P {...props} />;
      case 'fruit_slice_2p':
        return <FruitSlice2D {...props} />;
      case 'dino_sprint_2p':
        return <DinoSprint2D {...props} />;
      case 'block_drop_2p':
        return <BlockDrop2D {...props} />;
      case 'flappy_race_2p':
        return <FlappyRace2D {...props} />;
      case 'darts_classic_2p':
        return <Darts2P {...props} />;
      case 'finger_joust_2p':
        return <FingerJoust2P {...props} />;
      case 'guess_flag_2p':
        return <GuessTheFlag2P {...props} />;
      case 'guess_song_2p':
        return <GuessTheSong2P {...props} />;
      case 'hero_stack_2p':
        return <HeroStack2D {...props} />;
      case 'knife_hit_2p':
        return <KnifeHit2P {...props} />;
      case 'mini_golf_2p':
        return <MiniGolf2P {...props} />;
      case 'penalty_kicks_2p':
        return <PenaltyKicks2P {...props} />;
      case 'ping_pong_2p':
        return <PingPong2P {...props} />;
      case 'pool_duel_2p':
        return <PoolDuel2P {...props} />;
      case 'real_fake_flag_2p':
        return <RealOrFakeFlag2P {...props} />;
      case 'slap_hands_2p':
        return <SlapHands2P {...props} />;
      case 'snakes_duel_2p':
        return <SnakesDuel2P {...props} />;
      case 'spinner_war_2p':
        return <SpinnerWar2P {...props} />;
      case 'sumo_ring_classic_2p':
        return <SumoRing2P {...props} />;
      case 'sword_duel_2p':
        return <SwordDuel2P {...props} />;
      case 'tank_duel_classic_2p':
        return <TankDuel2P {...props} />;
      case 'tic_tac_toe_2p':
        return <TicTacToe2P {...props} />;
      case 'tug_of_war_classic_2p':
        return <TugOfWar2P {...props} />;
      case 'checkers_2p':
        return <Checkers2P {...props} />;
      case 'reversi_2p':
        return <Reversi2P {...props} />;
      case 'memory_match_2p':
        return <MemoryMatch2P {...props} />;
      case 'battleship_2p':
        return <Battleship2P {...props} />;
    }
  };

  return (
    <div className="fixed inset-0 flex flex-col bg-[#EAF2FA] text-[#232A32] overflow-hidden pt-safe pb-safe">
      {/* Crisp Bold-Ink Flat Vector Header */}
      <header className="shrink-0 bg-[#EAF2FA] border-b-[3.5px] border-[#232A32] px-2 sm:px-4 py-1.5 sm:py-2 flex items-center justify-between gap-1.5 sm:gap-2 z-20">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <button
            onClick={() => {
              audio.playUiClick();
              onExit();
            }}
            className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full bg-white hover:bg-slate-50 text-[#232A32] border-[3px] border-[#232A32] text-xs font-display font-bold flex items-center gap-1 shadow-[0_3px_0_#232A32] active:translate-y-0.5 cursor-pointer shrink-0 uppercase tracking-wide"
            aria-label="Exit to Hub"
          >
            <ChevronLeft className="w-4 h-4 stroke-[3]" />
            <span>EXIT</span>
          </button>

          <div className="hidden md:flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg border-[2.5px] border-[#232A32] overflow-hidden shrink-0 bg-white">
              <TwoPlayerCoverArt game={game} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                {cupProgress && (
                  <span className="px-1.5 py-0.5 rounded-md bg-[#F5B422] text-[#232A32] font-mono text-[10px] font-bold border-2 border-[#232A32] shrink-0">
                    {cupProgress.current}/{cupProgress.total}
                  </span>
                )}
                <h1 className="font-display text-base font-bold leading-none truncate text-[#232A32]">
                  {game.title}
                </h1>
              </div>
              <div className="text-[10px] font-bold text-slate-600 truncate">
                {scores.hint}
              </div>
            </div>
          </div>
        </div>

        {/* Centered White Bold-Ink Scoreboard Pill: BlueDot Score • Score RedDot */}
        {isNativeMulti && !isTeamActive && !isTeamOnlyNative ? (
          <div className="flex items-center gap-1 shrink-0">
            {Array.from({ length: playerCount }, (_, idx) => {
              const c = getPlayerColor(idx);
              return (
                <div
                  key={idx}
                  className="px-2 py-0.5 rounded-full text-[#232A32] font-display font-bold text-xs tabular-nums border-[2.5px] border-[#232A32] shadow-[0_2px_0_#232A32]"
                  style={{ backgroundColor: c.hex }}
                >
                  <span className="hidden sm:inline mr-1">{c.label}</span>
                  <span>{multiScores[idx] ?? 0}</span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex items-center gap-2 sm:gap-3 px-3 sm:px-4 py-1 rounded-full bg-white border-[3px] border-[#232A32] shadow-[0_3px_0_#232A32] shrink-0">
            <div className="flex items-center gap-1.5 font-display font-bold text-sm sm:text-base tabular-nums text-[#232A32]">
              <span
                className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full border-[2.5px] border-[#232A32] shrink-0"
                style={{ backgroundColor: bottomBadge.hex === '#29B6F6' ? '#1DA1E8' : bottomBadge.hex }}
              />
              <span>{scores.p1}</span>
            </div>
            <span className="text-slate-400 font-display font-bold text-xs">•</span>
            <div className="flex items-center gap-1.5 font-display font-bold text-sm sm:text-base tabular-nums text-[#232A32]">
              <span>{scores.p2}</span>
              <span
                className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full border-[2.5px] border-[#232A32] shrink-0"
                style={{ backgroundColor: topBadge.hex === '#FF3B30' ? '#F25041' : topBadge.hex }}
              />
            </div>
          </div>
        )}

        {/* Mode, Flip & Utility Actions */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {!isMulti ? (
            <button
              onClick={() => {
                audio.playUiClick();
                setOpponentMode((m) => (m === 'local_2p' ? 'vs_cpu' : 'local_2p'));
                setRoundKey((k) => k + 1);
                setMatchResult(null);
              }}
              title={opponentMode === 'local_2p' ? 'Switch to vs BOT' : 'Switch to 2P Friend'}
              className="px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-full bg-white hover:bg-amber-50 text-[#232A32] border-[2.5px] border-[#232A32] text-xs font-display font-bold flex items-center gap-1 shadow-[0_2px_0_#232A32] active:translate-y-0.5 cursor-pointer"
            >
              {opponentMode === 'local_2p' ? (
                <>
                  <Users className="w-3.5 h-3.5 text-[#1DA1E8]" />
                  <span className="hidden sm:inline">2P</span>
                </>
              ) : (
                <>
                  <Bot className="w-3.5 h-3.5 text-[#F25041]" />
                  <span className="hidden sm:inline">BOT</span>
                </>
              )}
            </button>
          ) : isNativeMulti && playerCount === 4 && !isTeamOnlyNative ? (
            <button
              type="button"
              onClick={() => {
                audio.playUiClick();
                setNativeTeamMode((v) => !v);
                setNativeMultiResult(null);
                setMultiScores([0, 0, 0, 0]);
                setScores({ p1: 0, p2: 0, hint: game.winTarget });
                setRoundKey((k) => k + 1);
              }}
              title="Toggle 2v2 Teams vs 4P Free-For-All"
              className={`px-2.5 py-1 rounded-full border-[2.5px] border-[#232A32] font-display font-bold text-[11px] shadow-[0_2px_0_#232A32] cursor-pointer shrink-0 ${
                nativeTeamMode ? 'bg-[#1DA1E8] text-white' : 'bg-[#F5B422] text-[#232A32]'
              }`}
            >
              {nativeTeamMode ? '2v2' : '4P'}
            </button>
          ) : (
            <span className="px-2 py-1 rounded-full bg-[#F5B422] text-[#232A32] border-[2.5px] border-[#232A32] font-display font-bold text-[10px] sm:text-xs shadow-[0_2px_0_#232A32] shrink-0">
              {isTeamActive || multiState?.format === 'teams_2v2'
                ? '2v2'
                : isNativeMulti && isTeamOnlyNative
                  ? '2v1'
                  : `${playerCount}P`}
            </span>
          )}

          {opponentMode === 'local_2p' && (
            <button
              onClick={() => {
                audio.playUiClick();
                setFlipTop((v) => !v);
              }}
              title="Flip Top Player Controls 180°"
              className={`p-1.5 rounded-full border-[2.5px] border-[#232A32] shadow-[0_2px_0_#232A32] cursor-pointer ${
                flipTop ? 'bg-[#F5B422] text-[#232A32]' : 'bg-white text-[#232A32]'
              }`}
              aria-label="Flip Top Player Controls"
            >
              <FlipVertical2 className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            onClick={onToggleMute}
            className="p-1.5 rounded-full bg-white hover:bg-slate-50 text-[#232A32] border-[2.5px] border-[#232A32] shadow-[0_2px_0_#232A32] cursor-pointer"
            aria-label="Toggle Mute"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5 text-[#F25041]" /> : <Volume2 className="w-3.5 h-3.5 text-[#232A32]" />}
          </button>

          <FullscreenButton compact />

          <button
            onClick={() => setShowRules(true)}
            className="p-1.5 rounded-full bg-white hover:bg-slate-50 text-[#232A32] border-[2.5px] border-[#232A32] shadow-[0_2px_0_#232A32] cursor-pointer"
            aria-label="Game Rules"
          >
            <HelpCircle className="w-3.5 h-3.5 text-[#232A32]" />
          </button>

          <button
            onClick={handleRestart}
            className="p-1.5 rounded-full bg-[#F5B422] hover:bg-amber-300 text-[#232A32] border-[2.5px] border-[#232A32] shadow-[0_2px_0_#232A32] cursor-pointer"
            aria-label="Restart Match"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#232A32]" />
          </button>
        </div>
      </header>

      {/* Main Tabletop Game Surface */}
      <main className="flex-1 min-h-0 relative overflow-hidden flex items-center justify-center bg-[#DCE8F3] tabletop-dots">
        <div
          ref={shakeWrapRef}
          className={`w-full h-full flex items-center justify-center ${
            countdown > 0 ? 'pointer-events-none' : ''
          }`}
        >
          {/* Mount live arena immediately behind dimmed countdown curtain (frozen via paused prop) */}
          {!isMulti || isNativeMulti || multiState?.phase === 'playing' ? renderGame() : null}
        </div>

        {/* Input-Locked Video-Matched Slate Countdown Curtain (3 → 2 → 1) */}
        {countdown > 0 && !matchResult && (
          <div
            className="pointer-events-auto touch-none absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#233747]/72 backdrop-blur-[1.5px] select-none"
            onPointerDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
          >
            <div className="mb-2 font-display font-bold text-white/75 text-xs sm:text-sm uppercase tracking-[0.2em]">
              {game.title}
            </div>
            <div
              key={countdown}
              className="font-display font-bold text-white text-[138px] sm:text-[172px] leading-none animate-countdown-pop drop-shadow-[0_8px_0_#232A32]"
              style={{ WebkitTextStroke: '7px #232A32', paintOrder: 'stroke fill' }}
            >
              {countdown}
            </div>
          </div>
        )}

        {/* Brief GO! burst once input unlocks */}
        {showGo && countdown === 0 && !matchResult && (
          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center select-none">
            <div
              className="font-display font-bold text-[#FFE135] text-[96px] sm:text-[128px] leading-none animate-go-burst drop-shadow-[0_8px_0_#232A32]"
              style={{ WebkitTextStroke: '7px #232A32', paintOrder: 'stroke fill' }}
            >
              GO!
            </div>
          </div>
        )}
      </main>

      {/* Rules Modal */}
      {showRules && (
        <div className="fixed inset-0 z-50 bg-[#232A32]/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white text-[#232A32] border-[4px] border-[#232A32] rounded-[28px] shadow-[0_8px_0_#232A32] overflow-hidden">
            <div className="px-5 py-4 bg-[#EAF2FA] border-b-[3.5px] border-[#232A32] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl border-[3px] border-[#232A32] overflow-hidden shrink-0 bg-white">
                  <TwoPlayerCoverArt game={game} />
                </div>
                <div>
                  <h2 className="font-display text-2xl font-bold leading-none text-[#232A32]">{game.title}</h2>
                  <p className="text-xs font-display font-bold text-slate-600 mt-1">
                    {game.controlStyle} · {game.winTarget}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowRules(false)}
                className="p-2 rounded-full bg-white border-[2.5px] border-[#232A32] shadow-[0_2px_0_#232A32] cursor-pointer"
                aria-label="Close Rules"
              >
                <X className="w-4 h-4 stroke-[3]" />
              </button>
            </div>
            <div className="p-5 space-y-2.5 text-sm text-slate-700 leading-relaxed bg-[#F7FAFD]">
              {game.howToPlay.map((step, i) => (
                <p key={i}>
                  <strong className="text-[#232A32]">{i + 1}.</strong> {step}
                </p>
              ))}
            </div>
            <div className="px-5 py-3.5 bg-[#EAF2FA] border-t-[3.5px] border-[#232A32] flex justify-end">
              <button
                onClick={() => setShowRules(false)}
                className="px-6 py-2 rounded-full bg-[#58B847] hover:brightness-105 text-white font-display font-bold border-[3px] border-[#232A32] shadow-[0_3px_0_#232A32] cursor-pointer"
              >
                Got It
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3P / 4P Bracket & 2v2 Matchup Overlay (only for non-native multi duels) */}
      {isMulti && !isNativeMulti && multiState && (multiState.phase === 'intro' || multiState.phase === 'between') && (
        <MultiDuelOverlay
          gameTitle={game.title}
          state={multiState}
          onSelectFormat={(fmt: MultiDuelFormat) => {
            audio.playUiClick();
            if (playerCount === 4) {
              setMultiState({
                ...createInitialMultiDuelState(4, fmt),
                phase: 'intro',
              });
            }
          }}
          onStartMatch={() => {
            audio.playPowerup();
            setScores({ p1: 0, p2: 0, hint: game.winTarget });
            setMultiState((prev) => (prev ? { ...prev, phase: 'playing' } : prev));
            setRoundKey((k) => k + 1);
          }}
          onRestartTournament={handleRestart}
          onExit={onExit}
        />
      )}

      {/* Native Simultaneous 3P / 4P / 2v2 Podium Overlay */}
      {isNativeMulti && nativeMultiResult && (
        <CelebrationPodium
          badgeText={
            cupProgress
              ? `Cup Game ${cupProgress.current} of ${cupProgress.total} Complete`
              : `${playerCount}P ${nativeMultiResult.isTeam ? (playerCount === 4 ? '2v2 Teams' : '2v1 Match') : 'Live FFA'} Complete`
          }
          title={nativeMultiResult.reason}
          subtitle={
            nativeMultiResult.isTeam
              ? 'Winning teammates share the victory!'
              : `Simultaneous ${playerCount}-player match results`
          }
          standings={nativeMultiResult.placements.map((p) => ({
            playerIndex: p.playerIndex,
            label: nativeMultiResult.isTeam && playerCount === 4
              ? `${getPlayerColor(p.playerIndex).label} ${p.playerIndex === 0 || p.playerIndex === 2 ? '🔵' : '🔴'}`
              : getPlayerColor(p.playerIndex).label,
            hex: getPlayerColor(p.playerIndex).hex,
            score: p.score,
            isWinner: p.placement === 1,
          }))}
          actions={
            cupProgress && onMultiTournamentComplete ? (
              <button
                onClick={() => {
                  audio.playPowerup();
                  const r = nativeMultiResult;
                  setNativeMultiResult(null);
                  onMultiTournamentComplete(r.placements, r.reason);
                }}
                className="w-full py-3.5 rounded-2xl bg-[#FFC107] hover:bg-amber-300 text-zinc-950 font-display font-bold text-lg border-[3px] border-zinc-950 shadow-[0_5px_0_#111111] active:translate-y-0.5 cursor-pointer flex items-center justify-center gap-2"
              >
                <Trophy className="w-5 h-5" />
                <span>
                  {cupProgress.current >= cupProgress.total
                    ? 'Reveal Cup Champion!'
                    : 'Next: Cup Standings'}
                </span>
              </button>
            ) : (
              <MultiDuelPodiumActions
                onRestart={handleRestart}
                onNextGame={handleNextRandom}
                onExit={onExit}
                menuLabel={`${playerCount}P Menu`}
              />
            )
          }
        />
      )}

      {/* 3P / 4P Tournament Podium Overlay */}
      {isMulti && !isNativeMulti && multiState && multiState.phase === 'done' && (() => {
        const placements = computeMultiPlacements(multiState);
        const winners = placements.filter((p) => p.isWinner);
        const title =
          multiState.format === 'teams_2v2'
            ? multiState.wins[0] === multiState.wins[1]
              ? '2v2 Teams Tied!'
              : multiState.wins[0] > multiState.wins[1]
                ? 'Team Blue (P1+P3) Wins!'
                : 'Team Red (P2+P4) Wins!'
            : winners.length > 1
              ? `Tie: ${winners.map((w) => getPlayerColor(w.playerIndex).label).join(' & ')}`
              : `${getPlayerColor(winners[0].playerIndex).label} Wins ${game.title}!`;
        return (
          <CelebrationPodium
            badgeText={
              cupProgress
                ? `Cup Game ${cupProgress.current} of ${cupProgress.total} Complete`
                : `${playerCount}P ${multiState.format === 'teams_2v2' ? '2v2 Teams' : 'Bracket'} Complete`
            }
            title={title}
            subtitle={
              multiState.format === 'teams_2v2'
                ? 'Both winning teammates share the crown!'
                : playerCount === 3
                  ? '3-player round-robin standings'
                  : '4-player knockout bracket results'
            }
            standings={placements.map((p) => ({
              playerIndex: p.playerIndex,
              label: getPlayerColor(p.playerIndex).label,
              hex: getPlayerColor(p.playerIndex).hex,
              score: p.score,
              scoreUnit: multiState.format === 'teams_2v2' ? 'pt' : 'W',
              isWinner: p.isWinner,
            }))}
            actions={
              cupProgress && onMultiTournamentComplete ? (
                <button
                  onClick={() => {
                    audio.playPowerup();
                    onMultiTournamentComplete(
                      placements.map((p) => ({
                        playerIndex: p.playerIndex,
                        placement: p.placement,
                        score: p.score,
                      })),
                      title,
                    );
                  }}
                  className="w-full py-3.5 rounded-2xl bg-[#FFC107] hover:bg-amber-300 text-zinc-950 font-display font-bold text-lg border-[3px] border-zinc-950 shadow-[0_5px_0_#111111] active:translate-y-0.5 cursor-pointer flex items-center justify-center gap-2"
                >
                  <Trophy className="w-5 h-5" />
                  <span>
                    {cupProgress.current >= cupProgress.total
                      ? 'Reveal Cup Champion!'
                      : 'Next: Cup Standings'}
                  </span>
                </button>
              ) : (
                <MultiDuelPodiumActions
                  onRestart={handleRestart}
                  onNextGame={handleNextRandom}
                  onExit={onExit}
                  menuLabel={`${playerCount}P Menu`}
                />
              )
            }
          />
        );
      })()}

      {/* Video-Matched Full-Color Gradient Win Wipe before Podium */}
      {!isMulti && matchResult && winCurtain && (
        <div
          onClick={() => {
            if (winCurtainTimerRef.current !== null) {
              window.clearTimeout(winCurtainTimerRef.current);
              winCurtainTimerRef.current = null;
            }
            setWinCurtain(false);
          }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center text-center px-6 cursor-pointer select-none animate-win-curtain"
          style={{
            background:
              matchResult.winner === 1
                ? 'linear-gradient(180deg, #27B6FF 0%, #1580C9 52%, #0B4B7D 100%)'
                : matchResult.winner === 2
                  ? 'linear-gradient(180deg, #FF6D5E 0%, #E03F31 52%, #8C1B12 100%)'
                  : 'linear-gradient(180deg, #FFD34D 0%, #E59B14 52%, #9A6004 100%)',
          }}
        >
          <div className="animate-win-title flex flex-col items-center gap-2">
            <div className="font-display font-bold text-white text-5xl sm:text-7xl leading-none tracking-wider uppercase drop-shadow-[0_6px_0_rgba(21,26,32,0.45)]">
              {matchResult.winner === 1
                ? 'BLUE'
                : matchResult.winner === 2
                  ? opponentMode === 'vs_cpu'
                    ? 'BOT'
                    : 'RED'
                  : 'DRAW'}
            </div>
            <div className="font-display font-bold text-white text-5xl sm:text-7xl leading-none tracking-wider uppercase drop-shadow-[0_6px_0_rgba(21,26,32,0.45)]">
              {matchResult.winner === 'draw' ? 'MATCH' : 'WINS'}
            </div>
          </div>
        </div>
      )}

      {/* 2P Match Winner Animated Podium Overlay */}
      {!isMulti && matchResult && !winCurtain && (
        <CelebrationPodium
          badgeText={
            cupProgress
              ? `Cup Game ${cupProgress.current} of ${cupProgress.total} Complete`
              : `${game.title} Complete`
          }
          title={matchResult.reason}
          subtitle={
            matchResult.winner === 'draw'
              ? 'Dead even match — both players earn the point!'
              : `${matchResult.winner === 1 ? 'Blue (P1)' : opponentMode === 'vs_cpu' ? 'CPU' : 'Red (P2)'} claims victory!`
          }
          standings={[
            {
              playerIndex: 0,
              label: 'P1',
              hex: '#29B6F6',
              score: matchResult.p1Score,
              isWinner: matchResult.winner === 1 || matchResult.winner === 'draw',
            },
            {
              playerIndex: 1,
              label: opponentMode === 'vs_cpu' ? 'CPU' : 'P2',
              hex: '#FF3B30',
              score: matchResult.p2Score,
              isWinner: matchResult.winner === 2 || matchResult.winner === 'draw',
            },
          ]}
          actions={
            cupProgress && onTournamentGameComplete ? (
              <button
                onClick={() => {
                  audio.playPowerup();
                  const r = matchResult;
                  setMatchResult(null);
                  onTournamentGameComplete(r.winner, r.reason, r.p1Score, r.p2Score);
                }}
                className="w-full py-3.5 rounded-2xl bg-[#FFC107] hover:bg-amber-300 text-zinc-950 font-display font-bold text-lg border-[3px] border-zinc-950 shadow-[0_5px_0_#111111] active:translate-y-0.5 cursor-pointer flex items-center justify-center gap-2"
              >
                <Trophy className="w-5 h-5" />
                <span>
                  {cupProgress.current >= cupProgress.total
                    ? 'Reveal Cup Champion!'
                    : 'Next: Cup Standings'}
                </span>
              </button>
            ) : (
              <div className="space-y-2">
                <button
                  onClick={handleRestart}
                  className="w-full py-3 rounded-2xl bg-[#FFC107] hover:bg-amber-300 text-zinc-950 font-display font-bold text-lg border-[3px] border-zinc-950 shadow-[0_4px_0_#111111] active:translate-y-0.5 cursor-pointer flex items-center justify-center gap-2"
                >
                  <RotateCcw className="w-5 h-5" />
                  <span>Play Again</span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={handleNextRandom}
                    className="py-2.5 rounded-2xl bg-[#29B6F6] hover:bg-sky-300 text-zinc-950 font-bold text-xs border-[2.5px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Shuffle className="w-4 h-4" />
                    <span>Next Game</span>
                  </button>
                  <button
                    onClick={onExit}
                    className="py-2.5 rounded-2xl bg-white hover:bg-zinc-100 text-zinc-900 font-bold text-xs border-[2.5px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer"
                  >
                    2P Menu
                  </button>
                </div>
              </div>
            )
          }
        />
      )}
    </div>
  );
};
