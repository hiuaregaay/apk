import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Coins, Crown, Pause, Play, RotateCcw, Trophy, Volume2, VolumeX } from 'lucide-react';
import { ArcadeAudio } from '../audio/ArcadeAudio';
import { GAMES_CATALOG } from '../data/gamesCatalog';
import { SharedCamera } from '../engine/camera';
import { Particle25DSystem } from '../engine/canvas25d';
import { ArcadeGameInstance, GameContext } from '../engine/gameInterface';
import { InputManager } from '../engine/inputManager';
import { BombPanicGame } from '../games/BombPanicGame';
import { BugBashGame } from '../games/BugBashGame';
import { ChaosArenaGame } from '../games/ChaosArenaGame';
import { CoinRushGame } from '../games/CoinRushGame';
import { ColorRushGame } from '../games/ColorRushGame';
import { CrownCaptureGame } from '../games/CrownCaptureGame';
import { CrystalHeistGame } from '../games/CrystalHeistGame';
import { GhostGrabGame } from '../games/GhostGrabGame';
import { GravityChaosGame } from '../games/GravityChaosGame';
import { HotPotatoGame } from '../games/HotPotatoGame';
import { LaserTagGame } from '../games/LaserTagGame';
import { LavaLapsGame } from '../games/LavaLapsGame';
import { MagnetMayhemGame } from '../games/MagnetMayhemGame';
import { MeteorDodgeGame } from '../games/MeteorDodgeGame';
import { PizzaPanicGame } from '../games/PizzaPanicGame';
import { SlimeballScrambleGame } from '../games/SlimeballScrambleGame';
import { TinyTankTacticsGame } from '../games/TinyTankTacticsGame';
import { TreasureTroubleGame } from '../games/TreasureTroubleGame';
import { WackyWorkshopGame } from '../games/WackyWorkshopGame';
import { HexDropGame } from '../games/HexDropGame';
import {
  BouncyCastleGame,
  BumperCarsGame,
  CannonRoyaleGame,
  IceSlideGame,
  SumoSplashGame,
} from '../games/bonus/BonusPartyArenaPack';
import {
  AsteroidFieldGame,
  GoldTrainGame,
  LaserFloorGame,
  SnowballFightGame,
  TornadoEscapeGame,
} from '../games/bonus/BonusPartyDodgePack';
import {
  BubblePopPartyGame,
  DonutDashGame,
  FlagFrenzyGame,
  StarChaserGame,
  SushiCatchGame,
} from '../games/bonus/BonusPartyCollectPack';
import {
  CarpetRaceGame,
  PaintBombGame,
  PinballBrawlGame,
  RhythmFloorGame,
  SheepHerdGame,
} from '../games/bonus/BonusPartyChaosPack';
import { isPartyGame3D } from '../games/three3d/Party3DBase';
import { createParty3DGame } from '../games/three3d/Party3DGamesB';
import {
  ArcadeHudSnapshot,
  ArcadeSettings,
  GameCatalogEntry,
  GameId,
  MatchSettings,
  PlayerProfile,
  RoundResult,
} from '../types';
import { PlayerControlPod } from './ArcadeTouchPads';
import { CelebrationPodium } from './CelebrationPodium';
import { FullscreenButton } from './FullscreenInstallControls';
import { GameCoverArt } from './GameCoverArt';

interface GameStageProps {
  match: MatchSettings;
  profiles: PlayerProfile[];
  arcadeSettings: ArcadeSettings;
  audio: ArcadeAudio;
  cupProgress?: { current: number; total: number };
  onTournamentGameComplete?: (result: RoundResult) => void;
  adventureProgress?: { round: number; mapName: string; botIndices: number[] };
  onAdventureGameComplete?: (result: RoundResult) => void;
  onToggleMute: () => void;
  onOpenSettings: () => void;
  onExitToLauncher: () => void;
}

const NATIVE_TEAM_PARTY_GAMES = new Set<GameId>(['chaos_arena', 'slimeball_scramble']);

function withTeamHud(
  raw: ArcadeHudSnapshot,
  teamMode: boolean | undefined,
  playerCount: number,
): ArcadeHudSnapshot {
  if (!teamMode || playerCount !== 4 || raw.teamScores) return raw;
  const byIdx = new Map(raw.players.map((p) => [p.index, p.score]));
  const blue = (byIdx.get(0) ?? 0) + (byIdx.get(2) ?? 0);
  const red = (byIdx.get(1) ?? 0) + (byIdx.get(3) ?? 0);
  return { ...raw, teamScores: [blue, red] };
}

function withTeamRoundResult(
  raw: RoundResult,
  gameId: GameId,
  teamMode: boolean | undefined,
  playerCount: number,
): RoundResult {
  if (!teamMode || playerCount !== 4 || raw.isCoopWin || NATIVE_TEAM_PARTY_GAMES.has(gameId)) {
    return raw;
  }
  const byIdx = new Map(raw.entries.map((e) => [e.playerIndex, e.roundScore]));
  const blue = (byIdx.get(0) ?? 0) + (byIdx.get(2) ?? 0);
  const red = (byIdx.get(1) ?? 0) + (byIdx.get(3) ?? 0);
  const blueWon = blue > red;
  const redWon = red > blue;
  const winnerIndices = blueWon ? [0, 2] : redWon ? [1, 3] : [0, 1, 2, 3];
  const reason = blueWon
    ? `Team Blue (P1+P3) Wins! (${blue}–${red})`
    : redWon
      ? `Team Red (P2+P4) Wins! (${red}–${blue})`
      : `2v2 Teams Tied! (${blue}–${red})`;
  const entries = raw.entries.map((e) => {
    const isBlue = e.playerIndex === 0 || e.playerIndex === 2;
    const won = blueWon ? isBlue : redWon ? !isBlue : true;
    return {
      ...e,
      placement: (won ? 1 : 3) as 1 | 2 | 3 | 4,
      statText: `${isBlue ? 'Team Blue' : 'Team Red'} · ${e.statText}`,
    };
  });
  return { ...raw, winnerIndices, reason, entries };
}

