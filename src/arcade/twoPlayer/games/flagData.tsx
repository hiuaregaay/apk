import React, { useState } from 'react';
import { EXTRA_VEXILLOLOGY_CASES } from './vexillologyPack';

export type FlagRegion = 'all' | 'easy' | 'europe' | 'asia' | 'americas' | 'africa' | 'oceania';

export interface FlagCountry {
  code: string;
  name: string;
  capital: string;
  region: Exclude<FlagRegion, 'all' | 'easy'>;
  easy?: boolean;
}

export const FLAG_COUNTRIES: FlagCountry[] = [
  // Europe
  { code: 'fr', name: 'France', capital: 'Paris', region: 'europe', easy: true },
  { code: 'de', name: 'Germany', capital: 'Berlin', region: 'europe', easy: true },
  { code: 'it', name: 'Italy', capital: 'Rome', region: 'europe', easy: true },
  { code: 'es', name: 'Spain', capital: 'Madrid', region: 'europe', easy: true },
  { code: 'gb', name: 'United Kingdom', capital: 'London', region: 'europe', easy: true },
  { code: 'pt', name: 'Portugal', capital: 'Lisbon', region: 'europe', easy: true },
  { code: 'nl', name: 'Netherlands', capital: 'Amsterdam', region: 'europe', easy: true },
  { code: 'be', name: 'Belgium', capital: 'Brussels', region: 'europe', easy: true },
  { code: 'ch', name: 'Switzerland', capital: 'Bern', region: 'europe', easy: true },
  { code: 'se', name: 'Sweden', capital: 'Stockholm', region: 'europe', easy: true },
  { code: 'no', name: 'Norway', capital: 'Oslo', region: 'europe', easy: true },
  { code: 'fi', name: 'Finland', capital: 'Helsinki', region: 'europe', easy: true },
  { code: 'dk', name: 'Denmark', capital: 'Copenhagen', region: 'europe', easy: true },
  { code: 'ie', name: 'Ireland', capital: 'Dublin', region: 'europe', easy: true },
  { code: 'gr', name: 'Greece', capital: 'Athens', region: 'europe', easy: true },
  { code: 'pl', name: 'Poland', capital: 'Warsaw', region: 'europe', easy: true },
  { code: 'ua', name: 'Ukraine', capital: 'Kyiv', region: 'europe', easy: true },
  { code: 'at', name: 'Austria', capital: 'Vienna', region: 'europe' },
  { code: 'cz', name: 'Czechia', capital: 'Prague', region: 'europe' },
  { code: 'hu', name: 'Hungary', capital: 'Budapest', region: 'europe' },
  { code: 'ro', name: 'Romania', capital: 'Bucharest', region: 'europe' },
  { code: 'is', name: 'Iceland', capital: 'Reykjavík', region: 'europe' },
  { code: 'hr', name: 'Croatia', capital: 'Zagreb', region: 'europe' },
  { code: 'rs', name: 'Serbia', capital: 'Belgrade', region: 'europe' },
  { code: 'bg', name: 'Bulgaria', capital: 'Sofia', region: 'europe' },
  { code: 'sk', name: 'Slovakia', capital: 'Bratislava', region: 'europe' },
  { code: 'si', name: 'Slovenia', capital: 'Ljubljana', region: 'europe' },
  { code: 'ee', name: 'Estonia', capital: 'Tallinn', region: 'europe' },
  { code: 'lv', name: 'Latvia', capital: 'Riga', region: 'europe' },
  { code: 'lt', name: 'Lithuania', capital: 'Vilnius', region: 'europe' },
  { code: 'lu', name: 'Luxembourg', capital: 'Luxembourg', region: 'europe' },
  { code: 'mt', name: 'Malta', capital: 'Valletta', region: 'europe' },
  { code: 'cy', name: 'Cyprus', capital: 'Nicosia', region: 'europe' },
  { code: 'al', name: 'Albania', capital: 'Tirana', region: 'europe' },
  { code: 'ba', name: 'Bosnia & Herzegovina', capital: 'Sarajevo', region: 'europe' },
  { code: 'me', name: 'Montenegro', capital: 'Podgorica', region: 'europe' },

  // Asia
  { code: 'jp', name: 'Japan', capital: 'Tokyo', region: 'asia', easy: true },
  { code: 'kr', name: 'South Korea', capital: 'Seoul', region: 'asia', easy: true },
  { code: 'cn', name: 'China', capital: 'Beijing', region: 'asia', easy: true },
  { code: 'in', name: 'India', capital: 'New Delhi', region: 'asia', easy: true },
  { code: 'ph', name: 'Philippines', capital: 'Manila', region: 'asia', easy: true },
  { code: 'th', name: 'Thailand', capital: 'Bangkok', region: 'asia', easy: true },
  { code: 'vn', name: 'Vietnam', capital: 'Hanoi', region: 'asia', easy: true },
  { code: 'id', name: 'Indonesia', capital: 'Jakarta', region: 'asia', easy: true },
  { code: 'my', name: 'Malaysia', capital: 'Kuala Lumpur', region: 'asia', easy: true },
  { code: 'sg', name: 'Singapore', capital: 'Singapore', region: 'asia', easy: true },
  { code: 'tr', name: 'Türkiye', capital: 'Ankara', region: 'asia', easy: true },
  { code: 'sa', name: 'Saudi Arabia', capital: 'Riyadh', region: 'asia', easy: true },
  { code: 'ae', name: 'United Arab Emirates', capital: 'Abu Dhabi', region: 'asia' },
  { code: 'np', name: 'Nepal', capital: 'Kathmandu', region: 'asia', easy: true },
  { code: 'pk', name: 'Pakistan', capital: 'Islamabad', region: 'asia' },
  { code: 'bd', name: 'Bangladesh', capital: 'Dhaka', region: 'asia' },
  { code: 'lk', name: 'Sri Lanka', capital: 'Sri Jayawardenepura Kotte', region: 'asia' },
  { code: 'bt', name: 'Bhutan', capital: 'Thimphu', region: 'asia' },
  { code: 'mn', name: 'Mongolia', capital: 'Ulaanbaatar', region: 'asia' },
  { code: 'kz', name: 'Kazakhstan', capital: 'Astana', region: 'asia' },
  { code: 'kh', name: 'Cambodia', capital: 'Phnom Penh', region: 'asia' },
  { code: 'la', name: 'Laos', capital: 'Vientiane', region: 'asia' },
  { code: 'mm', name: 'Myanmar', capital: 'Naypyidaw', region: 'asia' },
  { code: 'qa', name: 'Qatar', capital: 'Doha', region: 'asia' },
  { code: 'bh', name: 'Bahrain', capital: 'Manama', region: 'asia' },
  { code: 'jo', name: 'Jordan', capital: 'Amman', region: 'asia' },
  { code: 'kw', name: 'Kuwait', capital: 'Kuwait City', region: 'asia' },
  { code: 'om', name: 'Oman', capital: 'Muscat', region: 'asia' },
  { code: 'ge', name: 'Georgia', capital: 'Tbilisi', region: 'asia' },
  { code: 'am', name: 'Armenia', capital: 'Yerevan', region: 'asia' },
  { code: 'az', name: 'Azerbaijan', capital: 'Baku', region: 'asia' },
  { code: 'mv', name: 'Maldives', capital: 'Malé', region: 'asia' },

  // Americas
  { code: 'us', name: 'United States', capital: 'Washington, D.C.', region: 'americas', easy: true },
  { code: 'ca', name: 'Canada', capital: 'Ottawa', region: 'americas', easy: true },
  { code: 'mx', name: 'Mexico', capital: 'Mexico City', region: 'americas', easy: true },
  { code: 'br', name: 'Brazil', capital: 'Brasília', region: 'americas', easy: true },
  { code: 'ar', name: 'Argentina', capital: 'Buenos Aires', region: 'americas', easy: true },
  { code: 'cl', name: 'Chile', capital: 'Santiago', region: 'americas', easy: true },
  { code: 'co', name: 'Colombia', capital: 'Bogotá', region: 'americas', easy: true },
  { code: 'pe', name: 'Peru', capital: 'Lima', region: 'americas', easy: true },
  { code: 'jm', name: 'Jamaica', capital: 'Kingston', region: 'americas', easy: true },
  { code: 'cu', name: 'Cuba', capital: 'Havana', region: 'americas' },
  { code: 'cr', name: 'Costa Rica', capital: 'San José', region: 'americas' },
  { code: 'pa', name: 'Panama', capital: 'Panama City', region: 'americas' },
  { code: 'uy', name: 'Uruguay', capital: 'Montevideo', region: 'americas' },
  { code: 'ec', name: 'Ecuador', capital: 'Quito', region: 'americas' },
  { code: 've', name: 'Venezuela', capital: 'Caracas', region: 'americas' },
  { code: 'bo', name: 'Bolivia', capital: 'Sucre', region: 'americas' },
  { code: 'py', name: 'Paraguay', capital: 'Asunción', region: 'americas' },
  { code: 'bs', name: 'Bahamas', capital: 'Nassau', region: 'americas' },
  { code: 'bb', name: 'Barbados', capital: 'Bridgetown', region: 'americas' },
  { code: 'tt', name: 'Trinidad & Tobago', capital: 'Port of Spain', region: 'americas' },
  { code: 'lc', name: 'Saint Lucia', capital: 'Castries', region: 'americas' },
  { code: 'gy', name: 'Guyana', capital: 'Georgetown', region: 'americas' },
  { code: 'do', name: 'Dominican Republic', capital: 'Santo Domingo', region: 'americas' },
  { code: 'gt', name: 'Guatemala', capital: 'Guatemala City', region: 'americas' },

  // Africa
  { code: 'za', name: 'South Africa', capital: 'Pretoria', region: 'africa', easy: true },
  { code: 'eg', name: 'Egypt', capital: 'Cairo', region: 'africa', easy: true },
  { code: 'ng', name: 'Nigeria', capital: 'Abuja', region: 'africa', easy: true },
  { code: 'ke', name: 'Kenya', capital: 'Nairobi', region: 'africa', easy: true },
  { code: 'ma', name: 'Morocco', capital: 'Rabat', region: 'africa', easy: true },
  { code: 'gh', name: 'Ghana', capital: 'Accra', region: 'africa' },
  { code: 'et', name: 'Ethiopia', capital: 'Addis Ababa', region: 'africa' },
  { code: 'tz', name: 'Tanzania', capital: 'Dodoma', region: 'africa' },
  { code: 'sn', name: 'Senegal', capital: 'Dakar', region: 'africa' },
  { code: 'cm', name: 'Cameroon', capital: 'Yaoundé', region: 'africa' },
  { code: 'dz', name: 'Algeria', capital: 'Algiers', region: 'africa' },
  { code: 'tn', name: 'Tunisia', capital: 'Tunis', region: 'africa' },
  { code: 'bw', name: 'Botswana', capital: 'Gaborone', region: 'africa' },
  { code: 'sc', name: 'Seychelles', capital: 'Victoria', region: 'africa' },
  { code: 'mg', name: 'Madagascar', capital: 'Antananarivo', region: 'africa' },
  { code: 'ug', name: 'Uganda', capital: 'Kampala', region: 'africa' },
  { code: 'rw', name: 'Rwanda', capital: 'Kigali', region: 'africa' },
  { code: 'na', name: 'Namibia', capital: 'Windhoek', region: 'africa' },
  { code: 'zm', name: 'Zambia', capital: 'Lusaka', region: 'africa' },
  { code: 'ao', name: 'Angola', capital: 'Luanda', region: 'africa' },
  { code: 'ci', name: 'Côte d’Ivoire', capital: 'Yamoussoukro', region: 'africa' },
  { code: 'ga', name: 'Gabon', capital: 'Libreville', region: 'africa' },
  { code: 'bj', name: 'Benin', capital: 'Porto-Novo', region: 'africa' },
  { code: 'mu', name: 'Mauritius', capital: 'Port Louis', region: 'africa' },

  // Oceania
  { code: 'au', name: 'Australia', capital: 'Canberra', region: 'oceania', easy: true },
  { code: 'nz', name: 'New Zealand', capital: 'Wellington', region: 'oceania', easy: true },
  { code: 'fj', name: 'Fiji', capital: 'Suva', region: 'oceania' },
  { code: 'pg', name: 'Papua New Guinea', capital: 'Port Moresby', region: 'oceania' },
  { code: 'ws', name: 'Samoa', capital: 'Apia', region: 'oceania' },
  { code: 'to', name: 'Tonga', capital: 'Nukuʻalofa', region: 'oceania' },
  { code: 'pw', name: 'Palau', capital: 'Ngerulmud', region: 'oceania' },
  { code: 'vu', name: 'Vanuatu', capital: 'Port Vila', region: 'oceania' },
  { code: 'sb', name: 'Solomon Islands', capital: 'Honiara', region: 'oceania' },
  { code: 'fm', name: 'Micronesia', capital: 'Palikir', region: 'oceania' },
];

