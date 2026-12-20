import React from 'react';
import { TwoPlayerOpponentMode } from '../../types';

interface DualPromptOverlayProps {
  mode: TwoPlayerOpponentMode;
  flipTopPlayer: boolean;
  text: React.ReactNode;
  variant?: 'pill' | 'card' | 'status';
  className?: string;
}

/**
 * Renders an upright prompt near P1 (bottom) and, in face-to-face 2P mode,
 * a mirrored 180°-rotated copy near P2 (top) so both players can read every
 * word, equation, turn state, or instruction without craning their necks.
 */
export const DualPromptOverlay: React.FC<DualPromptOverlayProps> = ({
  mode,
  flipTopPlayer,
  text,
  variant = 'pill',
  className = '',
}) => {
  const showMirroredTop = mode === 'local_2p' && flipTopPlayer;

  const baseStyle =
    variant === 'card'
      ? 'px-5 py-1.5 rounded-2xl bg-white border-[3px] border-zinc-950 shadow-[0_4px_0_#111111] text-zinc-950 font-display font-bold text-xl sm:text-2xl tracking-wider'
      : variant === 'status'
        ? 'px-3.5 py-1 rounded-full bg-zinc-950/90 border-2 border-amber-400 text-[11px] font-display font-bold text-amber-200 shadow-[0_3px_0_#111111]'
        : 'px-3.5 py-1 rounded-full bg-zinc-950/88 border-2 border-white/40 text-[11px] font-display font-bold text-amber-300 shadow-[0_3px_0_#111111]';

  return (
    <>
      {showMirroredTop && (
        <div
          className={`pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-10 rotate-180 whitespace-nowrap ${baseStyle} ${className}`}
        >
          {text}
        </div>
      )}
      <div
        className={`pointer-events-none absolute ${
          showMirroredTop ? 'bottom-2' : 'top-2'
        } left-1/2 -translate-x-1/2 z-10 whitespace-nowrap ${baseStyle} ${className}`}
      >
        {text}
      </div>
    </>
  );
};
