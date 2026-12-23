import React, { useEffect, useRef, useState } from 'react';
import { Crown, Pause, Play, RotateCcw, Trophy, Volume2, VolumeX } from 'lucide-react';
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

const BandCenterHud: React.FC<BandCenterHudProps> = ({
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
    <div className="flex items-center justify-center gap-1.5 sm:gap-2 flex-nowrap">
      <span className="text-[11px] font-display font-bold text-slate-200 whitespace-nowrap truncate max-w-[125px] sm:max-w-none">
        {gameMeta.title} · R{hud.roundNumber}
      </span>

      {hud.gravityLabel && (
        <span className="text-[10px] font-mono font-bold text-zinc-950 bg-sky-300 border border-zinc-950 px-1.5 py-0.5 rounded whitespace-nowrap">
          {hud.gravityLabel}
        </span>
      )}

      {hud.waveLabel && (
        <span className="text-[10px] font-mono font-bold text-zinc-950 bg-lime-300 border border-zinc-950 px-1.5 py-0.5 rounded whitespace-nowrap">
          {hud.waveLabel}
        </span>
      )}

      {hud.teamScores && (
        <span className="text-[10px] font-mono font-bold text-white bg-[#1E293B] border border-zinc-950 px-1.5 py-0.5 rounded whitespace-nowrap">
          <span className="text-sky-400">B {hud.teamScores[0]}</span>
          <span className="text-slate-500 mx-1">:</span>
          <span className="text-rose-400">{hud.teamScores[1]} R</span>
        </span>
      )}

      {hud.coopProgress && (
        <span className="text-[10px] font-mono font-bold text-zinc-950 bg-[#FFC107] border border-zinc-950 px-1.5 py-0.5 rounded whitespace-nowrap">
          {hud.coopProgress.label} {hud.coopProgress.score}/{hud.coopProgress.target}
        </span>
      )}

      <span
        className={`font-mono font-black text-xs tabular-nums px-2 py-0.5 rounded-lg border-2 border-zinc-950 shrink-0 ${
          hud.timeRemaining <= 10
            ? 'bg-[#FF3B30] text-white animate-pulse'
            : 'bg-[#1E293B] text-[#FFC107]'
        }`}
      >
        {Math.ceil(hud.timeRemaining)}s
      </span>

      <div className="flex items-center gap-1 shrink-0">
        <button
          onClick={onToggleMute}
          className="p-1.5 bg-[#1E293B] hover:bg-slate-700 border-2 border-zinc-950 rounded-lg text-white shadow-[0_2px_0_#0A0F18] cursor-pointer"
          aria-label="Toggle Mute"
        >
          {muted ? (
            <VolumeX className="w-3.5 h-3.5 text-[#FF3B30]" />
          ) : (
            <Volume2 className="w-3.5 h-3.5 text-white" />
          )}
        </button>
        {!rotated180 && <FullscreenButton compact />}
        <button
          onClick={onPause}
          className="p-1.5 bg-[#FFC107] hover:bg-amber-300 border-2 border-zinc-950 rounded-lg text-zinc-950 shadow-[0_2px_0_#0A0F18] cursor-pointer"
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
            className="px-1.5 py-0.5 rounded bg-amber-300 border border-zinc-950 text-zinc-950 whitespace-nowrap"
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
            <span key={i} className="text-slate-200">
              P{i + 1} {pct}%
            </span>
          ))}
        </div>
        <div className="w-full h-2.5 bg-[#0F172A] border-2 border-zinc-950 rounded-full overflow-hidden flex">
          {hud.territoryPcts.map((pct, i) => (
            <div
              key={i}
              style={{
                width: `${Math.max(4, pct)}%`,
                backgroundColor: profiles[i]?.color.hex ?? '#fff',
              }}
              className="h-full transition-all duration-150"
            />
          ))}
        </div>
      </div>
    )}
  </div>
);

