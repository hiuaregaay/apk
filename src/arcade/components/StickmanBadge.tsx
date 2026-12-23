import React from 'react';
import { AuraId, HeadgearId, WeaponId } from '../types';

export const STICKMAN_PLAYER_COLORS = ['#FF3B30', '#007AFF', '#34C759', '#FFCC00'] as const;

interface StickmanIconProps {
  color: string;
  size?: number;
  pose?: 'idle' | 'run' | 'cheer' | 'dice';
  isBot?: boolean;
  headgear?: HeadgearId;
  aura?: AuraId;
  weapon?: WeaponId;
  className?: string;
}

/** Playful Stickman Party SVG silhouette with thick dark ink outline + optional equipped gear & weapons */
export const StickmanIcon: React.FC<StickmanIconProps> = ({
  color,
  size = 36,
  pose = 'idle',
  isBot = false,
  headgear = 'none',
  aura = 'none',
  weapon = 'none',
  className = '',
}) => {
  const strokeDark = '#1a1a2e';
  const headX = pose === 'run' ? 35 : 32;
  const headY = 17;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* BACK / AURA GEAR LAYER (drawn behind Stickman torso) */}
      {aura === 'flame_aura' && (
        <g>
          <path
            d="M32 6 C22 14 14 23 16 36 C17 44 24 50 32 50 C40 50 47 44 48 36 C50 23 42 14 32 6 Z"
            fill="#F97316"
            fillOpacity="0.35"
            stroke="#EA580C"
            strokeWidth="2.5"
          />
          <path
            d="M32 12 C25 18 20 26 22 36 C23 42 27 46 32 46 C37 46 41 42 42 36 C44 26 39 18 32 12 Z"
            fill="#FACC15"
            fillOpacity="0.48"
          />
        </g>
      )}

      {aura === 'angel_wings' && (
        <g stroke={strokeDark} strokeWidth="2.6" strokeLinejoin="round">
          <path d="M27 29 C16 20 7 22 9 31 C11 36 18 38 26 36 Z" fill="#FFFFFF" />
          <path d="M37 29 C48 20 57 22 55 31 C53 36 46 38 38 36 Z" fill="#FFFFFF" />
          <path d="M13 28 L23 31 M41 31 L51 28" stroke="#38BDF8" strokeWidth="1.8" />
        </g>
      )}

      {aura === 'dual_jet_wings' && (
        <g stroke={strokeDark} strokeWidth="2.4" strokeLinejoin="round">
          <path d="M28 28 L8 18 L12 34 L27 35 Z" fill="#38BDF8" />
          <path d="M36 28 L56 18 L52 34 L37 35 Z" fill="#38BDF8" />
          <path d="M12 34 L15 44 L19 35 Z" fill="#F97316" />
          <path d="M52 34 L49 44 L45 35 Z" fill="#F97316" />
        </g>
      )}

      {aura === 'hero_cape' && (
        <g stroke={strokeDark} strokeWidth="2.6" strokeLinejoin="round">
          <path d="M25 26 L16 49 Q32 54 48 49 L39 26 Z" fill="#DC2626" />
          <path d="M27 29 L22 46 M37 29 L42 46" stroke="#F87171" strokeWidth="1.6" />
        </g>
      )}

      {aura === 'jet_pack' && (
        <g stroke={strokeDark} strokeWidth="2.5" strokeLinejoin="round">
          <rect x="20" y="25" width="7" height="14" rx="3" fill="#CBD5E1" />
          <rect x="37" y="25" width="7" height="14" rx="3" fill="#CBD5E1" />
          <path d="M21 40 L23.5 49 L26 40 Z" fill="#F97316" />
          <path d="M38 40 L40.5 49 L43 40 Z" fill="#F97316" />
        </g>
      )}

      {/* STICKMAN BODY LAYER */}
      {pose === 'cheer' ? (
        <g strokeLinecap="round" strokeLinejoin="round">
          <path d="M25 42 L18 57 M39 42 L46 57" stroke={strokeDark} strokeWidth="9" />
          <path d="M25 42 L18 57 M39 42 L46 57" stroke={color} strokeWidth="4.5" />
          <path d="M12 22 L26 30 L38 30 L52 22" stroke={strokeDark} strokeWidth="9" />
          <path d="M12 22 L26 30 L38 30 L52 22" stroke={color} strokeWidth="4.5" />
          <path d="M32 25 L32 43" stroke={strokeDark} strokeWidth="10" />
          <path d="M32 25 L32 43" stroke={color} strokeWidth="5.2" />
        </g>
      ) : pose === 'run' ? (
        <g strokeLinecap="round" strokeLinejoin="round">
          <path d="M30 42 L16 56 M34 42 L49 53" stroke={strokeDark} strokeWidth="9" />
          <path d="M30 42 L16 56 M34 42 L49 53" stroke={color} strokeWidth="4.5" />
          <path d="M15 35 L32 29 L49 25" stroke={strokeDark} strokeWidth="9" />
          <path d="M15 35 L32 29 L49 25" stroke={color} strokeWidth="4.5" />
          <path d="M34 24 L31 43" stroke={strokeDark} strokeWidth="10" />
          <path d="M34 24 L31 43" stroke={color} strokeWidth="5.2" />
        </g>
      ) : (
        <g strokeLinecap="round" strokeLinejoin="round">
          <path d="M26 42 L21 57 M38 42 L43 57" stroke={strokeDark} strokeWidth="9" />
          <path d="M26 42 L21 57 M38 42 L43 57" stroke={color} strokeWidth="4.5" />
          <path d="M15 33 L27 29 L37 29 L49 33" stroke={strokeDark} strokeWidth="9" />
          <path d="M15 33 L27 29 L37 29 L49 33" stroke={color} strokeWidth="4.5" />
          <path d="M32 25 L32 43" stroke={strokeDark} strokeWidth="10" />
          <path d="M32 25 L32 43" stroke={color} strokeWidth="5.2" />
        </g>
      )}

      {/* Glossy Round Stickman Head */}
      <circle
        cx={headX}
        cy={headY}
        r="10"
        fill={color}
        stroke={strokeDark}
        strokeWidth="3.5"
      />
      <circle cx={headX - 3} cy={headY - 3.5} r="2.6" fill="#FFFFFF" fillOpacity="0.65" />

      {/* Bot Visor vs Eyes */}
      {isBot ? (
        <g>
          {headgear === 'none' && (
            <path
              d={`M${headX} ${headY - 10} L${headX} ${headY - 14}`}
              stroke={strokeDark}
              strokeWidth="3"
              strokeLinecap="round"
            />
          )}
          <rect
            x={headX - 6.5}
            y={headY - 3}
            width="13"
            height="5.5"
            rx="2.5"
            fill="#1a1a2e"
          />
          <circle cx={headX - 3} cy={headY - 0.3} r="1.4" fill="#38BDF8" />
          <circle cx={headX + 3} cy={headY - 0.3} r="1.4" fill="#38BDF8" />
        </g>
      ) : (
        <g fill="#1a1a2e">
          <circle cx={headX - 2.8} cy={headY} r="1.6" />
          <circle cx={headX + 3} cy={headY} r="1.6" />
        </g>
      )}

      {/* HEADGEAR GEAR LAYER */}
      {headgear === 'crown' && (
        <g transform={`translate(${headX}, ${headY - 9})`} stroke={strokeDark} strokeWidth="2.4" strokeLinejoin="round">
          <path d="M-9 2 L-10 -8 L-4 -3 L0 -10 L4 -3 L10 -8 L9 2 Z" fill="#FFCC00" />
          <circle cx="0" cy="-2" r="1.8" fill="#FF3B30" stroke="none" />
        </g>
      )}

      {headgear === 'pirate_hat' && (
        <g transform={`translate(${headX}, ${headY - 6})`} stroke={strokeDark} strokeWidth="2.4" strokeLinejoin="round">
          <path d="M-13 1 Q-10 -9 0 -10 Q10 -9 13 1 Q0 4 -13 1 Z" fill="#1E293B" />
          <path d="M-11 0 Q0 3 11 0" stroke="#FBBF24" strokeWidth="1.6" fill="none" />
          <circle cx="0" cy="-4" r="2.2" fill="#FFFDF7" stroke="none" />
        </g>
      )}

      {headgear === 'viking_helmet' && (
        <g transform={`translate(${headX}, ${headY - 5})`} stroke={strokeDark} strokeWidth="2.3" strokeLinejoin="round">
          <path d="M-10 1 A10 8 0 0 1 10 1 Z" fill="#94A3B8" />
          <path d="M-9 -2 Q-16 -5 -13 -12 Q-10 -8 -7 -4 Z" fill="#FEF3C7" />
          <path d="M9 -2 Q16 -5 13 -12 Q10 -8 7 -4 Z" fill="#FEF3C7" />
        </g>
      )}

      {headgear === 'halo' && (
        <g transform={`translate(${headX}, ${headY - 13})`}>
          <ellipse cx="0" cy="0" rx="10" ry="3.2" stroke={strokeDark} strokeWidth="4.2" fill="none" />
          <ellipse cx="0" cy="0" rx="10" ry="3.2" stroke="#FDE047" strokeWidth="2" fill="none" />
        </g>
      )}

      {headgear === 'ninja_band' && (
        <g transform={`translate(${headX}, ${headY - 4})`} stroke={strokeDark} strokeWidth="2" strokeLinejoin="round">
          <rect x="-10" y="-2.5" width="20" height="4.5" rx="2" fill="#DC2626" />
          <path d="M10 -1 L16 -4 L14 0 L17 3 L10 1 Z" fill="#DC2626" />
        </g>
      )}

      {headgear === 'wizard_hat' && (
        <g transform={`translate(${headX}, ${headY - 7})`} stroke={strokeDark} strokeWidth="2.4" strokeLinejoin="round">
          <ellipse cx="0" cy="1" rx="13" ry="3.2" fill="#4F46E5" />
          <path d="M-8 0 L0 -14 L8 0 Z" fill="#6366F1" />
          <circle cx="-1" cy="-6" r="1.6" fill="#FDE047" stroke="none" />
        </g>
      )}

      {/* HELD WEAPON / GADGET LAYER (drawn in front over shoulder/hand) */}
      {weapon === 'rocket_launcher' && (
        <g transform="translate(30, 25) rotate(-14)" stroke={strokeDark} strokeWidth="2.2" strokeLinejoin="round">
          <rect x="-14" y="-4" width="34" height="8.5" rx="2.5" fill="#4D7C0F" />
          <rect x="-17" y="-5" width="5" height="10.5" rx="1.5" fill="#334155" />
          <rect x="6" y="-4" width="5" height="8.5" fill="#FACC15" />
          <path d="M20 -4 L26 0 L20 4 Z" fill="#EF4444" />
        </g>
      )}

      {weapon === 'grenade_launcher' && (
        <g transform="translate(38, 30) rotate(-6)" stroke={strokeDark} strokeWidth="2.1" strokeLinejoin="round">
          <rect x="-8" y="-3.5" width="24" height="7" rx="2" fill="#475569" />
          <circle cx="3" cy="1.5" r="5.5" fill="#F97316" />
          <circle cx="3" cy="1.5" r="1.8" fill="#1E293B" />
          <rect x="14" y="-4.2" width="4" height="8.4" rx="1" fill="#1E293B" />
        </g>
      )}

      {weapon === 'plasma_cannon' && (
        <g transform="translate(36, 29) rotate(-8)" stroke={strokeDark} strokeWidth="2.2" strokeLinejoin="round">
          <rect x="-10" y="-5" width="28" height="10" rx="3.5" fill="#312E81" />
          <rect x="0" y="-3" width="12" height="6" rx="2" fill="#22D3EE" />
          <circle cx="20" cy="0" r="3.5" fill="#67E8F9" />
        </g>
      )}

      {weapon === 'blaster_gun' && (
        <g transform="translate(46, 30) rotate(-6)" stroke={strokeDark} strokeWidth="2.1" strokeLinejoin="round">
          <rect x="-4" y="-3.5" width="16" height="6.5" rx="2" fill="#2563EB" />
          <rect x="-3" y="2" width="5" height="6" rx="1.5" fill="#1E293B" />
          <rect x="7" y="-2" width="7" height="3.2" rx="1" fill="#60A5FA" />
        </g>
      )}

      {weapon === 'laser_pistol' && (
        <g transform="translate(47, 30) rotate(-10)" stroke={strokeDark} strokeWidth="2" strokeLinejoin="round">
          <rect x="-3" y="-3" width="15" height="5" rx="2" fill="#E2E8F0" />
          <rect x="-2" y="1.5" width="4.5" height="5.5" rx="1" fill="#22C55E" />
          <circle cx="12.5" cy="-0.5" r="2.2" fill="#4ADE80" />
        </g>
      )}

      {weapon === 'boomerang' && (
        <g transform="translate(50, 26) rotate(12)" stroke={strokeDark} strokeWidth="2.2" strokeLinejoin="round">
          <path d="M-4 -10 Q10 -4 4 10 Q1 0 -4 -10 Z" fill="#F59E0B" />
        </g>
      )}
    </svg>
  );
};

