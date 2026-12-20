import React, { useMemo, useState } from 'react';
import {
  Bot,
  HelpCircle,
  Home,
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
import { isTwoPlayerGame3D } from '../twoPlayer/three3d/TwoPlayer3DRegistry';
import { TWO_PLAYER_GAMES } from '../twoPlayer/twoPlayerCatalog';
import { TwoPlayerCoverArt } from '../twoPlayer/TwoPlayerCoverArt';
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

interface ArcadeLauncherProps {
  playerCount: 2 | 3 | 4;
  onChangePlayerCount: (cnt: 2 | 3 | 4) => void;
  twoPlayerOpponent: TwoPlayerOpponentMode;
  onChangeTwoPlayerOpponent: (mode: TwoPlayerOpponentMode) => void;
  arcadeSettings: ArcadeSettings;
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

const BADGE_NUM_COLORS = ['#FF3B30', '#29B6F6', '#22C55E', '#FFC107'];

export const ArcadeLauncher: React.FC<ArcadeLauncherProps> = ({
  playerCount,
  onChangePlayerCount,
  twoPlayerOpponent,
  onChangeTwoPlayerOpponent,
  arcadeSettings,
  onToggleMute,
  onSelectTwoPlayerGame,
  onSelectPartyGame,
  onStartPartyCup,
  onBackToMenu,
  onOpenSettings,
  onOpenCredits,
}) => {
  const [partyCategory, setPartyCategory] = useState<GameCategory>('All');
  const [duelCategory, setDuelCategory] = useState<TwoPlayerCategory>('All');
  const [guidePartyGame, setGuidePartyGame] = useState<GameCatalogEntry | null>(null);
  const [guideDuelGame, setGuideDuelGame] = useState<TwoPlayerCatalogEntry | null>(null);

  const isTwoPlayerMode = playerCount === 2;

  const filteredPartyGames = useMemo(() => {
    if (partyCategory === 'All') return GAMES_CATALOG;
    return GAMES_CATALOG.filter((g) => g.category === partyCategory);
  }, [partyCategory]);

  const filteredDuelGames = useMemo(() => {
    if (duelCategory === 'All') return TWO_PLAYER_GAMES;
    return TWO_PLAYER_GAMES.filter((g) => g.category === duelCategory);
  }, [duelCategory]);

  return (
    <div
      className={`fixed inset-0 overflow-y-auto pb-safe text-white transition-colors duration-300 ${
        isTwoPlayerMode ? 'bg-[#263240]' : 'bg-[#1D2E3F]'
      }`}
    >
      {/* Bold Comic-Arcade 3-Zone Top Bar */}
      <header className="sticky top-0 z-20 bg-[#1B2430] text-white border-b-[4px] border-zinc-950 pt-safe px-3 sm:px-8 py-2.5 flex items-center justify-between gap-2 sm:gap-4">
        {/* Zone 1: Home Button + "1 2 3 4" Emblem */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onBackToMenu}
            className="p-2 rounded-xl bg-white hover:bg-amber-200 text-zinc-950 border-[2.5px] border-zinc-950 shadow-[0_3px_0_#111111] active:translate-y-0.5 cursor-pointer"
            aria-label="Back to Start Menu"
            title="Start Menu"
          >
            <Home className="w-4 h-4" />
          </button>
          <div className="hidden sm:flex items-center gap-1">
            {[1, 2, 3, 4].map((n, idx) => (
              <span
                key={n}
                className={`w-6 h-6 sm:w-7 sm:h-7 rounded-md border-[2.5px] border-zinc-950 font-display font-bold text-xs sm:text-sm flex items-center justify-center shadow-[0_2px_0_#111111] transition-opacity ${
                  n <= playerCount ? 'opacity-100 text-zinc-950' : 'opacity-35 text-zinc-950'
                }`}
                style={{ backgroundColor: BADGE_NUM_COLORS[idx] }}
              >
                {n}
              </span>
            ))}
          </div>
          <span className="hidden md:inline font-display text-xl font-bold tracking-wide text-white whitespace-nowrap drop-shadow-[0_2px_0_#111111]">
            DUELBOX
          </span>
        </div>

        {/* Zone 2: Player Count Switcher (2P | 3P | 4P) */}
        <div
          className="flex items-center gap-1 p-1 bg-[#111822] border-[2.5px] border-zinc-950 rounded-2xl shadow-[0_3px_0_#0B0F17] shrink-0"
          role="tablist"
          aria-label="Select number of players"
        >
          {([2, 3, 4] as const).map((cnt) => {
            const active = playerCount === cnt;
            return (
              <button
                key={cnt}
                role="tab"
                aria-selected={active}
                onClick={() => onChangePlayerCount(cnt)}
                className={`px-3 sm:px-4 py-1.5 rounded-xl font-display font-bold text-xs sm:text-sm whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                  active
                    ? cnt === 2
                      ? 'bg-[#29B6F6] text-zinc-950 border-2 border-zinc-950 shadow-[0_2px_0_#111111]'
                      : 'bg-[#FFC107] text-zinc-950 border-2 border-zinc-950 shadow-[0_2px_0_#111111]'
                    : 'text-slate-300 hover:text-white border-2 border-transparent'
                }`}
              >
                {cnt}P
              </button>
            );
          })}
        </div>

        {/* Zone 3: Sound & Real Party Cup */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() =>
              onStartPartyCup(playerCount, isTwoPlayerMode ? twoPlayerOpponent : undefined)
            }
            className="px-2.5 sm:px-3.5 py-2 rounded-xl bg-[#FFC107] hover:bg-amber-300 text-zinc-950 border-[2.5px] border-zinc-950 text-xs font-display font-bold flex items-center gap-1.5 shadow-[0_3px_0_#111111] active:translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer"
            title="Start 7-Game Random Party Cup Tournament"
          >
            <Trophy className="w-4 h-4 text-zinc-950" />
            <span className="hidden sm:inline">Party Cup</span>
          </button>
          <button
            onClick={onToggleMute}
            className="p-2 rounded-xl bg-white hover:bg-amber-100 text-zinc-950 border-[2.5px] border-zinc-950 shadow-[0_3px_0_#111111] active:translate-y-0.5 cursor-pointer"
            aria-label="Toggle Sound"
          >
            {arcadeSettings.muted ? (
              <VolumeX className="w-4 h-4 text-[#FF3B30]" />
            ) : (
              <Volume2 className="w-4 h-4 text-zinc-950" />
            )}
          </button>
          <FullscreenButton compact />
          <button
            onClick={onOpenSettings}
            className="px-2.5 sm:px-3.5 py-2 rounded-xl bg-[#FFC107] hover:bg-amber-300 text-zinc-950 border-[2.5px] border-zinc-950 text-xs font-display font-bold flex items-center gap-1.5 shadow-[0_3px_0_#111111] active:translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer"
            aria-label="Settings"
          >
            <Settings className="w-4 h-4" />
            <span className="hidden sm:inline">Controls</span>
          </button>
        </div>
      </header>

      <main className="relative max-w-6xl mx-auto px-3 sm:px-8 py-5 sm:py-7 space-y-6">
        {isTwoPlayerMode ? (
          /* ===================== 2-PLAYER GAMES: THE CHALLENGE HUB ===================== */
          <>
            {/* Signature JindoBlu "2 PLAYER GAMES / the CHALLENGE" Header & Mode Split */}
            <section className="rounded-3xl bg-[#1E2936] border-[3px] border-[#111822] shadow-[0_6px_0_#111822] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
              {/* Official Logo Lockup */}
              <div className="flex flex-col items-start gap-2">
                <div className="inline-flex flex-col items-start">
                  <div className="flex items-center gap-2.5">
                    <span className="px-3 py-0.5 rounded-xl bg-white border-[3px] border-zinc-950 font-display text-3xl sm:text-4xl font-bold text-zinc-950 shadow-[0_3px_0_#111111] leading-tight">
                      2
                    </span>
                    <h1 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight leading-none">
                      PLAYER GAMES
                    </h1>
                  </div>
                  <div className="w-full h-2.5 mt-2 rounded-full overflow-hidden flex border-2 border-zinc-950">
                    <div className="w-1/2 bg-[#29B6F6]" />
                    <div className="w-1/2 bg-[#FF3B30]" />
                  </div>
                  <div className="mt-1.5 flex items-center gap-2.5">
                    <span className="px-3 py-0.5 rounded-md bg-[#111822] border border-slate-600 text-white font-display font-bold text-xs tracking-wider uppercase">
                      the CHALLENGE
                    </span>
                    <span className="text-xs font-medium text-slate-300">
                      {TWO_PLAYER_GAMES.length} Mini-Games · Tap Any Tile to Play
                    </span>
                  </div>
                </div>
              </div>

              {/* Clean Blue vs Red 2P/1P Toggle + Quick Random Duel */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center p-1 bg-[#111822] border-[2.5px] border-zinc-950 rounded-2xl shadow-[0_4px_0_#0B0F17]">
                  <button
                    onClick={() => onChangeTwoPlayerOpponent('local_2p')}
                    className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-display font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                      twoPlayerOpponent === 'local_2p'
                        ? 'bg-[#29B6F6] text-zinc-950 border-2 border-zinc-950 shadow-[0_2px_0_#111111]'
                        : 'text-slate-300 hover:text-white border-2 border-transparent'
                    }`}
                  >
                    <Users className="w-4 h-4" />
                    <span>2 Players</span>
                  </button>
                  <button
                    onClick={() => onChangeTwoPlayerOpponent('vs_cpu')}
                    className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-display font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                      twoPlayerOpponent === 'vs_cpu'
                        ? 'bg-[#FF3B30] text-white border-2 border-zinc-950 shadow-[0_2px_0_#111111]'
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
                      const pick =
                        TWO_PLAYER_GAMES[Math.floor(Math.random() * TWO_PLAYER_GAMES.length)];
                      onSelectTwoPlayerGame(pick.id);
                    }}
                    className="px-5 py-2.5 rounded-2xl bg-[#FFC107] hover:bg-amber-300 text-zinc-950 font-display font-bold text-sm sm:text-base border-[3px] border-zinc-950 shadow-[0_4px_0_#111111] active:translate-y-0.5 transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <Shuffle className="w-4 h-4" />
                    <span>Random</span>
                  </button>
                  <button
                    onClick={() => onStartPartyCup(2, twoPlayerOpponent)}
                    className="px-4 py-2.5 rounded-2xl bg-[#29B6F6] hover:bg-sky-300 text-zinc-950 font-display font-bold text-sm sm:text-base border-[3px] border-zinc-950 shadow-[0_4px_0_#111111] active:translate-y-0.5 transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    title="2P Party Cup: 7 Random Duels Tournament"
                  >
                    <Trophy className="w-4 h-4 text-zinc-950" />
                    <span>2P Cup (7 Games)</span>
                  </button>
                </div>
              </div>
            </section>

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
                    {cat}
                  </button>
                ))}
              </div>

              <div className="text-xs font-mono text-slate-300 hidden sm:block">
                Blue (P1) vs {twoPlayerOpponent === 'vs_cpu' ? 'Red (CPU)' : 'Red (P2)'}
              </div>
            </div>

            {/* Clean White-Framed Rounded-Square Icon Tile Grid (JindoBlu Style) */}
            <section className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-5">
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
          </>
        ) : (
          /* ===================== 3P / 4P PARTY ARENA HUB ===================== */
          <>
            {/* Signature JindoBlu Multi-Player Party Header & Mode Split (Matching 2P structural layout) */}
            <section className="rounded-3xl bg-[#1E2936] border-[3px] border-[#111822] shadow-[0_6px_0_#111822] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
              <div className="flex flex-col items-start gap-2">
                <div className="inline-flex flex-col items-start">
                  <div className="flex items-center gap-2.5">
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4].slice(0, playerCount).map((n, idx) => (
                        <span
                          key={n}
                          className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl border-[3px] border-zinc-950 font-display text-lg sm:text-xl font-bold text-zinc-950 flex items-center justify-center shadow-[0_3px_0_#111111]"
                          style={{ backgroundColor: BADGE_NUM_COLORS[idx] }}
                        >
                          {n}
                        </span>
                      ))}
                    </div>
                    <h1 className="font-display text-2xl sm:text-4xl font-bold text-white tracking-tight leading-none">
                      PLAYER PARTY
                    </h1>
                  </div>
                  <div className="w-full h-2.5 mt-2 rounded-full overflow-hidden flex border-2 border-zinc-950">
                    {PLAYER_COLORS.slice(0, playerCount).map((pc) => (
                      <div
                        key={pc.label}
                        className="h-full flex-1"
                        style={{ backgroundColor: pc.hex }}
                      />
                    ))}
                  </div>
                  <div className="mt-1.5 flex items-center gap-2.5">
                    <span className="px-3 py-0.5 rounded-md bg-[#111822] border border-slate-600 text-white font-display font-bold text-xs tracking-wider uppercase">
                      the PARTY CHALLENGE
                    </span>
                    <span className="text-xs font-medium text-slate-300">
                      {playerCount} Players · {GAMES_CATALOG.length} Shared Arenas · Tap Any Tile
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={() => onStartPartyCup(playerCount)}
                  className="px-4 py-2.5 rounded-2xl bg-[#22C55E] hover:bg-emerald-400 text-zinc-950 font-display font-bold text-sm sm:text-base border-[3px] border-zinc-950 shadow-[0_4px_0_#111111] active:translate-y-0.5 transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Trophy className="w-4 h-4 text-zinc-950" />
                  <span>{playerCount}P Cup (7 Games)</span>
                </button>

                <button
                  onClick={() => {
                    const pick = GAMES_CATALOG[Math.floor(Math.random() * GAMES_CATALOG.length)];
                    onSelectPartyGame(pick.id);
                  }}
                  className="px-5 py-2.5 rounded-2xl bg-[#FFC107] hover:bg-amber-300 text-zinc-950 font-display font-bold text-sm sm:text-base border-[3px] border-zinc-950 shadow-[0_4px_0_#111111] active:translate-y-0.5 transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Shuffle className="w-4 h-4" />
                  <span>Random Arena</span>
                </button>

                <div className="flex items-center gap-2 px-3 py-2 rounded-2xl bg-[#111822] border-[2.5px] border-zinc-950 text-xs font-mono font-bold text-white">
                  {PLAYER_COLORS.slice(0, playerCount).map((pc) => (
                    <span key={pc.label} className="inline-flex items-center gap-1">
                      <span
                        className="w-3.5 h-3.5 rounded-full border-2 border-zinc-950 inline-block"
                        style={{ backgroundColor: pc.hex }}
                      />
                      <span>{pc.label}</span>
                    </span>
                  ))}
                </div>
              </div>
            </section>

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
                    {cat}
                  </button>
                ))}
              </div>

              <div className="text-xs font-mono text-slate-300">
                {playerCount}-Player Same-Device Party Arenas
              </div>
            </div>

            {/* Clean White-Framed Rounded-Square Icon Tile Grid matching 2P JindoBlu Style */}
            <section className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-5">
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

                      {isPartyGame3D(game.id) && (
                        <span className="pointer-events-none absolute top-2 left-2 px-2 py-0.5 rounded-lg bg-[#FFC107] text-zinc-950 font-display text-[11px] font-bold border-2 border-zinc-950 shadow-[0_2px_0_#111111]">
                          3D
                        </span>
                      )}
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
          </>
        )}

        {/* Quiet Footer Link */}
        <footer className="pt-3 pb-6 border-t-2 border-slate-700/80 flex items-center justify-between text-xs font-semibold text-slate-300">
          <span>
            {isTwoPlayerMode
              ? `2-Player Challenge · ${TWO_PLAYER_GAMES.length} Tabletop & Touch Duels`
              : `${playerCount}-Player Party · ${GAMES_CATALOG.length} Shared-Screen Arenas`}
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
        <div className="fixed inset-0 z-50 bg-zinc-950/65 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white border-[4px] border-zinc-950 rounded-3xl overflow-hidden shadow-[0_8px_0_#111111]">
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
        <div className="fixed inset-0 z-50 bg-zinc-950/65 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white border-[4px] border-zinc-950 rounded-3xl overflow-hidden shadow-[0_8px_0_#111111]">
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