export const GameStage: React.FC<GameStageProps> = ({
  match,
  profiles,
  arcadeSettings,
  audio,
  cupProgress,
  onTournamentGameComplete,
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
        dpr = q === 'low' || isCoarse ? 1 : Math.min(rawDpr, 1.25);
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
    let frameId = 0;
    let disposed = false;

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.04, Math.max(0.001, (now - last) / 1000));
      last = now;

      const activeRunner = party3D ?? game2D!;

      if (!pausedRef.current && countdownRef.current === 0 && !roundResultRef.current) {
        const inputs = input.sampleAll();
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
      if (hudAccum >= 0.08) {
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

  const p1 = profiles[0];
  const p2 = profiles[1];
  const p3 = profiles[2];
  const p4 = profiles[3];

  const getHudPlayer = (idx?: number) =>
    idx !== undefined ? hud.players.find((hp) => hp.index === idx) : undefined;

  return (
    <div className="fixed inset-0 flex flex-col bg-[#0F172A] overflow-hidden select-none pt-safe pb-safe">
      {/* LAYER 1: TOP PLAYER LAYER (P4 & P3 for 3P/4P, or P2 head-to-head for 2P) */}
      <div className="shrink-0 bg-[#131C28] border-b-[3px] border-zinc-950 px-1.5 sm:px-3 py-1 z-20">
        {p3 ? (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-2 w-full">
            <div className="flex items-center justify-between gap-2 w-full sm:contents">
              {p4 && inputRef.current ? (
                <div className="sm:order-1">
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
                  />
                </div>
              ) : (
                <div className="w-20 sm:w-28 shrink-0 sm:order-1" />
              )}

              {inputRef.current && (
                <div className="sm:order-3">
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
                  />
                </div>
              )}
            </div>

            <BandCenterHud
              gameMeta={gameMeta}
              hud={hud}
              profiles={profiles}
              muted={arcadeSettings.muted}
              onToggleMute={onToggleMute}
              onPause={() => setPaused(true)}
              rotated180={tabletop}
              orderClass="w-full sm:w-auto sm:flex-1 sm:order-2"
            />
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 w-full max-w-4xl mx-auto">
            {p2 && inputRef.current ? (
              <div className="shrink-0">
                <PlayerControlPod
                  profile={p2}
                  hudPlayer={getHudPlayer(p2.index)}
                  roundsToWin={match.roundsToWin}
                  game={gameMeta}
                  cornerSide="right"
                  flip180={tabletop}
                  showTouch={showTouch}
                  arcadeSettings={arcadeSettings}
                  inputManager={inputRef.current}
                />
              </div>
            ) : null}

            <BandCenterHud
              gameMeta={gameMeta}
              hud={hud}
              profiles={profiles}
              muted={arcadeSettings.muted}
              onToggleMute={onToggleMute}
              onPause={() => setPaused(true)}
              rotated180={tabletop}
              orderClass="flex-1 min-w-0"
            />
          </div>
        )}
      </div>

      {/* LAYER 2: SHARED TOP-DOWN 2.5D / 3D ARENA */}
      <div ref={stageRef} className="flex-1 relative min-h-0 overflow-hidden bg-slate-950">
        {is3DMode ? (
          <div ref={threeMountRef} className="w-full h-full" />
        ) : (
          <canvas ref={canvasRef} className="block w-full h-full" />
        )}

        {cupProgress && (
          <div className="absolute top-2.5 left-3 z-20 px-3 py-1 bg-[#FFC107] border-2 border-zinc-950 rounded-xl text-[11px] font-display font-bold text-zinc-950 pointer-events-none shadow-[0_3px_0_#111111]">
            CUP {cupProgress.current}/{cupProgress.total}
          </div>
        )}

        {hud.bannerText && (
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-20 px-4 py-1 bg-amber-300 border-2 border-zinc-900 rounded-xl text-xs font-display font-bold tracking-wider text-zinc-950 pointer-events-none whitespace-nowrap shadow-[0_3px_0_#18181b]">
            {hud.bannerText}
          </div>
        )}
      </div>

      {/* LAYER 3: BOTTOM PLAYER LAYER (P1 & P2 for 3P/4P, or P1 head-to-head for 2P) */}
      <div className="shrink-0 bg-[#131C28] border-t-[3px] border-zinc-950 px-1.5 sm:px-3 py-1 z-20">
        {p3 ? (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-2 w-full">
            <BandCenterHud
              gameMeta={gameMeta}
              hud={hud}
              profiles={profiles}
              muted={arcadeSettings.muted}
              onToggleMute={onToggleMute}
              onPause={() => setPaused(true)}
              rotated180={false}
              orderClass="w-full sm:w-auto sm:flex-1 sm:order-2"
            />

            <div className="flex items-center justify-between gap-2 w-full sm:contents">
              {p1 && inputRef.current && (
                <div className="sm:order-1">
                  <PlayerControlPod
                    profile={p1}
                    hudPlayer={getHudPlayer(p1.index)}
                    roundsToWin={match.roundsToWin}
                    game={gameMeta}
                    cornerSide="left"
                    flip180={false}
                    showTouch={showTouch}
                    arcadeSettings={arcadeSettings}
                    inputManager={inputRef.current}
                  />
                </div>
              )}

              {p2 && inputRef.current && (
                <div className="sm:order-3">
                  <PlayerControlPod
                    profile={p2}
                    hudPlayer={getHudPlayer(p2.index)}
                    roundsToWin={match.roundsToWin}
                    game={gameMeta}
                    cornerSide="right"
                    flip180={false}
                    showTouch={showTouch}
                    arcadeSettings={arcadeSettings}
                    inputManager={inputRef.current}
                  />
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 w-full max-w-4xl mx-auto">
            {p1 && inputRef.current && (
              <div className="shrink-0">
                <PlayerControlPod
                  profile={p1}
                  hudPlayer={getHudPlayer(p1.index)}
                  roundsToWin={match.roundsToWin}
                  game={gameMeta}
                  cornerSide="left"
                  flip180={false}
                  showTouch={showTouch}
                  arcadeSettings={arcadeSettings}
                  inputManager={inputRef.current}
                />
              </div>
            )}

            <BandCenterHud
              gameMeta={gameMeta}
              hud={hud}
              profiles={profiles}
              muted={arcadeSettings.muted}
              onToggleMute={onToggleMute}
              onPause={() => setPaused(true)}
              rotated180={false}
              orderClass="flex-1 min-w-0"
            />
          </div>
        )}
      </div>

      {/* LAYER 4: GLOBAL INTERFACE LAYER (Countdown, Pause, Results/Victory) */}
      {countdown > 0 && !paused && !roundResult && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 pointer-events-none">
          <div className="text-center bg-white border-[3px] border-zinc-900 px-8 py-5 rounded-3xl shadow-[0_8px_0_#18181b] flex flex-col items-center gap-2 text-zinc-900">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl p-1 bg-[#F6F2E9] border-2 border-zinc-900 shadow">
              <GameCoverArt game={gameMeta} />
            </div>
            <div className="text-xs font-mono text-zinc-600 mt-1">
              Round {roundNumber} · {gameMeta.arenas[match.arenaIndex]?.name}
            </div>
            <div className="font-display text-6xl sm:text-7xl font-bold text-sky-500 leading-none">
              {countdown}
            </div>
            <div className="text-xs text-zinc-700 font-bold">
              Match Your Color Corner · Move + Dash / Jump
            </div>
          </div>
        </div>
      )}

      {paused && !roundResult && (
        <div className="fixed inset-0 z-40 bg-zinc-950/60 flex items-center justify-center p-4">
          <div className="w-full max-w-xs bg-white border-[3px] border-zinc-900 rounded-3xl p-6 space-y-3 text-center shadow-[0_8px_0_#18181b] text-zinc-900">
            <h2 className="font-display text-3xl font-bold text-zinc-900">Paused</h2>
            <p className="text-xs font-mono text-zinc-500">
              {gameMeta.title} · Round {roundNumber}
            </p>
            <button
              onClick={() => setPaused(false)}
              className="w-full min-h-[44px] py-2.5 bg-sky-400 hover:bg-sky-300 text-zinc-950 font-display font-bold text-base rounded-2xl flex items-center justify-center gap-2 border-2 border-zinc-900 shadow-[0_4px_0_#18181b] cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Resume</span>
            </button>
            <button
              onClick={onOpenSettings}
              className="w-full min-h-[44px] py-2.5 bg-[#F6F2E9] hover:bg-amber-100 border-2 border-zinc-900 text-zinc-900 font-bold text-sm rounded-2xl shadow-[0_3px_0_#18181b] cursor-pointer"
            >
              Controls & Visuals
            </button>
            <button
              onClick={() => {
                setPaused(false);
                handleRematch();
              }}
              className="w-full min-h-[44px] py-2.5 bg-white hover:bg-zinc-100 border-2 border-zinc-900 text-zinc-900 font-bold text-sm rounded-2xl flex items-center justify-center gap-2 shadow-[0_3px_0_#18181b] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Restart Match</span>
            </button>
            <button
              onClick={onExitToLauncher}
              className="w-full min-h-[44px] py-2.5 bg-rose-500 hover:bg-rose-400 border-2 border-zinc-900 text-white font-bold text-sm rounded-2xl shadow-[0_3px_0_#18181b] cursor-pointer"
            >
              Back to Party Menu
            </button>
          </div>
        </div>
      )}

      {roundResult && matchWinnerIdx !== null && (
        <CelebrationPodium
          badgeText={
            cupProgress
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
              : `${profiles[matchWinnerIdx].color.label} Wins ${gameMeta.title}!`
          }
          subtitle={roundResult.reason}
          standings={roundResult.entries.map((entry) => ({
            playerIndex: entry.playerIndex,
            label:
              match.teamMode && match.playerCount === 4
                ? `${profiles[entry.playerIndex].color.label} ${entry.playerIndex === 0 || entry.playerIndex === 2 ? '🔵' : '🔴'}`
                : profiles[entry.playerIndex].color.label,
            hex: profiles[entry.playerIndex].color.hex,
            score: entry.roundScore,
            isWinner: roundResult.winnerIndices.includes(entry.playerIndex),
          }))}
          actions={
            cupProgress && onTournamentGameComplete ? (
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
        <div className="fixed inset-0 z-40 bg-zinc-950/60 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border-[3px] border-zinc-900 rounded-3xl p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto shadow-[0_8px_0_#18181b] text-zinc-900 animate-pop-in">
            <div className="text-center space-y-2 flex flex-col items-center">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl p-1 bg-[#F6F2E9] border-2 border-zinc-900 shadow">
                <GameCoverArt game={gameMeta} />
              </div>
              <div className="flex items-center justify-center gap-2 text-amber-700 text-xs font-mono font-bold">
                <Crown className="w-4 h-4 text-amber-500 animate-crown-bounce" />
                <span>{roundResult.isCoopWin ? 'Co-op Victory!' : `Round ${roundNumber} Complete`}</span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900">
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
                    className={`flex items-center justify-between px-4 py-2.5 rounded-2xl border-2 border-zinc-900 ${
                      isWinner
                        ? 'bg-amber-200 shadow-[0_3px_0_#18181b]'
                        : 'bg-[#F6F2E9]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-xs font-bold text-zinc-600">#{entry.placement}</span>
                      <span
                        className="px-2 py-0.5 rounded-md border border-zinc-900 font-bold text-xs text-zinc-950"
                        style={{ backgroundColor: prof.color.hex }}
                      >
                        {prof.color.label}
                      </span>
                      <span className="text-xs font-medium text-zinc-800">{entry.statText}</span>
                    </div>
                    <div className="font-mono text-sm text-amber-600">
                      {'★'.repeat(roundWins[entry.playerIndex] ?? 0)}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                onClick={handleNextRound}
                className="flex-1 min-h-[44px] py-2.5 bg-amber-300 hover:bg-amber-200 text-zinc-950 font-display font-bold text-base rounded-2xl border-2 border-zinc-900 shadow-[0_4px_0_#18181b] cursor-pointer"
              >
                Next Round
              </button>
              <button
                onClick={onExitToLauncher}
                className="px-4 min-h-[44px] py-2.5 bg-white hover:bg-zinc-100 border-2 border-zinc-900 text-zinc-900 text-sm font-bold rounded-2xl shadow-[0_4px_0_#18181b] cursor-pointer"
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
