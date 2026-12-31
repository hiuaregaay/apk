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
    <div className="w-full h-full max-w-2xl lg:max-w-4xl flex flex-col items-stretch justify-between gap-2 [@media(max-height:700px)]:gap-1 p-1.5 sm:p-2 [@media(max-height:700px)]:p-1 select-none">
      {/* P2 RED TOP BAR (rotated 180° for face-to-face phone play) */}
      {mode === 'local_2p' ? (
        <div
          className={`shrink-0 w-full bg-white border-[3.5px] border-[#232A32] rounded-2xl px-2.5 py-1.5 [@media(max-height:700px)]:py-1 flex items-center justify-between gap-2 shadow-[0_4px_0_#232A32] relative overflow-hidden ${
            flipTopPlayer ? 'rotate-180' : ''
          }`}
        >
          <span className="pointer-events-none absolute top-0 left-0 right-0 h-1.5 bg-[#F25041]" />
          {topControls}
        </div>
      ) : (
        <div className="shrink-0 w-full bg-white border-[3px] border-[#232A32] rounded-full px-3.5 py-1.5 [@media(max-height:700px)]:py-1 flex items-center justify-center gap-2 shadow-[0_3px_0_#232A32]">
          <span className="w-3 h-3 rounded-full bg-[#F25041] border-2 border-[#232A32] inline-block" />
          <span className="font-display font-bold text-[#232A32] text-xs tracking-wide uppercase">{cpuLabel}</span>
        </div>
      )}

      {/* CENTER FULL-SIZE GAME VIEWPORT */}
      <div className="flex-1 min-h-0 w-full relative flex items-center justify-center overflow-hidden">
        {centerContent}
      </div>

      {/* P1 BLUE BOTTOM BAR */}
      <div className="shrink-0 w-full bg-white border-[3.5px] border-[#232A32] rounded-2xl px-2.5 py-1.5 [@media(max-height:700px)]:py-1 flex items-center justify-between gap-2 shadow-[0_4px_0_#232A32] relative overflow-hidden">
        <span className="pointer-events-none absolute bottom-0 left-0 right-0 h-1.5 bg-[#1DA1E8]" />
        {bottomControls}
      </div>
    </div>
  );
};
