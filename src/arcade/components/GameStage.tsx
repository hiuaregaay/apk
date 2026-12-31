import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Coins, Crown, Pause, Play, RotateCcw, Trophy, Volume2, VolumeX } from 'lucide-react';
import { ArcadeAudio } from '../audio/ArcadeAudio';
import { GAMES_CATALOG } from '../data/gamesCatalog';
import { SharedCamera } from '../engine/camera';
import { Particle25DSystem } from '../engine/canvas25d';
import { ArcadeGameInstance, GameContext } from '../engine/gameInterface';
import { InputManager } from '../engine/inputManager';
import {
  IceCreamBumpersGame,
  LavaTilesGame,
  StickmanSoccerGame,
  TempleRelicsGame,
} from '../games/rebuilt/StickmanPartyPackA';
import {
  BombHotPotatoGame,
  CrownStadiumGame,
  PaintSplashTurfGame,
  TankDuelArenaGame,
} from '../games/rebuilt/StickmanPartyPackB';
import { BoulderCanyonGame, CannonRaftGame } from '../games/rebuilt/StickmanPartyPackC';
import { JumpRopeRingGame, QuickDrawGame } from '../games/rebuilt/StickmanTapArenas';
import { BombPanicGame } from '../games/BombPanicGame';
import { BugBashGame } from '../games/BugBashGame';
import { CoinRushGame } from '../games/CoinRushGame';
import { ColorRushGame } from '../games/ColorRushGame';
import { CrownCaptureGame } from '../games/CrownCaptureGame';
import { CrystalHeistGame } from '../games/CrystalHeistGame';
import { GhostGrabGame } from '../games/GhostGrabGame';
import { GravityChaosGame } from '../games/GravityChaosGame';
import { HexDropGame } from '../games/HexDropGame';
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
import { isPartyGame3D } from '../games/three3d/Party3DBase';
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
import { CelebrationPodium, PodiumRewardEntry } from './CelebrationPodium';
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
  botIndices?: number[];
  dailyProgress?: { streak: number; completed: boolean };
  dailyRewardSummary?: { headline: string; subline: string; rewardEntry?: PodiumRewardEntry } | null;
  onStandaloneMatchComplete?: (result: RoundResult) => void;
  onToggleMute: () => void;
  onOpenSettings: () => void;
  onExitToLauncher: () => void;
}

