import React, { useMemo, useState } from 'react';
import {
  Compass,
  Crown,
  Flame,
  Home,
  Play,
  Settings,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { GAMES_CATALOG } from '../data/gamesCatalog';
import { SOLO_GAMES, SoloGameId } from '../solo/soloCatalog';
import { TWO_PLAYER_GAMES } from '../twoPlayer/twoPlayerCatalog';
import { TwoPlayerCoverArt } from '../twoPlayer/TwoPlayerCoverArt';
import {
  ArcadeSettings,
  BotDifficulty,
  GameCatalogEntry,
  GameId,
  TwoPlayerCatalogEntry,
  TwoPlayerCategory,
  TwoPlayerGameId,
  TwoPlayerOpponentMode,
} from '../types';
import { BrandLogo } from './BrandLogo';
import { GameCoverArt } from './GameCoverArt';
import { FullscreenButton } from './FullscreenInstallControls';
import { TwoPlayerPreGameModal } from './TwoPlayerPreGameModal';

interface ArcadeLauncherProps {
  soloMode: boolean;
  onEnterSoloMode: () => void;
  onSelectSoloGame: (gameId: SoloGameId) => void;
  playerCount: 2 | 3 | 4;
  onChangePlayerCount: (cnt: 2 | 3 | 4) => void;
  twoPlayerOpponent: TwoPlayerOpponentMode;
  onChangeTwoPlayerOpponent: (mode: TwoPlayerOpponentMode) => void;
  botDifficulty: BotDifficulty;
  onChangeBotDifficulty: (diff: BotDifficulty) => void;
  sessionScores: { p1: number; p2: number };
  arcadeSettings: ArcadeSettings;
  hasSavedAdventure?: boolean;
  savedAdventureLabel?: string;
  onOpenAdventure: () => void;
  onResumeAdventure: () => void;
  onToggleMute: () => void;
  onSelectTwoPlayerGame: (
    gameId: TwoPlayerGameId,
    opponentOverride?: TwoPlayerOpponentMode,
    difficultyOverride?: BotDifficulty,
  ) => void;
  onSelectPartyGame: (gameId: GameId) => void;
  onStartPartyCup: (playerCount: 2 | 3 | 4, opponent?: TwoPlayerOpponentMode) => void;
  onBackToMenu: () => void;
  onOpenSettings: () => void;
  onOpenLocker?: () => void;
  onOpenCredits: () => void;
  playerStreaks?: number[];
  dailyChallenge?: {
    game: GameCatalogEntry;
    playerCount: 3 | 4;
    streak: number;
    bestStreak: number;
    completedToday: boolean;
    totalDailyCrowns: number;
  };
  onStartDailyChallenge?: () => void;
}

const DUEL_CATEGORIES: TwoPlayerCategory[] = [
  'All',
  'Sports & Physics',
  'Reflex & Duel',
  'Board & Strategy',
];

/** Flat bold-ink player pawn avatar for bottom scoreboard dock */
const ScorePawn: React.FC<{ color: string; score: number; label: string; streak?: number }> = ({
  color,
  score,
  label,
  streak = 0,
}) => (
  <div className="relative flex flex-col items-center shrink-0 select-none" aria-label={`${label} score ${score}`}>
    {streak >= 2 && (
      <span className="absolute -top-2.5 -right-2 z-10 px-1.5 py-0.5 rounded-full bg-[#FFB800] border-2 border-[#1E202B] text-[#1E202B] font-display font-bold text-[10px] leading-none flex items-center gap-0.5 shadow-[0_2px_0_#1E202B]">
        <Flame className="w-2.5 h-2.5 text-[#FF5A36] fill-[#FF5A36]" />
        {streak}
      </span>
    )}
    <svg viewBox="0 0 68 78" className="w-12 h-14 sm:w-14 sm:h-16 drop-shadow-[0_3px_0_rgba(0,0,0,0.28)]">
      <path
        d="M8 74 C8 48 16 38 34 38 C52 38 60 48 60 74 Z"
        fill={color}
        stroke="#1E202B"
        strokeWidth="4.5"
        strokeLinejoin="round"
      />
      <circle
        cx="34"
        cy="22"
        r="16.5"
        fill={color}
        stroke="#1E202B"
        strokeWidth="4.5"
      />
      <ellipse cx="28" cy="15" rx="5.5" ry="3.2" fill="#FFFFFF" opacity="0.32" transform="rotate(-24 28 15)" />
      <text
        x="34"
        y="64"
        textAnchor="middle"
        fill="#FFFFFF"
        fontFamily="Bricolage Grotesque, sans-serif"
        fontWeight="800"
        fontSize="24"
      >
        {score}
      </text>
    </svg>
  </div>
);

/** Classic bold-ink gold trophy icon */
const TrophyIcon: React.FC = () => (
  <svg viewBox="0 0 36 36" className="w-6 h-6 sm:w-7 sm:h-7 shrink-0" aria-hidden="true">
    <path
      d="M7 9 H29 V14 C29 18 26 20 23 20 M7 9 V14 C7 18 10 20 13 20"
      fill="none"
      stroke="#1E202B"
      strokeWidth="4.5"
      strokeLinecap="round"
    />
    <path
      d="M11 6 H25 V15 C25 20 22 23 18 23 C14 23 11 20 11 15 Z"
      fill="#FFF9F0"
      stroke="#1E202B"
      strokeWidth="3"
      strokeLinejoin="round"
    />
    <rect x="16" y="23" width="4" height="5" fill="#D49200" stroke="#1E202B" strokeWidth="2.4" />
    <rect x="11" y="28" width="14" height="4.5" rx="1.8" fill="#5B4BFF" stroke="#1E202B" strokeWidth="2.6" />
    <ellipse cx="16" cy="12" rx="2.2" ry="4" fill="#FFB800" opacity="0.85" />
  </svg>
);

export const ArcadeLauncher: React.FC<ArcadeLauncherProps> = ({
  soloMode,
  onEnterSoloMode,
  onSelectSoloGame,
  playerCount,
  onChangePlayerCount,
  twoPlayerOpponent,
  botDifficulty,
  onChangeBotDifficulty,
  sessionScores,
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
  onOpenLocker,
  playerStreaks,
  dailyChallenge,
  onStartDailyChallenge,
}) => {
  const [duelCategory, setDuelCategory] = useState<TwoPlayerCategory>('All');
  const [collectionFilter, setCollectionFilter] = useState<'all' | 'classic'>('all');
  const [selectedDuelGame, setSelectedDuelGame] = useState<TwoPlayerCatalogEntry | null>(null);
  const [guidePartyGame, setGuidePartyGame] = useState<GameCatalogEntry | null>(null);

  const isTwoPlayerMode = !soloMode && playerCount === 2;

  const filteredDuelGames = useMemo(() => {
    return TWO_PLAYER_GAMES.filter((g) => {
      if (collectionFilter === 'classic' && !g.isClassic) return false;
      if (duelCategory !== 'All' && g.category !== duelCategory) return false;
      return true;
    });
  }, [duelCategory, collectionFilter]);

  const filteredPartyGames = useMemo(() => {
    if (collectionFilter === 'classic') return GAMES_CATALOG.filter((g) => g.isClassic);
    return GAMES_CATALOG;
  }, [collectionFilter]);

  return (
    <div className="fixed inset-0 flex flex-col bg-[#FFF9F0] text-[#1E202B] overflow-hidden">
      {/* Warm Peach CLASHPOP Header Bar */}
      <header className="shrink-0 z-20 bg-[#FFEAD1] border-b-[3px] border-[#1E202B]/15 pt-safe px-2.5 sm:px-6 py-2 flex items-center justify-between gap-2">
        {/* Left: Home & Settings */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onBackToMenu}
            className="w-10 h-10 sm:w-11 sm:h-11 rounded-[14px] bg-white hover:bg-[#FFF3DF] text-[#1E202B] border-[2.5px] border-[#1E202B] shadow-[0_3px_0_#1E202B] active:translate-y-0.5 flex items-center justify-center shrink-0 cursor-pointer"
            aria-label="Main Menu"
          >
            <Home className="w-5 h-5 stroke-[2.5]" />
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="w-10 h-10 sm:w-11 sm:h-11 rounded-[14px] bg-[#261F47] hover:brightness-110 text-white border-[2.5px] border-[#1E202B] shadow-[0_3px_0_#1E202B] active:translate-y-0.5 flex items-center justify-center shrink-0 cursor-pointer"
            aria-label="Settings"
          >
            <Settings className="w-5 h-5 stroke-[2.5]" />
          </button>
        </div>

        {/* Center: CLASHPOP Wordmark */}
        <div className="py-0.5">
          <BrandLogo size="sm" />
        </div>

        {/* Right: Locker, Sound & Fullscreen */}
        <div className="flex items-center gap-1.5 shrink-0">
          {onOpenLocker && (
            <button
              type="button"
              onClick={onOpenLocker}
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-[14px] bg-[#FFB800] hover:brightness-105 text-[#1E202B] border-[2.5px] border-[#1E202B] shadow-[0_3px_0_#1E202B] active:translate-y-0.5 flex items-center justify-center cursor-pointer"
              aria-label="Gear Locker and Stats"
            >
              <Crown className="w-5 h-5 stroke-[2.5]" />
            </button>
          )}
          <button
            onClick={onToggleMute}
            className="w-10 h-10 sm:w-11 sm:h-11 rounded-[14px] bg-[#261F47] hover:brightness-110 text-white border-[2.5px] border-[#1E202B] shadow-[0_3px_0_#1E202B] active:translate-y-0.5 flex items-center justify-center cursor-pointer"
            aria-label={arcadeSettings.muted ? 'Unmute Sound' : 'Mute Sound'}
          >
            {arcadeSettings.muted ? (
              <VolumeX className="w-5 h-5 text-[#FF5A36]" />
            ) : (
              <Volume2 className="w-5 h-5 text-white" />
            )}
          </button>
          <div className="hidden sm:block">
            <FullscreenButton compact />
          </div>
        </div>
      </header>

      {/* Warm Cream Mode Switcher Strip */}
      <div className="shrink-0 bg-[#FFF3DF] border-b-2 border-[#EED9BF] px-2.5 sm:px-6 py-2 flex items-center justify-center gap-1.5 sm:gap-2">
        <div
          className="grid grid-cols-4 sm:flex sm:items-center gap-1.5 w-full sm:w-auto max-w-xl"
          role="tablist"
          aria-label="Player mode"
        >
          <button
            role="tab"
            aria-selected={isTwoPlayerMode}
            onClick={() => onChangePlayerCount(2)}
            className={`px-2 sm:px-3.5 py-1.5 rounded-xl font-display font-bold text-[11px] sm:text-sm whitespace-nowrap cursor-pointer border-[2.5px] transition-all text-center ${
              isTwoPlayerMode
                ? 'bg-[#5B4BFF] text-white border-[#1E202B] shadow-[0_2px_0_#1E202B]'
                : 'bg-white text-[#5E5975] border-transparent hover:text-[#1E202B]'
            }`}
          >
            2P Duels
          </button>
          <button
            role="tab"
            aria-selected={!soloMode && playerCount === 3}
            onClick={() => onChangePlayerCount(3)}
            className={`px-2 sm:px-3.5 py-1.5 rounded-xl font-display font-bold text-[11px] sm:text-sm whitespace-nowrap cursor-pointer border-[2.5px] transition-all text-center ${
              !soloMode && playerCount === 3
                ? 'bg-[#10B981] text-white border-[#1E202B] shadow-[0_2px_0_#1E202B]'
                : 'bg-white text-[#5E5975] border-transparent hover:text-[#1E202B]'
            }`}
          >
            3P Party
          </button>
          <button
            role="tab"
            aria-selected={!soloMode && playerCount === 4}
            onClick={() => onChangePlayerCount(4)}
            className={`px-2 sm:px-3.5 py-1.5 rounded-xl font-display font-bold text-[11px] sm:text-sm whitespace-nowrap cursor-pointer border-[2.5px] transition-all text-center ${
              !soloMode && playerCount === 4
                ? 'bg-[#FFB800] text-[#1E202B] border-[#1E202B] shadow-[0_2px_0_#1E202B]'
                : 'bg-white text-[#5E5975] border-transparent hover:text-[#1E202B]'
            }`}
          >
            4P Party
          </button>
          <button
            role="tab"
            aria-selected={soloMode}
            onClick={onEnterSoloMode}
            className={`px-2 sm:px-3.5 py-1.5 rounded-xl font-display font-bold text-[11px] sm:text-sm whitespace-nowrap cursor-pointer border-[2.5px] transition-all text-center ${
              soloMode
                ? 'bg-[#261F47] text-white border-[#1E202B] shadow-[0_2px_0_#1E202B]'
                : 'bg-white text-[#5E5975] border-transparent hover:text-[#1E202B]'
            }`}
          >
            1P Solo
          </button>
        </div>
      </div>

      {/* Scrollable Bold-Ink Square Game Grid */}
      <main className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 pt-3 pb-24 sm:pb-28 tabletop-dots">
        <div className="max-w-5xl mx-auto">
          {/* Featured Adventure Mode & Daily Party Challenge Cards */}
          <div
            className={`grid gap-3 mb-3.5 ${
              dailyChallenge && onStartDailyChallenge ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'
            }`}
          >
            {/* Adventure Mode Card */}
            <div className="rounded-2xl border-[3px] border-[#1E202B] bg-gradient-to-r from-[#FF5A36] via-[#FF8A00] to-[#FFB800] p-3 sm:p-3.5 shadow-[0_4px_0_#1E202B] flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-[#FFF9F0] border-[2.5px] border-[#1E202B] shadow-[0_2px_0_#1E202B] flex items-center justify-center shrink-0">
                  <Compass className="w-6 h-6 text-[#FF5A36]" />
                </div>
                <div className="min-w-0">
                  <div className="font-display font-bold text-base leading-tight text-white uppercase tracking-wide truncate drop-shadow-[0_1.5px_0_rgba(30,32,43,0.45)]">
                    Adventure Mode
                  </div>
                  <div className="text-[11px] font-bold text-[#1E202B]/85 truncate">
                    {hasSavedAdventure && savedAdventureLabel
                      ? `Saved: ${savedAdventureLabel}`
                      : 'Board · 2–4P + AI Bots · 4 Maps'}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {hasSavedAdventure && (
                  <button
                    type="button"
                    onClick={onResumeAdventure}
                    className="px-2.5 sm:px-3.5 py-2 rounded-xl bg-[#5B4BFF] hover:brightness-110 text-white border-[2.5px] border-[#1E202B] shadow-[0_3px_0_#1E202B] active:translate-y-0.5 font-display font-bold text-xs whitespace-nowrap cursor-pointer"
                  >
                    Resume
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenAdventure}
                  className="px-3 sm:px-4 py-2 rounded-xl bg-[#10B981] hover:brightness-105 text-white border-[2.5px] border-[#1E202B] shadow-[0_3px_0_#1E202B] active:translate-y-0.5 font-display font-bold text-xs whitespace-nowrap cursor-pointer flex items-center gap-1"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>{hasSavedAdventure ? 'New' : 'Play'}</span>
                </button>
              </div>
            </div>

            {/* Daily Party Challenge Card */}
            {dailyChallenge && onStartDailyChallenge && (
              <div className="rounded-2xl border-[3px] border-[#1E202B] bg-gradient-to-r from-[#EDE9FE] via-[#FFF9F0] to-[#FEF3C7] p-3 sm:p-3.5 shadow-[0_4px_0_#1E202B] flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="relative w-11 h-11 rounded-xl border-[2.5px] border-[#1E202B] shadow-[0_2px_0_#1E202B] overflow-hidden shrink-0 bg-white">
                    <GameCoverArt game={dailyChallenge.game} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-display font-bold text-base leading-tight text-[#1E202B] uppercase tracking-wide truncate">
                        Daily Challenge
                      </span>
                      <span className="px-1.5 py-0.5 rounded-md bg-[#FFB800] border border-[#1E202B] font-display font-bold text-[10px] leading-none text-[#1E202B] shrink-0">
                        {dailyChallenge.streak}d Streak
                      </span>
                    </div>
                    <div className="text-[11px] font-bold text-[#5E5975] truncate">
                      {dailyChallenge.game.title} · {dailyChallenge.playerCount}P vs Bots ·{' '}
                      {dailyChallenge.completedToday ? 'Crown Claimed' : '+1 Crown + Gear'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onStartDailyChallenge}
                  className={`px-3 sm:px-4 py-2 rounded-xl border-[2.5px] border-[#1E202B] shadow-[0_3px_0_#1E202B] active:translate-y-0.5 font-display font-bold text-xs whitespace-nowrap cursor-pointer flex items-center gap-1 shrink-0 ${
                    dailyChallenge.completedToday
                      ? 'bg-white hover:bg-[#FFF3DF] text-[#1E202B]'
                      : 'bg-[#5B4BFF] hover:brightness-110 text-white'
                  }`}
                >
                  <Crown
                    className={`w-3.5 h-3.5 ${
                      dailyChallenge.completedToday ? 'text-[#FFB800] fill-[#FFB800]' : 'text-[#FFB800] fill-[#FFB800]'
                    }`}
                  />
                  <span>{dailyChallenge.completedToday ? 'Replay' : 'Play Daily'}</span>
                </button>
              </div>
            )}
          </div>

          {soloMode ? (
            /* 1-PLAYER SOLO GAMES */
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
              {SOLO_GAMES.map((game) => {
                let bestScore = 0;
                try {
                  bestScore = parseInt(localStorage.getItem(game.bestScoreKey) || '0', 10) || 0;
                } catch {
                  bestScore = 0;
                }
                return (
                  <button
                    key={game.id}
                    type="button"
                    onClick={() => onSelectSoloGame(game.id)}
                    className="group relative aspect-square w-full ink-card overflow-hidden flex flex-col justify-between p-3 text-left transition-transform hover:-translate-y-0.5 active:translate-y-0.5 cursor-pointer animate-tile-enter"
                    style={{
                      background: `linear-gradient(155deg, ${game.accentHex} 0%, #261F47 100%)`,
                    }}
                  >
                    <div className="flex items-start justify-between w-full">
                      <span className="px-2 py-0.5 rounded-lg bg-[#FFF9F0] text-[#1E202B] font-display font-bold text-[10px] border-2 border-[#1E202B]">
                        1P
                      </span>
                      {bestScore > 0 && (
                        <span className="px-2 py-0.5 rounded-lg bg-[#FFB800] text-[#1E202B] font-mono font-bold text-[10px] border-2 border-[#1E202B]">
                          {bestScore}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-center flex-1">
                      <span className="w-14 h-14 rounded-2xl bg-white/25 border-[3px] border-[#1E202B] flex items-center justify-center">
                        <Play className="w-8 h-8 text-white fill-white" />
                      </span>
                    </div>
                    <div className="font-display font-bold text-lg sm:text-xl leading-[0.95] ink-title uppercase text-left break-words">
                      {game.title}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : isTwoPlayerMode ? (
            <>
              {/* Category Filter Bar */}
              <div className="flex items-center gap-1.5 mb-3 overflow-x-auto pb-0.5">
                {DUEL_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setCollectionFilter('all');
                      setDuelCategory(cat);
                    }}
                    className={`px-3 py-1 rounded-xl font-display font-bold text-[11px] sm:text-xs whitespace-nowrap cursor-pointer border-2 transition-colors ${
                      collectionFilter === 'all' && duelCategory === cat
                        ? 'bg-[#261F47] text-white border-[#1E202B]'
                        : 'bg-white text-[#5E5975] border-[#EED9BF] hover:border-[#1E202B]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setCollectionFilter((f) => (f === 'classic' ? 'all' : 'classic'))}
                  className={`px-3 py-1 rounded-xl font-display font-bold text-[11px] sm:text-xs whitespace-nowrap cursor-pointer border-2 transition-colors ${
                    collectionFilter === 'classic'
                      ? 'bg-[#FFB800] text-[#1E202B] border-[#1E202B]'
                      : 'bg-white text-[#5E5975] border-[#EED9BF] hover:border-[#1E202B]'
                  }`}
                >
                  Classic ({TWO_PLAYER_GAMES.filter((g) => g.isClassic).length})
                </button>
              </div>

              {/* Signature Square Ink-Outlined Card Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
                {filteredDuelGames.map((game, idx) => (
                  <button
                    key={game.id}
                    type="button"
                    onClick={() => setSelectedDuelGame(game)}
                    style={{ animationDelay: `${Math.min(idx, 12) * 24}ms` }}
                    className="group relative aspect-square w-full ink-card overflow-visible bg-white transition-transform duration-150 ease-out hover:-translate-y-1 hover:scale-[1.02] active:scale-[0.96] active:translate-y-0.5 cursor-pointer icon-card-opt animate-tile-enter"
                  >
                    <span className="absolute inset-0 rounded-[17px] overflow-hidden block">
                      <TwoPlayerCoverArt game={game} />
                      <span
                        className="absolute inset-x-0 bottom-0 h-1/2 pointer-events-none"
                        style={{
                          background:
                            'linear-gradient(180deg, rgba(20,21,31,0) 0%, rgba(20,21,31,0.52) 100%)',
                        }}
                      />
                    </span>

                    {game.isNew && (
                      <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-10 px-2.5 py-0.5 rounded-lg bg-[#FFB800] border-[3px] border-[#1E202B] shadow-[0_2px_0_rgba(0,0,0,0.2)] -rotate-[4deg] font-display font-bold text-xs text-[#1E202B] leading-none tracking-wide">
                        NEW!
                      </span>
                    )}
                    {!game.isNew && game.isClassic && (
                      <span className="absolute top-2 left-2 z-10 px-1.5 py-0.5 rounded-md bg-[#FFF9F0] text-[#1E202B] border-2 border-[#1E202B] font-display font-bold text-[9px] leading-none tracking-wide">
                        CLASSIC
                      </span>
                    )}

                    <span className="absolute inset-x-2 bottom-2 z-10 block text-left font-display font-bold text-[19px] xs:text-[21px] sm:text-[18px] md:text-[19px] leading-[0.95] uppercase ink-title">
                      {game.title}
                    </span>
                  </button>
                ))}
              </div>
            </>
          ) : (
            /* 3P / 4P PARTY ARENAS */
            <>
              <div className="flex items-center gap-1.5 mb-3 overflow-x-auto pb-0.5">
                <button
                  type="button"
                  onClick={() => setCollectionFilter('all')}
                  className={`px-3 py-1 rounded-xl font-display font-bold text-[11px] sm:text-xs whitespace-nowrap cursor-pointer border-2 transition-colors ${
                    collectionFilter === 'all'
                      ? 'bg-[#261F47] text-white border-[#1E202B]'
                      : 'bg-white text-[#5E5975] border-[#EED9BF] hover:border-[#1E202B]'
                  }`}
                >
                  All ({GAMES_CATALOG.length})
                </button>
                <button
                  type="button"
                  onClick={() => setCollectionFilter('classic')}
                  className={`px-3 py-1 rounded-xl font-display font-bold text-[11px] sm:text-xs whitespace-nowrap cursor-pointer border-2 transition-colors ${
                    collectionFilter === 'classic'
                      ? 'bg-[#FFB800] text-[#1E202B] border-[#1E202B]'
                      : 'bg-white text-[#5E5975] border-[#EED9BF] hover:border-[#1E202B]'
                  }`}
                >
                  Classic ({GAMES_CATALOG.filter((g) => g.isClassic).length})
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
                {filteredPartyGames.map((game, idx) => (
                  <button
                    key={game.id}
                    type="button"
                    onClick={() => onSelectPartyGame(game.id)}
                    style={{ animationDelay: `${Math.min(idx, 12) * 24}ms` }}
                    className="group relative aspect-square w-full ink-card overflow-hidden bg-white transition-transform duration-150 ease-out hover:-translate-y-1 hover:scale-[1.02] active:scale-[0.96] active:translate-y-0.5 cursor-pointer icon-card-opt animate-tile-enter"
                  >
                    <GameCoverArt game={game} />
                    <span
                      className="absolute inset-x-0 bottom-0 h-1/2 pointer-events-none"
                      style={{
                        background:
                          'linear-gradient(180deg, rgba(20,21,31,0) 0%, rgba(20,21,31,0.52) 100%)',
                      }}
                    />
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-lg bg-[#261F47]/90 text-white font-display font-bold text-[10px]">
                      {playerCount}P
                    </span>
                    <span className="absolute top-2 right-2 flex items-center gap-1">
                      {dailyChallenge?.game.id === game.id && (
                        <span className="px-1.5 py-0.5 rounded-md bg-[#FFB800] text-[#1E202B] border-2 border-[#1E202B] font-display font-bold text-[9px] leading-none">
                          DAILY
                        </span>
                      )}
                      {game.isClassic && (
                        <span className="px-1.5 py-0.5 rounded-md bg-[#FFF9F0] text-[#1E202B] border-2 border-[#1E202B] font-display font-bold text-[9px] leading-none">
                          CLASSIC
                        </span>
                      )}
                    </span>
                    <span className="absolute inset-x-2 bottom-2 z-10 block text-left font-display font-bold text-[18px] sm:text-[19px] leading-[0.95] uppercase ink-title">
                      {game.title}
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </main>

      {/* Pinned Deep Indigo-Plum Bottom Score & Tournament Dock */}
      {!soloMode && (
        <div className="fixed bottom-0 inset-x-0 z-30 pointer-events-none pb-safe">
          <div className="relative bg-[#261F47] border-t-[3.5px] border-[#1E202B] px-3 sm:px-6 h-16 sm:h-[70px] flex items-center justify-between gap-2 sm:gap-4 pointer-events-auto shadow-[0_-4px_18px_rgba(20,21,31,0.22)]">
            <div className="-mt-6 sm:-mt-7">
              <ScorePawn color="#FF5A36" score={sessionScores.p2} label="Red" streak={playerStreaks?.[1] ?? 0} />
            </div>

            <button
              type="button"
              onClick={() =>
                onStartPartyCup(playerCount, isTwoPlayerMode ? twoPlayerOpponent : undefined)
              }
              className="flex-1 max-w-xs h-12 sm:h-[52px] px-3 sm:px-5 rounded-2xl bg-[#FFB800] hover:brightness-105 border-[3px] border-[#1E202B] shadow-[0_4px_0_#1E202B] active:translate-y-0.5 flex items-center justify-center gap-1.5 sm:gap-2.5 cursor-pointer"
            >
              <TrophyIcon />
              <span className="font-display font-extrabold text-[#1E202B] text-xs sm:text-sm leading-tight uppercase tracking-wide text-center">
                {isTwoPlayerMode ? 'Play Tournament' : `${playerCount}P Party Cup`}
              </span>
              <TrophyIcon />
            </button>

            <div className="-mt-6 sm:-mt-7">
              <ScorePawn color="#5B4BFF" score={sessionScores.p1} label="Blue" streak={playerStreaks?.[0] ?? 0} />
            </div>
          </div>
        </div>
      )}

      {/* Pre-Game Color-Framed Modal + Bot Difficulty Slider */}
      {selectedDuelGame && (
        <TwoPlayerPreGameModal
          game={selectedDuelGame}
          initialDifficulty={botDifficulty}
          onClose={() => setSelectedDuelGame(null)}
          onStart={(opponent, diff) => {
            const gameId = selectedDuelGame.id;
            setSelectedDuelGame(null);
            onChangeBotDifficulty(diff);
            onSelectTwoPlayerGame(gameId, opponent, diff);
          }}
        />
      )}

      {/* Party Game Rules Fallback Modal */}
      {guidePartyGame && (
        <div className="fixed inset-0 z-50 bg-[#14151F]/70 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#FFF9F0] border-[4px] border-[#1E202B] rounded-[26px] overflow-hidden shadow-[0_8px_0_rgba(0,0,0,0.28)]">
            <div className="flex items-center justify-between px-5 py-4 bg-[#FFEAD1] border-b-[3px] border-[#1E202B]">
              <h3 className="font-display text-2xl font-bold text-[#1E202B]">
                {guidePartyGame.title}
              </h3>
              <button
                type="button"
                onClick={() => setGuidePartyGame(null)}
                className="p-2 rounded-full bg-white border-2 border-[#1E202B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-2 text-sm text-[#3E3B52]">
              {guidePartyGame.howToPlay.map((s, i) => (
                <p key={i}>
                  <strong>{i + 1}.</strong> {s}
                </p>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
