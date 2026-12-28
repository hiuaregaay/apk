import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bot,
  Check,
  Crown,
  Dices,
  Home,
  RotateCcw,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import studioBackdrop from '../../../assets/images/wheel_studio_backdrop_1798016546795.jpg';
import { PLAYER_COLORS } from '../../data/gamesCatalog';
import { StickmanIcon } from '../../components/StickmanBadge';

interface WheelOfDecisionsStageProps {
  muted: boolean;
  initialPlayerCount?: 2 | 3 | 4;
  tabletopFlip?: boolean;
  onToggleMute: () => void;
  onExit: () => void;
}

export const DECISION_NUMBERS = [1, 2, 5, 10, 20, 40] as const;
export type DecisionNumber = (typeof DECISION_NUMBERS)[number];

interface CasinoSliceTheme {
  bg: string;
  bgDark: string;
  bgLight: string;
  cardBg: string;
  ink: string;
  border: string;
}

/**
 * Refined Evolution Dream Catcher / TCSJOHNHUXLEY Big Six anti-glare enamel palette.
 */
const SLICE_THEMES: Record<DecisionNumber, CasinoSliceTheme> = {
  1: {
    bg: '#D4A017',
    bgDark: '#8F6808',
    bgLight: '#F3D267',
    cardBg: '#FFF8E1',
    ink: '#241804',
    border: '#F7DF8D',
  },
  2: {
    bg: '#1D4ED8',
    bgDark: '#102A78',
    bgLight: '#3B82F6',
    cardBg: '#1E40AF',
    ink: '#FFFFFF',
    border: '#93C5FD',
  },
  5: {
    bg: '#7E22CE',
    bgDark: '#431173',
    bgLight: '#A855F7',
    cardBg: '#6B21A8',
    ink: '#FFFFFF',
    border: '#D8B4FE',
  },
  10: {
    bg: '#15803D',
    bgDark: '#0B4721',
    bgLight: '#22C55E',
    cardBg: '#166534',
    ink: '#FFFFFF',
    border: '#86EFAC',
  },
  20: {
    bg: '#B91C1C',
    bgDark: '#690D0D',
    bgLight: '#EF4444',
    cardBg: '#991B1B',
    ink: '#FFFFFF',
    border: '#FCA5A5',
  },
  40: {
    bg: '#C2410C',
    bgDark: '#6B2005',
    bgLight: '#F97316',
    cardBg: '#9A3412',
    ink: '#FFFFFF',
    border: '#FDBA74',
  },
};

const SEGMENT_COUNT = 52;
const SEG_ANGLE = (Math.PI * 2) / SEGMENT_COUNT;
const FLAPPER_WORLD_ANGLE = -Math.PI / 2;
const SUBSTEPS = 8;
const STATS_KEY = 'duelbox_wheel_decisions_multi_stats';

/**
 * 52-segment balanced casino layout using only 1, 2, 5, 10, 20, and 40 with zero
 * adjacent duplicates (including wrap-around). 8 fixed slots per number (48) plus
 * 4 rotated extra slots across rounds keeps long-run probability exactly 1/6 (16.67%)
 * while letting 100% pure un-rigged rigid-body physics decide every stop.
 */
function build52Segments(rotationOffset: number): DecisionNumber[] {
  const base: DecisionNumber[] = [1, 2, 5, 10, 20, 40];
  const segments: DecisionNumber[] = [];
  for (let i = 0; i < 48; i++) {
    segments.push(base[i % 6]);
  }
  const extraIndices = [44, 32, 20, 8];
  for (let k = 0; k < extraIndices.length; k++) {
    segments.splice(extraIndices[k], 0, base[(rotationOffset + k) % 6]);
  }
  for (let i = 0; i < segments.length; i++) {
    const prev = segments[(i - 1 + segments.length) % segments.length];
    const next = segments[(i + 1) % segments.length];
    if (segments[i] === prev || segments[i] === next) {
      const alt = base.find((n) => n !== prev && n !== next);
      if (alt) segments[i] = alt;
    }
  }
  return segments;
}

function shortestAngleDiff(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function getSliceUnderFlapper(wheelAngle: number): number {
  const rel =
    (((FLAPPER_WORLD_ANGLE - wheelAngle) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  return Math.floor(rel / SEG_ANGLE) % SEGMENT_COUNT;
}

interface PlayerState {
  index: number;
  name: string;
  color: string;
  isBot: boolean;
  pick: DecisionNumber | null;
  score: number;
  streak: number;
  lastCorrect: boolean | null;
}

interface SavedStats {
  totalSpins: number;
  counts: Record<DecisionNumber, number>;
  history: DecisionNumber[];
}

function loadStats(): SavedStats {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return { totalSpins: 0, counts: { 1: 0, 2: 0, 5: 0, 10: 0, 20: 0, 40: 0 }, history: [] };
    const p = JSON.parse(raw) as Partial<SavedStats>;
    return {
      totalSpins: p.totalSpins ?? 0,
      counts: {
        1: p.counts?.[1] ?? 0,
        2: p.counts?.[2] ?? 0,
        5: p.counts?.[5] ?? 0,
        10: p.counts?.[10] ?? 0,
        20: p.counts?.[20] ?? 0,
        40: p.counts?.[40] ?? 0,
      },
      history: Array.isArray(p.history) ? p.history.slice(0, 14) : [],
    };
  } catch {
    return { totalSpins: 0, counts: { 1: 0, 2: 0, 5: 0, 10: 0, 20: 0, 40: 0 }, history: [] };
  }
}

function saveStats(st: SavedStats) {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(st));
  } catch {
    // ignore storage errors
  }
}

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  color: string;
  rot: number;
  vRot: number;
  life: number;
  maxLife: number;
}

/** Synthesizes crisp hardwood wheel knocks and thick saddle-leather slaps on brass pins */
class CasinoWheelAudio {
  private ctx: AudioContext | null = null;
  private noiseBuf: AudioBuffer | null = null;

  private ensure(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
        const len = Math.floor(this.ctx.sampleRate * 0.036);
        this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.22));
        }
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    this.ensure();
  }

  public playPick(muted: boolean, idx: number) {
    if (muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(310 + idx * 45, now);
    osc.frequency.exponentialRampToValueAtTime(420 + idx * 55, now + 0.05);
    g.gain.setValueAtTime(0.055, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playClapperClick(muted: boolean, speedNorm: number) {
    if (muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Resonant hardwood wheel body tick
    const knock = ctx.createOscillator();
    const kGain = ctx.createGain();
    knock.type = 'triangle';
    const base = 190 + speedNorm * 130 + (Math.random() - 0.5) * 14;
    knock.frequency.setValueAtTime(base * 2.2, now);
    knock.frequency.exponentialRampToValueAtTime(base * 0.6, now + 0.024);
    kGain.gain.setValueAtTime(0.085 + (1 - speedNorm) * 0.035, now);
    kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    knock.connect(kGain);
    kGain.connect(ctx.destination);
    knock.start(now);
    knock.stop(now + 0.035);

    // Crisp leather-on-brass pin transient
    if (this.noiseBuf) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1450 + speedNorm * 1100, now);
      bp.Q.setValueAtTime(2.6, now);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.11 + (1 - speedNorm) * 0.04, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
      src.connect(bp);
      bp.connect(nGain);
      nGain.connect(ctx.destination);
      src.start(now);
    }
  }

  public playLaunch(muted: boolean) {
    if (muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.2);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.075, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playRoundEnd(muted: boolean, hadWinners: boolean) {
    if (muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = hadWinners ? [523.25, 659.25, 783.99, 1046.5] : [261.63, 220];
    notes.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = hadWinners ? 'triangle' : 'sine';
      const t = now + i * 0.08;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(hadWinners ? 0.095 : 0.06, t + 0.018);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.45);
    });
  }
}

