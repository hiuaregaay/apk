import React, { useEffect, useRef, useState } from 'react';
import Matter from 'matter-js';
import { TwoPlayerGameProps } from '../TwoPlayerProps';

const PHYS_SCALE = 50;
const PLATFORM_WORLD_W = 6.2;
const PLATFORM_WORLD_H = 0.44;
const BEST_STORAGE_KEY = 'clashpop_herostack_best_v1';

interface HeroPart {
  kind: 'circle' | 'rect';
  dx: number;
  dy: number;
  rx: number;
  ry?: number;
}

interface HeroSpec {
  id: number;
  name: string;
  role: 'TANK' | 'FIGHTER' | 'ASSASSIN' | 'MAGE' | 'MM' | 'SUPPORT' | 'LORD';
  colorHex: string;
  accentHex: string;
  w: number;
  h: number;
  shape: 'golem' | 'archer' | 'ninja' | 'mage' | 'knight' | 'angel' | 'turtle' | 'lord' | 'turret' | 'wolf' | 'axe' | 'umbrella' | 'hook' | 'minion' | 'buff' | 'cannon';
  parts: HeroPart[];
  silhouetteParts?: HeroPart[];
}

const ROLE_COLORS: Record<HeroSpec['role'], string> = {
  TANK: '#F59E0B',
  FIGHTER: '#EF4444',
  ASSASSIN: '#A855F7',
  MAGE: '#38BDF8',
  MM: '#FACC15',
  SUPPORT: '#22C55E',
  LORD: '#F97316',
};

const HERO_ROSTER: HeroSpec[] = [
  { id: 1, name: 'TITAN', role: 'TANK', colorHex: '#3B82F6', accentHex: '#FACC15', w: 1.66, h: 1.54, shape: 'golem', parts: [{ kind: 'rect', dx: 0, dy: 0.08, rx: 0.85, ry: 0.78 }] },
  { id: 2, name: 'ELVEN', role: 'MM', colorHex: '#38BDF8', accentHex: '#E0F2FE', w: 1.38, h: 1.56, shape: 'archer', parts: [{ kind: 'rect', dx: 0, dy: 0.06, rx: 0.65, ry: 0.82 }] },
  { id: 3, name: 'BLADE', role: 'ASSASSIN', colorHex: '#9333EA', accentHex: '#FDE047', w: 1.48, h: 1.44, shape: 'ninja', parts: [{ kind: 'rect', dx: 0, dy: 0.06, rx: 0.72, ry: 0.72 }] },
  { id: 4, name: 'STORM', role: 'MAGE', colorHex: '#0EA5E9', accentHex: '#FACC15', w: 1.36, h: 1.62, shape: 'mage', parts: [{ kind: 'rect', dx: 0, dy: 0.08, rx: 0.62, ry: 0.84 }] },
  { id: 5, name: 'VANGUARD', role: 'FIGHTER', colorHex: '#2563EB', accentHex: '#F8FAFC', w: 1.5, h: 1.64, shape: 'knight', parts: [{ kind: 'rect', dx: 0, dy: 0.08, rx: 0.7, ry: 0.82 }] },
  { id: 6, name: 'SERAPH', role: 'SUPPORT', colorHex: '#F472B6', accentHex: '#FEF08A', w: 1.56, h: 1.4, shape: 'angel', parts: [{ kind: 'rect', dx: 0, dy: 0.04, rx: 0.82, ry: 0.68 }] },
  { id: 7, name: 'IRONHOOK', role: 'TANK', colorHex: '#EA580C', accentHex: '#CBD5E1', w: 1.72, h: 1.52, shape: 'hook', parts: [{ kind: 'circle', dx: 0, dy: 0.08, rx: 0.44 }] },
  { id: 8, name: 'JADE', role: 'TANK', colorHex: '#10B981', accentHex: '#FDE047', w: 1.66, h: 1.24, shape: 'turtle', parts: [{ kind: 'rect', dx: 0, dy: 0.14, rx: 0.86, ry: 0.62 }] },
  { id: 9, name: 'SUNLORD', role: 'LORD', colorHex: '#F97316', accentHex: '#FEF08A', w: 1.9, h: 1.76, shape: 'lord', parts: [{ kind: 'rect', dx: 0, dy: 0.06, rx: 0.84, ry: 0.82 }] },
  { id: 10, name: 'TURRET', role: 'TANK', colorHex: '#64748B', accentHex: '#38BDF8', w: 1.42, h: 1.68, shape: 'turret', parts: [{ kind: 'rect', dx: 0, dy: 0.1, rx: 0.7, ry: 0.82 }] },
  { id: 11, name: 'FANG', role: 'ASSASSIN', colorHex: '#475569', accentHex: '#EF4444', w: 1.54, h: 1.38, shape: 'wolf', parts: [{ kind: 'rect', dx: 0, dy: 0.08, rx: 0.78, ry: 0.68 }] },
  { id: 12, name: 'CLEAVER', role: 'FIGHTER', colorHex: '#DC2626', accentHex: '#FCA5A5', w: 1.68, h: 1.56, shape: 'axe', parts: [{ kind: 'rect', dx: 0, dy: 0.06, rx: 0.8, ry: 0.76 }] },
  { id: 13, name: 'LOTUS', role: 'MAGE', colorHex: '#06B6D4', accentHex: '#FBCFE8', w: 1.58, h: 1.48, shape: 'umbrella', parts: [{ kind: 'rect', dx: 0, dy: 0.08, rx: 0.8, ry: 0.7 }] },
  { id: 14, name: 'MINION', role: 'SUPPORT', colorHex: '#22C55E', accentHex: '#FEF08A', w: 1.18, h: 1.24, shape: 'minion', parts: [{ kind: 'circle', dx: 0, dy: 0.08, rx: 0.42 }] },
  { id: 15, name: 'BLUEBUFF', role: 'LORD', colorHex: '#6366F1', accentHex: '#7DD3FC', w: 1.62, h: 1.52, shape: 'buff', parts: [{ kind: 'rect', dx: 0, dy: 0.06, rx: 0.78, ry: 0.76 }] },
  { id: 16, name: 'CANNON', role: 'MM', colorHex: '#EAB308', accentHex: '#1E293B', w: 1.54, h: 1.36, shape: 'cannon', parts: [{ kind: 'rect', dx: 0, dy: 0.1, rx: 0.78, ry: 0.66 }] },
];

