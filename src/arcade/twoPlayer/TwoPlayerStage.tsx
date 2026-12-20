import React, { useCallback, useEffect, useState } from 'react';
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
import { TwoPlayerGameId, TwoPlayerOpponentMode } from '../types';
import { TWO_PLAYER_GAMES } from './twoPlayerCatalog';
import { TwoPlayerCoverArt } from './TwoPlayerCoverArt';
import { AirHockey2P } from './games/AirHockey2P';
import { Basketball2P } from './games/Basketball2P';
import { Bowling2P } from './games/Bowling2P';
import { Chess2P } from './games/Chess2P';
import { PokeStack2D } from './games/PokeStack2D';
import { HeroStack2D } from './games/HeroStack2D';
import { BlockBlast2D } from './games/BlockBlast2D';
import { BlockDrop2D, DinoSprint2D, FlappyRace2D, FruitSlice2D } from './games/CreativePack2D';
import { ConnectFour2P } from './games/ConnectFour2P';
import { FingerJoust2P } from './games/FingerJoust2P';
import { SlapHands2P } from './games/SlapHands2P';
import { TicTacToe2P } from './games/TicTacToe2P';
import { TugOfWar2P } from './games/TugOfWar2P';
import { TowerStack2P } from './games/bonus/ArcadeActionPack';
import { Battleship2P, Checkers2P, MemoryMatch2P, Reversi2P } from './games/bonus/BoardDuelPack';
import {
  ColorTap2P,
  MathSprint2P,
  ReactionDuel2P,
  RpsDuel2P,
  SimonEcho2P,
  WhackMole2P,
} from './games/bonus/ReflexDuelPack';
import { BombSweeper2P, ChainPop2P, PianoClash2P, WordBlitz2P } from './games/bonus/TwoPlayer2DNewPack';
import { InkFortress2P, OrbitDuel2P, PolarityClash2P, SandTunnels2P, TetherCut2P } from './games/bonus/UniqueDuelsPackA';
import { CrownBid2P, PaperCut2P, PipePanic2P, PrismChess2P, ShadowHeist2P } from './games/bonus/UniqueDuelsPackB';
import { BeatSafe2P, FuseRace2P, SeesawDuel2P, SonarSubs2P, WindRegatta2P } from './games/bonus/UniqueDuelsPackC';
import { AlchemyDuel2P, GrappleClimb2P, HexSpread2P, PortalRally2P, SliceMaster2P } from './games/bonus/UniqueDuelsPackD';
import {
  BalloonPop3D,
  BrickBreaker3D,
  BumperDrag3D,
  GravityDuel3D,
  LaserMaze3D,
  PaintDuel3D,
  SpaceDuel3D,
  SwordDuel3D,
} from './three3d/TwoPlayer3DConvertPackA';
import {
  BombVolley3D,
  RoadCross3D,
  SnakesDuel3D,
  TankDuel3D,
} from './three3d/TwoPlayer3DAction';
import {
  CannonAngle3D,
  HookGrab3D,
} from './three3d/TwoPlayer3DNewPackC';
import {
  Dodgeball3D,
  IceCurling3D,
  KartDrift3D,
  LaserTag3D,
  SkyTiles3D,
  TronCycles3D,
  TurretClash3D,
} from './three3d/TwoPlayer3DNewPackA';
import {
  BoatRace3D,
  CrownDash3D,
  MagnetPuck3D,
  MarbleKnockout3D,
  MeteorArena3D,
  PinballDuel3D,
  PirateCannons3D,
} from './three3d/TwoPlayer3DNewPackB';
import {
  HockeyFlick3D,
  MiniGolf3D,
  PenaltyKicks3D,
  PingPong3D,
  PoolDuel3D,
  RocketSoccer3D,
  Volleyball3D,
} from './three3d/TwoPlayer3DSportsA';
import {
  Archery3D,
  Carrom3D,
  KnifeHit3D,
  NeonDarts3D,
  SpinnerWar3D,
  SumoRing3D,
} from './three3d/TwoPlayer3DSportsB';

interface TwoPlayerStageProps {
  gameId: TwoPlayerGameId;
  initialOpponentMode: TwoPlayerOpponentMode;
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
  onToggleMute: () => void;
  onSelectAnotherGame: (id: TwoPlayerGameId) => void;
  onExit: () => void;
}

