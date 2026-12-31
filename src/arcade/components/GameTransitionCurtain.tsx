import React from 'react';
import { BrandLogo } from './BrandLogo';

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
  const accent = transition.accent ?? '#5B4BFF';

  return (
    <div
      className={`fixed inset-0 z-[90] pointer-events-none flex items-center justify-center overflow-hidden bg-gradient-to-b from-[#FFF9F0] to-[#FFEAD1] transition-opacity duration-250 ease-out ${
        isClosed ? 'opacity-100' : 'opacity-0'
      }`}
      aria-hidden="true"
    >
      <div
        className={`flex flex-col items-center gap-3 px-6 transition-transform duration-250 ease-out ${
          transition.phase === 'hold'
            ? 'scale-100 translate-y-0'
            : transition.phase === 'closing'
              ? 'scale-92 translate-y-2'
              : 'scale-106 -translate-y-1'
        }`}
      >
        <div className="animate-logo-wipe">
          <BrandLogo size="lg" />
        </div>
        <div
          className="mt-1 px-4 py-1.5 rounded-full text-white font-display font-bold text-sm sm:text-base tracking-widest uppercase border-[2.5px] border-[#1E202B] shadow-[0_3px_0_#1E202B]"
          style={{ backgroundColor: accent }}
        >
          {transition.title}
        </div>
        {transition.subtitle && (
          <div className="text-[11px] font-sans font-bold text-[#5E5975] tracking-wide">
            {transition.subtitle}
          </div>
        )}
      </div>
    </div>
  );
};