export const FLAG_PACKS: { id: FlagRegion; label: string; emoji: string; accent: string }[] = [
  { id: 'all', label: 'All World', emoji: '🌍', accent: '#38BDF8' },
  { id: 'easy', label: 'Famous Flags', emoji: '⭐', accent: '#FACC15' },
  { id: 'europe', label: 'Europe', emoji: '🏰', accent: '#6366F1' },
  { id: 'asia', label: 'Asia', emoji: '🏮', accent: '#F43F5E' },
  { id: 'americas', label: 'Americas', emoji: '🗽', accent: '#22C55E' },
  { id: 'africa', label: 'Africa', emoji: '🦁', accent: '#F97316' },
  { id: 'oceania', label: 'Oceania', emoji: '🏝️', accent: '#06B6D4' },
];

export function shuffleArr<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const FlagImage: React.FC<{
  code: string;
  alt: string;
  className?: string;
}> = ({ code, alt, className = '' }) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-slate-800 text-slate-200 border-2 border-slate-600 rounded-xl p-3 text-center ${className}`}
      >
        <span className="text-3xl mb-1">🌐</span>
        <span className="text-[10px] font-mono uppercase text-amber-300">
          Offline · Connect for flag image
        </span>
        <span className="text-[9px] font-mono text-slate-400 mt-0.5">Code: {code.toUpperCase()}</span>
      </div>
    );
  }

  return (
    <img
      src={`https://flagcdn.com/w320/${code.toLowerCase()}.png`}
      srcSet={`https://flagcdn.com/w640/${code.toLowerCase()}.png 2x`}
      alt={alt}
      referrerPolicy="no-referrer"
      draggable={false}
      onError={() => setFailed(true)}
      className={`object-contain select-none ${className}`}
    />
  );
};

