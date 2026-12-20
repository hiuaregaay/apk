import React from 'react';

interface SplitPhoneFrameProps {
  mode: 'local_2p' | 'vs_cpu';
  flipTopPlayer: boolean;
  topControls: React.ReactNode;
  bottomControls: React.ReactNode;
  centerContent: React.ReactNode;
  cpuLabel?: string;
}

/**
 * Shared head-to-head portrait phone layout:
 * - P2 (Red) controls pinned cleanly to the TOP (rotated 180° when facing each other)
 * - Full-bleed game viewport filling the center
 * - P1 (Blue) controls pinned cleanly to the BOTTOM
 */
export const SplitPhoneFrame: React.FC<SplitPhoneFrameProps> = ({
  mode,
  flipTopPlayer,
  topControls,
  bottomControls,
  centerContent,
  cpuLabel = 'CPU OPPONENT',
}) => {
  return (
    <div className="w-full h-full max-w-2xl lg:max-w-4xl flex flex-col items-stretch justify-between gap-1.5 select-none">
      {/* P2 RED TOP BAR (rotated 180° for face-to-face phone play) */}
      {mode === 'local_2p' ? (
        <div
          className={`shrink-0 w-full bg-[#131C28] border-[3px] border-rose-500/80 rounded-2xl px-2 py-1.5 flex items-center justify-between gap-2 shadow-[0_4px_0_#111111] ${
            flipTopPlayer ? 'rotate-180' : ''
          }`}
        >
          {topControls}
        </div>
      ) : (
        <div className="shrink-0 w-full bg-[#131C28] border-[2.5px] border-rose-500/60 rounded-xl px-3 py-1 flex items-center justify-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
          <span className="font-display font-bold text-rose-400 text-xs tracking-wide">{cpuLabel}</span>
        </div>
      )}

      {/* CENTER FULL-SIZE GAME VIEWPORT */}
      <div className="flex-1 min-h-0 w-full relative flex items-center justify-center overflow-hidden">
        {centerContent}
      </div>

      {/* P1 BLUE BOTTOM BAR */}
      <div className="shrink-0 w-full bg-[#131C28] border-[3px] border-sky-400/85 rounded-2xl px-2 py-1.5 flex items-center justify-between gap-2 shadow-[0_4px_0_#111111]">
        {bottomControls}
      </div>
    </div>
  );
};
