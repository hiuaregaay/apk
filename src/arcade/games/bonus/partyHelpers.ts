import { drawCharacter25D, drawSoftShadow } from '../../engine/canvas25d';
import { GameContext } from '../../engine/gameInterface';
import { ArcadeHudSnapshot, PlayerInputState, RoundResult } from '../../types';

export const WORLD_W = 1040;
export const WORLD_H = 640;
export const CX = WORLD_W / 2;
export const CY = WORLD_H / 2;

export interface BasePlayer {
  index: number;
  x: number;
  y: number;
  z: number;
  vz: number;
  vx: number;
  vy: number;
  fx: number;
  fy: number;
  hp: number;
  score: number;
  alive: boolean;
  eliminatedAt: number | null;
  dashCd: number;
  dashTimer: number;
  hitFlash: number;
  stunTimer: number;
  speedTimer: number;
  shielded: boolean;
  combo: number;
  comboTimer: number;
}

/**
 * Exact corner spawn order matching GameStage.tsx HUD pods & all original party games:
 * P1 (Blue)   = Bottom-Left
 * P2 (Red)    = Bottom-Right
 * P3 (Green)  = Top-Right
 * P4 (Yellow) = Top-Left
 */
export const CORNER_SPAWNS: { x: number; y: number; fx: number; fy: number }[] = [
  { x: CX - 245, y: CY + 130, fx: 1, fy: -0.4 },
  { x: CX + 245, y: CY + 130, fx: -1, fy: -0.4 },
  { x: CX + 245, y: CY - 130, fx: -1, fy: 0.4 },
  { x: CX - 245, y: CY - 130, fx: 1, fy: 0.4 },
];

export function createCornerPlayers(ctx: GameContext, offsetX = 245, offsetY = 130): BasePlayer[] {
  const spots = [
    { x: CX - offsetX, y: CY + offsetY, fx: 1, fy: -0.4 },
    { x: CX + offsetX, y: CY + offsetY, fx: -1, fy: -0.4 },
    { x: CX + offsetX, y: CY - offsetY, fx: -1, fy: 0.4 },
    { x: CX - offsetX, y: CY - offsetY, fx: 1, fy: 0.4 },
  ];
  return ctx.profiles.map((prof, i) => {
    const s = spots[i % spots.length];
    return {
      index: prof.index,
      x: s.x,
      y: s.y,
      z: 0,
      vz: 0,
      vx: 0,
      vy: 0,
      fx: s.fx,
      fy: s.fy,
      hp: 100,
      score: 0,
      alive: true,
      eliminatedAt: null,
      dashCd: 0,
      dashTimer: 0,
      hitFlash: 0,
      stunTimer: 0,
      speedTimer: 0,
      shielded: false,
      combo: 0,
      comboTimer: 0,
    };
  });
}

export function stepPlayerMovement(
  p: BasePlayer,
  inp: PlayerInputState | undefined,
  dt: number,
  accel: number,
  friction: number,
  dashSpeed: number,
  jumpVel: number,
  onDash?: () => void,
  onJump?: () => void,
): void {
  p.dashCd = Math.max(0, p.dashCd - dt);
  p.dashTimer = Math.max(0, p.dashTimer - dt);
  p.hitFlash = Math.max(0, p.hitFlash - dt);
  p.stunTimer = Math.max(0, p.stunTimer - dt);
  p.speedTimer = Math.max(0, p.speedTimer - dt);
  if (p.comboTimer > 0) {
    p.comboTimer -= dt;
    if (p.comboTimer <= 0) p.combo = 0;
  }

  let mx = inp?.moveX ?? 0;
  let my = inp?.moveY ?? 0;
  const mag = Math.hypot(mx, my);
  if (mag > 0.06) {
    mx /= Math.max(1, mag);
    my /= Math.max(1, mag);
    p.fx = mx;
    p.fy = my;
    if (p.stunTimer <= 0) {
      const mult = p.speedTimer > 0 ? 1.42 : 1.08;
      p.vx += mx * accel * mult * dt;
      p.vy += my * accel * mult * dt;
    }
  }

  if (inp?.action1Pressed && p.dashCd <= 0 && p.stunTimer <= 0) {
    p.dashCd = p.speedTimer > 0 ? 0.7 : 1.05;
    p.dashTimer = 0.24;
    p.vx = p.fx * dashSpeed;
    p.vy = p.fy * dashSpeed;
    onDash?.();
  }

  if (inp?.action2Pressed && p.z <= 1 && p.stunTimer <= 0 && jumpVel > 0) {
    p.vz = jumpVel;
    onJump?.();
  }

  p.vx *= Math.pow(friction, dt);
  p.vy *= Math.pow(friction, dt);
  p.x += p.vx * dt;
  p.y += p.vy * dt;

  if (p.z > 0 || p.vz > 0) {
    p.vz -= 1260 * dt;
    p.z += p.vz * dt;
    if (p.z < 0) {
      p.z = 0;
      p.vz = 0;
    }
  }
}

