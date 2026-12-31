import React from 'react';
import { GameCatalogEntry } from '../types';

const INK = '#232A32';

const PARTY_COVERS: Record<GameCatalogEntry['id'], () => React.ReactNode> = {
  stickman_soccer: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#58B847" />
      <rect x="0" y="40" width="200" height="40" fill="#4BA33C" />
      <rect x="0" y="120" width="200" height="40" fill="#4BA33C" />
      <circle cx="100" cy="100" r="38" fill="none" stroke="#FFFFFF" strokeWidth="5" />
      <circle cx="54" cy="70" r="18" fill="#1DA1E8" stroke={INK} strokeWidth="5" />
      <circle cx="146" cy="70" r="18" fill="#F25041" stroke={INK} strokeWidth="5" />
      <circle cx="100" cy="104" r="24" fill="#FFFFFF" stroke={INK} strokeWidth="5" />
      <polygon points="100,92 110,100 106,112 94,112 90,100" fill={INK} />
    </svg>
  ),
  lava_tiles: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#F97316" />
      {[18, 72, 126].map((x) =>
        [18, 72, 126].map((y) => (
          <rect
            key={`${x}-${y}`}
            x={x}
            y={y}
            width="48"
            height="48"
            rx="8"
            fill={x === 72 && y === 72 ? '#EF4444' : '#B57B52'}
            stroke={INK}
            strokeWidth="4.5"
          />
        )),
      )}
      <circle cx="42" cy="42" r="15" fill="#1DA1E8" stroke={INK} strokeWidth="4.5" />
      <circle cx="150" cy="96" r="15" fill="#FFE135" stroke={INK} strokeWidth="4.5" />
    </svg>
  ),
  temple_relics: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#D4A373" />
      <rect x="20" y="20" width="44" height="22" rx="4" fill="#A97142" stroke={INK} strokeWidth="4" />
      <polygon points="100,40 134,88 100,136 66,88" fill="#FFE135" stroke={INK} strokeWidth="5.5" strokeLinejoin="round" />
      <circle cx="46" cy="112" r="16" fill="#58B847" stroke={INK} strokeWidth="4.5" />
      <circle cx="154" cy="70" r="16" fill="#F25041" stroke={INK} strokeWidth="4.5" />
    </svg>
  ),
  ice_cream_bumpers: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#93E2FA" />
      <circle cx="64" cy="78" r="32" fill="#F472B6" stroke={INK} strokeWidth="5" />
      <circle cx="136" cy="96" r="32" fill="#FFE135" stroke={INK} strokeWidth="5" />
      <circle cx="96" cy="134" r="24" fill="#1DA1E8" stroke={INK} strokeWidth="5" />
    </svg>
  ),
  paint_splash_turf: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#E2E8F0" />
      <circle cx="54" cy="60" r="56" fill="#1DA1E8" />
      <circle cx="146" cy="72" r="54" fill="#F25041" />
      <circle cx="90" cy="144" r="52" fill="#58B847" />
      <circle cx="148" cy="146" r="46" fill="#FFE135" />
      <circle cx="100" cy="98" r="22" fill="#FFFFFF" stroke={INK} strokeWidth="5" />
    </svg>
  ),
  bomb_hot_potato: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#FFCE73" />
      <circle cx="100" cy="108" r="46" fill="#232A32" stroke="#18181B" strokeWidth="5" />
      <rect x="88" y="48" width="24" height="18" rx="4" fill="#475569" stroke="#18181B" strokeWidth="4" />
      <circle cx="122" cy="36" r="16" fill="#F25041" stroke={INK} strokeWidth="4" />
      <circle cx="122" cy="36" r="8" fill="#FFE135" />
    </svg>
  ),
  tank_duel_arena: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#F5D399" />
      <rect x="74" y="72" width="52" height="26" rx="6" fill="#B5754A" stroke={INK} strokeWidth="4.5" />
      <rect x="28" y="106" width="44" height="34" rx="8" fill="#1DA1E8" stroke={INK} strokeWidth="5" />
      <rect x="128" y="34" width="44" height="34" rx="8" fill="#F25041" stroke={INK} strokeWidth="5" />
    </svg>
  ),
  crown_stadium: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#6366F1" />
      <polygon points="36,136 28,60 72,92 100,44 128,92 172,60 164,136" fill="#FFE135" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
      <rect x="36" y="128" width="128" height="20" rx="6" fill="#F59E0B" stroke={INK} strokeWidth="5" />
    </svg>
  ),
  cannon_raft: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#38BDF8" />
      <rect x="30" y="64" width="140" height="84" rx="16" fill="#B5754A" stroke={INK} strokeWidth="5" />
      <circle cx="72" cy="106" r="18" fill="#1DA1E8" stroke={INK} strokeWidth="4.5" />
      <circle cx="128" cy="106" r="18" fill="#F25041" stroke={INK} strokeWidth="4.5" />
      <circle cx="100" cy="64" r="16" fill="#232A32" stroke="#18181B" strokeWidth="4" />
    </svg>
  ),
  boulder_canyon: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#FDE68A" />
      <circle cx="100" cy="96" r="48" fill="#78716C" stroke={INK} strokeWidth="6" />
      <path d="M74 78 L98 100 L124 72" fill="none" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
      <circle cx="48" cy="136" r="15" fill="#1DA1E8" stroke={INK} strokeWidth="4.5" />
      <circle cx="152" cy="136" r="15" fill="#F25041" stroke={INK} strokeWidth="4.5" />
    </svg>
  ),
  quick_draw: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#F5B422" />
      <circle cx="100" cy="94" r="44" fill="#FFFFFF" stroke={INK} strokeWidth="5.5" />
      <circle cx="100" cy="94" r="24" fill="#F25041" stroke={INK} strokeWidth="4.5" />
      <polygon points="100,26 112,48 88,48" fill={INK} />
    </svg>
  ),
  ring_hop: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#374151" />
      <circle cx="100" cy="100" r="70" fill="none" stroke="#F97316" strokeWidth="14" />
      <circle cx="100" cy="100" r="46" fill="none" stroke="#FFE135" strokeWidth="10" strokeDasharray="16 14" />
      <circle cx="64" cy="96" r="16" fill="#1DA1E8" stroke="#18181B" strokeWidth="4.5" />
      <circle cx="136" cy="96" r="16" fill="#58B847" stroke="#18181B" strokeWidth="4.5" />
    </svg>
  ),
  // === Restored Classic Party Covers ===
  coin_rush: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#FDE68A" />
      <circle cx="62" cy="116" r="32" fill="#F59E0B" stroke={INK} strokeWidth="5.5" />
      <circle cx="138" cy="116" r="32" fill="#F59E0B" stroke={INK} strokeWidth="5.5" />
      <circle cx="100" cy="84" r="42" fill="#FFE135" stroke={INK} strokeWidth="6" />
      <rect x="92" y="64" width="16" height="40" rx="5" fill="#D97706" stroke={INK} strokeWidth="3.5" />
    </svg>
  ),
  color_rush: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="100" height="100" fill="#1DA1E8" />
      <rect x="100" width="100" height="100" fill="#F25041" />
      <rect y="100" width="100" height="100" fill="#58B847" />
      <rect x="100" y="100" width="100" height="100" fill="#FFE135" />
      <line x1="100" y1="0" x2="100" y2="200" stroke={INK} strokeWidth="5" />
      <line x1="0" y1="100" x2="200" y2="100" stroke={INK} strokeWidth="5" />
      <circle cx="100" cy="100" r="24" fill="#FFFFFF" stroke={INK} strokeWidth="5" />
    </svg>
  ),
  crown_capture: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#4F46E5" />
      <circle cx="100" cy="100" r="76" fill="#6366F1" stroke="#312E81" strokeWidth="6" />
      <polygon points="38,132 32,64 74,94 100,48 126,94 168,64 162,132" fill="#FFE135" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
      <rect x="38" y="124" width="124" height="18" rx="5" fill="#F59E0B" stroke={INK} strokeWidth="5" />
    </svg>
  ),
  hex_drop: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#4C1D95" />
      <polygon points="100,32 134,52 134,90 100,110 66,90 66,52" fill="#38BDF8" stroke={INK} strokeWidth="5" />
      <polygon points="56,96 90,116 90,154 56,174 22,154 22,116" fill="#A855F7" stroke={INK} strokeWidth="5" />
      <polygon points="144,96 178,116 178,154 144,174 110,154 110,116" fill="#F43F5E" stroke={INK} strokeWidth="5" />
    </svg>
  ),
  hot_potato: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#FCA5A5" />
      <circle cx="100" cy="108" r="46" fill="#EF4444" stroke={INK} strokeWidth="6" />
      <circle cx="84" cy="92" r="10" fill="#FEE2E2" opacity="0.6" />
      <path d="M100 62 Q116 36 138 38" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />
      <polygon points="142,20 150,38 168,36 154,48 160,64 144,54 130,64 136,48 122,36 140,38" fill="#FFE135" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
    </svg>
  ),
  bomb_panic: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#FED7AA" />
      <rect x="22" y="22" width="44" height="44" rx="8" fill="#B5754A" stroke={INK} strokeWidth="5" />
      <rect x="134" y="134" width="44" height="44" rx="8" fill="#B5754A" stroke={INK} strokeWidth="5" />
      <rect x="20" y="84" width="160" height="32" rx="10" fill="#F97316" opacity="0.7" />
      <rect x="84" y="20" width="32" height="160" rx="10" fill="#F97316" opacity="0.7" />
      <circle cx="100" cy="100" r="34" fill="#232A32" stroke="#18181B" strokeWidth="5" />
      <circle cx="122" cy="70" r="11" fill="#FFE135" stroke={INK} strokeWidth="3.5" />
    </svg>
  ),
  lava_laps: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#EA580C" />
      <rect x="28" y="34" width="144" height="132" rx="48" fill="none" stroke="#475569" strokeWidth="36" />
      <rect x="28" y="34" width="144" height="132" rx="48" fill="none" stroke={INK} strokeWidth="5" />
      <rect x="66" y="72" width="68" height="56" rx="22" fill="#F97316" stroke={INK} strokeWidth="4.5" />
      <rect x="112" y="24" width="36" height="20" rx="7" fill="#1DA1E8" stroke={INK} strokeWidth="4" />
      <rect x="46" y="152" width="36" height="20" rx="7" fill="#FFE135" stroke={INK} strokeWidth="4" />
    </svg>
  ),
  meteor_dodge: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#1E293B" />
      <ellipse cx="100" cy="138" rx="64" ry="24" fill="#EF4444" opacity="0.35" stroke="#EF4444" strokeWidth="4" strokeDasharray="10 8" />
      <line x1="146" y1="22" x2="108" y2="88" stroke="#F97316" strokeWidth="34" strokeLinecap="round" opacity="0.55" />
      <circle cx="96" cy="96" r="36" fill="#78716C" stroke={INK} strokeWidth="6" />
      <circle cx="84" cy="88" r="7" fill="#44403C" />
      <circle cx="110" cy="108" r="9" fill="#44403C" />
    </svg>
  ),
  laser_tag: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#0F172A" />
      <polyline points="20,148 112,62 184,126" fill="none" stroke="#06B6D4" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" opacity="0.5" />
      <polyline points="20,148 112,62 184,126" fill="none" stroke="#A5F3FC" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="86" y="42" width="54" height="14" rx="5" fill="#475569" stroke="#38BDF8" strokeWidth="3" />
      <circle cx="112" cy="62" r="10" fill="#FFFFFF" />
    </svg>
  ),
  crystal_heist: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#3B0764" />
      <polygon points="100,26 146,84 100,164 54,84" fill="#A855F7" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
      <polygon points="100,26 124,84 100,164 76,84" fill="#E879F9" />
      <polygon points="100,48 114,84 100,116 86,84" fill="#FFFFFF" opacity="0.55" />
    </svg>
  ),
  slimeball_scramble: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#166534" />
      <rect x="16" y="16" width="168" height="168" rx="22" fill="#22C55E" stroke="#FFFFFF" strokeWidth="5" />
      <circle cx="72" cy="94" r="28" fill="#84CC16" stroke={INK} strokeWidth="5" />
      <circle cx="132" cy="112" r="22" fill="#BEF264" stroke={INK} strokeWidth="5" />
      <circle cx="64" cy="84" r="7" fill="#FFFFFF" opacity="0.65" />
    </svg>
  ),
  tiny_tank_tactics: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#D9F99D" />
      <rect x="66" y="66" width="68" height="68" rx="14" fill="#4D7C0F" stroke={INK} strokeWidth="6" />
      <rect x="100" y="90" width="70" height="20" rx="6" fill="#232A32" stroke="#18181B" strokeWidth="4" />
      <circle cx="100" cy="100" r="22" fill="#84CC16" stroke={INK} strokeWidth="5" />
    </svg>
  ),
  gravity_chaos: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#1E3A8A" />
      <circle cx="100" cy="100" r="68" fill="none" stroke="#60A5FA" strokeWidth="8" strokeDasharray="16 14" />
      <circle cx="100" cy="100" r="28" fill="#3B82F6" stroke="#FFFFFF" strokeWidth="5" />
      <polygon points="100,24 118,52 82,52" fill="#FFE135" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <polygon points="100,176 118,148 82,148" fill="#F25041" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
    </svg>
  ),
  treasure_trouble: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#FEF08A" />
      <rect x="38" y="84" width="124" height="72" rx="12" fill="#B45309" stroke={INK} strokeWidth="6" />
      <path d="M38 84 Q100 42 162 84 Z" fill="#D97706" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
      <rect x="86" y="76" width="28" height="28" rx="6" fill="#FFE135" stroke={INK} strokeWidth="5" />
    </svg>
  ),
  pizza_panic: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#FFE4E6" />
      <polygon points="100,32 164,152 36,152" fill="#FCD34D" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
      <path d="M36 152 Q100 174 164 152" fill="none" stroke="#B45309" strokeWidth="14" strokeLinecap="round" />
      <circle cx="96" cy="94" r="12" fill="#EF4444" stroke={INK} strokeWidth="3.5" />
      <circle cx="76" cy="128" r="11" fill="#EF4444" stroke={INK} strokeWidth="3.5" />
      <circle cx="122" cy="124" r="11" fill="#EF4444" stroke={INK} strokeWidth="3.5" />
    </svg>
  ),
  bug_bash: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#A7F3D0" />
      <ellipse cx="100" cy="108" rx="44" ry="50" fill="#10B981" stroke={INK} strokeWidth="6" />
      <line x1="100" y1="62" x2="100" y2="156" stroke={INK} strokeWidth="5" />
      <circle cx="100" cy="54" r="18" fill="#232A32" stroke="#18181B" strokeWidth="4" />
      <circle cx="80" cy="96" r="7" fill={INK} />
      <circle cx="120" cy="96" r="7" fill={INK} />
      <circle cx="84" cy="128" r="6" fill={INK} />
      <circle cx="116" cy="128" r="6" fill={INK} />
    </svg>
  ),
  magnet_mayhem: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#E0F2FE" />
      <path d="M56 46 V106 A44 44 0 0 0 144 106 V46" fill="none" stroke="#EF4444" strokeWidth="26" strokeLinecap="butt" />
      <path d="M56 46 V106 A44 44 0 0 0 144 106 V46" fill="none" stroke={INK} strokeWidth="5" />
      <rect x="43" y="34" width="26" height="24" rx="4" fill="#CBD5E1" stroke={INK} strokeWidth="5" />
      <rect x="131" y="34" width="26" height="24" rx="4" fill="#CBD5E1" stroke={INK} strokeWidth="5" />
    </svg>
  ),
  ghost_grab: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#312E81" />
      <path d="M56 156 V92 A44 44 0 0 1 144 92 V156 L124 140 L100 156 L76 140 Z" fill="#F8FAFC" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
      <circle cx="84" cy="92" r="8" fill={INK} />
      <circle cx="116" cy="92" r="8" fill={INK} />
      <ellipse cx="100" cy="116" rx="9" ry="12" fill={INK} />
    </svg>
  ),
  wacky_workshop: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#334155" />
      <circle cx="100" cy="100" r="56" fill="#F59E0B" stroke={INK} strokeWidth="7" strokeDasharray="24 12" />
      <circle cx="100" cy="100" r="44" fill="#FBBF24" stroke={INK} strokeWidth="5" />
      <circle cx="100" cy="100" r="18" fill="#334155" stroke={INK} strokeWidth="5" />
    </svg>
  ),
};

export const GameCoverArt: React.FC<{ game: GameCatalogEntry; className?: string }> = ({
  game,
  className = '',
}) => {
  const render = PARTY_COVERS[game.id];
  return <span className={`block w-full h-full overflow-hidden ${className}`}>{render ? render() : null}</span>;
};
