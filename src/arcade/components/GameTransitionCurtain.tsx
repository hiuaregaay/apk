import React from 'react';
import { Gamepad2, Sparkles } from 'lucide-react';

export interface TransitionPayload {
  title: string;
  subtitle?: string;
  accent?: string;
  phase: 'closing' | 'hold' | 'opening';
}

interface GameTransitionCurtainProps {
  transition: TransitionPayload | null;
}

export const GameTransitionCurtain: React.FC<GameTransitionCurtainProps> = ({ transition }) => {
  if (!transition) return null;

  const isClosed = transition.phase === 'closing' || transition.phase === 'hold';
  const accent = transition.accent ?? '#FFC107';

  return (
    <div
      className="fixed inset-0 z-[90] pointer-events-none flex items-center justify-center overflow-hidden"
      aria-hidden="true"
    >
      {/* Left Diagonal Arcade Door */}
      <div
        className={`absolute inset-y-0 left-0 w-[56%] bg-[#131C28] border-r-[6px] border-zinc-950 transition-transform duration-[280ms] ease-[cubic-bezier(0.65,0,0.35,1)] ${
          isClosed ? 'translate-x-0' : '-translate-x-full'
        }`}
        style={{
          clipPath: 'polygon(0 0, 100% 0, 88% 100%, 0 100%)',
        }}
      >
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage: 'radial-gradient(#ffffff 1.2px, transparent 1.2px)',
            backgroundSize: '24px 24px',
          }}
        />
        <div className="absolute inset-y-0 right-0 w-3 bg-gradient-to-b from-[#29B6F6] via-[#22C55E] to-[#FFC107]" />
      </div>

      {/* Right Diagonal Arcade Door */}
      <div
        className={`absolute inset-y-0 right-0 w-[56%] bg-[#182230] border-l-[6px] border-zinc-950 transition-transform duration-[280ms] ease-[cubic-bezier(0.65,0,0.35,1)] ${
          isClosed ? 'translate-x-0' : 'translate-x-full'
        }`}
        style={{
          clipPath: 'polygon(12% 0, 100% 0, 100% 100%, 0 100%)',
        }}
      >
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage: 'radial-gradient(#FFC107 1.2px, transparent 1.2px)',
            backgroundSize: '24px 24px',
          }}
        />
        <div className="absolute inset-y-0 left-0 w-3 bg-gradient-to-b from-[#FF3B30] via-[#FFC107] to-[#29B6F6]" />
      </div>

      {/* Center Slamming Game Card Badge */}
      <div
        className={`relative z-10 flex flex-col items-center gap-2 px-7 py-5 rounded-3xl border-[4px] border-zinc-950 bg-[#1B2430] shadow-[0_10px_0_#0A0F18] transition-all duration-200 ${
          transition.phase === 'hold'
            ? 'opacity-100 scale-100'
            : transition.phase === 'closing'
            ? 'opacity-100 scale-95'
            : 'opacity-0 scale-110'
        }`}
      >
        <div
          className="w-12 h-12 rounded-2xl border-[3px] border-zinc-950 flex items-center justify-center shadow-[0_4px_0_#0A0F18]"
          style={{ backgroundColor: accent }}
        >
          <Gamepad2 className="w-6 h-6 text-zinc-950" />
        </div>

        <div className="flex items-center gap-1.5 font-display text-2xl sm:text-3xl font-bold text-white comic-text-shadow text-center leading-tight">
          <Sparkles className="w-5 h-5 text-[#FFC107]" />
          <span>{transition.title}</span>
          <Sparkles className="w-5 h-5 text-[#FFC107]" />
        </div>

        {transition.subtitle && (
          <div className="text-xs font-mono font-bold uppercase tracking-wider text-slate-300">
            {transition.subtitle}
          </div>
        )}

        <div className="w-44 h-2.5 mt-1 rounded-full bg-[#0F172A] border-2 border-zinc-950 overflow-hidden">
          <div
            className="h-full rounded-full boot-shimmer"
            style={{
              width: '100%',
              background: `linear-gradient(90deg, ${accent}, #FFFFFF, ${accent})`,
            }}
          />
        </div>
      </div>
    </div>
  );
};