function createGameInstance(gameId: GameId, ctx: GameContext): ArcadeGameInstance {
  switch (gameId) {
    case 'chaos_arena':
      return new ChaosArenaGame(ctx);
    case 'bomb_panic':
      return new BombPanicGame(ctx);
    case 'color_rush':
      return new ColorRushGame(ctx);
    case 'gravity_chaos':
      return new GravityChaosGame(ctx);
    case 'treasure_trouble':
      return new TreasureTroubleGame(ctx);
    case 'slimeball_scramble':
      return new SlimeballScrambleGame(ctx);
    case 'pizza_panic':
      return new PizzaPanicGame(ctx);
    case 'crystal_heist':
      return new CrystalHeistGame(ctx);
    case 'bug_bash':
      return new BugBashGame(ctx);
    case 'magnet_mayhem':
      return new MagnetMayhemGame(ctx);
    case 'lava_laps':
      return new LavaLapsGame(ctx);
    case 'ghost_grab':
      return new GhostGrabGame(ctx);
    case 'tiny_tank_tactics':
      return new TinyTankTacticsGame(ctx);
    case 'wacky_workshop':
      return new WackyWorkshopGame(ctx);
    case 'hot_potato':
      return new HotPotatoGame(ctx);
    case 'crown_capture':
      return new CrownCaptureGame(ctx);
    case 'meteor_dodge':
      return new MeteorDodgeGame(ctx);
    case 'coin_rush':
      return new CoinRushGame(ctx);
    case 'laser_tag':
      return new LaserTagGame(ctx);
    case 'hex_drop':
      return new HexDropGame(ctx);
    case 'bumper_cars':
      return new BumperCarsGame(ctx);
    case 'ice_slide':
      return new IceSlideGame(ctx);
    case 'sumo_splash':
      return new SumoSplashGame(ctx);
    case 'bouncy_castle':
      return new BouncyCastleGame(ctx);
    case 'cannon_royale':
      return new CannonRoyaleGame(ctx);
    case 'snowball_fight':
      return new SnowballFightGame(ctx);
    case 'laser_floor':
      return new LaserFloorGame(ctx);
    case 'tornado_escape':
      return new TornadoEscapeGame(ctx);
    case 'asteroid_field':
      return new AsteroidFieldGame(ctx);
    case 'gold_train':
      return new GoldTrainGame(ctx);
    case 'donut_dash':
      return new DonutDashGame(ctx);
    case 'sushi_catch':
      return new SushiCatchGame(ctx);
    case 'bubble_pop_party':
      return new BubblePopPartyGame(ctx);
    case 'flag_frenzy':
      return new FlagFrenzyGame(ctx);
    case 'star_chaser':
      return new StarChaserGame(ctx);
    case 'carpet_race':
      return new CarpetRaceGame(ctx);
    case 'pinball_brawl':
      return new PinballBrawlGame(ctx);
    case 'sheep_herd':
      return new SheepHerdGame(ctx);
    case 'paint_bomb':
      return new PaintBombGame(ctx);
    case 'rhythm_floor':
      return new RhythmFloorGame(ctx);
  }
}

interface BandCenterHudProps {
  gameMeta: GameCatalogEntry;
  hud: ArcadeHudSnapshot;
  profiles: PlayerProfile[];
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  rotated180?: boolean;
  orderClass?: string;
}

