import React from 'react';
import { GameId } from '../types';

const INK = '#111111';
const BLUE = '#29B6F6';
const RED = '#FF3B30';
const GREEN = '#22C55E';
const TEAL = '#16B896';
const YELLOW = '#FFC107';
const ORANGE = '#F97316';
const PURPLE = '#8B5CF6';
const PINK = '#F472B6';
const WHITE = '#FFFFFF';

const Star: React.FC<{ cx: number; cy: number; r?: number }> = ({ cx, cy, r = 13 }) => {
  const pts: string[] = [];
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? r : r * 0.44;
    const a = (i * Math.PI) / 4;
    pts.push(`${(cx + Math.cos(a) * rad).toFixed(1)},${(cy + Math.sin(a) * rad).toFixed(1)}`);
  }
  return <polygon points={pts.join(' ')} fill={YELLOW} stroke={INK} strokeWidth="3.2" strokeLinejoin="round" />;
};

export const PartyBonusArt: React.FC<{ id: GameId; className?: string }> = ({ id, className = '' }) => {
  switch (id) {
    case 'bumper_cars':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill={ORANGE} />
          <ellipse cx="42" cy="70" rx="24" ry="18" fill={BLUE} stroke={INK} strokeWidth="5" />
          <ellipse cx="78" cy="54" rx="24" ry="18" fill={RED} stroke={INK} strokeWidth="5" />
          <Star cx={60} cy={60} r={16} />
        </svg>
      );
    case 'ice_slide':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#0284C7" />
          <polygon points="18,68 48,30 98,38 106,82 54,98" fill="#E0F2FE" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
          <circle cx="52" cy="60" r="14" fill={BLUE} stroke={INK} strokeWidth="4" />
          <circle cx="78" cy="64" r="12" fill={RED} stroke={INK} strokeWidth="4" />
        </svg>
      );
    case 'sumo_splash':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#0EA5E9" />
          <circle cx="60" cy="60" r="42" fill="none" stroke={WHITE} strokeWidth="5" opacity="0.5" />
          <circle cx="44" cy="62" r="20" fill={PINK} stroke={INK} strokeWidth="5" />
          <circle cx="44" cy="62" r="8" fill="#0EA5E9" stroke={INK} strokeWidth="3.5" />
          <circle cx="76" cy="58" r="20" fill={YELLOW} stroke={INK} strokeWidth="5" />
          <circle cx="76" cy="58" r="8" fill="#0EA5E9" stroke={INK} strokeWidth="3.5" />
        </svg>
      );
    case 'bouncy_castle':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill={PINK} />
          <rect x="20" y="54" width="80" height="44" rx="14" fill={YELLOW} stroke={INK} strokeWidth="5" />
          <rect x="20" y="34" width="22" height="34" rx="8" fill={BLUE} stroke={INK} strokeWidth="4.5" />
          <rect x="78" y="34" width="22" height="34" rx="8" fill={RED} stroke={INK} strokeWidth="4.5" />
          <Star cx={60} cy={34} r={14} />
        </svg>
      );
    case 'cannon_royale':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#B45309" />
          <circle cx="58" cy="64" r="32" fill="#1E293B" stroke={INK} strokeWidth="5.5" />
          <circle cx="46" cy="52" r="8" fill={WHITE} opacity="0.4" />
          <Star cx={92} cy={30} r={16} />
        </svg>
      );
    case 'snowball_fight':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#38BDF8" />
          <circle cx="42" cy="70" r="24" fill={WHITE} stroke={INK} strokeWidth="5" />
          <circle cx="78" cy="46" r="20" fill="#E0F2FE" stroke={INK} strokeWidth="5" />
          <Star cx={64} cy={60} r={12} />
        </svg>
      );
    case 'laser_floor':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#3B0764" />
          <line x1="10" y1="90" x2="110" y2="30" stroke={RED} strokeWidth="14" strokeLinecap="round" />
          <line x1="10" y1="90" x2="110" y2="30" stroke={WHITE} strokeWidth="5" strokeLinecap="round" />
          <circle cx="60" cy="60" r="18" fill={PURPLE} stroke={INK} strokeWidth="5" />
        </svg>
      );
    case 'tornado_escape':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill={GREEN} />
          <ellipse cx="60" cy="34" rx="40" ry="12" fill="#CBD5E1" stroke={INK} strokeWidth="4.5" />
          <ellipse cx="58" cy="54" rx="30" ry="10" fill="#E2E8F0" stroke={INK} strokeWidth="4.5" />
          <ellipse cx="62" cy="74" rx="20" ry="8" fill="#CBD5E1" stroke={INK} strokeWidth="4.5" />
          <ellipse cx="60" cy="92" rx="11" ry="6" fill="#94A3B8" stroke={INK} strokeWidth="4" />
        </svg>
      );
    case 'asteroid_field':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#1E1B4B" />
          <circle cx="56" cy="62" r="30" fill="#64748B" stroke={INK} strokeWidth="5.5" />
          <circle cx="44" cy="52" r="7" fill="#475569" />
          <circle cx="68" cy="70" r="8" fill="#475569" />
          <Star cx={92} cy={28} r={13} />
        </svg>
      );
    case 'gold_train':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#D97706" />
          <rect x="16" y="42" width="88" height="44" rx="12" fill={RED} stroke={INK} strokeWidth="5" />
          <rect x="24" y="50" width="38" height="18" rx="4" fill={YELLOW} stroke={INK} strokeWidth="3.5" />
          <circle cx="38" cy="90" r="10" fill={INK} />
          <circle cx="82" cy="90" r="10" fill={INK} />
        </svg>
      );
    case 'donut_dash':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#FDE68A" />
          <circle cx="60" cy="60" r="40" fill="#D97706" stroke={INK} strokeWidth="5.5" />
          <circle cx="60" cy="60" r="36" fill={PINK} stroke={INK} strokeWidth="4" />
          <circle cx="60" cy="60" r="15" fill="#FDE68A" stroke={INK} strokeWidth="4.5" />
          <rect x="44" y="32" width="10" height="5" rx="2" fill={YELLOW} />
          <rect x="74" y="48" width="10" height="5" rx="2" fill={BLUE} />
          <rect x="42" y="80" width="10" height="5" rx="2" fill={GREEN} />
        </svg>
      );
    case 'sushi_catch':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#9A3412" />
          <rect x="20" y="46" width="80" height="36" rx="16" fill={WHITE} stroke={INK} strokeWidth="5" />
          <path d="M18 52 Q60 20 102 52 Z" fill={ORANGE} stroke={INK} strokeWidth="5" />
          <rect x="48" y="34" width="24" height="50" fill="#1E293B" stroke={INK} strokeWidth="4" />
        </svg>
      );
    case 'bubble_pop_party':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#06B6D4" />
          <circle cx="48" cy="66" r="28" fill="#CFFAFE" opacity="0.85" stroke={WHITE} strokeWidth="4.5" />
          <circle cx="82" cy="40" r="20" fill="#E0F2FE" opacity="0.85" stroke={WHITE} strokeWidth="4" />
          <Star cx={88} cy={84} r={12} />
        </svg>
      );
    case 'flag_frenzy':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill={GREEN} />
          <line x1="34" y1="20" x2="34" y2="104" stroke={INK} strokeWidth="8" strokeLinecap="round" />
          <polygon points="34,24 98,42 34,64" fill={YELLOW} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        </svg>
      );
    case 'star_chaser':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#4C1D95" />
          <Star cx={60} cy={60} r={36} />
        </svg>
      );
    case 'carpet_race':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill={PURPLE} />
          <g transform="rotate(-14 60 60)">
            <rect x="18" y="34" width="84" height="52" rx="8" fill={RED} stroke={INK} strokeWidth="5" />
            <rect x="28" y="44" width="64" height="32" rx="4" fill={YELLOW} stroke={INK} strokeWidth="3.5" />
          </g>
        </svg>
      );
    case 'pinball_brawl':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#1E3A8A" />
          <circle cx="60" cy="60" r="34" fill={PINK} stroke={INK} strokeWidth="5.5" />
          <circle cx="60" cy="60" r="18" fill={YELLOW} stroke={INK} strokeWidth="4.5" />
          <Star cx={60} cy={60} r={12} />
        </svg>
      );
    case 'sheep_herd':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#4ADE80" />
          <circle cx="44" cy="60" r="22" fill={WHITE} stroke={INK} strokeWidth="4.5" />
          <circle cx="76" cy="60" r="22" fill={WHITE} stroke={INK} strokeWidth="4.5" />
          <circle cx="60" cy="44" r="22" fill={WHITE} stroke={INK} strokeWidth="4.5" />
          <ellipse cx="60" cy="70" rx="16" ry="18" fill="#1E293B" stroke={INK} strokeWidth="4" />
          <circle cx="54" cy="66" r="3" fill={WHITE} />
          <circle cx="66" cy="66" r="3" fill={WHITE} />
        </svg>
      );
    case 'paint_bomb':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill={TEAL} />
          <circle cx="60" cy="60" r="34" fill={PINK} stroke={INK} strokeWidth="5" />
          <circle cx="32" cy="36" r="14" fill={YELLOW} stroke={INK} strokeWidth="4" />
          <circle cx="92" cy="84" r="16" fill={BLUE} stroke={INK} strokeWidth="4" />
        </svg>
      );
    case 'rhythm_floor':
    default:
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#312E81" />
          <rect x="16" y="16" width="40" height="40" rx="8" fill={PINK} stroke={INK} strokeWidth="4.5" />
          <rect x="64" y="16" width="40" height="40" rx="8" fill={YELLOW} stroke={INK} strokeWidth="4.5" />
          <rect x="16" y="64" width="40" height="40" rx="8" fill={BLUE} stroke={INK} strokeWidth="4.5" />
          <rect x="64" y="64" width="40" height="40" rx="8" fill={GREEN} stroke={INK} strokeWidth="4.5" />
          <Star cx={60} cy={60} r={14} />
        </svg>
      );
  }
};