export function clampRect(p: BasePlayer, minX: number, maxX: number, minY: number, maxY: number, bounce = 0.55): void {
  if (p.x < minX) { p.x = minX; p.vx = Math.abs(p.vx) * bounce; }
  if (p.x > maxX) { p.x = maxX; p.vx = -Math.abs(p.vx) * bounce; }
  if (p.y < minY) { p.y = minY; p.vy = Math.abs(p.vy) * bounce; }
  if (p.y > maxY) { p.y = maxY; p.vy = -Math.abs(p.vy) * bounce; }
}

export function clampEllipse(p: BasePlayer, cx: number, cy: number, rx: number, ry: number, bounce = 0.6): void {
  const nx = (p.x - cx) / rx;
  const ny = (p.y - cy) / ry;
  const d = Math.hypot(nx, ny);
  if (d > 1) {
    const ux = nx / d;
    const uy = ny / d;
    p.x = cx + ux * rx;
    p.y = cy + uy * ry;
    const dot = p.vx * ux + p.vy * uy;
    if (dot > 0) {
      p.vx -= (1 + bounce) * dot * ux;
      p.vy -= (1 + bounce) * dot * uy;
    }
  }
}

export function resolvePlayerBump(
  a: BasePlayer,
  b: BasePlayer,
  minDist = 46,
  baseForce = 320,
  dashMult = 1.5,
): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  if (d >= minDist || d < 0.01) return false;
  const nx = dx / d;
  const ny = dy / d;
  const ov = minDist - d;
  a.x -= nx * ov * 0.5;
  a.y -= ny * ov * 0.5;
  b.x += nx * ov * 0.5;
  b.y += ny * ov * 0.5;
  const speedA = Math.hypot(a.vx, a.vy);
  const speedB = Math.hypot(b.vx, b.vy);
  const dashA = a.dashTimer > 0;
  const dashB = b.dashTimer > 0;
  const aForce = baseForce * (dashA ? dashMult : 0.85) + speedA * 0.35;
  const bForce = baseForce * (dashB ? dashMult : 0.85) + speedB * 0.35;
  a.vx -= nx * bForce;
  a.vy -= ny * bForce;
  b.vx += nx * aForce;
  b.vy += ny * aForce;
  if (dashA && !dashB) {
    b.stunTimer = Math.max(b.stunTimer, 0.16);
    b.hitFlash = Math.max(b.hitFlash, 0.28);
  }
  if (dashB && !dashA) {
    a.stunTimer = Math.max(a.stunTimer, 0.16);
    a.hitFlash = Math.max(a.hitFlash, 0.28);
  }
  return true;
}

