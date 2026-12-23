import React, { useState } from 'react';
import {
  Bot,
  Crosshair,
  Crown,
  Play,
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

interface StartMenuProps {
  muted: boolean;
  twoPlayerCount: number;
  partyGameCount: number;
  soloGameCount: number;
  onToggleMute: () => void;
  onOpenSettings: () => void;
  onEnterSolo: () => void;
  onEnterMode: (playerCount: 2 | 3 | 4, opponent?: TwoPlayerOpponentMode) => void;
  onStartPartyCup: (playerCount: 2 | 3 | 4, opponent?: TwoPlayerOpponentMode) => void;
}

const NUM_COLORS = ['#29B6F6', '#FF3B30', '#22C55E', '#FFC107'];

export const StartMenu: React.FC<StartMenuProps> = ({
  muted,
  twoPlayerCount,
  partyGameCount,
  soloGameCount,
  onToggleMute,
  onOpenSettings,
  onEnterSolo,
  onEnterMode,
  onStartPartyCup,
}) => {
  const [showCupPicker, setShowCupPicker] = useState(false);

  return (
    <div className="fixed inset-0 overflow-y-auto overflow-x-hidden bg-[#182230] text-white flex flex-col justify-between pt-safe pb-safe">
      {/* Bold Diagonal JindoBlu Arcade Backdrop */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
        {/* Diagonal vibrant corner panels */}
        <div
          className="absolute -top-24 -left-24 w-[65vw] h-[65vh] bg-[#29B6F6]/20 border-[6px] border-[#111822] rotate-[-14deg]"
          style={{ borderRadius: '60px' }}
        />
        <div
          className="absolute -bottom-28 -right-24 w-[65vw] h-[65vh] bg-[#FF3B30]/20 border-[6px] border-[#111822] rotate-[-14deg]"
          style={{ borderRadius: '60px' }}
        />
        <div
          className="absolute top-[18%] right-[-8%] w-[36vw] h-[36vw] max-w-[380px] max-h-[380px] bg-[#FFC107]/14 rounded-full border-[5px] border-white/10 animate-float-drift"
        />
        <div
          className="absolute bottom-[14%] left-[-6%] w-[30vw] h-[30vw] max-w-[320px] max-h-[320px] bg-[#22C55E]/14 rounded-full border-[5px] border-white/10 animate-float-slow"
        />

        {/* Subtle Halftone Dot Grid */}
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage: 'radial-gradient(#ffffff 1.25px, transparent 1.25px)',
            backgroundSize: '26px 26px',
          }}
        />

        {/* Floating Vector Arcade Motifs */}
        <svg
          className="hidden sm:block absolute top-[16%] left-[8%] w-16 h-16 animate-float-bob opacity-75"
          viewBox="0 0 64 64"
        >
          <circle cx="32" cy="26" r="18" fill="#FF3B30" stroke="#111111" strokeWidth="4" />
          <rect x="26" y="42" width="12" height="16" rx="4" fill="#FF3B30" stroke="#111111" strokeWidth="4" />
          <circle cx="46" cy="18" r="6" fill="#FFC107" stroke="#111111" strokeWidth="3" />
        </svg>

        <svg
          className="hidden sm:block absolute top-[22%] right-[10%] w-16 h-16 animate-float-slow opacity-75"
          viewBox="0 0 64 64"
        >
          <polygon
            points="8,44 16,18 32,32 48,18 56,44 48,50 16,50"
            fill="#FFC107"
            stroke="#111111"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <circle cx="16" cy="16" r="4" fill="#FFFFFF" stroke="#111111" strokeWidth="2.5" />
          <circle cx="48" cy="16" r="4" fill="#FFFFFF" stroke="#111111" strokeWidth="2.5" />
        </svg>

        <svg
          className="hidden md:block absolute bottom-[18%] left-[12%] w-16 h-16 animate-float-drift opacity-70"
          viewBox="0 0 64 64"
        >
          <circle cx="32" cy="32" r="22" fill="#29B6F6" stroke="#111111" strokeWidth="4" />
          <circle cx="32" cy="32" r="10" fill="#0284C7" stroke="#111111" strokeWidth="3.5" />
        </svg>

        <svg
          className="hidden md:block absolute bottom-[20%] right-[11%] w-16 h-16 animate-float-bob opacity-75"
          viewBox="0 0 64 64"
        >
          <circle cx="32" cy="32" r="24" fill="#22C55E" stroke="#111111" strokeWidth="4" />
          <circle cx="32" cy="32" r="14" fill="#FFFFFF" stroke="#111111" strokeWidth="3" />
          <circle cx="32" cy="32" r="6" fill="#FF3B30" stroke="#111111" strokeWidth="2.5" />
        </svg>
      </div>

      {/* Minimal Top Utility Bar */}
      <header className="relative z-10 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-3 pb-1 flex items-center justify-between">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#111822]/90 border-2 border-slate-700 text-xs font-display font-bold tracking-wide text-slate-200">
          <Sparkles className="w-3.5 h-3.5 text-[#FFC107]" />
          <span>{twoPlayerCount + partyGameCount + soloGameCount} Local & Solo Games</span>
        </div>

        <div className="flex items-center gap-2">
          <PWAInstallButton />
          <FullscreenButton />
          <button
            onClick={onToggleMute}
            className="w-11 h-11 rounded-2xl bg-white hover:bg-amber-100 text-zinc-950 border-[3px] border-zinc-950 shadow-[0_4px_0_#111111] active:translate-y-0.5 flex items-center justify-center cursor-pointer transition-transform"
            aria-label={muted ? 'Unmute Sound' : 'Mute Sound'}
          >
            {muted ? (
              <VolumeX className="w-5 h-5 text-[#FF3B30]" />
            ) : (
              <Volume2 className="w-5 h-5 text-zinc-950" />
            )}
          </button>
          <button
            onClick={onOpenSettings}
            className="px-3.5 h-11 rounded-2xl bg-[#FFC107] hover:bg-amber-300 text-zinc-950 border-[3px] border-zinc-950 shadow-[0_4px_0_#111111] active:translate-y-0.5 flex items-center gap-1.5 font-display font-bold text-sm cursor-pointer transition-transform"
            aria-label="Controls and Settings"
          >
            <Settings className="w-4 h-4" />
            <span className="hidden sm:inline">Controls</span>
          </button>
        </div>
      </header>

      {/* Main Center Stage */}
      <main className="relative z-10 flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-4 sm:py-6 flex flex-col items-center justify-center gap-6 sm:gap-7">
        {/* Hero Title Lockup */}
        <div className="flex flex-col items-center text-center animate-pop-in">
          {/* Iconic 1 2 3 4 Color Blocks */}
          <div className="flex items-center gap-2 sm:gap-3 mb-2">
            {[1, 2, 3, 4].map((num, idx) => (
              <div
                key={num}
                className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl border-[4px] border-zinc-950 font-display font-bold text-2xl sm:text-4xl text-zinc-950 flex items-center justify-center shadow-[0_5px_0_#111111] animate-tile-enter"
                style={{
                  backgroundColor: NUM_COLORS[idx],
                  transform: `rotate(${idx % 2 === 0 ? -5 : 5}deg)`,
                  animationDelay: `${idx * 65}ms`,
                }}
              >
                {num}
              </div>
            ))}
          </div>

          <h1 className="font-display text-5xl sm:text-7xl font-bold tracking-tight leading-none text-white comic-text-shadow">
            DUELBOX
          </h1>

          {/* Iconic Blue/Red/Green/Yellow underline ribbon */}
          <div className="w-64 sm:w-96 h-3 mt-2.5 rounded-full overflow-hidden flex border-[2.5px] border-zinc-950 shadow-[0_3px_0_#111111]">
            <div className="flex-1 bg-[#29B6F6]" />
            <div className="flex-1 bg-[#FF3B30]" />
            <div className="flex-1 bg-[#22C55E]" />
            <div className="flex-1 bg-[#FFC107]" />
          </div>

          <p className="mt-2.5 text-sm sm:text-base font-display font-semibold text-slate-200 tracking-wide">
            All {twoPlayerCount + partyGameCount} Games Playable in 2P, 3P & 4P
          </p>
        </div>

        {/* Tilted Arcade Promo Showcase Icons */}
        <div className="flex items-center justify-center gap-3 sm:gap-5 -my-1 animate-pop-in" style={{ animationDelay: '100ms' }}>
          <button
            type="button"
            onClick={() => onEnterMode(2, 'local_2p')}
            className="w-20 h-20 sm:w-26 sm:h-26 rounded-2xl border-[4px] border-white bg-[#16B896] overflow-hidden shadow-[0_6px_0_#111111] -rotate-6 hover:rotate-0 hover:-translate-y-1 transition-transform cursor-pointer"
            aria-label="Preview Tug of War"
          >
            <img
              src={tugOfWarIcon}
              alt="Tug of War icon"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </button>
          <button
            type="button"
            onClick={() => onEnterMode(2, 'local_2p')}
            className="w-24 h-24 sm:w-30 sm:h-30 rounded-3xl border-[4px] border-white bg-[#29B6F6] overflow-hidden shadow-[0_8px_0_#111111] -translate-y-2 hover:scale-105 transition-transform cursor-pointer z-10"
            aria-label="Preview Air Hockey"
          >
            <img
              src={airHockeyIcon}
              alt="Air Hockey icon"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover scale-[1.14]"
            />
          </button>
          <button
            type="button"
            onClick={() => onEnterMode(2, 'local_2p')}
            className="w-20 h-20 sm:w-26 sm:h-26 rounded-2xl border-[4px] border-white bg-[#FFC107] overflow-hidden shadow-[0_6px_0_#111111] rotate-6 hover:rotate-0 hover:-translate-y-1 transition-transform cursor-pointer"
            aria-label="Preview Ping Pong"
          >
            <img
              src={pingPongIcon}
              alt="Ping Pong icon"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </button>
        </div>

        {/* Primary Player-Count Selection Cards */}
        <div className="w-full max-w-4xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
          {/* 1 PLAYER FPS */}
          <button
            onClick={onEnterSolo}
            className="group relative rounded-[28px] border-[4px] border-zinc-950 bg-[#121614] overflow-hidden p-4 sm:p-5 text-left shadow-[0_7px_0_#111111] hover:-translate-y-1 active:translate-y-1 transition-transform cursor-pointer animate-tile-enter"
            style={{ animationDelay: '90ms' }}
          >
            <img
              src={jadeSightCover}
              alt="Jade Sight 1P FPS"
              className="absolute inset-0 w-full h-full object-cover opacity-55 group-hover:opacity-70 group-hover:scale-105 transition-all duration-300"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#090C0A] via-[#090C0A]/65 to-[#090C0A]/30" />
            <div className="relative z-10 flex items-center justify-between mb-3">
              <span className="w-12 h-12 rounded-2xl bg-[#16A34A] border-[3px] border-zinc-950 flex items-center justify-center font-display text-2xl font-bold text-white shadow-[0_3px_0_#111111]">
                1P
              </span>
              <span className="px-2.5 py-1 rounded-xl bg-[#090C0A]/90 border border-[#22C55E]/70 text-[#86EFAC] text-[11px] font-mono font-bold">
                {soloGameCount} Games
              </span>
            </div>
            <div className="relative z-10 font-display text-2xl font-bold text-white comic-text-shadow leading-tight">
              1 Player
            </div>
            <div className="relative z-10 text-xs font-bold text-[#D9F99D] mt-0.5 flex items-center gap-1">
              <Crosshair className="w-3.5 h-3.5 text-[#4ADE80]" />
              Roblox-Inspired Solo
            </div>
            <div className="relative z-10 mt-3 flex items-center gap-1.5 text-xs font-display font-bold text-white bg-[#15803D] border-2 border-zinc-950 rounded-xl px-3 py-1.5 w-fit shadow-[0_2px_0_#111111] group-hover:bg-[#22C55E] group-hover:text-zinc-950 transition-colors">
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Play 1P</span>
            </div>
          </button>

          {/* 2 PLAYERS */}
          <button
            onClick={() => onEnterMode(2, 'local_2p')}
            className="group relative rounded-[28px] border-[4px] border-zinc-950 bg-gradient-to-br from-[#29B6F6] via-[#29B6F6] to-[#FF3B30] p-4 sm:p-5 text-left shadow-[0_7px_0_#111111] hover:-translate-y-1 active:translate-y-1 transition-transform cursor-pointer animate-tile-enter"
            style={{ animationDelay: '140ms' }}
          >
            <div className="flex items-center justify-between mb-3">
              <span className="w-12 h-12 rounded-2xl bg-white border-[3px] border-zinc-950 flex items-center justify-center font-display text-2xl font-bold text-zinc-950 shadow-[0_3px_0_#111111]">
                2P
              </span>
              <span className="px-2.5 py-1 rounded-xl bg-[#111822] text-white text-[11px] font-mono font-bold">
                {twoPlayerCount + partyGameCount} Games
              </span>
            </div>
            <div className="font-display text-2xl font-bold text-white comic-text-shadow leading-tight">
              2 Players
            </div>
            <div className="text-xs font-bold text-white/95 mt-0.5">
              Duels + Party Arenas
            </div>
            <div className="mt-3 flex items-center gap-1.5 text-xs font-display font-bold text-zinc-950 bg-white border-2 border-zinc-950 rounded-xl px-3 py-1.5 w-fit shadow-[0_2px_0_#111111] group-hover:bg-[#FFC107] transition-colors">
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Play 2P</span>
            </div>
          </button>

          {/* 3 PLAYERS */}
          <button
            onClick={() => onEnterMode(3)}
            className="group relative rounded-[28px] border-[4px] border-zinc-950 bg-[#22C55E] p-4 sm:p-5 text-left shadow-[0_7px_0_#111111] hover:-translate-y-1 active:translate-y-1 transition-transform cursor-pointer animate-tile-enter"
            style={{ animationDelay: '210ms' }}
          >
            <div className="flex items-center justify-between mb-3">
              <span className="w-12 h-12 rounded-2xl bg-white border-[3px] border-zinc-950 flex items-center justify-center font-display text-2xl font-bold text-zinc-950 shadow-[0_3px_0_#111111]">
                3P
              </span>
              <span className="px-2.5 py-1 rounded-xl bg-[#111822] text-white text-[11px] font-mono font-bold">
                {twoPlayerCount + partyGameCount} Games
              </span>
            </div>
            <div className="font-display text-2xl font-bold text-white comic-text-shadow leading-tight">
              3 Players
            </div>
            <div className="text-xs font-bold text-zinc-950 mt-0.5">
              Arenas + Tri-Duel Brackets
            </div>
            <div className="mt-3 flex items-center gap-1.5 text-xs font-display font-bold text-zinc-950 bg-white border-2 border-zinc-950 rounded-xl px-3 py-1.5 w-fit shadow-[0_2px_0_#111111] group-hover:bg-[#FFC107] transition-colors">
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Play 3P</span>
            </div>
          </button>

          {/* 4 PLAYERS */}
          <button
            onClick={() => onEnterMode(4)}
            className="group relative rounded-[28px] border-[4px] border-zinc-950 bg-[#FFC107] p-4 sm:p-5 text-left shadow-[0_7px_0_#111111] hover:-translate-y-1 active:translate-y-1 transition-transform cursor-pointer animate-tile-enter"
            style={{ animationDelay: '280ms' }}
          >
            <div className="flex items-center justify-between mb-3">
              <span className="w-12 h-12 rounded-2xl bg-white border-[3px] border-zinc-950 flex items-center justify-center font-display text-2xl font-bold text-zinc-950 shadow-[0_3px_0_#111111]">
                4P
              </span>
              <span className="px-2.5 py-1 rounded-xl bg-[#111822] text-white text-[11px] font-mono font-bold">
                {twoPlayerCount + partyGameCount} Games
              </span>
            </div>
            <div className="font-display text-2xl font-bold text-zinc-950 leading-tight">
              4 Players
            </div>
            <div className="text-xs font-bold text-zinc-900 mt-0.5">
              Arenas + Brackets & 2v2
            </div>
            <div className="mt-3 flex items-center gap-1.5 text-xs font-display font-bold text-zinc-950 bg-white border-2 border-zinc-950 rounded-xl px-3 py-1.5 w-fit shadow-[0_2px_0_#111111] group-hover:bg-[#29B6F6] transition-colors">
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Play 4P</span>
            </div>
          </button>
        </div>

        {/* Secondary Action Row: Party Cup 7-Game Tournament + Solo vs Bot */}
        <div className="w-full max-w-3xl flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 animate-tile-enter" style={{ animationDelay: '340ms' }}>
          <button
            onClick={() => setShowCupPicker(true)}
            className="flex-1 px-6 py-3.5 rounded-2xl bg-[#1E2936] hover:bg-[#263445] border-[3.5px] border-[#FFC107] text-white shadow-[0_6px_0_#111111] active:translate-y-0.5 transition-all flex items-center justify-center gap-3 cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-[#FFC107] border-2 border-zinc-950 flex items-center justify-center shrink-0 animate-pulse-badge">
              <Trophy className="w-5 h-5 text-zinc-950" />
            </div>
            <div className="text-left">
              <div className="font-display text-lg font-bold leading-none text-[#FFC107]">
                Party Cup Tournament
              </div>
              <div className="text-[11px] font-semibold text-slate-300 mt-0.5">
                7 random games · Crown the overall champion!
              </div>
            </div>
          </button>

          <button
            onClick={() => onEnterMode(2, 'vs_cpu')}
            className="sm:w-auto px-5 py-3.5 rounded-2xl bg-white hover:bg-rose-50 border-[3.5px] border-zinc-950 text-zinc-950 shadow-[0_6px_0_#111111] active:translate-y-0.5 transition-all flex items-center justify-center gap-2 font-display font-bold text-base cursor-pointer whitespace-nowrap"
          >
            <Bot className="w-5 h-5 text-[#FF3B30]" />
            <span>1P vs Bot</span>
          </button>
        </div>
      </main>

      {/* Quiet Footer */}
      <footer className="relative z-10 w-full max-w-5xl mx-auto px-4 pb-3 text-center text-[11px] font-mono text-slate-400">
        No accounts · No waiting · Instant couch play on one screen
      </footer>

      {/* Party Cup Player Count Picker Modal */}
      {showCupPicker && (
        <div className="fixed inset-0 z-50 bg-[#0F172A]/80 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white text-zinc-950 border-[4px] border-zinc-950 rounded-[30px] overflow-hidden shadow-[0_10px_0_#111111] animate-pop-in">
            <div className="px-6 py-4 bg-[#FFC107] border-b-[3px] border-zinc-950 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Crown className="w-6 h-6 text-zinc-950 fill-white" />
                <h2 className="font-display text-2xl font-bold leading-none">
                  Start 7-Game Cup
                </h2>
              </div>
              <button
                onClick={() => setShowCupPicker(false)}
                className="p-2 rounded-xl bg-white border-2 border-zinc-950 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <p className="text-xs sm:text-sm text-zinc-600 font-medium text-center">
                Pick your squad! We’ll shuffle <strong>7 unique games</strong> and crown the winner on the podium.
              </p>

              <button
                onClick={() => {
                  setShowCupPicker(false);
                  onStartPartyCup(2, 'local_2p');
                }}
                className="w-full p-3.5 rounded-2xl bg-[#29B6F6] hover:bg-sky-300 border-[3px] border-zinc-950 shadow-[0_4px_0_#111111] active:translate-y-0.5 flex items-center justify-between cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-xl bg-white border-2 border-zinc-950 flex items-center justify-center font-display font-bold text-lg">
                    2P
                  </span>
                  <div className="text-left">
                    <div className="font-display text-lg font-bold leading-tight text-zinc-950">
                      2-Player Challenge Cup
                    </div>
                    <div className="text-[11px] font-bold text-sky-950">
                      7 random tabletop & touch duels
                    </div>
                  </div>
                </div>
                <Users className="w-5 h-5 text-zinc-950" />
              </button>

              <button
                onClick={() => {
                  setShowCupPicker(false);
                  onStartPartyCup(2, 'vs_cpu');
                }}
                className="w-full p-3.5 rounded-2xl bg-[#FF3B30] hover:bg-rose-500 text-white border-[3px] border-zinc-950 shadow-[0_4px_0_#111111] active:translate-y-0.5 flex items-center justify-between cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-xl bg-white text-zinc-950 border-2 border-zinc-950 flex items-center justify-center font-display font-bold text-lg">
                    AI
                  </span>
                  <div className="text-left">
                    <div className="font-display text-lg font-bold leading-tight">
                      1P vs Bot Cup
                    </div>
                    <div className="text-[11px] font-bold text-rose-100">
                      7 random duels against the CPU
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
                  className="p-3.5 rounded-2xl bg-[#22C55E] hover:bg-emerald-400 border-[3px] border-zinc-950 shadow-[0_4px_0_#111111] active:translate-y-0.5 flex flex-col items-center gap-1 cursor-pointer"
                >
                  <span className="font-display text-2xl font-bold text-zinc-950">3P Cup</span>
                  <span className="text-[11px] font-bold text-emerald-950">7 Party Arenas</span>
                </button>

                <button
                  onClick={() => {
                    setShowCupPicker(false);
                    onStartPartyCup(4);
                  }}
                  className="p-3.5 rounded-2xl bg-[#FFC107] hover:bg-amber-300 border-[3px] border-zinc-950 shadow-[0_4px_0_#111111] active:translate-y-0.5 flex flex-col items-center gap-1 cursor-pointer"
                >
                  <span className="font-display text-2xl font-bold text-zinc-950">4P Cup</span>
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