export const TwoPlayerStage: React.FC<TwoPlayerStageProps> = ({
  gameId,
  initialOpponentMode,
  flipTopDefault,
  muted,
  audio,
  cupProgress,
  onTournamentGameComplete,
  onToggleMute,
  onSelectAnotherGame,
  onExit,
}) => {
  const game = TWO_PLAYER_GAMES.find((g) => g.id === gameId) ?? TWO_PLAYER_GAMES[0];
  const [opponentMode, setOpponentMode] = useState<TwoPlayerOpponentMode>(initialOpponentMode);
  const [flipTop, setFlipTop] = useState<boolean>(flipTopDefault);
  const [roundKey, setRoundKey] = useState(1);
  const [scores, setScores] = useState({ p1: 0, p2: 0, hint: game.winTarget });
  const [matchResult, setMatchResult] = useState<{
    winner: 1 | 2 | 'draw';
    reason: string;
    p1Score: number;
    p2Score: number;
  } | null>(null);
  const [showRules, setShowRules] = useState(false);

  useEffect(() => {
    setRoundKey((k) => k + 1);
    setMatchResult(null);
    setScores({ p1: 0, p2: 0, hint: game.winTarget });
    audio.unlock();
    audio.setTheme('lobby', false);
  }, [gameId, game.winTarget, audio]);

  const handleScoreChange = useCallback(
    (p1: number, p2: number, statusHint?: string) => {
      setScores((prev) => ({
        p1,
        p2,
        hint: statusHint ?? prev.hint,
      }));
    },
    [],
  );

  const handleGameOver = useCallback(
    (winner: 1 | 2 | 'draw', reason: string, p1Score: number, p2Score: number) => {
      setMatchResult({ winner, reason, p1Score, p2Score });
    },
    [],
  );

  const handleRestart = () => {
    audio.playUiClick();
    setMatchResult(null);
    setScores({ p1: 0, p2: 0, hint: game.winTarget });
    setRoundKey((k) => k + 1);
  };

  const handleNextRandom = () => {
    audio.playUiClick();
    const others = TWO_PLAYER_GAMES.filter((g) => g.id !== game.id);
    const pick = others[Math.floor(Math.random() * others.length)];
    onSelectAnotherGame(pick.id);
  };

  const renderGame = () => {
    const props = {
      mode: opponentMode,
      flipTopPlayer: flipTop,
      audio,
      roundKey,
      onScoreChange: handleScoreChange,
      onGameOver: handleGameOver,
    };

    switch (game.id) {
      case 'ping_pong':
        return <PingPong3D {...props} />;
      case 'air_hockey':
        return <AirHockey2P {...props} />;
      case 'tug_of_war':
        return <TugOfWar2P {...props} />;
      case 'chess':
        return <Chess2P {...props} />;
      case 'tic_tac_toe':
        return <TicTacToe2P {...props} />;
      case 'connect_four':
        return <ConnectFour2P {...props} />;
      case 'spinner_war':
        return <SpinnerWar3D {...props} />;
      case 'sumo_ring':
        return <SumoRing3D {...props} />;
      case 'snakes_duel':
        return <SnakesDuel3D {...props} />;
      case 'pool_duel':
        return <PoolDuel3D {...props} />;
      case 'penalty_kicks':
        return <PenaltyKicks3D {...props} />;
      case 'sword_duel':
        return <SwordDuel3D {...props} />;
      case 'mini_golf':
        return <MiniGolf3D {...props} />;
      case 'knife_hit':
        return <KnifeHit3D {...props} />;
      case 'slap_hands':
        return <SlapHands2P {...props} />;
      case 'basketball_2p':
        return <Basketball2P {...props} />;
      case 'tank_duel_2p':
        return <TankDuel3D {...props} />;
      case 'bowling_2p':
        return <Bowling2P {...props} />;
      case 'neon_darts':
        return <NeonDarts3D {...props} />;
      case 'finger_joust':
        return <FingerJoust2P {...props} />;
      case 'checkers_2p':
        return <Checkers2P {...props} />;
      case 'reversi_2p':
        return <Reversi2P {...props} />;
      case 'memory_match_2p':
        return <MemoryMatch2P {...props} />;
      case 'battleship_2p':
        return <Battleship2P {...props} />;
      case 'reaction_duel_2p':
        return <ReactionDuel2P {...props} />;
      case 'math_sprint_2p':
        return <MathSprint2P {...props} />;
      case 'color_tap_2p':
        return <ColorTap2P {...props} />;
      case 'rps_duel_2p':
        return <RpsDuel2P {...props} />;
      case 'whack_mole_2p':
        return <WhackMole2P {...props} />;
      case 'simon_echo_2p':
        return <SimonEcho2P {...props} />;
      case 'hockey_flick_2p':
        return <HockeyFlick3D {...props} />;
      case 'volleyball_2p':
        return <Volleyball3D {...props} />;
      case 'carrom_2p':
        return <Carrom3D {...props} />;
      case 'archery_2p':
        return <Archery3D {...props} />;
      case 'balloon_pop_2p':
        return <BalloonPop3D {...props} />;
      case 'brick_breaker_2p':
        return <BrickBreaker3D {...props} />;
      case 'space_duel_2p':
        return <SpaceDuel3D {...props} />;
      case 'road_cross_2p':
        return <RoadCross3D {...props} />;
      case 'tower_stack_2p':
        return <TowerStack2P {...props} />;
      case 'bumper_drag_2p':
        return <BumperDrag3D {...props} />;
      case 'laser_maze_2p':
        return <LaserMaze3D {...props} />;
      case 'gravity_duel_2p':
        return <GravityDuel3D {...props} />;
      case 'rocket_soccer_2p':
        return <RocketSoccer3D {...props} />;
      case 'bomb_volley_2p':
        return <BombVolley3D {...props} />;
      case 'paint_duel_2p':
        return <PaintDuel3D {...props} />;
      case 'kart_drift_2p':
        return <KartDrift3D {...props} />;
      case 'tron_cycles_2p':
        return <TronCycles3D {...props} />;
      case 'dodgeball_2p':
        return <Dodgeball3D {...props} />;
      case 'ice_curling_2p':
        return <IceCurling3D {...props} />;
      case 'sky_tiles_2p':
        return <SkyTiles3D {...props} />;
      case 'turret_clash_2p':
        return <TurretClash3D {...props} />;
      case 'laser_tag_2p':
        return <LaserTag3D {...props} />;
      case 'crown_dash_2p':
        return <CrownDash3D {...props} />;
      case 'pirate_cannons_2p':
        return <PirateCannons3D {...props} />;
      case 'meteor_arena_2p':
        return <MeteorArena3D {...props} />;
      case 'pinball_duel_2p':
        return <PinballDuel3D {...props} />;
      case 'magnet_puck_2p':
        return <MagnetPuck3D {...props} />;
      case 'marble_knockout_2p':
        return <MarbleKnockout3D {...props} />;
      case 'boat_race_2p':
        return <BoatRace3D {...props} />;
      case 'chain_pop_2p':
        return <ChainPop2P {...props} />;
      case 'word_blitz_2p':
        return <WordBlitz2P {...props} />;
      case 'hook_grab_2p':
        return <HookGrab3D {...props} />;
      case 'piano_clash_2p':
        return <PianoClash2P {...props} />;
      case 'bomb_sweeper_2p':
        return <BombSweeper2P {...props} />;
      case 'cannon_angle_2p':
        return <CannonAngle3D {...props} />;
      case 'poke_stack_2p':
        return <PokeStack2D {...props} />;
      case 'mlbb_stack_2p':
        return <HeroStack2D {...props} />;
      case 'fruit_slice_2p':
        return <FruitSlice2D {...props} />;
      case 'dino_sprint_2p':
        return <DinoSprint2D {...props} />;
      case 'block_drop_2p':
        return <BlockDrop2D {...props} />;
      case 'flappy_race_2p':
        return <FlappyRace2D {...props} />;
      case 'block_blast_2p':
        return <BlockBlast2D {...props} />;
      case 'shadow_draw_2p':
        return <InkFortress2P {...props} />;
      case 'gravity_sling_2p':
        return <OrbitDuel2P {...props} />;
      case 'sand_dig_2p':
        return <SandTunnels2P {...props} />;
      case 'rope_cut_2p':
        return <TetherCut2P {...props} />;
      case 'magnet_maze_2p':
        return <PolarityClash2P {...props} />;
      case 'blind_spy_2p':
        return <ShadowHeist2P {...props} />;
      case 'laser_prism_2p':
        return <PrismChess2P {...props} />;
      case 'pipe_panic_2p':
        return <PipePanic2P {...props} />;
      case 'territory_slice_2p':
        return <PaperCut2P {...props} />;
      case 'auction_bluff_2p':
        return <CrownBid2P {...props} />;
      case 'wind_sail_2p':
        return <WindRegatta2P {...props} />;
      case 'balance_scale_2p':
        return <SeesawDuel2P {...props} />;
      case 'sonar_sub_2p':
        return <SonarSubs2P {...props} />;
      case 'sound_lock_2p':
        return <BeatSafe2P {...props} />;
      case 'chain_domino_2p':
        return <FuseRace2P {...props} />;
      case 'hex_conquer_2p':
        return <HexSpread2P {...props} />;
      case 'portal_pong_2p':
        return <PortalRally2P {...props} />;
      case 'clock_slice_2p':
        return <SliceMaster2P {...props} />;
      case 'tether_climb_2p':
        return <GrappleClimb2P {...props} />;
      case 'color_mix_2p':
        return <AlchemyDuel2P {...props} />;
    }
  };

  return (
    <div className="fixed inset-0 flex flex-col bg-[#222E3C] text-white overflow-hidden pt-safe pb-safe">
      {/* Clean Minimalist Blue vs Red Split Header — compact for shared portrait phones */}
      <header className="shrink-0 bg-[#17202B] text-white border-b-[3px] border-zinc-950 px-1.5 sm:px-5 py-1.5 sm:py-2 flex items-center justify-between gap-1 sm:gap-2 z-20">
        <div className="flex items-center gap-1 sm:gap-2 min-w-0">
          <button
            onClick={() => {
              audio.playUiClick();
              onExit();
            }}
            className="px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-xl bg-white hover:bg-amber-200 text-zinc-950 border-[2px] sm:border-[2.5px] border-zinc-950 text-xs font-display font-bold flex items-center gap-1 shadow-[0_2px_0_#111111] sm:shadow-[0_3px_0_#111111] active:translate-y-0.5 cursor-pointer shrink-0"
            aria-label="Back to Menu"
          >
            <ChevronLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Menu</span>
          </button>

          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg border-2 border-white overflow-hidden shrink-0 hidden sm:block bg-white">
              <TwoPlayerCoverArt game={game} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                {cupProgress && (
                  <span className="px-1 py-0.5 rounded-md bg-[#FFC107] text-zinc-950 font-mono text-[9px] sm:text-[10px] font-bold border border-zinc-950 shrink-0">
                    {cupProgress.current}/{cupProgress.total}
                  </span>
                )}
                <h1 className="font-display text-xs sm:text-xl font-bold leading-none truncate text-white max-w-[82px] xs:max-w-[110px] sm:max-w-none">
                  {game.title}
                </h1>
              </div>
              <div className="hidden sm:block text-[11px] font-mono text-slate-300 truncate">
                {scores.hint}
              </div>
            </div>
          </div>
        </div>

        {/* Iconic JindoBlu Blue vs Red Score Pill */}
        <div className="flex items-center rounded-xl overflow-hidden border-[2px] sm:border-[2.5px] border-zinc-950 shadow-[0_2px_0_#111111] sm:shadow-[0_3px_0_#111111] shrink-0">
          <div className="px-2 sm:px-3 py-0.5 sm:py-1 bg-[#29B6F6] text-zinc-950 font-display font-bold text-[11px] sm:text-sm tabular-nums flex items-center gap-1 sm:gap-1.5">
            <span className="hidden sm:inline">P1</span>
            <span className="text-sm sm:text-base">{scores.p1}</span>
          </div>
          <div className="px-1.5 sm:px-2 py-0.5 sm:py-1 bg-[#111822] text-slate-300 font-display font-bold text-[10px] sm:text-[11px]">
            :
          </div>
          <div className="px-2 sm:px-3 py-0.5 sm:py-1 bg-[#FF3B30] text-white font-display font-bold text-[11px] sm:text-sm tabular-nums flex items-center gap-1 sm:gap-1.5">
            <span className="text-sm sm:text-base">{scores.p2}</span>
            <span className="hidden sm:inline">{opponentMode === 'vs_cpu' ? 'CPU' : 'P2'}</span>
          </div>
        </div>

        {/* Mode, Flip & Utility Actions */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            onClick={() => {
              audio.playUiClick();
              setOpponentMode((m) => (m === 'local_2p' ? 'vs_cpu' : 'local_2p'));
              setRoundKey((k) => k + 1);
              setMatchResult(null);
            }}
            title={opponentMode === 'local_2p' ? 'Switch to vs CPU Bot' : 'Switch to 2P Face-to-Face'}
            className="px-1.5 sm:px-2.5 py-1 sm:py-1.5 rounded-xl bg-white hover:bg-amber-100 text-zinc-950 border-[2px] sm:border-[2.5px] border-zinc-950 text-xs font-display font-bold flex items-center gap-1 shadow-[0_2px_0_#111111] sm:shadow-[0_3px_0_#111111] cursor-pointer"
          >
            {opponentMode === 'local_2p' ? (
              <>
                <Users className="w-3.5 h-3.5 text-[#2979FF]" />
                <span className="hidden md:inline">2P</span>
              </>
            ) : (
              <>
                <Bot className="w-3.5 h-3.5 text-[#FF3B30]" />
                <span className="hidden md:inline">CPU</span>
              </>
            )}
          </button>

          {opponentMode === 'local_2p' && (
            <button
              onClick={() => {
                audio.playUiClick();
                setFlipTop((v) => !v);
              }}
              title="Flip Top Player Controls 180°"
              className={`p-1 sm:p-1.5 rounded-xl border-[2px] sm:border-[2.5px] border-zinc-950 shadow-[0_2px_0_#111111] sm:shadow-[0_3px_0_#111111] cursor-pointer ${
                flipTop ? 'bg-[#FFC107] text-zinc-950' : 'bg-white text-zinc-950'
              }`}
              aria-label="Flip Top Player Controls"
            >
              <FlipVertical2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          )}

          <button
            onClick={onToggleMute}
            className="p-1 sm:p-1.5 rounded-xl bg-white hover:bg-zinc-100 text-zinc-950 border-[2px] sm:border-[2.5px] border-zinc-950 shadow-[0_2px_0_#111111] sm:shadow-[0_3px_0_#111111] cursor-pointer"
            aria-label="Toggle Mute"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#FF3B30]" /> : <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-zinc-950" />}
          </button>

          <FullscreenButton compact />

          <button
            onClick={() => setShowRules(true)}
            className="p-1 sm:p-1.5 rounded-xl bg-white hover:bg-zinc-100 text-zinc-950 border-[2px] sm:border-[2.5px] border-zinc-950 shadow-[0_2px_0_#111111] sm:shadow-[0_3px_0_#111111] cursor-pointer"
            aria-label="Game Rules"
          >
            <HelpCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-zinc-950" />
          </button>

          <button
            onClick={handleRestart}
            className="p-1 sm:p-1.5 rounded-xl bg-[#FFC107] hover:bg-amber-300 text-zinc-950 border-[2px] sm:border-[2.5px] border-zinc-950 shadow-[0_2px_0_#111111] sm:shadow-[0_3px_0_#111111] cursor-pointer"
            aria-label="Restart Match"
          >
            <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-zinc-950" />
          </button>
        </div>
      </header>

      {/* Main Tabletop Game Surface */}
      <main
        className={`flex-1 min-h-0 relative overflow-hidden flex items-center justify-center ${
          game.id === 'poke_stack_2p' ||
          game.id === 'mlbb_stack_2p' ||
          game.id === 'fruit_slice_2p' ||
          game.id === 'dino_sprint_2p' ||
          game.id === 'block_drop_2p' ||
          game.id === 'flappy_race_2p' ||
          game.id === 'block_blast_2p'
            ? 'p-0'
            : 'p-0.5 sm:p-1.5'
        }`}
      >
        {renderGame()}
      </main>

      {/* Rules Modal */}
      {showRules && (
        <div className="fixed inset-0 z-50 bg-zinc-950/60 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white text-zinc-950 border-[3px] border-zinc-900 rounded-3xl shadow-[0_8px_0_#18181b] overflow-hidden">
            <div className="px-5 py-4 bg-[#F6F2E9] border-b-2 border-zinc-900 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl border-2 border-zinc-900 overflow-hidden shrink-0">
                  <TwoPlayerCoverArt game={game} />
                </div>
                <div>
                  <h2 className="font-display text-2xl font-bold leading-none">{game.title}</h2>
                  <p className="text-xs font-mono text-zinc-600 mt-1">
                    {game.controlStyle} · {game.winTarget}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowRules(false)}
                className="p-2 rounded-xl bg-white border-2 border-zinc-900 cursor-pointer"
                aria-label="Close Rules"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-2.5 text-sm text-zinc-700 leading-relaxed">
              {game.howToPlay.map((step, i) => (
                <p key={i}>
                  <strong className="text-zinc-950">{i + 1}.</strong> {step}
                </p>
              ))}
            </div>
            <div className="px-5 py-3.5 bg-[#F6F2E9] border-t-2 border-zinc-900 flex justify-end">
              <button
                onClick={() => setShowRules(false)}
                className="px-5 py-2 rounded-xl bg-sky-400 hover:bg-sky-300 text-zinc-950 font-display font-bold border-2 border-zinc-900 shadow-[0_3px_0_#18181b] cursor-pointer"
              >
                Got It
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Match Winner Animated Podium Overlay */}
      {matchResult && (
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
