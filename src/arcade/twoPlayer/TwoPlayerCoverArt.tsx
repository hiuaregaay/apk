import React from 'react';
import { TwoPlayerCatalogEntry, TwoPlayerGameId } from '../types';

const INK = '#232A32';

/** Handcrafted bold-ink flat vector cover illustrations matching the crisp arcade tile style */
const VECTOR_COVERS: Record<TwoPlayerGameId, () => React.ReactNode> = {
  bumper_flip_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#B699CE" />
      {/* Sunset city skyline silhouette */}
      <path
        d="M0 130 V70 H26 V95 H46 V48 H78 V88 H108 V60 H136 V92 H164 V54 H200 V130 Z"
        fill="#A480BE"
      />
      <rect x="0" y="128" width="200" height="72" fill="#2A3139" />
      {/* Curved bowl track */}
      <path d="M-10 85 Q80 175 210 112 L210 200 L-10 200 Z" fill="#1E242B" />
      <path d="M-10 85 Q80 175 210 112" fill="none" stroke="#9B72CF" strokeWidth="5" />
      {/* Red car flipped above */}
      <g transform="translate(88, 62) rotate(132)">
        <rect x="-26" y="-12" width="52" height="22" rx="8" fill="#F25041" stroke={INK} strokeWidth="5" />
        <circle cx="-16" cy="12" r="9" fill="#3B424A" stroke={INK} strokeWidth="4.5" />
        <circle cx="16" cy="12" r="9" fill="#3B424A" stroke={INK} strokeWidth="4.5" />
        <circle cx="0" cy="-14" r="9" fill="#F25041" stroke={INK} strokeWidth="4.5" />
      </g>
      {/* Blue bumper car surging */}
      <g transform="translate(106, 108) rotate(14)">
        <path d="M-38 -2 C-34 -18 28 -18 38 -2 L34 10 L-36 10 Z" fill="#1DA1E8" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <path d="M-24 -6 Q0 -16 20 -6" fill="#67C6F5" />
        <circle cx="-4" cy="-18" r="10" fill="#1DA1E8" stroke={INK} strokeWidth="4.5" />
        <circle cx="-22" cy="12" r="11" fill="#2F3742" stroke={INK} strokeWidth="5" />
        <circle cx="-22" cy="12" r="4" fill="#CBD5E1" />
        <circle cx="22" cy="12" r="11" fill="#2F3742" stroke={INK} strokeWidth="5" />
        <circle cx="22" cy="12" r="4" fill="#CBD5E1" />
      </g>
      {/* Exhaust puffs */}
      <circle cx="52" cy="108" r="8" fill="#6B7280" stroke={INK} strokeWidth="3.5" />
      <circle cx="38" cy="104" r="6" fill="#9CA3AF" stroke={INK} strokeWidth="3" />
    </svg>
  ),

  turbo_eight_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#232B33" />
      {/* Wide curved slot track */}
      <circle cx="100" cy="40" r="112" fill="none" stroke="#3D4852" strokeWidth="74" />
      <circle cx="100" cy="40" r="112" fill="none" stroke="#2C353D" strokeWidth="6" strokeDasharray="16 14" />
      {/* Red/white striped apex curb */}
      <circle cx="100" cy="40" r="150" fill="none" stroke="#FFFFFF" strokeWidth="14" />
      <circle cx="100" cy="40" r="150" fill="none" stroke="#F25041" strokeWidth="14" strokeDasharray="18 18" />
      <circle cx="100" cy="40" r="157" fill="none" stroke={INK} strokeWidth="4" />
      {/* Blue slot car */}
      <g transform="translate(120, 114) rotate(-22)">
        <rect x="-28" y="-15" width="56" height="30" rx="10" fill="#1DA1E8" stroke={INK} strokeWidth="5" />
        <rect x="-8" y="-10" width="22" height="20" rx="6" fill="#7DD3FC" stroke={INK} strokeWidth="3.5" />
        <rect x="-26" y="-18" width="12" height="6" rx="2" fill="#18181B" />
        <rect x="-26" y="12" width="12" height="6" rx="2" fill="#18181B" />
      </g>
      {/* Red slot car */}
      <g transform="translate(52, 92) rotate(32)">
        <rect x="-28" y="-15" width="56" height="30" rx="10" fill="#F25041" stroke={INK} strokeWidth="5" />
        <rect x="-8" y="-10" width="22" height="20" rx="6" fill="#FCA5A5" stroke={INK} strokeWidth="3.5" />
        <rect x="-26" y="-18" width="12" height="6" rx="2" fill="#18181B" />
        <rect x="-26" y="12" width="12" height="6" rx="2" fill="#18181B" />
      </g>
    </svg>
  ),

  wind_bow_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#89E1F5" />
      {/* Blocky forest */}
      <rect x="8" y="28" width="46" height="66" rx="14" fill="#67C254" />
      <rect x="148" y="16" width="56" height="80" rx="18" fill="#52AD43" />
      {/* Grass perspective lawn */}
      <polygon points="0,84 200,84 200,200 0,200" fill="#58B847" />
      <polygon points="0,84 70,84 12,200 0,200" fill="#4BA33C" />
      <polygon points="130,84 200,84 200,200 188,200" fill="#4BA33C" />
      <line x1="100" y1="84" x2="100" y2="200" stroke="#FFFFFF" strokeWidth="4" opacity="0.65" />
      {/* Wooden target stand */}
      <rect x="64" y="114" width="12" height="36" rx="4" fill="#9E6239" stroke={INK} strokeWidth="4" />
      <rect x="124" y="114" width="12" height="36" rx="4" fill="#9E6239" stroke={INK} strokeWidth="4" />
      <rect x="44" y="18" width="112" height="106" rx="12" fill="#B5754A" stroke={INK} strokeWidth="5" />
      {/* Concentric archery rings */}
      <circle cx="100" cy="70" r="46" fill="#FFFFFF" stroke={INK} strokeWidth="4" />
      <circle cx="100" cy="70" r="35" fill="#1DA1E8" stroke={INK} strokeWidth="3.5" />
      <circle cx="100" cy="70" r="24" fill="#F25041" stroke={INK} strokeWidth="3.5" />
      <circle cx="100" cy="70" r="12" fill="#FFE135" stroke={INK} strokeWidth="3.5" />
      {/* Arrow stuck in target */}
      <line x1="104" y1="68" x2="144" y2="112" stroke={INK} strokeWidth="8" strokeLinecap="round" />
      <line x1="104" y1="68" x2="144" y2="112" stroke="#D9A066" strokeWidth="4" strokeLinecap="round" />
      <polygon points="132,96 149,106 140,118" fill="#F25041" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
    </svg>
  ),

  poke_stack_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#1DA1E8" />
      {/* Soft sky clouds */}
      <ellipse cx="44" cy="42" rx="34" ry="16" fill="#5CC4F8" />
      <ellipse cx="158" cy="30" rx="38" ry="18" fill="#5CC4F8" />
      {/* Green stacking beam */}
      <rect x="14" y="138" width="172" height="22" rx="7" fill="#74D61E" stroke={INK} strokeWidth="5" />
      {/* Creature silhouettes stacked */}
      {/* Yellow mouse-like creature */}
      <g transform="translate(64, 114)">
        <rect x="-24" y="-20" width="48" height="40" rx="18" fill="#FFE135" stroke={INK} strokeWidth="5" />
        <polygon points="-16,-16 -24,-38 -6,-20" fill="#FFE135" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
        <polygon points="16,-16 24,-38 6,-20" fill="#FFE135" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
        <circle cx="-8" cy="-4" r="3.5" fill={INK} />
        <circle cx="8" cy="-4" r="3.5" fill={INK} />
        <circle cx="-14" cy="4" r="4.5" fill="#F25041" />
        <circle cx="14" cy="4" r="4.5" fill="#F25041" />
      </g>
      {/* Coral fire creature */}
      <g transform="translate(132, 110) rotate(-14)">
        <ellipse cx="0" cy="0" rx="28" ry="26" fill="#F27154" stroke={INK} strokeWidth="5" />
        <ellipse cx="-2" cy="8" rx="16" ry="12" fill="#FDE68A" />
        <circle cx="-9" cy="-8" r="3.5" fill={INK} />
        <circle cx="9" cy="-8" r="3.5" fill={INK} />
      </g>
      {/* Cute teal sprout creature perched on top */}
      <g transform="translate(96, 60) rotate(12)">
        <ellipse cx="0" cy="0" rx="28" ry="22" fill="#34D399" stroke={INK} strokeWidth="5" />
        <path d="M-12 -18 Q0 -34 12 -18 Z" fill="#16A34A" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
        <circle cx="-10" cy="-2" r="3.5" fill={INK} />
        <circle cx="10" cy="-2" r="3.5" fill={INK} />
      </g>
    </svg>
  ),

  canyon_jump_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#FFE8A3" />
      {/* Desert mesas */}
      <path d="M0 130 V72 H36 V88 H62 V54 H102 V102 H134 V68 H200 V130 Z" fill="#F9C96E" />
      {/* Ground sand */}
      <rect x="0" y="132" width="200" height="68" fill="#E39B43" />
      <line x1="0" y1="132" x2="200" y2="132" stroke={INK} strokeWidth="4.5" />
      {/* Cowboy sprite */}
      <g transform="translate(64, 108)">
        <rect x="-14" y="2" width="28" height="24" rx="5" fill="#F25041" stroke={INK} strokeWidth="4.5" />
        <rect x="-14" y="-20" width="28" height="24" rx="6" fill="#FCD3B5" stroke={INK} strokeWidth="4.5" />
        {/* Hat */}
        <path d="M-24 -18 H24 L18 -24 H12 L8 -34 H-10 L-14 -24 H-20 Z" fill="#7C4D30" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
        <rect x="-8" y="-12" width="4" height="5" fill={INK} />
        <rect x="5" y="-12" width="4" height="5" fill={INK} />
      </g>
      {/* Charging bison */}
      <g transform="translate(154, 98)">
        <ellipse cx="0" cy="4" rx="44" ry="34" fill="#6E3B23" stroke={INK} strokeWidth="5" />
        <circle cx="-12" cy="8" r="24" fill="#4E2A18" stroke={INK} strokeWidth="4" />
        {/* Curved white horns */}
        <path d="M-24 -8 Q-44 -20 -36 -38 Q-28 -22 -14 -14 Z" fill="#FFFFFF" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
        <path d="M2 -10 Q14 -26 24 -36 Q18 -18 10 -6 Z" fill="#FFFFFF" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
        <circle cx="-18" cy="6" r="3" fill="#FFFFFF" />
        <circle cx="0" cy="8" r="3" fill="#FFFFFF" />
      </g>
    </svg>
  ),

  pop_range_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#89E1F5" />
      {/* Top canopy tree */}
      <rect x="-10" y="-12" width="126" height="56" rx="28" fill="#58B847" />
      <rect x="130" y="-8" width="84" height="44" rx="22" fill="#4AA63B" />
      {/* Ropes */}
      <line x1="0" y1="66" x2="200" y2="56" stroke="#B5754A" strokeWidth="10" strokeLinecap="round" />
      <line x1="0" y1="66" x2="200" y2="56" stroke={INK} strokeWidth="2.5" strokeDasharray="16 200" />
      {/* Sliding square targets */}
      <g transform="translate(36, 98)">
        <rect x="-26" y="-26" width="52" height="52" rx="6" fill="#FFFFFF" stroke={INK} strokeWidth="4.5" />
        <circle cx="0" cy="0" r="20" fill="#F25041" />
        <circle cx="0" cy="0" r="13" fill="#FFFFFF" />
        <circle cx="0" cy="0" r="7" fill="#F25041" />
      </g>
      <g transform="translate(158, 96)">
        <rect x="-26" y="-26" width="52" height="52" rx="6" fill="#FFFFFF" stroke={INK} strokeWidth="4.5" />
        <circle cx="0" cy="0" r="20" fill="#1DA1E8" />
        <circle cx="0" cy="0" r="13" fill="#FFFFFF" />
        <circle cx="0" cy="0" r="7" fill="#1DA1E8" />
      </g>
      {/* Green lower lawn */}
      <rect x="0" y="144" width="200" height="56" fill="#58B847" />
      {/* Red crosshair */}
      <g transform="translate(104, 86)">
        <circle cx="0" cy="0" r="26" fill="none" stroke={INK} strokeWidth="9" />
        <circle cx="0" cy="0" r="26" fill="none" stroke="#F25041" strokeWidth="4.5" />
        <line x1="-34" y1="0" x2="34" y2="0" stroke={INK} strokeWidth="8" strokeLinecap="round" />
        <line x1="0" y1="-34" x2="0" y2="34" stroke={INK} strokeWidth="8" strokeLinecap="round" />
        <line x1="-34" y1="0" x2="34" y2="0" stroke="#F25041" strokeWidth="4" strokeLinecap="round" />
        <line x1="0" y1="-34" x2="0" y2="34" stroke="#F25041" strokeWidth="4" strokeLinecap="round" />
        <circle cx="0" cy="0" r="5" fill="#F25041" stroke={INK} strokeWidth="2.5" />
      </g>
    </svg>
  ),

  flip_dash_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#63DDF0" />
      {/* Planet rings */}
      <circle cx="150" cy="60" r="28" fill="#46B8D6" opacity="0.5" />
      <ellipse cx="150" cy="60" rx="46" ry="9" fill="none" stroke="#A5F3FC" strokeWidth="5" transform="rotate(-16 150 60)" />
      {/* Stone floor platform */}
      <rect x="64" y="138" width="146" height="62" fill="#9A6B4A" stroke={INK} strokeWidth="5" />
      <rect x="64" y="132" width="146" height="16" fill="#58B847" stroke={INK} strokeWidth="4.5" />
      {/* Upside-down Blue Ninja */}
      <g transform="translate(86, 56) scale(1, -1)">
        <ellipse cx="0" cy="0" rx="22" ry="18" fill="#232A32" stroke={INK} strokeWidth="4" />
        <rect x="-18" y="-8" width="36" height="10" rx="4" fill="#1DA1E8" stroke={INK} strokeWidth="3.5" />
        <path d="M-18 -4 L-34 -12 L-30 2 Z" fill="#1DA1E8" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
        <circle cx="6" cy="2" r="5.5" fill="#FFFFFF" />
        <circle cx="15" cy="2" r="4.5" fill="#FFFFFF" />
        <circle cx="7" cy="2" r="2.2" fill={INK} />
        <circle cx="16" cy="2" r="2" fill={INK} />
      </g>
      {/* Right-side-up Red Ninja */}
      <g transform="translate(126, 114)">
        <ellipse cx="0" cy="0" rx="22" ry="18" fill="#232A32" stroke={INK} strokeWidth="4" />
        <rect x="-18" y="-8" width="36" height="10" rx="4" fill="#F25041" stroke={INK} strokeWidth="3.5" />
        <path d="M-18 -4 L-34 -12 L-30 2 Z" fill="#F25041" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
        <circle cx="6" cy="2" r="5.5" fill="#FFFFFF" />
        <circle cx="15" cy="2" r="4.5" fill="#FFFFFF" />
        <circle cx="7" cy="2" r="2.2" fill={INK} />
        <circle cx="16" cy="2" r="2" fill={INK} />
        <rect x="-10" y="16" width="10" height="8" rx="3" fill="#F25041" stroke={INK} strokeWidth="3" />
        <rect x="4" y="16" width="10" height="8" rx="3" fill="#F25041" stroke={INK} strokeWidth="3" />
      </g>
    </svg>
  ),

  chip_goal_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#89E1F5" />
      {/* Rolling green hills */}
      <path d="M-10 110 Q60 66 130 100 T220 96 V200 H-10 Z" fill="#58B847" />
      <path d="M-10 132 Q100 108 210 124 V200 H-10 Z" fill="#46A238" stroke={INK} strokeWidth="4.5" />
      {/* Flagpole & white flag */}
      <line x1="142" y1="126" x2="142" y2="38" stroke={INK} strokeWidth="6" strokeLinecap="round" />
      <polygon points="142,40 184,56 142,72" fill="#FFFFFF" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
      <ellipse cx="142" cy="126" rx="18" ry="6" fill="#232A32" />
      {/* Red striker kicking */}
      <g transform="translate(52, 92)">
        <circle cx="0" cy="-16" r="14" fill="#FCD3B5" stroke={INK} strokeWidth="4.5" />
        <rect x="-12" y="-2" width="24" height="30" rx="8" fill="#F25041" stroke={INK} strokeWidth="4.5" />
        <line x1="6" y1="26" x2="28" y2="40" stroke={INK} strokeWidth="9" strokeLinecap="round" />
        <line x1="-6" y1="26" x2="-12" y2="46" stroke={INK} strokeWidth="9" strokeLinecap="round" />
      </g>
      {/* Soccer ball arcing toward hole */}
      <circle cx="102" cy="94" r="24" fill="#FFFFFF" stroke={INK} strokeWidth="5" />
      <polygon points="102,82 112,90 108,103 96,103 92,90" fill={INK} />
    </svg>
  ),

  brick_pong_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#232A32" />
      {/* Top blue paddle */}
      <rect x="44" y="24" width="112" height="22" rx="11" fill="#1DA1E8" stroke={INK} strokeWidth="4" />
      <rect x="64" y="29" width="72" height="6" rx="3" fill="#7DD3FC" />
      {/* Center bouncing bricks */}
      <rect x="30" y="76" width="52" height="22" rx="5" fill="#EC4899" stroke="#18181B" strokeWidth="4" />
      <rect x="112" y="76" width="56" height="22" rx="5" fill="#94A3B8" stroke="#18181B" strokeWidth="4" />
      <rect x="52" y="106" width="54" height="22" rx="5" fill="#F472B6" stroke="#18181B" strokeWidth="4" />
      {/* Comet tail ball */}
      <polygon points="142,102 184,158 128,128" fill="#FFFFFF" opacity="0.22" />
      <circle cx="136" cy="116" r="14" fill="#FFFFFF" stroke="#18181B" strokeWidth="4" />
      {/* Bottom red paddle */}
      <rect x="44" y="156" width="112" height="22" rx="11" fill="#F25041" stroke={INK} strokeWidth="4" />
      <rect x="64" y="161" width="72" height="6" rx="3" fill="#FCA5A5" />
    </svg>
  ),

  bullseye_301_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#B57B52" />
      {/* Vertical wooden planks */}
      {[40, 80, 120, 160].map((x) => (
        <line key={x} x1={x} y1="0" x2={x} y2="200" stroke="#9A633E" strokeWidth="4" />
      ))}
      {/* Tournament Dartboard */}
      <circle cx="100" cy="96" r="72" fill="#232A32" stroke="#18181B" strokeWidth="5" />
      <circle cx="100" cy="96" r="58" fill="#FFFFFF" stroke="#232A32" strokeWidth="3" />
      <circle cx="100" cy="96" r="58" fill="none" stroke="#F25041" strokeWidth="10" strokeDasharray="18 18" />
      <circle cx="100" cy="96" r="58" fill="none" stroke="#58B847" strokeWidth="10" strokeDasharray="18 18" strokeDashoffset="18" />
      <circle cx="100" cy="96" r="36" fill="none" stroke="#58B847" strokeWidth="8" strokeDasharray="12 12" />
      <circle cx="100" cy="96" r="36" fill="none" stroke="#F25041" strokeWidth="8" strokeDasharray="12 12" strokeDashoffset="12" />
      <circle cx="100" cy="96" r="14" fill="#58B847" stroke="#232A32" strokeWidth="3" />
      <circle cx="100" cy="96" r="7" fill="#F25041" />
      {/* Dart */}
      <line x1="100" y1="96" x2="150" y2="52" stroke="#18181B" strokeWidth="7" strokeLinecap="round" />
      <polygon points="140,60 158,42 162,56" fill="#1DA1E8" stroke="#18181B" strokeWidth="3" />
    </svg>
  ),

  basketball_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#F5A623" />
      {/* Court wood lines */}
      <rect x="14" y="14" width="172" height="172" rx="16" fill="#FCD38B" stroke={INK} strokeWidth="5" />
      <line x1="14" y1="100" x2="186" y2="100" stroke="#FFFFFF" strokeWidth="5" />
      <circle cx="100" cy="100" r="32" fill="none" stroke="#FFFFFF" strokeWidth="5" />
      {/* Basketball */}
      <circle cx="100" cy="94" r="46" fill="#F97316" stroke={INK} strokeWidth="6" />
      <path d="M54 94 H146 M100 48 V140 M66 64 Q100 94 66 124 M134 64 Q100 94 134 124" fill="none" stroke={INK} strokeWidth="4.5" />
      <ellipse cx="82" cy="70" rx="12" ry="7" fill="#FDBA74" opacity="0.6" transform="rotate(-24 82 70)" />
    </svg>
  ),

  soccer_1v1_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#58B847" />
      <rect x="0" y="40" width="200" height="40" fill="#4FA93F" />
      <rect x="0" y="120" width="200" height="40" fill="#4FA93F" />
      <line x1="100" y1="0" x2="100" y2="200" stroke="#FFFFFF" strokeWidth="5" />
      <circle cx="100" cy="100" r="34" fill="none" stroke="#FFFFFF" strokeWidth="5" />
      {/* Blue & Red players */}
      <circle cx="52" cy="98" r="20" fill="#1DA1E8" stroke={INK} strokeWidth="5" />
      <circle cx="148" cy="98" r="20" fill="#F25041" stroke={INK} strokeWidth="5" />
      {/* Crisp soccer ball */}
      <circle cx="100" cy="100" r="22" fill="#FFFFFF" stroke={INK} strokeWidth="5" />
      <polygon points="100,88 110,96 106,108 94,108 90,96" fill={INK} />
    </svg>
  ),

  gladiator_sumo_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#3B82F6" />
      <circle cx="100" cy="100" r="78" fill="#E2E8F0" stroke={INK} strokeWidth="6" />
      <circle cx="100" cy="100" r="64" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="6" />
      <circle cx="72" cy="96" r="24" fill="#1DA1E8" stroke={INK} strokeWidth="5" />
      <circle cx="128" cy="96" r="24" fill="#F25041" stroke={INK} strokeWidth="5" />
      <circle cx="100" cy="96" r="10" fill="#FFE135" stroke={INK} strokeWidth="4" />
    </svg>
  ),

  tank_clash_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#F5D399" />
      <rect x="76" y="70" width="48" height="22" rx="5" fill="#B5754A" stroke={INK} strokeWidth="4.5" />
      {/* Blue tank */}
      <g transform="translate(56, 126) rotate(-25)">
        <rect x="-24" y="-18" width="48" height="36" rx="8" fill="#1DA1E8" stroke={INK} strokeWidth="5" />
        <rect x="0" y="-6" width="34" height="12" rx="4" fill="#1E293B" stroke={INK} strokeWidth="4" />
        <circle cx="-2" cy="0" r="11" fill="#7DD3FC" stroke={INK} strokeWidth="4" />
      </g>
      {/* Red tank */}
      <g transform="translate(148, 56) rotate(145)">
        <rect x="-24" y="-18" width="48" height="36" rx="8" fill="#F25041" stroke={INK} strokeWidth="5" />
        <rect x="0" y="-6" width="34" height="12" rx="4" fill="#1E293B" stroke={INK} strokeWidth="4" />
        <circle cx="-2" cy="0" r="11" fill="#FCA5A5" stroke={INK} strokeWidth="4" />
      </g>
    </svg>
  ),

  temple_gem_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#D4A373" />
      <rect x="20" y="20" width="44" height="22" rx="4" fill="#A97142" stroke={INK} strokeWidth="4" />
      <rect x="136" y="130" width="44" height="22" rx="4" fill="#A97142" stroke={INK} strokeWidth="4" />
      {/* Giant glowing gem */}
      <polygon points="100,44 134,88 100,136 66,88" fill="#FFE135" stroke={INK} strokeWidth="5.5" strokeLinejoin="round" />
      <polygon points="100,56 120,88 100,118 80,88" fill="#FFF7D6" opacity="0.65" />
      <circle cx="52" cy="112" r="16" fill="#1DA1E8" stroke={INK} strokeWidth="4.5" />
      <circle cx="152" cy="68" r="16" fill="#F25041" stroke={INK} strokeWidth="4.5" />
    </svg>
  ),

  ice_hockey_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#BAE6FD" />
      <line x1="100" y1="0" x2="100" y2="200" stroke="#F25041" strokeWidth="5" />
      <circle cx="100" cy="100" r="34" fill="none" stroke="#1DA1E8" strokeWidth="5" />
      {/* Scoop bumpers */}
      <circle cx="52" cy="54" r="24" fill="#F472B6" stroke={INK} strokeWidth="5" />
      <circle cx="148" cy="126" r="24" fill="#FFE135" stroke={INK} strokeWidth="5" />
      {/* Puck */}
      <circle cx="100" cy="96" r="18" fill="#232A32" stroke="#18181B" strokeWidth="4" />
      <ellipse cx="96" cy="90" rx="7" ry="4" fill="#64748B" />
    </svg>
  ),

  lava_duel_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#F97316" />
      {/* Grid tiles */}
      {[20, 74, 128].map((x) =>
        [20, 74, 128].map((y) => (
          <rect
            key={`${x}-${y}`}
            x={x}
            y={y}
            width="48"
            height="48"
            rx="8"
            fill={x === 74 && y === 74 ? '#EF4444' : '#B57B52'}
            stroke={INK}
            strokeWidth="4.5"
          />
        )),
      )}
      <circle cx="98" cy="94" r="10" fill="#FFE135" />
      <circle cx="44" cy="44" r="15" fill="#1DA1E8" stroke={INK} strokeWidth="4" />
      <circle cx="152" cy="102" r="15" fill="#F25041" stroke={INK} strokeWidth="4" />
    </svg>
  ),

  racket_clash_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#46A758" />
      <rect x="20" y="16" width="160" height="168" fill="#58B847" stroke="#FFFFFF" strokeWidth="5" />
      <line x1="20" y1="98" x2="180" y2="98" stroke="#FFFFFF" strokeWidth="7" />
      {/* Tennis ball */}
      <circle cx="100" cy="86" r="28" fill="#BEF264" stroke={INK} strokeWidth="5" />
      <path d="M78 66 Q96 86 78 106 M122 66 Q104 86 122 106" fill="none" stroke="#FFFFFF" strokeWidth="4" />
    </svg>
  ),

  archery_duel_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#A3E635" />
      <rect x="24" y="24" width="38" height="38" rx="8" fill="#7C4D30" stroke={INK} strokeWidth="5" />
      <rect x="138" y="114" width="38" height="38" rx="8" fill="#7C4D30" stroke={INK} strokeWidth="5" />
      {/* Curved bow */}
      <path d="M62 128 Q106 42 144 64" fill="none" stroke="#7C4D30" strokeWidth="10" strokeLinecap="round" />
      <path d="M62 128 Q106 42 144 64" fill="none" stroke={INK} strokeWidth="2.5" strokeDasharray="0" />
      <line x1="62" y1="128" x2="144" y2="64" stroke="#FFFFFF" strokeWidth="3.5" />
      <line x1="56" y1="138" x2="152" y2="54" stroke={INK} strokeWidth="6" strokeLinecap="round" />
    </svg>
  ),

  tug_war_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#38BDF8" />
      <rect x="0" y="0" width="44" height="200" fill="#58B847" stroke={INK} strokeWidth="5" />
      <rect x="156" y="0" width="44" height="200" fill="#58B847" stroke={INK} strokeWidth="5" />
      {/* Braided rope */}
      <line x1="0" y1="96" x2="200" y2="96" stroke={INK} strokeWidth="18" />
      <line x1="0" y1="96" x2="200" y2="96" stroke="#D9A066" strokeWidth="10" strokeDasharray="14 6" />
      {/* Center red flag */}
      <polygon points="100,96 100,132 120,122" fill="#FFE135" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <circle cx="32" cy="96" r="18" fill="#1DA1E8" stroke={INK} strokeWidth="4.5" />
      <circle cx="168" cy="96" r="18" fill="#F25041" stroke={INK} strokeWidth="4.5" />
    </svg>
  ),

  reflex_slap_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#B57B52" />
      <line x1="0" y1="98" x2="200" y2="98" stroke="#FFFFFF" strokeWidth="5" strokeDasharray="12 10" />
      {/* Bottom blue sleeve + hand */}
      <rect x="74" y="138" width="52" height="62" rx="8" fill="#1DA1E8" stroke={INK} strokeWidth="5" />
      <rect x="76" y="96" width="48" height="46" rx="18" fill="#FCD3B5" stroke={INK} strokeWidth="5" />
      {/* Top red sleeve + hand */}
      <rect x="74" y="0" width="52" height="58" rx="8" fill="#F25041" stroke={INK} strokeWidth="5" />
      <rect x="76" y="54" width="48" height="46" rx="18" fill="#FCD3B5" stroke={INK} strokeWidth="5" />
    </svg>
  ),
  // === Restored Classic 2-Player Covers ===
  tic_tac_toe_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#DBEAFE" />
      <line x1="72" y1="22" x2="72" y2="178" stroke={INK} strokeWidth="8" strokeLinecap="round" />
      <line x1="128" y1="22" x2="128" y2="178" stroke={INK} strokeWidth="8" strokeLinecap="round" />
      <line x1="22" y1="72" x2="178" y2="72" stroke={INK} strokeWidth="8" strokeLinecap="round" />
      <line x1="22" y1="128" x2="178" y2="128" stroke={INK} strokeWidth="8" strokeLinecap="round" />
      <line x1="34" y1="34" x2="58" y2="58" stroke="#1DA1E8" strokeWidth="9" strokeLinecap="round" />
      <line x1="58" y1="34" x2="34" y2="58" stroke="#1DA1E8" strokeWidth="9" strokeLinecap="round" />
      <circle cx="100" cy="100" r="16" fill="none" stroke="#F25041" strokeWidth="9" />
      <line x1="142" y1="142" x2="166" y2="166" stroke="#1DA1E8" strokeWidth="9" strokeLinecap="round" />
      <line x1="166" y1="142" x2="142" y2="166" stroke="#1DA1E8" strokeWidth="9" strokeLinecap="round" />
    </svg>
  ),
  connect_four_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#2563EB" />
      {[42, 100, 158].map((x) =>
        [44, 100, 156].map((y) => (
          <circle
            key={`${x}-${y}`}
            cx={x}
            cy={y}
            r="22"
            fill={(x === 42 && y === 156) || (x === 100 && y === 100) || (x === 158 && y === 44) ? '#FFE135' : x === 100 && y === 156 ? '#F25041' : '#FFFFFF'}
            stroke={INK}
            strokeWidth="5"
          />
        )),
      )}
    </svg>
  ),
  chess_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="100" height="100" fill="#FEF3C7" />
      <rect x="100" width="100" height="100" fill="#92400E" />
      <rect y="100" width="100" height="100" fill="#92400E" />
      <rect x="100" y="100" width="100" height="100" fill="#FEF3C7" />
      <path d="M74 148 H126 L118 92 H82 Z" fill="#FFFFFF" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
      <circle cx="100" cy="68" r="22" fill="#FFFFFF" stroke={INK} strokeWidth="6" />
      <rect x="96" y="34" width="8" height="20" fill={INK} />
      <rect x="88" y="40" width="24" height="8" fill={INK} />
    </svg>
  ),
  checkers_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="100" height="100" fill="#FEE2E2" />
      <rect x="100" width="100" height="100" fill="#334155" />
      <rect y="100" width="100" height="100" fill="#334155" />
      <rect x="100" y="100" width="100" height="100" fill="#FEE2E2" />
      <circle cx="62" cy="118" r="32" fill="#F25041" stroke={INK} strokeWidth="6" />
      <circle cx="136" cy="78" r="32" fill="#1DA1E8" stroke={INK} strokeWidth="6" />
    </svg>
  ),
  reversi_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#059669" />
      <line x1="100" y1="0" x2="100" y2="200" stroke="#064E3B" strokeWidth="5" />
      <line x1="0" y1="100" x2="200" y2="100" stroke="#064E3B" strokeWidth="5" />
      <circle cx="62" cy="62" r="28" fill="#18181B" stroke={INK} strokeWidth="5" />
      <circle cx="138" cy="138" r="28" fill="#18181B" stroke={INK} strokeWidth="5" />
      <circle cx="138" cy="62" r="28" fill="#FFFFFF" stroke={INK} strokeWidth="5" />
      <circle cx="62" cy="138" r="28" fill="#FFFFFF" stroke={INK} strokeWidth="5" />
    </svg>
  ),
  memory_match_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#DDD6FE" />
      <rect x="26" y="42" width="66" height="96" rx="12" fill="#8B5CF6" stroke={INK} strokeWidth="5" />
      <rect x="108" y="42" width="66" height="96" rx="12" fill="#FFFFFF" stroke={INK} strokeWidth="5" />
      <polygon points="141,66 150,86 170,88 155,102 159,122 141,111 123,122 127,102 112,88 132,86" fill="#FFE135" stroke={INK} strokeWidth="3.5" />
      <text x="59" y="106" textAnchor="middle" fill="#FFFFFF" fontFamily="Fredoka, sans-serif" fontWeight="700" fontSize="44">?</text>
    </svg>
  ),
  battleship_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#0369A1" />
      {[40, 80, 120, 160].map((v) => (
        <g key={v} opacity="0.28">
          <line x1={v} y1="0" x2={v} y2="200" stroke="#BAE6FD" strokeWidth="3" />
          <line x1="0" y1={v} x2="200" y2={v} stroke="#BAE6FD" strokeWidth="3" />
        </g>
      ))}
      <rect x="36" y="76" width="128" height="36" rx="18" fill="#64748B" stroke={INK} strokeWidth="5" />
      <circle cx="96" cy="94" r="14" fill="#F25041" stroke="#FFFFFF" strokeWidth="4" />
    </svg>
  ),
  air_hockey_classic: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#0F172A" />
      <rect x="14" y="14" width="172" height="172" rx="22" fill="#1E293B" stroke="#38BDF8" strokeWidth="6" />
      <line x1="14" y1="100" x2="186" y2="100" stroke="#F43F5E" strokeWidth="5" />
      <circle cx="100" cy="100" r="24" fill="#FDE047" stroke={INK} strokeWidth="4" />
      <circle cx="62" cy="144" r="22" fill="#1DA1E8" stroke="#FFFFFF" strokeWidth="4" />
      <circle cx="138" cy="54" r="22" fill="#F25041" stroke="#FFFFFF" strokeWidth="4" />
    </svg>
  ),
  ping_pong_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#166534" />
      <line x1="14" y1="100" x2="186" y2="100" stroke="#FFFFFF" strokeWidth="6" strokeDasharray="12 10" />
      <rect x="44" y="28" width="112" height="20" rx="10" fill="#F25041" stroke={INK} strokeWidth="5" />
      <rect x="44" y="152" width="112" height="20" rx="10" fill="#1DA1E8" stroke={INK} strokeWidth="5" />
      <circle cx="118" cy="86" r="18" fill="#FFFFFF" stroke={INK} strokeWidth="5" />
    </svg>
  ),
  pool_duel_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#78350F" />
      <rect x="18" y="18" width="164" height="164" rx="18" fill="#15803D" stroke={INK} strokeWidth="5" />
      <circle cx="100" cy="96" r="40" fill="#18181B" stroke="#000000" strokeWidth="4" />
      <circle cx="100" cy="96" r="18" fill="#FFFFFF" />
      <text x="100" y="105" textAnchor="middle" fill="#18181B" fontFamily="Fredoka, sans-serif" fontWeight="700" fontSize="26">8</text>
    </svg>
  ),
  mini_golf_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#4ADE80" />
      <rect x="24" y="24" width="152" height="152" rx="22" fill="#22C55E" stroke="#78350F" strokeWidth="8" />
      <circle cx="128" cy="68" r="18" fill={INK} />
      <line x1="128" y1="68" x2="128" y2="26" stroke="#FFFFFF" strokeWidth="5" />
      <polygon points="128,26 164,40 128,54" fill="#F25041" stroke={INK} strokeWidth="3.5" />
      <circle cx="64" cy="134" r="16" fill="#FFFFFF" stroke={INK} strokeWidth="5" />
    </svg>
  ),
  bowling_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#FDE68A" />
      <circle cx="64" cy="68" r="20" fill="#FFFFFF" stroke={INK} strokeWidth="5" />
      <circle cx="118" cy="64" r="20" fill="#FFFFFF" stroke={INK} strokeWidth="5" />
      <circle cx="92" cy="84" r="20" fill="#FFFFFF" stroke={INK} strokeWidth="5" />
      <circle cx="126" cy="128" r="36" fill="#1DA1E8" stroke={INK} strokeWidth="6" />
      <circle cx="116" cy="116" r="5" fill={INK} />
      <circle cx="132" cy="116" r="5" fill={INK} />
      <circle cx="124" cy="130" r="5" fill={INK} />
    </svg>
  ),
  darts_classic_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#7C2D12" />
      <circle cx="100" cy="100" r="68" fill="#18181B" stroke="#FFFFFF" strokeWidth="5" />
      <circle cx="100" cy="100" r="46" fill="#F25041" stroke="#FFFFFF" strokeWidth="4" />
      <circle cx="100" cy="100" r="26" fill="#22C55E" stroke="#FFFFFF" strokeWidth="4" />
      <circle cx="100" cy="100" r="10" fill="#F25041" />
    </svg>
  ),
  penalty_kicks_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#22C55E" />
      <rect x="24" y="34" width="152" height="72" fill="#166534" stroke="#FFFFFF" strokeWidth="8" />
      <circle cx="100" cy="134" r="24" fill="#FFFFFF" stroke={INK} strokeWidth="5" />
      <polygon points="100,122 110,130 106,142 94,142 90,130" fill={INK} />
    </svg>
  ),
  sumo_ring_classic_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#FDE047" />
      <circle cx="100" cy="100" r="74" fill="#F59E0B" stroke={INK} strokeWidth="7" />
      <circle cx="72" cy="96" r="22" fill="#1DA1E8" stroke={INK} strokeWidth="5" />
      <circle cx="128" cy="96" r="22" fill="#F25041" stroke={INK} strokeWidth="5" />
    </svg>
  ),
  spinner_war_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#155E75" />
      <circle cx="100" cy="100" r="66" fill="#0891B2" stroke="#CFFAFE" strokeWidth="6" />
      <circle cx="76" cy="88" r="28" fill="#1DA1E8" stroke={INK} strokeWidth="5" strokeDasharray="16 8" />
      <circle cx="128" cy="112" r="28" fill="#F25041" stroke={INK} strokeWidth="5" strokeDasharray="16 8" />
    </svg>
  ),
  tank_duel_classic_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#3F6212" />
      <rect x="34" y="96" width="52" height="38" rx="8" fill="#1DA1E8" stroke={INK} strokeWidth="5" />
      <rect x="64" y="109" width="38" height="12" rx="4" fill="#18181B" />
      <rect x="114" y="54" width="52" height="38" rx="8" fill="#F25041" stroke={INK} strokeWidth="5" />
      <rect x="98" y="67" width="38" height="12" rx="4" fill="#18181B" />
    </svg>
  ),
  sword_duel_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#881337" />
      <line x1="42" y1="146" x2="152" y2="42" stroke="#E2E8F0" strokeWidth="14" strokeLinecap="round" />
      <line x1="158" y1="146" x2="48" y2="42" stroke="#E2E8F0" strokeWidth="14" strokeLinecap="round" />
      <circle cx="100" cy="94" r="16" fill="#FFE135" stroke={INK} strokeWidth="4" />
    </svg>
  ),
  finger_joust_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#9A3412" />
      <circle cx="100" cy="100" r="68" fill="#FED7AA" stroke={INK} strokeWidth="6" />
      <circle cx="62" cy="100" r="24" fill="#1DA1E8" stroke={INK} strokeWidth="5" />
      <circle cx="138" cy="100" r="24" fill="#F25041" stroke={INK} strokeWidth="5" />
    </svg>
  ),
  slap_hands_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#FCA5A5" />
      <rect x="66" y="102" width="68" height="72" rx="20" fill="#FCD3B5" stroke={INK} strokeWidth="6" />
      <rect x="66" y="26" width="68" height="72" rx="20" fill="#F25041" stroke={INK} strokeWidth="6" />
    </svg>
  ),
  tug_of_war_classic_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#DBEAFE" />
      <line x1="0" y1="100" x2="200" y2="100" stroke="#92400E" strokeWidth="18" strokeDasharray="16 8" />
      <polygon points="100,100 100,142 126,126" fill="#F25041" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
    </svg>
  ),
  snakes_duel_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#064E3B" />
      <polyline points="28,150 28,60 116,60 116,100" fill="none" stroke="#1DA1E8" strokeWidth="20" strokeLinecap="round" strokeLinejoin="round" />
      <polyline points="172,48 172,138 96,138" fill="none" stroke="#F25041" strokeWidth="20" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="144" cy="64" r="14" fill="#FFE135" stroke={INK} strokeWidth="4" />
    </svg>
  ),
  knife_hit_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#78350F" />
      <circle cx="100" cy="84" r="52" fill="#D9A066" stroke={INK} strokeWidth="6" />
      <circle cx="100" cy="84" r="34" fill="none" stroke="#B5754A" strokeWidth="5" />
      <polygon points="100,122 110,162 90,162" fill="#E2E8F0" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
    </svg>
  ),
  block_blast_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#312E81" />
      <rect x="34" y="34" width="44" height="44" rx="8" fill="#38BDF8" stroke={INK} strokeWidth="5" />
      <rect x="82" y="34" width="44" height="44" rx="8" fill="#38BDF8" stroke={INK} strokeWidth="5" />
      <rect x="82" y="82" width="44" height="44" rx="8" fill="#F472B6" stroke={INK} strokeWidth="5" />
      <rect x="130" y="82" width="44" height="44" rx="8" fill="#F472B6" stroke={INK} strokeWidth="5" />
      <rect x="34" y="130" width="92" height="44" rx="8" fill="#FFE135" stroke={INK} strokeWidth="5" />
    </svg>
  ),
  hero_stack_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#BAE6FD" />
      <rect x="26" y="136" width="148" height="22" rx="7" fill="#58B847" stroke={INK} strokeWidth="5" />
      <rect x="64" y="88" width="72" height="48" rx="12" fill="#1DA1E8" stroke={INK} strokeWidth="5" />
      <rect x="76" y="42" width="52" height="46" rx="12" fill="#F25041" stroke={INK} strokeWidth="5" />
    </svg>
  ),
  fruit_slice_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#4C0519" />
      <path d="M44 128 A58 58 0 0 1 156 128 Z" fill="#F43F5E" stroke="#22C55E" strokeWidth="12" strokeLinejoin="round" />
      <line x1="28" y1="150" x2="176" y2="38" stroke="#FFFFFF" strokeWidth="8" strokeLinecap="round" />
    </svg>
  ),
  dino_sprint_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#F1F5F9" />
      <line x1="0" y1="146" x2="200" y2="146" stroke="#334155" strokeWidth="6" />
      <rect x="44" y="76" width="44" height="58" rx="10" fill="#334155" stroke={INK} strokeWidth="4" />
      <rect x="132" y="92" width="24" height="54" rx="8" fill="#16A34A" stroke={INK} strokeWidth="4" />
    </svg>
  ),
  block_drop_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#1E1B4B" />
      <rect x="64" y="34" width="36" height="36" rx="5" fill="#A855F7" stroke="#FFFFFF" strokeWidth="4" />
      <rect x="28" y="70" width="36" height="36" rx="5" fill="#A855F7" stroke="#FFFFFF" strokeWidth="4" />
      <rect x="64" y="70" width="36" height="36" rx="5" fill="#A855F7" stroke="#FFFFFF" strokeWidth="4" />
      <rect x="100" y="70" width="36" height="36" rx="5" fill="#A855F7" stroke="#FFFFFF" strokeWidth="4" />
      <rect x="28" y="138" width="144" height="32" rx="6" fill="#22C55E" stroke="#FFFFFF" strokeWidth="4" />
    </svg>
  ),
  flappy_race_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#38BDF8" />
      <rect x="122" y="0" width="44" height="62" fill="#22C55E" stroke={INK} strokeWidth="5" />
      <rect x="122" y="128" width="44" height="72" fill="#22C55E" stroke={INK} strokeWidth="5" />
      <circle cx="72" cy="96" r="24" fill="#FFE135" stroke={INK} strokeWidth="5" />
      <polygon points="94,92 114,98 94,106" fill="#F97316" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
    </svg>
  ),
  guess_flag_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#E0F2FE" />
      <line x1="42" y1="34" x2="42" y2="168" stroke={INK} strokeWidth="7" strokeLinecap="round" />
      <rect x="44" y="40" width="118" height="74" rx="8" fill="#FFFFFF" stroke={INK} strokeWidth="5" />
      <rect x="44" y="40" width="40" height="74" fill="#1DA1E8" />
      <rect x="122" y="40" width="40" height="74" fill="#F25041" />
    </svg>
  ),
  real_fake_flag_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#FEF3C7" />
      <rect x="34" y="48" width="132" height="84" rx="10" fill="#FFFFFF" stroke={INK} strokeWidth="5.5" />
      <circle cx="100" cy="90" r="26" fill="#F25041" stroke={INK} strokeWidth="4.5" />
      <text x="100" y="102" textAnchor="middle" fill="#FFFFFF" fontFamily="Fredoka, sans-serif" fontWeight="700" fontSize="34">?</text>
    </svg>
  ),
  guess_song_2p: () => (
    <svg viewBox="0 0 200 200" className="w-full h-full block">
      <rect width="200" height="200" fill="#FCE7F3" />
      <path d="M84 128 V52 L148 36 V112" fill="none" stroke={INK} strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="68" cy="128" r="20" fill="#EC4899" stroke={INK} strokeWidth="5" />
      <circle cx="132" cy="112" r="20" fill="#8B5CF6" stroke={INK} strokeWidth="5" />
    </svg>
  ),
};

export const TwoPlayerCoverArt: React.FC<{ game: TwoPlayerCatalogEntry }> = ({ game }) => {
  const render = VECTOR_COVERS[game.id];
  return <span className="block w-full h-full overflow-hidden">{render ? render() : null}</span>;
};
