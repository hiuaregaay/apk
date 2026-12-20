import React from 'react';
import bombPanicIcon from '../../assets/images/icon_bomb_panic_1797612425637.jpg';
import chaosArenaIcon from '../../assets/images/icon_chaos_arena_1797612426073.jpg';
import bugBashImg from '../../assets/images/game_bug_bash_1797500668679.jpg';
import colorRushImg from '../../assets/images/game_color_rush_1797494923240.jpg';
import crystalHeistImg from '../../assets/images/game_crystal_heist_1797500667508.jpg';
import gravityChaosImg from '../../assets/images/game_gravity_chaos_1797494921860.jpg';
import lavaLapsImg from '../../assets/images/game_lava_laps_1797500667868.jpg';
import pizzaPanicImg from '../../assets/images/game_pizza_panic_1797500667113.jpg';
import slimeballImg from '../../assets/images/game_slimeball_scramble_1797500666658.jpg';
import tinyTankImg from '../../assets/images/game_tiny_tank_tactics_1797500668720.jpg';
import treasureTroubleImg from '../../assets/images/game_treasure_trouble_1797494925438.jpg';
import { GameCatalogEntry } from '../types';
import { PartyBonusArt } from './PartyBonusArt';

interface GameCoverArtProps {
  game: GameCatalogEntry;
  className?: string;
}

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

/** Chunky yellow comic impact star matching the reference images */
const Star: React.FC<{ cx: number; cy: number; r?: number; rot?: number }> = ({
  cx,
  cy,
  r = 14,
  rot = 0,
}) => {
  const pts: string[] = [];
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? r : r * 0.44;
    const a = (i * Math.PI) / 4 + rot;
    pts.push(`${(cx + Math.cos(a) * rad).toFixed(1)},${(cy + Math.sin(a) * rad).toFixed(1)}`);
  }
  return (
    <polygon
      points={pts.join(' ')}
      fill={YELLOW}
      stroke={INK}
      strokeWidth="3.5"
      strokeLinejoin="round"
    />
  );
};

/** 4-Player color corner badge dots (consistent across party icons) */
const SquadDots: React.FC<{ x?: number; y?: number }> = ({ x = 60, y = 104 }) => (
  <g>
    {[BLUE, RED, GREEN, YELLOW].map((col, i) => (
      <circle
        key={col}
        cx={x - 24 + i * 16}
        cy={y}
        r="5.5"
        fill={col}
        stroke={INK}
        strokeWidth="2.8"
      />
    ))}
  </g>
);