const NATIVE_TEAM_PARTY_GAMES = new Set<GameId>([]);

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
    case 'stickman_soccer':
      return new StickmanSoccerGame(ctx);
    case 'lava_tiles':
      return new LavaTilesGame(ctx);
    case 'temple_relics':
      return new TempleRelicsGame(ctx);
    case 'ice_cream_bumpers':
      return new IceCreamBumpersGame(ctx);
    case 'paint_splash_turf':
      return new PaintSplashTurfGame(ctx);
    case 'bomb_hot_potato':
      return new BombHotPotatoGame(ctx);
    case 'tank_duel_arena':
      return new TankDuelArenaGame(ctx);
    case 'crown_stadium':
      return new CrownStadiumGame(ctx);
    case 'cannon_raft':
      return new CannonRaftGame(ctx);
    case 'boulder_canyon':
      return new BoulderCanyonGame(ctx);
    case 'quick_draw':
      return new QuickDrawGame(ctx);
    case 'ring_hop':
      return new JumpRopeRingGame(ctx);
    case 'bomb_panic':
      return new BombPanicGame(ctx);
    case 'bug_bash':
      return new BugBashGame(ctx);
    case 'coin_rush':
      return new CoinRushGame(ctx);
    case 'color_rush':
      return new ColorRushGame(ctx);
    case 'crown_capture':
      return new CrownCaptureGame(ctx);
    case 'crystal_heist':
      return new CrystalHeistGame(ctx);
    case 'ghost_grab':
      return new GhostGrabGame(ctx);
    case 'gravity_chaos':
      return new GravityChaosGame(ctx);
    case 'hex_drop':
      return new HexDropGame(ctx);
    case 'hot_potato':
      return new HotPotatoGame(ctx);
    case 'laser_tag':
      return new LaserTagGame(ctx);
    case 'lava_laps':
      return new LavaLapsGame(ctx);
    case 'magnet_mayhem':
      return new MagnetMayhemGame(ctx);
    case 'meteor_dodge':
      return new MeteorDodgeGame(ctx);
    case 'pizza_panic':
      return new PizzaPanicGame(ctx);
    case 'slimeball_scramble':
      return new SlimeballScrambleGame(ctx);
    case 'tiny_tank_tactics':
      return new TinyTankTacticsGame(ctx);
    case 'treasure_trouble':
      return new TreasureTroubleGame(ctx);
    case 'wacky_workshop':
      return new WackyWorkshopGame(ctx);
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
  botIndices,
  dailyProgress,
  dailyRewardSummary,
  onStandaloneMatchComplete,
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
  const [showGo, setShowGo] = useState(false);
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
  const effectiveBots = botIndices ?? adventureProgress?.botIndices ?? [];
  const botIndicesRef = useRef<number[]>(effectiveBots);
  botIndicesRef.current = effectiveBots;
  const botSet = new Set(effectiveBots);

  useEffect(() => {
    particlesRef.current?.setBudget(arcadeSettings.graphicsQuality);
  }, [arcadeSettings.graphicsQuality]);

  // Video-matched 3-2-1-GO! countdown per round (500ms cadence, input strictly locked until GO!)
  useEffect(() => {
    setCountdown(3);
    setShowGo(false);
    inputRef.current?.clearAll();
    audio.unlock();
    audio.setTheme(match.gameId, true);
    audio.playCountdownTick(3);
    let goTimeout: number | null = null;
    const id = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          inputRef.current?.clearAll();
          audio.playCountdownGo();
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
  }, [roundNumber, match.gameId, audio]);

  // Block keyboard inputs during countdown so no player can move early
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

  // Auto-advance Adventure mini-game results smoothly back to the board without forcing a click
  useEffect(() => {
    if (matchWinnerIdx === null || !roundResult || !adventureProgress || !onAdventureGameComplete) {
      return;
    }
    const id = window.setTimeout(() => {
      audio.playCoin();
      const r = roundResult;
      setRoundResult(null);
      onAdventureGameComplete(r);
    }, 2400);
    return () => window.clearTimeout(id);
  }, [matchWinnerIdx, roundResult, adventureProgress, onAdventureGameComplete, audio]);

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

    const game2D = createGameInstance(match.gameId, gameCtx);
    const ctx2d = canvas ? canvas.getContext('2d') : null;
    if (!canvas || !ctx2d || !game2D) return;

    camera.reset(game2D.worldWidth / 2, game2D.worldHeight / 2, 1);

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
          q === 'low'
            ? 1
            : q === 'medium'
              ? Math.min(rawDpr, isCoarse ? 1.5 : 1.5)
              : Math.min(rawDpr, isCoarse ? 1.75 : 2);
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
    const prevScores = profiles.map(() => 0);
    const prevAlive = profiles.map(() => true);
    let scoreCombo = 0;
    let lastScoreAt = 0;
    const prevBotAct1 = [false, false, false, false];
    const prevBotAct2 = [false, false, false, false];
    let frameId = 0;
    let disposed = false;

    const pulseStageShake = (heavy = false) => {
      if (!arcadeSettingsRef.current.screenShake || !stageEl) return;
      camera.addShake(heavy ? 18 : 10, true);
      stageEl.classList.remove('animate-clash-shake');
      // Force reflow so rapid consecutive hits replay cleanly
      void stageEl.offsetWidth;
      stageEl.classList.add('animate-clash-shake');
    };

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

      if (!pausedRef.current && countdownRef.current === 0 && !roundResultRef.current) {
        if (!camera.consumeHitStop(dt)) {
          const inputs = sampleWithBots(dt);
          game2D.update(dt, inputs, stageW, stageH);

          const rawOver = game2D.isRoundOver();
          if (rawOver) {
            const over = withTeamRoundResult(rawOver, match.gameId, match.teamMode, match.playerCount);
            audio.playImpactCrunch(true);
            audio.playVictory();
            pulseStageShake(true);
            const nextWins = [...roundWins];
            over.winnerIndices.forEach((wi) => {
              nextWins[wi] = (nextWins[wi] ?? 0) + 1;
            });
            setRoundWins(nextWins);
            const champ = nextWins.findIndex((w) => w >= match.roundsToWin);
            if (champ !== -1) {
              setMatchWinnerIdx(champ);
              if (!adventureProgress && !onTournamentGameComplete) {
                onStandaloneMatchComplete?.(over);
              }
            }
            setRoundResult(over);
            setHud(withTeamHud(game2D.getHudSnapshot(), match.teamMode, match.playerCount));
          } else {
            // Frame-accurate score/KO impact detection (zero 120ms delay!)
            const snapNow = game2D.getHudSnapshot();
            let scoredThisTick = false;
            let koThisTick = false;
            for (const hp of snapNow.players) {
              const prevS = prevScores[hp.index] ?? 0;
              const prevA = prevAlive[hp.index] ?? true;
              if (hp.score > prevS) scoredThisTick = true;
              if (prevA && !hp.alive) koThisTick = true;
              prevScores[hp.index] = hp.score;
              prevAlive[hp.index] = hp.alive;
            }
            if (koThisTick) {
              camera.triggerHitStop(0.055);
              audio.playImpactCrunch(true);
              pulseStageShake(true);
            } else if (scoredThisTick) {
              if (now - lastScoreAt < 1800) scoreCombo += 1;
              else scoreCombo = 0;
              lastScoreAt = now;
              audio.playScorePop(scoreCombo);
              pulseStageShake(false);
            }
          }
        }
      } else if (roundResultRef.current) {
        game2D.update(dt, input.sampleAll(), stageW, stageH);
      }

      ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx2d.imageSmoothingEnabled = true;
      ctx2d.lineJoin = 'round';
      ctx2d.lineCap = 'round';
      game2D.render(ctx2d, stageW, stageH);

      hudAccum += dt;
      if (hudAccum >= 0.1) {
        hudAccum = 0;
        const snap = withTeamHud(game2D.getHudSnapshot(), match.teamMode, match.playerCount);
        setHud(snap);
      }

      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      ro.disconnect();
      window.removeEventListener('resize', resize);
      game2D.dispose();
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
    <div className="fixed inset-0 bg-[#DCE8F3] tabletop-dots overflow-hidden select-none">
      {/* FULL-BLEED 100% VIEWPORT 2.5D TOP-DOWN ARENA */}
      <div ref={stageRef} className="absolute inset-0 w-full h-full">
        <canvas ref={canvasRef} className="block w-full h-full" />
      </div>

      {/* CRISP BOLD-INK WHITE SCOREBOARD AT TOP CENTER (keeps P3/P4 corners 100% clear) */}
      <div className="fixed top-2 sm:top-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1 pointer-events-none max-w-[92vw]">
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 px-3 py-1 rounded-full bg-white border-[3px] border-[#232A32] shadow-[0_3px_0_#232A32]">
          <span className="text-[11px] sm:text-xs font-display font-bold text-[#232A32] whitespace-nowrap truncate max-w-[110px] sm:max-w-[180px]">
            {gameMeta.title}
          </span>
          {hud.teamScores && (
            <span className="text-[11px] font-display font-bold px-2 py-0.5 rounded-full bg-[#EAF2FA] border-2 border-[#232A32] text-[#232A32]">
              <span className="text-[#1DA1E8]">{hud.teamScores[0]}</span>
              <span className="mx-1 text-slate-400">•</span>
              <span className="text-[#F25041]">{hud.teamScores[1]}</span>
            </span>
          )}
          <span
            className={`font-display font-bold text-xs sm:text-sm tabular-nums px-2 py-0.5 rounded-full border-2 border-[#232A32] ${
              hud.timeRemaining <= 10 ? 'bg-[#F25041] text-white animate-pulse' : 'bg-[#F5B422] text-[#232A32]'
            }`}
          >
            {Math.ceil(hud.timeRemaining)}s
          </span>
          <button
            onClick={onToggleMute}
            className="p-1 rounded-full bg-[#EAF2FA] hover:bg-slate-200 border-2 border-[#232A32] text-[#232A32] cursor-pointer"
            aria-label="Toggle Mute"
          >
            {arcadeSettings.muted ? (
              <VolumeX className="w-3.5 h-3.5 text-[#F25041]" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-[#232A32]" />
            )}
          </button>
          <FullscreenButton compact />
          <button
            onClick={handleOpenPause}
            className="p-1 rounded-full bg-[#58B847] hover:brightness-105 border-2 border-[#232A32] text-white cursor-pointer"
            aria-label="Pause Game"
          >
            <Pause className="w-3.5 h-3.5" />
          </button>
        </div>

        {(cupProgress || adventureProgress || dailyProgress) && (
          <div className="px-2.5 py-0.5 rounded-full bg-[#F5B422] border-2 border-[#232A32] text-[#232A32] font-display font-bold text-[10px] shadow-[0_2px_0_#232A32] flex items-center gap-1 whitespace-nowrap">
            {cupProgress && <span>CUP {cupProgress.current}/{cupProgress.total}</span>}
            {adventureProgress && (
              <>
                <Coins className="w-3 h-3" />
                <span>R{adventureProgress.round} · {adventureProgress.mapName}</span>
              </>
            )}
            {dailyProgress && (
              <>
                <Crown className="w-3 h-3" />
                <span>
                  DAILY CHALLENGE · {dailyProgress.streak}D STREAK
                  {dailyProgress.completed ? ' · CLAIMED' : ' · WIN FOR CROWN'}
                </span>
              </>
            )}
          </div>
        )}

        {hud.bannerText && (
          <div className="px-4 py-1 rounded-full bg-[#F5B422] border-[3px] border-[#232A32] text-[#232A32] font-display font-bold text-xs tracking-wider animate-stamp-pop whitespace-nowrap shadow-[0_3px_0_#232A32]">
            {hud.bannerText}
          </div>
        )}
      </div>

      {/* TRANSPARENT FLOATING CORNER JOYSTICKS (directly over the live arena!) */}
      {p1 && inputRef.current && (
        <div className="fixed bottom-3 left-3 sm:bottom-4 sm:left-4 z-20 pointer-events-none">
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
            isBot={botSet.has(p1.index)}
          />
        </div>
      )}

      {p2 && inputRef.current && (
        <div className="fixed bottom-3 right-3 sm:bottom-4 sm:right-4 z-20 pointer-events-none">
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
            isBot={botSet.has(p2.index)}
          />
        </div>
      )}

      {p3 && inputRef.current && (
        <div className="fixed top-14 right-3 sm:top-16 sm:right-4 z-20 pointer-events-none">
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

      {p3 && p4 && inputRef.current && (
        <div className="fixed top-14 left-3 sm:top-16 sm:left-4 z-20 pointer-events-none">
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

      {/* GLOBAL INTERFACE LAYER (Input-Locked Video Countdown, GO! Burst, Pause, Results/Victory) */}
      {countdown > 0 && !paused && !roundResult && (
        <div
          className="fixed inset-0 z-40 flex flex-col items-center justify-center p-4 pointer-events-auto touch-none bg-[#233747]/72 backdrop-blur-[1.5px] select-none"
          onPointerDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
        >
          <div className="mb-2 font-display font-bold text-white/75 text-xs sm:text-sm uppercase tracking-[0.2em]">
            {gameMeta.title} · Round {roundNumber}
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

      {showGo && countdown === 0 && !paused && !roundResult && (
        <div className="fixed inset-0 z-40 flex items-center justify-center pointer-events-none select-none">
          <div
            className="font-display font-bold text-[#FFE135] text-[96px] sm:text-[128px] leading-none animate-go-burst drop-shadow-[0_8px_0_#232A32]"
            style={{ WebkitTextStroke: '7px #232A32', paintOrder: 'stroke fill' }}
          >
            GO!
          </div>
        </div>
      )}

      {paused && !roundResult && (
        <div className="fixed inset-0 z-40 bg-[#232A32]/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="w-full max-w-xs landscape:max-w-sm bg-white border-[4px] border-[#232A32] rounded-[28px] p-6 short-landscape:p-4 space-y-3 short-landscape:space-y-2 text-center shadow-[0_8px_0_#232A32] text-[#232A32] animate-pop-in max-h-[92dvh] overflow-y-auto">
            <div>
              <div className="text-xs font-display font-bold uppercase text-[#1DA1E8]">
                {gameMeta.title} · Round {roundNumber}
              </div>
              <h2 className="font-display text-3xl short-landscape:text-2xl font-bold text-[#232A32]">Paused</h2>
            </div>
            <button
              onClick={() => setPaused(false)}
              className="w-full min-h-[48px] short-landscape:min-h-[42px] py-3 short-landscape:py-2 bg-[#58B847] hover:brightness-105 text-white font-display font-bold text-lg short-landscape:text-base rounded-2xl flex items-center justify-center gap-2 border-[3px] border-[#232A32] shadow-[0_4px_0_#232A32] active:translate-y-0.5 cursor-pointer"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>Resume</span>
            </button>
            <div className="grid grid-cols-1 short-landscape:grid-cols-2 gap-3 short-landscape:gap-2">
              <button
                onClick={onOpenSettings}
                className="w-full min-h-[44px] short-landscape:min-h-[40px] py-2.5 short-landscape:py-2 bg-[#F5B422] hover:brightness-105 border-[3px] border-[#232A32] text-[#232A32] font-display font-bold text-sm rounded-2xl shadow-[0_4px_0_#232A32] active:translate-y-0.5 cursor-pointer"
              >
                Controls & Visuals
              </button>
              <button
                onClick={() => {
                  setPaused(false);
                  handleRematch();
                }}
                className="w-full min-h-[44px] short-landscape:min-h-[40px] py-2.5 short-landscape:py-2 bg-[#EAF2FA] hover:bg-slate-200 border-[3px] border-[#232A32] text-[#232A32] font-display font-bold text-sm rounded-2xl flex items-center justify-center gap-2 shadow-[0_4px_0_#232A32] active:translate-y-0.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Restart Match</span>
              </button>
            </div>
            <button
              onClick={onExitToLauncher}
              className="w-full min-h-[44px] short-landscape:min-h-[40px] py-2.5 short-landscape:py-2 bg-[#F25041] hover:brightness-105 border-[3px] border-[#232A32] text-white font-display font-bold text-sm rounded-2xl shadow-[0_4px_0_#232A32] active:translate-y-0.5 cursor-pointer"
            >
              Back to Party Menu
            </button>
          </div>
        </div>
      )}

      {roundResult && matchWinnerIdx !== null && (
        <CelebrationPodium
          badgeText={
            dailyRewardSummary
              ? dailyRewardSummary.headline
              : adventureProgress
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
          subtitle={dailyRewardSummary ? dailyRewardSummary.subline : roundResult.reason}
          rewardEquipments={dailyRewardSummary?.rewardEntry ? [dailyRewardSummary.rewardEntry] : undefined}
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
                <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-display font-bold text-[#232A32]">
                  <span className="px-2.5 py-1 rounded-full bg-[#F5B422] border-2 border-[#232A32]">1st: +10 C + Item</span>
                  <span className="px-2.5 py-1 rounded-full bg-[#EAF2FA] border-2 border-[#232A32]">2nd: +6 C + Item</span>
                  <span className="px-2.5 py-1 rounded-full bg-amber-200 border-2 border-[#232A32]">3rd: +3 C</span>
                  <span className="px-2.5 py-1 rounded-full bg-white border-2 border-[#232A32]">4th: +1 C</span>
                </div>
                <button
                  onClick={() => {
                    audio.playCoin();
                    const r = roundResult;
                    setRoundResult(null);
                    onAdventureGameComplete(r);
                  }}
                  className="relative overflow-hidden w-full min-h-[48px] py-3.5 rounded-2xl bg-[#58B847] hover:brightness-105 text-white font-display font-bold text-lg border-[3px] border-[#232A32] shadow-[0_5px_0_#232A32] active:translate-y-0.5 cursor-pointer flex items-center justify-center gap-2"
                >
                  <Coins className="w-5 h-5" />
                  <span>Returning to Board...</span>
                  <span
                    className="pointer-events-none absolute bottom-0 left-0 right-0 h-1.5 bg-[#232A32]/25 origin-left"
                    style={{ animation: 'clashpop-shrink 2.4s linear forwards' }}
                  />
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
                className="w-full py-3.5 rounded-2xl bg-[#F5B422] hover:brightness-105 text-[#232A32] font-display font-bold text-lg border-[3px] border-[#232A32] shadow-[0_5px_0_#232A32] active:translate-y-0.5 cursor-pointer flex items-center justify-center gap-2"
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
                  className="flex-1 min-h-[44px] py-3 bg-[#1DA1E8] hover:brightness-105 text-white font-display font-bold text-base rounded-2xl border-[3px] border-[#232A32] shadow-[0_4px_0_#232A32] cursor-pointer"
                >
                  Play Rematch
                </button>
                <button
                  onClick={onExitToLauncher}
                  className="px-5 min-h-[44px] py-3 bg-white hover:bg-slate-50 border-[3px] border-[#232A32] text-[#232A32] text-sm font-display font-bold rounded-2xl shadow-[0_3px_0_#232A32] cursor-pointer"
                >
                  Party Menu
                </button>
              </div>
            )
          }
        />
      )}

      {roundResult && matchWinnerIdx === null && (
        <div className="fixed inset-0 z-40 bg-[#232A32]/50 backdrop-blur-[2px] flex items-center justify-center p-4 short-landscape:p-2">
          <div className="w-full max-w-md bg-white border-[4px] border-[#232A32] rounded-[28px] p-5 sm:p-6 short-landscape:p-3.5 space-y-4 short-landscape:space-y-2.5 max-h-[92dvh] overflow-y-auto shadow-[0_8px_0_#232A32] text-[#232A32] animate-pop-in">
            <div className="text-center space-y-2 short-landscape:space-y-1 flex flex-col items-center">
              <div className="w-14 h-14 sm:w-16 sm:h-16 short-landscape:w-11 short-landscape:h-11 rounded-2xl p-1 bg-[#EAF2FA] border-[3px] border-[#232A32] shadow-[0_4px_0_#232A32]">
                <GameCoverArt game={gameMeta} />
              </div>
              <div className="inline-flex items-center justify-center gap-2 px-3 py-0.5 rounded-full bg-[#FFF5D6] border-[2.5px] border-[#232A32] text-[#232A32] text-xs font-display font-bold">
                <Crown className="w-3.5 h-3.5 text-[#D97706] animate-crown-bounce" />
                <span>{roundResult.isCoopWin ? 'Co-op Victory!' : `Round ${roundNumber} Complete`}</span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl short-landscape:text-xl font-bold text-[#232A32]">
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
                    className={`flex items-center justify-between px-4 py-2.5 rounded-2xl border-[3px] border-[#232A32] ${
                      isWinner
                        ? 'bg-[#F5B422] shadow-[0_3px_0_#232A32]'
                        : 'bg-[#F7FAFD]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-xs font-bold text-slate-600">#{entry.placement}</span>
                      <span
                        className="px-2.5 py-0.5 rounded-full border-2 border-[#232A32] font-display font-bold text-xs"
                        style={{
                          backgroundColor: prof.color.hex,
                          color: entry.playerIndex === 3 ? '#232A32' : '#FFFFFF',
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
                className="flex-1 min-h-[48px] py-2.5 bg-[#58B847] hover:brightness-105 text-white font-display font-bold text-base rounded-2xl border-[3px] border-[#232A32] shadow-[0_4px_0_#232A32] active:translate-y-0.5 cursor-pointer"
              >
                Next Round
              </button>
              <button
                onClick={onExitToLauncher}
                className="px-4 min-h-[48px] py-2.5 bg-white hover:bg-slate-50 border-[3px] border-[#232A32] text-[#232A32] text-sm font-display font-bold rounded-2xl shadow-[0_4px_0_#232A32] active:translate-y-0.5 cursor-pointer"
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