// ==================== REAL OR FAKE VEXILLOLOGY QUIZ DATA (100% OFFLINE CRISP SVG) ====================

export interface VexillologyCase {
  id: string;
  isReal: boolean;
  label: string;
  explanation: string;
  difficulty: 'classic' | 'tricky';
  render: () => React.ReactNode;
}

const hTri = (c1: string, c2: string, c3: string) => () => (
  <svg viewBox="0 0 300 200" className="w-full h-full">
    <rect width="300" height="66.67" y="0" fill={c1} />
    <rect width="300" height="66.67" y="66.67" fill={c2} />
    <rect width="300" height="66.67" y="133.33" fill={c3} />
  </svg>
);

const vTri = (c1: string, c2: string, c3: string) => () => (
  <svg viewBox="0 0 300 200" className="w-full h-full">
    <rect width="100" height="200" x="0" fill={c1} />
    <rect width="100" height="200" x="100" fill={c2} />
    <rect width="100" height="200" x="200" fill={c3} />
  </svg>
);

const nordic = (bg: string, outer: string, inner?: string) => () => (
  <svg viewBox="0 0 300 200" className="w-full h-full">
    <rect width="300" height="200" fill={bg} />
    <rect x="85" y="0" width="44" height="200" fill={outer} />
    <rect x="0" y="78" width="300" height="44" fill={outer} />
    {inner && (
      <>
        <rect x="96" y="0" width="22" height="200" fill={inner} />
        <rect x="0" y="89" width="300" height="22" fill={inner} />
      </>
    )}
  </svg>
);