const VectorCoverArt: React.FC<{ game: GameCatalogEntry }> = ({ game }) => {
  switch (game.id) {
    case 'chaos_arena':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full">
          <rect width="120" height="120" fill={ORANGE} />
          <circle cx="66" cy="64" r="44" fill="#C2410C" opacity="0.45" />
          <circle cx="60" cy="58" r="44" fill="#FEF3C7" stroke={INK} strokeWidth="5.5" />
          <circle cx="60" cy="58" r="31" fill="none" stroke={RED} strokeWidth="4" strokeDasharray="7 5" />
          {/* Four colliding fighters */}
          <circle cx="40" cy="72" r="13" fill={BLUE} stroke={INK} strokeWidth="4" />
          <circle cx="80" cy="72" r="13" fill={RED} stroke={INK} strokeWidth="4" />
          <circle cx="80" cy="44" r="13" fill={GREEN} stroke={INK} strokeWidth="4" />
          <circle cx="40" cy="44" r="13" fill={YELLOW} stroke={INK} strokeWidth="4" />
          <Star cx={60} cy={58} r={18} />
        </svg>
      );

    case 'bomb_panic':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full">
          <rect width="120" height="120" fill={RED} />
          {/* Tilted blast shadow */}
          <circle cx="64" cy="72" r="34" fill="#991B1B" opacity="0.55" />
          {/* Fuse */}
          <path d="M62 36 Q74 16 94 22" fill="none" stroke={INK} strokeWidth="9" strokeLinecap="round" />
          <path d="M62 36 Q74 16 94 22" fill="none" stroke="#FDE68A" strokeWidth="4.5" strokeLinecap="round" />
          {/* Bomb cap */}
          <rect x="48" y="28" width="24" height="14" rx="4" fill="#64748B" stroke={INK} strokeWidth="4.5" />
          {/* Big chunky bomb */}
          <circle cx="58" cy="68" r="32" fill="#1E293B" stroke={INK} strokeWidth="5.5" />
          <circle cx="47" cy="56" r="7" fill={WHITE} opacity="0.5" />
          {/* Cartoon face */}
          <circle cx="48" cy="70" r="4" fill={YELLOW} />
          <circle cx="68" cy="70" r="4" fill={YELLOW} />
          <Star cx={96} cy={22} r={16} />
          <SquadDots y={108} />
        </svg>
      );

    case 'color_rush':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full">
          <rect width="120" height="120" fill={TEAL} />
          <g transform="translate(5, 6) rotate(-13 60 60)">
            <rect x="18" y="18" width="84" height="84" rx="14" fill="#0F766E" opacity="0.5" />
          </g>
          <g transform="rotate(-13 60 60)">
            <rect x="18" y="18" width="42" height="42" rx="8" fill={YELLOW} stroke={INK} strokeWidth="4.5" />
            <rect x="60" y="18" width="42" height="42" rx="8" fill={GREEN} stroke={INK} strokeWidth="4.5" />
            <rect x="18" y="60" width="42" height="42" rx="8" fill={BLUE} stroke={INK} strokeWidth="4.5" />
            <rect x="60" y="60" width="42" height="42" rx="8" fill={RED} stroke={INK} strokeWidth="4.5" />
            {/* Paint brush/splat */}
            <circle cx="40" cy="40" r="11" fill={BLUE} stroke={INK} strokeWidth="3.5" />
            <circle cx="78" cy="80" r="11" fill={YELLOW} stroke={INK} strokeWidth="3.5" />
          </g>
          <Star cx={60} cy={60} r={14} />
        </svg>
      );

    case 'gravity_chaos':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full">
          <rect width="120" height="120" fill={PURPLE} />
          <circle cx="60" cy="60" r="46" fill="#4C1D95" stroke={INK} strokeWidth="5.5" />
          {/* Orbit swirl */}
          <ellipse cx="60" cy="60" rx="44" ry="18" fill="none" stroke={YELLOW} strokeWidth="5" transform="rotate(-24 60 60)" />
          {/* Big chunky up/down flip arrows */}
          <path d="M40 82 V40 M40 40 L26 54 M40 40 L54 54" fill="none" stroke={BLUE} strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M40 82 V40 M40 40 L26 54 M40 40 L54 54" fill="none" stroke={WHITE} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M80 38 V80 M80 80 L66 66 M80 80 L94 66" fill="none" stroke={RED} strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M80 38 V80 M80 80 L66 66 M80 80 L94 66" fill="none" stroke={WHITE} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <Star cx={94} cy={22} r={11} />
        </svg>
      );

    case 'treasure_trouble':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full">
          <rect width="120" height="120" fill={YELLOW} />
          <g transform="translate(5, 6) rotate(-10 60 64)">
            <rect x="20" y="34" width="80" height="58" rx="12" fill="#B45309" opacity="0.45" />
          </g>
          <g transform="rotate(-10 60 64)">
            {/* Chest body */}
            <rect x="20" y="54" width="80" height="40" rx="10" fill="#B45309" stroke={INK} strokeWidth="5" />
            {/* Open lid */}
            <path d="M18 56 Q60 22 102 56 Z" fill="#D97706" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
            {/* Glowing gold coins peeking out */}
            <circle cx="42" cy="54" r="10" fill={YELLOW} stroke={INK} strokeWidth="3.5" />
            <circle cx="60" cy="48" r="12" fill={YELLOW} stroke={INK} strokeWidth="3.5" />
            <circle cx="78" cy="54" r="10" fill={YELLOW} stroke={INK} strokeWidth="3.5" />
            {/* Brass latch */}
            <rect x="52" y="58" width="16" height="18" rx="4" fill={YELLOW} stroke={INK} strokeWidth="4" />
          </g>
          <Star cx={26} cy={26} r={12} />
          <Star cx={96} cy={28} r={10} />
        </svg>
      );

    case 'slimeball_scramble':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full">
          <rect width="120" height="120" fill={GREEN} />
          <g transform="rotate(-14 60 60)">
            <rect x="16" y="24" width="88" height="72" rx="16" fill="#4ADE80" stroke={INK} strokeWidth="5.5" />
            <line x1="60" y1="26" x2="60" y2="94" stroke={WHITE} strokeWidth="4.5" />
            <circle cx="60" cy="60" r="15" fill="none" stroke={WHITE} strokeWidth="4" />
            {/* Big slime soccer ball */}
            <circle cx="60" cy="60" r="17" fill="#A3E635" stroke={INK} strokeWidth="4.5" />
            <circle cx="54" cy="54" r="4" fill={WHITE} opacity="0.7" />
            {/* 4 corner players */}
            <circle cx="34" cy="42" r="9.5" fill={YELLOW} stroke={INK} strokeWidth="3.5" />
            <circle cx="86" cy="42" r="9.5" fill={RED} stroke={INK} strokeWidth="3.5" />
            <circle cx="34" cy="78" r="9.5" fill={BLUE} stroke={INK} strokeWidth="3.5" />
            <circle cx="86" cy="78" r="9.5" fill={GREEN} stroke={INK} strokeWidth="3.5" />
          </g>
        </svg>
      );

    case 'pizza_panic':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full">
          <rect width="120" height="120" fill={ORANGE} />
          <g transform="translate(5, 6) rotate(-14 60 62)">
            <polygon points="60,16 102,94 18,94" fill="#B45309" opacity="0.45" />
          </g>
          <g transform="rotate(-14 60 62)">
            {/* Crust */}
            <path d="M18 90 Q60 108 102 90 L96 78 Q60 92 24 78 Z" fill="#D97706" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
            {/* Cheesy slice */}
            <polygon points="60,16 96,80 24,80" fill={YELLOW} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
            {/* Pepperonis */}
            <circle cx="60" cy="46" r="8" fill={RED} stroke={INK} strokeWidth="3.5" />
            <circle cx="46" cy="68" r="8" fill={RED} stroke={INK} strokeWidth="3.5" />
            <circle cx="74" cy="68" r="8" fill={RED} stroke={INK} strokeWidth="3.5" />
            {/* Green basil */}
            <ellipse cx="62" cy="64" rx="6" ry="3.5" fill={GREEN} stroke={INK} strokeWidth="2.5" transform="rotate(-30 62 64)" />
          </g>
          <Star cx={92} cy={26} r={12} />
        </svg>
      );

    case 'crystal_heist':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full">
          <rect width="120" height="120" fill={BLUE} />
          {/* Tilted diamond */}
          <g transform="translate(5, 6) rotate(-12 60 60)">
            <polygon points="60,14 96,46 60,104 24,46" fill="#0369A1" opacity="0.45" />
          </g>
          <g transform="rotate(-12 60 60)">
            <polygon points="60,14 98,46 60,104 22,46" fill="#67E8F9" stroke={INK} strokeWidth="5.5" strokeLinejoin="round" />
            <polygon points="60,14 78,46 60,104 42,46" fill={WHITE} opacity="0.55" />
            <line x1="22" y1="46" x2="98" y2="46" stroke={INK} strokeWidth="4" />
            <polygon points="40,14 80,14 98,46 22,46" fill="#22D3EE" stroke={INK} strokeWidth="4" opacity="0.65" />
          </g>
          <Star cx={26} cy={28} r={12} />
          <Star cx={94} cy={84} r={11} />
        </svg>
      );

    case 'bug_bash':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full">
          <rect width="120" height="120" fill="#84CC16" />
          <g transform="rotate(-14 60 62)">
            {/* Antennae */}
            <path d="M46 26 Q38 14 28 16 M74 26 Q82 14 92 16" fill="none" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
            {/* Legs */}
            <path d="M24 52 H12 M22 68 H10 M28 84 H16 M96 52 H108 M98 68 H110 M92 84 H104" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
            {/* Chunky ladybug body */}
            <circle cx="60" cy="64" r="32" fill={RED} stroke={INK} strokeWidth="5.5" />
            <line x1="60" y1="36" x2="60" y2="96" stroke={INK} strokeWidth="4.5" />
            <path d="M36 42 Q60 20 84 42 Z" fill={INK} />
            <circle cx="46" cy="58" r="6" fill={INK} />
            <circle cx="74" cy="58" r="6" fill={INK} />
            <circle cx="48" cy="78" r="5" fill={INK} />
            <circle cx="72" cy="78" r="5" fill={INK} />
            <circle cx="50" cy="36" r="3.5" fill={WHITE} />
            <circle cx="70" cy="36" r="3.5" fill={WHITE} />
          </g>
          <Star cx={92} cy={28} r={12} />
        </svg>
      );

    case 'magnet_mayhem':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full">
          <rect width="120" height="120" fill="#38BDF8" />
          <g transform="rotate(-18 60 64)">
            {/* Thick comic U-magnet */}
            <path d="M34 36 V64 A26 26 0 0 0 86 64 V36" fill="none" stroke={INK} strokeWidth="26" strokeLinecap="butt" />
            <path d="M34 36 V64 A26 26 0 0 0 60 90" fill="none" stroke={RED} strokeWidth="16" strokeLinecap="butt" />
            <path d="M60 90 A26 26 0 0 0 86 64 V36" fill="none" stroke={BLUE} strokeWidth="16" strokeLinecap="butt" />
            <rect x="21" y="24" width="26" height="15" rx="4" fill={WHITE} stroke={INK} strokeWidth="4.5" />
            <rect x="73" y="24" width="26" height="15" rx="4" fill={WHITE} stroke={INK} strokeWidth="4.5" />
          </g>
          <Star cx={60} cy={24} r={13} />
          <SquadDots y={108} />
        </svg>
      );

    case 'lava_laps':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full">
          <rect width="120" height="120" fill={RED} />
          <g transform="rotate(-14 60 60)">
            {/* Racing track oval */}
            <rect x="14" y="24" width="92" height="72" rx="36" fill="#334155" stroke={INK} strokeWidth="5.5" />
            <rect x="34" y="44" width="52" height="32" rx="16" fill={ORANGE} stroke={INK} strokeWidth="4.5" />
            <rect x="24" y="34" width="72" height="52" rx="26" fill="none" stroke={WHITE} strokeWidth="3" strokeDasharray="7 6" />
            {/* Tiny racers */}
            <rect x="44" y="22" width="18" height="12" rx="4" fill={BLUE} stroke={INK} strokeWidth="3.5" />
            <rect x="64" y="84" width="18" height="12" rx="4" fill={YELLOW} stroke={INK} strokeWidth="3.5" />
          </g>
          <Star cx={94} cy={26} r={11} />
        </svg>
      );

    case 'ghost_grab':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full">
          <rect width="120" height="120" fill={PURPLE} />
          <polygon points="18,98 78,12 114,54" fill={YELLOW} opacity="0.45" />
          <g transform="rotate(-8 66 60)">
            <path
              d="M66 26 C44 26 36 42 36 60 V90 L47 82 L56 90 L66 82 L76 90 L85 82 L96 90 V60 C96 42 88 26 66 26 Z"
              fill={WHITE}
              stroke={INK}
              strokeWidth="5.5"
              strokeLinejoin="round"
            />
            <circle cx="56" cy="52" r="5.5" fill={INK} />
            <circle cx="76" cy="52" r="5.5" fill={INK} />
            <ellipse cx="66" cy="65" rx="6" ry="5" fill={PINK} stroke={INK} strokeWidth="2.8" />
          </g>
          {/* Blue hunter circle */}
          <circle cx="24" cy="94" r="14" fill={BLUE} stroke={INK} strokeWidth="4.5" />
          <Star cx={26} cy={26} r={10} />
        </svg>
      );

    case 'tiny_tank_tactics':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full">
          <rect width="120" height="120" fill={TEAL} />
          <g transform="rotate(-14 60 60)">
            {/* Blue Tank */}
            <g transform="translate(36 78) rotate(-28)">
              <rect x="-16" y="-12" width="32" height="24" rx="6" fill={BLUE} stroke={INK} strokeWidth="4.5" />
              <rect x="4" y="-4" width="18" height="8" rx="2" fill={WHITE} stroke={INK} strokeWidth="3.5" />
            </g>
            {/* Red Tank */}
            <g transform="translate(84 42) rotate(152)">
              <rect x="-16" y="-12" width="32" height="24" rx="6" fill={RED} stroke={INK} strokeWidth="4.5" />
              <rect x="4" y="-4" width="18" height="8" rx="2" fill={WHITE} stroke={INK} strokeWidth="3.5" />
            </g>
          </g>
          <Star cx={60} cy={60} r={15} />
          <SquadDots y={108} />
        </svg>
      );

    case 'wacky_workshop':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full">
          <rect width="120" height="120" fill={PINK} />
          {/* Conveyor belt */}
          <rect x="8" y="76" width="104" height="24" rx="12" fill="#334155" stroke={INK} strokeWidth="5" />
          <circle cx="24" cy="88" r="5" fill={YELLOW} />
          <circle cx="60" cy="88" r="5" fill={YELLOW} />
          <circle cx="96" cy="88" r="5" fill={YELLOW} />
          {/* Golden Gear */}
          <g transform="translate(40 46)">
            <circle r="21" fill={YELLOW} stroke={INK} strokeWidth="5" />
            <circle r="8" fill={PINK} stroke={INK} strokeWidth="4" />
          </g>
          {/* Cute Robot */}
          <rect x="64" y="34" width="38" height="36" rx="10" fill={GREEN} stroke={INK} strokeWidth="5" />
          <circle cx="76" cy="49" r="4.5" fill={WHITE} stroke={INK} strokeWidth="2.5" />
          <circle cx="90" cy="49" r="4.5" fill={WHITE} stroke={INK} strokeWidth="2.5" />
          <line x1="83" y1="34" x2="83" y2="20" stroke={INK} strokeWidth="4.5" />
          <circle cx="83" cy="17" r="6" fill={RED} stroke={INK} strokeWidth="3.5" />
        </svg>
      );

    case 'hot_potato':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full">
          <rect width="120" height="120" fill={ORANGE} />
          <circle cx="64" cy="68" r="34" fill="#C2410C" opacity="0.45" />
          {/* Sweating hot potato */}
          <g transform="rotate(-10 58 64)">
            <ellipse cx="58" cy="64" rx="34" ry="29" fill="#FDE68A" stroke={INK} strokeWidth="5.5" />
            <path d="M36 52 Q58 32 82 50" fill="none" stroke={RED} strokeWidth="6" strokeLinecap="round" opacity="0.65" />
            <circle cx="46" cy="64" r="5" fill={INK} />
            <circle cx="70" cy="64" r="5" fill={INK} />
            <path d="M46 78 Q58 70 70 78" fill="none" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
          </g>
          <Star cx={92} cy={26} r={16} />
          <SquadDots y={108} />
        </svg>
      );

    case 'crown_capture':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full">
          <rect width="120" height="120" fill={BLUE} />
          <circle cx="60" cy="62" r="46" fill="#0284C7" opacity="0.45" />
          <g transform="rotate(-10 60 58)">
            <path
              d="M20 82 L14 38 L42 56 L60 22 L78 56 L106 38 L100 82 Z"
              fill={YELLOW}
              stroke={INK}
              strokeWidth="5.5"
              strokeLinejoin="round"
            />
            <circle cx="14" cy="36" r="6" fill={WHITE} stroke={INK} strokeWidth="3.5" />
            <circle cx="60" cy="20" r="7" fill={WHITE} stroke={INK} strokeWidth="3.5" />
            <circle cx="106" cy="36" r="6" fill={WHITE} stroke={INK} strokeWidth="3.5" />
            <circle cx="60" cy="66" r="8" fill={RED} stroke={INK} strokeWidth="3.5" />
          </g>
          <SquadDots y={106} />
        </svg>
      );

    case 'meteor_dodge':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full">
          <rect width="120" height="120" fill="#1E293B" />
          <ellipse cx="64" cy="92" rx="38" ry="13" fill={RED} opacity="0.55" stroke={YELLOW} strokeWidth="3.5" />
          {/* Flame tail */}
          <polygon points="18,12 72,50 48,74" fill={YELLOW} stroke={ORANGE} strokeWidth="4" strokeLinejoin="round" />
          {/* Meteor boulder */}
          <circle cx="64" cy="60" r="26" fill={ORANGE} stroke={INK} strokeWidth="5.5" />
          <circle cx="56" cy="52" r="7" fill="#FDE68A" />
          <circle cx="74" cy="68" r="5" fill="#B45309" />
          <Star cx={96} cy={26} r={12} />
        </svg>
      );

    case 'coin_rush':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full">
          <rect width="120" height="120" fill={GREEN} />
          <circle cx="44" cy="70" r="24" fill={YELLOW} stroke={INK} strokeWidth="5" />
          <circle cx="44" cy="70" r="14" fill="none" stroke="#B45309" strokeWidth="3" />
          <circle cx="76" cy="48" r="25" fill={YELLOW} stroke={INK} strokeWidth="5" />
          <circle cx="76" cy="48" r="15" fill="none" stroke="#B45309" strokeWidth="3" />
          <text
            x="76"
            y="57"
            textAnchor="middle"
            fill="#92400E"
            fontSize="26"
            fontWeight="900"
            fontFamily="Fredoka, sans-serif"
          >
            $
          </text>
          <circle cx="78" cy="86" r="15" fill={BLUE} stroke={INK} strokeWidth="4.5" />
          <Star cx={26} cy={28} r={12} />
        </svg>
      );

    case 'hex_drop':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full">
          <defs>
            <linearGradient id="hexSkyBg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0284C7" />
              <stop offset="100%" stopColor="#38BDF8" />
            </linearGradient>
          </defs>
          <rect width="120" height="120" fill="url(#hexSkyBg)" />
          {/* Fluffy clouds */}
          <circle cx="22" cy="96" r="18" fill={WHITE} opacity="0.85" />
          <circle cx="48" cy="100" r="20" fill={WHITE} opacity="0.85" />
          <circle cx="96" cy="94" r="18" fill={WHITE} opacity="0.85" />
          {/* 3D Extruded Yellow Hex */}
          <g transform="translate(42 54)">
            <polygon points="-24,6 0,18 24,6 24,18 0,30 -24,18" fill="#B45309" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
            <polygon points="0,-16 24,-4 24,6 0,18 -24,6 -24,-4" fill={YELLOW} stroke={INK} strokeWidth="4.2" strokeLinejoin="round" />
            <ellipse cx="-6" cy="-4" rx="8" ry="4" fill="#FEF9C3" opacity="0.8" />
          </g>
          {/* 3D Extruded Coral Hex (tilted & falling!) */}
          <g transform="translate(80 72) rotate(18)">
            <polygon points="-20,5 0,15 20,5 20,15 0,25 -20,15" fill="#9F1239" stroke={INK} strokeWidth="3.8" strokeLinejoin="round" />
            <polygon points="0,-13 20,-3 20,5 0,15 -20,5 -20,-3" fill="#FB7185" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
            <path d="M-4,-2 L-11,-7 M-4,-2 L8,-6 M-4,-2 L3,8" stroke={INK} strokeWidth="2.8" strokeLinecap="round" />
          </g>
          {/* Jumping Blue Hero */}
          <g transform="translate(42 32)">
            <circle r="13" fill={BLUE} stroke={INK} strokeWidth="4.5" />
            <circle cx="-4" cy="-2" r="2.6" fill={INK} />
            <circle cx="4" cy="-2" r="2.6" fill={INK} />
            <ellipse cx="-4" cy="-7" rx="4" ry="2" fill={WHITE} opacity="0.7" />
          </g>
          {/* Tiny Red Rival Falling */}
          <circle cx="88" cy="40" r="10.5" fill={RED} stroke={INK} strokeWidth="4" />
          <Star cx={22} cy={24} r={10} />
          <SquadDots y={108} />
        </svg>
      );

    case 'laser_tag':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full">
          <rect width="120" height="120" fill="#1E293B" />
          {/* Ricochet laser beams */}
          <line x1="16" y1="96" x2="62" y2="56" stroke={BLUE} strokeWidth="10" strokeLinecap="round" />
          <line x1="16" y1="96" x2="62" y2="56" stroke={WHITE} strokeWidth="3.5" strokeLinecap="round" />
          <line x1="62" y1="56" x2="104" y2="24" stroke={RED} strokeWidth="10" strokeLinecap="round" />
          <line x1="62" y1="56" x2="104" y2="24" stroke={WHITE} strokeWidth="3.5" strokeLinecap="round" />
          {/* Center prism block */}
          <rect x="44" y="40" width="32" height="32" rx="8" fill={TEAL} stroke={INK} strokeWidth="5" />
          <circle cx="22" cy="92" r="12" fill={BLUE} stroke={INK} strokeWidth="4" />
          <circle cx="98" cy="26" r="12" fill={RED} stroke={INK} strokeWidth="4" />
          <Star cx={60} cy={56} r={12} />
        </svg>
      );

    default:
      return <PartyBonusArt id={game.id} />;
  }
};

