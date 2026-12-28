import React, { useMemo, useState } from 'react';
import {
  Bot,
  Compass,
  Crosshair,
  Dices,
  HelpCircle,
  Home,
  Play,
  RotateCcw,
  Settings,
  Shuffle,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { GAMES_CATALOG, PLAYER_COLORS } from '../data/gamesCatalog';
import { isPartyGame3D } from '../games/three3d/Party3DBase';
import { SOLO_GAMES, SoloGameId } from '../solo/soloCatalog';
import wheelDecisionsCover from '../../assets/images/wheel_decisions_cover_1798016547329.jpg';
import { isTwoPlayerGame3D } from '../twoPlayer/three3d/TwoPlayer3DRegistry';
import { TWO_PLAYER_GAMES } from '../twoPlayer/twoPlayerCatalog';
import { TwoPlayerCoverArt } from '../twoPlayer/TwoPlayerCoverArt';
import { NATIVE_MULTI_GAMES } from '../twoPlayer/TwoPlayerStage';
import {
  ArcadeSettings,
  GameCatalogEntry,
  GameCategory,
  GameId,
  TwoPlayerCatalogEntry,
  TwoPlayerCategory,
  TwoPlayerGameId,
  TwoPlayerOpponentMode,
} from '../types';
import { GameCoverArt } from './GameCoverArt';
import { FullscreenButton } from './FullscreenInstallControls';
import { StickmanIcon } from './StickmanBadge';

interface ArcadeLauncherProps {
  soloMode: boolean;
  onEnterSoloMode: () => void;
  onSelectSoloGame: (gameId: SoloGameId) => void;
  playerCount: 2 | 3 | 4;
  onChangePlayerCount: (cnt: 2 | 3 | 4) => void;
  twoPlayerOpponent: TwoPlayerOpponentMode;
  onChangeTwoPlayerOpponent: (mode: TwoPlayerOpponentMode) => void;
  arcadeSettings: ArcadeSettings;
  hasSavedAdventure?: boolean;
  savedAdventureLabel?: string;
  onOpenAdventure: () => void;
  onResumeAdventure: () => void;
  onToggleMute: () => void;
  onSelectTwoPlayerGame: (gameId: TwoPlayerGameId) => void;
  onSelectPartyGame: (gameId: GameId) => void;
  onStartPartyCup: (playerCount: 2 | 3 | 4, opponent?: TwoPlayerOpponentMode) => void;
  onBackToMenu: () => void;
  onOpenSettings: () => void;
  onOpenCredits: () => void;
}

const PARTY_CATEGORIES: GameCategory[] = ['All', 'Action', 'Party', 'Sports', 'Co-op', 'Racing'];
const DUEL_CATEGORIES: TwoPlayerCategory[] = [
  'All',
  'Sports & Physics',
  'Board & Strategy',
  'Reflex & Duel',
];

const BADGE_NUM_COLORS = ['#FF3B30', '#007AFF', '#34C759', '#FFCC00'];

export const ArcadeLauncher: React.FC<ArcadeLauncherProps> = ({
  soloMode,
  onEnterSoloMode,
  onSelectSoloGame,
  playerCount,
  onChangePlayerCount,
  twoPlayerOpponent,
  onChangeTwoPlayerOpponent,
  arcadeSettings,
  hasSavedAdventure = false,
  savedAdventureLabel,
  onOpenAdventure,
  onResumeAdventure,
  onToggleMute,
  onSelectTwoPlayerGame,
  onSelectPartyGame,
  onStartPartyCup,
  onBackToMenu,
  onOpenSettings,
  onOpenCredits,
}) => {
  const [partyCategory, setPartyCategory] = useState<GameCategory | 'Duels'>('All');
  const [duelCategory, setDuelCategory] = useState<TwoPlayerCategory | 'Party Arenas'>('All');
  const [guidePartyGame, setGuidePartyGame] = useState<GameCatalogEntry | null>(null);
  const [guideDuelGame, setGuideDuelGame] = useState<TwoPlayerCatalogEntry | null>(null);

  const isTwoPlayerMode = !soloMode && playerCount === 2;
  const totalGames = TWO_PLAYER_GAMES.length + GAMES_CATALOG.length;

  const filteredPartyGames = useMemo(() => {
    if (partyCategory === 'Duels') return [];
    if (partyCategory === 'All') return GAMES_CATALOG;
    return GAMES_CATALOG.filter((g) => g.category === partyCategory);
  }, [partyCategory]);

  const filteredDuelGames = useMemo(() => {
    if (duelCategory === 'Party Arenas') return [];
    if (duelCategory === 'All') return TWO_PLAYER_GAMES;
    return TWO_PLAYER_GAMES.filter((g) => g.category === duelCategory);
  }, [duelCategory]);

  return (
    <div
      className={`fixed inset-0 overflow-y-auto pb-safe text-white transition-colors duration-300 ${
        soloMode ? 'bg-[#121614]' : isTwoPlayerMode ? 'bg-[#1F2D40]' : 'bg-[#1A283A]'
      }`}
    >
      {/* Bold Stickman Party 3-Zone Top Bar */}
      <header className="sticky top-0 z-20 bg-[#1B2430] text-white border-b-[4px] border-[#1a1a2e] shadow-[0_4px_0_rgba(26,26,46,0.6)] pt-safe px-3 sm:px-8 landscape:px-safe py-2.5 short-landscape:py-1.5 flex items-center justify-between gap-2 sm:gap-4">
        {/* Zone 1: Home Button + "1 2 3 4" Stickman Emblem */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onBackToMenu}
            className="p-2.5 min-w-[42px] min-h-[42px] flex items-center justify-center rounded-2xl bg-white hover:bg-amber-200 text-[#1a1a2e] border-[3px] border-[#1a1a2e] shadow-[0_4px_0_#1a1a2e] active:translate-y-1 transition-transform cursor-pointer"
            aria-label="Back to Start Menu"
            title="Start Menu"
          >
            <Home className="w-4 h-4" />
          </button>
          <div className="hidden sm:flex items-center gap-1">
            {[1, 2, 3, 4].map((n, idx) => (
              <span
                key={n}
                className={`w-7 h-7 rounded-lg border-[2.5px] border-[#1a1a2e] font-display font-bold text-sm flex items-center justify-center shadow-[0_3px_0_#1a1a2e] transition-opacity ${
                  n <= (soloMode ? 1 : playerCount) ? 'opacity-100' : 'opacity-35'
                }`}
                style={{
                  backgroundColor: BADGE_NUM_COLORS[idx],
                  color: idx === 3 ? '#1a1a2e' : '#FFFFFF',
                }}
              >
                {n}
              </span>
            ))}
          </div>
          <span className="hidden md:inline font-display text-xl font-bold tracking-wide text-white whitespace-nowrap comic-text-shadow">
            DUELBOX
          </span>
        </div>

        {/* Zone 2: Player Count Switcher (1P | 2P | 3P | 4P) */}
        <div
          className="flex items-center gap-1 p-1 bg-[#111822] border-[3px] border-[#1a1a2e] rounded-2xl shadow-[0_4px_0_#0B0F17] shrink-0"
          role="tablist"
          aria-label="Select number of players"
        >
          <button
            role="tab"
            aria-selected={soloMode}
            onClick={onEnterSoloMode}
            className={`px-3 sm:px-4 py-1.5 rounded-xl font-display font-bold text-xs sm:text-sm whitespace-nowrap shrink-0 cursor-pointer transition-all ${
              soloMode
                ? 'bg-[#34C759] text-[#1a1a2e] border-2 border-[#1a1a2e] shadow-[0_2px_0_#1a1a2e]'
                : 'text-slate-300 hover:text-white border-2 border-transparent'
            }`}
          >
            1P
          </button>
          {([2, 3, 4] as const).map((cnt) => {
            const active = !soloMode && playerCount === cnt;
            return (
              <button
                key={cnt}
                role="tab"
                aria-selected={active}
                onClick={() => onChangePlayerCount(cnt)}
                className={`px-3 sm:px-4 py-1.5 rounded-xl font-display font-bold text-xs sm:text-sm whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                  active
                    ? cnt === 2
                      ? 'bg-[#007AFF] text-white border-2 border-[#1a1a2e] shadow-[0_2px_0_#1a1a2e]'
                      : 'bg-[#FFCC00] text-[#1a1a2e] border-2 border-[#1a1a2e] shadow-[0_2px_0_#1a1a2e]'
                    : 'text-slate-300 hover:text-white border-2 border-transparent'
                }`}
              >
                {cnt}P
              </button>
            );
          })}
        </div>

        {/* Zone 3: Adventure Shortcut, Party Cup & Sound */}
        <div className="flex items-center gap-1.5 shrink-0">
          {!soloMode && (
            <>
              <button
                onClick={hasSavedAdventure ? onResumeAdventure : onOpenAdventure}
                className="px-2.5 sm:px-3.5 py-2 min-h-[40px] rounded-2xl bg-[#FF3B30] hover:bg-rose-500 text-white border-[3px] border-[#1a1a2e] text-xs font-display font-bold flex items-center gap-1.5 shadow-[0_4px_0_#1a1a2e] active:translate-y-1 transition-transform whitespace-nowrap shrink-0 cursor-pointer"
                title={hasSavedAdventure ? 'Resume Saved Adventure Board' : 'Start Board Adventure'}
              >
                <Compass className="w-4 h-4" />
                <span className="hidden md:inline">
                  {hasSavedAdventure ? 'Resume Board' : 'Adventure'}
                </span>
              </button>
              <button
                onClick={() =>
                  onStartPartyCup(playerCount, isTwoPlayerMode ? twoPlayerOpponent : undefined)
                }
                className="px-2.5 sm:px-3.5 py-2 min-h-[40px] rounded-2xl bg-[#FFCC00] hover:bg-amber-300 text-[#1a1a2e] border-[3px] border-[#1a1a2e] text-xs font-display font-bold flex items-center gap-1.5 shadow-[0_4px_0_#1a1a2e] active:translate-y-1 transition-transform whitespace-nowrap shrink-0 cursor-pointer"
                title="Start 7-Game Random Party Cup Tournament"
              >
                <Trophy className="w-4 h-4 text-[#1a1a2e]" />
                <span className="hidden sm:inline">Party Cup</span>
              </button>
            </>
          )}
          <button
            onClick={onToggleMute}
            className="p-2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-2xl bg-white hover:bg-amber-100 text-[#1a1a2e] border-[3px] border-[#1a1a2e] shadow-[0_4px_0_#1a1a2e] active:translate-y-1 transition-transform cursor-pointer"
            aria-label="Toggle Sound"
          >
            {arcadeSettings.muted ? (
              <VolumeX className="w-4 h-4 text-[#FF3B30]" />
            ) : (
              <Volume2 className="w-4 h-4 text-[#1a1a2e]" />
            )}
          </button>
          <FullscreenButton compact />
          <button
            onClick={onOpenSettings}
            className="px-2.5 sm:px-3.5 py-2 min-h-[40px] rounded-2xl bg-[#FFCC00] hover:bg-amber-300 text-[#1a1a2e] border-[3px] border-[#1a1a2e] text-xs font-display font-bold flex items-center gap-1.5 shadow-[0_4px_0_#1a1a2e] active:translate-y-1 transition-transform whitespace-nowrap shrink-0 cursor-pointer"
            aria-label="Settings"
          >
            <Settings className="w-4 h-4" />
            <span className="hidden lg:inline">Controls</span>
          </button>
        </div>
      </header>

      <main className="relative max-w-6xl mx-auto px-3 sm:px-8 landscape:px-safe py-5 sm:py-7 short-landscape:py-3 space-y-6 short-landscape:space-y-4">
        {soloMode ? (
          /* ===================== 1-PLAYER MODE (6 ROBLOX-INSPIRED 16:9 GAMES) ===================== */
          <section className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-[#C89C42]/30 pb-4">
              <div>
                <div className="inline-flex items-center gap-2 text-xs font-mono font-bold tracking-[0.22em] text-[#4ADE80] uppercase mb-1">
                  <Crosshair className="w-4 h-4" />
                  1-Player Solo Mode
                </div>
                <h1 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight leading-none">
                  Solo Arena
                </h1>
              </div>
              <div className="text-xs font-mono text-[#CBD5E1]">
                {SOLO_GAMES.length} Solo Games · Studio & 3D Arena
              </div>
            </div>

            <div className="grid grid-cols-1 landscape:grid-cols-2 md:grid-cols-2 xl:grid-cols-3 gap-5 short-landscape:gap-3.5">
              {SOLO_GAMES.map((game) => {
                let bestScore = 0;
                let bestWave = 0;
                try {
                  bestScore = parseInt(localStorage.getItem(game.bestScoreKey) || '0', 10) || 0;
                  bestWave = parseInt(localStorage.getItem(game.bestWaveKey) || '0', 10) || 0;
                } catch {
                  // ignore
                }
                return (
                  <div
                    key={game.id}
                    className="rounded-3xl bg-[#0D100F] border-[3px] border-[#2C3430] hover:border-[#C89C42]/75 overflow-hidden shadow-[0_12px_32px_rgba(0,0,0,0.6)] flex flex-col transition-colors"
                  >
                    {/* 16:9 Cover Art */}
                    <button
                      type="button"
                      onClick={() => onSelectSoloGame(game.id)}
                      className="group relative block w-full aspect-[16/9] overflow-hidden cursor-pointer text-left"
                    >
                      <img
                        src={game.coverImage}
                        alt={`${game.title} — ${game.subtitle}`}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#090B0C] via-[#090B0C]/30 to-transparent" />

                      <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2">
                        <div>
                          <div className="text-[11px] font-mono font-bold tracking-[0.16em] uppercase" style={{ color: game.accentHex }}>
                            {game.inspiredBy}
                          </div>
                          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white leading-none mt-0.5">
                            {game.title}
                          </h2>
                        </div>
                        <span className="shrink-0 px-3.5 py-2 bg-[#15803D] group-hover:bg-[#22C55E] text-white group-hover:text-zinc-950 border-2 border-[#86EFAC] font-display text-xs font-bold tracking-wider uppercase flex items-center gap-1.5 transition-colors">
                          <Play className="w-3.5 h-3.5 fill-current" />
                          Play
                        </span>
                      </div>
                    </button>

                    {/* Clean Details & Records */}
                    <div className="p-4 sm:p-5 bg-[#111514] border-t border-[#2C3430] flex-1 flex flex-col justify-between gap-3.5">
                      <div className="space-y-2">
                        <div className="text-[11px] font-mono font-bold text-[#94A3B8]">
                          {game.genre} · {game.aspect}
                        </div>
                        <p className="text-xs sm:text-sm text-[#D6D2C4] leading-relaxed">
                          {game.description}
                        </p>
                      </div>

                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-3 font-mono text-[11px] border border-[#2C3430] bg-[#090B0C] px-3 py-2">
                          <div>
                            <div className="text-[9px] text-[#9BA3A0]">{game.bestScoreLabel}</div>
                            <div className="text-sm font-bold text-[#F5C542]">{bestScore}</div>
                          </div>
                          <div className="h-6 w-px bg-[#2C3430]" />
                          <div className="text-right">
                            <div className="text-[9px] text-[#9BA3A0]">{game.bestWaveLabel}</div>
                            <div className="text-sm font-bold text-[#86EFAC]">{bestWave}</div>
                          </div>
                        </div>

                        <div className="text-[11px] font-mono text-[#CBD5E1] leading-snug">
                          {game.controls.map((c, idx) => (
                            <span key={c.key}>
                              <span className="text-[#4ADE80] font-bold">{c.key}</span> {c.label}
                              {idx < game.controls.length - 1 ? ' · ' : ''}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ) : isTwoPlayerMode ? (
          /* ===================== 2-PLAYER GAMES: THE CHALLENGE HUB ===================== */
          <>
            {/* Prominent Stickman Party ADVENTURE Mode Banner */}
            <section className="relative overflow-hidden rounded-3xl short-landscape:rounded-2xl border-[4px] short-landscape:border-[3px] border-[#1a1a2e] bg-gradient-to-r from-[#FF3B30] via-[#FF9500] to-[#FFCC00] shadow-[0_6px_0_#1a1a2e] p-4 sm:p-5 short-landscape:p-3 flex flex-col landscape:flex-row md:flex-row md:items-center md:justify-between gap-4 short-landscape:gap-3">
              <div className="flex items-center gap-3.5">
                <div className="w-14 h-14 rounded-2xl bg-white border-[3.5px] border-[#1a1a2e] shadow-[0_4px_0_#1a1a2e] flex items-center justify-center shrink-0">
                  <Dices className="w-7 h-7 text-[#FF3B30]" />
                </div>
                <div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#1a1a2e] text-[#FFCC00] text-[10px] font-display font-bold uppercase tracking-wider">
                    <span>Stickman Board Game · 2–4P + AI Bots</span>
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-white comic-text-shadow leading-none mt-1">
                    ADVENTURE MODE
                  </h2>
                  <p className="text-xs sm:text-sm font-bold text-[#1a1a2e] mt-0.5">
                    3 maps · Branching junctions · Moving Trophy Pedestals · Mini-game coin payouts!
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {hasSavedAdventure && (
                  <button
                    onClick={onResumeAdventure}
                    className="px-4 py-3 min-h-[46px] rounded-2xl bg-[#007AFF] hover:bg-sky-500 text-white font-display font-bold text-sm border-[3px] border-[#1a1a2e] shadow-[0_5px_0_#1a1a2e] active:translate-y-1 transition-transform flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>RESUME{savedAdventureLabel ? ` · ${savedAdventureLabel}` : ''}</span>
                  </button>
                )}
                <button
                  onClick={onOpenAdventure}
                  className="relative overflow-hidden px-5 py-3 min-h-[46px] rounded-2xl bg-[#34C759] hover:bg-emerald-400 text-[#1a1a2e] font-display font-bold text-base border-[3px] border-[#1a1a2e] shadow-[0_5px_0_#1a1a2e] active:translate-y-1 transition-transform flex items-center gap-2 cursor-pointer"
                >
                  <span className="absolute inset-0 gloss-icon-sheen pointer-events-none" />
                  <Play className="w-4 h-4 fill-current relative z-10" />
                  <span className="relative z-10">{hasSavedAdventure ? 'NEW ADVENTURE' : 'PLAY ADVENTURE'}</span>
                </button>
              </div>
            </section>

            {/* Signature Stickman Party 2-Player Header & Mode Split */}
            <section className="rounded-3xl short-landscape:rounded-2xl bg-[#1E2936] border-[4px] short-landscape:border-[3px] border-[#1a1a2e] shadow-[0_6px_0_#1a1a2e] p-5 sm:p-6 short-landscape:p-3.5 flex flex-col landscape:flex-row lg:flex-row landscape:items-center lg:items-center landscape:justify-between lg:justify-between gap-5 short-landscape:gap-3">
              {/* Official Logo Lockup */}
              <div className="flex flex-col items-start gap-2">
                <div className="inline-flex flex-col items-start">
                  <div className="flex items-center gap-2.5">
                    <span className="px-3 py-0.5 rounded-2xl bg-white border-[3px] border-[#1a1a2e] font-display text-3xl sm:text-4xl font-bold text-[#1a1a2e] shadow-[0_4px_0_#1a1a2e] leading-tight">
                      2
                    </span>
                    <h1 className="font-display text-3xl sm:text-4xl font-bold text-white comic-text-shadow tracking-tight leading-none">
                      PLAYER GAMES
                    </h1>
                  </div>
                  <div className="w-full h-3 mt-2 rounded-full overflow-hidden flex border-[2.5px] border-[#1a1a2e]">
                    <div className="w-1/2 bg-[#FF3B30]" />
                    <div className="w-1/2 bg-[#007AFF]" />
                  </div>
                  <div className="mt-1.5 flex items-center gap-2.5">
                    <span className="px-3 py-0.5 rounded-full bg-[#1a1a2e] border border-slate-600 text-white font-display font-bold text-xs tracking-wider uppercase">
                      the CHALLENGE
                    </span>
                    <span className="text-xs font-medium text-slate-300">
                      {twoPlayerOpponent === 'vs_cpu'
                        ? `${TWO_PLAYER_GAMES.length} Bot-Ready Duels`
                        : `${totalGames} Games (${TWO_PLAYER_GAMES.length} Duels + ${GAMES_CATALOG.length} Arenas)`}
                    </span>
                  </div>
                </div>
              </div>

              {/* Clean Red vs Blue 2P/1P Toggle + Quick Random Duel */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center p-1 bg-[#111822] border-[3px] border-[#1a1a2e] rounded-2xl shadow-[0_4px_0_#0B0F17]">
                  <button
                    onClick={() => onChangeTwoPlayerOpponent('local_2p')}
                    className={`px-4 py-2 min-h-[42px] rounded-xl text-xs sm:text-sm font-display font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                      twoPlayerOpponent === 'local_2p'
                        ? 'bg-[#FF3B30] text-white border-2 border-[#1a1a2e] shadow-[0_2px_0_#1a1a2e]'
                        : 'text-slate-300 hover:text-white border-2 border-transparent'
                    }`}
                  >
                    <Users className="w-4 h-4" />
                    <span>2 Players</span>
                  </button>
                  <button
                    onClick={() => onChangeTwoPlayerOpponent('vs_cpu')}
                    className={`px-4 py-2 min-h-[42px] rounded-xl text-xs sm:text-sm font-display font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                      twoPlayerOpponent === 'vs_cpu'
                        ? 'bg-[#007AFF] text-white border-2 border-[#1a1a2e] shadow-[0_2px_0_#1a1a2e]'
                        : 'text-slate-300 hover:text-white border-2 border-transparent'
                    }`}
                  >
                    <Bot className="w-4 h-4" />
                    <span>1P vs Bot</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      if (twoPlayerOpponent === 'local_2p' && Math.random() < GAMES_CATALOG.length / totalGames) {
                        const pickP = GAMES_CATALOG[Math.floor(Math.random() * GAMES_CATALOG.length)];
                        onSelectPartyGame(pickP.id);
                        return;
                      }
                      const pick =
                        TWO_PLAYER_GAMES[Math.floor(Math.random() * TWO_PLAYER_GAMES.length)];
                      onSelectTwoPlayerGame(pick.id);
                    }}
                    className="px-5 py-2.5 min-h-[44px] rounded-2xl bg-[#FFCC00] hover:bg-amber-300 text-[#1a1a2e] font-display font-bold text-sm sm:text-base border-[3px] border-[#1a1a2e] shadow-[0_5px_0_#1a1a2e] active:translate-y-1 transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <Shuffle className="w-4 h-4" />
                    <span>Random</span>
                  </button>
                  <button
                    onClick={() => onStartPartyCup(2, twoPlayerOpponent)}
                    className="px-4 py-2.5 min-h-[44px] rounded-2xl bg-[#34C759] hover:bg-emerald-400 text-[#1a1a2e] font-display font-bold text-sm sm:text-base border-[3px] border-[#1a1a2e] shadow-[0_5px_0_#1a1a2e] active:translate-y-1 transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    title="2P Party Cup: 7 Random Duels Tournament"
                  >
                    <Trophy className="w-4 h-4 text-[#1a1a2e]" />
                    <span>2P Cup (7 Games)</span>
                  </button>
                </div>
              </div>
            </section>

            {/* Featured 2P / 4P Hyper-Realistic Studio Wheel Banner */}
            <button
              type="button"
              onClick={() => onSelectSoloGame('wheel_of_decisions')}
              className="group relative w-full overflow-hidden rounded-3xl border-[3.5px] border-amber-400/80 shadow-[0_6px_0_#1a1a2e] text-left cursor-pointer flex items-center justify-between gap-4 p-4 sm:p-5 bg-[#18070B]"
            >
              <img
                src={wheelDecisionsCover}
                alt="Wheel of Decisions"
                referrerPolicy="no-referrer"
                className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-45 group-hover:scale-[1.03] transition-transform duration-500"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#18070B]/95 via-[#18070B]/70 to-transparent" />
              <div className="relative z-10 min-w-0">
                <div className="text-[11px] font-mono font-bold text-amber-300 uppercase tracking-wider">
                  2P · 3P · 4P Live Studio Wheel
                </div>
                <div className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight mt-0.5">
                  Wheel of Decisions
                </div>
                <div className="text-xs sm:text-sm text-amber-100/85 mt-0.5">
                  52 brass pegs, flexing leather flapper physics & equal 1/6 odds on 1, 2, 5, 10, 20, 40.
                </div>
              </div>
              <span className="relative z-10 px-5 py-2.5 rounded-2xl bg-gradient-to-b from-amber-300 to-amber-500 text-[#1C0B02] font-display font-black text-sm border-2 border-white shadow-[0_4px_0_#451A03] whitespace-nowrap shrink-0">
                Play 2P
              </span>
            </button>

            {/* Minimalist Category Tabs */}
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-1 p-1 bg-[#1B2430] border-[2.5px] border-[#111822] rounded-2xl overflow-x-auto">
                {DUEL_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setDuelCategory(cat)}
                    className={`px-3.5 py-1.5 text-xs sm:text-sm font-display font-bold rounded-xl whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      duelCategory === cat
                        ? 'bg-white text-zinc-950 shadow-sm'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {cat === 'All'
                      ? twoPlayerOpponent === 'vs_cpu'
                        ? `All (${TWO_PLAYER_GAMES.length})`
                        : `All (${totalGames})`
                      : cat}
                  </button>
                ))}
                {twoPlayerOpponent === 'local_2p' && (
                  <button
                    onClick={() => setDuelCategory('Party Arenas')}
                    className={`px-3.5 py-1.5 text-xs sm:text-sm font-display font-bold rounded-xl whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      duelCategory === 'Party Arenas'
                        ? 'bg-[#22C55E] text-zinc-950 shadow-sm'
                        : 'text-emerald-300 hover:text-white'
                    }`}
                  >
                    Party Arenas ({GAMES_CATALOG.length})
                  </button>
                )}
              </div>

              <div className="text-xs font-mono text-slate-300 hidden sm:block">
                Blue (P1) vs {twoPlayerOpponent === 'vs_cpu' ? 'Red (CPU)' : 'Red (P2)'}
              </div>
            </div>

            {/* Clean White-Framed Rounded-Square Icon Tile Grid (Duels) */}
            {filteredDuelGames.length > 0 && (
              <section className="grid grid-cols-2 sm:grid-cols-3 landscape:grid-cols-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-5 short-landscape:gap-3">
                {filteredDuelGames.map((game) => (
                  <div
                    key={game.id}
                    className="group flex flex-col items-center gap-2 icon-card-opt"
                  >
                    <div className="relative w-full aspect-square">
                      <button
                        type="button"
                        onClick={() => onSelectTwoPlayerGame(game.id)}
                        className="w-full h-full rounded-[26px] border-[5px] border-white bg-white shadow-[0_6px_0_#111822] overflow-hidden transition-transform duration-150 group-hover:-translate-y-1 group-active:translate-y-0.5 cursor-pointer block"
                      >
                        <TwoPlayerCoverArt game={game} />
                      </button>

                      <button
                        type="button"
                        onClick={() => setGuideDuelGame(game)}
                        title={`${game.title} Rules`}
                        aria-label={`${game.title} Rules`}
                        className="absolute top-2 right-2 w-8 h-8 rounded-full bg-[#1B2430]/90 hover:bg-[#111822] text-white border-2 border-white flex items-center justify-center shadow cursor-pointer"
                      >
                        <HelpCircle className="w-4 h-4" />
                      </button>

                      {isTwoPlayerGame3D(game.id) && (
                        <span className="pointer-events-none absolute top-2 left-2 px-2 py-0.5 rounded-lg bg-[#FFC107] text-zinc-950 font-display text-[11px] font-bold border-2 border-zinc-950 shadow-[0_2px_0_#111111]">
                          3D
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectTwoPlayerGame(game.id)}
                      className="text-center cursor-pointer w-full px-1"
                    >
                      <div className="font-display text-base sm:text-lg font-bold text-white leading-tight truncate group-hover:text-[#29B6F6] transition-colors">
                        {game.title}
                      </div>
                      <div className="text-[11px] font-medium text-slate-300 truncate">
                        {game.controlStyle} · {game.winTarget}
                      </div>
                    </button>
                  </div>
                ))}
              </section>
            )}

            {/* All 40 Party Arenas Playable in 2P Mode! */}
            {twoPlayerOpponent === 'local_2p' && (duelCategory === 'All' || duelCategory === 'Party Arenas') && (
              <div className="space-y-4 pt-2">
                {duelCategory === 'All' && (
                  <div className="flex items-center justify-between gap-2 border-t-2 border-slate-700/80 pt-5">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-lg bg-[#22C55E] text-zinc-950 font-display font-bold text-xs border-2 border-zinc-950">
                        2P ARENAS
                      </span>
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                        Party Arenas ({GAMES_CATALOG.length})
                      </h2>
                    </div>
                    <span className="text-xs font-mono text-slate-300">
                      Originally 4P · Playable with 2 Players!
                    </span>
                  </div>
                )}
                <section className="grid grid-cols-2 sm:grid-cols-3 landscape:grid-cols-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-5 short-landscape:gap-3">
                  {GAMES_CATALOG.map((game) => (
                    <div
                      key={`2p-party-${game.id}`}
                      className="group flex flex-col items-center gap-2 icon-card-opt"
                    >
                      <div className="relative w-full aspect-square">
                        <button
                          type="button"
                          onClick={() => onSelectPartyGame(game.id)}
                          className="w-full h-full rounded-[26px] border-[5px] border-white bg-white shadow-[0_6px_0_#111822] overflow-hidden transition-transform duration-150 group-hover:-translate-y-1 group-active:translate-y-0.5 cursor-pointer block"
                        >
                          <GameCoverArt game={game} />
                        </button>

                        <button
                          type="button"
                          onClick={() => setGuidePartyGame(game)}
                          title={`${game.title} Rules`}
                          aria-label={`${game.title} Rules`}
                          className="absolute top-2 right-2 w-8 h-8 rounded-full bg-[#1B2430]/90 hover:bg-[#111822] text-white border-2 border-white flex items-center justify-center shadow cursor-pointer"
                        >
                          <HelpCircle className="w-4 h-4" />
                        </button>

                        <span className="pointer-events-none absolute top-2 left-2 px-2 py-0.5 rounded-lg bg-[#22C55E] text-zinc-950 font-display text-[10px] font-bold border-2 border-zinc-950 shadow-[0_2px_0_#111111]">
                          {isPartyGame3D(game.id) ? '3D · 2P' : 'ARENA'}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectPartyGame(game.id)}
                        className="text-center cursor-pointer w-full px-1"
                      >
                        <div className="font-display text-base sm:text-lg font-bold text-white leading-tight truncate group-hover:text-[#22C55E] transition-colors">
                          {game.title}
                        </div>
                        <div className="text-[11px] font-medium text-slate-300 truncate">
                          2P–4P · {game.genre}
                        </div>
                      </button>
                    </div>
                  ))}
                </section>
              </div>
            )}
          </>
        ) : (
          /* ===================== 3P / 4P PARTY ARENA HUB ===================== */
          <>
            {/* Prominent Stickman Party ADVENTURE Mode Banner */}
            <section className="relative overflow-hidden rounded-3xl short-landscape:rounded-2xl border-[4px] short-landscape:border-[3px] border-[#1a1a2e] bg-gradient-to-r from-[#FF3B30] via-[#FF9500] to-[#FFCC00] shadow-[0_6px_0_#1a1a2e] p-4 sm:p-5 short-landscape:p-3 flex flex-col landscape:flex-row md:flex-row md:items-center md:justify-between gap-4 short-landscape:gap-3">
              <div className="flex items-center gap-3.5">
                <div className="w-14 h-14 rounded-2xl bg-white border-[3.5px] border-[#1a1a2e] shadow-[0_4px_0_#1a1a2e] flex items-center justify-center shrink-0">
                  <Dices className="w-7 h-7 text-[#FF3B30]" />
                </div>
                <div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#1a1a2e] text-[#FFCC00] text-[10px] font-display font-bold uppercase tracking-wider">
                    <span>Stickman Board Game · 2–4P + AI Bots</span>
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-white comic-text-shadow leading-none mt-1">
                    ADVENTURE MODE
                  </h2>
                  <p className="text-xs sm:text-sm font-bold text-[#1a1a2e] mt-0.5">
                    3 maps · Branching junctions · Moving Trophy Pedestals · Mini-game coin payouts!
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {hasSavedAdventure && (
                  <button
                    onClick={onResumeAdventure}
                    className="px-4 py-3 min-h-[46px] rounded-2xl bg-[#007AFF] hover:bg-sky-500 text-white font-display font-bold text-sm border-[3px] border-[#1a1a2e] shadow-[0_5px_0_#1a1a2e] active:translate-y-1 transition-transform flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>RESUME{savedAdventureLabel ? ` · ${savedAdventureLabel}` : ''}</span>
                  </button>
                )}
                <button
                  onClick={onOpenAdventure}
                  className="relative overflow-hidden px-5 py-3 min-h-[46px] rounded-2xl bg-[#34C759] hover:bg-emerald-400 text-[#1a1a2e] font-display font-bold text-base border-[3px] border-[#1a1a2e] shadow-[0_5px_0_#1a1a2e] active:translate-y-1 transition-transform flex items-center gap-2 cursor-pointer"
                >
                  <span className="absolute inset-0 gloss-icon-sheen pointer-events-none" />
                  <Play className="w-4 h-4 fill-current relative z-10" />
                  <span className="relative z-10">{hasSavedAdventure ? 'NEW ADVENTURE' : 'PLAY ADVENTURE'}</span>
                </button>
              </div>
            </section>

            {/* Signature Stickman Multi-Player Party Header & Mode Split */}
            <section className="rounded-3xl short-landscape:rounded-2xl bg-[#1E2936] border-[4px] short-landscape:border-[3px] border-[#1a1a2e] shadow-[0_6px_0_#1a1a2e] p-5 sm:p-6 short-landscape:p-3.5 flex flex-col landscape:flex-row lg:flex-row landscape:items-center lg:items-center landscape:justify-between lg:justify-between gap-5 short-landscape:gap-3">
              <div className="flex flex-col items-start gap-2">
                <div className="inline-flex flex-col items-start">
                  <div className="flex items-center gap-2.5">
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4].slice(0, playerCount).map((n, idx) => (
                        <span
                          key={n}
                          className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl border-[3px] border-[#1a1a2e] font-display text-lg sm:text-xl font-bold flex items-center justify-center shadow-[0_3px_0_#1a1a2e]"
                          style={{
                            backgroundColor: BADGE_NUM_COLORS[idx],
                            color: idx === 3 ? '#1a1a2e' : '#FFFFFF',
                          }}
                        >
                          {n}
                        </span>
                      ))}
                    </div>
                    <h1 className="font-display text-2xl sm:text-4xl font-bold text-white comic-text-shadow tracking-tight leading-none">
                      PLAYER PARTY
                    </h1>
                  </div>
                  <div className="w-full h-3 mt-2 rounded-full overflow-hidden flex border-[2.5px] border-[#1a1a2e]">
                    {PLAYER_COLORS.slice(0, playerCount).map((pc) => (
                      <div
                        key={pc.label}
                        className="h-full flex-1"
                        style={{ backgroundColor: pc.hex }}
                      />
                    ))}
                  </div>
                  <div className="mt-1.5 flex items-center gap-2.5">
                    <span className="px-3 py-0.5 rounded-full bg-[#1a1a2e] border border-slate-600 text-white font-display font-bold text-xs tracking-wider uppercase">
                      the PARTY CHALLENGE
                    </span>
                    <span className="text-xs font-medium text-slate-300">
                      {playerCount} Players · {totalGames} Games ({GAMES_CATALOG.length} Arenas + {TWO_PLAYER_GAMES.length} Brackets)
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={() => onStartPartyCup(playerCount)}
                  className="px-4 py-2.5 min-h-[44px] rounded-2xl bg-[#34C759] hover:bg-emerald-400 text-[#1a1a2e] font-display font-bold text-sm sm:text-base border-[3px] border-[#1a1a2e] shadow-[0_5px_0_#1a1a2e] active:translate-y-1 transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Trophy className="w-4 h-4 text-[#1a1a2e]" />
                  <span>{playerCount}P Cup (7 Games)</span>
                </button>

                <button
                  onClick={() => {
                    if (Math.random() < GAMES_CATALOG.length / totalGames) {
                      const pick = GAMES_CATALOG[Math.floor(Math.random() * GAMES_CATALOG.length)];
                      onSelectPartyGame(pick.id);
                    } else {
                      const pickD = TWO_PLAYER_GAMES[Math.floor(Math.random() * TWO_PLAYER_GAMES.length)];
                      onSelectTwoPlayerGame(pickD.id);
                    }
                  }}
                  className="px-5 py-2.5 min-h-[44px] rounded-2xl bg-[#FFCC00] hover:bg-amber-300 text-[#1a1a2e] font-display font-bold text-sm sm:text-base border-[3px] border-[#1a1a2e] shadow-[0_5px_0_#1a1a2e] active:translate-y-1 transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Shuffle className="w-4 h-4" />
                  <span>Random Game</span>
                </button>

                <div className="flex items-center gap-2 px-3 py-2 rounded-full bg-[#111822] border-[3px] border-[#1a1a2e] text-xs font-display font-bold text-white">
                  {PLAYER_COLORS.slice(0, playerCount).map((pc) => (
                    <span key={pc.label} className="inline-flex items-center gap-1">
                      <StickmanIcon color={pc.hex} size={18} />
                      <span>{pc.label}</span>
                    </span>
                  ))}
                </div>
              </div>
            </section>

            {/* Featured 3P / 4P Hyper-Realistic Studio Wheel Banner */}
            <button
              type="button"
              onClick={() => onSelectSoloGame('wheel_of_decisions')}
              className="group relative w-full overflow-hidden rounded-3xl border-[3.5px] border-amber-400/80 shadow-[0_6px_0_#1a1a2e] text-left cursor-pointer flex items-center justify-between gap-4 p-4 sm:p-5 bg-[#18070B]"
            >
              <img
                src={wheelDecisionsCover}
                alt="Wheel of Decisions"
                referrerPolicy="no-referrer"
                className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-45 group-hover:scale-[1.03] transition-transform duration-500"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#18070B]/95 via-[#18070B]/70 to-transparent" />
              <div className="relative z-10 min-w-0">
                <div className="text-[11px] font-mono font-bold text-amber-300 uppercase tracking-wider">
                  2P · 3P · 4P Live Studio Wheel
                </div>
                <div className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight mt-0.5">
                  Wheel of Decisions
                </div>
                <div className="text-xs sm:text-sm text-amber-100/85 mt-0.5">
                  Simultaneous corner picks, real grab-and-flick physics & equal 1/6 odds on 1, 2, 5, 10, 20, 40.
                </div>
              </div>
              <span className="relative z-10 px-5 py-2.5 rounded-2xl bg-gradient-to-b from-amber-300 to-amber-500 text-[#1C0B02] font-display font-black text-sm border-2 border-white shadow-[0_4px_0_#451A03] whitespace-nowrap shrink-0">
                Play {playerCount}P
              </span>
            </button>

            {/* Minimalist Category Tabs */}
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-1 p-1 bg-[#1B2430] border-[2.5px] border-[#111822] rounded-2xl overflow-x-auto">
                {PARTY_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setPartyCategory(cat)}
                    className={`px-3.5 py-1.5 text-xs sm:text-sm font-display font-bold rounded-xl whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      partyCategory === cat
                        ? 'bg-white text-zinc-950 shadow-sm'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {cat === 'All' ? `All (${totalGames})` : cat}
                  </button>
                ))}
                <button
                  onClick={() => setPartyCategory('Duels')}
                  className={`px-3.5 py-1.5 text-xs sm:text-sm font-display font-bold rounded-xl whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    partyCategory === 'Duels'
                      ? 'bg-[#29B6F6] text-zinc-950 shadow-sm'
                      : 'text-sky-300 hover:text-white'
                  }`}
                >
                  {playerCount === 4 ? `Duels & 2v2 (${TWO_PLAYER_GAMES.length})` : `Duels Bracket (${TWO_PLAYER_GAMES.length})`}
                </button>
              </div>

              <div className="text-xs font-mono text-slate-300">
                {playerCount}-Player Arenas & {playerCount === 4 ? 'Knockout / 2v2' : 'Round-Robin'} Brackets
              </div>
            </div>

            {/* Clean White-Framed Rounded-Square Icon Tile Grid (Party Arenas) */}
            {filteredPartyGames.length > 0 && (
              <section className="grid grid-cols-2 sm:grid-cols-3 landscape:grid-cols-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-5 short-landscape:gap-3">
                {filteredPartyGames.map((game) => {
                  const num = GAMES_CATALOG.findIndex((g) => g.id === game.id) + 1;
                  return (
                    <div
                      key={game.id}
                      className="group flex flex-col items-center gap-2 icon-card-opt"
                    >
                      <div className="relative w-full aspect-square">
                        <button
                          type="button"
                          onClick={() => onSelectPartyGame(game.id)}
                          className="w-full h-full rounded-[26px] border-[5px] border-white bg-white shadow-[0_6px_0_#111822] overflow-hidden transition-transform duration-150 group-hover:-translate-y-1 group-active:translate-y-0.5 cursor-pointer block"
                        >
                          <GameCoverArt game={game} />
                        </button>

                        <button
                          type="button"
                          onClick={() => setGuidePartyGame(game)}
                          title={`${game.title} Rules`}
                          aria-label={`${game.title} Rules`}
                          className="absolute top-2 right-2 w-8 h-8 rounded-full bg-[#1B2430]/90 hover:bg-[#111822] text-white border-2 border-white flex items-center justify-center shadow cursor-pointer"
                        >
                          <HelpCircle className="w-4 h-4" />
                        </button>

                        {isPartyGame3D(game.id) ? (
                          <span className="pointer-events-none absolute top-2 left-2 px-2 py-0.5 rounded-lg bg-[#FFC107] text-zinc-950 font-display text-[10px] font-bold border-2 border-zinc-950 shadow-[0_2px_0_#111111]">
                            {playerCount === 4 && !game.coopOnly ? '3D · 2v2' : '3D'}
                          </span>
                        ) : playerCount === 4 && !game.coopOnly ? (
                          <span className="pointer-events-none absolute top-2 left-2 px-2 py-0.5 rounded-lg bg-[#22C55E] text-zinc-950 font-display text-[10px] font-bold border-2 border-zinc-950 shadow-[0_2px_0_#111111]">
                            2v2
                          </span>
                        ) : null}
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectPartyGame(game.id)}
                        className="text-center cursor-pointer w-full px-1"
                      >
                        <div className="font-display text-base sm:text-lg font-bold text-white leading-tight truncate group-hover:text-[#29B6F6] transition-colors">
                          {game.title}
                        </div>
                        <div className="text-[11px] font-medium text-slate-300 truncate">
                          {String(num).padStart(2, '0')} · {game.genre}
                        </div>
                      </button>
                    </div>
                  );
                })}
              </section>
            )}

            {/* All 93 Duel Games Playable in 3P Round-Robin / 4P Bracket & 2v2 Teams! */}
            {(partyCategory === 'All' || partyCategory === 'Duels') && (
              <div className="space-y-4 pt-2">
                {partyCategory === 'All' && (
                  <div className="flex items-center justify-between gap-2 border-t-2 border-slate-700/80 pt-5 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-lg bg-[#29B6F6] text-zinc-950 font-display font-bold text-xs border-2 border-zinc-950">
                        {playerCount === 4 ? '4P BRACKET / 2v2' : '3P BRACKET'}
                      </span>
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                        Duel Games ({TWO_PLAYER_GAMES.length})
                      </h2>
                    </div>
                    <span className="text-xs font-mono text-slate-300">
                      {playerCount === 4
                        ? 'Play 4-Player Knockout or 2v2 Teams!'
                        : 'Play 3-Player Round-Robin Tri-Duel!'}
                    </span>
                  </div>
                )}
                <section className="grid grid-cols-2 sm:grid-cols-3 landscape:grid-cols-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-5 short-landscape:gap-3">
                  {TWO_PLAYER_GAMES.map((game) => (
                    <div
                      key={`mp-duel-${game.id}`}
                      className="group flex flex-col items-center gap-2 icon-card-opt"
                    >
                      <div className="relative w-full aspect-square">
                        <button
                          type="button"
                          onClick={() => onSelectTwoPlayerGame(game.id)}
                          className="w-full h-full rounded-[26px] border-[5px] border-white bg-white shadow-[0_6px_0_#111822] overflow-hidden transition-transform duration-150 group-hover:-translate-y-1 group-active:translate-y-0.5 cursor-pointer block"
                        >
                          <TwoPlayerCoverArt game={game} />
                        </button>

                        <button
                          type="button"
                          onClick={() => setGuideDuelGame(game)}
                          title={`${game.title} Rules`}
                          aria-label={`${game.title} Rules`}
                          className="absolute top-2 right-2 w-8 h-8 rounded-full bg-[#1B2430]/90 hover:bg-[#111822] text-white border-2 border-white flex items-center justify-center shadow cursor-pointer"
                        >
                          <HelpCircle className="w-4 h-4" />
                        </button>

                        {(() => {
                          const isLive = NATIVE_MULTI_GAMES.has(game.id);
                          return (
                            <span
                              className={`pointer-events-none absolute top-2 left-2 px-2 py-0.5 rounded-lg text-zinc-950 font-display text-[10px] font-bold border-2 border-zinc-950 shadow-[0_2px_0_#111111] ${
                                isLive ? 'bg-[#22C55E]' : 'bg-[#29B6F6]'
                              }`}
                            >
                              {isLive
                                ? playerCount === 4
                                  ? '4P / 2v2'
                                  : '3P LIVE'
                                : playerCount === 4
                                  ? '2v2 / BRK'
                                  : '3P BRK'}
                            </span>
                          );
                        })()}
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectTwoPlayerGame(game.id)}
                        className="text-center cursor-pointer w-full px-1"
                      >
                        <div className="font-display text-base sm:text-lg font-bold text-white leading-tight truncate group-hover:text-[#29B6F6] transition-colors">
                          {game.title}
                        </div>
                        <div className="text-[11px] font-medium text-slate-300 truncate">
                          {NATIVE_MULTI_GAMES.has(game.id)
                            ? playerCount === 4
                              ? 'Live 4P & 2v2'
                              : 'Live 3P'
                            : playerCount === 4
                              ? '2v2 / Bracket'
                              : 'Round-Robin'}{' '}
                          · {game.winTarget}
                        </div>
                      </button>
                    </div>
                  ))}
                </section>
              </div>
            )}
          </>
        )}

        {/* Quiet Footer Link */}
        <footer className="pt-3 pb-6 border-t-2 border-slate-700/80 flex items-center justify-between text-xs font-semibold text-slate-300">
          <span>
            {soloMode
              ? `1-Player Mode · ${SOLO_GAMES.length} Solo Games Available`
              : `${playerCount}-Player Mode · ${totalGames} Games (All Duels & Party Arenas Unlocked)`}
          </span>
          <button
            onClick={onOpenCredits}
            className="font-bold text-white hover:underline underline-offset-4 cursor-pointer"
          >
            Arcade Guide & Credits
          </button>
        </footer>
      </main>

      {/* Upright 2P Rules Modal */}
      {guideDuelGame && (
        <div className="fixed inset-0 z-50 bg-zinc-950/65 flex items-center justify-center p-4 short-landscape:p-2">
          <div className="w-full max-w-lg bg-white border-[4px] border-zinc-950 rounded-3xl overflow-hidden shadow-[0_8px_0_#111111] max-h-[92dvh] overflow-y-auto">
            <div
              className="flex items-center justify-between gap-4 px-6 py-4 border-b-[3px] border-zinc-950"
              style={{ backgroundColor: guideDuelGame.cardBg }}
            >
              <div className="flex items-center gap-3.5">
                <div className="w-14 h-14 rounded-2xl border-[3px] border-zinc-950 bg-white shrink-0 overflow-hidden shadow-[0_3px_0_#111111]">
                  <TwoPlayerCoverArt game={guideDuelGame} />
                </div>
                <div>
                  <h3 className="font-display text-2xl font-bold text-zinc-950">
                    {guideDuelGame.title}
                  </h3>
                  <p className="text-xs font-mono font-bold text-zinc-700">
                    {guideDuelGame.controlStyle} · {guideDuelGame.winTarget}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setGuideDuelGame(null)}
                className="p-2 text-zinc-950 bg-white border-[2.5px] border-zinc-950 rounded-xl cursor-pointer"
                aria-label="Close Rules"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-3 text-sm text-zinc-800 leading-relaxed">
              {guideDuelGame.howToPlay.map((step, i) => (
                <p key={i}>
                  <strong className="text-zinc-950">{i + 1}.</strong> {step}
                </p>
              ))}
            </div>
            <div className="px-6 py-4 bg-[#FEF3C7] border-t-[3px] border-zinc-950 flex justify-end gap-2">
              <button
                onClick={() => {
                  const id = guideDuelGame.id;
                  setGuideDuelGame(null);
                  onSelectTwoPlayerGame(id);
                }}
                className="px-5 py-2.5 rounded-xl font-display font-bold text-base text-zinc-950 border-[3px] border-zinc-950 shadow-[0_4px_0_#111111] cursor-pointer"
                style={{ backgroundColor: guideDuelGame.accentColor }}
              >
                Play Now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Upright 3P/4P Rules Modal */}
      {guidePartyGame && (
        <div className="fixed inset-0 z-50 bg-zinc-950/65 flex items-center justify-center p-4 short-landscape:p-2">
          <div className="w-full max-w-lg bg-white border-[4px] border-zinc-950 rounded-3xl overflow-hidden shadow-[0_8px_0_#111111] max-h-[92dvh] overflow-y-auto">
            <div
              className="flex items-center justify-between gap-4 px-6 py-4 border-b-[3px] border-zinc-950"
              style={{ background: guidePartyGame.bgGradient }}
            >
              <div className="flex items-center gap-3.5">
                <div className="w-14 h-14 rounded-2xl p-1 bg-white border-[3px] border-zinc-950 shrink-0 shadow">
                  <GameCoverArt game={guidePartyGame} className="rounded-xl" />
                </div>
                <div>
                  <h3 className="font-display text-2xl font-bold text-white">
                    {guidePartyGame.title}
                  </h3>
                  <p className="text-xs text-slate-200">
                    {guidePartyGame.tagline} · {guidePartyGame.minPlayers}–{guidePartyGame.maxPlayers}{' '}
                    Players
                  </p>
                </div>
              </div>
              <button
                onClick={() => setGuidePartyGame(null)}
                className="p-2 text-zinc-950 bg-white border-[2.5px] border-zinc-950 rounded-xl cursor-pointer"
                aria-label="Close Rules"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-3 text-sm text-zinc-800 leading-relaxed">
              {guidePartyGame.howToPlay.map((step, i) => (
                <p key={i}>
                  <strong className="text-zinc-950">{i + 1}.</strong> {step}
                </p>
              ))}
            </div>
            <div className="px-6 py-4 bg-[#FEF3C7] border-t-[3px] border-zinc-950 flex justify-end gap-2">
              <button
                onClick={() => {
                  const id = guidePartyGame.id;
                  setGuidePartyGame(null);
                  onSelectPartyGame(id);
                }}
                className="px-5 py-2.5 rounded-xl font-display font-bold text-base text-zinc-950 border-[3px] border-zinc-950 shadow-[0_4px_0_#111111] cursor-pointer"
                style={{ backgroundColor: guidePartyGame.accentColor }}
              >
                Configure Match
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
