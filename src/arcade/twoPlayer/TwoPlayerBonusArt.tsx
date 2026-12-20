import React from 'react';
import { TwoPlayerGameId } from '../types';
import { TwoPlayerExtraArt } from './TwoPlayerExtraArt';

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

export const TwoPlayerBonusArt: React.FC<{ id: TwoPlayerGameId; className?: string }> = ({ id, className = '' }) => {
  switch (id) {
    case 'checkers_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#B45309" />
          <g transform="rotate(-10 60 60)">
            <rect x="18" y="18" width="84" height="84" rx="12" fill="#FEF3C7" stroke={INK} strokeWidth="5" />
            <rect x="18" y="18" width="42" height="42" fill="#78350F" />
            <rect x="60" y="60" width="42" height="42" fill="#78350F" />
            <circle cx="39" cy="39" r="14" fill={RED} stroke={INK} strokeWidth="4" />
            <circle cx="81" cy="81" r="14" fill={BLUE} stroke={INK} strokeWidth="4" />
            <path d="M31 40 L39 30 L47 40 Z" fill={YELLOW} stroke={INK} strokeWidth="2.5" />
            <path d="M73 82 L81 72 L89 82 Z" fill={YELLOW} stroke={INK} strokeWidth="2.5" />
          </g>
          <Star cx={94} cy={26} r={11} />
        </svg>
      );
    case 'reversi_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill={TEAL} />
          <g transform="rotate(-8 60 60)">
            <rect x="16" y="16" width="88" height="88" rx="14" fill="#059669" stroke={INK} strokeWidth="5" />
            <line x1="60" y1="16" x2="60" y2="104" stroke={INK} strokeWidth="4" />
            <line x1="16" y1="60" x2="104" y2="60" stroke={INK} strokeWidth="4" />
            <circle cx="38" cy="38" r="14" fill={BLUE} stroke={INK} strokeWidth="4" />
            <circle cx="82" cy="38" r="14" fill={RED} stroke={INK} strokeWidth="4" />
            <circle cx="38" cy="82" r="14" fill={RED} stroke={INK} strokeWidth="4" />
            <circle cx="82" cy="82" r="14" fill={BLUE} stroke={INK} strokeWidth="4" />
          </g>
          <Star cx={60} cy={60} r={12} />
        </svg>
      );
    case 'memory_match_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill={PURPLE} />
          <g transform="rotate(-14 44 62)">
            <rect x="20" y="28" width="48" height="66" rx="10" fill={WHITE} stroke={INK} strokeWidth="5" />
            <Star cx={44} cy={61} r={14} />
          </g>
          <g transform="rotate(12 76 58)">
            <rect x="52" y="24" width="48" height="66" rx="10" fill={BLUE} stroke={INK} strokeWidth="5" />
            <text x="76" y="69" textAnchor="middle" fill={WHITE} fontSize="34" fontWeight="900" fontFamily="Fredoka, sans-serif">?</text>
          </g>
        </svg>
      );
    case 'battleship_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#0284C7" />
          <rect x="18" y="18" width="84" height="84" rx="14" fill="#0C4A6E" stroke={INK} strokeWidth="5" />
          <line x1="46" y1="18" x2="46" y2="102" stroke="#38BDF8" strokeWidth="2.5" opacity="0.5" />
          <line x1="74" y1="18" x2="74" y2="102" stroke="#38BDF8" strokeWidth="2.5" opacity="0.5" />
          <line x1="18" y1="46" x2="102" y2="46" stroke="#38BDF8" strokeWidth="2.5" opacity="0.5" />
          <line x1="18" y1="74" x2="102" y2="74" stroke="#38BDF8" strokeWidth="2.5" opacity="0.5" />
          <rect x="28" y="50" width="64" height="20" rx="10" fill="#94A3B8" stroke={INK} strokeWidth="4" />
          <circle cx="60" cy="60" r="14" fill={RED} opacity="0.85" stroke={YELLOW} strokeWidth="3.5" />
          <Star cx={60} cy={60} r={10} />
        </svg>
      );
    case 'reaction_duel_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill={GREEN} />
          <polygon points="66,14 28,68 58,68 48,106 94,50 62,50" fill={YELLOW} stroke={INK} strokeWidth="5.5" strokeLinejoin="round" />
          <Star cx={26} cy={26} r={10} />
        </svg>
      );
    case 'math_sprint_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#38BDF8" />
          <rect x="16" y="16" width="40" height="40" rx="10" fill={YELLOW} stroke={INK} strokeWidth="4.5" />
          <rect x="64" y="16" width="40" height="40" rx="10" fill={RED} stroke={INK} strokeWidth="4.5" />
          <rect x="16" y="64" width="40" height="40" rx="10" fill={GREEN} stroke={INK} strokeWidth="4.5" />
          <rect x="64" y="64" width="40" height="40" rx="10" fill={PURPLE} stroke={INK} strokeWidth="4.5" />
          <text x="36" y="47" textAnchor="middle" fill={INK} fontSize="32" fontWeight="900">+</text>
          <text x="84" y="47" textAnchor="middle" fill={WHITE} fontSize="32" fontWeight="900">−</text>
          <text x="36" y="95" textAnchor="middle" fill={WHITE} fontSize="32" fontWeight="900">×</text>
          <text x="84" y="95" textAnchor="middle" fill={WHITE} fontSize="32" fontWeight="900">=</text>
        </svg>
      );
    case 'color_tap_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill={PINK} />
          <circle cx="42" cy="44" r="22" fill={BLUE} stroke={INK} strokeWidth="5" />
          <circle cx="78" cy="44" r="22" fill={YELLOW} stroke={INK} strokeWidth="5" />
          <circle cx="42" cy="78" r="22" fill={RED} stroke={INK} strokeWidth="5" />
          <circle cx="78" cy="78" r="22" fill={GREEN} stroke={INK} strokeWidth="5" />
          <Star cx={60} cy={60} r={14} />
        </svg>
      );
    case 'rps_duel_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill={ORANGE} />
          <circle cx="38" cy="44" r="22" fill={WHITE} stroke={INK} strokeWidth="5" />
          <text x="38" y="53" textAnchor="middle" fontSize="26">✊</text>
          <circle cx="82" cy="44" r="22" fill={WHITE} stroke={INK} strokeWidth="5" />
          <text x="82" y="53" textAnchor="middle" fontSize="26">✋</text>
          <circle cx="60" cy="82" r="22" fill={WHITE} stroke={INK} strokeWidth="5" />
          <text x="60" y="91" textAnchor="middle" fontSize="26">✌️</text>
        </svg>
      );
    case 'whack_mole_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill={GREEN} />
          <ellipse cx="60" cy="88" rx="40" ry="14" fill="#78350F" stroke={INK} strokeWidth="5" />
          <path d="M36 86 V54 A24 24 0 0 1 84 54 V86 Z" fill="#B45309" stroke={INK} strokeWidth="5" />
          <circle cx="51" cy="52" r="4" fill={INK} />
          <circle cx="69" cy="52" r="4" fill={INK} />
          <ellipse cx="60" cy="61" rx="7" ry="5" fill={PINK} stroke={INK} strokeWidth="3" />
          <Star cx={92} cy={26} r={13} />
        </svg>
      );
    case 'simon_echo_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#1E293B" />
          <path d="M60 16 A44 44 0 0 1 104 60 L60 60 Z" fill={RED} stroke={INK} strokeWidth="5" />
          <path d="M104 60 A44 44 0 0 1 60 104 L60 60 Z" fill={BLUE} stroke={INK} strokeWidth="5" />
          <path d="M60 104 A44 44 0 0 1 16 60 L60 60 Z" fill={YELLOW} stroke={INK} strokeWidth="5" />
          <path d="M16 60 A44 44 0 0 1 60 16 L60 60 Z" fill={GREEN} stroke={INK} strokeWidth="5" />
          <circle cx="60" cy="60" r="14" fill={WHITE} stroke={INK} strokeWidth="5" />
        </svg>
      );
    case 'hockey_flick_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#38BDF8" />
          <rect x="16" y="16" width="88" height="88" rx="18" fill="#E0F2FE" stroke={INK} strokeWidth="5" />
          <line x1="16" y1="60" x2="104" y2="60" stroke={RED} strokeWidth="4" />
          <circle cx="38" cy="82" r="14" fill={BLUE} stroke={INK} strokeWidth="4.5" />
          <circle cx="82" cy="38" r="14" fill={RED} stroke={INK} strokeWidth="4.5" />
          <circle cx="60" cy="60" r="10" fill={INK} stroke={YELLOW} strokeWidth="3" />
        </svg>
      );
    case 'volleyball_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#0EA5E9" />
          <rect x="0" y="84" width="120" height="36" fill="#FCD34D" stroke={INK} strokeWidth="4" />
          <rect x="55" y="42" width="10" height="44" fill={WHITE} stroke={INK} strokeWidth="3.5" />
          <circle cx="60" cy="38" r="22" fill={WHITE} stroke={INK} strokeWidth="5" />
          <path d="M40 34 Q60 44 80 34 M50 18 Q56 40 48 56" fill="none" stroke={YELLOW} strokeWidth="5" />
          <circle cx="28" cy="84" r="14" fill={BLUE} stroke={INK} strokeWidth="4" />
          <circle cx="92" cy="84" r="14" fill={RED} stroke={INK} strokeWidth="4" />
        </svg>
      );
    case 'carrom_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#92400E" />
          <rect x="14" y="14" width="92" height="92" rx="14" fill="#FDE68A" stroke={INK} strokeWidth="5" />
          <circle cx="22" cy="22" r="8" fill={INK} />
          <circle cx="98" cy="22" r="8" fill={INK} />
          <circle cx="22" cy="98" r="8" fill={INK} />
          <circle cx="98" cy="98" r="8" fill={INK} />
          <circle cx="60" cy="54" r="12" fill={PINK} stroke={INK} strokeWidth="3.5" />
          <circle cx="44" cy="68" r="11" fill={BLUE} stroke={INK} strokeWidth="3.5" />
          <circle cx="76" cy="68" r="11" fill={RED} stroke={INK} strokeWidth="3.5" />
          <circle cx="60" cy="86" r="11" fill={WHITE} stroke={INK} strokeWidth="3.5" />
        </svg>
      );
    case 'archery_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#22C55E" />
          <circle cx="60" cy="60" r="44" fill={WHITE} stroke={INK} strokeWidth="5" />
          <circle cx="60" cy="60" r="32" fill={BLUE} stroke={INK} strokeWidth="3.5" />
          <circle cx="60" cy="60" r="20" fill={RED} stroke={INK} strokeWidth="3.5" />
          <circle cx="60" cy="60" r="9" fill={YELLOW} stroke={INK} strokeWidth="3" />
          <line x1="60" y1="60" x2="98" y2="22" stroke={INK} strokeWidth="7" strokeLinecap="round" />
          <polygon points="90,30 108,22 98,12" fill={YELLOW} stroke={INK} strokeWidth="3.5" />
        </svg>
      );
    case 'balloon_pop_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#38BDF8" />
          <ellipse cx="42" cy="52" rx="22" ry="27" fill={RED} stroke={INK} strokeWidth="5" />
          <ellipse cx="78" cy="48" rx="22" ry="27" fill={YELLOW} stroke={INK} strokeWidth="5" />
          <line x1="42" y1="79" x2="46" y2="108" stroke={INK} strokeWidth="4" />
          <line x1="78" y1="75" x2="74" y2="108" stroke={INK} strokeWidth="4" />
          <Star cx={90} cy={22} r={14} />
        </svg>
      );
    case 'brick_breaker_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#1E293B" />
          <rect x="14" y="20" width="28" height="16" rx="4" fill={RED} stroke={INK} strokeWidth="3.5" />
          <rect x="46" y="20" width="28" height="16" rx="4" fill={YELLOW} stroke={INK} strokeWidth="3.5" />
          <rect x="78" y="20" width="28" height="16" rx="4" fill={GREEN} stroke={INK} strokeWidth="3.5" />
          <rect x="30" y="40" width="28" height="16" rx="4" fill={BLUE} stroke={INK} strokeWidth="3.5" />
          <rect x="62" y="40" width="28" height="16" rx="4" fill={ORANGE} stroke={INK} strokeWidth="3.5" />
          <circle cx="62" cy="76" r="10" fill={WHITE} stroke={INK} strokeWidth="4" />
          <rect x="28" y="94" width="64" height="14" rx="7" fill={BLUE} stroke={INK} strokeWidth="4" />
        </svg>
      );
    case 'space_duel_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#0F172A" />
          <polygon points="34,76 58,98 34,92 12,98" fill={BLUE} stroke={WHITE} strokeWidth="3.5" strokeLinejoin="round" />
          <polygon points="86,44 62,22 86,28 108,22" fill={RED} stroke={WHITE} strokeWidth="3.5" strokeLinejoin="round" />
          <line x1="34" y1="70" x2="34" y2="34" stroke="#38BDF8" strokeWidth="6" strokeLinecap="round" />
          <line x1="86" y1="50" x2="86" y2="86" stroke="#FB7185" strokeWidth="6" strokeLinecap="round" />
          <Star cx={60} cy={60} r={12} />
        </svg>
      );
    case 'road_cross_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill={GREEN} />
          <rect x="0" y="34" width="120" height="52" fill="#334155" stroke={INK} strokeWidth="4" />
          <line x1="0" y1="60" x2="120" y2="60" stroke={YELLOW} strokeWidth="4" strokeDasharray="10 8" />
          <rect x="22" y="40" width="38" height="16" rx="5" fill={RED} stroke={INK} strokeWidth="3.5" />
          <rect x="64" y="64" width="38" height="16" rx="5" fill={YELLOW} stroke={INK} strokeWidth="3.5" />
          <circle cx="38" cy="100" r="11" fill={BLUE} stroke={INK} strokeWidth="3.5" />
          <circle cx="82" cy="18" r="11" fill={RED} stroke={INK} strokeWidth="3.5" />
        </svg>
      );
    case 'tower_stack_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#0284C7" />
          <rect x="24" y="84" width="72" height="20" rx="6" fill={GREEN} stroke={INK} strokeWidth="4.5" />
          <rect x="30" y="62" width="60" height="20" rx="6" fill={YELLOW} stroke={INK} strokeWidth="4.5" />
          <rect x="36" y="40" width="48" height="20" rx="6" fill={RED} stroke={INK} strokeWidth="4.5" />
          <rect x="44" y="16" width="32" height="20" rx="6" fill={BLUE} stroke={INK} strokeWidth="4.5" />
        </svg>
      );
    case 'laser_maze_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#0B1120" />
          <line x1="16" y1="36" x2="84" y2="36" stroke="#38BDF8" strokeWidth="7" strokeLinecap="round" />
          <line x1="84" y1="36" x2="84" y2="86" stroke="#38BDF8" strokeWidth="7" strokeLinecap="round" />
          <line x1="84" y1="86" x2="26" y2="86" stroke="#FB7185" strokeWidth="7" strokeLinecap="round" />
          <line x1="70" y1="50" x2="98" y2="22" stroke={YELLOW} strokeWidth="9" strokeLinecap="round" />
          <line x1="70" y1="72" x2="98" y2="100" stroke={YELLOW} strokeWidth="9" strokeLinecap="round" />
          <circle cx="20" cy="36" r="12" fill={BLUE} stroke={WHITE} strokeWidth="3.5" />
          <circle cx="22" cy="86" r="12" fill={RED} stroke={WHITE} strokeWidth="3.5" />
        </svg>
      );
    case 'gravity_duel_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#1E1B4B" />
          <rect x="0" y="54" width="120" height="12" fill={YELLOW} stroke={INK} strokeWidth="3" />
          <rect x="26" y="20" width="24" height="24" rx="6" fill={BLUE} stroke={WHITE} strokeWidth="4" />
          <rect x="68" y="76" width="24" height="24" rx="6" fill={RED} stroke={WHITE} strokeWidth="4" />
          <polygon points="82,54 96,24 110,54" fill={ORANGE} stroke={INK} strokeWidth="3.5" />
          <polygon points="18,66 32,96 46,66" fill={ORANGE} stroke={INK} strokeWidth="3.5" />
        </svg>
      );
    case 'rocket_soccer_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#16A34A" />
          <rect x="0" y="88" width="120" height="32" fill="#14532D" />
          <circle cx="62" cy="44" r="22" fill={WHITE} stroke={INK} strokeWidth="5" />
          <circle cx="62" cy="44" r="8" fill={INK} />
          <rect x="14" y="68" width="40" height="20" rx="7" fill={BLUE} stroke={INK} strokeWidth="4.5" />
          <circle cx="24" cy="90" r="8" fill={INK} />
          <circle cx="44" cy="90" r="8" fill={INK} />
          <rect x="68" y="68" width="40" height="20" rx="7" fill={RED} stroke={INK} strokeWidth="4.5" />
          <circle cx="78" cy="90" r="8" fill={INK} />
          <circle cx="98" cy="90" r="8" fill={INK} />
        </svg>
      );
    case 'bomb_volley_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#BE185D" />
          <rect x="55" y="58" width="10" height="62" fill={WHITE} stroke={INK} strokeWidth="4" />
          <circle cx="60" cy="40" r="23" fill="#18181B" stroke={WHITE} strokeWidth="4.5" />
          <Star cx={76} cy={18} r={12} />
          <path d="M12 120 A22 22 0 0 1 56 120 Z" fill={BLUE} stroke={INK} strokeWidth="4" />
          <path d="M64 120 A22 22 0 0 1 108 120 Z" fill={RED} stroke={INK} strokeWidth="4" />
        </svg>
      );
    case 'paint_duel_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#0F172A" />
          <circle cx="38" cy="48" r="28" fill={BLUE} stroke={INK} strokeWidth="4.5" />
          <circle cx="80" cy="70" r="28" fill={RED} stroke={INK} strokeWidth="4.5" />
          <circle cx="68" cy="34" r="14" fill={BLUE} stroke={INK} strokeWidth="3.5" />
          <circle cx="36" cy="86" r="12" fill={RED} stroke={INK} strokeWidth="3.5" />
          <Star cx={60} cy={60} r={14} />
        </svg>
      );
    case 'bumper_drag_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#0284C7" />
          <circle cx="60" cy="60" r="46" fill="#FCD34D" stroke={INK} strokeWidth="5.5" />
          <circle cx="60" cy="60" r="36" fill="none" stroke={RED} strokeWidth="4" strokeDasharray="8 6" />
          <circle cx="42" cy="64" r="16" fill={BLUE} stroke={INK} strokeWidth="4.5" />
          <circle cx="78" cy="56" r="16" fill={RED} stroke={INK} strokeWidth="4.5" />
          <Star cx={60} cy={60} r={14} />
        </svg>
      );

    default:
      return <TwoPlayerExtraArt id={id} className={className} />;
  }
};