const RASTER_PARTY_MAP: Partial<Record<GameCatalogEntry['id'], { src: string; scale?: string }>> = {
  chaos_arena: { src: chaosArenaIcon, scale: 'scale-[1.12]' },
  bomb_panic: { src: bombPanicIcon, scale: 'scale-[1.36]' },
  bug_bash: { src: bugBashImg, scale: 'scale-[1.06]' },
  color_rush: { src: colorRushImg, scale: 'scale-[1.06]' },
  crystal_heist: { src: crystalHeistImg, scale: 'scale-[1.06]' },
  gravity_chaos: { src: gravityChaosImg, scale: 'scale-[1.06]' },
  lava_laps: { src: lavaLapsImg, scale: 'scale-[1.06]' },
  pizza_panic: { src: pizzaPanicImg, scale: 'scale-[1.06]' },
  slimeball_scramble: { src: slimeballImg, scale: 'scale-[1.06]' },
  tiny_tank_tactics: { src: tinyTankImg, scale: 'scale-[1.06]' },
  treasure_trouble: { src: treasureTroubleImg, scale: 'scale-[1.06]' },
};

export const GameCoverArt: React.FC<GameCoverArtProps> = ({ game, className = '' }) => {
  const raster = RASTER_PARTY_MAP[game.id];
  if (raster) {
    return (
      <div className={`relative w-full h-full overflow-hidden ${className}`}>
        <img
          src={raster.src}
          alt={game.title}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className={`w-full h-full object-cover ${raster.scale ?? ''}`}
        />
      </div>
    );
  }
  return (
    <div className={`relative w-full h-full overflow-hidden ${className}`}>
      <VectorCoverArt game={game} />
      <div className="pointer-events-none absolute inset-0 gloss-icon-sheen" />
    </div>
  );
};