const BandCenterHud: React.FC<BandCenterHudProps> = React.memo(({
  gameMeta,
  hud,
  profiles,
  muted,
  onToggleMute,
  onPause,
  rotated180 = false,
  orderClass = '',
}) => (
  <div
    className={`flex flex-col items-center justify-center gap-1 min-w-0 px-1 ${orderClass} ${
      rotated180 ? 'rotate-180' : ''
    }`}
  >
    <div className="flex items-center justify-center gap-1.5 sm:gap-2 flex-nowrap px-2.5 py-1 short-landscape:px-2 short-landscape:py-0.5 rounded-2xl bg-[#FFFDF7] border-[3px] border-[#111111] shadow-[0_3px_0_#111111]">
      <span className="text-[11px] sm:text-xs short-landscape:text-[10.5px] font-display font-bold text-[#111111] whitespace-nowrap truncate max-w-[115px] sm:max-w-[190px] short-landscape:max-w-[140px]">
        {gameMeta.title} · R{hud.roundNumber}
      </span>

      {hud.gravityLabel && (
        <span className="text-[10px] font-mono font-bold text-[#111111] bg-sky-300 border-[1.5px] border-[#111111] px-1.5 py-0.5 rounded-lg whitespace-nowrap">
          {hud.gravityLabel}
        </span>
      )}

      {hud.waveLabel && (
        <span className="text-[10px] font-mono font-bold text-[#111111] bg-lime-300 border-[1.5px] border-[#111111] px-1.5 py-0.5 rounded-lg whitespace-nowrap">
          {hud.waveLabel}
        </span>
      )}

      {hud.teamScores && (
        <span className="text-[10px] font-mono font-bold text-white bg-[#1A2639] border-[1.5px] border-[#111111] px-2 py-0.5 rounded-lg whitespace-nowrap">
          <span className="text-sky-400">B {hud.teamScores[0]}</span>
          <span className="text-slate-400 mx-1">:</span>
          <span className="text-rose-400">{hud.teamScores[1]} R</span>
        </span>
      )}

      {hud.coopProgress && (
        <span className="text-[10px] font-mono font-bold text-[#111111] bg-[#FFCC00] border-[1.5px] border-[#111111] px-1.5 py-0.5 rounded-lg whitespace-nowrap">
          {hud.coopProgress.label} {hud.coopProgress.score}/{hud.coopProgress.target}
        </span>
      )}

      <span
        className={`font-mono font-black text-xs tabular-nums px-2 py-0.5 rounded-xl border-[2px] border-[#111111] shrink-0 shadow-[0_1.5px_0_#111111] ${
          hud.timeRemaining <= 10
            ? 'bg-[#FF3B30] text-white animate-pulse'
            : 'bg-[#FFCC00] text-[#111111]'
        }`}
      >
        {Math.ceil(hud.timeRemaining)}s
      </span>

      <div className="flex items-center gap-1 shrink-0">
        <button
          onClick={onToggleMute}
          className="p-1.5 bg-slate-100 hover:bg-amber-100 border-[2px] border-[#111111] rounded-xl text-[#111111] shadow-[0_2px_0_#111111] active:translate-y-0.5 cursor-pointer"
          aria-label="Toggle Mute"
        >
          {muted ? (
            <VolumeX className="w-3.5 h-3.5 text-[#FF3B30]" />
          ) : (
            <Volume2 className="w-3.5 h-3.5 text-[#111111]" />
          )}
        </button>
        {!rotated180 && <FullscreenButton compact />}
        <button
          onClick={onPause}
          className="p-1.5 bg-[#34C759] hover:bg-emerald-400 border-[2px] border-[#111111] rounded-xl text-[#111111] shadow-[0_2px_0_#111111] active:translate-y-0.5 cursor-pointer"
          aria-label="Pause Game"
        >
          <Pause className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>

    {hud.orders && hud.orders.length > 0 && (
      <div className="flex items-center justify-center gap-1 text-[10px] font-bold">
        {hud.orders.map((ord, idx) => (
          <span
            key={idx}
            className="px-2 py-0.5 rounded-lg bg-[#FFCC00] border-[2px] border-[#111111] text-[#111111] shadow-[0_2px_0_#111111] whitespace-nowrap"
          >
            {ord}
          </span>
        ))}
      </div>
    )}

    {hud.territoryPcts && (
      <div className="w-full max-w-[260px] sm:max-w-xs space-y-0.5">
        <div className="flex items-center justify-between text-[9px] font-mono font-bold leading-none px-0.5">
          {hud.territoryPcts.map((pct, i) => (
            <span key={i} className="text-white">
              P{i + 1} {pct}%
            </span>
          ))}
        </div>
        <div className="w-full h-2.5 bg-[#1A2639] border-2 border-[#111111] rounded-full overflow-hidden flex">
          {hud.territoryPcts.map((pct, i) => (
            <div
              key={i}
              style={{
                width: `${Math.max(4, pct)}%`,
                backgroundColor: profiles[i]?.color.hex ?? '#fff',
              }}
              className="h-full transition-[width] duration-100"
            />
          ))}
        </div>
      </div>
    )}
  </div>
));

BandCenterHud.displayName = 'BandCenterHud';