const spriteCache = new Map<number, HTMLCanvasElement>();

function extractSilhouetteParts(data: Uint8ClampedArray, size: number): HeroPart[] {
  const parts: HeroPart[] = [];
  const bands = 9;
  const bandH = size / bands;
  for (let b = 0; b < bands; b++) {
    const y0 = Math.floor(b * bandH);
    const y1 = Math.floor((b + 1) * bandH);
    const cols: boolean[] = Array(size).fill(false);
    for (let x = 0; x < size; x++) {
      for (let y = y0; y < y1; y++) {
        if (data[(y * size + x) * 4 + 3] > 28) {
          cols[x] = true;
          break;
        }
      }
    }
    let start = -1;
    for (let x = 0; x <= size; x++) {
      const solid = x < size && cols[x];
      if (solid && start < 0) start = x;
      else if (!solid && start >= 0) {
        const spanW = x - start;
        if (spanW >= 5) {
          parts.push({
            kind: 'rect',
            dx: ((start + x) * 0.5) / size - 0.5,
            dy: ((y0 + y1) * 0.5) / size - 0.5,
            rx: spanW / size,
            ry: (y1 - y0) / size,
          });
        }
        start = -1;
      }
    }
  }
  return parts;
}

function getHeroSprite(spec: HeroSpec): HTMLCanvasElement {
  const cached = spriteCache.get(spec.id);
  if (cached) return cached;

  const size = 220;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 10;

  const fillInk = (fill: string) => {
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.stroke();
  };

  switch (spec.shape) {
    case 'golem':
      ctx.beginPath(); ctx.roundRect(-78, -58, 156, 124, 28); fillInk(spec.colorHex);
      ctx.beginPath(); ctx.roundRect(-48, -76, 96, 48, 16); fillInk(spec.accentHex);
      ctx.beginPath(); ctx.roundRect(-58, -10, 116, 56, 14); fillInk('#1E3A8A');
      break;
    case 'archer':
      ctx.beginPath(); ctx.ellipse(0, 10, 48, 72, 0, 0, Math.PI * 2); fillInk(spec.colorHex);
      ctx.beginPath(); ctx.arc(0, -44, 34, 0, Math.PI * 2); fillInk('#FDE68A');
      ctx.beginPath(); ctx.arc(46, 2, 42, -Math.PI * 0.65, Math.PI * 0.65); ctx.strokeStyle = spec.accentHex; ctx.lineWidth = 12; ctx.stroke();
      ctx.strokeStyle = '#111111'; ctx.lineWidth = 10;
      break;
    case 'ninja':
      ctx.beginPath(); ctx.moveTo(-76, -54); ctx.lineTo(0, -24); ctx.lineTo(76, -54); ctx.lineTo(54, 68); ctx.lineTo(-54, 68); ctx.closePath(); fillInk(spec.colorHex);
      ctx.beginPath(); ctx.arc(0, -34, 32, 0, Math.PI * 2); fillInk('#1E1B4B');
      ctx.beginPath(); ctx.moveTo(-22, -36); ctx.lineTo(22, -36); ctx.strokeStyle = spec.accentHex; ctx.lineWidth = 8; ctx.stroke();
      break;
    case 'mage':
      ctx.beginPath(); ctx.moveTo(-70, -34); ctx.lineTo(0, -88); ctx.lineTo(70, -34); ctx.closePath(); fillInk('#1D4ED8');
      ctx.beginPath(); ctx.roundRect(-42, -30, 84, 102, 22); fillInk(spec.colorHex);
      ctx.beginPath(); ctx.arc(48, 12, 20, 0, Math.PI * 2); fillInk(spec.accentHex);
      break;
    case 'knight':
      ctx.beginPath(); ctx.moveTo(-54, -74); ctx.lineTo(54, -74); ctx.lineTo(64, 56); ctx.lineTo(0, 82); ctx.lineTo(-64, 56); ctx.closePath(); fillInk(spec.colorHex);
      ctx.beginPath(); ctx.moveTo(-36, -6); ctx.lineTo(36, -6); ctx.lineTo(28, 38); ctx.lineTo(0, 56); ctx.lineTo(-28, 38); ctx.closePath(); fillInk(spec.accentHex);
      break;
    case 'angel':
      ctx.beginPath(); ctx.ellipse(-52, -4, 44, 24, -0.45, 0, Math.PI * 2); fillInk('#FFFFFF');
      ctx.beginPath(); ctx.ellipse(52, -4, 44, 24, 0.45, 0, Math.PI * 2); fillInk('#FFFFFF');
      ctx.beginPath(); ctx.arc(0, 8, 42, 0, Math.PI * 2); fillInk(spec.colorHex);
      ctx.beginPath(); ctx.ellipse(0, -56, 30, 9, 0, 0, Math.PI * 2); fillInk(spec.accentHex);
      break;
    case 'turtle':
      ctx.beginPath(); ctx.ellipse(0, 22, 82, 54, 0, Math.PI, 0); ctx.lineTo(82, 46); ctx.lineTo(-82, 46); ctx.closePath(); fillInk(spec.colorHex);
      ctx.beginPath(); ctx.arc(62, 16, 26, 0, Math.PI * 2); fillInk('#86EFAC');
      ctx.beginPath(); ctx.roundRect(-42, -16, 84, 34, 14); fillInk(spec.accentHex);
      break;
    case 'lord':
      ctx.beginPath(); ctx.moveTo(-82, -16); ctx.lineTo(-42, -82); ctx.lineTo(0, -56); ctx.lineTo(42, -82); ctx.lineTo(82, -16); ctx.lineTo(64, 74); ctx.lineTo(-64, 74); ctx.closePath(); fillInk(spec.colorHex);
      ctx.beginPath(); ctx.moveTo(-36, -34); ctx.lineTo(0, -68); ctx.lineTo(36, -34); ctx.lineTo(24, 8); ctx.lineTo(-24, 8); ctx.closePath(); fillInk(spec.accentHex);
      break;
    case 'turret':
      ctx.beginPath(); ctx.moveTo(-58, 76); ctx.lineTo(-42, -42); ctx.lineTo(42, -42); ctx.lineTo(58, 76); ctx.closePath(); fillInk(spec.colorHex);
      ctx.beginPath(); ctx.arc(0, -54, 28, 0, Math.PI * 2); fillInk(spec.accentHex);
      break;
    case 'wolf':
      ctx.beginPath(); ctx.moveTo(-64, -74); ctx.lineTo(-14, -30); ctx.lineTo(14, -30); ctx.lineTo(64, -74); ctx.lineTo(58, 56); ctx.lineTo(0, 74); ctx.lineTo(-58, 56); ctx.closePath(); fillInk(spec.colorHex);
      ctx.beginPath(); ctx.arc(-22, 0, 11, 0, Math.PI * 2); fillInk(spec.accentHex);
      ctx.beginPath(); ctx.arc(22, 0, 11, 0, Math.PI * 2); fillInk(spec.accentHex);
      break;
    case 'axe':
      ctx.beginPath(); ctx.roundRect(-64, -54, 128, 118, 22); fillInk(spec.colorHex);
      ctx.beginPath(); ctx.moveTo(-80, -34); ctx.lineTo(-22, -74); ctx.lineTo(8, -14); ctx.lineTo(-66, 20); ctx.closePath(); fillInk('#E2E8F0');
      break;
    case 'umbrella':
      ctx.beginPath(); ctx.arc(0, -10, 76, Math.PI, 0); ctx.closePath(); fillInk(spec.colorHex);
      ctx.beginPath(); ctx.roundRect(-34, -8, 68, 78, 22); fillInk(spec.accentHex);
      break;
    case 'hook':
      ctx.beginPath(); ctx.arc(-4, 10, 68, 0, Math.PI * 2); fillInk(spec.colorHex);
      ctx.beginPath(); ctx.arc(58, -18, 24, -Math.PI * 0.4, Math.PI * 1.1); ctx.strokeStyle = spec.accentHex; ctx.lineWidth = 14; ctx.stroke();
      ctx.strokeStyle = '#111111'; ctx.lineWidth = 10;
      break;
    case 'minion':
      ctx.beginPath(); ctx.arc(0, 14, 54, 0, Math.PI * 2); fillInk(spec.colorHex);
      ctx.beginPath(); ctx.moveTo(-36, -12); ctx.lineTo(0, -68); ctx.lineTo(36, -12); ctx.closePath(); fillInk(spec.accentHex);
      break;
    case 'buff':
      ctx.beginPath(); ctx.moveTo(0, -78); ctx.lineTo(66, -24); ctx.lineTo(48, 72); ctx.lineTo(-48, 72); ctx.lineTo(-66, -24); ctx.closePath(); fillInk(spec.colorHex);
      ctx.beginPath(); ctx.moveTo(0, -40); ctx.lineTo(28, 6); ctx.lineTo(0, 48); ctx.lineTo(-28, 6); ctx.closePath(); fillInk(spec.accentHex);
      break;
    case 'cannon':
      ctx.beginPath(); ctx.roundRect(-72, -30, 144, 72, 26); fillInk(spec.colorHex);
      ctx.beginPath(); ctx.arc(-38, 42, 26, 0, Math.PI * 2); fillInk(spec.accentHex);
      ctx.beginPath(); ctx.arc(38, 42, 26, 0, Math.PI * 2); fillInk(spec.accentHex);
      break;
  }

  // Expressive eyes
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(-18, -4, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(18, -4, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#111111';
  ctx.beginPath(); ctx.arc(-18, -3, 5.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(18, -3, 5.5, 0, Math.PI * 2); ctx.fill();

  ctx.restore();

  try {
    const data = ctx.getImageData(0, 0, size, size).data;
    const sil = extractSilhouetteParts(data, size);
    if (sil.length > 0) spec.silhouetteParts = sil;
  } catch {
    // fallback
  }

  spriteCache.set(spec.id, canvas);
  return canvas;
}

function createHeroBody(spec: HeroSpec, xWorld: number, yWorld: number, angleRad: number) {
  const partSpecs = spec.silhouetteParts && spec.silhouetteParts.length > 0 ? spec.silhouetteParts : spec.parts;
  const wPx = spec.w * PHYS_SCALE;
  const hPx = spec.h * PHYS_SCALE;
  const parts = partSpecs.map((pt) => {
    const px = pt.dx * wPx;
    const py = pt.dy * hPx;
    if (pt.kind === 'circle') {
      return Matter.Bodies.circle(px, py, Math.max(4, pt.rx * Math.min(wPx, hPx)), {
        friction: 0.96, frictionStatic: 1.0, restitution: 0.01, density: 0.0026,
      });
    }
    const rw = Math.max(6, pt.rx * wPx);
    const rh = Math.max(6, (pt.ry ?? 0.5) * hPx);
    return Matter.Bodies.rectangle(px, py, rw, rh, {
      friction: 0.96, frictionStatic: 1.0, restitution: 0.01, density: 0.0026,
      chamfer: { radius: Math.min(3.5, Math.min(rw, rh) * 0.22) },
    });
  });
  const body = Matter.Body.create({
    parts, friction: 0.96, frictionStatic: 1.0, restitution: 0.01, frictionAir: 0.025, slop: 0.04,
  });
  const comX = body.position.x;
  const comY = body.position.y;
  const ang = -angleRad;
  const cos = Math.cos(ang);
  const sin = Math.sin(ang);
  Matter.Body.setAngle(body, ang);
  Matter.Body.setPosition(body, {
    x: xWorld * PHYS_SCALE + comX * cos - comY * sin,
    y: -yWorld * PHYS_SCALE + comX * sin + comY * cos,
  });
  return { body, comXWorld: comX / PHYS_SCALE, comYWorld: comY / PHYS_SCALE };
}

export const HeroStack2D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  paused = false,
  onScoreChange,
  onGameOver,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pausedRef = useRef(Boolean(paused));
  pausedRef.current = Boolean(paused);
  const [bestCount, setBestCount] = useState<number>(() => {
    try { return Number(localStorage.getItem(BEST_STORAGE_KEY) ?? '0') || 0; } catch { return 0; }
  });
  const bestRef = useRef(bestCount);
  const actionRef = useRef({ moveDir: 0, dragX: null as number | null, rotate: false, drop: false });
  const pointerDownRef = useRef(false);
  const callbacksRef = useRef({ onScoreChange, onGameOver, audio });
  callbacksRef.current = { onScoreChange, onGameOver, audio };

  const [hud, setHud] = useState({
    turn: 1 as 1 | 2,
    stacked: 0,
    hero: HERO_ROSTER[0],
    phase: 'aim' as 'aim' | 'settling' | 'round_over',
    banner: 'BLUE DROP · STACK THE SQUAD!',
  });

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    HERO_ROSTER.forEach((h) => getHeroSprite(h));

    let viewW = Math.max(280, container.clientWidth);
    let viewH = Math.max(360, container.clientHeight);
    let dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    const resize = () => {
      viewW = Math.max(280, container.clientWidth);
      viewH = Math.max(360, container.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 1.15);
      canvas.width = Math.round(viewW * dpr);
      canvas.height = Math.round(viewH * dpr);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const makeWorld = () => {
      const eng = Matter.Engine.create({
        gravity: { x: 0, y: 1.08, scale: 0.001 },
        positionIterations: 8,
        velocityIterations: 6,
      });
      Matter.World.add(eng.world, Matter.Bodies.rectangle(0, 0.7 * PHYS_SCALE, PLATFORM_WORLD_W * PHYS_SCALE, 1.4 * PHYS_SCALE, {
        isStatic: true, friction: 0.98, frictionStatic: 1.0, restitution: 0.01,
      }));
      return eng;
    };

    let engine = makeWorld();
    interface Piece { body: Matter.Body; spec: HeroSpec; comXWorld: number; comYWorld: number; squashAge: number }
    interface Particle2D {
      x: number;
      y: number;
      vx: number;
      vy: number;
      r: number;
      color: string;
      life: number;
      maxLife: number;
      isStar?: boolean;
      gravity?: number;
    }
    let pieces: Piece[] = [];
    const particles: Particle2D[] = [];

    const spawnBurst = (wx: number, wy: number, color: string, count = 14, speed = 3.8) => {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.4 + Math.random() * 0.9);
        particles.push({
          x: wx, y: wy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          r: 0.08 + Math.random() * 0.08, color: i % 3 === 0 ? '#FFFFFF' : color,
          life: 0.45 + Math.random() * 0.2, maxLife: 0.65, gravity: 5.5,
        });
      }
    };

    const spawnStarPuff = (wx: number, wy: number) => {
      const angles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
      for (const a of angles) {
        particles.push({
          x: wx + Math.cos(a) * 0.35, y: wy + Math.sin(a) * 0.35,
          vx: Math.cos(a) * 2.4, vy: Math.sin(a) * 2.4,
          r: 0.24, color: '#FFFFFF', life: 0.46, maxLife: 0.46, isStar: true, gravity: 0.6,
        });
      }
    };

    const shuffle = (excludeId?: number) => {
      const arr = [...HERO_ROSTER];
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      if (excludeId !== undefined && arr.length > 1 && arr[arr.length - 1].id === excludeId) {
        [arr[0], arr[arr.length - 1]] = [arr[arr.length - 1], arr[0]];
      }
      return arr;
    };
    let deck = shuffle();
    const draw = () => {
      if (deck.length === 0) deck = shuffle(cur?.id);
      return deck.pop()!;
    };

    let cur = draw();
    let turn: 1 | 2 = 1;
    let lastDropper: 1 | 2 = 1;
    let w1 = 0; let w2 = 0;
    let phase: 'aim' | 'settling' | 'round_over' = 'aim';
    let aimX = 0; let aimAngle = 0; let visAngle = 0; let glide = 0; let moved = false;
    let settleElapsed = 0; let resetTimer = 0; let peakY = 0.8; let cpuWait = 0.65;
    let done = false; let banner = 'BLUE TURN · DROP HERO!';
    let camY = 2.6; let spanW = 7.4;

    callbacksRef.current.onScoreChange(0, 0, 'Best of 3 · 16 MOBA Heroes');
    const getSpawnY = () => Math.max(4.6, peakY + 2.35);
    const sync = () => setHud({ turn, stacked: pieces.length, hero: cur, phase, banner });
    sync();

    const nextTurn = (nt: 1 | 2) => {
      turn = nt;
      actionRef.current = { moveDir: 0, dragX: null, rotate: false, drop: false };
      cur = draw();
      aimX = 0; aimAngle = 0; visAngle = 0; glide = Math.random() * Math.PI * 2; moved = false;
      cpuWait = 0.55 + Math.random() * 0.45;
      phase = 'aim';
      banner = `${nt === 1 ? 'BLUE' : mode === 'vs_cpu' ? 'CPU' : 'RED'} · DROP ${cur.name}!`;
      sync();
    };

    const release = () => {
      if (phase !== 'aim' || done) return;
      const { body, comXWorld, comYWorld } = createHeroBody(cur, aimX, getSpawnY(), aimAngle);
      Matter.World.add(engine.world, body);
      lastDropper = turn;
      pieces.push({ body, spec: cur, comXWorld, comYWorld, squashAge: 99 });
      phase = 'settling'; settleElapsed = 0;
      callbacksRef.current.audio.playBounce();
      banner = 'HOLDING LANE...';
      sync();
    };

    let last = performance.now(); let elapsed = 0; let raf = 0;
    const frame = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.001, (now - last) / 1000));
      last = now;
      if (!pausedRef.current) {
        elapsed += dt;
        Matter.Engine.update(engine, dt * 500);
        Matter.Engine.update(engine, dt * 500);

      let topY = 0.5; let fellOff = false; let fellX = 0;
      for (const p of pieces) {
        if (p.squashAge < 1) p.squashAge += dt;
        const wy = -p.body.position.y / PHYS_SCALE;
        const wx = p.body.position.x / PHYS_SCALE;
        if (Math.hypot(p.body.velocity.x, p.body.velocity.y) < 0.25 && Math.abs(p.body.angularVelocity) < 0.025) {
          Matter.Body.setAngularVelocity(p.body, p.body.angularVelocity * 0.85);
        }
        if (wy + p.spec.h * 0.5 > topY) topY = wy + p.spec.h * 0.5;
        if (wy < -1.8 || Math.abs(wx) > 5.2) {
          fellOff = true;
          fellX = Math.max(-4, Math.min(4, wx));
        }
      }
      peakY += (Math.max(0.8, topY) - peakY) * Math.min(1, dt * 6);

      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.life -= dt;
        if (pt.life <= 0) { particles.splice(i, 1); continue; }
        pt.vy -= (pt.gravity ?? 5.5) * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
      }

      if (!done) {
        if (phase === 'round_over') {
          resetTimer -= dt;
          if (resetTimer <= 0) {
            pieces = [];
            Matter.World.clear(engine.world, false);
            Matter.Engine.clear(engine);
            engine = makeWorld();
            peakY = 0.8;
            nextTurn((w1 + w2) % 2 === 0 ? 1 : 2);
          }
        } else if (fellOff) {
          const loser = lastDropper;
          const winner: 1 | 2 = loser === 1 ? 2 : 1;
          if (winner === 1) w1++; else w2++;
          callbacksRef.current.audio.playExplosion();
          spawnBurst(fellX, 0, winner === 1 ? '#1DA1E8' : '#F25041', 22, 5.2);
          callbacksRef.current.onScoreChange(w1, w2, `Stacked ${pieces.length} Heroes!`);
          if (w1 >= 2 || w2 >= 2) {
            done = true; phase = 'round_over';
            banner = winner === 1 ? 'BLUE VICTORY!' : mode === 'vs_cpu' ? 'CPU VICTORY!' : 'RED VICTORY!';
            sync();
            callbacksRef.current.onGameOver(winner, winner === 1 ? 'Blue Squad Wins!' : 'Red Squad Wins!', w1, w2);
          } else {
            phase = 'round_over'; resetTimer = 1.3;
            banner = `${loser === 1 ? 'BLUE' : 'RED'} FELL! POINT ${winner === 1 ? 'BLUE' : 'RED'}`;
            sync();
          }
        } else if (phase === 'aim') {
          if (actionRef.current.dragX !== null) {
            aimX = actionRef.current.dragX; actionRef.current.dragX = null; moved = true;
          } else if (actionRef.current.moveDir !== 0) {
            aimX = Math.max(-2.9, Math.min(2.9, aimX + actionRef.current.moveDir * 3.6 * dt)); moved = true;
          } else if (!moved && !(mode === 'vs_cpu' && turn === 2)) {
            glide += dt * 1.5; aimX = Math.sin(glide) * 2.1;
          }
          if (actionRef.current.rotate) {
            actionRef.current.rotate = false; aimAngle -= Math.PI / 4; callbacksRef.current.audio.playUiClick();
          }
          visAngle += (aimAngle - visAngle) * Math.min(1, dt * 18);
          if (mode === 'vs_cpu' && turn === 2) {
            cpuWait -= dt;
            const target = pieces.length === 0 ? 0 : Math.max(-2.3, Math.min(2.3, pieces[pieces.length - 1].body.position.x / PHYS_SCALE + (Math.random() - 0.5) * 0.8));
            aimX += (target - aimX) * Math.min(1, dt * 5);
            if (cpuWait <= 0) release();
          } else if (actionRef.current.drop) {
            actionRef.current.drop = false; release();
          }
        } else if (phase === 'settling') {
          settleElapsed += dt;
          const maxSpd = pieces.reduce((acc, p) => Math.max(acc, Math.hypot(p.body.velocity.x, p.body.velocity.y) + Math.abs(p.body.angularVelocity) * 28), 0);
          const lp = pieces[pieces.length - 1];
          const landed = lp ? -lp.body.position.y / PHYS_SCALE < getSpawnY() - 0.55 : true;
          if ((settleElapsed >= 0.85 && landed && maxSpd < 0.85) || settleElapsed >= 3.8) {
            if (pieces.length > bestRef.current) {
              bestRef.current = pieces.length; setBestCount(pieces.length);
              try { localStorage.setItem(BEST_STORAGE_KEY, String(pieces.length)); } catch { /* ignore */ }
            }
            callbacksRef.current.audio.playCoin();
            if (lp) {
              lp.squashAge = 0;
              const lx = lp.body.position.x / PHYS_SCALE;
              const ly = -lp.body.position.y / PHYS_SCALE;
              spawnStarPuff(lx, ly);
              spawnBurst(lx, ly, '#FACC15', 8, 2.8);
            }
            nextTurn(turn === 1 ? 2 : 1);
          }
        }
      }
      }

      spanW += (7.4 + Math.max(0, peakY - 4.0) * 0.45 - spanW) * Math.min(1, dt * 4);
      const pxU = Math.min(viewW / spanW, viewH / (spanW * 1.15));
      camY += (Math.max(2.3, (peakY + 0.5) * 0.58 + 1.0) - camY) * Math.min(1, dt * 4);
      const sx = (wx: number) => viewW * 0.5 + wx * pxU;
      const sy = (wy: number) => viewH * 0.52 - (wy - camY) * pxU;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // Bright cartoon bold-ink sky gradient
      const grad = ctx.createLinearGradient(0, 0, 0, viewH);
      grad.addColorStop(0, '#58B6F0');
      grad.addColorStop(0.6, '#A6E1FA');
      grad.addColorStop(1, '#E6F7FF');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, viewW, viewH);

      // Subtle glowing lane arches
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.16)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(viewW * 0.5, sy(0), 2.8 * pxU, Math.PI, 0); ctx.stroke();

      if (phase === 'aim' && !done) {
        ctx.save(); ctx.strokeStyle = 'rgba(250,204,21,0.45)'; ctx.lineWidth = 2; ctx.setLineDash([6, 6]);
        ctx.beginPath(); ctx.moveTo(sx(aimX), sy(getSpawnY() - 0.5)); ctx.lineTo(sx(aimX), sy(0)); ctx.stroke(); ctx.restore();
      }

      // Golden Marble Turret Platform Beam
      const bW = PLATFORM_WORLD_W * pxU; const bH = PLATFORM_WORLD_H * pxU;
      const bL = sx(-PLATFORM_WORLD_W * 0.5); const bT = sy(0);
      ctx.fillStyle = '#F59E0B'; ctx.strokeStyle = '#111111'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(bL, bT, bW, bH, 10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FEF08A'; ctx.fillRect(bL + 8, bT + 4, bW - 16, Math.max(4, bH * 0.24));

      for (const p of pieces) {
        const sp = getHeroSprite(p.spec);
        ctx.save();
        ctx.translate(sx(p.body.position.x / PHYS_SCALE), sy(-p.body.position.y / PHYS_SCALE));
        ctx.rotate(p.body.angle);
        if (p.squashAge < 0.45) {
          const sq = Math.sin(p.squashAge * 24) * Math.exp(-p.squashAge * 8) * 0.14;
          ctx.scale(1 + sq, 1 - sq);
        }
        ctx.drawImage(sp, (-p.comXWorld - p.spec.w * 0.5) * pxU, (-p.comYWorld - p.spec.h * 0.5) * pxU, p.spec.w * pxU, p.spec.h * pxU);
        ctx.restore();
      }
      if (phase === 'aim' && !done) {
        const sp = getHeroSprite(cur);
        const breath = Math.sin(elapsed * 4.6) * 0.035;
        ctx.save();
        ctx.translate(sx(aimX), sy(getSpawnY() + Math.sin(elapsed * 4) * 0.06));
        ctx.rotate(-visAngle);
        ctx.scale(1 + breath, 1 - breath);
        ctx.drawImage(sp, -cur.w * 0.5 * pxU, -cur.h * 0.5 * pxU, cur.w * pxU, cur.h * pxU);
        ctx.restore();
      }

      for (const pt of particles) {
        const alpha = Math.max(0, pt.life / pt.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        const px = sx(pt.x);
        const py = sy(pt.y);
        if (pt.isStar) {
          const r = pt.r * pxU * (0.65 + (1 - alpha) * 0.45);
          ctx.translate(px, py);
          ctx.beginPath();
          for (let i = 0; i < 8; i++) {
            const rad = i % 2 === 0 ? r : r * 0.36;
            const a = (i * Math.PI) / 4;
            if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
            else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
          }
          ctx.closePath();
          ctx.fillStyle = pt.color;
          ctx.strokeStyle = '#111111';
          ctx.lineWidth = 2;
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(px, py, pt.r * pxU, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.globalAlpha = 1;

      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); Matter.World.clear(engine.world, false); Matter.Engine.clear(engine); };
  }, [mode, roundKey]);

  const rotated = mode === 'local_2p' && flipTopPlayer && hud.turn === 2;
  const active = hud.phase === 'aim' && !(mode === 'vs_cpu' && hud.turn === 2);
  const trigger = (k: 'l' | 'r' | 's' | 'rot' | 'drop') => {
    if (!active) return; audio.unlock();
    if (k === 'l') actionRef.current.moveDir = -1;
    else if (k === 'r') actionRef.current.moveDir = 1;
    else if (k === 's') actionRef.current.moveDir = 0;
    else if (k === 'rot') actionRef.current.rotate = true;
    else actionRef.current.drop = true;
  };

  const turnBorderHex = hud.turn === 2 ? '#F25041' : '#1DA1E8';

  return (
    <div
      className="relative w-full h-full bg-[#A6E1FA] overflow-hidden select-none touch-none"
      style={{ boxShadow: `inset 0 0 0 9px ${turnBorderHex}` }}
    >
      <div
        ref={containerRef}
        className={`relative w-full h-full transition-transform duration-500 ease-in-out ${rotated ? 'rotate-180' : 'rotate-0'}`}
        onPointerDown={(e) => {
          if (!active) return; pointerDownRef.current = true;
          const rect = e.currentTarget.getBoundingClientRect();
          const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
          actionRef.current.dragX = Math.max(-3, Math.min(3, (rotated ? -nx : nx) * 3.8));
        }}
        onPointerMove={(e) => {
          if (!pointerDownRef.current || !active) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
          actionRef.current.dragX = Math.max(-3, Math.min(3, (rotated ? -nx : nx) * 3.8));
        }}
        onPointerUp={() => { pointerDownRef.current = false; }}
        onPointerCancel={() => { pointerDownRef.current = false; }}
      >
        <canvas ref={canvasRef} className="block w-full h-full" />
        <div className="pointer-events-none absolute top-2.5 inset-x-0 border-b-2 border-dashed border-[#232A32]/20 px-4 pb-1 flex items-center justify-between text-[11px] font-display font-bold text-[#232A32] z-10">
          <span className="px-2 py-0.5 rounded-full bg-white/90 border-2 border-[#232A32] shadow-[0_2px_0_#232A32]">⚔️ Best: {bestCount}</span>
          <span className="px-2 py-0.5 rounded-full bg-[#F5B422] border-2 border-[#232A32] shadow-[0_2px_0_#232A32]">HEROES: {hud.stacked}</span>
        </div>
        {active && (
          <div className="pointer-events-none absolute top-10 left-1/2 -translate-x-1/2 z-20">
            <div
              key={`${hud.turn}-${hud.stacked}`}
              className="animate-turn-dome px-4 py-1 rounded-full bg-white border-[3px] border-[#232A32] shadow-[0_3px_0_#232A32] font-display font-bold text-[11px] uppercase tracking-wide whitespace-nowrap"
              style={{ color: turnBorderHex }}
            >
              {hud.turn === 1 ? 'Blue Turn · Drag or Tap Drop' : 'Red Turn · Drag or Tap Drop'}
            </div>
          </div>
        )}
        <div onPointerDown={(e) => e.stopPropagation()} className="pointer-events-none absolute bottom-2.5 inset-x-2 z-20 flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2 max-w-md mx-auto w-full px-0.5">
            <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white border-[2.5px] border-[#232A32] shadow-[0_3px_0_#232A32]">
              <span className="text-[10px] font-display font-bold text-[#232A32]">{hud.hero.name}</span>
              <span style={{ backgroundColor: ROLE_COLORS[hud.hero.role] }} className="px-1.5 py-0.5 rounded-full text-[8px] font-display font-bold text-[#232A32] border border-[#232A32] uppercase">{hud.hero.role}</span>
            </div>
            <div className="px-2.5 py-0.5 rounded-full bg-[#F5B422] border-[2.5px] border-[#232A32] shadow-[0_3px_0_#232A32] text-[10px] font-display font-bold text-[#232A32] truncate max-w-[55%]">{hud.banner}</div>
          </div>
          <div className={`w-full max-w-md mx-auto flex items-center justify-center gap-2 ${active ? 'opacity-100 pointer-events-auto' : 'opacity-45 pointer-events-none'}`}>
            <button type="button" onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); trigger('l'); }} onPointerUp={() => trigger('s')} onPointerLeave={() => trigger('s')} className="px-4 py-2.5 rounded-xl bg-white text-[#232A32] font-display font-bold text-sm border-[3px] border-[#232A32] shadow-[0_3px_0_#232A32] cursor-pointer">◀</button>
            <button type="button" onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); trigger('rot'); }} className="px-3.5 py-2.5 rounded-xl bg-[#F5B422] text-[#232A32] font-display font-bold text-xs border-[3px] border-[#232A32] shadow-[0_3px_0_#232A32] cursor-pointer">↻ ROTATE</button>
            <button type="button" onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); trigger('drop'); }} className={`flex-1 max-w-[165px] py-2.5 rounded-2xl font-display font-bold text-sm border-[3px] border-[#232A32] shadow-[0_4px_0_#232A32] cursor-pointer text-white ${hud.turn === 2 ? 'bg-[#F25041]' : 'bg-[#1DA1E8]'}`}>DROP!</button>
            <button type="button" onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); trigger('r'); }} onPointerUp={() => trigger('s')} onPointerLeave={() => trigger('s')} className="px-4 py-2.5 rounded-xl bg-white text-[#232A32] font-display font-bold text-sm border-[3px] border-[#232A32] shadow-[0_3px_0_#232A32] cursor-pointer">▶</button>
          </div>
        </div>
      </div>
    </div>
  );
};
