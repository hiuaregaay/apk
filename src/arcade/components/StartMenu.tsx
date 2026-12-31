import React, { useState } from 'react';
import {
  Bot,
  Compass,
  Crosshair,
  Crown,
  Play,
  RotateCcw,
  Settings,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import pokeStackIcon from '../../assets/images/icon_poke_stack_1797775306337.jpg';
import { TwoPlayerOpponentMode } from '../types';
import { BrandLogo } from './BrandLogo';
import { FullscreenButton, PWAInstallButton } from './FullscreenInstallControls';

interface StartMenuProps {
  muted: boolean;
  twoPlayerCount: number;
  partyGameCount: number;
  soloGameCount: number;
  hasSavedAdventure?: boolean;
  savedAdventureLabel?: string;
  onOpenAdventure: () => void;
  onResumeAdventure: () => void;
  onToggleMute: () => void;
  onOpenSettings: () => void;
  onEnterSolo: () => void;
  onEnterMode: (playerCount: 2 | 3 | 4, opponent?: TwoPlayerOpponentMode) => void;
  onStartPartyCup: (playerCount: 2 | 3 | 4, opponent?: TwoPlayerOpponentMode) => void;
}

export const StartMenu: React.FC<StartMenuProps> = ({
  muted,
  twoPlayerCount,
  partyGameCount,
  soloGameCount,
  hasSavedAdventure = false,
  savedAdventureLabel,
  onOpenAdventure,
  onResumeAdventure,
  onToggleMute,
  onOpenSettings,
  onEnterSolo,
  onEnterMode,
  onStartPartyCup,
}) => {
  const [showCupPicker, setShowCupPicker] = useState(false);
  const totalCurated = twoPlayerCount + partyGameCount + soloGameCount;

  return (
    <div className="fixed inset-0 overflow-y-auto overflow-x-hidden bg-gradient-to-b from-[#FFF9F0] via-[#FFF3DF] to-[#FFEAD1] text-[#1E202B] flex flex-col justify-between pt-safe pb-safe">
      {/* Subtle Tabletop Dot Pattern + Warm Sunset Accents */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
        <div className="absolute -top-28 -left-24 w-[52vw] h-[52vh] rounded-full bg-[#FF5A36]/12 blur-[76px]" />
        <div className="absolute -bottom-28 -right-24 w-[52vw] h-[52vh] rounded-full bg-[#5B4BFF]/12 blur-[76px]" />
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[48vw] h-[30vh] rounded-full bg-[#FFB800]/14 blur-[80px]" />
        <div className="absolute inset-0 tabletop-dots" />
      </div>

      {/* Warm Peach Top Utility Bar */}
      <header className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 landscape:px-safe pt-3 short-landscape:pt-1.5 pb-1 short-landscape:pb-0 flex items-center justify-between gap-3">
        <div className="text-[11px] sm:text-xs font-mono font-bold tracking-[0.14em] text-[#5E5975] uppercase whitespace-nowrap">
          CLASHPOP · {totalCurated} Games
        </div>

        <div className="flex items-center gap-2 short-landscape:gap-1.5">
          <PWAInstallButton />
          <FullscreenButton />
          <button
            onClick={onToggleMute}
            className="w-10 h-10 short-landscape:w-9 short-landscape:h-9 rounded-xl bg-white hover:bg-[#FFEAD1] text-[#1E202B] border-[2.5px] border-[#1E202B] shadow-[0_3px_0_#1E202B] active:translate-y-0.5 flex items-center justify-center cursor-pointer transition-colors"
            aria-label={muted ? 'Unmute Sound' : 'Mute Sound'}
          >
            {muted ? (
              <VolumeX className="w-4 h-4 text-[#FF5A36]" />
            ) : (
              <Volume2 className="w-4 h-4 text-[#1E202B]" />
            )}
          </button>
          <button
            onClick={onOpenSettings}
            className="px-3 h-10 short-landscape:h-9 short-landscape:px-2.5 rounded-xl bg-[#FFB800] hover:brightness-105 text-[#1E202B] border-[2.5px] border-[#1E202B] shadow-[0_3px_0_#1E202B] active:translate-y-0.5 flex items-center gap-1.5 font-display font-bold text-xs cursor-pointer transition-colors"
            aria-label="Settings, Locker and Stats"
          >
            <Settings className="w-4 h-4" />
            <span className="hidden sm:inline">Menu</span>
          </button>
        </div>
      </header>

      {/* Main CLASHPOP Stage */}
      <main className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 landscape:px-safe py-3 sm:py-5 short-landscape:py-2 flex flex-col landscape:grid landscape:grid-cols-[1.1fr_1fr] landscape:items-center justify-center gap-5 sm:gap-6 landscape:gap-6 short-landscape:gap-3.5">
        {/* LEFT COLUMN: Brand Lockup + Adventure Banner + Cup/Bot Row */}
        <div className="w-full flex flex-col items-center landscape:items-stretch justify-center gap-4 sm:gap-5 short-landscape:gap-2.5">
          <div className="flex flex-col items-center landscape:items-start text-center landscape:text-left">
            <BrandLogo size="lg" showTagline />
            <p className="mt-2.5 short-landscape:mt-1 text-xs sm:text-sm font-semibold text-[#5E5975] tracking-wide">
              Board Adventure · {partyGameCount} Party Arenas · {twoPlayerCount} 1v1 Duels
            </p>
          </div>

          {/* Featured Adventure Mode Banner */}
          <div className="w-full max-w-4xl">
            <div className="relative overflow-hidden rounded-[22px] border-[3.5px] border-[#1E202B] bg-gradient-to-r from-[#FF5A36] via-[#FF8A00] to-[#FFB800] p-4 sm:p-5 short-landscape:p-3 shadow-[0_6px_0_#1E202B] flex flex-col sm:flex-row landscape:flex-col xl:landscape:flex-row items-center justify-between gap-3.5 short-landscape:gap-2.5">
              <div className="flex items-center gap-3.5 short-landscape:gap-2.5 text-left w-full">
                <div className="w-13 h-13 sm:w-14 sm:h-14 short-landscape:w-10 short-landscape:h-10 rounded-2xl bg-[#FFF9F0] border-[3px] border-[#1E202B] shadow-[0_3px_0_#1E202B] flex items-center justify-center shrink-0">
                  <Compass className="w-7 h-7 short-landscape:w-5 short-landscape:h-5 text-[#FF5A36]" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-mono font-bold uppercase tracking-[0.18em] text-[#1E202B]/80">
                    Board Mode · 2–4P + AI Bots · 4 Maps
                  </div>
                  <h2 className="font-display text-2xl sm:text-[28px] short-landscape:text-xl font-bold text-white ink-title-sm leading-tight">
                    ADVENTURE MODE
                  </h2>
                  <p className="text-xs short-landscape:hidden font-bold text-[#1E202B]/85 mt-0.5">
                    Spin the wheel, trigger items, and unlock gear across {partyGameCount} mini-games.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 w-full xl:landscape:w-auto shrink-0">
                {hasSavedAdventure && (
                  <button
                    onClick={onResumeAdventure}
                    className="flex-1 px-4 py-2.5 min-h-[44px] short-landscape:min-h-[38px] rounded-xl bg-[#5B4BFF] hover:brightness-110 text-white font-display font-bold text-sm short-landscape:text-xs ink-btn flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>RESUME{savedAdventureLabel ? ` · ${savedAdventureLabel}` : ''}</span>
                  </button>
                )}
                <button
                  onClick={onOpenAdventure}
                  className="flex-1 px-6 py-2.5 min-h-[44px] short-landscape:min-h-[38px] rounded-xl bg-[#10B981] hover:brightness-105 text-white font-display font-bold text-base short-landscape:text-sm ink-btn flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>{hasSavedAdventure ? 'NEW BOARD' : 'PLAY'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Showcase Classic Icons */}
          <div className="hidden sm:flex short-landscape:hidden items-center justify-center landscape:justify-start gap-3">
            <button
              type="button"
              onClick={() => onEnterMode(2, 'local_2p')}
              className="group w-[64px] h-[64px] tablet-landscape:w-14 tablet-landscape:h-14 rounded-2xl border-[3.5px] border-[#1E202B] bg-white overflow-hidden shadow-[0_4px_0_#1E202B] hover:-translate-y-0.5 transition-transform cursor-pointer"
              aria-label="Open PokéStack 2D"
            >
              <img
                src={pokeStackIcon}
                alt="PokéStack 2D"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover scale-[1.08] group-hover:scale-105 transition-transform"
              />
            </button>
            <button
              type="button"
              onClick={() => onEnterMode(2, 'local_2p')}
              className="group w-[64px] h-[64px] tablet-landscape:w-14 tablet-landscape:h-14 rounded-2xl border-[3.5px] border-[#1E202B] bg-[#FF5A36] overflow-hidden shadow-[0_4px_0_#1E202B] hover:-translate-y-0.5 transition-transform cursor-pointer flex items-center justify-center"
              aria-label="Open Basketball 2P"
            >
              <svg viewBox="0 0 80 80" className="w-11 h-11">
                <circle cx="40" cy="40" r="28" fill="#FFB800" stroke="#1E202B" strokeWidth="4.5" />
                <path d="M12 40 H68 M40 12 V68 M22 20 Q40 40 22 60 M58 20 Q40 40 58 60" fill="none" stroke="#1E202B" strokeWidth="3.5" />
              </svg>
            </button>
            <div className="pl-1.5 text-left text-[11px] font-mono text-[#5E5975] leading-snug">
              <div className="text-[#1E202B] font-bold">Classic Favorites + Vector Arenas</div>
              <div>One-Finger Controls · Instant Rematches</div>
            </div>
          </div>

          {/* Secondary Action Row */}
          <div className="w-full flex flex-col sm:flex-row items-stretch sm:items-center gap-3 short-landscape:gap-2">
            <button
              onClick={() => setShowCupPicker(true)}
              className="flex-1 px-4 py-3 short-landscape:py-2 min-h-[50px] short-landscape:min-h-[40px] rounded-2xl bg-white hover:bg-[#FFEAD1] text-[#1E202B] ink-btn flex items-center justify-center gap-2.5 cursor-pointer"
            >
              <Trophy className="w-5 h-5 text-[#FFB800] shrink-0" />
              <div className="text-left leading-tight">
                <div className="font-display text-base short-landscape:text-sm font-bold text-[#1E202B]">
                  Party Cup
                </div>
                <div className="text-[10.5px] short-landscape:hidden font-semibold text-[#5E5975]">
                  Custom 3, 5, or 7-game tournament
                </div>
              </div>
            </button>

            <button
              onClick={() => onEnterMode(2, 'vs_cpu')}
              className="sm:w-auto px-5 py-3 short-landscape:py-2 min-h-[50px] short-landscape:min-h-[40px] rounded-2xl bg-[#5B4BFF] hover:brightness-110 text-white ink-btn flex items-center justify-center gap-2 font-display font-bold text-sm cursor-pointer whitespace-nowrap"
            >
              <Bot className="w-4 h-4" />
              <span>1P vs Bot</span>
            </button>
          </div>
        </div>

        {/* RIGHT COLUMN: Tactile 2×2 Mode Grid (1P, 2P, 3P, 4P) */}
        <div className="w-full max-w-4xl grid grid-cols-2 lg:grid-cols-4 landscape:grid-cols-2 gap-3.5 short-landscape:gap-2.5">
          {/* 1 PLAYER */}
          <button
            onClick={onEnterSolo}
            className="group relative rounded-[22px] border-[3.5px] border-[#1E202B] bg-[#261F47] overflow-hidden p-4 short-landscape:p-3 text-left shadow-[0_6px_0_#1E202B] hover:-translate-y-0.5 active:translate-y-0.5 transition-transform cursor-pointer flex flex-col justify-between min-h-[146px] short-landscape:min-h-[104px]"
          >
            <div className="relative z-10 flex items-center justify-between">
              <span className="w-10 h-10 short-landscape:w-8 short-landscape:h-8 rounded-xl bg-[#FFF9F0] border-[2.5px] border-[#1E202B] flex items-center justify-center font-display text-lg short-landscape:text-base font-bold text-[#1E202B] shadow-[0_2px_0_#1E202B]">
                1P
              </span>
              <span className="text-[11px] font-mono font-bold text-[#FFB800]">
                {soloGameCount} Games
              </span>
            </div>
            <div className="relative z-10 mt-3 short-landscape:mt-1">
              <div className="font-display text-xl short-landscape:text-base font-bold text-white leading-tight">
                Solo Arena
              </div>
              <div className="text-[11px] short-landscape:text-[10px] font-semibold text-[#D6D0F0] flex items-center gap-1 mt-0.5">
                <Crosshair className="w-3 h-3 text-[#10B981]" />
                <span>Practice & High Scores</span>
              </div>
            </div>
          </button>

          {/* 2 PLAYERS */}
          <button
            onClick={() => onEnterMode(2, 'local_2p')}
            className="group relative overflow-hidden rounded-[22px] border-[3.5px] border-[#1E202B] bg-gradient-to-br from-[#FF5A36] via-[#C84B8E] to-[#5B4BFF] p-4 short-landscape:p-3 text-left shadow-[0_6px_0_#1E202B] hover:-translate-y-0.5 active:translate-y-0.5 transition-all cursor-pointer flex flex-col justify-between min-h-[146px] short-landscape:min-h-[104px]"
          >
            <div className="relative z-10 flex items-center justify-between">
              <span className="w-10 h-10 short-landscape:w-8 short-landscape:h-8 rounded-xl bg-[#FFF9F0] border-[2.5px] border-[#1E202B] flex items-center justify-center font-display text-lg short-landscape:text-base font-bold text-[#1E202B] shadow-[0_2px_0_#1E202B]">
                2P
              </span>
              <span className="text-[11px] font-mono font-bold text-white">
                {twoPlayerCount} Duels
              </span>
            </div>
            <div className="relative z-10 mt-3 short-landscape:mt-1">
              <div className="font-display text-xl short-landscape:text-base font-bold text-white leading-tight drop-shadow-[0_1.5px_0_rgba(0,0,0,0.3)]">
                2 Players
              </div>
              <div className="text-[11px] short-landscape:text-[10px] font-semibold text-white/90 mt-0.5">
                Head-to-Head Duels
              </div>
            </div>
          </button>

          {/* 3 PLAYERS */}
          <button
            onClick={() => onEnterMode(3)}
            className="group relative overflow-hidden rounded-[22px] border-[3.5px] border-[#1E202B] bg-[#10B981] p-4 short-landscape:p-3 text-left shadow-[0_6px_0_#1E202B] hover:-translate-y-0.5 active:translate-y-0.5 transition-all cursor-pointer flex flex-col justify-between min-h-[146px] short-landscape:min-h-[104px]"
          >
            <div className="relative z-10 flex items-center justify-between">
              <span className="w-10 h-10 short-landscape:w-8 short-landscape:h-8 rounded-xl bg-[#FFF9F0] border-[2.5px] border-[#1E202B] flex items-center justify-center font-display text-lg short-landscape:text-base font-bold text-[#1E202B] shadow-[0_2px_0_#1E202B]">
                3P
              </span>
              <span className="text-[11px] font-mono font-bold text-white">
                {partyGameCount} Arenas
              </span>
            </div>
            <div className="relative z-10 mt-3 short-landscape:mt-1">
              <div className="font-display text-xl short-landscape:text-base font-bold text-white leading-tight drop-shadow-[0_1.5px_0_rgba(0,0,0,0.28)]">
                3 Players
              </div>
              <div className="text-[11px] short-landscape:text-[10px] font-semibold text-white/95 mt-0.5">
                Party Arenas
              </div>
            </div>
          </button>

          {/* 4 PLAYERS */}
          <button
            onClick={() => onEnterMode(4)}
            className="group relative overflow-hidden rounded-[22px] border-[3.5px] border-[#1E202B] bg-[#FFB800] p-4 short-landscape:p-3 text-left shadow-[0_6px_0_#1E202B] hover:-translate-y-0.5 active:translate-y-0.5 transition-all cursor-pointer flex flex-col justify-between min-h-[146px] short-landscape:min-h-[104px]"
          >
            <div className="relative z-10 flex items-center justify-between">
              <span className="w-10 h-10 short-landscape:w-8 short-landscape:h-8 rounded-xl bg-[#FFF9F0] border-[2.5px] border-[#1E202B] flex items-center justify-center font-display text-lg short-landscape:text-base font-bold text-[#1E202B] shadow-[0_2px_0_#1E202B]">
                4P
              </span>
              <span className="text-[11px] font-mono font-bold text-[#1E202B]">
                {partyGameCount} Arenas
              </span>
            </div>
            <div className="relative z-10 mt-3 short-landscape:mt-1">
              <div className="font-display text-xl short-landscape:text-base font-bold text-[#1E202B] leading-tight">
                4 Players
              </div>
              <div className="text-[11px] short-landscape:text-[10px] font-bold text-[#1E202B]/80 mt-0.5">
                Party Arenas & 2v2
              </div>
            </div>
          </button>
        </div>
      </main>

      {/* Quiet Footer */}
      <footer className="relative z-10 w-full max-w-6xl mx-auto px-4 pb-3 short-landscape:hidden text-center text-[11px] font-mono text-[#7C7492]">
        CLASHPOP · No accounts · Instant couch play on one screen
      </footer>

      {/* Party Cup Player Count Picker Modal */}
      {showCupPicker && (
        <div className="fixed inset-0 z-50 bg-[#14151F]/70 backdrop-blur-[2px] flex items-center justify-center p-4 short-landscape:p-2">
          <div className="w-full max-w-md landscape:max-w-lg bg-[#FFF9F0] text-[#1E202B] border-[4px] border-[#1E202B] rounded-[26px] overflow-hidden shadow-[0_8px_0_#1E202B] animate-pop-in max-h-[92dvh] overflow-y-auto">
            <div className="px-5 py-3.5 bg-[#FFB800] border-b-[3px] border-[#1E202B] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Crown className="w-5 h-5 text-[#1E202B]" />
                <h2 className="font-display text-xl font-bold leading-none">Start Party Cup</h2>
              </div>
              <button
                onClick={() => setShowCupPicker(false)}
                className="p-2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full bg-white border-[2.5px] border-[#1E202B] shadow-[0_2px_0_#1E202B] active:translate-y-0.5 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 short-landscape:p-3 space-y-3">
              <p className="text-xs sm:text-sm short-landscape:hidden text-[#5E5975] font-semibold text-center">
                Pick your squad. Shuffle or customize <strong>3, 5, or 7 games</strong> and crown the champ.
              </p>

              <div className="grid grid-cols-1 landscape:grid-cols-2 gap-2.5">
                <button
                  onClick={() => {
                    setShowCupPicker(false);
                    onStartPartyCup(2, 'local_2p');
                  }}
                  className="w-full p-3.5 min-h-[54px] rounded-2xl bg-[#5B4BFF] hover:brightness-110 text-white ink-btn flex items-center justify-between cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-xl bg-[#FFF9F0] text-[#1E202B] border-2 border-[#1E202B] flex items-center justify-center font-display font-bold text-sm shrink-0">
                      2P
                    </span>
                    <div className="text-left">
                      <div className="font-display text-base font-bold leading-tight">2-Player Cup</div>
                      <div className="text-[10.5px] font-medium text-indigo-100">Tabletop duels</div>
                    </div>
                  </div>
                  <Users className="w-4 h-4 shrink-0" />
                </button>

                <button
                  onClick={() => {
                    setShowCupPicker(false);
                    onStartPartyCup(2, 'vs_cpu');
                  }}
                  className="w-full p-3.5 min-h-[54px] rounded-2xl bg-[#FF5A36] hover:brightness-105 text-white ink-btn flex items-center justify-between cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-xl bg-[#FFF9F0] text-[#1E202B] border-2 border-[#1E202B] flex items-center justify-center font-display font-bold text-xs shrink-0">
                      BOT
                    </span>
                    <div className="text-left">
                      <div className="font-display text-base font-bold leading-tight">1P vs Bot Cup</div>
                      <div className="text-[10.5px] font-medium text-orange-100">AI duels</div>
                    </div>
                  </div>
                  <Bot className="w-4 h-4 shrink-0" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  onClick={() => {
                    setShowCupPicker(false);
                    onStartPartyCup(3);
                  }}
                  className="p-3.5 min-h-[60px] rounded-2xl bg-[#10B981] hover:brightness-105 text-white ink-btn flex flex-col items-center justify-center gap-0.5 cursor-pointer"
                >
                  <span className="font-display text-xl font-bold">3P Cup</span>
                  <span className="text-[11px] font-semibold text-emerald-50">Party Arenas</span>
                </button>

                <button
                  onClick={() => {
                    setShowCupPicker(false);
                    onStartPartyCup(4);
                  }}
                  className="p-3.5 min-h-[60px] rounded-2xl bg-[#FFB800] hover:brightness-105 text-[#1E202B] ink-btn flex flex-col items-center justify-center gap-0.5 cursor-pointer"
                >
                  <span className="font-display text-xl font-bold">4P Cup</span>
                  <span className="text-[11px] font-bold text-[#1E202B]/75">Party Arenas</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