export const GameStage: React.FC<GameStageProps> = ({
  match,
  profiles,
  arcadeSettings,
  audio,
  cupProgress,
  onTournamentGameComplete,
  adventureProgress,
  onAdventureGameComplete,
  onToggleMute,
  onOpenSettings,
  onExitToLauncher,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const threeMountRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<InputManager | null>(null);
  if (!inputRef.current) inputRef.current = new InputManager();
  const particlesRef = useRef<Particle25DSystem | null>(null);
  const is3DMode = isPartyGame3D(match.gameId);

  const gameMeta = GAMES_CATALOG.find((g) => g.id === match.gameId) ?? GAMES_CATALOG[0];
  const isTouchDevice =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || navigator.maxTouchPoints > 0);
  const showTouch =
    arcadeSettings.showTouchControls === 'always' ||
    (arcadeSettings.showTouchControls === 'auto' && isTouchDevice);
  const tabletop = arcadeSettings.tabletopFlipTopPlayers;

  const [roundNumber, setRoundNumber] = useState(1);
  const [roundWins, setRoundWins] = useState<number[]>(() => profiles.map(() => 0));
  const [countdown, setCountdown] = useState<number>(3);
  const [paused, setPaused] = useState(false);
  const [roundResult, setRoundResult] = useState<RoundResult | null>(null);
  const [matchWinnerIdx, setMatchWinnerIdx] = useState<number | null>(null);
  const [hud, setHud] = useState<ArcadeHudSnapshot>({
    timeRemaining: match.roundDuration,
    roundNumber: 1,
    totalRoundsToWin: match.roundsToWin,
    bannerText: null,
    players: profiles.map((p) => ({
      index: p.index,
      label: p.color.label,
      hex: p.color.hex,
      alive: true,
      hp: 100,
      score: 0,
      roundWins: 0,
    })),
  });

  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const countdownRef = useRef(countdown);
  countdownRef.current = countdown;
  const roundResultRef = useRef(roundResult);
  roundResultRef.current = roundResult;
  const arcadeSettingsRef = useRef(arcadeSettings);
  arcadeSettingsRef.current = arcadeSettings;
  const botIndicesRef = useRef<number[]>(adventureProgress?.botIndices ?? []);
  botIndicesRef.current = adventureProgress?.botIndices ?? [];
  const botSet = new Set(adventureProgress?.botIndices ?? []);

  useEffect(() => {
    particlesRef.current?.setBudget(arcadeSettings.graphicsQuality);
  }, [arcadeSettings.graphicsQuality]);

  // Countdown tick per round
  useEffect(() => {
    setCountdown(3);
    audio.unlock();
    audio.setTheme(match.gameId, true);
    const id = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          audio.playPowerup();
          return 0;
        }
        audio.playUiClick();
        return prev - 1;
      });
    }, 600);
    return () => window.clearInterval(id);
  }, [roundNumber, match.gameId, audio]);

  // Main shared-screen Arena Loop (native 3D WebGL for 21 games, optimized 2.5D Canvas for 19 games)
  useEffect(() => {
    const stageEl = stageRef.current;
    const canvas = canvasRef.current;
    const threeMount = threeMountRef.current;
    const input = inputRef.current;
    if (!stageEl || !input) return;

    const particles = new Particle25DSystem();
    particles.setBudget(arcadeSettingsRef.current.graphicsQuality);
    particlesRef.current = particles;

    const camera = new SharedCamera();

    const liveSettings: ArcadeSettings = {
      ...arcadeSettingsRef.current,
      get screenShake() {
        return arcadeSettingsRef.current.screenShake;
      },
      get graphicsQuality() {
        return arcadeSettingsRef.current.graphicsQuality;
      },
      get tabletopFlipTopPlayers() {
        return arcadeSettingsRef.current.tabletopFlipTopPlayers;
      },
      get joystickSensitivity() {
        return arcadeSettingsRef.current.joystickSensitivity;
      },
      get simplifiedControls() {
        return arcadeSettingsRef.current.simplifiedControls;
      },
    };

    const gameCtx: GameContext = {
      profiles,
      match,
      arcadeSettings: liveSettings,
      roundNumber,
      roundWins,
      audio,
      camera,
      particles,
    };

    const party3D = is3DMode && threeMount ? createParty3DGame(match.gameId, gameCtx, threeMount) : null;
    const game2D = party3D ? null : createGameInstance(match.gameId, gameCtx);
    const ctx2d = !party3D && canvas ? canvas.getContext('2d') : null;
    if (!party3D && (!canvas || !ctx2d)) return;

    if (game2D) camera.reset(game2D.worldWidth / 2, game2D.worldHeight / 2, 1);

    let stageW = Math.max(200, stageEl.clientWidth);
    let stageH = Math.max(160, stageEl.clientHeight);
    let dpr = 1;

    const resize = () => {
      stageW = Math.max(200, stageEl.clientWidth);
      stageH = Math.max(160, stageEl.clientHeight);
      if (canvas && game2D) {
        const q = arcadeSettingsRef.current.graphicsQuality;
        const rawDpr = window.devicePixelRatio || 1;
        const isCoarse = window.matchMedia?.('(pointer: coarse)').matches === true;
        dpr =
          q === 'low' || isCoarse
            ? 1
            : q === 'medium'
              ? Math.min(rawDpr, 1.15)
              : Math.min(rawDpr, 1.3);
        canvas.width = Math.round(stageW * dpr);
        canvas.height = Math.round(stageH * dpr);
        canvas.style.width = `${stageW}px`;
        canvas.style.height = `${stageH}px`;
      }
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(stageEl);
    window.addEventListener('resize', resize);

    let last = performance.now();
    let hudAccum = 0;
    let simElapsed = 0;
    const prevBotAct1 = [false, false, false, false];
    const prevBotAct2 = [false, false, false, false];
    let frameId = 0;
    let disposed = false;

    const sampleWithBots = (stepDt: number) => {
      const inputs = input.sampleAll();
      const bots = botIndicesRef.current;
      if (bots.length === 0) return inputs;
      simElapsed += stepDt;
      for (const bIdx of bots) {
        if (bIdx < 0 || bIdx >= inputs.length) continue;
        const speedA = 1.45 + bIdx * 0.21;
        const speedB = 1.85 + bIdx * 0.16;
        let mx =
          Math.cos(simElapsed * speedA + bIdx * 1.9) * 0.72 +
          Math.sin(simElapsed * 0.57 + bIdx * 1.1) * 0.28;
        let my =
          Math.sin(simElapsed * speedB + bIdx * 2.4) * 0.72 +
          Math.cos(simElapsed * 0.63 + bIdx * 1.5) * 0.28;
        const mag = Math.hypot(mx, my);
        if (mag > 1) {
          mx /= mag;
          my /= mag;
        }
        const a1Held = ((simElapsed + bIdx * 0.43) % 1.35) < 0.18;
        const a2Held = ((simElapsed + bIdx * 0.67) % 2.15) < 0.18;
        inputs[bIdx] = {
          moveX: mx,
          moveY: my,
          action1Held: a1Held,
          action1Pressed: a1Held && !prevBotAct1[bIdx],
          action2Held: a2Held,
          action2Pressed: a2Held && !prevBotAct2[bIdx],
        };
        prevBotAct1[bIdx] = a1Held;
        prevBotAct2[bIdx] = a2Held;
      }
      return inputs;
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.04, Math.max(0.001, (now - last) / 1000));
      last = now;

      const activeRunner = party3D ?? game2D!;

      if (!pausedRef.current && countdownRef.current === 0 && !roundResultRef.current) {
        const inputs = sampleWithBots(dt);
        if (party3D) party3D.update(dt, inputs);
        else if (game2D) game2D.update(dt, inputs, stageW, stageH);

        const rawOver = activeRunner.isRoundOver();
        if (rawOver) {
          const over = withTeamRoundResult(rawOver, match.gameId, match.teamMode, match.playerCount);
          audio.playVictory();
          const nextWins = [...roundWins];
          over.winnerIndices.forEach((wi) => {
            nextWins[wi] = (nextWins[wi] ?? 0) + 1;
          });
          setRoundWins(nextWins);
          const champ = nextWins.findIndex((w) => w >= match.roundsToWin);
          if (champ !== -1) {
            setMatchWinnerIdx(champ);
          }
          setRoundResult(over);
          setHud(withTeamHud(activeRunner.getHudSnapshot(), match.teamMode, match.playerCount));
        }
      } else if (roundResultRef.current) {
        if (party3D) party3D.update(dt, input.sampleAll());
        else if (game2D) game2D.update(dt, input.sampleAll(), stageW, stageH);
      } else if (party3D) {
        // Keep 3D stadium rendered cleanly behind countdown/pause
        party3D.update(0, input.sampleAll());
      }

      if (game2D && ctx2d) {
        ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
        game2D.render(ctx2d, stageW, stageH);
      }

      hudAccum += dt;
      if (hudAccum >= 0.12) {
        hudAccum = 0;
        setHud(withTeamHud(activeRunner.getHudSnapshot(), match.teamMode, match.playerCount));
      }

      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      ro.disconnect();
      window.removeEventListener('resize', resize);
      party3D?.dispose();
      game2D?.dispose();
      particles.clear();
      particlesRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundNumber, match]);

  // Esc pause shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && !roundResultRef.current) {
        setPaused((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    return () => {
      inputRef.current?.dispose();
    };
  }, []);

  const handleNextRound = () => {
    inputRef.current?.clearAll();
    setRoundResult(null);
    setRoundNumber((r) => r + 1);
  };

  const handleRematch = () => {
    inputRef.current?.clearAll();
    setRoundWins(profiles.map(() => 0));
    setMatchWinnerIdx(null);
    setRoundResult(null);
    setRoundNumber((r) => r + 1);
  };

  const handleOpenPause = useCallback(() => setPaused(true), []);

  const p1 = profiles[0];
  const p2 = profiles[1];
  const p3 = profiles[2];
  const p4 = profiles[3];

  const getHudPlayer = (idx?: number) =>
    idx !== undefined ? hud.players.find((hp) => hp.index === idx) : undefined;

  return (
    <div className="fixed inset-0 grid grid-cols-2 grid-rows-[auto_auto_minmax(0,1fr)_auto_auto] landscape:grid-cols-[auto_minmax(0,1fr)_auto] landscape:grid-rows-2 bg-[#1D2B3E] overflow-hidden select-none pt-safe pb-safe landscape:pl-safe landscape:pr-safe">
      {/* Landscape Console Wing Bezels */}
      <div
        className="hidden landscape:block col-start-1 row-start-1 row-span-2 bg-[#1D2B3E] border-r-[3.5px] border-[#111111] shadow-[3px_0_0_#111111] z-10 pointer-events-none"
        aria-hidden="true"
      />
      <div
        className="hidden landscape:block col-start-3 row-start-1 row-span-2 bg-[#1D2B3E] border-l-[3.5px] border-[#111111] shadow-[-3px_0_0_#111111] z-10 pointer-events-none"
        aria-hidden="true"
      />

      {/* Portrait Top/Bottom Band Backdrops */}
      <div
        className={`landscape:hidden col-start-1 col-span-2 bg-[#1D2B3E] border-b-[3.5px] border-[#111111] shadow-[0_3px_0_#111111] z-10 pointer-events-none ${
          p3 ? 'row-start-1 row-span-2' : 'row-start-1'
        }`}
        aria-hidden="true"
      />
      <div
        className={`landscape:hidden col-start-1 col-span-2 bg-[#1D2B3E] border-t-[3.5px] border-[#111111] shadow-[0_-3px_0_#111111] z-10 pointer-events-none ${
          p3 ? 'row-start-4 row-span-2' : 'row-start-5'
        }`}
        aria-hidden="true"
      />

      {/* P4 (Top-Left, 3P/4P) */}
      {p3 && p4 && inputRef.current && (
        <div className="col-start-1 row-start-1 justify-self-start self-center px-1.5 sm:px-3 pt-1.5 pb-1 landscape:col-start-1 landscape:row-start-1 landscape:justify-self-center landscape:self-start landscape:px-2 landscape:pt-2 landscape:pb-1 short-landscape:px-1.5 short-landscape:pt-1.5 z-20">
          <PlayerControlPod
            profile={p4}
            hudPlayer={getHudPlayer(p4.index)}
            roundsToWin={match.roundsToWin}
            game={gameMeta}
            cornerSide="left"
            flip180={tabletop}
            showTouch={showTouch}
            arcadeSettings={arcadeSettings}
            inputManager={inputRef.current}
            isBot={botSet.has(p4.index)}
          />
        </div>
      )}

      {/* P3 (Top-Right, 3P/4P) */}
      {p3 && inputRef.current && (
        <div className="col-start-2 row-start-1 justify-self-end self-center px-1.5 sm:px-3 pt-1.5 pb-1 landscape:col-start-3 landscape:row-start-1 landscape:justify-self-center landscape:self-start landscape:px-2 landscape:pt-2 landscape:pb-1 short-landscape:px-1.5 short-landscape:pt-1.5 z-20">
          <PlayerControlPod
            profile={p3}
            hudPlayer={getHudPlayer(p3.index)}
            roundsToWin={match.roundsToWin}
            game={gameMeta}
            cornerSide="right"
            flip180={tabletop}
            showTouch={showTouch}
            arcadeSettings={arcadeSettings}
            inputManager={inputRef.current}
            isBot={botSet.has(p3.index)}
          />
        </div>
      )}

      {/* P2 (Top-Right in 2P, Bottom-Right in 3P/4P) */}
      {p2 && inputRef.current && (
        <div
          className={
            p3
              ? 'col-start-2 row-start-5 justify-self-end self-center px-1.5 sm:px-3 pt-1 pb-1.5 landscape:col-start-3 landscape:row-start-2 landscape:justify-self-center landscape:self-end landscape:px-2 landscape:pb-2 landscape:pt-1 short-landscape:px-1.5 short-landscape:pb-1.5 z-20'
              : 'col-start-2 row-start-1 justify-self-end self-center px-1.5 sm:px-3 py-1.5 landscape:col-start-3 landscape:row-start-1 landscape:justify-self-center landscape:self-start landscape:px-2 landscape:pt-2 short-landscape:px-1.5 short-landscape:pt-1.5 z-20'
          }
        >
          <PlayerControlPod
            profile={p2}
            hudPlayer={getHudPlayer(p2.index)}
            roundsToWin={match.roundsToWin}
            game={gameMeta}
            cornerSide="right"
            cornerLabel={!p3 ? '↗TR' : undefined}
            flip180={p3 ? false : tabletop}
            showTouch={showTouch}
            arcadeSettings={arcadeSettings}
            inputManager={inputRef.current}
            isBot={botSet.has(p2.index)}
          />
        </div>
      )}

      {/* P1 (Bottom-Left) */}
      {p1 && inputRef.current && (
        <div className="col-start-1 row-start-5 justify-self-start self-center px-1.5 sm:px-3 pt-1 pb-1.5 landscape:col-start-1 landscape:row-start-2 landscape:justify-self-center landscape:self-end landscape:px-2 landscape:pb-2 landscape:pt-1 short-landscape:px-1.5 short-landscape:pb-1.5 z-20">
          <PlayerControlPod
            profile={p1}
            hudPlayer={getHudPlayer(p1.index)}
            roundsToWin={match.roundsToWin}
            game={gameMeta}
            cornerSide="left"
            cornerLabel={!p3 ? '↙BL' : undefined}
            flip180={false}
            showTouch={showTouch}
            arcadeSettings={arcadeSettings}
            inputManager={inputRef.current}
            isBot={botSet.has(p1.index)}
          />
        </div>
      )}

      {/* Portrait Top HUD */}
      <div
        className={`landscape:hidden z-20 px-1.5 sm:px-3 pb-1.5 flex items-center justify-center ${
          p3 ? 'col-start-1 col-span-2 row-start-2' : 'col-start-1 row-start-1 py-1.5'
        }`}
      >
        <BandCenterHud
          gameMeta={gameMeta}
          hud={hud}
          profiles={profiles}
          muted={arcadeSettings.muted}
          onToggleMute={onToggleMute}
          onPause={handleOpenPause}
          rotated180={tabletop}
          orderClass="w-full"
        />
      </div>

      {/* Portrait Bottom HUD */}
      <div
        className={`landscape:hidden z-20 px-1.5 sm:px-3 pt-1.5 flex items-center justify-center ${
          p3 ? 'col-start-1 col-span-2 row-start-4' : 'col-start-2 row-start-5 py-1.5'
        }`}
      >
        <BandCenterHud
          gameMeta={gameMeta}
          hud={hud}
          profiles={profiles}
          muted={arcadeSettings.muted}
          onToggleMute={onToggleMute}
          onPause={handleOpenPause}
          rotated180={false}
          orderClass="w-full"
        />
      </div>

      {/* SHARED TOP-DOWN 2.5D / 3D ARENA (Full Vertical Height in Landscape!) */}
      <div
        ref={stageRef}
        className={`relative min-h-0 min-w-0 overflow-hidden bg-slate-950 col-start-1 col-span-2 landscape:col-start-2 landscape:col-span-1 landscape:row-start-1 landscape:row-span-2 ${
          p3 ? 'row-start-3' : 'row-start-2 row-span-3'
        }`}
      >
        {is3DMode ? (
          <div ref={threeMountRef} className="w-full h-full" />
        ) : (
          <canvas ref={canvasRef} className="block w-full h-full" />
        )}

        {/* Landscape Floating Center HUD Capsule */}
        <div className="hidden landscape:flex absolute top-1.5 left-1/2 -translate-x-1/2 z-20 max-w-[96%] pointer-events-auto">
          <BandCenterHud
            gameMeta={gameMeta}
            hud={hud}
            profiles={profiles}
            muted={arcadeSettings.muted}
            onToggleMute={onToggleMute}
            onPause={handleOpenPause}
            rotated180={false}
          />
        </div>

        {cupProgress && (
          <div className="absolute top-2.5 landscape:top-12 left-3 z-20 px-3 py-1 bg-[#FFC107] border-2 border-zinc-950 rounded-xl text-[11px] font-display font-bold text-zinc-950 pointer-events-none shadow-[0_3px_0_#111111]">
            CUP {cupProgress.current}/{cupProgress.total}
          </div>
        )}

        {adventureProgress && (
          <div className="absolute top-2.5 landscape:top-12 left-2.5 z-20 px-2.5 py-1 bg-[#FFCC00] border-[2.5px] border-[#1a1a2e] rounded-xl text-[10px] sm:text-[11px] font-display font-bold text-[#1a1a2e] pointer-events-none shadow-[0_3px_0_#1a1a2e] flex items-center gap-1.5">
            <Coins className="w-3.5 h-3.5 text-amber-700" />
            <span>
              R{adventureProgress.round} · {adventureProgress.mapName}
            </span>
          </div>
        )}

        {hud.bannerText && (
          <div className="absolute top-2.5 landscape:top-12 left-1/2 -translate-x-1/2 z-20 px-4 py-1 bg-amber-300 border-2 border-zinc-900 rounded-xl text-xs font-display font-bold tracking-wider text-zinc-950 pointer-events-none whitespace-nowrap shadow-[0_3px_0_#18181b]">
            {hud.bannerText}
          </div>
        )}
      </div>

      {/* GLOBAL INTERFACE LAYER (Countdown, Pause, Results/Victory) */}
      {countdown > 0 && !paused && !roundResult && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 pointer-events-none">
          <div className="text-center bg-[#FFFDF7] border-[4px] border-[#111111] px-8 py-5 short-landscape:px-6 short-landscape:py-3 rounded-3xl shadow-[0_8px_0_#111111] flex flex-col items-center gap-2 short-landscape:gap-1 text-[#111111] animate-pop-in">
            <div className="w-16 h-16 sm:w-20 sm:h-20 short-landscape:w-12 short-landscape:h-12 rounded-2xl p-1.5 bg-white border-[3px] border-[#111111] shadow-[0_4px_0_#111111]">
              <GameCoverArt game={gameMeta} />
            </div>
            <div className="px-3 py-0.5 rounded-full bg-[#111111] text-[#FFCC00] text-[11px] font-mono font-bold mt-1">
              Round {roundNumber} · {gameMeta.arenas[match.arenaIndex]?.name}
            </div>
            <div className="font-display text-6xl sm:text-7xl short-landscape:text-5xl font-bold text-[#007AFF] leading-none">
              {countdown}
            </div>
            <div className="text-xs short-landscape:hidden text-zinc-700 font-display font-bold">
              Match Your Corner Color · Move + Dash / Jump
            </div>
          </div>
        </div>
      )}

      {paused && !roundResult && (
        <div className="fixed inset-0 z-40 bg-[#0F172A]/65 flex items-center justify-center p-4">
          <div className="w-full max-w-xs landscape:max-w-sm bg-[#FFFDF7] border-[4px] border-[#111111] rounded-3xl p-6 short-landscape:p-4 space-y-3 short-landscape:space-y-2 text-center shadow-[0_8px_0_#111111] text-[#111111] animate-pop-in max-h-[92dvh] overflow-y-auto">
            <div>
              <div className="text-xs font-mono font-bold uppercase text-amber-700">
                {gameMeta.title} · Round {roundNumber}
              </div>
              <h2 className="font-display text-3xl short-landscape:text-2xl font-bold text-[#111111]">Paused</h2>
            </div>
            <button
              onClick={() => setPaused(false)}
              className="w-full min-h-[48px] short-landscape:min-h-[42px] py-3 short-landscape:py-2 bg-[#34C759] hover:bg-emerald-400 text-[#111111] font-display font-bold text-lg short-landscape:text-base rounded-2xl flex items-center justify-center gap-2 border-[3px] border-[#111111] shadow-[0_4px_0_#111111] active:translate-y-0.5 cursor-pointer"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>Resume</span>
            </button>
            <div className="grid grid-cols-1 short-landscape:grid-cols-2 gap-3 short-landscape:gap-2">
              <button
                onClick={onOpenSettings}
                className="w-full min-h-[44px] short-landscape:min-h-[40px] py-2.5 short-landscape:py-2 bg-[#FFCC00] hover:bg-amber-300 border-[3px] border-[#111111] text-[#111111] font-display font-bold text-sm rounded-2xl shadow-[0_4px_0_#111111] active:translate-y-0.5 cursor-pointer"
              >
                Controls & Visuals
              </button>
              <button
                onClick={() => {
                  setPaused(false);
                  handleRematch();
                }}
                className="w-full min-h-[44px] short-landscape:min-h-[40px] py-2.5 short-landscape:py-2 bg-white hover:bg-zinc-100 border-[3px] border-[#111111] text-[#111111] font-display font-bold text-sm rounded-2xl flex items-center justify-center gap-2 shadow-[0_4px_0_#111111] active:translate-y-0.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Restart Match</span>
              </button>
            </div>
            <button
              onClick={onExitToLauncher}
              className="w-full min-h-[44px] short-landscape:min-h-[40px] py-2.5 short-landscape:py-2 bg-[#FF3B30] hover:bg-rose-500 border-[3px] border-[#111111] text-white font-display font-bold text-sm rounded-2xl shadow-[0_4px_0_#111111] active:translate-y-0.5 cursor-pointer"
            >
              Back to Party Menu
            </button>
          </div>
        </div>
      )}

      {roundResult && matchWinnerIdx !== null && (
        <CelebrationPodium
          badgeText={
            adventureProgress
              ? `Adventure Round ${adventureProgress.round} Coin Bonus!`
              : cupProgress
              ? `Cup Game ${cupProgress.current} of ${cupProgress.total} Complete`
              : roundResult.isCoopWin
              ? 'Co-op Victory!'
              : match.teamMode && match.playerCount === 4
              ? '2v2 Team Match Complete!'
              : 'Match Champion Crowned!'
          }
          title={
            roundResult.isCoopWin
              ? roundResult.reason
              : match.teamMode && match.playerCount === 4
              ? roundResult.winnerIndices.length === 4
                ? `2v2 Teams Tied!`
                : roundResult.winnerIndices.includes(0) && roundResult.winnerIndices.includes(2)
                  ? `Team Blue (P1+P3) Wins!`
                  : `Team Red (P2+P4) Wins!`
              : `${profiles[matchWinnerIdx].color.label}${botSet.has(matchWinnerIdx) ? ' (BOT)' : ''} Wins ${gameMeta.title}!`
          }
          subtitle={roundResult.reason}
          standings={roundResult.entries.map((entry) => {
            const rewardByPlace: Record<number, number> = { 1: 10, 2: 6, 3: 3, 4: 1 };
            const coinsAward = rewardByPlace[entry.placement] ?? 1;
            const isBotPlayer = botSet.has(entry.playerIndex);
            return {
              playerIndex: entry.playerIndex,
              label:
                match.teamMode && match.playerCount === 4
                  ? `${profiles[entry.playerIndex].color.label} ${entry.playerIndex === 0 || entry.playerIndex === 2 ? '🔵' : '🔴'}`
                  : `${profiles[entry.playerIndex].color.label}${isBotPlayer ? ' BOT' : ''}`,
              hex: profiles[entry.playerIndex].color.hex,
              score: entry.roundScore,
              secondaryText: adventureProgress ? `+${coinsAward} Coins` : undefined,
              isBot: isBotPlayer,
              isWinner: roundResult.winnerIndices.includes(entry.playerIndex),
            };
          })}
          actions={
            adventureProgress && onAdventureGameComplete ? (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-display font-bold text-[#1a1a2e]">
                  <span className="px-2.5 py-1 rounded-full bg-[#FFCC00] border-2 border-[#1a1a2e]">1st: +10 C + Item</span>
                  <span className="px-2.5 py-1 rounded-full bg-slate-200 border-2 border-[#1a1a2e]">2nd: +6 C + Item</span>
                  <span className="px-2.5 py-1 rounded-full bg-amber-200 border-2 border-[#1a1a2e]">3rd: +3 C</span>
                  <span className="px-2.5 py-1 rounded-full bg-slate-100 border-2 border-[#1a1a2e]">4th: +1 C</span>
                </div>
                <button
                  onClick={() => {
                    audio.playCoin();
                    const r = roundResult;
                    setRoundResult(null);
                    onAdventureGameComplete(r);
                  }}
                  className="w-full min-h-[48px] py-3.5 rounded-2xl bg-[#34C759] hover:bg-emerald-400 text-[#1a1a2e] font-display font-bold text-lg border-[3.5px] border-[#1a1a2e] shadow-[0_5px_0_#1a1a2e] active:translate-y-1 cursor-pointer flex items-center justify-center gap-2"
                >
                  <Coins className="w-5 h-5" />
                  <span>Collect Rewards & Back to Board</span>
                </button>
              </div>
            ) : cupProgress && onTournamentGameComplete ? (
              <button
                onClick={() => {
                  audio.playPowerup();
                  const r = roundResult;
                  setRoundResult(null);
                  onTournamentGameComplete(r);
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
              <div className="flex flex-wrap gap-2.5">
                <button
                  onClick={handleRematch}
                  className="flex-1 min-h-[44px] py-3 bg-[#29B6F6] hover:bg-sky-300 text-zinc-950 font-display font-bold text-base rounded-2xl border-[3px] border-zinc-950 shadow-[0_4px_0_#111111] cursor-pointer"
                >
                  Play Rematch
                </button>
                <button
                  onClick={onExitToLauncher}
                  className="px-5 min-h-[44px] py-3 bg-white hover:bg-zinc-100 border-[2.5px] border-zinc-950 text-zinc-900 text-sm font-display font-bold rounded-2xl shadow-[0_3px_0_#111111] cursor-pointer"
                >
                  Party Menu
                </button>
              </div>
            )
          }
        />
      )}

      {roundResult && matchWinnerIdx === null && (
        <div className="fixed inset-0 z-40 bg-[#0F172A]/75 flex items-center justify-center p-4 short-landscape:p-2">
          <div className="w-full max-w-md bg-[#FFFDF7] border-[4px] border-[#111111] rounded-3xl p-5 sm:p-6 short-landscape:p-3.5 space-y-4 short-landscape:space-y-2.5 max-h-[92dvh] overflow-y-auto shadow-[0_8px_0_#111111] text-[#111111] animate-pop-in">
            <div className="text-center space-y-2 short-landscape:space-y-1 flex flex-col items-center">
              <div className="w-14 h-14 sm:w-16 sm:h-16 short-landscape:w-11 short-landscape:h-11 rounded-2xl p-1 bg-white border-[3px] border-[#111111] shadow-[0_4px_0_#111111]">
                <GameCoverArt game={gameMeta} />
              </div>
              <div className="inline-flex items-center justify-center gap-2 px-3 py-0.5 rounded-full bg-[#FEF3C7] border-2 border-[#111111] text-[#111111] text-xs font-display font-bold">
                <Crown className="w-3.5 h-3.5 text-[#D97706] animate-crown-bounce" />
                <span>{roundResult.isCoopWin ? 'Co-op Victory!' : `Round ${roundNumber} Complete`}</span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl short-landscape:text-xl font-bold text-[#111111]">
                {roundResult.reason}
              </h2>
            </div>

            <div className="space-y-2">
              {roundResult.entries.map((entry) => {
                const prof = profiles[entry.playerIndex];
                const isWinner = roundResult.winnerIndices.includes(entry.playerIndex);
                return (
                  <div
                    key={entry.playerIndex}
                    className={`flex items-center justify-between px-4 py-2.5 rounded-2xl border-[2.5px] border-[#111111] ${
                      isWinner
                        ? 'bg-[#FFCC00] shadow-[0_3px_0_#111111]'
                        : 'bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-xs font-bold text-slate-600">#{entry.placement}</span>
                      <span
                        className="px-2.5 py-0.5 rounded-full border-2 border-[#111111] font-display font-bold text-xs"
                        style={{
                          backgroundColor: prof.color.hex,
                          color: entry.playerIndex === 3 ? '#111111' : '#FFFFFF',
                        }}
                      >
                        {prof.color.label}
                      </span>
                      <span className="text-xs font-semibold text-slate-800">{entry.statText}</span>
                    </div>
                    <div className="font-mono text-sm text-[#D97706]">
                      {'★'.repeat(roundWins[entry.playerIndex] ?? 0)}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                onClick={handleNextRound}
                className="flex-1 min-h-[48px] py-2.5 bg-[#34C759] hover:bg-emerald-400 text-[#111111] font-display font-bold text-base rounded-2xl border-[3px] border-[#111111] shadow-[0_4px_0_#111111] active:translate-y-0.5 cursor-pointer"
              >
                Next Round
              </button>
              <button
                onClick={onExitToLauncher}
                className="px-4 min-h-[48px] py-2.5 bg-white hover:bg-zinc-100 border-[3px] border-[#111111] text-[#111111] text-sm font-display font-bold rounded-2xl shadow-[0_4px_0_#111111] active:translate-y-0.5 cursor-pointer"
              >
                Party Menu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
