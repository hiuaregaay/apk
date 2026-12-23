import React from 'react';
import type { VexillologyCase } from './flagData';

// Unified flat-vector SVG builders (100% offline, identical look for Real & Fake flags!)
const starPts = (cx: number, cy: number, rOuter: number, rInner: number, pts = 5, rotDeg = -90) => {
  const out: string[] = [];
  for (let i = 0; i < pts * 2; i++) {
    const rad = i % 2 === 0 ? rOuter : rInner;
    const a = ((rotDeg + i * (180 / pts)) * Math.PI) / 180;
    out.push(`${(cx + Math.cos(a) * rad).toFixed(1)},${(cy + Math.sin(a) * rad).toFixed(1)}`);
  }
  return out.join(' ');
};

const hBi = (top: string, bottom: string) => () => (
  <svg viewBox="0 0 300 200" className="w-full h-full">
    <rect width="300" height="100" y="0" fill={top} />
    <rect width="300" height="100" y="100" fill={bottom} />
  </svg>
);

const vBi = (left: string, right: string) => () => (
  <svg viewBox="0 0 300 200" className="w-full h-full">
    <rect width="150" height="200" x="0" fill={left} />
    <rect width="150" height="200" x="150" fill={right} />
  </svg>
);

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

const hBands = (bands: { color: string; weight: number }[]) => () => {
  const total = bands.reduce((s, b) => s + b.weight, 0);
  let y = 0;
  return (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      {bands.map((b, i) => {
        const h = (b.weight / total) * 200;
        const el = <rect key={i} x={0} y={y} width={300} height={h + 0.4} fill={b.color} />;
        y += h;
        return el;
      })}
    </svg>
  );
};

const hTriStar = (c1: string, c2: string, c3: string, starColor: string, r = 24, pts = 5) => () => (
  <svg viewBox="0 0 300 200" className="w-full h-full">
    <rect width="300" height="66.67" y="0" fill={c1} />
    <rect width="300" height="66.67" y="66.67" fill={c2} />
    <rect width="300" height="66.67" y="133.33" fill={c3} />
    <polygon points={starPts(150, 100, r, r * 0.4, pts, -90)} fill={starColor} />
  </svg>
);

const vTriStar = (c1: string, c2: string, c3: string, starColor: string, r = 26) => () => (
  <svg viewBox="0 0 300 200" className="w-full h-full">
    <rect width="100" height="200" x="0" fill={c1} />
    <rect width="100" height="200" x="100" fill={c2} />
    <rect width="100" height="200" x="200" fill={c3} />
    <polygon points={starPts(150, 100, r, r * 0.4, 5, -90)} fill={starColor} />
  </svg>
);

const discFlag = (bg: string, fg: string, cx = 150, r = 56) => () => (
  <svg viewBox="0 0 300 200" className="w-full h-full">
    <rect width="300" height="200" fill={bg} />
    <circle cx={cx} cy="100" r={r} fill={fg} />
  </svg>
);

const ringFlag = (bg: string, fg: string, r = 54, sw = 18) => () => (
  <svg viewBox="0 0 300 200" className="w-full h-full">
    <rect width="300" height="200" fill={bg} />
    <circle cx="150" cy="100" r={r} fill="none" stroke={fg} strokeWidth={sw} />
  </svg>
);

const starFlag = (bg: string, fg: string, pts = 5, r = 56, rot = -90) => () => (
  <svg viewBox="0 0 300 200" className="w-full h-full">
    <rect width="300" height="200" fill={bg} />
    <polygon points={starPts(150, 100, r, r * 0.4, pts, rot)} fill={fg} />
  </svg>
);

const centeredCross = (bg: string, outer: string, inner?: string, w = 44) => () => (
  <svg viewBox="0 0 300 200" className="w-full h-full">
    <rect width="300" height="200" fill={bg} />
    <rect x={150 - w / 2} y="0" width={w} height="200" fill={outer} />
    <rect x="0" y={100 - w / 2} width="300" height={w} fill={outer} />
    {inner && (
      <>
        <rect x={150 - w / 4} y="0" width={w / 2} height="200" fill={inner} />
        <rect x="0" y={100 - w / 4} width="300" height={w / 2} fill={inner} />
      </>
    )}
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

const saltire = (bg: string, band: string, inner?: string, sw = 40) => () => (
  <svg viewBox="0 0 300 200" className="w-full h-full">
    <rect width="300" height="200" fill={bg} />
    <line x1="0" y1="0" x2="300" y2="200" stroke={band} strokeWidth={sw} />
    <line x1="300" y1="0" x2="0" y2="200" stroke={band} strokeWidth={sw} />
    {inner && (
      <>
        <line x1="0" y1="0" x2="300" y2="200" stroke={inner} strokeWidth={sw * 0.55} />
        <line x1="300" y1="0" x2="0" y2="200" stroke={inner} strokeWidth={sw * 0.55} />
      </>
    )}
  </svg>
);

const diagFlag = (topLeft: string, botRight: string, sash?: string, innerSash?: string) => () => (
  <svg viewBox="0 0 300 200" className="w-full h-full">
    <polygon points="0,0 300,0 0,200" fill={topLeft} />
    <polygon points="300,0 300,200 0,200" fill={botRight} />
    {sash && <line x1="0" y1="200" x2="300" y2="0" stroke={sash} strokeWidth="52" />}
    {innerSash && <line x1="0" y1="200" x2="300" y2="0" stroke={innerSash} strokeWidth="32" />}
  </svg>
);

const diagTLBR = (topRight: string, botLeft: string, sash?: string, innerSash?: string) => () => (
  <svg viewBox="0 0 300 200" className="w-full h-full">
    <polygon points="0,0 300,0 300,200" fill={topRight} />
    <polygon points="0,0 0,200 300,200" fill={botLeft} />
    {sash && <line x1="0" y1="0" x2="300" y2="200" stroke={sash} strokeWidth="52" />}
    {innerSash && <line x1="0" y1="0" x2="300" y2="200" stroke={innerSash} strokeWidth="32" />}
  </svg>
);

const hoistTriBi = (tri: string, top: string, bot: string, starColor?: string) => () => (
  <svg viewBox="0 0 300 200" className="w-full h-full">
    <rect width="300" height="100" y="0" fill={top} />
    <rect width="300" height="100" y="100" fill={bot} />
    <polygon points="0,0 135,100 0,200" fill={tri} />
    {starColor && <polygon points={starPts(46, 100, 22, 9, 5, -90)} fill={starColor} />}
  </svg>
);

const hoistTriTri = (tri: string, c1: string, c2: string, c3: string, starColor?: string) => () => (
  <svg viewBox="0 0 300 200" className="w-full h-full">
    <rect width="300" height="66.67" y="0" fill={c1} />
    <rect width="300" height="66.67" y="66.67" fill={c2} />
    <rect width="300" height="66.67" y="133.33" fill={c3} />
    <polygon points="0,0 130,100 0,200" fill={tri} />
    {starColor && <polygon points={starPts(44, 100, 20, 8, 5, -90)} fill={starColor} />}
  </svg>
);

const hoistBarBi = (bar: string, top: string, bot: string, starColor?: string) => () => (
  <svg viewBox="0 0 300 200" className="w-full h-full">
    <rect width="105" height="200" x="0" fill={bar} />
    <rect width="195" height="100" x="105" y="0" fill={top} />
    <rect width="195" height="100" x="105" y="100" fill={bot} />
    {starColor && <polygon points={starPts(52, 100, 24, 9.5, 5, -90)} fill={starColor} />}
  </svg>
);

const crescentStar = (bg: string, fg: string, cx = 136, r = 52) => () => (
  <svg viewBox="0 0 300 200" className="w-full h-full">
    <rect width="300" height="200" fill={bg} />
    <circle cx={cx} cy="100" r={r} fill={fg} />
    <circle cx={cx + 18} cy="100" r={r * 0.8} fill={bg} />
    <polygon points={starPts(cx + 58, 100, 20, 8, 5, -90)} fill={fg} />
  </svg>
);

const quarters = (tl: string, tr: string, bl: string, br: string, cross?: string, cw = 26) => () => (
  <svg viewBox="0 0 300 200" className="w-full h-full">
    <rect x="0" y="0" width="150" height="100" fill={tl} />
    <rect x="150" y="0" width="150" height="100" fill={tr} />
    <rect x="0" y="100" width="150" height="100" fill={bl} />
    <rect x="150" y="100" width="150" height="100" fill={br} />
    {cross && (
      <>
        <rect x={150 - cw / 2} y="0" width={cw} height="200" fill={cross} />
        <rect x="0" y={100 - cw / 2} width="300" height={cw} fill={cross} />
      </>
    )}
  </svg>
);

const diamondFlag = (bg: string, dia: string, centerDisc?: string) => () => (
  <svg viewBox="0 0 300 200" className="w-full h-full">
    <rect width="300" height="200" fill={bg} />
    <polygon points="150,18 274,100 150,182 26,100" fill={dia} />
    {centerDisc && <circle cx="150" cy="100" r="36" fill={centerDisc} />}
  </svg>
);

const cantonBi = (canton: string, top: string, bot: string, starColor?: string) => () => (
  <svg viewBox="0 0 300 200" className="w-full h-full">
    <rect width="300" height="100" y="0" fill={top} />
    <rect width="300" height="100" y="100" fill={bot} />
    <rect width="120" height="100" x="0" y="0" fill={canton} />
    {starColor && <polygon points={starPts(60, 50, 24, 9.5, 5, -90)} fill={starColor} />}
  </svg>
);

const vBiDisc = (left: string, right: string, disc: string) => () => (
  <svg viewBox="0 0 300 200" className="w-full h-full">
    <rect width="150" height="200" x="0" fill={left} />
    <rect width="150" height="200" x="150" fill={right} />
    <circle cx="150" cy="100" r="46" fill={disc} />
  </svg>
);

const triCross = (bg: string, border: string, center: string, r = 54) => () => (
  <svg viewBox="0 0 300 200" className="w-full h-full">
    <rect width="300" height="200" fill={bg} />
    <rect x="28" y="24" width="244" height="152" fill={border} />
    <circle cx="150" cy="100" r={r} fill={center} />
  </svg>
);

const raysFlag = (bg: string, ray: string, center: string) => () => (
  <svg viewBox="0 0 300 200" className="w-full h-full">
    <rect width="300" height="200" fill={bg} />
    {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
      const a1 = ((deg - 10) * Math.PI) / 180;
      const a2 = ((deg + 10) * Math.PI) / 180;
      return (
        <polygon
          key={deg}
          points={`150,100 ${(150 + Math.cos(a1) * 240).toFixed(1)},${(100 + Math.sin(a1) * 240).toFixed(1)} ${(150 + Math.cos(a2) * 240).toFixed(1)},${(100 + Math.sin(a2) * 240).toFixed(1)}`}
          fill={ray}
        />
      );
    })}
    <circle cx="150" cy="100" r="32" fill={center} />
  </svg>
);