export function drawPartyPlayer(
  ctx: CanvasRenderingContext2D,
  gctx: GameContext,
  p: BasePlayer,
  time: number,
  opts?: {
    showHpBar?: boolean;
    slimeStyle?: boolean;
    chefHat?: boolean;
    crown?: boolean;
    underlay?: () => void;
    overlay?: () => void;
    badgeText?: string;
  },
): void {
  if (!p.alive) return;
  const prof = gctx.profiles[p.index];
  const col = prof.color.hex;
  const ang = Math.atan2(p.fy, p.fx);
  const dashReady = p.dashCd <= 0;
  const charge = Math.max(0, Math.min(1, 1 - p.dashCd / 1.05));

  // Dash charge arc + directional facing arrow on ground
  ctx.save();
  ctx.strokeStyle = dashReady ? '#FFFFFF' : 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(p.x, p.y + 8, 28, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * charge);
  ctx.stroke();

  const ax = p.x + Math.cos(ang) * 34;
  const ay = p.y + 8 + Math.sin(ang) * 26;
  ctx.translate(ax, ay);
  ctx.rotate(ang);
  ctx.fillStyle = dashReady ? '#FACC15' : col;
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(9, 0);
  ctx.lineTo(-5, -6);
  ctx.lineTo(-5, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  opts?.underlay?.();

  drawCharacter25D(ctx, {
    x: p.x,
    y: p.y,
    altitudeZ: p.z,
    vx: p.vx,
    vy: p.vy,
    facingX: p.fx,
    facingY: p.fy,
    time,
    characterId: prof.characterId,
    color: prof.color,
    dashing: p.dashTimer > 0,
    shielded: p.shielded,
    stunned: p.stunTimer > 0,
    hitFlash: p.hitFlash > 0.4,
    invulnBlink: p.hitFlash > 0 && p.hitFlash <= 0.4,
    showHpBar: opts?.showHpBar,
    hpRatio: p.hp / 100,
    slimeStyle: opts?.slimeStyle,
    chefHat: opts?.chefHat,
    crown: opts?.crown,
  });

  opts?.overlay?.();

  // P1-P4 corner-matched identity pill
  const label = opts?.badgeText ?? prof.color.label;
  const by = p.y - p.z - 40;
  ctx.save();
  ctx.globalAlpha = time < 4.5 ? 1 : 0.8;
  ctx.fillStyle = col;
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(p.x - 16, by - 9, 32, 18, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#111111';
  ctx.font = '900 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, p.x, by);
  ctx.restore();
}

export function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * 0.45;
    if (i === 0) ctx.moveTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    else ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawShadow(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, alpha = 0.3): void {
  drawSoftShadow(ctx, x, y, rx, ry, alpha);
}

export function buildHud(
  gctx: GameContext,
  players: BasePlayer[],
  timeRemaining: number,
  bannerText: string | null,
  unit: string,
  useHp = false,
  extra?: Partial<ArcadeHudSnapshot>,
): ArcadeHudSnapshot {
  return {
    timeRemaining,
    roundNumber: gctx.roundNumber,
    totalRoundsToWin: gctx.match.roundsToWin,
    bannerText,
    ...extra,
    players: players.map((p) => ({
      index: p.index,
      label: gctx.profiles[p.index].color.label,
      hex: gctx.profiles[p.index].color.hex,
      alive: p.alive,
      hp: Math.round(p.hp),
      score: Math.round(p.score),
      roundWins: gctx.roundWins[p.index] ?? 0,
      statusTag: !p.alive
        ? 'OUT'
        : useHp
          ? `${Math.round(p.hp)} HP`
          : `${Math.round(p.score)} ${unit}`,
    })),
  };
}

export function buildResult(
  gctx: GameContext,
  players: BasePlayer[],
  unit: string,
  winPhrase: string,
  elimMode: boolean,
  rankByHp = false,
): RoundResult {
  const sorted = [...players].sort((a, b) => {
    if (elimMode) {
      if (a.alive !== b.alive) return a.alive ? -1 : 1;
      const ta = a.eliminatedAt ?? 9999;
      const tb = b.eliminatedAt ?? 9999;
      if (ta !== tb) return tb - ta;
      if (rankByHp && a.hp !== b.hp) return b.hp - a.hp;
    }
    return b.score - a.score;
  });
  const top = sorted[0];
  const winners = sorted
    .filter((p) => {
      if (elimMode) {
        if (p.alive !== top.alive) return false;
        if ((p.eliminatedAt ?? 9999) !== (top.eliminatedAt ?? 9999)) return false;
        if (rankByHp && Math.round(p.hp) !== Math.round(top.hp)) return false;
      }
      return Math.round(p.score) === Math.round(top.score);
    })
    .map((p) => p.index);

  return {
    winnerIndices: winners,
    reason:
      winners.length === 1
        ? `${gctx.profiles[winners[0]].color.label} ${winPhrase}`
        : 'Shared Party Victory!',
    entries: sorted.map((p, idx) => ({
      playerIndex: p.index,
      roundScore: rankByHp ? Math.round(p.hp) + Math.round(p.score) : Math.round(p.score) + (elimMode && p.alive ? 50 : 0),
      alive: p.alive,
      placement: idx + 1,
      statText: rankByHp ? `${Math.round(p.hp)} HP` : `${Math.round(p.score)} ${unit}`,
    })),
  };
}
