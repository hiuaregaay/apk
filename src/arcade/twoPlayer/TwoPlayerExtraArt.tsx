import React from 'react';
import { TwoPlayerGameId } from '../types';

const INK = '#111111';
const BLUE = '#29B6F6';
const RED = '#FF3B30';
const GREEN = '#22C55E';
const TEAL = '#14B8A6';
const YELLOW = '#FFC107';
const ORANGE = '#F97316';
const PURPLE = '#8B5CF6';
const PINK = '#EC4899';
const CYAN = '#22D3EE';
const WHITE = '#FFFFFF';

const Star: React.FC<{ cx: number; cy: number; r?: number }> = ({ cx, cy, r = 12 }) => {
  const pts: string[] = [];
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? r : r * 0.44;
    const a = (i * Math.PI) / 4;
    pts.push(`${(cx + Math.cos(a) * rad).toFixed(1)},${(cy + Math.sin(a) * rad).toFixed(1)}`);
  }
  return <polygon points={pts.join(' ')} fill={YELLOW} stroke={INK} strokeWidth="3.2" strokeLinejoin="round" />;
};

export const TwoPlayerExtraArt: React.FC<{ id: TwoPlayerGameId; className?: string }> = ({
  id,
  className = '',
}) => {
  switch (id) {
    case 'kart_drift_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill={ORANGE} />
          <rect x="14" y="14" width="92" height="92" rx="22" fill="#334155" stroke={INK} strokeWidth="5" />
          <rect x="34" y="34" width="52" height="52" rx="12" fill={GREEN} stroke={INK} strokeWidth="4" />
          <rect x="20" y="70" width="28" height="18" rx="6" fill={BLUE} stroke={INK} strokeWidth="4" />
          <rect x="72" y="30" width="28" height="18" rx="6" fill={RED} stroke={INK} strokeWidth="4" />
          <Star cx={88} cy={88} r={12} />
        </svg>
      );

    case 'tron_cycles_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#0F172A" />
          <path d="M18 92 V42 H62 V28" fill="none" stroke={CYAN} strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M102 28 V78 H58 V92" fill="none" stroke={RED} strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="62" cy="28" r="9" fill={WHITE} stroke={CYAN} strokeWidth="4" />
          <circle cx="58" cy="92" r="9" fill={WHITE} stroke={RED} strokeWidth="4" />
          <Star cx={92} cy={92} r={11} />
        </svg>
      );

    case 'dodgeball_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#FDE68A" />
          <line x1="0" y1="60" x2="120" y2="60" stroke={RED} strokeWidth="5" strokeDasharray="8 6" />
          <circle cx="34" cy="90" r="15" fill={BLUE} stroke={INK} strokeWidth="4.5" />
          <circle cx="86" cy="30" r="15" fill={RED} stroke={INK} strokeWidth="4.5" />
          <line x1="42" y1="78" x2="72" y2="44" stroke={ORANGE} strokeWidth="6" strokeDasharray="5 5" />
          <circle cx="60" cy="58" r="15" fill={RED} stroke={INK} strokeWidth="4.5" />
          <Star cx={26} cy={28} r={11} />
        </svg>
      );

    case 'ice_curling_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#BAE6FD" />
          <circle cx="60" cy="48" r="36" fill={WHITE} stroke={INK} strokeWidth="4.5" />
          <circle cx="60" cy="48" r="24" fill={BLUE} stroke={INK} strokeWidth="3.5" />
          <circle cx="60" cy="48" r="12" fill={RED} stroke={INK} strokeWidth="3.5" />
          <circle cx="48" cy="84" r="16" fill={BLUE} stroke={INK} strokeWidth="4.5" />
          <rect x="42" y="76" width="12" height="6" rx="3" fill={YELLOW} stroke={INK} strokeWidth="2.5" />
          <circle cx="74" cy="54" r="14" fill={RED} stroke={INK} strokeWidth="4.5" />
        </svg>
      );

    case 'sky_tiles_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#38BDF8" />
          <rect x="18" y="22" width="38" height="34" rx="8" fill={YELLOW} stroke={INK} strokeWidth="4.5" />
          <rect x="64" y="22" width="38" height="34" rx="8" fill="#BAE6FD" stroke={INK} strokeWidth="4.5" />
          <rect x="18" y="64" width="38" height="34" rx="8" fill={ORANGE} stroke={INK} strokeWidth="4.5" />
          <circle cx="37" cy="39" r="12" fill={BLUE} stroke={INK} strokeWidth="4" />
          <circle cx="83" cy="76" r="12" fill={RED} stroke={INK} strokeWidth="4" />
          <Star cx={88} cy={38} r={10} />
        </svg>
      );

    case 'turret_clash_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill={PURPLE} />
          <circle cx="38" cy="84" r="18" fill={BLUE} stroke={INK} strokeWidth="4.5" />
          <line x1="38" y1="84" x2="66" y2="56" stroke={WHITE} strokeWidth="8" strokeLinecap="round" />
          <circle cx="82" cy="36" r="18" fill={RED} stroke={INK} strokeWidth="4.5" />
          <path d="M54 50 A26 26 0 0 1 86 64" fill="none" stroke={YELLOW} strokeWidth="7" strokeLinecap="round" />
          <Star cx={60} cy={60} r={13} />
        </svg>
      );

    case 'laser_tag_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#0F172A" />
          <rect x="44" y="46" width="32" height="28" rx="6" fill={CYAN} stroke={WHITE} strokeWidth="3.5" />
          <line x1="26" y1="92" x2="46" y2="68" stroke={BLUE} strokeWidth="7" strokeLinecap="round" />
          <line x1="94" y1="28" x2="74" y2="52" stroke={RED} strokeWidth="7" strokeLinecap="round" />
          <circle cx="24" cy="94" r="13" fill={BLUE} stroke={WHITE} strokeWidth="3.5" />
          <circle cx="96" cy="26" r="13" fill={RED} stroke={WHITE} strokeWidth="3.5" />
          <Star cx={60} cy={60} r={12} />
        </svg>
      );

    case 'crown_dash_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#D97706" />
          <polygon points="24,84 24,42 44,58 60,28 76,58 96,42 96,84" fill={YELLOW} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
          <circle cx="34" cy="92" r="13" fill={BLUE} stroke={INK} strokeWidth="4" />
          <circle cx="86" cy="92" r="13" fill={RED} stroke={INK} strokeWidth="4" />
          <Star cx={60} cy={66} r={10} />
        </svg>
      );

    case 'pirate_cannons_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#0284C7" />
          <path d="M18 82 H62 L54 98 H26 Z" fill="#78350F" stroke={INK} strokeWidth="4.5" />
          <polygon points="36,80 36,42 58,64" fill={BLUE} stroke={INK} strokeWidth="4" />
          <path d="M58 34 H102 L94 50 H66 Z" fill="#78350F" stroke={INK} strokeWidth="4.5" />
          <polygon points="78,32 78,10 98,24" fill={RED} stroke={INK} strokeWidth="4" />
          <circle cx="62" cy="60" r="10" fill={INK} stroke={YELLOW} strokeWidth="3.5" />
          <Star cx={26} cy={26} r={11} />
        </svg>
      );

    case 'meteor_arena_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#7C2D12" />
          <circle cx="60" cy="70" r="40" fill="#334155" stroke={INK} strokeWidth="5" />
          <line x1="88" y1="16" x2="62" y2="54" stroke={YELLOW} strokeWidth="10" strokeLinecap="round" />
          <circle cx="60" cy="58" r="16" fill={ORANGE} stroke={INK} strokeWidth="4.5" />
          <circle cx="38" cy="84" r="12" fill={BLUE} stroke={INK} strokeWidth="4" />
          <circle cx="82" cy="84" r="12" fill={RED} stroke={INK} strokeWidth="4" />
        </svg>
      );

    case 'pinball_duel_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill={PINK} />
          <rect x="20" y="14" width="80" height="92" rx="16" fill="#1E293B" stroke={INK} strokeWidth="5" />
          <circle cx="44" cy="48" r="12" fill={YELLOW} stroke={INK} strokeWidth="4" />
          <circle cx="76" cy="48" r="12" fill={CYAN} stroke={INK} strokeWidth="4" />
          <circle cx="60" cy="68" r="9" fill={WHITE} stroke={INK} strokeWidth="3.5" />
          <line x1="28" y1="92" x2="52" y2="98" stroke={BLUE} strokeWidth="8" strokeLinecap="round" />
          <line x1="92" y1="92" x2="68" y2="98" stroke={RED} strokeWidth="8" strokeLinecap="round" />
        </svg>
      );

    case 'magnet_puck_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill={TEAL} />
          <rect x="16" y="16" width="88" height="88" rx="16" fill="#B45309" stroke={INK} strokeWidth="5" />
          <circle cx="40" cy="78" r="13" fill={BLUE} stroke={INK} strokeWidth="4" />
          <circle cx="80" cy="42" r="13" fill={RED} stroke={INK} strokeWidth="4" />
          <circle cx="52" cy="54" r="6" fill={WHITE} stroke={INK} strokeWidth="3" />
          <circle cx="68" cy="66" r="6" fill={WHITE} stroke={INK} strokeWidth="3" />
          <circle cx="60" cy="60" r="8" fill={YELLOW} stroke={INK} strokeWidth="3.5" />
        </svg>
      );

    case 'marble_knockout_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#7E22CE" />
          <circle cx="60" cy="60" r="44" fill="#E9D5FF" stroke={INK} strokeWidth="5.5" />
          <circle cx="44" cy="58" r="17" fill={BLUE} stroke={INK} strokeWidth="4.5" />
          <circle cx="38" cy="52" r="5" fill={WHITE} opacity="0.7" />
          <circle cx="76" cy="62" r="17" fill={RED} stroke={INK} strokeWidth="4.5" />
          <circle cx="70" cy="56" r="5" fill={WHITE} opacity="0.7" />
          <Star cx={60} cy={60} r={13} />
        </svg>
      );

    case 'boat_race_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#0EA5E9" />
          <path d="M18 74 Q60 62 102 74" fill="none" stroke={WHITE} strokeWidth="4" opacity="0.6" />
          <polygon points="22,86 42,56 52,86" fill={BLUE} stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
          <polygon points="68,62 88,32 98,62" fill={RED} stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
          <circle cx="60" cy="30" r="11" fill={YELLOW} stroke={INK} strokeWidth="4" />
          <Star cx={92} cy={92} r={11} />
        </svg>
      );

    case 'chain_pop_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill={PINK} />
          <circle cx="36" cy="40" r="19" fill={BLUE} stroke={INK} strokeWidth="4.5" />
          <circle cx="80" cy="38" r="19" fill={YELLOW} stroke={INK} strokeWidth="4.5" />
          <circle cx="42" cy="80" r="19" fill={GREEN} stroke={INK} strokeWidth="4.5" />
          <circle cx="82" cy="80" r="19" fill={RED} stroke={INK} strokeWidth="4.5" />
          <Star cx={60} cy={60} r={15} />
        </svg>
      );

    case 'word_blitz_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill={YELLOW} />
          <rect x="16" y="28" width="88" height="64" rx="14" fill="#1E293B" stroke={INK} strokeWidth="5" />
          <text x="60" y="69" textAnchor="middle" fill={YELLOW} fontSize="28" fontWeight="900" fontFamily="Fredoka, sans-serif">ABC</text>
          <Star cx={94} cy={26} r={12} />
        </svg>
      );

    case 'hook_grab_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#78350F" />
          <line x1="60" y1="0" x2="60" y2="54" stroke={BLUE} strokeWidth="6" />
          <path d="M44 54 Q60 72 76 54" fill="none" stroke={WHITE} strokeWidth="7" strokeLinecap="round" />
          <circle cx="60" cy="84" r="22" fill={YELLOW} stroke={INK} strokeWidth="5" />
          <Star cx={60} cy={84} r={11} />
        </svg>
      );

    case 'piano_clash_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#1D4ED8" />
          <rect x="14" y="22" width="20" height="76" rx="6" fill={WHITE} stroke={INK} strokeWidth="4" />
          <rect x="38" y="22" width="20" height="76" rx="6" fill={BLUE} stroke={INK} strokeWidth="4" />
          <rect x="62" y="22" width="20" height="76" rx="6" fill={WHITE} stroke={INK} strokeWidth="4" />
          <rect x="86" y="22" width="20" height="76" rx="6" fill={RED} stroke={INK} strokeWidth="4" />
          <Star cx={48} cy={52} r={10} />
        </svg>
      );

    case 'bomb_sweeper_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#4338CA" />
          <rect x="18" y="18" width="38" height="38" rx="8" fill={BLUE} stroke={INK} strokeWidth="4" />
          <rect x="64" y="18" width="38" height="38" rx="8" fill={YELLOW} stroke={INK} strokeWidth="4" />
          <rect x="18" y="64" width="38" height="38" rx="8" fill="#1E293B" stroke={INK} strokeWidth="4" />
          <rect x="64" y="64" width="38" height="38" rx="8" fill={RED} stroke={INK} strokeWidth="4" />
          <circle cx="37" cy="83" r="10" fill={RED} stroke={YELLOW} strokeWidth="3" />
          <Star cx={83} cy={37} r={11} />
        </svg>
      );

    case 'cannon_angle_2p':
    default:
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#334155" />
          <circle cx="60" cy="60" r="16" fill="#94A3B8" stroke={INK} strokeWidth="4.5" />
          <circle cx="32" cy="88" r="14" fill={BLUE} stroke={INK} strokeWidth="4.5" />
          <circle cx="88" cy="32" r="14" fill={RED} stroke={INK} strokeWidth="4.5" />
          <path d="M36 78 Q58 26 84 36" fill="none" stroke={YELLOW} strokeWidth="5" strokeDasharray="6 5" strokeLinecap="round" />
          <Star cx={64} cy={32} r={10} />
        </svg>
      );
  }
};
