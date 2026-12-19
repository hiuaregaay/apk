import React from 'react';
import airHockeyIcon from '../../assets/images/icon_air_hockey_1797612424621.jpg';
import chessIcon from '../../assets/images/icon_chess_1797612425941.jpg';
import pingPongIcon from '../../assets/images/icon_ping_pong_1797612424584.jpg';
import tugOfWarIcon from '../../assets/images/icon_tug_of_war_1797612424055.jpg';
import { TwoPlayerCatalogEntry } from '../types';
import { TwoPlayerBonusArt } from './TwoPlayerBonusArt';

interface TwoPlayerCoverArtProps {
  game: TwoPlayerCatalogEntry;
  className?: string;
}

const INK = '#111111';
const BLUE = '#29B6F6';
const BLUE_DK = '#0284C7';
const RED = '#FF3B30';
const RED_DK = '#B91C1C';
const GREEN = '#22C55E';
const TEAL = '#16B896';
const YELLOW = '#FFC107';
const ORANGE = '#F97316';
const WHITE = '#FFFFFF';

/** Chunky yellow comic impact star matching the reference images */
const Star: React.FC<{ cx: number; cy: number; r?: number; rot?: number }> = ({
  cx,
  cy,
  r = 16,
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

export const TwoPlayerCoverArt: React.FC<TwoPlayerCoverArtProps> = ({ game, className = '' }) => {
  if (game.id === 'ping_pong') {
    return (
      <img
        src={pingPongIcon}
        alt="Ping Pong"
        referrerPolicy="no-referrer"
        className={`w-full h-full object-cover ${className}`}
      />
    );
  }
  if (game.id === 'air_hockey') {
    return (
      <img
        src={airHockeyIcon}
        alt="Air Hockey"
        referrerPolicy="no-referrer"
        className={`w-full h-full object-cover scale-[1.14] ${className}`}
      />
    );
  }
  if (game.id === 'tug_of_war') {
    return (
      <img
        src={tugOfWarIcon}
        alt="Tug of War"
        referrerPolicy="no-referrer"
        className={`w-full h-full object-cover ${className}`}
      />
    );
  }
  if (game.id === 'chess') {
    return (
      <img
        src={chessIcon}
        alt="Chess"
        referrerPolicy="no-referrer"
        className={`w-full h-full object-cover ${className}`}
      />
    );
  }

  switch (game.id) {
    case 'tic_tac_toe':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#F472B6" />
          <g transform="translate(6, 6) rotate(-10 60 60)">
            <rect x="16" y="16" width="88" height="88" rx="16" fill="#BE185D" opacity="0.45" />
          </g>
          <g transform="rotate(-10 60 60)">
            <rect x="16" y="16" width="88" height="88" rx="16" fill={WHITE} stroke={INK} strokeWidth="5" />
            <line x1="45" y1="24" x2="45" y2="96" stroke={INK} strokeWidth="5.5" strokeLinecap="round" />
            <line x1="75" y1="24" x2="75" y2="96" stroke={INK} strokeWidth="5.5" strokeLinecap="round" />
            <line x1="24" y1="45" x2="96" y2="45" stroke={INK} strokeWidth="5.5" strokeLinecap="round" />
            <line x1="24" y1="75" x2="96" y2="75" stroke={INK} strokeWidth="5.5" strokeLinecap="round" />
            {/* Blue X */}
            <path d="M26 26 L39 39 M39 26 L26 39" stroke={INK} strokeWidth="10" strokeLinecap="round" />
            <path d="M26 26 L39 39 M39 26 L26 39" stroke={BLUE} strokeWidth="5.5" strokeLinecap="round" />
            <path d="M54 54 L66 66 M66 54 L54 66" stroke={INK} strokeWidth="10" strokeLinecap="round" />
            <path d="M54 54 L66 66 M66 54 L54 66" stroke={BLUE} strokeWidth="5.5" strokeLinecap="round" />
            <path d="M81 81 L94 94 M94 81 L81 94" stroke={INK} strokeWidth="10" strokeLinecap="round" />
            <path d="M81 81 L94 94 M94 81 L81 94" stroke={BLUE} strokeWidth="5.5" strokeLinecap="round" />
            {/* Red O */}
            <circle cx="88" cy="32" r="8" fill="none" stroke={INK} strokeWidth="9" />
            <circle cx="88" cy="32" r="8" fill="none" stroke={RED} strokeWidth="4.8" />
            <circle cx="32" cy="88" r="8" fill="none" stroke={INK} strokeWidth="9" />
            <circle cx="32" cy="88" r="8" fill="none" stroke={RED} strokeWidth="4.8" />
            {/* Win slash */}
            <line x1="22" y1="22" x2="98" y2="98" stroke={YELLOW} strokeWidth="6" strokeLinecap="round" />
          </g>
        </svg>
      );

    case 'connect_four':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#38BDF8" />
          <g transform="translate(6, 7) rotate(-11 60 60)">
            <rect x="16" y="24" width="88" height="76" rx="14" fill="#0369A1" opacity="0.5" />
          </g>
          <g transform="rotate(-11 60 60)">
            <rect x="16" y="24" width="88" height="76" rx="14" fill="#2563EB" stroke={INK} strokeWidth="5.5" />
            {[0, 1, 2, 3].map((c) =>
              [0, 1, 2].map((r) => {
                const cx = 31 + c * 19;
                const cy = 40 + r * 21;
                const fill =
                  (r === 2 && c < 3) || (r === 1 && c === 1)
                    ? RED
                    : r === 0 && c === 3
                    ? WHITE
                    : YELLOW;
                return (
                  <circle
                    key={`${r}-${c}`}
                    cx={cx}
                    cy={cy}
                    r="8"
                    fill={fill}
                    stroke={INK}
                    strokeWidth="3.5"
                  />
                );
              }),
            )}
          </g>
          {/* Dropping disc */}
          <circle cx="88" cy="20" r="10" fill={RED} stroke={INK} strokeWidth="4" />
          <path d="M88 32 L88 38" stroke={WHITE} strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );

    case 'spinner_war':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill={ORANGE} />
          <circle cx="66" cy="67" r="46" fill="#C2410C" opacity="0.45" />
          <circle cx="60" cy="60" r="46" fill="#FED7AA" stroke={INK} strokeWidth="5.5" />
          <circle cx="60" cy="60" r="32" fill="#FFF7ED" stroke={ORANGE} strokeWidth="4" strokeDasharray="7 6" />
          {/* Motion arcs */}
          <path d="M22 46 A38 38 0 0 1 56 20" fill="none" stroke={BLUE} strokeWidth="5" strokeLinecap="round" opacity="0.7" />
          <path d="M98 74 A38 38 0 0 1 64 100" fill="none" stroke={RED} strokeWidth="5" strokeLinecap="round" opacity="0.7" />
          {/* Blue spinner */}
          <circle cx="43" cy="52" r="17" fill={BLUE} stroke={INK} strokeWidth="4.5" />
          <circle cx="43" cy="52" r="7" fill={WHITE} stroke={INK} strokeWidth="3" />
          {/* Red spinner */}
          <circle cx="77" cy="68" r="17" fill={RED} stroke={INK} strokeWidth="4.5" />
          <circle cx="77" cy="68" r="7" fill={WHITE} stroke={INK} strokeWidth="3" />
          <Star cx={60} cy={60} r={16} />
        </svg>
      );

    case 'sumo_ring':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill={YELLOW} />
          <circle cx="66" cy="67" r="46" fill="#B45309" opacity="0.4" />
          <circle cx="60" cy="60" r="46" fill="#F59E0B" stroke={INK} strokeWidth="5.5" />
          <circle cx="60" cy="60" r="37" fill="#FEF3C7" stroke="#92400E" strokeWidth="4" />
          <path d="M53 40 L67 40 M53 80 L67 80" stroke={INK} strokeWidth="4" strokeLinecap="round" />
          {/* Blue wrestler */}
          <g>
            <circle cx="42" cy="60" r="16" fill={BLUE} stroke={INK} strokeWidth="4.5" />
            <circle cx="38" cy="48" r="7" fill={INK} />
            <circle cx="50" cy="58" r="2.6" fill={INK} />
            <circle cx="50" cy="65" r="2.6" fill={INK} />
          </g>
          {/* Red wrestler */}
          <g>
            <circle cx="78" cy="60" r="16" fill={RED} stroke={INK} strokeWidth="4.5" />
            <circle cx="82" cy="48" r="7" fill={INK} />
            <circle cx="70" cy="58" r="2.6" fill={INK} />
            <circle cx="70" cy="65" r="2.6" fill={INK} />
          </g>
          <Star cx={60} cy={60} r={13} rot={0.4} />
        </svg>
      );

    case 'snakes_duel':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill={GREEN} />
          <g transform="translate(5, 6) rotate(-8 60 60)">
            <rect x="14" y="14" width="92" height="92" rx="16" fill="#14532D" opacity="0.45" />
          </g>
          <g transform="rotate(-8 60 60)">
            <rect x="14" y="14" width="92" height="92" rx="16" fill="#14532D" stroke={INK} strokeWidth="5" />
            {/* Blue snake */}
            <path d="M26 88 V46 H54 V30" fill="none" stroke={INK} strokeWidth="17" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M26 88 V46 H54 V30" fill="none" stroke={BLUE} strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="54" cy="30" r="8.5" fill={BLUE} stroke={INK} strokeWidth="3.5" />
            <circle cx="51" cy="27" r="2" fill={WHITE} />
            <circle cx="57" cy="27" r="2" fill={WHITE} />
            {/* Red snake */}
            <path d="M94 32 V74 H66 V90" fill="none" stroke={INK} strokeWidth="17" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M94 32 V74 H66 V90" fill="none" stroke={RED} strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="66" cy="90" r="8.5" fill={RED} stroke={INK} strokeWidth="3.5" />
            <circle cx="63" cy="93" r="2" fill={WHITE} />
            <circle cx="69" cy="93" r="2" fill={WHITE} />
            {/* Golden Apple */}
            <circle cx="60" cy="60" r="10" fill={YELLOW} stroke={INK} strokeWidth="3.5" />
            <path d="M60 49 Q66 43 70 46" fill="none" stroke="#4ADE80" strokeWidth="3.5" strokeLinecap="round" />
          </g>
        </svg>
      );

    case 'pool_duel':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill={TEAL} />
          <g transform="translate(6, 7) rotate(-14 60 60)">
            <rect x="14" y="22" width="92" height="76" rx="14" fill="#0F766E" opacity="0.55" />
          </g>
          <g transform="rotate(-14 60 60)">
            <rect x="14" y="22" width="92" height="76" rx="14" fill="#92400E" stroke={INK} strokeWidth="5.5" />
            <rect x="22" y="30" width="76" height="60" rx="7" fill={GREEN} stroke={INK} strokeWidth="3.5" />
            {/* Corner pockets */}
            <circle cx="25" cy="33" r="6" fill={INK} />
            <circle cx="95" cy="33" r="6" fill={INK} />
            <circle cx="25" cy="87" r="6" fill={INK} />
            <circle cx="95" cy="87" r="6" fill={INK} />
            {/* Shot swoosh */}
            <path d="M40 66 L70 52" stroke={WHITE} strokeWidth="5" strokeDasharray="5 5" strokeLinecap="round" opacity="0.9" />
            {/* Cue ball, 8 ball, red ball */}
            <circle cx="38" cy="68" r="9.5" fill={WHITE} stroke={INK} strokeWidth="3.5" />
            <circle cx="70" cy="52" r="9.5" fill={INK} stroke={INK} strokeWidth="2" />
            <circle cx="70" cy="52" r="4.2" fill={WHITE} />
            <circle cx="82" cy="68" r="9.5" fill={RED} stroke={INK} strokeWidth="3.5" />
            {/* Cue stick */}
            <line x1="2" y1="88" x2="29" y2="73" stroke={INK} strokeWidth="10" strokeLinecap="round" />
            <line x1="2" y1="88" x2="29" y2="73" stroke={YELLOW} strokeWidth="5" strokeLinecap="round" />
          </g>
        </svg>
      );

    case 'penalty_kicks':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill={BLUE} />
          <g transform="translate(5, 6) rotate(-10 60 60)">
            <rect x="14" y="16" width="92" height="88" rx="14" fill={BLUE_DK} opacity="0.5" />
          </g>
          <g transform="rotate(-10 60 60)">
            <rect x="14" y="16" width="92" height="88" rx="14" fill={GREEN} stroke={INK} strokeWidth="5" />
            {/* Goal frame */}
            <path d="M26 48 V24 H94 V48" fill="none" stroke={INK} strokeWidth="11" strokeLinejoin="round" />
            <path d="M26 48 V24 H94 V48" fill="none" stroke={WHITE} strokeWidth="6" strokeLinejoin="round" />
            {/* Diving red keeper */}
            <circle cx="76" cy="40" r="11" fill={RED} stroke={INK} strokeWidth="4" />
            <circle cx="62" cy="36" r="5" fill={WHITE} stroke={INK} strokeWidth="3" />
            {/* Curving ball trail */}
            <path d="M44 88 Q54 62 42 40" fill="none" stroke={WHITE} strokeWidth="6" strokeLinecap="round" strokeDasharray="6 5" />
            {/* Soccer ball */}
            <circle cx="44" cy="86" r="12" fill={WHITE} stroke={INK} strokeWidth="4.5" />
            <polygon points="44,79 49,83 47,89 41,89 39,83" fill={INK} />
          </g>
          <Star cx={88} cy={86} r={11} />
        </svg>
      );

    case 'sword_duel':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#FB7185" />
          <polygon points="0,0 120,0 0,120" fill={BLUE} />
          {/* Crossed comic blades */}
          <g stroke={INK} strokeWidth="4.5" strokeLinejoin="round">
            {/* Blue Sword */}
            <path d="M22 96 L80 28 L94 20 L88 36 L30 104 Z" fill={WHITE} />
            <line x1="20" y1="80" x2="46" y2="104" stroke={INK} strokeWidth="10" strokeLinecap="round" />
            <line x1="20" y1="80" x2="46" y2="104" stroke={BLUE} strokeWidth="5.5" strokeLinecap="round" />
            {/* Red Sword */}
            <path d="M98 96 L40 28 L26 20 L32 36 L90 104 Z" fill={WHITE} />
            <line x1="100" y1="80" x2="74" y2="104" stroke={INK} strokeWidth="10" strokeLinecap="round" />
            <line x1="100" y1="80" x2="74" y2="104" stroke={RED} strokeWidth="5.5" strokeLinecap="round" />
          </g>
          <Star cx={60} cy={58} r={18} />
        </svg>
      );

    case 'mini_golf':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill={GREEN} />
          <g transform="translate(6, 6) rotate(-13 60 60)">
            <rect x="16" y="16" width="88" height="88" rx="18" fill="#15803D" opacity="0.55" />
          </g>
          <g transform="rotate(-13 60 60)">
            <rect x="16" y="16" width="88" height="88" rx="18" fill="#4ADE80" stroke={INK} strokeWidth="5" />
            <circle cx="62" cy="46" r="12" fill={INK} stroke={WHITE} strokeWidth="3" />
            {/* Flag */}
            <line x1="62" y1="46" x2="62" y2="10" stroke={INK} strokeWidth="5.5" strokeLinecap="round" />
            <polygon points="62,10 92,20 62,30" fill={YELLOW} stroke={INK} strokeWidth="4" strokeLinejoin="round" />
            {/* Dotted path */}
            <path d="M34 88 Q46 66 56 54" fill="none" stroke={WHITE} strokeWidth="5" strokeDasharray="5 5" strokeLinecap="round" />
            <circle cx="32" cy="90" r="10.5" fill={BLUE} stroke={INK} strokeWidth="4" />
            <circle cx="86" cy="82" r="10.5" fill={RED} stroke={INK} strokeWidth="4" />
          </g>
        </svg>
      );

    case 'knife_hit':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#334155" />
          <circle cx="65" cy="66" r="30" fill="#0F172A" opacity="0.55" />
          {/* Stuck Red knife top */}
          <g stroke={INK} strokeWidth="4" strokeLinejoin="round">
            <rect x="54" y="6" width="12" height="20" rx="4" fill={RED} />
            <polygon points="55,26 65,26 60,40" fill="#E2E8F0" />
            {/* Stuck Blue knife bottom */}
            <rect x="54" y="94" width="12" height="20" rx="4" fill={BLUE} />
            <polygon points="55,94 65,94 60,80" fill="#E2E8F0" />
            {/* Side knife */}
            <rect x="94" y="54" width="20" height="12" rx="4" fill={BLUE} />
            <polygon points="94,55 94,65 80,60" fill="#E2E8F0" />
          </g>
          {/* Wooden log target */}
          <circle cx="60" cy="60" r="29" fill="#92400E" stroke={INK} strokeWidth="5.5" />
          <circle cx="60" cy="60" r="21" fill="#FDE68A" stroke="#B45309" strokeWidth="3.5" />
          <circle cx="60" cy="60" r="10" fill="none" stroke="#B45309" strokeWidth="3" />
          {/* Green Apple */}
          <circle cx="28" cy="48" r="10" fill={GREEN} stroke={INK} strokeWidth="4" />
          <Star cx={88} cy={26} r={10} />
        </svg>
      );

    case 'slap_hands':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill={YELLOW} />
          {/* Red Slap Hand */}
          <path
            d="M24 12 H54 V46 L62 61 C63 66 57 69 53 64 V83 C53 88 46 88 46 83 V64 H41 V86 C41 91 34 91 34 86 V64 H30 V82 C30 87 23 87 23 82 V55 L15 62 C11 64 8 58 12 54 L24 41 Z"
            fill={RED}
            stroke={INK}
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          {/* Blue Slap Hand */}
          <path
            d="M66 108 H96 V74 L104 59 C105 54 99 51 95 56 V37 C95 32 88 32 88 37 V56 H83 V34 C83 29 76 29 76 34 V56 H72 V38 C72 33 65 33 65 38 V65 L57 58 C53 56 50 62 54 66 L66 79 Z"
            fill={BLUE}
            stroke={INK}
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          <Star cx={60} cy={58} r={17} />
        </svg>
      );

    case 'basketball_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill={ORANGE} />
          {/* Hoop & backboard */}
          <rect x="34" y="12" width="52" height="32" rx="7" fill={WHITE} stroke={INK} strokeWidth="4.5" />
          <rect x="46" y="20" width="28" height="16" rx="3" fill="none" stroke={RED} strokeWidth="3.5" />
          <circle cx="60" cy="48" r="16" fill="#1E293B" stroke={RED} strokeWidth="5.5" />
          <circle cx="60" cy="48" r="18.5" fill="none" stroke={INK} strokeWidth="3" />
          {/* Arc trail */}
          <path d="M40 88 Q28 52 54 46" fill="none" stroke={WHITE} strokeWidth="6" strokeLinecap="round" opacity="0.85" />
          {/* Basketball */}
          <circle cx="48" cy="84" r="20" fill="#FB923C" stroke={INK} strokeWidth="5" />
          <path d="M29 84 H67 M48 65 V103" stroke={INK} strokeWidth="3.5" />
          <path d="M35 70 Q48 84 35 98 M61 70 Q48 84 61 98" fill="none" stroke={INK} strokeWidth="3" />
          <Star cx={92} cy={76} r={12} />
        </svg>
      );

    case 'tank_duel_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill="#38BDF8" />
          <polygon points="120,0 120,120 0,120" fill="#FDE68A" />
          {/* Bunker wall */}
          <rect x="38" y="54" width="44" height="14" rx="5" fill="#64748B" stroke={INK} strokeWidth="4.5" />
          {/* Blue Tank */}
          <g transform="translate(32 86) rotate(-35)">
            <rect x="-15" y="-12" width="30" height="24" rx="6" fill={BLUE} stroke={INK} strokeWidth="4.5" />
            <rect x="4" y="-4.5" width="18" height="9" rx="2" fill={WHITE} stroke={INK} strokeWidth="3.5" />
            <circle cx="-1" cy="0" r="6" fill={BLUE_DK} stroke={INK} strokeWidth="3" />
          </g>
          {/* Red Tank */}
          <g transform="translate(88 34) rotate(145)">
            <rect x="-15" y="-12" width="30" height="24" rx="6" fill={RED} stroke={INK} strokeWidth="4.5" />
            <rect x="4" y="-4.5" width="18" height="9" rx="2" fill={WHITE} stroke={INK} strokeWidth="3.5" />
            <circle cx="-1" cy="0" r="6" fill={RED_DK} stroke={INK} strokeWidth="3" />
          </g>
          {/* Bouncing shell */}
          <path d="M52 72 L66 36" stroke={WHITE} strokeWidth="4" strokeDasharray="5 5" strokeLinecap="round" />
          <circle cx="64" cy="36" r="7.5" fill={YELLOW} stroke={INK} strokeWidth="3.5" />
          <Star cx={96} cy={88} r={11} />
        </svg>
      );

    case 'bowling_2p':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill={YELLOW} />
          <g transform="rotate(-11 60 60)">
            <polygon points="30,8 90,8 106,114 14,114" fill="#F59E0B" stroke={INK} strokeWidth="5.5" />
            <polygon points="36,12 84,12 96,110 24,110" fill="#FEF3C7" />
            {/* Three chunky pins */}
            {[
              [60, 42],
              [42, 54],
              [78, 54],
            ].map(([cx, cy], i) => (
              <g key={i}>
                <rect x={cx - 8} y={cy - 12} width="16" height="26" rx="8" fill={WHITE} stroke={INK} strokeWidth="3.8" />
                <rect x={cx - 7} y={cy - 3} width="14" height="4.5" fill={RED} />
                <circle cx={cx} cy={cy - 15} r="6.5" fill={WHITE} stroke={INK} strokeWidth="3.2" />
              </g>
            ))}
            {/* Rolling Blue Ball */}
            <circle cx="54" cy="88" r="21" fill={BLUE} stroke={INK} strokeWidth="5" />
            <circle cx="46" cy="80" r="4.5" fill={WHITE} opacity="0.65" />
            <circle cx="56" cy="81" r="2.8" fill={BLUE_DK} />
            <circle cx="64" cy="86" r="2.8" fill={BLUE_DK} />
            <circle cx="56" cy="91" r="2.8" fill={BLUE_DK} />
          </g>
          <Star cx={88} cy={26} r={12} />
        </svg>
      );

    case 'neon_darts':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill={TEAL} />
          <circle cx="65" cy="66" r="45" fill="#0F766E" opacity="0.5" />
          <circle cx="60" cy="60" r="45" fill="#1E293B" stroke={INK} strokeWidth="5.5" />
          <circle cx="60" cy="60" r="36" fill={GREEN} stroke={INK} strokeWidth="3.5" />
          <circle cx="60" cy="60" r="27" fill="#FEF3C7" stroke={INK} strokeWidth="3" />
          <circle cx="60" cy="60" r="18" fill={RED} stroke={INK} strokeWidth="3" />
          <circle cx="60" cy="60" r="9" fill={YELLOW} stroke={INK} strokeWidth="3" />
          {/* Flying Blue Dart */}
          <line x1="60" y1="60" x2="96" y2="24" stroke={INK} strokeWidth="7" strokeLinecap="round" />
          <polygon points="84,36 108,18 98,8 78,28" fill={BLUE} stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          <Star cx={26} cy={26} r={11} />
        </svg>
      );

    case 'finger_joust':
      return (
        <svg viewBox="0 0 120 120" className={`w-full h-full ${className}`}>
          <rect width="120" height="120" fill={GREEN} />
          <g transform="rotate(-12 60 60)">
            <rect x="28" y="-12" width="64" height="144" fill="#FDE68A" stroke={INK} strokeWidth="5.5" />
            {/* Blue Knight bottom */}
            <polygon points="46,74 53,36 60,74" fill="#E2E8F0" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
            <rect x="34" y="76" width="38" height="28" rx="12" fill={BLUE} stroke={INK} strokeWidth="4.5" />
            <circle cx="53" cy="90" r="10" fill={WHITE} stroke={INK} strokeWidth="3.5" />
            {/* Red Knight top */}
            <polygon points="60,46 67,84 74,46" fill="#E2E8F0" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
            <rect x="48" y="16" width="38" height="28" rx="12" fill={RED} stroke={INK} strokeWidth="4.5" />
            <circle cx="67" cy="30" r="10" fill={WHITE} stroke={INK} strokeWidth="3.5" />
          </g>
          <Star cx={60} cy={60} r={17} />
        </svg>
      );

    default:
      return <TwoPlayerBonusArt id={game.id} className={className} />;
  }
};
