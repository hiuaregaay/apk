import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
}

/**
 * Crisp CLASHPOP wordmark lockup with bold two-tone ink typography,
 * lightning emblem crest, and tri-color couch arcade accent rail.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'lg',
  showTagline = false,
}) => {
  const isLg = size === 'lg';
  const isMd = size === 'md';
  const iconSize = isLg ? 50 : isMd ? 38 : 28;

  return (
    <div className="inline-flex flex-col items-center select-none">
      <div className="inline-flex items-center gap-2 sm:gap-2.5">
        <svg
          width={iconSize}
          height={iconSize}
          viewBox="0 0 64 64"
          className="shrink-0 drop-shadow-[0_3px_0_rgba(30,32,43,0.28)]"
          aria-hidden="true"
        >
          <rect
            x="4"
            y="4"
            width="56"
            height="56"
            rx="16"
            fill="#261F47"
            stroke="#1E202B"
            strokeWidth="4"
          />
          <rect x="10" y="10" width="20" height="20" rx="6" fill="#FF5A36" />
          <rect x="34" y="10" width="20" height="20" rx="6" fill="#5B4BFF" />
          <rect x="10" y="34" width="20" height="20" rx="6" fill="#10B981" />
          <rect x="34" y="34" width="20" height="20" rx="6" fill="#FFB800" />
          <circle
            cx="32"
            cy="32"
            r="14.5"
            fill="#261F47"
            stroke="#1E202B"
            strokeWidth="3"
          />
          <polygon
            points="35,19 24,34 31,34 29,45 41,30 34,30"
            fill="#FFB800"
            stroke="#FFF9F0"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>

        <div
          className={`flex items-baseline font-display font-extrabold leading-none tracking-[-0.03em] ${
            isLg
              ? 'text-[38px] sm:text-[52px]'
              : isMd
                ? 'text-[27px] sm:text-[32px]'
                : 'text-[20px] sm:text-[23px]'
          }`}
        >
          <span
            className="text-[#FF5A36]"
            style={{
              WebkitTextStroke: isLg ? '6px #1E202B' : isMd ? '4.5px #1E202B' : '3.5px #1E202B',
              paintOrder: 'stroke fill',
              textShadow: isLg ? '0 4px 0 #1E202B' : '0 2.5px 0 #1E202B',
            }}
          >
            CLASH
          </span>
          <span
            className="text-[#FFB800] ml-0.5"
            style={{
              WebkitTextStroke: isLg ? '6px #1E202B' : isMd ? '4.5px #1E202B' : '3.5px #1E202B',
              paintOrder: 'stroke fill',
              textShadow: isLg ? '0 4px 0 #1E202B' : '0 2.5px 0 #1E202B',
            }}
          >
            POP
          </span>
        </div>
      </div>

      {/* Tri-color accent rail + tagline */}
      {(isLg || isMd || showTagline) && (
        <div
          className={`flex flex-col items-center ${
            isLg ? 'mt-1.5 gap-1' : 'mt-1 gap-0.5'
          }`}
        >
          <div
            className={`flex items-center overflow-hidden rounded-full border-2 border-[#1E202B] ${
              isLg ? 'w-32 h-2' : 'w-20 h-1.5'
            }`}
          >
            <div className="h-full flex-1 bg-[#FF5A36]" />
            <div className="h-full flex-1 bg-[#5B4BFF]" />
            <div className="h-full flex-1 bg-[#10B981]" />
            <div className="h-full flex-1 bg-[#FFB800]" />
          </div>
          {showTagline && (
            <span className="mt-0.5 text-[10px] sm:text-[11px] font-display font-bold uppercase tracking-[0.22em] text-[#5E5975]">
              COUCH PARTY ARCADE
            </span>
          )}
        </div>
      )}
    </div>
  );
};
