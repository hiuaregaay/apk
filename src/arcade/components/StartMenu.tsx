import React, { useState } from 'react';
import {
  Bot,
  Compass,
  Crosshair,
  Crown,
  Dices,
  Play,
  RotateCcw,
  Settings,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import airHockeyIcon from '../../assets/images/icon_air_hockey_1797612424621.jpg';
import pingPongIcon from '../../assets/images/icon_ping_pong_1797612424584.jpg';
import tugOfWarIcon from '../../assets/images/icon_tug_of_war_1797612424055.jpg';
import jadeSightCover from '../../assets/images/solo_jade_fps_cover_1797937318550.jpg';
import { TwoPlayerOpponentMode } from '../types';
import { FullscreenButton, PWAInstallButton } from './FullscreenInstallControls';
import { STICKMAN_PLAYER_COLORS, StickmanIcon } from './StickmanBadge';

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

  return (
    <div className="fixed inset-0 overflow-y-auto overflow-x-hidden bg-[#1D2B3E] text-white flex flex-col justify-between pt-safe pb-safe">
      {/* Bold Glossy Stickman Party Backdrop */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
        <div
          className="absolute -top-24 -left-24 w-[65vw] h-[65vh] bg-[#007AFF]/20 border-[6px] border-[#1a1a2e] rotate-[-14deg]"
          style={{ borderRadius: '60px' }}
        />
        <div
          className="absolute -bottom-28 -right-24 w-[65vw] h-[65vh] bg-[#FF3B30]/20 border-[6px] border-[#1a1a2e] rotate-[-14deg]"
          style={{ borderRadius: '60px' }}
        />
        <div className="absolute top-[18%] right-[-8%] w-[36vw] h-[36vw] max-w-[380px] max-h-[380px] bg-[#FFCC00]/16 rounded-full border-[5px] border-white/10 animate-float-drift" />
        <div className="absolute bottom-[14%] left-[-6%] w-[30vw] h-[30vw] max-w-[320px] max-h-[320px] bg-[#34C759]/16 rounded-full border-[5px] border-white/10 animate-float-slow" />

        {/* Subtle Halftone Dot Grid */}
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage: 'radial-gradient(#ffffff 1.25px, transparent 1.25px)',
            backgroundSize: '26px 26px',
          }}
        />
      </div>

      {/* Minimal Top Utility Bar */}
      <header className="relative z-10 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-3 pb-1 flex items-center justify-between">
        <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#111822]/90 border-[2.5px] border-[#1a1a2e] shadow-[0_3px_0_#1a1a2e] text-xs font-display font-bold tracking-wide text-slate-100">
          <Sparkles className="w-3.5 h-3.5 text-[#FFCC00]" />
          <span>{twoPlayerCount + partyGameCount + soloGameCount} Games · Party Board</span>
        </div>

        <div className="flex items-center gap-2">
          <PWAInstallButton />
          <FullscreenButton />
          <button
            onClick={onToggleMute}
            className="w-11 h-11 rounded-2xl bg-white hover:bg-amber-100 text-[#1a1a2e] border-[3px] border-[#1a1a2e] shadow-[0_5px_0_#1a1a2e] active:translate-y-1 flex items-center justify-center cursor-pointer transition-transform"
            aria-label={muted ? 'Unmute Sound' : 'Mute Sound'}
          >
            {muted ? (
              <VolumeX className="w-5 h-5 text-[#FF3B30]" />
            ) : (
              <Volume2 className="w-5 h-5 text-[#1a1a2e]" />
            )}
          </button>
          <button
            onClick={onOpenSettings}
            className="px-3.5 h-11 rounded-2xl bg-[#FFCC00] hover:bg-amber-300 text-[#1a1a2e] border-[3px] border-[#1a1a2e] shadow-[0_5px_0_#1a1a2e] active:translate-y-1 flex items-center gap-1.5 font-display font-bold text-sm cursor-pointer transition-transform"
            aria-label="Controls and Settings"
          >
            <Settings className="w-4 h-4" />
            <span className="hidden sm:inline">Controls</span>
          </button>
        </div>
      </header>

      {/* Main Center Stage */}
      <main className="relative z-10 flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-3 sm:py-5 flex flex-col items-center justify-center gap-5 sm:gap-6">
        {/* Hero Title Lockup + 4 Stickman Player Color Squad */}
        <div className="flex flex-col items-center text-center animate-pop-in">
          <div className="flex items-center gap-2 sm:gap-3 mb-2">
            {[1, 2, 3, 4].map((num, idx) => (
              <div
                key={num}
                className="relative overflow-hidden w-14 h-14 sm:w-16 sm:h-16 rounded-2xl border-[3.5px] border-[#1a1a2e] font-display font-bold flex flex-col items-center justify-center shadow-[0_5px_0_#1a1a2e] animate-tile-enter"
                style={{
                  backgroundColor: STICKMAN_PLAYER_COLORS[idx],
                  transform: `rotate(${idx % 2 === 0 ? -5 : 5}deg)`,
                  animationDelay: `${idx * 60}ms`,
                }}
              >
                <span className="absolute inset-0 gloss-icon-sheen pointer-events-none" />
                <StickmanIcon
                  color={idx === 3 ? '#1a1a2e' : '#FFFFFF'}
                  size={34}
                  pose={idx % 2 === 0 ? 'cheer' : 'run'}
                  className="relative z-10"
                />
                <span
                  className="relative z-10 -mt-1 text-[10px] font-display font-bold leading-none"
                  style={{ color: idx === 3 ? '#1a1a2e' : '#FFFFFF' }}
                >
                  P{num}
                </span>
              </div>
            ))}
          </div>

          <h1 className="font-display text-5xl sm:text-7xl font-bold tracking-tight leading-none text-white comic-text-shadow">
            DUELBOX
          </h1>

          {/* Signature Red / Blue / Green / Yellow Ribbon */}
          <div className="w-64 sm:w-96 h-3.5 mt-2.5 rounded-full overflow-hidden flex border-[3px] border-[#1a1a2e] shadow-[0_4px_0_#1a1a2e]">
            <div className="flex-1 bg-[#FF3B30]" />
            <div className="flex-1 bg-[#007AFF]" />
            <div className="flex-1 bg-[#34C759]" />
            <div className="flex-1 bg-[#FFCC00]" />
          </div>

          <p className="mt-2.5 text-sm sm:text-base font-display font-semibold text-slate-100 tracking-wide">
            Stickman Party Board Adventure + {twoPlayerCount + partyGameCount} Couch Games
          </p>
        </div>

        {/* FEATURED STICKMAN PARTY BOARD ADVENTURE BANNER */}
        <div className="w-full max-w-4xl animate-pop-in" style={{ animationDelay: '70ms' }}>
          <div className="relative overflow-hidden rounded-3xl border-[4px] border-[#1a1a2e] bg-gradient-to-r from-[#FF3B30] via-[#FF9500] to-[#FFCC00] p-4 sm:p-5 shadow-[0_6px_0_#1a1a2e] flex flex-col sm:flex-row items-center justify-between gap-3.5">
            <div className="flex items-center gap-3.5 text-left">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white border-[3.5px] border-[#1a1a2e] shadow-[0_4px_0_#1a1a2e] flex items-center justify-center shrink-0">
                <Dices className="w-8 h-8 text-[#FF3B30]" />
              </div>
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#1a1a2e] text-[#FFCC00] text-[11px] font-display font-bold uppercase tracking-wider">
                  <Compass className="w-3.5 h-3.5" />
                  <span>2–4P Board Party Mode</span>
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white comic-text-shadow leading-tight mt-0.5">
                  ADVENTURE MODE
                </h2>
                <p className="text-xs sm:text-sm font-bold text-[#1a1a2e]">
                  Roll dice, race for Trophy Pedestals & battle in mini-games!
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 w-full sm:w-auto shrink-0">
              {hasSavedAdventure && (
                <button
                  onClick={onResumeAdventure}
                  className="relative overflow-hidden flex-1 sm:flex-initial px-4 py-3 min-h-[48px] rounded-2xl bg-[#007AFF] hover:bg-sky-500 text-white font-display font-bold text-sm sm:text-base border-[3.5px] border-[#1a1a2e] shadow-[0_5px_0_#1a1a2e] active:translate-y-1 transition-transform flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>RESUME{savedAdventureLabel ? ` · ${savedAdventureLabel}` : ''}</span>
                </button>
              )}
              <button
                onClick={onOpenAdventure}
                className="relative overflow-hidden flex-1 sm:flex-initial px-6 py-3 min-h-[48px] rounded-2xl bg-[#34C759] hover:bg-emerald-400 text-[#1a1a2e] font-display font-bold text-lg border-[3.5px] border-[#1a1a2e] shadow-[0_5px_0_#1a1a2e] active:translate-y-1 transition-transform flex items-center justify-center gap-2 cursor-pointer"
              >
                <span className="absolute inset-0 gloss-icon-sheen pointer-events-none" />
                <Play className="w-5 h-5 fill-current relative z-10" />
                <span className="relative z-10">{hasSavedAdventure ? 'NEW BOARD' : 'PLAY'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Tilted Arcade Promo Showcase Icons */}
        <div className="hidden sm:flex items-center justify-center gap-4 -my-1 animate-pop-in" style={{ animationDelay: '100ms' }}>
          <button
            type="button"
            onClick={() => onEnterMode(2, 'local_2p')}
            className="w-20 h-20 rounded-2xl border-[3.5px] border-white bg-[#16B896] overflow-hidden shadow-[0_5px_0_#1a1a2e] -rotate-6 hover:rotate-0 hover:-translate-y-1 transition-transform cursor-pointer"
            aria-label="Preview Tug of War"
          >
            <img src={tugOfWarIcon} alt="Tug of War icon" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
          </button>
          <button
            type="button"
            onClick={() => onEnterMode(2, 'local_2p')}
            className="w-24 h-24 rounded-3xl border-[4px] border-white bg-[#007AFF] overflow-hidden shadow-[0_6px_0_#1a1a2e] -translate-y-1 hover:scale-105 transition-transform cursor-pointer z-10"
            aria-label="Preview Air Hockey"
          >
            <img src={airHockeyIcon} alt="Air Hockey icon" referrerPolicy="no-referrer" className="w-full h-full object-cover scale-[1.14]" />
          </button>
          <button
            type="button"
            onClick={() => onEnterMode(2, 'local_2p')}
            className="w-20 h-20 rounded-2xl border-[3.5px] border-white bg-[#FFCC00] overflow-hidden shadow-[0_5px_0_#1a1a2e] rotate-6 hover:rotate-0 hover:-translate-y-1 transition-transform cursor-pointer"
            aria-label="Preview Ping Pong"
          >
            <img src={pingPongIcon} alt="Ping Pong icon" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
          </button>
        </div>

        {/* Primary Player-Count Selection Cards */}
        <div className="w-full max-w-4xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
          {/* 1 PLAYER FPS */}
          <button
            onClick={onEnterSolo}
            className="group relative rounded-3xl border-[4px] border-[#1a1a2e] bg-[#121614] overflow-hidden p-4 sm:p-5 text-left shadow-[0_6px_0_#1a1a2e] hover:-translate-y-1 active:translate-y-1 transition-transform cursor-pointer animate-tile-enter"
            style={{ animationDelay: '90ms' }}
          >
            <img
              src={jadeSightCover}
              alt="Jade Sight 1P FPS"
              className="absolute inset-0 w-full h-full object-cover opacity-55 group-hover:opacity-70 group-hover:scale-105 transition-all duration-300"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#090C0A] via-[#090C0A]/65 to-[#090C0A]/30" />
            <div className="relative z-10 flex items-center justify-between mb-3">
              <span className="w-12 h-12 rounded-2xl bg-[#FF3B30] border-[3px] border-[#1a1a2e] flex items-center justify-center font-display text-2xl font-bold text-white shadow-[0_3px_0_#1a1a2e]">
                1P
              </span>
              <span className="px-2.5 py-1 rounded-full bg-[#090C0A]/90 border-2 border-[#34C759] text-[#86EFAC] text-[11px] font-mono font-bold">
                {soloGameCount} Games
              </span>
            </div>
            <div className="relative z-10 font-display text-2xl font-bold text-white comic-text-shadow leading-tight">
              1 Player
            </div>
            <div className="relative z-10 text-xs font-bold text-[#D9F99D] mt-0.5 flex items-center gap-1">
              <Crosshair className="w-3.5 h-3.5 text-[#34C759]" />
              Roblox-Inspired Solo
            </div>
            <div className="relative z-10 mt-3 flex items-center gap-1.5 text-xs font-display font-bold text-[#1a1a2e] bg-[#34C759] border-[2.5px] border-[#1a1a2e] rounded-full px-3.5 py-1.5 w-fit shadow-[0_3px_0_#1a1a2e] group-hover:bg-emerald-300 transition-colors">
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>PLAY</span>
            </div>
          </button>

          {/* 2 PLAYERS */}
          <button
            onClick={() => onEnterMode(2, 'local_2p')}
            className="group relative overflow-hidden rounded-3xl border-[4px] border-[#1a1a2e] bg-gradient-to-br from-[#FF3B30] to-[#007AFF] p-4 sm:p-5 text-left shadow-[0_6px_0_#1a1a2e] hover:-translate-y-1 active:translate-y-1 transition-transform cursor-pointer animate-tile-enter"
            style={{ animationDelay: '140ms' }}
          >
            <div className="relative z-10 flex items-center justify-between mb-3">
              <span className="w-12 h-12 rounded-2xl bg-white border-[3px] border-[#1a1a2e] flex items-center justify-center font-display text-2xl font-bold text-[#1a1a2e] shadow-[0_3px_0_#1a1a2e]">
                2P
              </span>
              <span className="px-2.5 py-1 rounded-full bg-[#1a1a2e] text-white text-[11px] font-mono font-bold">
                {twoPlayerCount + partyGameCount} Games
              </span>
            </div>
            <div className="relative z-10 font-display text-2xl font-bold text-white comic-text-shadow leading-tight">
              2 Players
            </div>
            <div className="relative z-10 text-xs font-bold text-white/95 mt-0.5">
              Duels + Party Arenas
            </div>
            <div className="relative z-10 mt-3 flex items-center gap-1.5 text-xs font-display font-bold text-[#1a1a2e] bg-white border-[2.5px] border-[#1a1a2e] rounded-full px-3.5 py-1.5 w-fit shadow-[0_3px_0_#1a1a2e] group-hover:bg-[#FFCC00] transition-colors">
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>PLAY</span>
            </div>
          </button>

          {/* 3 PLAYERS */}
          <button
            onClick={() => onEnterMode(3)}
            className="group relative overflow-hidden rounded-3xl border-[4px] border-[#1a1a2e] bg-[#34C759] p-4 sm:p-5 text-left shadow-[0_6px_0_#1a1a2e] hover:-translate-y-1 active:translate-y-1 transition-transform cursor-pointer animate-tile-enter"
            style={{ animationDelay: '210ms' }}
          >
            <div className="relative z-10 flex items-center justify-between mb-3">
              <span className="w-12 h-12 rounded-2xl bg-white border-[3px] border-[#1a1a2e] flex items-center justify-center font-display text-2xl font-bold text-[#1a1a2e] shadow-[0_3px_0_#1a1a2e]">
                3P
              </span>
              <span className="px-2.5 py-1 rounded-full bg-[#1a1a2e] text-white text-[11px] font-mono font-bold">
                {twoPlayerCount + partyGameCount} Games
              </span>
            </div>
            <div className="relative z-10 font-display text-2xl font-bold text-white comic-text-shadow leading-tight">
              3 Players
            </div>
            <div className="relative z-10 text-xs font-bold text-[#1a1a2e] mt-0.5">
              Arenas + Tri-Duel Brackets
            </div>
            <div className="relative z-10 mt-3 flex items-center gap-1.5 text-xs font-display font-bold text-[#1a1a2e] bg-white border-[2.5px] border-[#1a1a2e] rounded-full px-3.5 py-1.5 w-fit shadow-[0_3px_0_#1a1a2e] group-hover:bg-[#FFCC00] transition-colors">
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>PLAY</span>
            </div>
          </button>

          {/* 4 PLAYERS */}
          <button
            onClick={() => onEnterMode(4)}
            className="group relative overflow-hidden rounded-3xl border-[4px] border-[#1a1a2e] bg-[#FFCC00] p-4 sm:p-5 text-left shadow-[0_6px_0_#1a1a2e] hover:-translate-y-1 active:translate-y-1 transition-transform cursor-pointer animate-tile-enter"
            style={{ animationDelay: '280ms' }}
          >
            <div className="relative z-10 flex items-center justify-between mb-3">
              <span className="w-12 h-12 rounded-2xl bg-white border-[3px] border-[#1a1a2e] flex items-center justify-center font-display text-2xl font-bold text-[#1a1a2e] shadow-[0_3px_0_#1a1a2e]">
                4P
              </span>
              <span className="px-2.5 py-1 rounded-full bg-[#1a1a2e] text-white text-[11px] font-mono font-bold">
                {twoPlayerCount + partyGameCount} Games
              </span>
            </div>
            <div className="relative z-10 font-display text-2xl font-bold text-[#1a1a2e] leading-tight">
              4 Players
            </div>
            <div className="relative z-10 text-xs font-bold text-zinc-900 mt-0.5">
              Arenas + Brackets & 2v2
            </div>
            <div className="relative z-10 mt-3 flex items-center gap-1.5 text-xs font-display font-bold text-[#1a1a2e] bg-white border-[2.5px] border-[#1a1a2e] rounded-full px-3.5 py-1.5 w-fit shadow-[0_3px_0_#1a1a2e] group-hover:bg-[#007AFF] group-hover:text-white transition-colors">
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>PLAY</span>
            </div>
          </button>
        </div>

        {/* Secondary Action Row: Party Cup 7-Game Tournament + Solo vs Bot */}
        <div className="w-full max-w-3xl flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 animate-tile-enter" style={{ animationDelay: '340ms' }}>
          <button
            onClick={() => setShowCupPicker(true)}
            className="flex-1 px-6 py-3.5 min-h-[54px] rounded-2xl bg-[#1E2936] hover:bg-[#263445] border-[3.5px] border-[#FFCC00] text-white shadow-[0_5px_0_#1a1a2e] active:translate-y-1 transition-all flex items-center justify-center gap-3 cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-[#FFCC00] border-[2.5px] border-[#1a1a2e] flex items-center justify-center shrink-0 animate-pulse-badge">
              <Trophy className="w-5 h-5 text-[#1a1a2e]" />
            </div>
            <div className="text-left">
              <div className="font-display text-lg font-bold leading-none text-[#FFCC00]">
                Party Cup Tournament
              </div>
              <div className="text-[11px] font-semibold text-slate-300 mt-0.5">
                7 random games · Crown the overall champion!
              </div>
            </div>
          </button>

          <button
            onClick={() => onEnterMode(2, 'vs_cpu')}
            className="sm:w-auto px-5 py-3.5 min-h-[54px] rounded-2xl bg-white hover:bg-rose-50 border-[3.5px] border-[#1a1a2e] text-[#1a1a2e] shadow-[0_5px_0_#1a1a2e] active:translate-y-1 transition-all flex items-center justify-center gap-2 font-display font-bold text-base cursor-pointer whitespace-nowrap"
          >
            <Bot className="w-5 h-5 text-[#FF3B30]" />
            <span>1P vs Bot</span>
          </button>
        </div>
      </main>

      {/* Quiet Footer */}
      <footer className="relative z-10 w-full max-w-5xl mx-auto px-4 pb-3 text-center text-[11px] font-mono text-slate-400">
        No accounts · Instant couch play on one screen
      </footer>

      {/* Party Cup Player Count Picker Modal */}
      {showCupPicker && (
        <div className="fixed inset-0 z-50 bg-[#0F172A]/80 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#FFFDF7] text-[#1a1a2e] border-[4px] border-[#1a1a2e] rounded-3xl overflow-hidden shadow-[0_8px_0_#1a1a2e] animate-pop-in">
            <div className="px-6 py-4 bg-[#FFCC00] border-b-[4px] border-[#1a1a2e] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Crown className="w-6 h-6 text-[#1a1a2e] fill-white" />
                <h2 className="font-display text-2xl font-bold leading-none">
                  Start 7-Game Cup
                </h2>
              </div>
              <button
                onClick={() => setShowCupPicker(false)}
                className="p-2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-2xl bg-white border-[3px] border-[#1a1a2e] shadow-[0_3px_0_#1a1a2e] active:translate-y-0.5 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <p className="text-xs sm:text-sm text-zinc-600 font-semibold text-center">
                Pick your squad! Shuffle <strong>7 unique games</strong> and crown the winner on the podium.
              </p>

              <button
                onClick={() => {
                  setShowCupPicker(false);
                  onStartPartyCup(2, 'local_2p');
                }}
                className="w-full p-3.5 min-h-[56px] rounded-2xl bg-[#007AFF] hover:bg-sky-500 text-white border-[3.5px] border-[#1a1a2e] shadow-[0_5px_0_#1a1a2e] active:translate-y-1 transition-transform flex items-center justify-between cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-xl bg-white text-[#1a1a2e] border-2 border-[#1a1a2e] flex items-center justify-center font-display font-bold text-lg">
                    2P
                  </span>
                  <div className="text-left">
                    <div className="font-display text-lg font-bold leading-tight">
                      2-Player Challenge Cup
                    </div>
                    <div className="text-[11px] font-bold text-sky-100">
                      7 random tabletop & touch duels
                    </div>
                  </div>
                </div>
                <Users className="w-5 h-5" />
              </button>

              <button
                onClick={() => {
                  setShowCupPicker(false);
                  onStartPartyCup(2, 'vs_cpu');
                }}
                className="w-full p-3.5 min-h-[56px] rounded-2xl bg-[#FF3B30] hover:bg-rose-500 text-white border-[3.5px] border-[#1a1a2e] shadow-[0_5px_0_#1a1a2e] active:translate-y-1 transition-transform flex items-center justify-between cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-xl bg-white text-[#1a1a2e] border-2 border-[#1a1a2e] flex items-center justify-center font-display font-bold text-lg">
                    BOT
                  </span>
                  <div className="text-left">
                    <div className="font-display text-lg font-bold leading-tight">
                      1P vs Bot Cup
                    </div>
                    <div className="text-[11px] font-bold text-rose-100">
                      7 random duels against the AI Bot
                    </div>
                  </div>
                </div>
                <Bot className="w-5 h-5" />
              </button>

              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => {
                    setShowCupPicker(false);
                    onStartPartyCup(3);
                  }}
                  className="p-3.5 min-h-[68px] rounded-2xl bg-[#34C759] hover:bg-emerald-400 border-[3.5px] border-[#1a1a2e] shadow-[0_5px_0_#1a1a2e] active:translate-y-1 transition-transform flex flex-col items-center justify-center gap-1 cursor-pointer"
                >
                  <span className="font-display text-2xl font-bold text-[#1a1a2e]">3P Cup</span>
                  <span className="text-[11px] font-bold text-emerald-950">7 Party Arenas</span>
                </button>

                <button
                  onClick={() => {
                    setShowCupPicker(false);
                    onStartPartyCup(4);
                  }}
                  className="p-3.5 min-h-[68px] rounded-2xl bg-[#FFCC00] hover:bg-amber-300 border-[3.5px] border-[#1a1a2e] shadow-[0_5px_0_#1a1a2e] active:translate-y-1 transition-transform flex flex-col items-center justify-center gap-1 cursor-pointer"
                >
                  <span className="font-display text-2xl font-bold text-[#1a1a2e]">4P Cup</span>
                  <span className="text-[11px] font-bold text-amber-950">7 Party Arenas</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