function createPlayers(count: 2 | 3 | 4): PlayerState[] {
  return Array.from({ length: count }, (_, i) => ({
    index: i,
    name: `P${i + 1}`,
    color: PLAYER_COLORS[i].hex,
    isBot: false,
    pick: null,
    score: 0,
    streak: 0,
    lastCorrect: null,
  }));
}

/**
 * Generates an offscreen photorealistic TCSJOHNHUXLEY / Abbiati / Evolution Big Six wheel disk:
 * - Outer satin-finished mahogany & chrome bezel collar
 * - 52 anti-glare laminated enamel vertical number panels with recessed dividers
 * - 52 upright machined-brass separator pins with ground cast shadows & metallic crowns
 * - Inner dark-walnut spoked center drum with fine wood-grain rings & gold pinstripes
 */
function buildRealisticWheelDiskCanvas(
  outerR: number,
  dpr: number,
  curSegs: DecisionNumber[],
): HTMLCanvasElement {
  const segOuterR = outerR * 0.89;
  const cardInnerR = outerR * 0.59;
  const innerDrumR = outerR * 0.57;
  const hubOuterR = outerR * 0.24;
  const diskSize = Math.ceil(outerR * 2 + 24);
  const half = diskSize / 2;

  const off = document.createElement('canvas');
  off.width = Math.round(diskSize * dpr);
  off.height = Math.round(diskSize * dpr);
  const ctx = off.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.translate(half, half);

  // 1. Solid outer dark mahogany backing flange
  ctx.fillStyle = '#241108';
  ctx.beginPath();
  ctx.arc(0, 0, segOuterR + 4, 0, Math.PI * 2);
  ctx.fill();

  const fontSize = Math.max(10, Math.round(outerR * 0.068));

  // 2. 52 Casino Anti-Glare Vertical Enamel Panels (Big Six / Dream Catcher layout)
  for (let i = 0; i < SEGMENT_COUNT; i++) {
    const val = curSegs[i];
    const th = SLICE_THEMES[val];
    const a0 = i * SEG_ANGLE;
    const a1 = (i + 1) * SEG_ANGLE;
    const midA = a0 + SEG_ANGLE / 2;

    // Outer satin wedge band
    const wGrad = ctx.createRadialGradient(
      Math.cos(midA) * outerR * 0.72,
      Math.sin(midA) * outerR * 0.72,
      outerR * 0.05,
      0,
      0,
      segOuterR,
    );
    wGrad.addColorStop(0.55, th.bgDark);
    wGrad.addColorStop(0.75, th.bg);
    wGrad.addColorStop(0.92, th.bgLight);
    wGrad.addColorStop(1, th.bgDark);

    ctx.beginPath();
    ctx.arc(0, 0, segOuterR, a0, a1);
    ctx.arc(0, 0, innerDrumR, a1, a0, true);
    ctx.closePath();
    ctx.fillStyle = wGrad;
    ctx.fill();

    // Inner framed casino card strip inside segment (classic Dream Catcher / Big Six look)
    const padA = SEG_ANGLE * 0.1;
    ctx.beginPath();
    ctx.arc(0, 0, segOuterR * 0.945, a0 + padA, a1 - padA);
    ctx.arc(0, 0, cardInnerR * 1.03, a1 - padA, a0 + padA, true);
    ctx.closePath();
    ctx.fillStyle = th.cardBg;
    ctx.fill();
    ctx.strokeStyle = th.border;
    ctx.lineWidth = Math.max(0.8, outerR * 0.0038);
    ctx.stroke();

    // Crisp recessed shadow groove + thin brushed-brass radial divider strip
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.72)';
    ctx.lineWidth = Math.max(1.6, outerR * 0.0068);
    ctx.beginPath();
    ctx.moveTo(Math.cos(a0) * innerDrumR, Math.sin(a0) * innerDrumR);
    ctx.lineTo(Math.cos(a0) * segOuterR, Math.sin(a0) * segOuterR);
    ctx.stroke();

    ctx.strokeStyle = '#EAB308';
    ctx.lineWidth = Math.max(0.8, outerR * 0.003);
    ctx.beginPath();
    ctx.moveTo(Math.cos(a0) * innerDrumR, Math.sin(a0) * innerDrumR);
    ctx.lineTo(Math.cos(a0) * segOuterR, Math.sin(a0) * segOuterR);
    ctx.stroke();

    // Bold high-contrast casino typography upright at 12 o'clock
    ctx.save();
    ctx.rotate(midA + Math.PI / 2);
    const numR = (segOuterR * 0.91 + cardInnerR * 1.07) / 2;
    const textY = -numR;
    const label = String(val);
    const scaledSize = val >= 10 ? Math.max(9, fontSize - 1.5) : fontSize;
    ctx.font = `900 ${scaledSize}px "Fredoka", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (th.ink === '#FFFFFF') {
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.fillText(label, 0.8, textY + 1.2);
    }
    ctx.fillStyle = th.ink;
    ctx.fillText(label, 0, textY);

    // Subtle brass diamond pip below card
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.moveTo(0, -(segOuterR * 0.61));
    ctx.lineTo(fontSize * 0.1, -(segOuterR * 0.595));
    ctx.lineTo(0, -(segOuterR * 0.58));
    ctx.lineTo(-fontSize * 0.1, -(segOuterR * 0.595));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 3. Satin Hardwood Mahogany Inner Drum (authentic Abbiati / TCSJOHNHUXLEY craftsmanship!)
  const woodGrad = ctx.createRadialGradient(0, 0, hubOuterR, 0, 0, innerDrumR);
  woodGrad.addColorStop(0, '#4A1F10');
  woodGrad.addColorStop(0.32, '#34130A');
  woodGrad.addColorStop(0.68, '#260D06');
  woodGrad.addColorStop(1, '#1A0803');
  ctx.fillStyle = woodGrad;
  ctx.beginPath();
  ctx.arc(0, 0, innerDrumR, 0, Math.PI * 2);
  ctx.fill();

  // Subtle radial wood veneer marquetry inlay stripes (26 alternating satin wedges)
  for (let i = 0; i < 26; i++) {
    const wa0 = (i / 26) * Math.PI * 2;
    const wa1 = ((i + 1) / 26) * Math.PI * 2;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(217, 119, 6, 0.05)' : 'rgba(0, 0, 0, 0.14)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, innerDrumR - 2, wa0, wa1);
    ctx.closePath();
    ctx.fill();
  }

  // Fine concentric brushed-brass inlay rings on wood drum
  [innerDrumR - 1, innerDrumR * 0.88, innerDrumR * 0.68, hubOuterR + 8].forEach((rr, idx) => {
    ctx.strokeStyle = idx === 0 ? '#FBBF24' : 'rgba(234, 179, 8, 0.42)';
    ctx.lineWidth = idx === 0 ? Math.max(2.2, outerR * 0.011) : Math.max(1, outerR * 0.004);
    ctx.beginPath();
    ctx.arc(0, 0, rr, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Radial fine brass spokes pointing to major cardinal markers
  for (let s = 0; s < 13; s++) {
    const sa = (s / 13) * Math.PI * 2;
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.28)';
    ctx.lineWidth = Math.max(1, outerR * 0.004);
    ctx.beginPath();
    ctx.moveTo(Math.cos(sa) * (hubOuterR + 8), Math.sin(sa) * (hubOuterR + 8));
    ctx.lineTo(Math.cos(sa) * (innerDrumR - 2), Math.sin(sa) * (innerDrumR - 2));
    ctx.stroke();

    // Small recessed brass stud rivet on drum
    const rx = Math.cos(sa) * (innerDrumR * 0.78);
    const ry = Math.sin(sa) * (innerDrumR * 0.78);
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.arc(rx, ry, Math.max(1.5, outerR * 0.0085), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    ctx.arc(rx - 0.6, ry - 0.6, Math.max(0.6, outerR * 0.003), 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. 52 Precision-Machined Upright Brass Separator Pins (true cylindrical 3D depth)
  const pegOrbitR = segOuterR - Math.max(3, outerR * 0.014);
  const pegR = Math.max(2.6, outerR * 0.0145);

  for (let i = 0; i < SEGMENT_COUNT; i++) {
    const pegA = i * SEG_ANGLE;
    const px = Math.cos(pegA) * pegOrbitR;
    const py = Math.sin(pegA) * pegOrbitR;

    // Ground ambient shadow cast along pin base
    ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
    ctx.beginPath();
    ctx.ellipse(px + 1, py + 1.6, pegR * 1.38, pegR * 1.15, pegA, 0, Math.PI * 2);
    ctx.fill();

    // Dark stainless steel mounting ferrule
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(px, py, pegR * 1.24, 0, Math.PI * 2);
    ctx.fill();

    // Brushed cylindrical brass crown with crisp specular pinprick
    const pg = ctx.createRadialGradient(
      px - pegR * 0.35,
      py - pegR * 0.35,
      pegR * 0.12,
      px,
      py,
      pegR,
    );
    pg.addColorStop(0, '#FFFFFF');
    pg.addColorStop(0.28, '#FEF08A');
    pg.addColorStop(0.65, '#CA8A04');
    pg.addColorStop(1, '#582B06');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(px, py, pegR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(17, 10, 4, 0.72)';
    ctx.lineWidth = 0.65;
    ctx.stroke();
  }

  return off;
}

export const WheelOfDecisionsStage: React.FC<WheelOfDecisionsStageProps> = ({
  muted,
  initialPlayerCount = 2,
  tabletopFlip = true,
  onToggleMute,
  onExit,
}) => {
  const audioRef = useRef<CasinoWheelAudio | null>(null);
  if (!audioRef.current) audioRef.current = new CasinoWheelAudio();

  const [playerCount, setPlayerCount] = useState<2 | 3 | 4>(initialPlayerCount);
  const [targetScore, setTargetScore] = useState<number>(5);
  const [players, setPlayers] = useState<PlayerState[]>(() => createPlayers(initialPlayerCount));
  const [spinnerIdx, setSpinnerIdx] = useState<number>(0);
  const [roundNumber, setRoundNumber] = useState<number>(1);
  const [phase, setPhase] = useState<'PICKING' | 'SPINNING' | 'REVEAL' | 'MATCH_WIN'>('PICKING');
  const [landedNumber, setLandedNumber] = useState<DecisionNumber | null>(null);
  const [championIndices, setChampionIndices] = useState<number[]>([]);
  const [showStats, setShowStats] = useState(false);
  const [stats, setStats] = useState<SavedStats>(loadStats);
  const [segmentSeed, setSegmentSeed] = useState<number>(0);

  const segments = useMemo(() => build52Segments(segmentSeed), [segmentSeed]);
  const segmentsRef = useRef(segments);
  segmentsRef.current = segments;
  const segmentSeedRef = useRef(segmentSeed);
  segmentSeedRef.current = segmentSeed;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageBoxRef = useRef<HTMLDivElement>(null);

  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const playersRef = useRef(players);
  playersRef.current = players;
  const statsRef = useRef(stats);
  statsRef.current = stats;
  const targetScoreRef = useRef(targetScore);
  targetScoreRef.current = targetScore;
  const spinnerIdxRef = useRef(spinnerIdx);
  spinnerIdxRef.current = spinnerIdx;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  // Rock-solid physics state (ALL animation updates stay inside this ref — zero React re-render storms!)
  const physRef = useRef({
    wheelAngle: Math.random() * Math.PI * 2,
    angularVel: 0,
    flapperAngle: 0,
    flapperVel: 0,
    lastSliceIdx: -1,
    lastClickAt: 0,
    settleQuietSec: 0,
    winningSliceIdx: -1,
    winFlashStart: 0,
    camZoom: 1,
    camShiftY: 0,
    confetti: [] as ConfettiPiece[],
    diskCache: null as HTMLCanvasElement | null,
    diskCacheSeed: -1,
    diskCacheRadius: 0,
    diskCacheDpr: 0,
  });

  const dragRef = useRef({
    active: false,
    pointerId: -1,
    lastAngle: 0,
    lastTime: 0,
    smoothedVel: 0,
    totalArcPx: 0,
    lastDragSlice: -1,
  });

  const spawnConfetti = useCallback((w: number, h: number) => {
    const colors = ['#FEF08A', '#D97706', '#DC2626', '#16A34A', '#2563EB', '#FFFFFF'];
    const arr: ConfettiPiece[] = [];
    for (let i = 0; i < 95; i++) {
      const ang = -Math.PI / 2 + (Math.random() - 0.5) * 1.8;
      const spd = 220 + Math.random() * 440;
      arr.push({
        x: w / 2,
        y: h * 0.34,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 70,
        w: 6 + Math.random() * 7,
        h: 3.5 + Math.random() * 4,
        color: colors[i % colors.length],
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 14,
        life: 0,
        maxLife: 1.9 + Math.random() * 1.2,
      });
    }
    physRef.current.confetti = arr;
  }, []);

  const handleSetPlayerCount = useCallback((count: 2 | 3 | 4) => {
    if (phaseRef.current === 'SPINNING') return;
    setPlayerCount(count);
    setPlayers(createPlayers(count));
    setSpinnerIdx(0);
    setRoundNumber(1);
    setLandedNumber(null);
    setChampionIndices([]);
    setPhase('PICKING');
    physRef.current.winningSliceIdx = -1;
  }, []);

  const handleToggleBot = useCallback((idx: number) => {
    if (phaseRef.current === 'SPINNING') return;
    setPlayers((prev) => prev.map((p) => (p.index === idx ? { ...p, isBot: !p.isBot } : p)));
  }, []);

  const handlePlayerPick = useCallback((pIdx: number, num: DecisionNumber) => {
    if (phaseRef.current !== 'PICKING' && phaseRef.current !== 'REVEAL') return;
    audioRef.current?.unlock();
    audioRef.current?.playPick(mutedRef.current, DECISION_NUMBERS.indexOf(num));
    setPlayers((prev) => prev.map((p) => (p.index === pIdx ? { ...p, pick: num } : p)));
    if (phaseRef.current === 'REVEAL') {
      setPhase('PICKING');
      setLandedNumber(null);
      physRef.current.winningSliceIdx = -1;
    }
  }, []);

  // Auto-pick for bot seats
  useEffect(() => {
    if (phase !== 'PICKING') return;
    if (!players.some((p) => p.isBot && p.pick === null)) return;
    const id = window.setTimeout(() => {
      setPlayers((prev) =>
        prev.map((p) =>
          p.isBot && p.pick === null
            ? { ...p, pick: DECISION_NUMBERS[Math.floor(Math.random() * DECISION_NUMBERS.length)] }
            : p,
        ),
      );
    }, 420);
    return () => window.clearTimeout(id);
  }, [phase, players]);

  const launchSpin = useCallback((customImpulse?: number) => {
    if (phaseRef.current === 'SPINNING' || phaseRef.current === 'MATCH_WIN') return;
    audioRef.current?.unlock();
    audioRef.current?.playLaunch(mutedRef.current);

    setPlayers((prev) =>
      prev.map((p) =>
        p.isBot && p.pick === null
          ? { ...p, pick: DECISION_NUMBERS[Math.floor(Math.random() * DECISION_NUMBERS.length)] }
          : p,
      ),
    );

    if (phaseRef.current === 'REVEAL') {
      setPlayers((prev) =>
        prev.map((pl) => ({ ...pl, lastCorrect: null })),
      );
    }

    const p = physRef.current;
    const impulse =
      typeof customImpulse === 'number'
        ? Math.max(-32, Math.min(32, customImpulse))
        : 15 + Math.random() * 13;

    p.angularVel = impulse;
    p.settleQuietSec = 0;
    p.winningSliceIdx = -1;
    p.lastSliceIdx = getSliceUnderFlapper(p.wheelAngle);
    phaseRef.current = 'SPINNING';
    setLandedNumber(null);
    setShowStats(false);
    setPhase('SPINNING');
  }, []);

  const handleNextRound = useCallback(() => {
    setSegmentSeed((s) => (s + 4) % 6);
    setPlayers((prev) => prev.map((p) => ({ ...p, pick: null, lastCorrect: null })));
    setSpinnerIdx((s) => (s + 1) % playerCount);
    setRoundNumber((r) => r + 1);
    setLandedNumber(null);
    setPhase('PICKING');
    physRef.current.winningSliceIdx = -1;
  }, [playerCount]);

  const handleRematch = useCallback(() => {
    setSegmentSeed((s) => (s + 4) % 6);
    setPlayers((prev) =>
      prev.map((p) => ({ ...p, pick: null, score: 0, streak: 0, lastCorrect: null })),
    );
    setSpinnerIdx(0);
    setRoundNumber(1);
    setLandedNumber(null);
    setChampionIndices([]);
    setPhase('PICKING');
    physRef.current.winningSliceIdx = -1;
  }, []);

  // Auto-spin when active spinner is a Bot and everyone has picked
  useEffect(() => {
    if (phase !== 'PICKING') return;
    if (!players[spinnerIdx]?.isBot) return;
    if (!players.every((p) => p.pick !== null)) return;
    const id = window.setTimeout(() => launchSpin(16 + Math.random() * 11), 650);
    return () => window.clearTimeout(id);
  }, [phase, players, spinnerIdx, launchSpin]);

  // Direct grab-and-flick pointer physics (zero React re-renders during drag!)
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phaseRef.current === 'SPINNING' || phaseRef.current === 'MATCH_WIN') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    audioRef.current?.unlock();
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      lastAngle: Math.atan2(e.clientY - cy, e.clientX - cx),
      lastTime: performance.now(),
      smoothedVel: 0,
      totalArcPx: 0,
      lastDragSlice: getSliceUnderFlapper(physRef.current.wheelAngle),
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = dragRef.current;
    if (!d.active || d.pointerId !== e.pointerId) return;
    const now = performance.now();
    const dt = Math.max(0.004, (now - d.lastTime) / 1000);
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const ang = Math.atan2(e.clientY - cy, e.clientX - cx);
    const dAng = shortestAngleDiff(ang, d.lastAngle);

    d.totalArcPx += Math.abs(dAng) * (rect.width * 0.42);
    d.lastAngle = ang;
    d.lastTime = now;

    const p = physRef.current;
    p.wheelAngle += dAng;
    const instVel = Math.max(-32, Math.min(32, dAng / dt));
    d.smoothedVel = d.smoothedVel * 0.52 + instVel * 0.48;

    const sl = getSliceUnderFlapper(p.wheelAngle);
    if (sl !== d.lastDragSlice) {
      d.lastDragSlice = sl;
      const kick = dAng >= 0 ? -1 : 1;
      p.flapperAngle = kick * 0.38;
      p.flapperVel = kick * 6;
      audioRef.current?.playClapperClick(mutedRef.current, Math.min(1, Math.abs(instVel) / 14));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = dragRef.current;
    if (!d.active || d.pointerId !== e.pointerId) return;
    d.active = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (phaseRef.current === 'SPINNING' || phaseRef.current === 'MATCH_WIN') return;
    if (Math.abs(d.smoothedVel) >= 4.0) {
      launchSpin(d.smoothedVel);
    } else if (d.totalArcPx < 16) {
      launchSpin();
    } else if (Math.abs(d.smoothedVel) > 1.2) {
      launchSpin(Math.sign(d.smoothedVel) * 13);
    }
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (phaseRef.current === 'PICKING') launchSpin();
        else if (phaseRef.current === 'REVEAL') handleNextRound();
      } else if (e.key.toLowerCase() === 'm') {
        onToggleMute();
      } else if (e.key === 'Escape') {
        setShowStats(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleNextRound, launchSpin, onToggleMute]);

  // SINGLE UNINTERRUPTED 60fps RENDER + SUBSTEPPED RIGID-BODY PHYSICS LOOP (deps = [])
  useEffect(() => {
    const canvas = canvasRef.current;
    const box = stageBoxRef.current;
    if (!canvas || !box) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let size = 560;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = box.getBoundingClientRect();
      const nextSize = Math.max(220, Math.floor(Math.min(rect.width, rect.height)));
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      const wantW = Math.round(nextSize * nextDpr);
      size = nextSize;
      dpr = nextDpr;
      if (canvas.width !== wantW || canvas.height !== wantW) {
        canvas.width = wantW;
        canvas.height = wantW;
        canvas.style.width = `${nextSize}px`;
        canvas.style.height = `${nextSize}px`;
      }
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(box);

    let raf = 0;
    let lastNow = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      const p = physRef.current;

      const cx = size / 2;
      const cy = size / 2 + size * 0.025;
      const outerR = size * 0.435;
      const segOuterR = outerR * 0.89;
      const hubOuterR = outerR * 0.24;

      // Rebuild cached photorealistic wheel bitmap only when size/dpr/seed changes
      if (
        !p.diskCache ||
        p.diskCacheSeed !== segmentSeedRef.current ||
        Math.abs(p.diskCacheRadius - outerR) > 1 ||
        p.diskCacheDpr !== dpr
      ) {
        p.diskCache = buildRealisticWheelDiskCanvas(outerR, dpr, segmentsRef.current);
        p.diskCacheSeed = segmentSeedRef.current;
        p.diskCacheRadius = outerR;
        p.diskCacheDpr = dpr;
      }

      // ===== CLEAN, STABLE, NON-BUZZING SUBSTEPPED PHYSICS =====
      const subDt = dt / SUBSTEPS;
      for (let s = 0; s < SUBSTEPS; s++) {
        // Spring-damped leather clapper restoration
        const springAcc = -240 * p.flapperAngle - 20 * p.flapperVel;
        p.flapperVel += springAcc * subDt;
        p.flapperAngle += p.flapperVel * subDt;
        if (Math.abs(p.flapperAngle) > 0.62) {
          p.flapperAngle = Math.sign(p.flapperAngle) * 0.62;
          p.flapperVel *= -0.25;
        }

        if (phaseRef.current === 'SPINNING') {
          const absW = Math.abs(p.angularVel);
          // Realistic quadratic air drag + viscous bearing damping + dry friction
          const airDrag = 0.015 * absW * p.angularVel;
          const viscous = 0.21 * p.angularVel;
          const dryFriction = absW > 0.02 ? Math.sign(p.angularVel) * 0.34 : 0;
          p.angularVel -= (airDrag + viscous + dryFriction) * subDt;
          p.wheelAngle += p.angularVel * subDt;

          // Detect brass pin crossings cleanly (strictly one kick per pin, zero buzz/reverse glitches!)
          const curSlice = getSliceUnderFlapper(p.wheelAngle);
          if (curSlice !== p.lastSliceIdx) {
            p.lastSliceIdx = curSlice;
            const spinDir = p.angularVel >= 0 ? -1 : 1;
            const speedNorm = Math.min(1, absW / 18);
            // Flapper deflects smoothly in spin direction and snaps back
            p.flapperAngle = spinDir * (0.28 + speedNorm * 0.22);
            p.flapperVel = spinDir * 4.5;
            // Realistic small pin-strike energy loss on every single brass divider!
            if (absW > 0.35) {
              p.angularVel *= 0.986;
            } else {
              p.angularVel *= 0.88;
            }
            if (now - p.lastClickAt > 26) {
              p.lastClickAt = now;
              audioRef.current?.playClapperClick(mutedRef.current, speedNorm);
            }
          }

          // Smooth physical stop check (never bounces wildly forever)
          if (Math.abs(p.angularVel) < 0.085) {
            p.settleQuietSec += subDt;
            if (p.settleQuietSec >= 0.3) {
              p.angularVel = 0;
              const settledSlice = getSliceUnderFlapper(p.wheelAngle);
              const landed = segmentsRef.current[settledSlice] ?? 1;
              p.winningSliceIdx = settledSlice;
              p.winFlashStart = now;

              // Update stats once on settle
              const prevSt = statsRef.current;
              const nextSt: SavedStats = {
                totalSpins: prevSt.totalSpins + 1,
                counts: {
                  ...prevSt.counts,
                  [landed]: (prevSt.counts[landed] ?? 0) + 1,
                },
                history: [landed, ...prevSt.history].slice(0, 14),
              };
              setStats(nextSt);
              saveStats(nextSt);

              // Score players once on settle
              const goal = targetScoreRef.current;
              const curPlayers = playersRef.current;
              let winners = 0;
              const updated = curPlayers.map((pl) => {
                if (pl.pick === landed) {
                  winners++;
                  return { ...pl, score: pl.score + 1, streak: pl.streak + 1, lastCorrect: true };
                }
                return { ...pl, streak: 0, lastCorrect: pl.pick !== null ? false : null };
              });
              setPlayers(updated);
              setLandedNumber(landed);

              const champs =
                goal > 0
                  ? updated.filter((pl) => pl.score >= goal).map((pl) => pl.index)
                  : [];

              if (champs.length > 0) {
                phaseRef.current = 'MATCH_WIN';
                setChampionIndices(champs);
                setPhase('MATCH_WIN');
                spawnConfetti(size, size);
              } else {
                phaseRef.current = 'REVEAL';
                setPhase('REVEAL');
                if (winners > 0) spawnConfetti(size, size);
              }
              audioRef.current?.playRoundEnd(mutedRef.current, winners > 0);
              break;
            }
          } else {
            p.settleQuietSec = 0;
          }
        }
      }

      // Smooth subtle studio camera zoom toward top clapper during final suspenseful ticks
      const wantZoom =
        phaseRef.current === 'SPINNING' && Math.abs(p.angularVel) < 4.5 ? 1.12 : 1.0;
      const wantShiftY = wantZoom > 1.01 ? outerR * 0.16 : 0;
      p.camZoom += (wantZoom - p.camZoom) * Math.min(1, dt * 3.5);
      p.camShiftY += (wantShiftY - p.camShiftY) * Math.min(1, dt * 3.5);

      // Update confetti
      if (p.confetti.length > 0) {
        for (const c of p.confetti) {
          c.life += dt;
          c.vy += 620 * dt;
          c.vx *= 0.992;
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          c.rot += c.vRot * dt;
        }
        p.confetti = p.confetti.filter((c) => c.life < c.maxLife);
      }

      // ===== RENDER PHOTOREALISTIC CASINO BIG SIX / DREAM CATCHER WHEEL =====
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      ctx.save();
      ctx.translate(cx, cy + p.camShiftY);
      ctx.scale(p.camZoom, p.camZoom);
      ctx.translate(-cx, -cy);

      // 1. Heavy Studio Structural Support Columns (authentic vertical floor frame)
      const frameGrad = ctx.createLinearGradient(cx - outerR * 0.5, 0, cx + outerR * 0.5, 0);
      frameGrad.addColorStop(0, '#1A0B05');
      frameGrad.addColorStop(0.2, '#4A2110');
      frameGrad.addColorStop(0.5, '#1F0D06');
      frameGrad.addColorStop(0.8, '#5E2B14');
      frameGrad.addColorStop(1, '#120703');
      ctx.fillStyle = frameGrad;
      ctx.fillRect(cx - outerR * 0.36, cy + outerR * 0.72, outerR * 0.12, size * 0.4);
      ctx.fillRect(cx + outerR * 0.24, cy + outerR * 0.72, outerR * 0.12, size * 0.4);

      // 2. Grounded Ambient Studio Shadow
      const sh = ctx.createRadialGradient(cx, cy + outerR * 0.04, outerR * 0.72, cx, cy + outerR * 0.04, outerR * 1.14);
      sh.addColorStop(0, 'rgba(0,0,0,0.72)');
      sh.addColorStop(0.75, 'rgba(0,0,0,0.28)');
      sh.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sh;
      ctx.beginPath();
      ctx.arc(cx, cy + outerR * 0.04, outerR * 1.14, 0, Math.PI * 2);
      ctx.fill();

      // 3. Turned Hardwood Mahogany & Brushed Chrome Outer Bezel
      const outerMahog = ctx.createLinearGradient(cx - outerR, cy - outerR, cx + outerR, cy + outerR);
      outerMahog.addColorStop(0, '#6F341A');
      outerMahog.addColorStop(0.3, '#3D190C');
      outerMahog.addColorStop(0.65, '#1E0A04');
      outerMahog.addColorStop(1, '#542410');
      ctx.fillStyle = outerMahog;
      ctx.beginPath();
      ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
      ctx.fill();

      // Outer machined brushed-chrome / brass protective rim band
      const chromeRim = ctx.createLinearGradient(cx - outerR, cy - outerR, cx + outerR, cy + outerR);
      chromeRim.addColorStop(0, '#FFFBEB');
      chromeRim.addColorStop(0.22, '#D97706');
      chromeRim.addColorStop(0.5, '#FEF08A');
      chromeRim.addColorStop(0.76, '#92400E');
      chromeRim.addColorStop(1, '#FDE68A');
      ctx.strokeStyle = chromeRim;
      ctx.lineWidth = Math.max(3.5, outerR * 0.022);
      ctx.beginPath();
      ctx.arc(cx, cy, outerR * 0.965, 0, Math.PI * 2);
      ctx.stroke();

      // Subtle inner satin trim ring framing the 52 vertical panels
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.5)';
      ctx.lineWidth = Math.max(1.2, outerR * 0.006);
      ctx.beginPath();
      ctx.arc(cx, cy, segOuterR + 2, 0, Math.PI * 2);
      ctx.stroke();

      // 4. Cached 52-Segment Photorealistic Wheel Disk rotated cleanly
      if (p.diskCache) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(p.wheelAngle);
        const ds = p.diskCache.width / dpr;
        ctx.drawImage(p.diskCache, -ds / 2, -ds / 2, ds, ds);

        // Subtle glowing highlight on landed segment
        if (phaseRef.current !== 'SPINNING' && p.winningSliceIdx >= 0) {
          const a0 = p.winningSliceIdx * SEG_ANGLE;
          const a1 = (p.winningSliceIdx + 1) * SEG_ANGLE;
          const pulse = 0.22 + Math.sin((now - p.winFlashStart) * 0.009) * 0.14;
          ctx.fillStyle = `rgba(255, 255, 255, ${pulse})`;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, segOuterR, a0, a1);
          ctx.arc(0, 0, outerR * 0.57, a1, a0, true);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }

      // 5. Realistic Stationary Overhead Softbox Studio Glare
      const glare = ctx.createLinearGradient(cx, cy - segOuterR, cx, cy + segOuterR * 0.4);
      glare.addColorStop(0, 'rgba(255, 250, 235, 0.16)');
      glare.addColorStop(0.28, 'rgba(255, 250, 235, 0.05)');
      glare.addColorStop(0.55, 'rgba(255, 250, 235, 0)');
      glare.addColorStop(1, 'rgba(0, 0, 0, 0.16)');
      ctx.fillStyle = glare;
      ctx.beginPath();
      ctx.arc(cx, cy, segOuterR, 0, Math.PI * 2);
      ctx.fill();

      // 6. Heavy Precision-Machined Brushed Steel & Brass Center Bearing Hub
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.beginPath();
      ctx.arc(cx, cy + 4, hubOuterR * 1.12, 0, Math.PI * 2);
      ctx.fill();

      const hubFlange = ctx.createLinearGradient(cx - hubOuterR, cy - hubOuterR, cx + hubOuterR, cy + hubOuterR);
      hubFlange.addColorStop(0, '#FFFBEB');
      hubFlange.addColorStop(0.3, '#B45309');
      hubFlange.addColorStop(0.55, '#FDE047');
      hubFlange.addColorStop(0.85, '#78350F');
      hubFlange.addColorStop(1, '#FFFBEB');
      ctx.fillStyle = hubFlange;
      ctx.beginPath();
      ctx.arc(cx, cy, hubOuterR, 0, Math.PI * 2);
      ctx.fill();

      // 8 machined hex socket bolts around bearing flange
      for (let b = 0; b < 8; b++) {
        const ba = (b / 8) * Math.PI * 2;
        const bx = cx + Math.cos(ba) * (hubOuterR * 0.87);
        const by = cy + Math.sin(ba) * (hubOuterR * 0.87);
        ctx.fillStyle = '#292524';
        ctx.beginPath();
        ctx.arc(bx, by, Math.max(1.8, hubOuterR * 0.052), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#A8A29E';
        ctx.beginPath();
        ctx.arc(bx - 0.5, by - 0.5, Math.max(0.8, hubOuterR * 0.022), 0, Math.PI * 2);
        ctx.fill();
      }

      const hubCoreR = hubOuterR * 0.74;
      const landedSliceVal =
        phaseRef.current !== 'SPINNING' && p.winningSliceIdx >= 0
          ? segmentsRef.current[p.winningSliceIdx] ?? 1
          : null;
      const liveSliceVal = segmentsRef.current[getSliceUnderFlapper(p.wheelAngle)] ?? 1;
      const coreTh = landedSliceVal !== null ? SLICE_THEMES[landedSliceVal] : null;

      const coreGrad = ctx.createRadialGradient(
        cx - hubCoreR * 0.3,
        cy - hubCoreR * 0.3,
        hubCoreR * 0.05,
        cx,
        cy,
        hubCoreR,
      );
      if (coreTh) {
        coreGrad.addColorStop(0, coreTh.bgLight);
        coreGrad.addColorStop(0.55, coreTh.bg);
        coreGrad.addColorStop(1, coreTh.bgDark);
      } else {
        coreGrad.addColorStop(0, '#44403C');
        coreGrad.addColorStop(0.55, '#1C1917');
        coreGrad.addColorStop(1, '#0C0A09');
      }
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, hubCoreR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = Math.max(1.4, hubOuterR * 0.025);
      ctx.stroke();

      // Hub Readout drawn directly on canvas (ZERO React re-render cost!)
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (landedSliceVal !== null && coreTh) {
        ctx.font = `900 ${Math.round(hubCoreR * 0.9)}px "Fredoka", sans-serif`;
        ctx.fillStyle = coreTh.ink;
        ctx.fillText(String(landedSliceVal), cx, cy + 2);
      } else if (phaseRef.current === 'SPINNING') {
        ctx.font = `900 ${Math.round(hubCoreR * 0.72)}px "Fredoka", sans-serif`;
        ctx.fillStyle = SLICE_THEMES[liveSliceVal].bgLight;
        ctx.fillText(String(liveSliceVal), cx, cy + 1);
      } else {
        const sp = playersRef.current[spinnerIdxRef.current];
        ctx.fillStyle = '#FEF08A';
        ctx.font = `900 ${Math.round(hubCoreR * 0.44)}px "Fredoka", sans-serif`;
        ctx.fillText('FLICK', cx, cy - hubCoreR * 0.16);
        ctx.fillStyle = sp?.color ?? '#FFFFFF';
        ctx.font = `700 ${Math.max(9, Math.round(hubCoreR * 0.22))}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillText(`${sp?.name ?? 'P1'} SPIN`, cx, cy + hubCoreR * 0.28);
      }
      ctx.restore();

      // 7. Authentic Top-Center Rigid Steel Bracket & Flexing Saddle-Leather Clapper Tongue
      const mountY = cy - outerR * 0.995;
      const clapperLen = outerR * 0.175;
      ctx.save();
      ctx.translate(cx, mountY);

      // Cast shadow on rotating wheel panels
      ctx.save();
      ctx.rotate(p.flapperAngle);
      ctx.fillStyle = 'rgba(0,0,0,0.48)';
      ctx.beginPath();
      ctx.moveTo(-outerR * 0.028, 5);
      ctx.lineTo(outerR * 0.028, 5);
      ctx.lineTo(0, clapperLen + 6);
      ctx.closePath();
      ctx.fill();

      // Heavy saddle-leather / vulcanized rubber clapper strip (classic casino Big Six tongue!)
      const lGrad = ctx.createLinearGradient(-outerR * 0.03, 0, outerR * 0.03, 0);
      lGrad.addColorStop(0, '#3B180C');
      lGrad.addColorStop(0.35, '#991B1B');
      lGrad.addColorStop(0.7, '#7F1D1D');
      lGrad.addColorStop(1, '#260C05');
      ctx.fillStyle = lGrad;
      ctx.strokeStyle = '#0F0603';
      ctx.lineWidth = Math.max(1.5, outerR * 0.007);
      ctx.beginPath();
      ctx.moveTo(-outerR * 0.034, -2);
      ctx.lineTo(outerR * 0.034, -2);
      ctx.quadraticCurveTo(outerR * 0.022, clapperLen * 0.65, 0, clapperLen);
      ctx.quadraticCurveTo(-outerR * 0.022, clapperLen * 0.65, -outerR * 0.034, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Brushed brass clamping shoe + 2 rivets gripping the top of the leather tongue
      ctx.fillStyle = '#EAB308';
      ctx.strokeStyle = '#1C0D05';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(-outerR * 0.036, -2, outerR * 0.072, outerR * 0.048, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath();
      ctx.arc(-outerR * 0.016, outerR * 0.022, Math.max(1.2, outerR * 0.006), 0, Math.PI * 2);
      ctx.arc(outerR * 0.016, outerR * 0.022, Math.max(1.2, outerR * 0.006), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Rock-solid bolted overhead dark-brass mounting housing (zero jitter!)
      const bW = outerR * 0.145;
      const bH = outerR * 0.078;
      const bGrad = ctx.createLinearGradient(-bW / 2, -bH / 2, bW / 2, bH / 2);
      bGrad.addColorStop(0, '#FEF08A');
      bGrad.addColorStop(0.35, '#92400E');
      bGrad.addColorStop(1, '#291206');
      ctx.fillStyle = bGrad;
      ctx.strokeStyle = '#0F0603';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-bW / 2, -bH * 0.72, bW, bH, 6);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.restore();

      // Confetti layer (un-zoomed screen space)
      for (const c of p.confetti) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - c.life / c.maxLife);
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.fillStyle = c.color;
        ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
        ctx.restore();
      }

      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  // Canonical Stickman Party / DUELBOX Corner Layout
  const cornerConfigs =
    playerCount === 2
      ? [
          { pos: 'bottom-2.5 left-2.5 short-landscape:bottom-1.5 short-landscape:left-1.5', isTop: false },
          { pos: 'top-14 right-2.5 short-landscape:top-12 short-landscape:right-1.5', isTop: true },
        ]
      : [
          { pos: 'bottom-2.5 left-2.5 short-landscape:bottom-1.5 short-landscape:left-1.5', isTop: false },
          { pos: 'bottom-2.5 right-2.5 short-landscape:bottom-1.5 short-landscape:right-1.5', isTop: false },
          { pos: 'top-14 right-2.5 short-landscape:top-12 short-landscape:right-1.5', isTop: true },
          { pos: 'top-14 left-2.5 short-landscape:top-12 short-landscape:left-1.5', isTop: true },
        ];

  const activeSpinner = players[spinnerIdx] ?? players[0];
  const winnersThisRound =
    phase === 'REVEAL' && landedNumber !== null ? players.filter((p) => p.lastCorrect) : [];

  return (
    <div className="fixed inset-0 z-30 overflow-hidden select-none bg-[#120608] text-white flex flex-col">
      <img
        src={studioBackdrop}
        alt="Wheel of Decisions broadcast studio"
        referrerPolicy="no-referrer"
        className="pointer-events-none fixed inset-0 w-full h-full object-cover object-center opacity-85"
      />
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 48%, rgba(217,119,6,0.1) 0%, rgba(18,6,8,0.48) 54%, rgba(8,2,4,0.9) 100%)',
        }}
      />

      {/* COMPACT TOP BAR */}
      <header className="relative z-30 flex items-center justify-between gap-2 px-2.5 sm:px-4 py-1.5 bg-[#110407]/92 border-b border-amber-500/25">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onExit}
            className="min-h-[34px] px-2.5 rounded-xl bg-[#270D12] hover:bg-[#3C141C] text-amber-100 border border-amber-400/35 font-display font-bold text-xs flex items-center gap-1 cursor-pointer shrink-0"
          >
            <Home className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Exit</span>
          </button>
          <div className="leading-none min-w-0">
            <h1 className="font-display font-bold text-sm sm:text-lg text-amber-200 truncate">
              Wheel of Decisions
            </h1>
            <div className="hidden sm:block text-[10px] font-mono text-amber-100/65">
              R{roundNumber} · 52 Segments · Real Big Six Physics · Equal 1/6 Odds
            </div>
          </div>
        </div>

        {/* Live Result History Strip */}
        {stats.history.length > 0 && (
          <div className="hidden lg:flex items-center gap-1 px-2 py-0.5 rounded-lg bg-black/45 border border-amber-400/20">
            {stats.history.slice(0, 10).map((num, idx) => (
              <span
                key={`${idx}-${num}`}
                className={`w-5 h-5 rounded font-display font-bold text-[10px] flex items-center justify-center ${
                  idx === 0 ? 'ring-2 ring-white scale-110' : 'opacity-80'
                }`}
                style={{
                  backgroundColor: SLICE_THEMES[num].cardBg,
                  color: SLICE_THEMES[num].ink,
                }}
              >
                {num}
              </span>
            ))}
          </div>
        )}

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="flex items-center p-0.5 rounded-xl bg-black/50 border border-amber-400/30">
            {([2, 3, 4] as const).map((cnt) => (
              <button
                key={cnt}
                type="button"
                disabled={phase === 'SPINNING'}
                onClick={() => handleSetPlayerCount(cnt)}
                className={`px-2 py-1 rounded-lg font-display font-bold text-[11px] cursor-pointer disabled:opacity-50 ${
                  playerCount === cnt
                    ? 'bg-amber-400 text-[#1A0903]'
                    : 'text-amber-100/80 hover:text-white'
                }`}
              >
                {cnt}P
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={phase === 'SPINNING'}
            onClick={() => setTargetScore((t) => (t === 3 ? 5 : t === 5 ? 7 : t === 7 ? 0 : 3))}
            className="hidden sm:flex min-h-[32px] px-2.5 rounded-xl bg-[#270D12] hover:bg-[#3C141C] text-amber-100 border border-amber-400/30 font-mono font-bold text-[11px] items-center gap-1 cursor-pointer disabled:opacity-50"
          >
            <Trophy className="w-3 h-3 text-amber-300" />
            <span>{targetScore > 0 ? `First ${targetScore}` : 'Endless'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowStats((v) => !v)}
            className="min-h-[32px] min-w-[32px] px-2 rounded-xl bg-[#270D12] hover:bg-[#3C141C] text-amber-100 border border-amber-400/30 flex items-center justify-center cursor-pointer"
            aria-label="Odds and stats"
          >
            <BarChart3 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="min-h-[32px] min-w-[32px] rounded-xl bg-[#270D12] hover:bg-[#3C141C] text-amber-100 border border-amber-400/30 flex items-center justify-center cursor-pointer"
            aria-label={muted ? 'Unmute' : 'Mute'}
          >
            {muted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </header>

      {/* CENTER STAGE: ROCK-STEADY CASINO BIG SIX WHEEL (Zero DOM Transform Reflow!) */}
      <main className="relative z-10 flex-1 min-h-0 flex items-center justify-center overflow-hidden">
        <div
          ref={stageBoxRef}
          className="relative w-full h-full max-w-[660px] max-h-[660px] flex items-center justify-center"
        >
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className={`touch-none ${
              phase === 'SPINNING' ? 'cursor-wait' : 'cursor-grab active:cursor-grabbing'
            }`}
            aria-label="52-segment casino Wheel of Decisions"
          />
        </div>

        {/* Center-Bottom Spin Button / Round Reveal */}
        <div className="pointer-events-none absolute bottom-3 short-landscape:bottom-2 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center">
          {phase === 'REVEAL' && landedNumber !== null && (
            <div className="pointer-events-auto px-4 py-1.5 rounded-2xl bg-[#1A080C]/95 border-2 border-amber-300 shadow-2xl flex items-center gap-2.5 animate-pop-in">
              <span
                className="w-8 h-8 rounded-lg font-display font-black text-lg flex items-center justify-center border border-white/30"
                style={{
                  backgroundColor: SLICE_THEMES[landedNumber].cardBg,
                  color: SLICE_THEMES[landedNumber].ink,
                }}
              >
                {landedNumber}
              </span>
              <div className="text-xs sm:text-sm font-display font-bold whitespace-nowrap">
                {winnersThisRound.length > 0 ? (
                  <span className="text-amber-300">
                    {winnersThisRound.map((w) => w.name).join(' & ')} won! +1
                  </span>
                ) : (
                  <span className="text-amber-100/85">Landed on {landedNumber}</span>
                )}
              </div>
              <button
                type="button"
                onClick={handleNextRound}
                className="px-3.5 py-1.5 rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 text-[#1C0B02] font-display font-black text-xs sm:text-sm border border-white cursor-pointer whitespace-nowrap"
              >
                Next Round
              </button>
            </div>
          )}

          {phase === 'PICKING' && (
            <button
              type="button"
              onClick={() => launchSpin()}
              className="pointer-events-auto min-h-[44px] short-landscape:min-h-[38px] px-7 rounded-2xl bg-gradient-to-b from-[#FEF08A] via-[#D97706] to-[#92400E] hover:from-[#FFFBEB] hover:to-[#B45309] text-[#1C0B02] border-2 border-[#FEF9C3] shadow-[0_5px_0_#451A03] active:translate-y-0.5 font-display font-black text-base short-landscape:text-sm flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Crown className="w-4 h-4 shrink-0" />
              <span>{activeSpinner.name} Spin Wheel</span>
            </button>
          )}
        </div>
      </main>

      {/* 2P / 3P / 4P CANONICAL CORNER PODS (Top Players Flipped 180°) */}
      {players.map((pl) => {
        const slot = cornerConfigs[pl.index] ?? cornerConfigs[0];
        const flipped = tabletopFlip && slot.isTop;
        const isSpinner = pl.index === spinnerIdx;
        const inkColor = pl.index === 3 ? '#111111' : '#FFFFFF';

        return (
          <div
            key={pl.index}
            className={`absolute ${slot.pos} z-20 w-[196px] sm:w-[224px] short-landscape:w-[190px] rounded-2xl border-[3px] border-[#140902] shadow-[0_6px_0_rgba(0,0,0,0.65)] overflow-hidden ${
              flipped ? 'rotate-180' : ''
            } ${isSpinner && phase === 'PICKING' ? 'ring-[3px] ring-[#FEF08A]' : ''} ${
              pl.lastCorrect === true ? 'ring-[3px] ring-emerald-300' : ''
            }`}
            style={{ backgroundColor: 'rgba(18, 7, 10, 0.92)' }}
          >
            <div
              className="px-2.5 py-1 flex items-center justify-between gap-1 border-b-2 border-[#140902]"
              style={{ backgroundColor: pl.color, color: inkColor }}
            >
              <div className="flex items-center gap-1.5">
                <div className="w-6 h-6 rounded-full bg-white border border-[#140902] flex items-center justify-center shrink-0">
                  <StickmanIcon color={pl.color} size={18} isBot={pl.isBot} />
                </div>
                <span className="font-display font-bold text-xs">{pl.name}</span>
                {isSpinner && <Crown className="w-3.5 h-3.5 fill-amber-200 text-[#140902]" />}
              </div>
              <div className="flex items-center gap-1.5 font-mono font-black text-[11px] tabular-nums">
                <button
                  type="button"
                  disabled={phase === 'SPINNING'}
                  onClick={() => handleToggleBot(pl.index)}
                  className="px-1.5 py-0.5 rounded bg-black/25 hover:bg-black/40 text-[9px] flex items-center gap-0.5 cursor-pointer"
                >
                  {pl.isBot ? <Bot className="w-2.5 h-2.5" /> : <Users className="w-2.5 h-2.5" />}
                  <span>{pl.isBot ? 'BOT' : 'HUM'}</span>
                </button>
                <span>
                  {pl.score}
                  {targetScore > 0 ? `/${targetScore}` : ''}
                </span>
              </div>
            </div>

            <div className="p-1.5 short-landscape:p-1 grid grid-cols-3 gap-1">
              {DECISION_NUMBERS.map((num) => {
                const th = SLICE_THEMES[num];
                const picked = pl.pick === num;
                return (
                  <button
                    key={num}
                    type="button"
                    disabled={phase === 'SPINNING' || phase === 'MATCH_WIN' || pl.isBot}
                    onClick={() => handlePlayerPick(pl.index, num)}
                    className={`relative min-h-[34px] short-landscape:min-h-[28px] rounded-lg font-display font-black text-sm short-landscape:text-xs tabular-nums flex items-center justify-center cursor-pointer disabled:cursor-default border ${
                      picked
                        ? 'ring-2 ring-[#FEF08A] border-white z-10'
                        : 'border-black/40 opacity-85 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: th.cardBg, color: th.ink }}
                  >
                    {picked && <Check className="absolute top-0.5 right-0.5 w-2.5 h-2.5 stroke-[3.5]" />}
                    <span>{num}</span>
                  </button>
                );
              })}
            </div>

            <div className="px-2 pb-1 flex items-center justify-between text-[9px] font-mono text-amber-100/75">
              <span>{pl.pick !== null ? `Picked: ${pl.pick}` : 'Pick number'}</span>
              {phase === 'PICKING' && !pl.isBot && (
                <button
                  type="button"
                  onClick={() =>
                    handlePlayerPick(
                      pl.index,
                      DECISION_NUMBERS[Math.floor(Math.random() * DECISION_NUMBERS.length)],
                    )
                  }
                  className="inline-flex items-center gap-0.5 text-amber-300 hover:underline cursor-pointer"
                >
                  <Dices className="w-2.5 h-2.5" />
                  <span>Rand</span>
                </button>
              )}
            </div>
          </div>
        );
      })}

      {/* CHAMPION OVERLAY */}
      {phase === 'MATCH_WIN' && championIndices.length > 0 && (
        <div className="fixed inset-0 z-40 bg-black/65 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[#1A080C] border-2 border-amber-300 shadow-2xl p-6 text-center space-y-4 animate-pop-in">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-b from-amber-200 to-amber-500 border-2 border-white flex items-center justify-center">
              <Trophy className="w-9 h-9 text-[#1C0B02]" />
            </div>
            <div>
              <div className="text-xs font-mono text-amber-200/75 uppercase">Champion</div>
              <h2 className="font-display text-3xl font-black text-amber-300 mt-0.5">
                {championIndices.map((idx) => players[idx]?.name ?? `P${idx + 1}`).join(' & ')} Wins!
              </h2>
            </div>
            <div className="flex items-center justify-center gap-2 flex-wrap">
              {players.map((pl) => (
                <span
                  key={pl.index}
                  className="px-3 py-1 rounded-xl font-mono font-bold text-xs"
                  style={{
                    backgroundColor: pl.color,
                    color: pl.index === 3 ? '#111111' : '#FFFFFF',
                  }}
                >
                  {pl.name}: {pl.score}
                </span>
              ))}
            </div>
            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={onExit}
                className="flex-1 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 text-white font-display font-bold text-sm cursor-pointer"
              >
                Exit
              </button>
              <button
                type="button"
                onClick={handleRematch}
                className="flex-1 py-2.5 rounded-2xl bg-gradient-to-b from-amber-300 to-amber-500 text-[#1C0B02] font-display font-black text-sm border border-white cursor-pointer"
              >
                Play Again
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STATS MODAL */}
      {showStats && (
        <div
          className="fixed inset-0 z-40 bg-black/65 flex items-center justify-center p-4"
          onClick={() => setShowStats(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-[#1A080C] border-2 border-amber-400/60 shadow-2xl overflow-hidden text-amber-50"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3 border-b border-amber-400/25 flex items-center justify-between">
              <div>
                <h2 className="font-display text-xl font-bold text-amber-200 leading-none">
                  Wheel Stats & Odds
                </h2>
                <p className="text-xs text-amber-100/70 mt-1">
                  52 segments · Rotating extra 4 slots maintain equal 1/6 (16.7%) fairness.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowStats(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-2">
              {DECISION_NUMBERS.map((num) => {
                const th = SLICE_THEMES[num];
                const c = stats.counts[num] ?? 0;
                const pct = stats.totalSpins > 0 ? ((c / stats.totalSpins) * 100).toFixed(1) : '0.0';
                const barW =
                  stats.totalSpins > 0 ? Math.min(100, (c / stats.totalSpins) * 100 * 2.5) : 0;
                return (
                  <div key={num} className="flex items-center gap-2 text-xs font-mono tabular-nums">
                    <span
                      className="w-8 h-6 rounded-md font-display font-bold flex items-center justify-center shrink-0"
                      style={{ backgroundColor: th.cardBg, color: th.ink }}
                    >
                      {num}
                    </span>
                    <div className="relative flex-1 h-4 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="absolute top-0 bottom-0 w-px bg-amber-200/75 z-10"
                        style={{ left: `${16.67 * 2.5}%` }}
                      />
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${barW}%`, backgroundColor: th.bgLight }}
                      />
                    </div>
                    <span className="w-20 text-right">
                      {c} ({pct}%)
                    </span>
                  </div>
                );
              })}
              <div className="flex items-center justify-between pt-3 text-[11px] text-amber-100/65">
                <span>{stats.totalSpins} spins · marker = 16.7%</span>
                <button
                  type="button"
                  onClick={() => {
                    const fresh: SavedStats = {
                      totalSpins: 0,
                      counts: { 1: 0, 2: 0, 5: 0, 10: 0, 20: 0, 40: 0 },
                      history: [],
                    };
                    setStats(fresh);
                    saveStats(fresh);
                  }}
                  className="px-3 py-1 rounded-xl bg-white/10 hover:bg-rose-600/80 text-white font-display font-bold flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
