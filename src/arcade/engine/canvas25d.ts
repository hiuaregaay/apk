import { CharacterId, GraphicsQuality, PlayerColorSpec } from '../types';

export type PatternTheme =
  | 'stone'
  | 'grass'
  | 'kitchen'
  | 'lava_rock'
  | 'wood'
  | 'cavern'
  | 'studio'
  | 'factory'
  | 'mansion'
  | 'ice'
  | 'sand'
  | 'cyber';

const patternCache = new Map<PatternTheme, HTMLCanvasElement>();
const ctxPatternCache = new WeakMap<CanvasRenderingContext2D, Map<PatternTheme, CanvasPattern>>();

let shadowStampCanvas: HTMLCanvasElement | null = null;
function getShadowStamp(): HTMLCanvasElement {
  if (shadowStampCanvas) return shadowStampCanvas;
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const sctx = c.getContext('2d')!;
  const grad = sctx.createRadialGradient(48, 48, 4, 48, 48, 46);
  grad.addColorStop(0, 'rgba(35, 42, 50, 0.56)');
  grad.addColorStop(0.6, 'rgba(35, 42, 50, 0.26)');
  grad.addColorStop(1, 'rgba(35, 42, 50, 0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 96, 96);
  shadowStampCanvas = c;
  return c;
}

export function getPatternTile(theme: PatternTheme): HTMLCanvasElement {
  const cached = patternCache.get(theme);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  if (theme === 'grass') {
    ctx.fillStyle = '#4EBA4B';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#5ECA59';
    ctx.fillRect(0, 0, 64, 128);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    for (let i = 0; i < 12; i++) {
      const gx = (i * 37) % 120;
      const gy = (i * 53) % 120;
      ctx.fillRect(gx, gy, 4, 8);
      ctx.fillRect(gx + 5, gy + 2, 3, 6);
    }
    ctx.fillStyle = '#FFE866';
    ctx.strokeStyle = '#232A32';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(24, 96, 3.2, 0, Math.PI * 2);
    ctx.arc(102, 34, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (theme === 'kitchen') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#DCE8F3';
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillRect(64, 64, 64, 64);
    ctx.strokeStyle = 'rgba(35,42,50,0.22)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(0, 0, 64, 64);
    ctx.strokeRect(64, 0, 64, 64);
    ctx.strokeRect(0, 64, 64, 64);
    ctx.strokeRect(64, 64, 64, 64);
  } else if (theme === 'wood') {
    ctx.fillStyle = '#C98A4B';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#D99B5A';
    ctx.fillRect(0, 0, 128, 30);
    ctx.fillRect(0, 64, 128, 30);
    ctx.strokeStyle = 'rgba(35,42,50,0.28)';
    ctx.lineWidth = 2.5;
    for (let y = 0; y < 128; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(128, y);
      ctx.stroke();
    }
  } else if (theme === 'mansion') {
    ctx.fillStyle = '#9C7152';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#B08362';
    ctx.fillRect(0, 0, 64, 32);
    ctx.fillRect(64, 32, 64, 32);
    ctx.fillRect(0, 64, 64, 32);
    ctx.fillRect(64, 96, 64, 32);
    ctx.strokeStyle = 'rgba(35,42,50,0.28)';
    ctx.lineWidth = 2.4;
    for (let y = 0; y < 128; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(128, y);
      ctx.stroke();
    }
  } else if (theme === 'sand') {
    ctx.fillStyle = '#F2D28B';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#E8C270';
    ctx.fillRect(4, 4, 58, 58);
    ctx.fillRect(66, 66, 58, 58);
    ctx.strokeStyle = 'rgba(35,42,50,0.22)';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(1, 1, 62, 62);
    ctx.strokeRect(65, 65, 62, 62);
    ctx.strokeRect(65, 1, 62, 62);
    ctx.strokeRect(1, 65, 62, 62);
  } else if (theme === 'cavern') {
    ctx.fillStyle = '#4B6587';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#5B789E';
    ctx.beginPath();
    ctx.moveTo(10, 14);
    ctx.lineTo(54, 8);
    ctx.lineTo(62, 52);
    ctx.lineTo(16, 58);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(72, 68);
    ctx.lineTo(118, 72);
    ctx.lineTo(112, 118);
    ctx.lineTo(66, 112);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(35,42,50,0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, 128, 128);
  } else if (theme === 'lava_rock') {
    ctx.fillStyle = '#6B4842';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = 'rgba(255, 152, 66, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 28);
    ctx.lineTo(44, 50);
    ctx.lineTo(94, 32);
    ctx.lineTo(128, 56);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(16, 74, 44, 38);
    ctx.fillRect(74, 14, 38, 30);
  } else if (theme === 'factory') {
    ctx.fillStyle = '#7A8CA0';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#232A32';
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.25;
    ctx.strokeRect(1, 1, 62, 62);
    ctx.strokeRect(65, 65, 62, 62);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#A3B4C6';
    for (let x = 16; x < 128; x += 32) {
      for (let y = 16; y < 128; y += 32) {
        ctx.beginPath();
        ctx.arc(x, y, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (theme === 'ice') {
    ctx.fillStyle = '#A6E1FA';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#DBF4FF';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(64, 0);
    ctx.lineTo(32, 64);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(64, 64);
    ctx.lineTo(128, 64);
    ctx.lineTo(96, 128);
    ctx.closePath();
    ctx.fill();
  } else if (theme === 'cyber') {
    ctx.fillStyle = '#3C5F8F';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 128; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 128);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(128, i);
      ctx.stroke();
    }
  } else if (theme === 'studio') {
    ctx.fillStyle = '#F2F7FC';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#DCE8F3';
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillRect(64, 64, 64, 64);
  } else {
    ctx.fillStyle = '#8FA1B3';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#A3B4C5';
    ctx.fillRect(3, 3, 58, 58);
    ctx.fillRect(67, 67, 58, 58);
    ctx.strokeStyle = 'rgba(35,42,50,0.28)';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(0, 0, 64, 64);
    ctx.strokeRect(64, 64, 64, 64);
  }

  patternCache.set(theme, c);
  return c;
}

export function fillPatternRect(
  ctx: CanvasRenderingContext2D,
  theme: PatternTheme,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  let themeMap = ctxPatternCache.get(ctx);
  if (!themeMap) {
    themeMap = new Map();
    ctxPatternCache.set(ctx, themeMap);
  }
  let pat = themeMap.get(theme);
  if (!pat) {
    const tile = getPatternTile(theme);
    pat = ctx.createPattern(tile, 'repeat') ?? undefined;
    if (pat) themeMap.set(theme, pat);
  }
  if (pat) {
    ctx.fillStyle = pat;
    ctx.fillRect(x, y, w, h);
  }
}

export function drawSoftShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  alpha = 0.38,
): void {
  const sx = Math.max(2, rx);
  const sy = Math.max(2, ry);
  const prevAlpha = ctx.globalAlpha;
  ctx.globalAlpha = prevAlpha * alpha;
  ctx.drawImage(getShadowStamp(), x - sx, y - sy, sx * 2, sy * 2);
  ctx.globalAlpha = prevAlpha;
}

export function drawBlock25D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  depth: number,
  topColor: string,
  sideColor: string,
  borderColor = '#232A32',
  radius = 10,
): void {
  // Grounded crisp bold-ink drop shadow
  ctx.fillStyle = 'rgba(35, 42, 50, 0.24)';
  ctx.beginPath();
  ctx.roundRect(x + 4, y + depth + 5, w, h, radius);
  ctx.fill();

  // Extruded front face
  ctx.fillStyle = sideColor;
  ctx.beginPath();
  ctx.roundRect(x, y + depth, w, h, radius);
  ctx.fill();
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 3.2;
  ctx.stroke();

  // Top face with flat cel specular bevel highlight
  ctx.fillStyle = topColor;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 3, Math.max(2, w - 6), Math.max(3, h * 0.36), Math.max(2, radius - 2));
  ctx.fill();

  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.stroke();
}

export function drawCylinder25D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  depth: number,
  topColor: string,
  sideColor: string,
  borderColor = '#232A32',
): void {
  drawSoftShadow(ctx, cx + 2, cy + depth + 4, r * 1.18, r * 0.94, 0.28);

  // Cylinder side wall
  ctx.fillStyle = sideColor;
  ctx.beginPath();
  ctx.ellipse(cx, cy + depth, r, r * 0.86, 0, 0, Math.PI);
  ctx.lineTo(cx - r, cy);
  ctx.lineTo(cx + r, cy);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 3.2;
  ctx.stroke();

  // Top cap with crisp flat cel highlight arc
  ctx.fillStyle = topColor;
  ctx.beginPath();
  ctx.ellipse(cx, cy, r, r * 0.86, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.14, cy - r * 0.18, r * 0.62, r * 0.42, -0.35, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.ellipse(cx, cy, r, r * 0.86, 0, 0, Math.PI * 2);
  ctx.stroke();
}

export interface Character25DOptions {
  x: number;
  y: number;
  altitudeZ?: number; // jump elevation in px
  vx?: number;
  vy?: number;
  facingX: number;
  facingY: number;
  radius?: number;
  time: number;
  characterId: CharacterId;
  color: PlayerColorSpec;
  alive?: boolean;
  dashing?: boolean;
  stunned?: boolean;
  shielded?: boolean;
  hitFlash?: boolean;
  invulnBlink?: boolean;
  crown?: boolean;
  hpRatio?: number;
  showHpBar?: boolean;
  slimeStyle?: boolean;
  chefHat?: boolean;
  bugStyle?: boolean;
  carryLabel?: string;
  carryColor?: string;
  scale?: number;
}

export function drawCharacter25D(
  ctx: CanvasRenderingContext2D,
  opts: Character25DOptions,
): void {
  if (opts.alive === false) return;
  if (opts.invulnBlink && Math.floor(opts.time * 18) % 2 === 0) return;

  const r = (opts.radius ?? 19) * (opts.scale ?? 1);
  const alt = Math.max(0, opts.altitudeZ ?? 0);
  const speed = Math.hypot(opts.vx ?? 0, opts.vy ?? 0);
  const moving = speed > 15;
  const runPhase = opts.time * (moving ? 15 : 4);
  const bob = moving ? Math.abs(Math.sin(runPhase)) * 3.5 : Math.sin(opts.time * 3.5) * 1.4;
  const drawY = opts.y - alt - bob;

  const ang = Math.atan2(opts.facingY, opts.facingX);
  const fx = Math.cos(ang);
  const fy = Math.sin(ang);

  // 1. Ground shadow & bright player identification foot halo
  const shadowScale = Math.max(0.45, 1 - alt / 110);
  drawSoftShadow(ctx, opts.x, opts.y + r * 0.62, r * 1.05 * shadowScale, r * 0.62 * shadowScale, 0.36);

  ctx.save();
  ctx.strokeStyle = opts.color.hex;
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.ellipse(opts.x, opts.y + r * 0.48, r * 1.02, r * 0.62, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = opts.color.hex;
  ctx.beginPath();
  ctx.arc(opts.x + fx * (r * 1.08), opts.y + r * 0.48 + fy * (r * 0.65), 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(opts.x, drawY);

  if (opts.dashing) {
    ctx.rotate(ang);
    ctx.scale(1.22, 0.82);
    ctx.rotate(-ang);
  } else if (alt > 8) {
    ctx.scale(0.92, 1.12);
  } else if (opts.slimeStyle) {
    const jiggle = Math.sin(opts.time * 10 + opts.x * 0.05) * 0.07;
    ctx.scale(1 + jiggle, 1 - jiggle);
  }

  const bodyCol = opts.hitFlash ? '#ffffff' : opts.color.hex;
  const darkCol = opts.hitFlash ? '#e2e8f0' : opts.color.darkHex;

  if (opts.slimeStyle) {
    ctx.fillStyle = darkCol;
    ctx.beginPath();
    ctx.ellipse(0, 4, r * 1.05, r * 0.88, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = bodyCol;
    ctx.beginPath();
    ctx.ellipse(0, -1, r * 1.02, r * 0.92, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.48)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.34, -r * 0.42, r * 0.28, r * 0.14, -0.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#232A32';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(0, -1, r * 1.02, r * 0.92, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (opts.bugStyle) {
    const wingFlap = Math.sin(opts.time * 24) * 0.25;
    ctx.save();
    ctx.fillStyle = 'rgba(224,242,254,0.85)';
    ctx.strokeStyle = '#232A32';
    ctx.lineWidth = 2.2;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * r * 0.65, -2);
      ctx.rotate(side * (0.45 + wingFlap));
      ctx.beginPath();
      ctx.ellipse(side * 6, 0, r * 0.52, r * 0.26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    ctx.fillStyle = darkCol;
    ctx.beginPath();
    ctx.arc(0, 4, r * 0.94, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = bodyCol;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#232A32';
    ctx.beginPath();
    ctx.arc(-r * 0.35, 3, 3.2, 0, Math.PI * 2);
    ctx.arc(r * 0.35, 3, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#232A32';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    const stride = moving ? Math.sin(runPhase) * 5 : 0;
    const perpX = -fy;
    const perpY = fx;
    ctx.fillStyle = '#2E3742';
    ctx.strokeStyle = '#232A32';
    ctx.lineWidth = 2.6;
    for (const side of [-1, 1]) {
      const footX = perpX * (r * 0.44 * side) + fx * (stride * side);
      const footY = r * 0.56 + perpY * (r * 0.22 * side) + fy * (stride * side);
      ctx.beginPath();
      ctx.arc(footX, footY, r * 0.26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    if (opts.characterId === 'blaze_fox') {
      const wag = Math.sin(opts.time * 10) * 0.25;
      ctx.save();
      ctx.translate(-fx * r * 0.8, -fy * r * 0.55);
      ctx.rotate(ang + Math.PI + wag);
      ctx.fillStyle = bodyCol;
      ctx.strokeStyle = '#232A32';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(6, 0, r * 0.48, r * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(12, 0, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (opts.characterId === 'shadow_ninja') {
      ctx.save();
      ctx.strokeStyle = '#F25041';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-fx * r * 0.5, -fy * r * 0.3);
      ctx.quadraticCurveTo(
        -fx * r * 1.15,
        -fy * r * 0.8 + Math.sin(opts.time * 12) * 5,
        -fx * r * 1.45,
        -fy * r * 0.95 + Math.cos(opts.time * 12) * 4,
      );
      ctx.stroke();
      ctx.restore();
    }

    // Torso cylinder extrusion + bold-ink cel highlight
    ctx.fillStyle = darkCol;
    ctx.beginPath();
    ctx.ellipse(0, 5.5, r * 0.92, r * 0.82, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = bodyCol;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.92, r * 0.82, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.18, -r * 0.2, r * 0.55, r * 0.38, -0.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#232A32';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.92, r * 0.82, 0, 0, Math.PI * 2);
    ctx.stroke();

    const punch = opts.dashing ? 7 : moving ? Math.sin(runPhase) * 4 : 0;
    for (const side of [-1, 1]) {
      const handX = perpX * (r * 0.86 * side) + fx * (r * 0.38 + punch * side);
      const handY = perpY * (r * 0.65 * side) + fy * (r * 0.3 + punch * side);
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(handX, handY, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(handX - 1.5, handY - 1.5, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#232A32';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(handX, handY, r * 0.28, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  const headY = -r * 0.18;
  const headR = r * 0.68;
  if (!opts.slimeStyle && !opts.bugStyle) {
    ctx.fillStyle = darkCol;
    ctx.beginPath();
    ctx.arc(0, headY + 2, headR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = bodyCol;
    ctx.beginPath();
    ctx.arc(0, headY, headR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.52)';
    ctx.beginPath();
    ctx.ellipse(-headR * 0.28, headY - headR * 0.36, headR * 0.32, headR * 0.16, -0.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#232A32';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.arc(0, headY, headR, 0, Math.PI * 2);
    ctx.stroke();

    // Character-specific hats/ears
    if (opts.characterId === 'blaze_fox') {
      for (const sx of [-1, 1]) {
        ctx.fillStyle = bodyCol;
        ctx.beginPath();
        ctx.moveTo(sx * headR * 0.35, headY - headR * 0.72);
        ctx.lineTo(sx * headR * 0.85, headY - headR * 1.32);
        ctx.lineTo(sx * headR * 0.92, headY - headR * 0.42);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (opts.characterId === 'volt_knight') {
      ctx.fillStyle = '#F5B422';
      ctx.beginPath();
      ctx.roundRect(-4, headY - headR * 1.18, 8, headR * 0.72, 3);
      ctx.fill();
      ctx.stroke();
    } else if (opts.characterId === 'nova_bot') {
      ctx.strokeStyle = '#232A32';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(0, headY - headR);
      ctx.lineTo(0, headY - headR - 7);
      ctx.stroke();
      ctx.fillStyle = '#FFE135';
      ctx.beginPath();
      ctx.arc(0, headY - headR - 9, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (opts.characterId === 'astro_bear') {
      ctx.fillStyle = 'rgba(224,242,254,0.38)';
      ctx.strokeStyle = '#232A32';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, headY, headR * 1.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (opts.characterId === 'turbo_mech') {
      ctx.fillStyle = '#1DA1E8';
      ctx.strokeStyle = '#232A32';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(-headR * 0.72 + fx * 3, headY - 4 + fy * 2, headR * 1.44, 8, 4);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Chef Hat (Pizza Panic)
  if (opts.chefHat) {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#232A32';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(-5, headY - headR * 0.95, 6, 0, Math.PI * 2);
    ctx.arc(5, headY - headR * 0.95, 6, 0, Math.PI * 2);
    ctx.arc(0, headY - headR * 1.1, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Directional Eyes (skip for Turbo Mech visor)
  if (opts.characterId !== 'turbo_mech' || opts.slimeStyle || opts.bugStyle) {
    const lookX = fx * 4.2;
    const lookY = fy * 3.0 + (opts.slimeStyle || opts.bugStyle ? -3 : headY);
    for (const ex of [-5.2, 5.2]) {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#232A32';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(ex + lookX, lookY, 3.8, 4.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#232A32';
      ctx.beginPath();
      ctx.arc(ex + lookX * 1.15, lookY + fy * 0.9, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Crown or Carried Object badge
  if (opts.crown) {
    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-9, headY - headR - 2);
    ctx.lineTo(-11, headY - headR - 13);
    ctx.lineTo(-4, headY - headR - 7);
    ctx.lineTo(0, headY - headR - 15);
    ctx.lineTo(4, headY - headR - 7);
    ctx.lineTo(11, headY - headR - 13);
    ctx.lineTo(9, headY - headR - 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Shield Aura
  if (opts.shielded) {
    ctx.strokeStyle = '#38bdf8';
    ctx.fillStyle = 'rgba(56, 189, 248, 0.2)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Stun Stars
  if (opts.stunned) {
    for (let s = 0; s < 3; s++) {
      const sa = opts.time * 6 + (s * Math.PI * 2) / 3;
      const sx = Math.cos(sa) * (r * 0.85);
      const sy = headY - headR - 8 + Math.sin(sa) * 4;
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(sx, sy, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();

  // 4. Overhead Crisp Player Badge + HP Bar + Optional Carry Indicator
  const tagY = drawY - r * 1.48 - (opts.crown ? 10 : 0);
  if (opts.carryLabel) {
    ctx.save();
    ctx.fillStyle = opts.carryColor ?? '#fde047';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(opts.x - 28, tagY - 30, 56, 16, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(opts.carryLabel, opts.x, tagY - 22);
    ctx.restore();
  }

  if (opts.showHpBar && opts.hpRatio !== undefined) {
    const bw = 38;
    const bh = 6;
    const bx = opts.x - bw / 2;
    const by = tagY - 11;
    const ratio = Math.max(0, Math.min(1, opts.hpRatio));
    ctx.fillStyle = '#020617';
    ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
    ctx.fillStyle = ratio > 0.5 ? '#22c55e' : ratio > 0.25 ? '#facc15' : '#ef4444';
    ctx.fillRect(bx, by, bw * ratio, bh);
  }

  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#232A32';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(opts.x - 15, tagY - 1, 30, 16, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#232A32';
  ctx.font = '800 10px "Fredoka", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(opts.color.label, opts.x, tagY + 7);
  ctx.restore();
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
  shape: 'circle' | 'square';
}

interface RingWave {
  x: number;
  y: number;
  color: string;
  maxR: number;
  life: number;
  maxLife: number;
}

interface PopText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export class Particle25DSystem {
  private particles: BurstParticle[] = [];
  private rings: RingWave[] = [];
  private texts: PopText[] = [];
  private maxBudget = 160;

  public setBudget(quality: GraphicsQuality): void {
    this.maxBudget = quality === 'low' ? 65 : quality === 'medium' ? 140 : 220;
  }

  public clear(): void {
    this.particles = [];
    this.rings = [];
    this.texts = [];
  }

  public burst(
    x: number,
    y: number,
    color: string,
    count = 12,
    speed = 180,
    size = 5,
    shape: 'circle' | 'square' = 'circle',
  ): void {
    const allowed = Math.min(count, Math.max(2, this.maxBudget - this.particles.length));
    for (let i = 0; i < allowed; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.75) * speed;
      const life = 0.28 + Math.random() * 0.34;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color,
        size: size * (0.7 + Math.random() * 0.55),
        life,
        maxLife: life,
        shape,
      });
    }
  }

  public ring(x: number, y: number, color: string, maxR = 68): void {
    this.rings.push({ x, y, color, maxR, life: 0.32, maxLife: 0.32 });
  }

  public popText(x: number, y: number, text: string, color: string): void {
    if (this.texts.length >= 16) this.texts.shift();
    this.texts.push({ x, y, vy: -46, text, color, life: 0.85, maxLife: 0.85 });
  }

  public update(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.92;
      p.vy *= 0.92;
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) this.rings.splice(i, 1);
    }

    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.texts.splice(i, 1);
        continue;
      }
      t.y += t.vy * dt;
      t.vy *= 0.93;
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    for (const r of this.rings) {
      const p = 1 - r.life / r.maxLife;
      const rad = 8 + (r.maxR - 8) * (1 - Math.pow(1 - p, 2));
      ctx.save();
      ctx.globalAlpha = (1 - p) * 0.9;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 5 * (1 - p) + 1.5;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, rad, rad * 0.78, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Secondary white inner shockwave highlight
      ctx.globalAlpha = (1 - p) * 0.6;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, rad * 0.78, rad * 0.6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const p of this.particles) {
      const ratio = p.life / p.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.min(1, ratio * 1.25);
      ctx.translate(p.x, p.y);
      ctx.fillStyle = p.color;
      ctx.strokeStyle = '#232A32';
      ctx.lineWidth = 2.2;
      if (p.shape === 'square') {
        const s = p.size * (0.45 + ratio * 0.7);
        ctx.rotate((1 - ratio) * 4.5);
        // 4-point comic spark star
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const rad = k % 2 === 0 ? s * 0.95 : s * 0.34;
          const a = (k * Math.PI) / 4;
          if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
          else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        const rad = Math.max(1.4, p.size * (0.35 + ratio * 0.75));
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    for (const t of this.texts) {
      const progress = 1 - t.life / t.maxLife;
      const popScale = progress < 0.16 ? 0.6 + (progress / 0.16) * 0.58 : progress < 0.3 ? 1.18 - ((progress - 0.16) / 0.14) * 0.18 : 1;
      const alpha = Math.min(1, (t.life / t.maxLife) * 1.5);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(t.x, t.y);
      ctx.scale(popScale, popScale);
      ctx.font = '800 18px "Fredoka", "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#232A32';
      ctx.strokeText(t.text, 0, 0);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, 0, 0);
      ctx.restore();
    }
  }
}