const starPath = (cx: number, cy: number, rOuter: number, rInner: number, pts = 5, rotDeg = -90) => {
  const out: string[] = [];
  for (let i = 0; i < pts * 2; i++) {
    const rad = i % 2 === 0 ? rOuter : rInner;
    const a = ((rotDeg + i * (180 / pts)) * Math.PI) / 180;
    out.push(`${(cx + Math.cos(a) * rad).toFixed(1)},${(cy + Math.sin(a) * rad).toFixed(1)}`);
  }
  return out.join(' ');
};

export const VEXILLOLOGY_CASES: VexillologyCase[] = [
  // ========== REAL FLAGS (Authentic geometry & colors — many surprise players!) ==========
  {
    id: 'r_estonia',
    isReal: true,
    difficulty: 'classic',
    label: 'Estonia',
    explanation: 'Real! Blue sky, black soil, and white snow make Estonia’s beloved tricolor.',
    render: hTri('#0072CE', '#000000', '#FFFFFF'),
  },
  {
    id: 'r_palau',
    isReal: true,
    difficulty: 'tricky',
    label: 'Palau',
    explanation: 'Real! That golden disc is actually the full moon over the Pacific Ocean.',
    render: () => (
      <svg viewBox="0 0 300 200" className="w-full h-full">
        <rect width="300" height="200" fill="#0099FF" />
        <circle cx="132" cy="100" r="56" fill="#FFDE00" />
      </svg>
    ),
  },
  {
    id: 'r_bangladesh',
    isReal: true,
    difficulty: 'classic',
    label: 'Bangladesh',
    explanation: 'Real! The red sun disc is intentionally shifted slightly left so it looks centered while flying.',
    render: () => (
      <svg viewBox="0 0 300 200" className="w-full h-full">
        <rect width="300" height="200" fill="#006A4E" />
        <circle cx="132" cy="100" r="58" fill="#F42A41" />
      </svg>
    ),
  },
  {
    id: 'r_switzerland',
    isReal: true,
    difficulty: 'classic',
    label: 'Switzerland',
    explanation: 'Real! One of only two square sovereign national flags in the world (with Vatican City).',
    render: () => (
      <svg viewBox="0 0 200 200" className="w-full h-full mx-auto">
        <rect width="200" height="200" fill="#DA291C" />
        <rect x="82" y="38" width="36" height="124" fill="#FFFFFF" />
        <rect x="38" y="82" width="124" height="36" fill="#FFFFFF" />
      </svg>
    ),
  },
  {
    id: 'r_jamaica',
    isReal: true,
    difficulty: 'classic',
    label: 'Jamaica',
    explanation: 'Real! Jamaica is the only current national flag without red, white, or blue.',
    render: () => (
      <svg viewBox="0 0 300 200" className="w-full h-full">
        <rect width="300" height="200" fill="#009B3A" />
        <polygon points="0,0 150,100 0,200" fill="#000000" />
        <polygon points="300,0 150,100 300,200" fill="#000000" />
        <line x1="0" y1="0" x2="300" y2="200" stroke="#FED100" strokeWidth="36" />
        <line x1="300" y1="0" x2="0" y2="200" stroke="#FED100" strokeWidth="36" />
      </svg>
    ),
  },
  {
    id: 'r_botswana',
    isReal: true,
    difficulty: 'tricky',
    label: 'Botswana',
    explanation: 'Real! Botswana’s light-blue stripes symbolize rain and water, with black-and-white zebra stripes.',
    render: () => (
      <svg viewBox="0 0 300 200" className="w-full h-full">
        <rect width="300" height="200" fill="#75AADB" />
        <rect y="70" width="300" height="60" fill="#FFFFFF" />
        <rect y="80" width="300" height="40" fill="#000000" />
      </svg>
    ),
  },
  {
    id: 'r_seychelles',
    isReal: true,
    difficulty: 'tricky',
    label: 'Seychelles',
    explanation: 'Real! Adopted in 1996, its 5 colorful diagonal rays look modern and unforgettable.',
    render: () => (
      <svg viewBox="0 0 300 200" className="w-full h-full">
        <polygon points="0,200 0,0 100,0" fill="#003F87" />
        <polygon points="0,200 100,0 200,0" fill="#FCD856" />
        <polygon points="0,200 200,0 300,0 300,66.7" fill="#D62828" />
        <polygon points="0,200 300,66.7 300,133.3" fill="#FFFFFF" />
        <polygon points="0,200 300,133.3 300,200" fill="#007A3D" />
      </svg>
    ),
  },
  {
    id: 'r_saint_lucia',
    isReal: true,
    difficulty: 'tricky',
    label: 'Saint Lucia',
    explanation: 'Real! The sharp triangles represent the famous twin Piton volcanic spires.',
    render: () => (
      <svg viewBox="0 0 300 200" className="w-full h-full">
        <rect width="300" height="200" fill="#66CCFF" />
        <polygon points="150,24 224,176 76,176" fill="#FFFFFF" />
        <polygon points="150,48 208,176 92,176" fill="#000000" />
        <polygon points="150,104 224,176 76,176" fill="#FCD116" />
      </svg>
    ),
  },
  {
    id: 'r_tanzania',
    isReal: true,
    difficulty: 'tricky',
    label: 'Tanzania',
    explanation: 'Real! Green land, blue ocean, black people, and golden mineral wealth.',
    render: () => (
      <svg viewBox="0 0 300 200" className="w-full h-full">
        <polygon points="0,0 300,0 0,200" fill="#1EB53A" />
        <polygon points="300,0 300,200 0,200" fill="#00A3DD" />
        <line x1="0" y1="200" x2="300" y2="0" stroke="#FCD116" strokeWidth="64" />
        <line x1="0" y1="200" x2="300" y2="0" stroke="#000000" strokeWidth="44" />
      </svg>
    ),
  },
  {
    id: 'r_trinidad',
    isReal: true,
    difficulty: 'tricky',
    label: 'Trinidad & Tobago',
    explanation: 'Real! A crisp diagonal black-and-white sash across bold crimson.',
    render: () => (
      <svg viewBox="0 0 300 200" className="w-full h-full">
        <rect width="300" height="200" fill="#DA1A35" />
        <line x1="0" y1="0" x2="300" y2="200" stroke="#FFFFFF" strokeWidth="64" />
        <line x1="0" y1="0" x2="300" y2="200" stroke="#000000" strokeWidth="44" />
      </svg>
    ),
  },
  {
    id: 'r_bahamas',
    isReal: true,
    difficulty: 'classic',
    label: 'Bahamas',
    explanation: 'Real! Aquamarine water, golden sand, and a black hoist triangle.',
    render: () => (
      <svg viewBox="0 0 300 200" className="w-full h-full">
        <rect width="300" height="67" y="0" fill="#00778B" />
        <rect width="300" height="66" y="67" fill="#FFC72C" />
        <rect width="300" height="67" y="133" fill="#00778B" />
        <polygon points="0,0 130,100 0,200" fill="#000000" />
      </svg>
    ),
  },
  {
    id: 'r_gabon',
    isReal: true,
    difficulty: 'tricky',
    label: 'Gabon',
    explanation: 'Real! Green forests, yellow equator sun, and deep blue Atlantic.',
    render: hTri('#009E60', '#FCD116', '#3A75C4'),
  },
  {
    id: 'r_armenia',
    isReal: true,
    difficulty: 'tricky',
    label: 'Armenia',
    explanation: 'Real! Red, blue, and warm apricot-orange make up Armenia’s tricolor.',
    render: hTri('#D90012', '#0033A0', '#F2A800'),
  },
  {
    id: 'r_lithuania',
    isReal: true,
    difficulty: 'tricky',
    label: 'Lithuania',
    explanation: 'Real! Yellow, green, and red horizontal bands representing fields, forests, and courage.',
    render: hTri('#FDB913', '#006A44', '#C1272D'),
  },
  {
    id: 'r_benin',
    isReal: true,
    difficulty: 'tricky',
    label: 'Benin',
    explanation: 'Real! A vertical green hoist bar paired with yellow and red horizontal bands.',
    render: () => (
      <svg viewBox="0 0 300 200" className="w-full h-full">
        <rect width="120" height="200" fill="#008751" />
        <rect x="120" y="0" width="180" height="100" fill="#FCD116" />
        <rect x="120" y="100" width="180" height="100" fill="#E8112D" />
      </svg>
    ),
  },
  {
    id: 'r_iceland',
    isReal: true,
    difficulty: 'classic',
    label: 'Iceland',
    explanation: 'Real! Volcanic red cross edged in icy white across deep Atlantic blue.',
    render: nordic('#02529C', '#FFFFFF', '#DC1E35'),
  },
  {
    id: 'r_norway',
    isReal: true,
    difficulty: 'classic',
    label: 'Norway',
    explanation: 'Real! Known as the “Mother of All Flags” because other flags hide inside it.',
    render: nordic('#BA0C2F', '#FFFFFF', '#00205B'),
  },
  {
    id: 'r_sweden',
    isReal: true,
    difficulty: 'classic',
    label: 'Sweden',
    explanation: 'Real! Golden Nordic cross on bright sky blue.',
    render: nordic('#006AA7', '#FECC00'),
  },
  {
    id: 'r_japan',
    isReal: true,
    difficulty: 'classic',
    label: 'Japan',
    explanation: 'Real! Nisshōki — the crimson sun disc centered on pure white.',
    render: () => (
      <svg viewBox="0 0 300 200" className="w-full h-full">
        <rect width="300" height="200" fill="#FFFFFF" />
        <circle cx="150" cy="100" r="60" fill="#BC002D" />
      </svg>
    ),
  },
  {
    id: 'r_ukraine',
    isReal: true,
    difficulty: 'classic',
    label: 'Ukraine',
    explanation: 'Real! Blue sky stretched over golden wheat fields.',
    render: () => (
      <svg viewBox="0 0 300 200" className="w-full h-full">
        <rect width="300" height="100" y="0" fill="#005BBB" />
        <rect width="300" height="100" y="100" fill="#FFD500" />
      </svg>
    ),
  },
  {
    id: 'r_czechia',
    isReal: true,
    difficulty: 'classic',
    label: 'Czechia',
    explanation: 'Real! Added the blue triangle to distinguish itself from Poland’s white-and-red flag.',
    render: () => (
      <svg viewBox="0 0 300 200" className="w-full h-full">
        <rect width="300" height="100" y="0" fill="#FFFFFF" />
        <rect width="300" height="100" y="100" fill="#D7141A" />
        <polygon points="0,0 150,100 0,200" fill="#11457E" />
      </svg>
    ),
  },
  {
    id: 'r_vietnam',
    isReal: true,
    difficulty: 'classic',
    label: 'Vietnam',
    explanation: 'Real! Bold golden five-pointed star centered on crimson.',
    render: () => (
      <svg viewBox="0 0 300 200" className="w-full h-full">
        <rect width="300" height="200" fill="#DA251D" />
        <polygon points={starPath(150, 100, 56, 22, 5, -90)} fill="#FFFF00" />
      </svg>
    ),
  },

  // ========== FAKE FLAGS (Verified NOT to match any real sovereign country!) ==========
  {
    id: 'f_inverted_japan',
    isReal: false,
    difficulty: 'classic',
    label: 'Inverted Japan',
    explanation: 'Fake! Real Japan has a red circle on a white field — never white on red.',
    render: () => (
      <svg viewBox="0 0 300 200" className="w-full h-full">
        <rect width="300" height="200" fill="#BC002D" />
        <circle cx="150" cy="100" r="60" fill="#FFFFFF" />
      </svg>
    ),
  },
  {
    id: 'f_purple_nordic',
    isReal: false,
    difficulty: 'classic',
    label: 'Purple Nordic Cross',
    explanation: 'Fake! No sovereign country uses a purple Nordic cross with yellow trim.',
    render: nordic('#5B21B6', '#FACC15', '#FFFFFF'),
  },
  {
    id: 'f_swapped_germany',
    isReal: false,
    difficulty: 'tricky',
    label: 'Swapped Germany',
    explanation: 'Fake! Germany is Black–Red–Gold from top to bottom, not Black–Gold–Red!',
    render: hTri('#000000', '#FFCE00', '#DD0000'),
  },
  {
    id: 'f_red_france',
    isReal: false,
    difficulty: 'tricky',
    label: 'Backwards France',
    explanation: 'Fake! France puts BLUE at the flagpole (Blue–White–Red), not Red–White–Blue!',
    render: vTri('#EF4135', '#FFFFFF', '#0055A4'),
  },
  {
    id: 'f_green_nordic',
    isReal: false,
    difficulty: 'tricky',
    label: 'Green Nordic Cross',
    explanation: 'Fake! No independent Nordic nation flies a solid white cross on dark green.',
    render: nordic('#15803D', '#FFFFFF'),
  },
  {
    id: 'f_red_cross_square',
    isReal: false,
    difficulty: 'tricky',
    label: 'Inverted Switzerland',
    explanation: 'Fake! That’s the Red Cross emblem, NOT Switzerland’s real white-cross-on-red flag.',
    render: () => (
      <svg viewBox="0 0 200 200" className="w-full h-full mx-auto">
        <rect width="200" height="200" fill="#FFFFFF" />
        <rect x="82" y="38" width="36" height="124" fill="#DA291C" />
        <rect x="38" y="82" width="124" height="36" fill="#DA291C" />
      </svg>
    ),
  },
  {
    id: 'f_teal_pink_white',
    isReal: false,
    difficulty: 'classic',
    label: 'Pastel Tricolor',
    explanation: 'Fake! No national flag combines bright teal, hot pink, and white stripes.',
    render: hTri('#14B8A6', '#F472B6', '#FFFFFF'),
  },
  {
    id: 'f_swapped_estonia',
    isReal: false,
    difficulty: 'tricky',
    label: 'Swapped Estonia',
    explanation: 'Fake! Estonia’s real order is Blue–Black–White, not Black–Blue–White!',
    render: hTri('#000000', '#0072CE', '#FFFFFF'),
  },
  {
    id: 'f_black_red_green',
    isReal: false,
    difficulty: 'tricky',
    label: 'Fake Germany/Malawi',
    explanation: 'Fake! A plain Black–Red–Green horizontal tricolor belongs to no real nation.',
    render: hTri('#000000', '#CE1126', '#008751'),
  },
  {
    id: 'f_blue_x_jamaica',
    isReal: false,
    difficulty: 'tricky',
    label: 'Alt Jamaica',
    explanation: 'Fake! Real Jamaica is yellow saltire with green & black — not blue & red!',
    render: () => (
      <svg viewBox="0 0 300 200" className="w-full h-full">
        <rect width="300" height="200" fill="#DC2626" />
        <polygon points="0,0 150,100 0,200" fill="#000000" />
        <polygon points="300,0 150,100 300,200" fill="#000000" />
        <line x1="0" y1="0" x2="300" y2="200" stroke="#38BDF8" strokeWidth="36" />
        <line x1="300" y1="0" x2="0" y2="200" stroke="#38BDF8" strokeWidth="36" />
      </svg>
    ),
  },
  {
    id: 'f_gray_white_red',
    isReal: false,
    difficulty: 'classic',
    label: 'Gray Tricolor',
    explanation: 'Fake! Gray is virtually never used as a main band in sovereign national flags.',
    render: vTri('#64748B', '#FFFFFF', '#DC2626'),
  },
  {
    id: 'f_brown_gold_green',
    isReal: false,
    difficulty: 'classic',
    label: 'Brown Tricolor',
    explanation: 'Fake! No country uses a brown, gold, and green horizontal tricolor.',
    render: hTri('#78350F', '#FACC15', '#15803D'),
  },
  {
    id: 'f_blue_circle_green',
    isReal: false,
    difficulty: 'tricky',
    label: 'Fake Bangladesh',
    explanation: 'Fake! Bangladesh’s disc is bright crimson RED — never blue!',
    render: () => (
      <svg viewBox="0 0 300 200" className="w-full h-full">
        <rect width="300" height="200" fill="#006A4E" />
        <circle cx="132" cy="100" r="58" fill="#0EA5E9" />
      </svg>
    ),
  },
  {
    id: 'f_purple_star',
    isReal: false,
    difficulty: 'classic',
    label: 'Violet Star Republic',
    explanation: 'Fake! Fictional flag — a neon lime star on royal purple belongs to no country.',
    render: () => (
      <svg viewBox="0 0 300 200" className="w-full h-full">
        <rect width="300" height="200" fill="#6D28D9" />
        <polygon points={starPath(150, 100, 58, 24, 6, 0)} fill="#A3E635" />
      </svg>
    ),
  },
  {
    id: 'f_orange_blue_vert',
    isReal: false,
    difficulty: 'classic',
    label: 'Orange & Sky Stripes',
    explanation: 'Fake! Looks sporty like a jersey, not a real country’s flag.',
    render: vTri('#F97316', '#FFFFFF', '#0284C7'),
  },
  {
    id: 'f_red_white_check',
    isReal: false,
    difficulty: 'classic',
    label: 'Quartered Check',
    explanation: 'Fake! This plain red-black-white checkered quarter banner isn’t a national flag.',
    render: () => (
      <svg viewBox="0 0 300 200" className="w-full h-full">
        <rect x="0" y="0" width="150" height="100" fill="#DC2626" />
        <rect x="150" y="0" width="150" height="100" fill="#111827" />
        <rect x="0" y="100" width="150" height="100" fill="#FFFFFF" />
        <rect x="150" y="100" width="150" height="100" fill="#DC2626" />
      </svg>
    ),
  },
  {
    id: 'f_alt_bahamas',
    isReal: false,
    difficulty: 'tricky',
    label: 'Fake Bahamas',
    explanation: 'Fake! The real Bahamas flag has aquamarine bands and a yellow stripe — not pink & navy!',
    render: () => (
      <svg viewBox="0 0 300 200" className="w-full h-full">
        <rect width="300" height="67" y="0" fill="#1E3A8A" />
        <rect width="300" height="66" y="67" fill="#F472B6" />
        <rect width="300" height="67" y="133" fill="#1E3A8A" />
        <polygon points="0,0 130,100 0,200" fill="#FACC15" />
      </svg>
    ),
  },
  {
    id: 'f_inverted_ukraine',
    isReal: false,
    difficulty: 'tricky',
    label: 'Upside-Down Ukraine',
    explanation: 'Fake! Ukraine’s real flag has BLUE (sky) on top and YELLOW (wheat) on the bottom!',
    render: () => (
      <svg viewBox="0 0 300 200" className="w-full h-full">
        <rect width="300" height="100" y="0" fill="#FFD500" />
        <rect width="300" height="100" y="100" fill="#005BBB" />
      </svg>
    ),
  },
  {
    id: 'f_swapped_vietnam',
    isReal: false,
    difficulty: 'tricky',
    label: 'Swapped Vietnam',
    explanation: 'Fake! Vietnam has a golden star on red — never a black star on bright orange!',
    render: () => (
      <svg viewBox="0 0 300 200" className="w-full h-full">
        <rect width="300" height="200" fill="#F97316" />
        <polygon points={starPath(150, 100, 56, 22, 5, -90)} fill="#000000" />
      </svg>
    ),
  },
  {
    id: 'f_nordic_orange',
    isReal: false,
    difficulty: 'classic',
    label: 'Orange Nordic Cross',
    explanation: 'Fake! No real Nordic country flies a blue cross outlined in orange on black.',
    render: nordic('#111827', '#F97316', '#0EA5E9'),
  },
  {
    id: 'f_diag_purple_cyan',
    isReal: false,
    difficulty: 'classic',
    label: 'Synthwave Banner',
    explanation: 'Fake! Great wallpaper colors, zero real countries use this diagonal split.',
    render: () => (
      <svg viewBox="0 0 300 200" className="w-full h-full">
        <polygon points="0,0 300,0 0,200" fill="#9333EA" />
        <polygon points="300,0 300,200 0,200" fill="#06B6D4" />
        <line x1="0" y1="200" x2="300" y2="0" stroke="#FDE047" strokeWidth="26" />
      </svg>
    ),
  },
  {
    id: 'f_fake_palau',
    isReal: false,
    difficulty: 'tricky',
    label: 'Fake Palau',
    explanation: 'Fake! Real Palau has a yellow moon on SKY BLUE — not a green moon on pink!',
    render: () => (
      <svg viewBox="0 0 300 200" className="w-full h-full">
        <rect width="300" height="200" fill="#EC4899" />
        <circle cx="132" cy="100" r="56" fill="#A3E635" />
      </svg>
    ),
  },
  ...EXTRA_VEXILLOLOGY_CASES,
];
