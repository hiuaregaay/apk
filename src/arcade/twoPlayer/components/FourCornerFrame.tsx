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
    <div className="w-full h-full max-w-4xl flex flex-col items-stretch justify-between gap-2 p-1.5 sm:p-2 select-none">
      {/* TOP ROW (P4 + P2 for 4P, or P2 full width for 3P) */}
      <div className="shrink-0 w-full flex flex-col gap-1">
        {teamMode && is4P && (
          <div className="flex items-center justify-center">
            <span className="px-3 py-0.5 rounded-full bg-[#F25041] text-white border-[2.5px] border-[#232A32] font-display font-bold text-[10px] tracking-wider uppercase shadow-[0_2px_0_#232A32]">
              Team Red · P2 + P4
            </span>
          </div>
        )}
        <div className={`w-full grid ${is4P ? 'grid-cols-2' : 'grid-cols-1'} gap-2`}>
          {is4P && (
            <div
              className={`bg-white border-[3.5px] border-[#232A32] rounded-2xl p-1.5 flex items-center justify-center shadow-[0_4px_0_#232A32] relative overflow-hidden ${
                flipTopPlayer ? 'rotate-180' : ''
              }`}
            >
              <span className="pointer-events-none absolute top-0 left-0 right-0 h-1.5 bg-[#F5B422]" />
              <div className="w-full flex flex-col gap-1 pt-0.5">
                <div className="flex items-center justify-between px-1 text-[9px] font-display font-bold text-[#232A32] leading-none">
                  <span className="px-1.5 py-0.5 rounded-full bg-[#F5B422] border border-[#232A32]">P4 YELLOW</span>
                  {teamMode && <span className="text-[#F25041]">TEAM RED</span>}
                </div>
                {controls[3]}
              </div>
            </div>
          )}
          <div
            className={`bg-white border-[3.5px] border-[#232A32] rounded-2xl p-1.5 flex items-center justify-center shadow-[0_4px_0_#232A32] relative overflow-hidden ${
              flipTopPlayer ? 'rotate-180' : ''
            }`}
          >
            <span className="pointer-events-none absolute top-0 left-0 right-0 h-1.5 bg-[#F25041]" />
            <div className="w-full flex flex-col gap-1 pt-0.5">
              <div className="flex items-center justify-between px-1 text-[9px] font-display font-bold text-[#232A32] leading-none">
                <span className="px-1.5 py-0.5 rounded-full bg-[#F25041] text-white border border-[#232A32]">P2 RED</span>
                {teamMode && is4P && <span className="text-[#F25041]">TEAM RED</span>}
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
        <div className="w-full grid grid-cols-2 gap-2">
          <div className="bg-white border-[3.5px] border-[#232A32] rounded-2xl p-1.5 flex items-center justify-center shadow-[0_4px_0_#232A32] relative overflow-hidden">
            <span className="pointer-events-none absolute bottom-0 left-0 right-0 h-1.5 bg-[#1DA1E8]" />
            <div className="w-full flex flex-col gap-1 pb-0.5">
              <div className="flex items-center justify-between px-1 text-[9px] font-display font-bold text-[#232A32] leading-none">
                <span className="px-1.5 py-0.5 rounded-full bg-[#1DA1E8] text-white border border-[#232A32]">P1 BLUE</span>
                {teamMode && is4P && <span className="text-[#1DA1E8]">TEAM BLUE</span>}
              </div>
              {controls[0]}
            </div>
          </div>
          <div className="bg-white border-[3.5px] border-[#232A32] rounded-2xl p-1.5 flex items-center justify-center shadow-[0_4px_0_#232A32] relative overflow-hidden">
            <span className="pointer-events-none absolute bottom-0 left-0 right-0 h-1.5 bg-[#58B847]" />
            <div className="w-full flex flex-col gap-1 pb-0.5">
              <div className="flex items-center justify-between px-1 text-[9px] font-display font-bold text-[#232A32] leading-none">
                <span className="px-1.5 py-0.5 rounded-full bg-[#58B847] text-white border border-[#232A32]">P3 GREEN</span>
                {teamMode && is4P && <span className="text-[#1DA1E8]">TEAM BLUE</span>}
              </div>
              {controls[2]}
            </div>
          </div>
        </div>
        {teamMode && is4P && (
          <div className="flex items-center justify-center">
            <span className="px-3 py-0.5 rounded-full bg-[#1DA1E8] text-white border-[2.5px] border-[#232A32] font-display font-bold text-[10px] tracking-wider uppercase shadow-[0_2px_0_#232A32]">
              Team Blue · P1 + P3
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
