import React from 'react';

interface FourCornerFrameProps {
  playerCount: 3 | 4;
  teamMode: boolean;
  flipTopPlayer: boolean;
  /** Index 0=P1(Blue), 1=P2(Red), 2=P3(Green), 3=P4(Yellow) */
  controls: [React.ReactNode, React.ReactNode, React.ReactNode, React.ReactNode];
  centerContent: React.ReactNode;
}

/**
 * Real simultaneous 3P / 4P / 2v2 Teams shared-phone layout:
 * - TOP (rotated 180° when flipTopPlayer=true):
 *     - In 4P: P4 (Yellow) on top-left | P2 (Red) on top-right
 *     - In 3P: P2 (Red) spans full top width
 * - CENTER: Shared live game arena / audio deck
 * - BOTTOM: P1 (Blue) on bottom-left | P3 (Green) on bottom-right
 * - When teamMode=true (4P 2v2): Top = TEAM RED (P2+P4), Bottom = TEAM BLUE (P1+P3)
 */
export const FourCornerFrame: React.FC<FourCornerFrameProps> = ({
  playerCount,
  teamMode,
  flipTopPlayer,
  controls,
  centerContent,
}) => {
  const is4P = playerCount === 4;

  return (
    <div className="w-full h-full max-w-4xl flex flex-col items-stretch justify-between gap-1.5 select-none">
      {/* TOP ROW (P4 + P2 for 4P, or P2 full width for 3P) */}
      <div className="shrink-0 w-full flex flex-col gap-1">
        {teamMode && is4P && (
          <div className="flex items-center justify-center">
            <span className="px-3 py-0.5 rounded-full bg-rose-600/95 text-white border-2 border-zinc-950 font-display font-bold text-[10px] tracking-wider uppercase shadow">
              Team Red · P2 + P4
            </span>
          </div>
        )}
        <div className={`w-full grid ${is4P ? 'grid-cols-2' : 'grid-cols-1'} gap-1.5`}>
          {is4P && (
            <div
              className={`bg-[#131C28] border-[3px] border-amber-400/90 rounded-2xl p-1.5 flex items-center justify-center shadow-[0_3px_0_#111] ${
                flipTopPlayer ? 'rotate-180' : ''
              }`}
            >
              <div className="w-full flex flex-col gap-1">
                <div className="flex items-center justify-between px-1 text-[9px] font-mono font-bold text-amber-300 leading-none">
                  <span>P4 YELLOW</span>
                  {teamMode && <span>TEAM RED</span>}
                </div>
                {controls[3]}
              </div>
            </div>
          )}
          <div
            className={`bg-[#131C28] border-[3px] border-rose-500/90 rounded-2xl p-1.5 flex items-center justify-center shadow-[0_3px_0_#111] ${
              flipTopPlayer ? 'rotate-180' : ''
            }`}
          >
            <div className="w-full flex flex-col gap-1">
              <div className="flex items-center justify-between px-1 text-[9px] font-mono font-bold text-rose-300 leading-none">
                <span>P2 RED</span>
                {teamMode && is4P && <span>TEAM RED</span>}
              </div>
              {controls[1]}
            </div>
          </div>
        </div>
      </div>

      {/* CENTER SHARED GAME ARENA */}
      <div className="flex-1 min-h-0 w-full relative flex items-center justify-center overflow-hidden">
        {centerContent}
      </div>

      {/* BOTTOM ROW (P1 + P3) */}
      <div className="shrink-0 w-full flex flex-col gap-1">
        <div className="w-full grid grid-cols-2 gap-1.5">
          <div className="bg-[#131C28] border-[3px] border-sky-400/90 rounded-2xl p-1.5 flex items-center justify-center shadow-[0_3px_0_#111]">
            <div className="w-full flex flex-col gap-1">
              <div className="flex items-center justify-between px-1 text-[9px] font-mono font-bold text-sky-300 leading-none">
                <span>P1 BLUE</span>
                {teamMode && is4P && <span>TEAM BLUE</span>}
              </div>
              {controls[0]}
            </div>
          </div>
          <div className="bg-[#131C28] border-[3px] border-emerald-400/90 rounded-2xl p-1.5 flex items-center justify-center shadow-[0_3px_0_#111]">
            <div className="w-full flex flex-col gap-1">
              <div className="flex items-center justify-between px-1 text-[9px] font-mono font-bold text-emerald-300 leading-none">
                <span>P3 GREEN</span>
                {teamMode && is4P && <span>TEAM BLUE</span>}
              </div>
              {controls[2]}
            </div>
          </div>
        </div>
        {teamMode && is4P && (
          <div className="flex items-center justify-center">
            <span className="px-3 py-0.5 rounded-full bg-sky-500/95 text-zinc-950 border-2 border-zinc-950 font-display font-bold text-[10px] tracking-wider uppercase shadow">
              Team Blue · P1 + P3
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