const stripeFrame = (outer: string, mid: string, inner: string) => () => (
  <svg viewBox="0 0 300 200" className="w-full h-full">
    <rect width="300" height="200" fill={outer} />
    <rect x="24" y="20" width="252" height="160" fill={mid} />
    <rect x="52" y="44" width="196" height="112" fill={inner} />
  </svg>
);

const real = (
  id: string,
  label: string,
  explanation: string,
  difficulty: 'classic' | 'tricky',
  render: () => React.ReactNode,
): VexillologyCase => ({ id, isReal: true, label, explanation, difficulty, render });

const fake = (
  id: string,
  label: string,
  explanation: string,
  difficulty: 'classic' | 'tricky',
  render: () => React.ReactNode,
): VexillologyCase => ({ id, isReal: false, label, explanation, difficulty, render });

/**
 * 190+ additional 100% offline crisp SVG flags:
 * - 95 authentic sovereign country flags
 * - 95 verified fake flags (none match any real sovereign country!)
 */
export const EXTRA_VEXILLOLOGY_CASES: VexillologyCase[] = [
  // ==================== 95 REAL SOVEREIGN FLAGS ====================
  real('r_france', 'France', 'Real! Iconic vertical tricolor: Blue at the hoist, White, and Red.', 'classic', vTri('#0055A4', '#FFFFFF', '#EF4135')),
  real('r_germany', 'Germany', 'Real! Horizontal Black, Red, and Gold stripes adopted in 1949.', 'classic', hTri('#000000', '#DD0000', '#FFCE00')),
  real('r_italy', 'Italy', 'Real! Il Tricolore: vertical Green, White, and Red.', 'classic', vTri('#009246', '#FFFFFF', '#CE2B37')),
  real('r_ireland', 'Ireland', 'Real! Green, White, and Orange representing unity across Ireland.', 'classic', vTri('#169B62', '#FFFFFF', '#FF883E')),
  real('r_ivory_coast', 'Côte d’Ivoire', 'Real! Orange is at the flagpole — the exact mirror of Ireland’s flag!', 'tricky', vTri('#F77F00', '#FFFFFF', '#009E60')),
  real('r_belgium', 'Belgium', 'Real! Vertical Black, Yellow, and Red stripes inspired by Brabant.', 'classic', vTri('#000000', '#FAE042', '#ED2939')),
  real('r_romania', 'Romania', 'Real! Vertical Blue, Yellow, and Red tricolor.', 'classic', vTri('#002B7F', '#FCD116', '#CE1126')),
  real('r_chad', 'Chad', 'Real! Nearly identical to Romania, with a slightly deeper indigo stripe.', 'tricky', vTri('#002664', '#FECB00', '#C60C30')),
  real('r_netherlands', 'Netherlands', 'Real! The world’s oldest surviving tricolor (Red, White, Blue).', 'classic', hTri('#AE1C28', '#FFFFFF', '#21468B')),
  real('r_luxembourg', 'Luxembourg', 'Real! Like the Netherlands, but uses a noticeably lighter sky blue.', 'tricky', hTri('#ED2939', '#FFFFFF', '#00A1DE')),
  real('r_russia', 'Russia', 'Real! Horizontal White, Blue, and Red tricolor.', 'classic', hTri('#FFFFFF', '#0039A6', '#D52B1E')),
  real('r_austria', 'Austria', 'Real! One of the oldest national flag designs: Red, White, Red.', 'classic', hTri('#ED2939', '#FFFFFF', '#ED2939')),
  real('r_hungary', 'Hungary', 'Real! Horizontal Red, White, and Green tricolor.', 'classic', hTri('#CD2A3E', '#FFFFFF', '#436F4D')),
  real('r_bulgaria', 'Bulgaria', 'Real! White, Green, and Red — easy to confuse with Hungary!', 'tricky', hTri('#FFFFFF', '#00966E', '#D62612')),
  real('r_poland', 'Poland', 'Real! Crisp White on top and Crimson Red on the bottom.', 'classic', hBi('#FFFFFF', '#DC143C')),
  real('r_indonesia', 'Indonesia', 'Real! Sang Saka Merah Putih: Red on top, White on bottom.', 'classic', hBi('#CE1126', '#FFFFFF')),
  real('r_monaco', 'Monaco', 'Real! Same Red-over-White colors as Indonesia, in a shorter 4:5 ratio.', 'tricky', hBi('#CE1126', '#FFFFFF')),
  real('r_finland', 'Finland', 'Real! Blue Nordic cross representing thousands of lakes over white snow.', 'classic', nordic('#FFFFFF', '#003580')),
  real('r_denmark', 'Denmark', 'Real! Dannebrog is the oldest continuously used national flag in the world.', 'classic', nordic('#C60C30', '#FFFFFF')),
  real('r_england', 'England', 'Real! The red cross of Saint George on a pure white field.', 'classic', centeredCross('#FFFFFF', '#CE1124', undefined, 42)),
  real('r_scotland', 'Scotland', 'Real! The white diagonal saltire of Saint Andrew on blue.', 'classic', saltire('#005EB8', '#FFFFFF', undefined, 40)),
  real('r_georgia', 'Georgia', 'Real! Five red crosses on white — one of Europe’s oldest emblems.', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect width="300" height="200" fill="#FFFFFF" />
      <rect x="130" y="0" width="40" height="200" fill="#FF0000" />
      <rect x="0" y="80" width="300" height="40" fill="#FF0000" />
      {[[65, 40], [235, 40], [65, 160], [235, 160]].map(([cx, cy]) => (
        <g key={`${cx}-${cy}`} fill="#FF0000">
          <rect x={cx - 5} y={cy - 16} width="10" height="32" />
          <rect x={cx - 16} y={cy - 5} width="32" height="10" />
        </g>
      ))}
    </svg>
  )),
  real('r_greece', 'Greece', 'Real! Nine blue-and-white stripes with a white cross in the canton.', 'classic', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      {Array.from({ length: 9 }).map((_, i) => (
        <rect key={i} x="0" y={(i * 200) / 9} width="300" height={200 / 9 + 0.5} fill={i % 2 === 0 ? '#0D5EAF' : '#FFFFFF'} />
      ))}
      <rect x="0" y="0" width="112" height="111.5" fill="#0D5EAF" />
      <rect x="45" y="0" width="22" height="111.5" fill="#FFFFFF" />
      <rect x="0" y="45" width="112" height="22" fill="#FFFFFF" />
    </svg>
  )),
  real('r_nigeria', 'Nigeria', 'Real! Vertical Green, White, and Green bands representing agriculture and peace.', 'classic', vTri('#008751', '#FFFFFF', '#008751')),
  real('r_peru', 'Peru', 'Real! Vertical Red, White, and Red civil flag.', 'classic', vTri('#D91023', '#FFFFFF', '#D91023')),
  real('r_mali', 'Mali', 'Real! Vertical Green, Gold, and Red tricolor.', 'tricky', vTri('#14B53A', '#FCD116', '#CE1126')),
  real('r_guinea', 'Guinea', 'Real! Red, Yellow, and Green — exact opposite order of Mali!', 'tricky', vTri('#CE1126', '#FCD116', '#009460')),
  real('r_senegal', 'Senegal', 'Real! Mali’s tricolor plus a green five-pointed star in the center.', 'tricky', vTriStar('#00853F', '#FDEF42', '#E31B23', '#00853F', 26)),
  real('r_cameroon', 'Cameroon', 'Real! Vertical Green, Red, and Yellow with a central gold star.', 'tricky', vTriStar('#007A5E', '#CE1126', '#FCD116', '#FCD116', 24)),
  real('r_ghana', 'Ghana', 'Real! Pan-African stripes with the famous Black Star centered.', 'classic', hTriStar('#CE1126', '#FCD116', '#006B3F', '#000000', 26)),
  real('r_burkina_faso', 'Burkina Faso', 'Real! Red over Green with a golden star right at the center.', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect width="300" height="100" y="0" fill="#EF2B2D" />
      <rect width="300" height="100" y="100" fill="#009E49" />
      <polygon points={starPts(150, 100, 30, 12, 5, -90)} fill="#FCD116" />
    </svg>
  )),
  real('r_yemen', 'Yemen', 'Real! Simple horizontal Red, White, and Black tricolor.', 'tricky', hTri('#CE1126', '#FFFFFF', '#000000')),
  real('r_sierra_leone', 'Sierra Leone', 'Real! Bright green, white, and blue horizontal stripes.', 'tricky', hTri('#1EB53A', '#FFFFFF', '#0072C6')),
  real('r_bolivia', 'Bolivia', 'Real! Horizontal Red, Yellow, and Green tricolor.', 'classic', hTri('#D52B1E', '#F9E300', '#007934')),
  real('r_colombia', 'Colombia', 'Real! Its top yellow band is twice as tall as the blue and red bands.', 'classic', hBands([{ color: '#FCD116', weight: 2 }, { color: '#003893', weight: 1 }, { color: '#CE1126', weight: 1 }])),
  real('r_thailand', 'Thailand', 'Real! Five stripes — the center navy band is double width.', 'classic', hBands([{ color: '#A51931', weight: 1 }, { color: '#F4F5F8', weight: 1 }, { color: '#2D2A4A', weight: 2 }, { color: '#F4F5F8', weight: 1 }, { color: '#A51931', weight: 1 }])),
  real('r_costa_rica', 'Costa Rica', 'Real! Like Thailand flipped inside-out: thick red stripe in the center.', 'tricky', hBands([{ color: '#002B7F', weight: 1 }, { color: '#FFFFFF', weight: 1 }, { color: '#CE1126', weight: 2 }, { color: '#FFFFFF', weight: 1 }, { color: '#002B7F', weight: 1 }])),
  real('r_suriname', 'Suriname', 'Real! Five stripes with a bold golden star in the middle.', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect y="0" width="300" height="40" fill="#377E3F" />
      <rect y="40" width="300" height="20" fill="#FFFFFF" />
      <rect y="60" width="300" height="80" fill="#B40A2D" />
      <rect y="140" width="300" height="20" fill="#FFFFFF" />
      <rect y="160" width="300" height="40" fill="#377E3F" />
      <polygon points={starPts(150, 100, 34, 13, 5, -90)} fill="#ECC81D" />
    </svg>
  )),
  real('r_gambia', 'Gambia', 'Real! Red, blue, and green separated by thin white fimbriations.', 'tricky', hBands([{ color: '#CE1126', weight: 6 }, { color: '#FFFFFF', weight: 1 }, { color: '#0C1C8C', weight: 4 }, { color: '#FFFFFF', weight: 1 }, { color: '#3A7728', weight: 6 }])),
  real('r_mauritius', 'Mauritius', 'Real! One of the very few four-equal-stripe national flags.', 'tricky', hBands([{ color: '#EA2839', weight: 1 }, { color: '#1A206D', weight: 1 }, { color: '#FFD500', weight: 1 }, { color: '#00A551', weight: 1 }])),
  real('r_latvia', 'Latvia', 'Real! Deep carmine red with a narrow white center band (2:1:2).', 'tricky', hBands([{ color: '#9E3039', weight: 2 }, { color: '#FFFFFF', weight: 1 }, { color: '#9E3039', weight: 2 }])),
  real('r_spain_simple', 'Spain (Civil)', 'Real! Red-Gold-Red with a double-height golden band (1:2:1).', 'classic', hBands([{ color: '#AA151B', weight: 1 }, { color: '#F1BF00', weight: 2 }, { color: '#AA151B', weight: 1 }])),
  real('r_rwanda', 'Rwanda', 'Real! Sky blue (double height), yellow, and green with a golden sun.', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect y="0" width="300" height="100" fill="#00A1DE" />
      <rect y="100" width="300" height="50" fill="#FAD201" />
      <rect y="150" width="300" height="50" fill="#20603D" />
      <circle cx="242" cy="48" r="18" fill="#E5BE01" />
    </svg>
  )),
  real('r_madagascar', 'Madagascar', 'Real! Vertical white hoist bar next to red over green.', 'tricky', hoistBarBi('#FFFFFF', '#FC3D32', '#007E3A')),
  real('r_guinea_bissau', 'Guinea-Bissau', 'Real! Red hoist bar with a black star beside yellow and green.', 'tricky', hoistBarBi('#CE1126', '#FCD116', '#009E49', '#000000')),
  real('r_palestine', 'Palestine', 'Real! Black-White-Green stripes with a red hoist triangle.', 'classic', hoistTriTri('#EE2A35', '#000000', '#FFFFFF', '#009736')),
  real('r_jordan', 'Jordan', 'Real! Like Palestine, plus a 7-pointed white star inside the red triangle.', 'tricky', hoistTriTri('#CE1126', '#000000', '#FFFFFF', '#007A3D', '#FFFFFF')),
  real('r_sudan', 'Sudan', 'Real! Red-White-Black horizontal bands with a green hoist triangle.', 'tricky', hoistTriTri('#007229', '#D21034', '#FFFFFF', '#000000')),
  real('r_uae', 'United Arab Emirates', 'Real! Vertical red bar beside green, white, and black horizontal bands.', 'classic', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect x="0" y="0" width="76" height="200" fill="#FF0000" />
      <rect x="76" y="0" width="224" height="66.67" fill="#00732F" />
      <rect x="76" y="66.67" width="224" height="66.67" fill="#FFFFFF" />
      <rect x="76" y="133.33" width="224" height="66.67" fill="#000000" />
    </svg>
  )),
  real('r_kuwait', 'Kuwait', 'Real! Features a black trapezoid along the flagpole side.', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect x="0" y="0" width="300" height="66.67" fill="#007A3D" />
      <rect x="0" y="66.67" width="300" height="66.67" fill="#FFFFFF" />
      <rect x="0" y="133.33" width="300" height="66.67" fill="#CE1126" />
      <polygon points="0,0 78,66.67 78,133.33 0,200" fill="#000000" />
    </svg>
  )),
  real('r_qatar', 'Qatar', 'Real! Maroon and white separated by a sharp nine-point serrated edge.', 'classic', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect width="300" height="200" fill="#8A1538" />
      <polygon
        points={`0,0 82,0 ${Array.from({ length: 9 })
          .map((_, i) => `108,${((i + 0.5) * 200) / 9} 82,${((i + 1) * 200) / 9}`)
          .join(' ')} 0,200`}
        fill="#FFFFFF"
      />
    </svg>
  )),
  real('r_bahrain', 'Bahrain', 'Real! Crimson red and white divided by five triangular zigzags.', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect width="300" height="200" fill="#CE1126" />
      <polygon
        points={`0,0 75,0 ${Array.from({ length: 5 })
          .map((_, i) => `120,${((i + 0.5) * 200) / 5} 75,${((i + 1) * 200) / 5}`)
          .join(' ')} 0,200`}
        fill="#FFFFFF"
      />
    </svg>
  )),
  real('r_laos', 'Laos', 'Real! Blue center stripe between red bars with a white full moon.', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect y="0" width="300" height="50" fill="#CE1126" />
      <rect y="50" width="300" height="100" fill="#002868" />
      <rect y="150" width="300" height="50" fill="#CE1126" />
      <circle cx="150" cy="100" r="38" fill="#FFFFFF" />
    </svg>
  )),
  real('r_niger', 'Niger', 'Real! Orange, white, and green stripes with an orange sun disc.', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect y="0" width="300" height="66.67" fill="#E05206" />
      <rect y="66.67" width="300" height="66.67" fill="#FFFFFF" />
      <rect y="133.33" width="300" height="66.67" fill="#0DB02B" />
      <circle cx="150" cy="100" r="24" fill="#E05206" />
    </svg>
  )),
  real('r_myanmar', 'Myanmar', 'Real! Yellow, green, and red stripes overlaid with a huge white star.', 'tricky', hTriStar('#FECB00', '#34B233', '#EA2839', '#FFFFFF', 56)),
  real('r_somalia', 'Somalia', 'Real! A single white five-pointed star on light azure blue.', 'classic', starFlag('#4189DD', '#FFFFFF', 5, 52)),
  real('r_morocco', 'Morocco', 'Real! A crisp green five-pointed star outline centered on deep red.', 'classic', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect width="300" height="200" fill="#C1272D" />
      <polygon points={starPts(150, 100, 52, 20, 5, -90)} fill="none" stroke="#006233" strokeWidth="9" />
    </svg>
  )),
  real('r_turkiye', 'Türkiye', 'Real! White crescent moon and star on bold crimson red.', 'classic', crescentStar('#E30A17', '#FFFFFF', 124, 52)),
  real('r_pakistan', 'Pakistan', 'Real! Vertical white bar with white crescent and star on dark green.', 'classic', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect width="300" height="200" fill="#01411C" />
      <rect width="75" height="200" fill="#FFFFFF" />
      <circle cx="184" cy="100" r="46" fill="#FFFFFF" />
      <circle cx="198" cy="92" r="38" fill="#01411C" />
      <polygon points={starPts(214, 78, 16, 6.5, 5, -60)} fill="#FFFFFF" />
    </svg>
  )),
  real('r_algeria', 'Algeria', 'Real! Split green and white with a red crescent and star in the center.', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect x="0" width="150" height="200" fill="#006233" />
      <rect x="150" width="150" height="200" fill="#FFFFFF" />
      <circle cx="150" cy="100" r="48" fill="#D21034" />
      <circle cx="163" cy="100" r="38" fill="#FFFFFF" />
      <polygon points={starPts(164, 100, 18, 7, 5, -90)} fill="#D21034" />
    </svg>
  )),
  real('r_tunisia', 'Tunisia', 'Real! White disc on red containing a red crescent and star.', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect width="300" height="200" fill="#E70013" />
      <circle cx="150" cy="100" r="50" fill="#FFFFFF" />
      <circle cx="146" cy="100" r="34" fill="#E70013" />
      <circle cx="154" cy="100" r="27" fill="#FFFFFF" />
      <polygon points={starPts(156, 100, 15, 6, 5, -72)} fill="#E70013" />
    </svg>
  )),
  real('r_maldives', 'Maldives', 'Real! Green rectangle framed in red with a clean white crescent.', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect width="300" height="200" fill="#D21034" />
      <rect x="46" y="42" width="208" height="116" fill="#007E3A" />
      <circle cx="158" cy="100" r="36" fill="#FFFFFF" />
      <circle cx="170" cy="100" r="32" fill="#007E3A" />
    </svg>
  )),
  real('r_chile', 'Chile', 'Real! Lone white star in a blue square beside white over red.', 'classic', cantonBi('#0039A6', '#FFFFFF', '#D52B1E', '#FFFFFF')),
  real('r_cuba', 'Cuba', 'Real! Five blue-and-white stripes with a white star on a red triangle.', 'classic', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      {Array.from({ length: 5 }).map((_, i) => (
        <rect key={i} y={i * 40} width="300" height="40.5" fill={i % 2 === 0 ? '#002A8F' : '#FFFFFF'} />
      ))}
      <polygon points="0,0 135,100 0,200" fill="#CF142B" />
      <polygon points={starPts(46, 100, 24, 9.5, 5, -90)} fill="#FFFFFF" />
    </svg>
  )),
  real('r_puerto_rico', 'Puerto Rico', 'Real! Color twin of Cuba: red-and-white stripes with a blue triangle!', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      {Array.from({ length: 5 }).map((_, i) => (
        <rect key={i} y={i * 40} width="300" height="40.5" fill={i % 2 === 0 ? '#ED0000' : '#FFFFFF'} />
      ))}
      <polygon points="0,0 135,100 0,200" fill="#0050F0" />
      <polygon points={starPts(46, 100, 24, 9.5, 5, -90)} fill="#FFFFFF" />
    </svg>
  )),
  real('r_panama', 'Panama', 'Real! Quartered white, red, and blue with two opposing stars.', 'classic', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect x="0" y="0" width="150" height="100" fill="#FFFFFF" />
      <rect x="150" y="0" width="150" height="100" fill="#DA121A" />
      <rect x="0" y="100" width="150" height="100" fill="#072357" />
      <rect x="150" y="100" width="150" height="100" fill="#FFFFFF" />
      <polygon points={starPts(75, 50, 24, 9.5, 5, -90)} fill="#072357" />
      <polygon points={starPts(225, 150, 24, 9.5, 5, -90)} fill="#DA121A" />
    </svg>
  )),
  real('r_dominican_rep', 'Dominican Republic', 'Real! Quartered blue and red separated by a bold white cross.', 'tricky', quarters('#002D62', '#CE1126', '#CE1126', '#002D62', '#FFFFFF', 30)),
  real('r_guyana', 'Guyana', 'Real! The famous “Golden Arrowhead” pointing across emerald green.', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect width="300" height="200" fill="#009E49" />
      <polygon points="0,0 300,100 0,200" fill="#FFFFFF" />
      <polygon points="0,12 266,100 0,188" fill="#FCD116" />
      <polygon points="0,0 140,100 0,200" fill="#000000" />
      <polygon points="0,15 120,100 0,185" fill="#CE1126" />
    </svg>
  )),
  real('r_dr_congo', 'DR Congo', 'Real! Sky blue crossed by a red-and-yellow diagonal sash with a star.', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect width="300" height="200" fill="#007FFF" />
      <line x1="0" y1="200" x2="300" y2="0" stroke="#F7D618" strokeWidth="52" />
      <line x1="0" y1="200" x2="300" y2="0" stroke="#CE1021" strokeWidth="34" />
      <polygon points={starPts(52, 48, 28, 11, 5, -90)} fill="#F7D618" />
    </svg>
  )),
  real('r_south_africa', 'South Africa', 'Real! Famous Y-shaped green pall uniting six bright colors.', 'classic', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect y="0" width="300" height="100" fill="#E03C31" />
      <rect y="100" width="300" height="100" fill="#001489" />
      <polygon points="0,0 132,100 0,200" fill="#FFB81C" />
      <polyline points="0,0 120,100 300,100" fill="none" stroke="#FFFFFF" strokeWidth="62" />
      <polyline points="0,200 120,100 300,100" fill="none" stroke="#FFFFFF" strokeWidth="62" />
      <polyline points="0,0 120,100 300,100" fill="none" stroke="#007749" strokeWidth="42" />
      <polyline points="0,200 120,100 300,100" fill="none" stroke="#007749" strokeWidth="42" />
      <polygon points="0,24 102,100 0,176" fill="#000000" />
    </svg>
  )),
  real('r_togo', 'Togo', 'Real! Five green-and-yellow stripes with a white star on a red canton.', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      {Array.from({ length: 5 }).map((_, i) => (
        <rect key={i} y={i * 40} width="300" height="40.5" fill={i % 2 === 0 ? '#006A4E' : '#FFCE00'} />
      ))}
      <rect x="0" y="0" width="120" height="120" fill="#D21034" />
      <polygon points={starPts(60, 60, 28, 11, 5, -90)} fill="#FFFFFF" />
    </svg>
  )),
  real('r_micronesia', 'Micronesia', 'Real! Four white stars arranged in a compass diamond on sky blue.', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect width="300" height="200" fill="#75B2DD" />
      {[[150, 48], [150, 152], [98, 100], [202, 100]].map(([cx, cy]) => (
        <polygon key={`${cx}-${cy}`} points={starPts(cx, cy, 20, 8, 5, -90)} fill="#FFFFFF" />
      ))}
    </svg>
  )),
  real('r_tonga', 'Tonga', 'Real! Bold red flag with a red cross inside a white canton.', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect width="300" height="200" fill="#C10000" />
      <rect x="0" y="0" width="126" height="100" fill="#FFFFFF" />
      <rect x="52" y="16" width="22" height="68" fill="#C10000" />
      <rect x="29" y="39" width="68" height="22" fill="#C10000" />
    </svg>
  )),
  real('r_samoa', 'Samoa', 'Real! Southern Cross constellation glowing inside a navy canton.', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect width="300" height="200" fill="#CE1126" />
      <rect x="0" y="0" width="150" height="100" fill="#002B7F" />
      {[[75, 22, 11], [75, 78, 12], [46, 46, 10], [102, 42, 9], [86, 58, 6]].map(([cx, cy, r], i) => (
        <polygon key={i} points={starPts(cx, cy, r, r * 0.4, 5, -90)} fill="#FFFFFF" />
      ))}
    </svg>
  )),
  real('r_north_macedonia', 'North Macedonia', 'Real! Eight golden sun rays bursting from a glowing solar disc.', 'classic', raysFlag('#D20000', '#FFE600', '#FFE600')),
  real('r_congo_rep', 'Republic of the Congo', 'Real! Clean diagonal split of green, yellow, and red.', 'tricky', diagFlag('#009543', '#DC241F', '#FBDE4A')),
  real('r_antigua', 'Antigua & Barbuda', 'Real! Dramatic V-shape showing rising sun over sea, sand, and night sky.', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect width="300" height="200" fill="#CE1126" />
      <polygon points="0,0 300,0 150,200" fill="#000000" />
      <polygon points="62,82 238,82 150,200" fill="#0072C6" />
      <polygon points="102,135 198,135 150,200" fill="#FFFFFF" />
      <circle cx="150" cy="82" r="34" fill="#FCD116" />
    </svg>
  )),
  real('r_solomon_islands', 'Solomon Islands', 'Real! Diagonal gold stripe separating five white stars and green land.', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <polygon points="0,0 300,0 0,200" fill="#0051BA" />
      <polygon points="300,0 300,200 0,200" fill="#215B33" />
      <line x1="0" y1="200" x2="300" y2="0" stroke="#FCD116" strokeWidth="22" />
      {[[30, 28], [76, 28], [53, 52], [30, 76], [76, 76]].map(([cx, cy], i) => (
        <polygon key={i} points={starPts(cx, cy, 12, 4.8, 5, -90)} fill="#FFFFFF" />
      ))}
    </svg>
  )),
  real('r_greenland', 'Greenland', 'Real! One of the coolest geometric flags: counterchanged red & white disc.', 'classic', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect y="0" width="300" height="100" fill="#FFFFFF" />
      <rect y="100" width="300" height="100" fill="#D00C33" />
      <circle cx="122" cy="100" r="62" fill="#D00C33" />
      <clipPath id="gl_bot"><rect y="100" width="300" height="100" /></clipPath>
      <circle cx="122" cy="100" r="62" fill="#FFFFFF" clipPath="url(#gl_bot)" />
    </svg>
  )),
  real('r_faroe', 'Faroe Islands', 'Real! White field with a blue-outlined red Nordic cross.', 'tricky', nordic('#FFFFFF', '#005EB8', '#ED2939')),
  real('r_aland', 'Åland Islands', 'Real! Blue field with a yellow-outlined red Nordic cross.', 'tricky', nordic('#0053A5', '#FFCE00', '#D21034')),
  real('r_namibia', 'Namibia', 'Real! Bold red diagonal sash with a golden sun in the blue corner.', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <polygon points="0,0 300,0 0,200" fill="#003580" />
      <polygon points="300,0 300,200 0,200" fill="#009543" />
      <line x1="0" y1="200" x2="300" y2="0" stroke="#FFFFFF" strokeWidth="66" />
      <line x1="0" y1="200" x2="300" y2="0" stroke="#D21034" strokeWidth="44" />
      <circle cx="58" cy="52" r="24" fill="#FFCE00" />
    </svg>
  )),
  real('r_timor_leste', 'Timor-Leste', 'Real! Double yellow-and-black hoist triangles with a white star on red.', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect width="300" height="200" fill="#DC241F" />
      <polygon points="0,0 164,100 0,200" fill="#FFC726" />
      <polygon points="0,0 108,100 0,200" fill="#000000" />
      <polygon points={starPts(38, 100, 26, 10, 5, -72)} fill="#FFFFFF" />
    </svg>
  )),
  real('r_comoros', 'Comoros', 'Real! Four bright stripes plus a green triangle with crescent and 4 stars.', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect y="0" width="300" height="50" fill="#FFC61E" />
      <rect y="50" width="300" height="50" fill="#FFFFFF" />
      <rect y="100" width="300" height="50" fill="#CE1126" />
      <rect y="150" width="300" height="50" fill="#3A75C4" />
      <polygon points="0,0 132,100 0,200" fill="#3D8E33" />
      <circle cx="48" cy="100" r="30" fill="#FFFFFF" />
      <circle cx="59" cy="100" r="26" fill="#3D8E33" />
      {[78, 92, 106, 120].map((y) => (
        <polygon key={y} points={starPts(68, y, 5, 2, 5, -90)} fill="#FFFFFF" />
      ))}
    </svg>
  )),
  real('r_bosnia', 'Bosnia & Herzegovina', 'Real! Gold right triangle with diagonal white stars across navy blue.', 'classic', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect width="300" height="200" fill="#002395" />
      <polygon points="82,0 248,0 248,200" fill="#FECB00" />
      {Array.from({ length: 7 }).map((_, i) => (
        <polygon key={i} points={starPts(54 + i * 24, 14 + i * 28, 12, 4.8, 5, -90)} fill="#FFFFFF" />
      ))}
    </svg>
  )),
  real('r_liechtenstein', 'Liechtenstein', 'Real! Blue over Red horizontal bands — twin of Haiti (with a tiny crown).', 'tricky', hBi('#002B7F', '#CE1126')),
  real('r_haiti_civil', 'Haiti (Civil)', 'Real! Blue over Red horizontal bicolor used as Haiti’s civil flag.', 'tricky', hBi('#00209F', '#D21034')),
  real('r_sint_maarten', 'Sint Maarten', 'Real! Red over Blue with a white triangle at the flagpole (simplified)!', 'tricky', hoistTriBi('#FFFFFF', '#CF142B', '#0038A8')),
  real('r_burundi_style', 'Saint Kitts & Nevis', 'Real! Green and red corners split by a gold-edged black sash with 2 stars.', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <polygon points="0,0 300,0 0,200" fill="#009E49" />
      <polygon points="300,0 300,200 0,200" fill="#CE1126" />
      <line x1="0" y1="200" x2="300" y2="0" stroke="#FCD116" strokeWidth="64" />
      <line x1="0" y1="200" x2="300" y2="0" stroke="#000000" strokeWidth="46" />
      <polygon points={starPts(105, 130, 18, 7, 5, -90)} fill="#FFFFFF" />
      <polygon points={starPts(195, 70, 18, 7, 5, -90)} fill="#FFFFFF" />
    </svg>
  )),
  real('r_mauritania', 'Mauritania', 'Real! Deep green with red bars, golden crescent, and golden star.', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect width="300" height="200" fill="#006233" />
      <rect y="0" width="300" height="28" fill="#CD2A3E" />
      <rect y="172" width="300" height="28" fill="#CD2A3E" />
      <circle cx="150" cy="94" r="44" fill="#FFC400" />
      <circle cx="150" cy="78" r="40" fill="#006233" />
      <polygon points={starPts(150, 74, 18, 7, 5, -90)} fill="#FFC400" />
    </svg>
  )),
  real('r_djibouti', 'Djibouti', 'Real! Sky blue and green with a red star inside a white triangle.', 'tricky', hoistTriBi('#FFFFFF', '#6AB2E7', '#12AD2B', '#D7141A')),
  real('r_sao_tome', 'São Tomé & Príncipe', 'Real! Green-yellow-green stripes, red triangle, and two black stars.', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect y="0" width="300" height="58" fill="#12AD2B" />
      <rect y="58" width="300" height="84" fill="#FFCE00" />
      <rect y="142" width="300" height="58" fill="#12AD2B" />
      <polygon points="0,0 100,100 0,200" fill="#D21034" />
      <polygon points={starPts(164, 100, 18, 7, 5, -90)} fill="#000000" />
      <polygon points={starPts(228, 100, 18, 7, 5, -90)} fill="#000000" />
    </svg>
  )),
  real('r_central_african', 'Central African Republic', 'Real! Four horizontal stripes crossed down the middle by a red bar!', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect y="0" width="300" height="50" fill="#003082" />
      <rect y="50" width="300" height="50" fill="#FFFFFF" />
      <rect y="100" width="300" height="50" fill="#289728" />
      <rect y="150" width="300" height="50" fill="#FFCE00" />
      <rect x="128" y="0" width="44" height="200" fill="#D21034" />
      <polygon points={starPts(38, 25, 16, 6.5, 5, -90)} fill="#FFCE00" />
    </svg>
  )),
  real('r_curacao', 'Curaçao', 'Real! Deep blue, sunny yellow bar, and two white stars in the sky.', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect width="300" height="200" fill="#002B7F" />
      <rect y="128" width="300" height="26" fill="#F9E814" />
      <polygon points={starPts(46, 46, 16, 6.5, 5, -90)} fill="#FFFFFF" />
      <polygon points={starPts(86, 82, 22, 9, 5, -90)} fill="#FFFFFF" />
    </svg>
  )),
  real('r_aruba', 'Aruba', 'Real! Sky blue with twin narrow yellow bars and a red four-point star.', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect width="300" height="200" fill="#418FDE" />
      <rect y="132" width="300" height="11" fill="#FFD100" />
      <rect y="154" width="300" height="11" fill="#FFD100" />
      <polygon points={starPts(44, 44, 24, 7, 4, -90)} fill="#EF3340" stroke="#FFFFFF" strokeWidth="3" />
    </svg>
  )),
  real('r_honduras', 'Honduras', 'Real! Turquoise-white-turquoise with five stars arranged like an X.', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect y="0" width="300" height="66.67" fill="#00BCE4" />
      <rect y="66.67" width="300" height="66.67" fill="#FFFFFF" />
      <rect y="133.33" width="300" height="66.67" fill="#00BCE4" />
      {[[150, 100], [116, 84], [184, 84], [116, 116], [184, 116]].map(([cx, cy], i) => (
        <polygon key={i} points={starPts(cx, cy, 9, 3.6, 5, -90)} fill="#00BCE4" />
      ))}
    </svg>
  )),
  real('r_pan_yellow', 'Ecuador (Civil)', 'Real! Double-width yellow band over equal blue and red bands.', 'tricky', hBands([{ color: '#FFD100', weight: 2 }, { color: '#0033A0', weight: 1 }, { color: '#EF3340', weight: 1 }])),
  real('r_brazil_simple', 'Brazil (Geometric)', 'Real! Emerald green field with a bold golden diamond and starry blue globe.', 'classic', diamondFlag('#009B3A', '#FEDF00', '#002776')),
  real('r_argentina_simple', 'Argentina (Civil)', 'Real! Sky blue, pure white, and sky blue stripes.', 'classic', hTri('#74ACDF', '#FFFFFF', '#74ACDF')),
  real('r_guatemala_simple', 'Guatemala (Civil)', 'Real! Vertical sky blue, white, and sky blue stripes.', 'tricky', vTri('#4997D0', '#FFFFFF', '#4997D0')),
  real('r_libya_1977', 'Historical Libya (1977–2011)', 'Real! From 1977 to 2011, Libya flew the world’s only solid plain green flag!', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect width="300" height="200" fill="#239E46" />
    </svg>
  )),

  // ==================== 95 VERIFIED FAKE FLAGS (NO REAL COUNTRY MATCHES!) ====================
  fake('f_01', 'Magenta Tricolor', 'Fake! No sovereign country flies a bright magenta, white, and indigo tricolor.', 'classic', hTri('#DB2777', '#FFFFFF', '#312E81')),
  fake('f_02', 'Teal Nordic Cross', 'Fake! No Nordic nation uses a bright pink cross over teal.', 'classic', nordic('#0D9488', '#F472B6')),
  fake('f_03', 'Cyan & Violet Bicolor', 'Fake! No nation pairs electric cyan over royal violet.', 'classic', hBi('#06B6D4', '#6D28D9')),
  fake('f_04', 'Brown & Pink Stripes', 'Fake! No sovereign flag uses chocolate brown and bubble-gum pink.', 'classic', vTri('#78350F', '#FFFFFF', '#EC4899')),
  fake('f_05', 'Lime Cross on Navy', 'Fake! Real Nordic crosses never use neon lime green.', 'classic', nordic('#1E3A8A', '#84CC16', '#FFFFFF')),
  fake('f_06', 'Swapped Italy', 'Fake! Italy is Green–White–Red — never Red–Green–White!', 'tricky', vTri('#CE2B37', '#009246', '#FFFFFF')),
  fake('f_07', 'Swapped Belgium', 'Fake! Belgium is Black–Yellow–Red — never Red–Black–Yellow!', 'tricky', vTri('#ED2939', '#000000', '#FAE042')),
  fake('f_08', 'Swapped Netherlands', 'Fake! Netherlands is Red–White–Blue — never Blue–Red–White!', 'tricky', hTri('#21468B', '#AE1C28', '#FFFFFF')),
  fake('f_09', 'Swapped Hungary', 'Fake! Hungary is Red–White–Green — never Green–Red–White!', 'tricky', hTri('#436F4D', '#CD2A3E', '#FFFFFF')),
  fake('f_10', 'Shadow Purple Nordic', 'Fake! No Nordic nation uses a purple cross outlined in white on black.', 'tricky', nordic('#18181B', '#FFFFFF', '#A855F7')),
  fake('f_11', 'Green Sweden', 'Fake! Sweden’s Nordic cross is blue & gold — never green & gold!', 'tricky', nordic('#15803D', '#FECC00')),
  fake('f_12', 'Pink & Black Check', 'Fake! This neon magenta and black checkered flag belongs to no nation.', 'classic', quarters('#EC4899', '#111827', '#111827', '#EC4899')),
  fake('f_13', 'Inverted Scotland', 'Fake! Real Scotland is a white diagonal cross on blue — not yellow on purple!', 'tricky', saltire('#581C87', '#FACC15', undefined, 40)),
  fake('f_14', 'Black & Orange Saltire', 'Fake! No country flies a glowing orange X across pitch black.', 'classic', saltire('#09090B', '#F97316', undefined, 38)),
  fake('f_15', 'Slate Gray Banner', 'Fake! Slate gray is practically absent from sovereign national flags.', 'classic', hTri('#64748B', '#CBD5E1', '#0F172A')),
  fake('f_16', 'Purple Target Ring', 'Fake! Fictional emblem — no country uses a glowing cyan ring on purple.', 'classic', ringFlag('#4C1D95', '#22D3EE', 54, 18)),
  fake('f_17', 'Orange Disc on Teal', 'Fake! Real Japan & Palau never use bright orange on deep teal.', 'classic', discFlag('#0F766E', '#FB923C', 150, 56)),
  fake('f_18', 'Neon Lime Star', 'Fake! No country uses a hot-pink field with a neon lime star.', 'classic', starFlag('#DB2777', '#A3E635', 5, 56)),
  fake('f_19', 'Swapped Latvia', 'Fake! Latvia is Maroon–White–Maroon — never Maroon–Black–Maroon!', 'tricky', hBands([{ color: '#9E3039', weight: 2 }, { color: '#000000', weight: 1 }, { color: '#9E3039', weight: 2 }])),
  fake('f_20', 'Inverted England', 'Fake! England is a red cross on white — never a white cross on black!', 'tricky', centeredCross('#09090B', '#FFFFFF', undefined, 42)),
  fake('f_21', 'Gold & Purple Diamond', 'Fake! No nation uses a gold diamond over deep royal purple.', 'classic', diamondFlag('#5B21B6', '#FACC15', '#EC4899')),
  fake('f_22', 'Fake Brazil', 'Fake! Real Brazil has a GREEN field — never sky blue and hot orange!', 'tricky', diamondFlag('#0284C7', '#F97316', '#111827')),
  fake('f_23', 'Mint & Coral Bicolor', 'Fake! Looks like a summer smoothie menu, not a real country.', 'classic', vBi('#6EE7B7', '#FB7185')),
  fake('f_24', 'Inverted Finland', 'Fake! Real Finland is a blue cross on white — never green on yellow!', 'tricky', nordic('#FACC15', '#16A34A')),
  fake('f_25', 'Purple & Gold Austria', 'Fake! Austria is Red–White–Red — no country flies Purple–Gold–Purple!', 'classic', hTri('#6D28D9', '#FACC15', '#6D28D9')),
  fake('f_26', 'Coral Hoist Triangle', 'Fake! No country uses a bright orange triangle over teal and lavender.', 'classic', hoistTriBi('#F97316', '#14B8A6', '#C084FC')),
  fake('f_27', 'Diagonal Peach Split', 'Fake! Pastel peach and slate navy diagonal split is purely fictional.', 'classic', diagFlag('#FDA4AF', '#0F172A', '#38BDF8')),
  fake('f_28', 'Fake Switzerland (Blue)', 'Fake! Real Switzerland’s cross is white on RED — never white on purple!', 'tricky', centeredCross('#7C3AED', '#FFFFFF', undefined, 44)),
  fake('f_29', 'Fake Greece (Orange)', 'Fake! Greece is blue & white — never orange & black!', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      {Array.from({ length: 9 }).map((_, i) => (
        <rect key={i} x="0" y={(i * 200) / 9} width="300" height={200 / 9 + 0.5} fill={i % 2 === 0 ? '#F97316' : '#18181B'} />
      ))}
      <rect x="0" y="0" width="112" height="111.5" fill="#F97316" />
      <rect x="45" y="0" width="22" height="111.5" fill="#FFFFFF" />
      <rect x="0" y="45" width="112" height="22" fill="#FFFFFF" />
    </svg>
  )),
  fake('f_30', 'Fake Türkiye (Blue)', 'Fake! Türkiye is white crescent & star on RED — never on navy blue!', 'tricky', crescentStar('#1E3A8A', '#FACC15', 124, 52)),
  fake('f_31', 'Lavender Vertical', 'Fake! No sovereign country uses lavender, cream, and brown vertical bars.', 'classic', vTri('#A78BFA', '#FEF3C7', '#78350F')),
  fake('f_32', 'Fake Nigeria (Blue)', 'Fake! Nigeria is Green–White–Green — never Orange–White–Orange!', 'tricky', vTri('#F97316', '#FFFFFF', '#F97316')),
  fake('f_33', 'Fake Peru (Green/Black)', 'Fake! Peru is Red–White–Red — never Purple–White–Purple!', 'tricky', vTri('#7E22CE', '#FFFFFF', '#7E22CE')),
  fake('f_34', 'Fake Somalia', 'Fake! Somalia has a white star on light blue — never a black star on yellow!', 'tricky', starFlag('#FACC15', '#111827', 5, 52)),
  fake('f_35', 'Fake Greenland', 'Fake! Greenland is red & white — never cyan & orange!', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect y="0" width="300" height="100" fill="#22D3EE" />
      <rect y="100" width="300" height="100" fill="#F97316" />
      <circle cx="122" cy="100" r="62" fill="#F97316" />
      <clipPath id="fgl_bot"><rect y="100" width="300" height="100" /></clipPath>
      <circle cx="122" cy="100" r="62" fill="#22D3EE" clipPath="url(#fgl_bot)" />
    </svg>
  )),
  fake('f_36', 'Neon Concentric Frame', 'Fake! Concentric pink, yellow, and cyan rectangles belong to no country.', 'classic', stripeFrame('#EC4899', '#FDE047', '#0891B2')),
  fake('f_37', 'Black & Magenta Rays', 'Fake! Fictional burst flag — North Macedonia is red & gold, never magenta!', 'classic', raysFlag('#18181B', '#E879F9', '#22D3EE')),
  fake('f_38', 'Fake Qatar (Blue)', 'Fake! Qatar is maroon & white — never sky blue & pink zigzags!', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect width="300" height="200" fill="#0284C7" />
      <polygon
        points={`0,0 82,0 ${Array.from({ length: 9 })
          .map((_, i) => `108,${((i + 0.5) * 200) / 9} 82,${((i + 1) * 200) / 9}`)
          .join(' ')} 0,200`}
        fill="#F472B6"
      />
    </svg>
  )),
  fake('f_39', 'Fake Seychelles (Neon)', 'Fake! Real Seychelles uses blue, yellow, red, white, green — never purple & neon!', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <polygon points="0,200 0,0 100,0" fill="#581C87" />
      <polygon points="0,200 100,0 200,0" fill="#EC4899" />
      <polygon points="0,200 200,0 300,0 300,66.7" fill="#A3E635" />
      <polygon points="0,200 300,66.7 300,133.3" fill="#FFFFFF" />
      <polygon points="0,200 300,133.3 300,200" fill="#06B6D4" />
    </svg>
  )),
  fake('f_40', 'Fake Saint Lucia', 'Fake! Real Saint Lucia has black, white & gold triangles on sky blue — not pink & gray!', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect width="300" height="200" fill="#64748B" />
      <polygon points="150,24 224,176 76,176" fill="#FFFFFF" />
      <polygon points="150,48 208,176 92,176" fill="#EC4899" />
      <polygon points="150,104 224,176 76,176" fill="#22D3EE" />
    </svg>
  )),
  fake('f_41', 'Fake Tanzania', 'Fake! Real Tanzania is green, yellow, black, and blue — not brown, pink, and teal!', 'tricky', diagFlag('#78350F', '#0D9488', '#F472B6', '#18181B')),
  fake('f_42', 'Fake Trinidad (Blue)', 'Fake! Real Trinidad & Tobago is a black-and-white diagonal sash on red — never blue!', 'tricky', diagTLBR('#0284C7', '#0284C7', '#FACC15', '#6D28D9')),
  fake('f_43', 'Fake Botswana', 'Fake! Real Botswana is light blue, white, and black — never green and pink!', 'tricky', hBands([{ color: '#22C55E', weight: 4 }, { color: '#FFFFFF', weight: 1 }, { color: '#EC4899', weight: 3 }, { color: '#FFFFFF', weight: 1 }, { color: '#22C55E', weight: 4 }])),
  fake('f_44', 'Fake Benin', 'Fake! Real Benin is green vertical + yellow/red — never purple vertical + teal/pink!', 'tricky', hoistBarBi('#6B21A8', '#2DD4BF', '#F472B6')),
  fake('f_45', 'Fake Madagascar', 'Fake! Real Madagascar has a WHITE hoist bar — never a black hoist bar with purple/yellow!', 'tricky', hoistBarBi('#09090B', '#A855F7', '#FACC15')),
  fake('f_46', 'Fake Czechia', 'Fake! Real Czechia is blue triangle with white/red — never purple triangle with orange/green!', 'tricky', hoistTriBi('#7C3AED', '#F97316', '#22C55E')),
  fake('f_47', 'Fake Cuba', 'Fake! Real Cuba has blue-and-white stripes with a red triangle — never purple & yellow!', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      {Array.from({ length: 5 }).map((_, i) => (
        <rect key={i} y={i * 40} width="300" height="40.5" fill={i % 2 === 0 ? '#7E22CE' : '#FDE047'} />
      ))}
      <polygon points="0,0 135,100 0,200" fill="#111827" />
      <polygon points={starPts(46, 100, 24, 9.5, 5, -90)} fill="#EC4899" />
    </svg>
  )),
  fake('f_48', 'Fake Panama', 'Fake! Fictional quartered teal & brown flag with lime stars.', 'classic', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect x="0" y="0" width="150" height="100" fill="#FFFFFF" />
      <rect x="150" y="0" width="150" height="100" fill="#0D9488" />
      <rect x="0" y="100" width="150" height="100" fill="#78350F" />
      <rect x="150" y="100" width="150" height="100" fill="#FFFFFF" />
      <polygon points={starPts(75, 50, 24, 9.5, 5, -90)} fill="#A3E635" />
      <polygon points={starPts(225, 150, 24, 9.5, 5, -90)} fill="#EC4899" />
    </svg>
  )),
  fake('f_49', 'Fake Chile', 'Fake! Real Chile is blue canton, white over red — never teal canton, yellow over pink!', 'tricky', cantonBi('#0E7490', '#FEF08A', '#F43F5E', '#FFFFFF')),
  fake('f_50', 'Purple & Gold V-Split', 'Fake! No country uses this purple, gold, and cyan vertical-and-horizontal split.', 'classic', vBiDisc('#6D28D9', '#0891B2', '#FACC15')),
  fake('f_51', 'Coffee & Cream Stripes', 'Fake! Looks like a café logo — not a sovereign national flag.', 'classic', hTri('#451A03', '#FEF3C7', '#92400E')),
  fake('f_52', 'Pink Cross on Indigo', 'Fake! No independent nation uses a pink cross on deep indigo.', 'classic', centeredCross('#312E81', '#F472B6', '#FFFFFF', 46)),
  fake('f_53', 'Black-Pink-Cyan', 'Fake! Bold cyberpunk colors, zero real nations use this tricolor.', 'classic', hTri('#09090B', '#EC4899', '#06B6D4')),
  fake('f_54', 'Cyan-Lime-White', 'Fake! No country flies vertical cyan, neon lime, and white.', 'classic', vTri('#06B6D4', '#84CC16', '#FFFFFF')),
  fake('f_55', 'Gray-Orange-Black', 'Fake! Looks like a racing jersey, not a real national flag.', 'classic', hTri('#64748B', '#F97316', '#09090B')),
  fake('f_56', 'Violet-Yellow-Teal', 'Fake! No country pairs violet, yellow, and teal horizontally.', 'classic', hTri('#7C3AED', '#FACC15', '#0D9488')),
  fake('f_57', 'Coral-White-Slate', 'Fake! Fictional muted pastel tricolor.', 'classic', vTri('#FB7185', '#FFFFFF', '#475569')),
  fake('f_58', 'Fake Ghana (Neon)', 'Fake! Ghana is Red–Gold–Green with a BLACK star — never magenta & cyan!', 'tricky', hTriStar('#9333EA', '#22D3EE', '#F472B6', '#FFFFFF', 26)),
  fake('f_59', 'Fake Cameroon (Teal)', 'Fake! Cameroon is Green–Red–Yellow — never Teal–Brown–Pink!', 'tricky', vTriStar('#0F766E', '#78350F', '#F472B6', '#FACC15', 24)),
  fake('f_60', 'Fake Laos', 'Fake! Real Laos has red bars and blue center with a white moon — never green & orange!', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect y="0" width="300" height="50" fill="#EA580C" />
      <rect y="50" width="300" height="100" fill="#4C1D95" />
      <rect y="150" width="300" height="50" fill="#EA580C" />
      <circle cx="150" cy="100" r="38" fill="#A3E635" />
    </svg>
  )),
  fake('f_61', 'Fake Niger', 'Fake! Real Niger is orange, white, green — never purple, gray, teal!', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect y="0" width="300" height="66.67" fill="#7E22CE" />
      <rect y="66.67" width="300" height="66.67" fill="#CBD5E1" />
      <rect y="133.33" width="300" height="66.67" fill="#0D9488" />
      <circle cx="150" cy="100" r="24" fill="#F43F5E" />
    </svg>
  )),
  fake('f_62', 'Fake Myanmar', 'Fake! Myanmar is yellow, green, red — never pink, blue, orange!', 'tricky', hTriStar('#F472B6', '#0284C7', '#F97316', '#111827', 52)),
  fake('f_63', 'Fake Bahrain (Green)', 'Fake! Real Bahrain is crimson red & white — never lime & purple zigzags!', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect width="300" height="200" fill="#6D28D9" />
      <polygon
        points={`0,0 75,0 ${Array.from({ length: 5 })
          .map((_, i) => `120,${((i + 0.5) * 200) / 5} 75,${((i + 1) * 200) / 5}`)
          .join(' ')} 0,200`}
        fill="#A3E635"
      />
    </svg>
  )),
  fake('f_64', 'Fake Thailand (Swap)', 'Fake! Thailand is Red–White–Blue(2)–White–Red — never Purple–Gold–Black!', 'tricky', hBands([{ color: '#7E22CE', weight: 1 }, { color: '#FACC15', weight: 1 }, { color: '#111827', weight: 2 }, { color: '#FACC15', weight: 1 }, { color: '#7E22CE', weight: 1 }])),
  fake('f_65', 'Double Ring Banner', 'Fake! Fictional target flag — no nation flies concentric teal rings on brown.', 'classic', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect width="300" height="200" fill="#451A03" />
      <circle cx="150" cy="100" r="68" fill="none" stroke="#2DD4BF" strokeWidth="14" />
      <circle cx="150" cy="100" r="34" fill="none" stroke="#F472B6" strokeWidth="14" />
    </svg>
  )),
  fake('f_66', 'Mint Diamond Flag', 'Fake! Mint green with a magenta diamond belongs to no country.', 'classic', diamondFlag('#34D399', '#DB2777', '#FFFFFF')),
  fake('f_67', 'Fake Maldives', 'Fake! Real Maldives is green inside red with white crescent — not purple & gold!', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect width="300" height="200" fill="#581C87" />
      <rect x="46" y="42" width="208" height="116" fill="#0D9488" />
      <circle cx="158" cy="100" r="36" fill="#FDE047" />
      <circle cx="170" cy="100" r="32" fill="#0D9488" />
    </svg>
  )),
  fake('f_68', 'Fake Iceland', 'Fake! Real Iceland is a red-and-white cross on blue — never a black-and-pink cross!', 'tricky', nordic('#FACC15', '#18181B', '#EC4899')),
  fake('f_69', 'Fake Norway', 'Fake! Real Norway is blue-and-white cross on red — never cyan-and-yellow on gray!', 'tricky', nordic('#475569', '#FDE047', '#06B6D4')),
  fake('f_70', 'Seven-Point Cyan Star', 'Fake! No country uses a bright cyan 7-point star over deep maroon.', 'classic', starFlag('#4C0519', '#22D3EE', 7, 56)),
  fake('f_71', 'Eight-Point Rose Star', 'Fake! Fictional emblem — bright pink 8-point star on charcoal gray.', 'classic', starFlag('#334155', '#FB7185', 8, 56, 0)),
  fake('f_72', 'Vertical Black-Pink', 'Fake! A sharp black and hot-pink vertical bicolor is purely fictional.', 'classic', vBi('#09090B', '#EC4899')),
  fake('f_73', 'Vertical Gold-Purple', 'Fake! No sovereign country flies plain gold and purple vertical halves.', 'classic', vBi('#EAB308', '#6D28D9')),
  fake('f_74', 'Horizontal Lime-Slate', 'Fake! No country uses neon lime over slate gray.', 'classic', hBi('#84CC16', '#475569')),
  fake('f_75', 'Horizontal Pink-Navy', 'Fake! Fictional flag pairing pastel pink over midnight navy.', 'classic', hBi('#F9A8D4', '#0F172A')),
  fake('f_76', 'Brown Hoist Stripe', 'Fake! No real flag uses a brown hoist bar next to cyan and white.', 'classic', hoistBarBi('#78350F', '#22D3EE', '#FFFFFF')),
  fake('f_77', 'Fake Jordan', 'Fake! Jordan is black-white-green with a red triangle — not gray-pink-teal!', 'tricky', hoistTriTri('#EA580C', '#64748B', '#F9A8D4', '#0D9488', '#FFFFFF')),
  fake('f_78', 'Fake Sudan', 'Fake! Sudan is red-white-black with a green triangle — never violet & orange!', 'tricky', hoistTriTri('#A855F7', '#F97316', '#FFFFFF', '#0891B2')),
  fake('f_79', 'Fake UAE', 'Fake! Real UAE is red vertical + green/white/black — never pink/purple/teal!', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect x="0" y="0" width="76" height="200" fill="#EC4899" />
      <rect x="76" y="0" width="224" height="66.67" fill="#581C87" />
      <rect x="76" y="66.67" width="224" height="66.67" fill="#FFFFFF" />
      <rect x="76" y="133.33" width="224" height="66.67" fill="#0D9488" />
    </svg>
  )),
  fake('f_80', 'Fake Guyana', 'Fake! Real Guyana is green/gold/red/black — never purple/cyan/orange!', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect width="300" height="200" fill="#4C1D95" />
      <polygon points="0,0 300,100 0,200" fill="#FFFFFF" />
      <polygon points="0,12 266,100 0,188" fill="#22D3EE" />
      <polygon points="0,0 140,100 0,200" fill="#18181B" />
      <polygon points="0,15 120,100 0,185" fill="#F97316" />
    </svg>
  )),
  fake('f_81', 'Fake DR Congo', 'Fake! Real DR Congo is sky blue with red/yellow sash — never pink & teal!', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect width="300" height="200" fill="#0D9488" />
      <line x1="0" y1="200" x2="300" y2="0" stroke="#F472B6" strokeWidth="52" />
      <line x1="0" y1="200" x2="300" y2="0" stroke="#18181B" strokeWidth="34" />
      <polygon points={starPts(52, 48, 28, 11, 5, -90)} fill="#FDE047" />
    </svg>
  )),
  fake('f_82', 'Fake Mauritius', 'Fake! Real Mauritius is Red/Blue/Yellow/Green — never Pink/Gray/Purple/Cyan!', 'tricky', hBands([{ color: '#EC4899', weight: 1 }, { color: '#64748B', weight: 1 }, { color: '#7C3AED', weight: 1 }, { color: '#22D3EE', weight: 1 }])),
  fake('f_83', 'Fake Togo', 'Fake! Real Togo is green/yellow stripes with red canton — never navy/pink!', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      {Array.from({ length: 5 }).map((_, i) => (
        <rect key={i} y={i * 40} width="300" height="40.5" fill={i % 2 === 0 ? '#1E3A8A' : '#F472B6'} />
      ))}
      <rect x="0" y="0" width="120" height="120" fill="#84CC16" />
      <polygon points={starPts(60, 60, 28, 11, 5, -90)} fill="#111827" />
    </svg>
  )),
  fake('f_84', 'Fake Tonga', 'Fake! Real Tonga is a red cross in white canton on red — not orange cross on purple!', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect width="300" height="200" fill="#6B21A8" />
      <rect x="0" y="0" width="126" height="100" fill="#FEF08A" />
      <rect x="52" y="16" width="22" height="68" fill="#F97316" />
      <rect x="29" y="39" width="68" height="22" fill="#F97316" />
    </svg>
  )),
  fake('f_85', 'Fake Micronesia', 'Fake! Micronesia has 4 white stars on sky blue — never 4 pink stars on black!', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect width="300" height="200" fill="#18181B" />
      {[[150, 48], [150, 152], [98, 100], [202, 100]].map(([cx, cy]) => (
        <polygon key={`${cx}-${cy}`} points={starPts(cx, cy, 20, 8, 5, -90)} fill="#F472B6" />
      ))}
    </svg>
  )),
  fake('f_86', 'Fake Morocco', 'Fake! Morocco is a green star outline on red — never a cyan outline on yellow!', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect width="300" height="200" fill="#FDE047" />
      <polygon points={starPts(150, 100, 52, 20, 5, -90)} fill="none" stroke="#0891B2" strokeWidth="9" />
    </svg>
  )),
  fake('f_87', 'Fake Aruba', 'Fake! Real Aruba is sky blue with yellow bars & red star — never brown & lime!', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect width="300" height="200" fill="#78350F" />
      <rect y="132" width="300" height="11" fill="#A3E635" />
      <rect y="154" width="300" height="11" fill="#A3E635" />
      <polygon points={starPts(44, 44, 24, 7, 4, -90)} fill="#EC4899" stroke="#FFFFFF" strokeWidth="3" />
    </svg>
  )),
  fake('f_88', 'Fake Curaçao', 'Fake! Real Curaçao is navy blue with yellow stripe — never magenta & gray!', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect width="300" height="200" fill="#BE185D" />
      <rect y="128" width="300" height="26" fill="#CBD5E1" />
      <polygon points={starPts(46, 46, 16, 6.5, 5, -90)} fill="#FDE047" />
      <polygon points={starPts(86, 82, 22, 9, 5, -90)} fill="#FDE047" />
    </svg>
  )),
  fake('f_89', 'Fake Suriname', 'Fake! Suriname is green/white/red with a gold star — never purple/teal/orange!', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect y="0" width="300" height="40" fill="#581C87" />
      <rect y="40" width="300" height="20" fill="#FFFFFF" />
      <rect y="60" width="300" height="80" fill="#0D9488" />
      <rect y="140" width="300" height="20" fill="#FFFFFF" />
      <rect y="160" width="300" height="40" fill="#581C87" />
      <polygon points={starPts(150, 100, 34, 13, 5, -90)} fill="#F97316" />
    </svg>
  )),
  fake('f_90', 'Solid Neon Pink Flag', 'Fake! Only Libya (1977–2011) flew a plain solid green flag — never neon pink!', 'classic', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect width="300" height="200" fill="#EC4899" />
    </svg>
  )),
  fake('f_91', 'Fake Dominican Republic', 'Fake! Real Dominican Republic is blue/red with white cross — never brown/cyan!', 'tricky', quarters('#78350F', '#06B6D4', '#06B6D4', '#78350F', '#FDE047', 30)),
  fake('f_92', 'Fake Antigua', 'Fake! Real Antigua has black, blue, white, red & sun — never pink & teal!', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect width="300" height="200" fill="#0D9488" />
      <polygon points="0,0 300,0 150,200" fill="#4C1D95" />
      <polygon points="62,82 238,82 150,200" fill="#EC4899" />
      <polygon points="102,135 198,135 150,200" fill="#FDE047" />
      <circle cx="150" cy="82" r="34" fill="#FFFFFF" />
    </svg>
  )),
  fake('f_93', 'Fake Honduras', 'Fake! Real Honduras is sky blue & white — never purple & yellow!', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect y="0" width="300" height="66.67" fill="#7C3AED" />
      <rect y="66.67" width="300" height="66.67" fill="#FEF08A" />
      <rect y="133.33" width="300" height="66.67" fill="#7C3AED" />
      {[[150, 100], [116, 84], [184, 84], [116, 116], [184, 116]].map(([cx, cy], i) => (
        <polygon key={i} points={starPts(cx, cy, 9, 3.6, 5, -90)} fill="#7C3AED" />
      ))}
    </svg>
  )),
  fake('f_94', 'Fake Georgia', 'Fake! Real Georgia has 5 red crosses on white — never 5 black crosses on gold!', 'tricky', () => (
    <svg viewBox="0 0 300 200" className="w-full h-full">
      <rect width="300" height="200" fill="#FACC15" />
      <rect x="130" y="0" width="40" height="200" fill="#18181B" />
      <rect x="0" y="80" width="300" height="40" fill="#18181B" />
      {[[65, 40], [235, 40], [65, 160], [235, 160]].map(([cx, cy]) => (
        <g key={`${cx}-${cy}`} fill="#18181B">
          <rect x={cx - 5} y={cy - 16} width="10" height="32" />
          <rect x={cx - 16} y={cy - 5} width="32" height="10" />
        </g>
      ))}
    </svg>
  )),
  fake('f_95', 'Fictional Bordered Sun', 'Fake! No country uses a gold square frame around a pink sun on slate.', 'classic', triCross('#334155', '#FACC15', '#EC4899', 48)),
  fake('f_96', 'Off-Center Violet Disc', 'Fake! Japan & Palau never use a violet disc on orange.', 'classic', discFlag('#FB923C', '#6D28D9', 120, 56)),
  fake('f_97', 'Blue-Red-Black Russia', 'Fake! Russia is White–Blue–Red — never Blue–Red–Black!', 'tricky', hTri('#0039A6', '#D52B1E', '#09090B')),
  fake('f_98', 'Swapped Bulgaria', 'Fake! Bulgaria is White–Green–Red — never Green–Red–Blue!', 'tricky', hTri('#00966E', '#D62612', '#1D4ED8')),
];
