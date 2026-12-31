import { GameContext } from '../../engine/gameInterface';
import {
  bounceCircleAABB,
  drawExtrudedBlock,
  raycastWalls,
  resolveCircleAABB,
} from '../../engine/stickman25d';
import { PlayerInputState } from '../../types';
import { RebuiltArenaBase, RebuiltActor } from './RebuiltArenaBase';

// ============================================================================
// 5. TURF PAINTER (Stickmen pushing glossy paint rollers across 2.5D tiles!)
// ============================================================================
export class PaintSplashTurfGame extends RebuiltArenaBase {
  private cols = 12;
  private rows = 8;
  private cellW = 60;
  private cellH = 56;
  private gx = 500 - (12 * 60) / 2;
  private gy = 310 - (8 * 56) / 2;
  private grid: number[] = [];

  constructor(ctx: GameContext) {
    super(ctx);
    this.grid = Array.from({ length: this.cols * this.rows }, () => -1);
    const sp = [
      { x: this.gx + 60, y: this.gy + 388 },
      { x: this.gx + 660, y: this.gy + 388 },
      { x: this.gx + 660, y: this.gy + 60 },
      { x: this.gx + 60, y: this.gy + 60 },
    ];
    this.actors.forEach((a, i) => {
      a.x = sp[i % sp.length].x;
      a.y = sp[i % sp.length].y;
    });
  }

  public update(dt: number, inputs: PlayerInputState[]): void {
    this.tickTimers(dt);
    if (this.finished) return;

    this.actors.forEach((a) => {
      const inp = inputs[a.index];
      if (!inp) return;
      const spd = 250;
      a.vx += (inp.moveX * spd - a.vx) * Math.min(1, dt * 11);
      a.vy += (inp.moveY * spd - a.vy) * Math.min(1, dt * 11);
      const moving = Math.hypot(inp.moveX, inp.moveY) > 0.2;
      if ((inp.action1Pressed || (moving && a.cd1 <= 0)) && a.cd1 <= 0) {
        a.cd1 = 2.1;
        a.actionTimer = 0.25;
        // Paint cross splash burst!
        const cc = Math.floor((a.x - this.gx) / this.cellW);
        const cr = Math.floor((a.y - this.gy) / this.cellH);
        for (let dc = -1; dc <= 1; dc++) {
          for (let dr = -1; dr <= 1; dr++) {
            const c = cc + dc;
            const r = cr + dr;
            if (c >= 0 && c < this.cols && r >= 0 && r < this.rows) {
              this.grid[r * this.cols + c] = a.index;
            }
          }
        }
        this.emitRing(a.x, a.y, a.hex, 16);
        this.burst(a.x, a.y, a.hex, 12, 200);
        this.ctx.audio.playBounce();
      }
      if (inp.action2Pressed && a.cd2 <= 0) {
        a.cd2 = 1.0;
        a.vx += Math.cos(a.facing) * 320;
        a.vy += Math.sin(a.facing) * 320;
      }
      a.x = Math.max(this.gx + a.r, Math.min(this.gx + this.cols * this.cellW - a.r, a.x + a.vx * dt));
      a.y = Math.max(this.gy + a.r, Math.min(this.gy + this.rows * this.cellH - a.r, a.y + a.vy * dt));
      this.stepActorMotion(a, dt, a.lightHex);

      const c = Math.floor((a.x - this.gx) / this.cellW);
      const r = Math.floor((a.y - this.gy) / this.cellH);
      if (c >= 0 && c < this.cols && r >= 0 && r < this.rows) {
        this.grid[r * this.cols + c] = a.index;
      }
    });

    this.resolveActorCollisions(140);

    // Update tile counts
    this.actors.forEach((a) => {
      a.score = this.grid.filter((owner) => owner === a.index).length;
    });

    this.checkStandardEnd('Tiles');
  }

  public render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    const end = this.beginRenderFit(ctx, vw, vh, '#334155');
    const bg = ctx.createRadialGradient(500, 310, 120, 500, 310, 820);
    bg.addColorStop(0, '#E2E8F0');
    bg.addColorStop(1, '#475569');
    ctx.fillStyle = bg;
    ctx.fillRect(-400, -300, 1800, 1220);

    // Extruded wooden frame around courtyard floor
    drawExtrudedBlock(
      ctx,
      this.gx - 18,
      this.gy - 18,
      this.cols * this.cellW + 36,
      this.rows * this.cellH + 36,
      20,
      '#B45309',
      '#78350F',
      '#451A03',
      '#FCD34D',
    );

    // Glossy ceramic floor tiles
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const owner = this.grid[r * this.cols + c];
        const actor = owner >= 0 ? this.actors.find((a) => a.index === owner) : undefined;
        const x = this.gx + c * this.cellW;
        const y = this.gy + r * this.cellH;
        ctx.fillStyle = actor ? actor.hex : (c + r) % 2 === 0 ? '#F8FAFC' : '#E2E8F0';
        ctx.strokeStyle = 'rgba(15,23,42,0.18)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(x + 2, y + 2, this.cellW - 4, this.cellH - 4, 6);
        ctx.fill();
        ctx.stroke();
        if (actor) {
          ctx.fillStyle = 'rgba(255,255,255,0.22)';
          ctx.beginPath();
          ctx.roundRect(x + 6, y + 5, this.cellW - 22, 10, 4);
          ctx.fill();
        }
      }
    }

    this.drawSparks(ctx);
    this.actors.forEach((a) => this.drawActor(ctx, a, { prop: 'roller' }));
    end();
  }
}

// ============================================================================
// 6. TICK-BOOM TEMPLE (Oversized ticking glossy bomb hot potato!)
// ============================================================================
export class BombHotPotatoGame extends RebuiltArenaBase {
  private holderIdx = 0;
  private fuse = 7.5;
  private crates = [
    { x: 305, y: 205, w: 62, h: 62 },
    { x: 635, y: 205, w: 62, h: 62 },
    { x: 305, y: 365, w: 62, h: 62 },
    { x: 635, y: 365, w: 62, h: 62 },
  ];

  constructor(ctx: GameContext) {
    super(ctx);
    this.holderIdx = this.actors[0]?.index ?? 0;
  }

  private collideCrate(a: RebuiltActor, c: { x: number; y: number; w: number; h: number }): void {
    const res = resolveCircleAABB(a.x, a.y, a.r, c);
    if (res.hit) {
      a.x = res.x;
      a.y = res.y;
    }
  }

  public update(dt: number, inputs: PlayerInputState[]): void {
    this.tickTimers(dt);
    if (this.finished) return;

    this.fuse -= dt;
    if (this.fuse <= 0) {
      const victim = this.actors.find((a) => a.index === this.holderIdx && a.alive);
      if (victim) {
        victim.alive = false;
        this.burst(victim.x, victim.y, '#EF4444', 32, 340);
        this.burst(victim.x, victim.y, '#FDE047', 16, 230);
        this.triggerImpact({ heavy: true, x: victim.x, y: victim.y, col: '#F97316', label: 'BOOM!', hitStop: 0.075, shake: 1.0 });
        this.ctx.audio.playExplosion();
        this.setBanner(`${victim.label} BOOM!`, 1.1);
      }
      const alive = this.actors.filter((a) => a.alive);
      if (alive.length > 0) {
        this.holderIdx = alive[Math.floor(Math.random() * alive.length)].index;
        this.fuse = 6.5;
      }
    }

    this.actors.forEach((a) => {
      if (!a.alive) return;
      const inp = inputs[a.index];
      if (!inp) return;
      const spd = a.index === this.holderIdx ? 268 : 225;
      a.vx += (inp.moveX * spd - a.vx) * Math.min(1, dt * 11);
      a.vy += (inp.moveY * spd - a.vy) * Math.min(1, dt * 11);
      const mag = Math.hypot(inp.moveX, inp.moveY);
      if ((inp.action1Pressed || (mag > 0.92 && a.cd1 <= 0)) && a.cd1 <= 0) {
        a.cd1 = 1.2;
        a.actionTimer = 0.25;
        a.vx += Math.cos(a.facing) * 260;
        a.vy += Math.sin(a.facing) * 260;
        this.ctx.audio.playDash();
      }
      a.x = Math.max(150 + a.r, Math.min(850 - a.r, a.x + a.vx * dt));
      a.y = Math.max(85 + a.r, Math.min(535 - a.r, a.y + a.vy * dt));
      this.stepActorMotion(a, dt, 'rgba(203,213,225,0.45)');
      this.crates.forEach((c) => this.collideCrate(a, c));
      if (a.index !== this.holderIdx) a.score += dt;
    });

    // Pass bomb on contact!
    for (let i = 0; i < this.actors.length; i++) {
      const a = this.actors[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < this.actors.length; j++) {
        const b = this.actors[j];
        if (!b.alive) continue;
        if (Math.hypot(b.x - a.x, b.y - a.y) < a.r + b.r + 3) {
          if (this.holderIdx === a.index && b.invuln <= 0) {
            this.holderIdx = b.index;
            a.invuln = 0.9;
            b.invuln = 0.6;
            this.burst(b.x, b.y, '#FDE047', 12, 190);
            this.triggerImpact({ heavy: false, x: b.x, y: b.y, col: '#FDE047', label: 'TAG!', hitStop: 0.03, shake: 0.38 });
            this.ctx.audio.playHeavyClash(1.0);
          } else if (this.holderIdx === b.index && a.invuln <= 0) {
            this.holderIdx = a.index;
            b.invuln = 0.9;
            a.invuln = 0.6;
            this.burst(a.x, a.y, '#FDE047', 12, 190);
            this.triggerImpact({ heavy: false, x: a.x, y: a.y, col: '#FDE047', label: 'TAG!', hitStop: 0.03, shake: 0.38 });
            this.ctx.audio.playHeavyClash(1.0);
          }
        }
      }
    }
    this.resolveActorCollisions(155);

    this.checkStandardEnd('Sec');
  }

  public render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    const end = this.beginRenderFit(ctx, vw, vh, '#87CEEB');

    // Bright sunlit canyon sky background
    const bg = ctx.createRadialGradient(500, 310, 120, 500, 310, 820);
    bg.addColorStop(0, '#E0F2FE');
    bg.addColorStop(1, '#58B6F0');
    ctx.fillStyle = bg;
    ctx.fillRect(-400, -300, 1800, 1220);

    // Extruded cobblestone platform
    drawExtrudedBlock(ctx, 130, 65, 740, 490, 26, '#E2E8F0', '#94A3B8', '#232A32', '#FFFFFF');
    ctx.fillStyle = '#CBD5E1';
    ctx.fillRect(150, 85, 700, 450);

    this.crates.forEach((c) =>
      drawExtrudedBlock(ctx, c.x, c.y, c.w, c.h, 16, '#F5B422', '#B45309', '#232A32', '#FEF08A'),
    );

    this.drawSparks(ctx);
    this.actors.forEach((a) => {
      const hasBomb = a.index === this.holderIdx;
      this.drawActor(ctx, a, { prop: hasBomb ? 'bomb' : 'none' });
      if (hasBomb && a.alive) {
        ctx.font = '900 13px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FFE135';
        ctx.strokeStyle = '#232A32';
        ctx.lineWidth = 3.5;
        ctx.strokeText(`${Math.ceil(this.fuse)}s`, a.x, a.y - a.r - 22);
        ctx.fillText(`${Math.ceil(this.fuse)}s`, a.x, a.y - a.r - 22);
      }
    });
    end();
  }
}

// ============================================================================
// 7. POCKET TANKS (Desert sandstone walls, tire tracks, recoiling barrels!)
// ============================================================================
interface Shell {
  owner: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  bounces: number;
  life: number;
  trail: { x: number; y: number }[];
}

interface MuzzleFlash {
  x: number;
  y: number;
  ang: number;
  life: number;
  maxLife: number;
}

export class TankDuelArenaGame extends RebuiltArenaBase {
  private shells: Shell[] = [];
  private muzzleFlashes: MuzzleFlash[] = [];
  private tracks: { x: number; y: number; ang: number }[] = [];
  private readonly bounds = { x: 96, y: 66, w: 808, h: 488 };
  private readonly shellR = 6;
  private walls = [
    { x: 465, y: 150, w: 70, h: 120 },
    { x: 465, y: 350, w: 70, h: 120 },
    { x: 260, y: 260, w: 60, h: 100 },
    { x: 680, y: 260, w: 60, h: 100 },
  ];

  constructor(ctx: GameContext) {
    super(ctx);
    const sp = [
      { x: 185, y: 470 },
      { x: 815, y: 470 },
      { x: 815, y: 150 },
      { x: 185, y: 150 },
    ];
    this.actors.forEach((a, i) => {
      a.x = sp[i % sp.length].x;
      a.y = sp[i % sp.length].y;
      a.r = 21;
    });
  }

  public update(dt: number, inputs: PlayerInputState[]): void {
    this.tickTimers(dt);
    if (this.finished) return;

    for (let i = this.muzzleFlashes.length - 1; i >= 0; i--) {
      this.muzzleFlashes[i].life -= dt;
      if (this.muzzleFlashes[i].life <= 0) this.muzzleFlashes.splice(i, 1);
    }

    this.actors.forEach((a) => {
      if (!a.alive) return;
      const inp = inputs[a.index];
      if (!inp) return;
      const spd = 165;
      a.vx = inp.moveX * spd;
      a.vy = inp.moveY * spd;
      if (Math.hypot(a.vx, a.vy) > 20) {
        a.x += a.vx * dt;
        a.y += a.vy * dt;
        this.stepActorMotion(a, dt);
        if (Math.random() < dt * 14) {
          this.tracks.push({ x: a.x, y: a.y, ang: a.facing });
          if (this.tracks.length > 90) this.tracks.shift();
        }
      }
      a.x = Math.max(this.bounds.x + a.r, Math.min(this.bounds.x + this.bounds.w - a.r, a.x));
      a.y = Math.max(this.bounds.y + a.r, Math.min(this.bounds.y + this.bounds.h - a.r, a.y));
      this.walls.forEach((w) => {
        const res = resolveCircleAABB(a.x, a.y, a.r, w);
        if (res.hit) {
          a.x = res.x;
          a.y = res.y;
        }
      });

      // Automatic 1-finger cannon firing — raycast barrel so fire & shells NEVER clip through walls!
      if (a.cd1 <= 0) {
        a.cd1 = 0.72;
        const fx = Math.cos(a.facing);
        const fy = Math.sin(a.facing);
        const muzzleMax = 30;
        const ray = raycastWalls(a.x, a.y, fx, fy, muzzleMax, this.walls, this.bounds);
        if (ray.blocked && ray.dist < muzzleMax - 2) {
          const hitX = a.x + fx * Math.max(8, ray.dist - 2);
          const hitY = a.y + fy * Math.max(8, ray.dist - 2);
          this.muzzleFlashes.push({ x: hitX, y: hitY, ang: a.facing, life: 0.1, maxLife: 0.1 });
          this.burst(hitX, hitY, '#FDE047', 6, 125);
          this.ctx.audio.playHit();
        } else {
          const sx = a.x + fx * 28;
          const sy = a.y + fy * 28;
          this.muzzleFlashes.push({ x: sx, y: sy, ang: a.facing, life: 0.1, maxLife: 0.1 });
          this.shells.push({
            owner: a.index,
            x: sx,
            y: sy,
            vx: fx * 440,
            vy: fy * 440,
            bounces: 2,
            life: 3.4,
            trail: [],
          });
          this.burst(sx, sy, '#FEF08A', 5, 110);
          this.ctx.audio.playLaser();
        }
      }
    });

    // Sub-stepped shell physics with true surface-normal AABB reflections (zero wall tunneling!)
    const subSteps = 4;
    const subDt = dt / subSteps;
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const s = this.shells[i];
      s.life -= dt;
      s.trail.push({ x: s.x, y: s.y });
      if (s.trail.length > 6) s.trail.shift();

      let hitTarget = false;
      for (let step = 0; step < subSteps; step++) {
        s.x += s.vx * subDt;
        s.y += s.vy * subDt;

        // Outer fortress walls with clamping & radius
        if (s.x - this.shellR < this.bounds.x) {
          s.x = this.bounds.x + this.shellR;
          s.vx = Math.abs(s.vx);
          s.bounces--;
          this.burst(this.bounds.x + 2, s.y, '#FDE68A', 4, 110);
        } else if (s.x + this.shellR > this.bounds.x + this.bounds.w) {
          s.x = this.bounds.x + this.bounds.w - this.shellR;
          s.vx = -Math.abs(s.vx);
          s.bounces--;
          this.burst(this.bounds.x + this.bounds.w - 2, s.y, '#FDE68A', 4, 110);
        }
        if (s.y - this.shellR < this.bounds.y) {
          s.y = this.bounds.y + this.shellR;
          s.vy = Math.abs(s.vy);
          s.bounces--;
          this.burst(s.x, this.bounds.y + 2, '#FDE68A', 4, 110);
        } else if (s.y + this.shellR > this.bounds.y + this.bounds.h) {
          s.y = this.bounds.y + this.bounds.h - this.shellR;
          s.vy = -Math.abs(s.vy);
          s.bounces--;
          this.burst(s.x, this.bounds.y + this.bounds.h - 2, '#FDE68A', 4, 110);
        }

        // Inner bunker walls with exact normal bounce & push-out
        for (const w of this.walls) {
          const b = bounceCircleAABB(s.x, s.y, s.vx, s.vy, this.shellR, w);
          if (b.hit) {
            s.x = b.x;
            s.y = b.y;
            s.vx = b.vx;
            s.vy = b.vy;
            s.bounces--;
            this.burst(b.hitX, b.hitY, '#FEF08A', 4, 120);
          }
        }

        if (s.bounces < 0) break;

        for (const a of this.actors) {
          if (!a.alive || a.index === s.owner) continue;
          if (Math.hypot(a.x - s.x, a.y - s.y) < a.r + this.shellR) {
            s.life = 0;
            hitTarget = true;
            a.hp -= 35;
            a.hurtTimer = 0.2;
            const shooter = this.actors.find((o) => o.index === s.owner);
            if (shooter) shooter.score += 1;
            const destroyed = a.hp <= 0;
            this.burst(s.x, s.y, '#F97316', destroyed ? 24 : 16, destroyed ? 280 : 230);
            this.triggerImpact({
              heavy: destroyed,
              x: s.x,
              y: s.y,
              col: destroyed ? '#EF4444' : '#F97316',
              label: destroyed ? 'BOOM!' : '-35',
              hitStop: destroyed ? 0.065 : 0.028,
              shake: destroyed ? 0.85 : 0.45,
            });
            this.ctx.audio.playExplosion();
            if (destroyed) {
              a.alive = false;
              this.setBanner(`${a.label} DESTROYED!`, 1.0);
            }
            break;
          }
        }
        if (hitTarget) break;
      }
      if (s.life <= 0 || s.bounces < 0) this.shells.splice(i, 1);
    }

    this.checkStandardEnd('Hits');
  }

  public render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    const end = this.beginRenderFit(ctx, vw, vh, '#92400E');
    const bg = ctx.createRadialGradient(500, 310, 120, 500, 310, 820);
    bg.addColorStop(0, '#FDE68A');
    bg.addColorStop(0.7, '#D97706');
    bg.addColorStop(1, '#92400E');
    ctx.fillStyle = bg;
    ctx.fillRect(-400, -300, 1800, 1220);

    // Extruded outer desert fortress perimeter walls
    drawExtrudedBlock(ctx, this.bounds.x - 18, this.bounds.y - 18, this.bounds.w + 36, 18, 16, '#C8A575', '#78350F', '#451A03');
    drawExtrudedBlock(ctx, this.bounds.x - 18, this.bounds.y + this.bounds.h, this.bounds.w + 36, 18, 16, '#C8A575', '#78350F', '#451A03');
    drawExtrudedBlock(ctx, this.bounds.x - 18, this.bounds.y, 18, this.bounds.h, 16, '#C8A575', '#78350F', '#451A03');
    drawExtrudedBlock(ctx, this.bounds.x + this.bounds.w, this.bounds.y, 18, this.bounds.h, 16, '#C8A575', '#78350F', '#451A03');

    // Arena sand floor clipped so tracks, shells, fire & sparks NEVER escape past walls!
    ctx.save();
    ctx.beginPath();
    ctx.rect(this.bounds.x, this.bounds.y, this.bounds.w, this.bounds.h);
    ctx.clip();

    const floorGrad = ctx.createRadialGradient(500, 310, 60, 500, 310, 520);
    floorGrad.addColorStop(0, '#FDE68A');
    floorGrad.addColorStop(1, '#E09F3E');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(this.bounds.x, this.bounds.y, this.bounds.w, this.bounds.h);

    // Tire tracks in sand
    ctx.fillStyle = 'rgba(120,53,15,0.22)';
    this.tracks.forEach((t) => {
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.rotate(t.ang);
      ctx.fillRect(-4, -14, 8, 6);
      ctx.fillRect(-4, 8, 8, 6);
      ctx.restore();
    });

    // Extruded pocket tanks with wall-clamped barrels (never poke through cover!)
    this.actors.forEach((a) => {
      if (!a.alive) return;
      const fx = Math.cos(a.facing);
      const fy = Math.sin(a.facing);
      const barrelLen = Math.max(14, raycastWalls(a.x, a.y, fx, fy, 30, this.walls, this.bounds).dist);
      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.rotate(a.facing);
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      ctx.roundRect(-20, -14, 44, 36, 6);
      ctx.fill();
      ctx.fillStyle = '#334155';
      ctx.fillRect(-20, -19, 40, 8);
      ctx.fillRect(-20, 11, 40, 8);
      ctx.fillStyle = a.hex;
      ctx.strokeStyle = '#232A32';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-18, -14, 36, 28, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = a.darkHex;
      ctx.fillRect(0, -4, barrelLen, 8);
      ctx.strokeRect(0, -4, barrelLen, 8);
      ctx.fillStyle = a.lightHex;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });

    // Shell smoke trails & brass ricochet shells
    this.shells.forEach((s) => {
      s.trail.forEach((pt, idx) => {
        const al = ((idx + 1) / s.trail.length) * 0.35;
        ctx.fillStyle = `rgba(255,255,255,${al})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 4 * ((idx + 1) / s.trail.length), 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.fillStyle = '#18181B';
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, this.shellR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    // Brief muzzle flash glow clamped inside walls
    this.muzzleFlashes.forEach((mf) => {
      const a = Math.max(0, mf.life / mf.maxLife);
      ctx.save();
      ctx.translate(mf.x, mf.y);
      ctx.rotate(mf.ang);
      ctx.globalAlpha = a;
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.ellipse(4, 0, 12 * a + 4, 7 * a + 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.arc(0, 0, 6 * a + 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    this.drawSparks(ctx);
    ctx.restore();

    // Draw extruded bunker walls on top so zero muzzle fire/sparks visually bleed through stone!
    this.walls.forEach((w) =>
      drawExtrudedBlock(ctx, w.x, w.y, w.w, w.h, 22, '#D6B88D', '#92400E', '#78350F', '#FEF3C7'),
    );

    end();
  }
}

// ============================================================================
// 8. GOLD CROWN RUSH (Royal colosseum marble arena with bounce bumpers!)
// ============================================================================
export class CrownStadiumGame extends RebuiltArenaBase {
  private crown = { x: 500, y: 310, holder: -1 };
  private bumpers = [
    { x: 340, y: 210, r: 28 },
    { x: 660, y: 210, r: 28 },
    { x: 340, y: 410, r: 28 },
    { x: 660, y: 410, r: 28 },
  ];

  public update(dt: number, inputs: PlayerInputState[]): void {
    this.tickTimers(dt);
    if (this.finished) return;

    this.actors.forEach((a) => {
      const inp = inputs[a.index];
      if (!inp) return;
      const spd = this.crown.holder === a.index ? 210 : 252;
      a.vx += (inp.moveX * spd - a.vx) * Math.min(1, dt * 11);
      a.vy += (inp.moveY * spd - a.vy) * Math.min(1, dt * 11);
      const mag = Math.hypot(inp.moveX, inp.moveY);
      if ((inp.action1Pressed || (mag > 0.92 && a.cd1 <= 0)) && a.cd1 <= 0) {
        a.cd1 = 1.15;
        a.actionTimer = 0.25;
        a.vx += Math.cos(a.facing) * 255;
        a.vy += Math.sin(a.facing) * 255;
        this.ctx.audio.playDash();
      }
      a.x = Math.max(125, Math.min(875, a.x + a.vx * dt));
      a.y = Math.max(82, Math.min(538, a.y + a.vy * dt));
      this.stepActorMotion(a, dt, 'rgba(255,255,255,0.45)');

      this.bumpers.forEach((b) => {
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.01 && d < a.r + b.r) {
          const nx = dx / d;
          const ny = dy / d;
          a.x = b.x + nx * (a.r + b.r);
          a.y = b.y + ny * (a.r + b.r);
          a.vx = nx * 380;
          a.vy = ny * 380;
          this.emitRing(b.x, b.y, '#FDE047', b.r);
          this.shake = Math.max(this.shake, 0.25);
          this.ctx.audio.playHeavyClash(0.85);
        }
      });

      if (this.crown.holder === -1 && Math.hypot(this.crown.x - a.x, this.crown.y - a.y) < a.r + 18) {
        this.crown.holder = a.index;
        this.ctx.audio.playCoin();
        this.popText(a.x, a.y - 26, 'CROWN!', '#FFE135');
        this.setBanner(`${a.label} WEARS THE CROWN!`, 1.0);
      }
    });

    for (let i = 0; i < this.actors.length; i++) {
      for (let j = i + 1; j < this.actors.length; j++) {
        const a = this.actors[i];
        const b = this.actors[j];
        if (Math.hypot(b.x - a.x, b.y - a.y) < a.r + b.r + 2) {
          if (this.crown.holder === a.index && b.invuln <= 0) {
            this.crown.holder = b.index;
            a.invuln = 0.85;
            b.invuln = 0.8;
            a.stun = 0.35;
            this.triggerImpact({ heavy: true, x: a.x, y: a.y, col: '#FDE047', label: 'YOINK!', hitStop: 0.045, shake: 0.5 });
            this.ctx.audio.playHeavyClash(1.1);
          } else if (this.crown.holder === b.index && a.invuln <= 0) {
            this.crown.holder = a.index;
            b.invuln = 0.85;
            a.invuln = 0.8;
            b.stun = 0.35;
            this.triggerImpact({ heavy: true, x: b.x, y: b.y, col: '#FDE047', label: 'YOINK!', hitStop: 0.045, shake: 0.5 });
            this.ctx.audio.playHeavyClash(1.1);
          }
        }
      }
    }
    this.resolveActorCollisions(185);

    if (this.crown.holder !== -1) {
      const h = this.actors.find((a) => a.index === this.crown.holder);
      if (h) {
        this.crown.x = h.x;
        this.crown.y = h.y;
        h.score += dt * 4;
      }
    }
    this.checkStandardEnd('Crown Pts');
  }

  public render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    const end = this.beginRenderFit(ctx, vw, vh, '#58B6F0');
    ctx.fillStyle = '#87CEEB';
    ctx.fillRect(-400, -300, 1800, 1220);

    drawExtrudedBlock(ctx, 100, 58, 800, 504, 24, '#FFFFFF', '#94A3B8', '#232A32', '#FFFFFF');
    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 10; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#F1F5F9' : '#DCE8F3';
        ctx.fillRect(110 + c * 78, 68 + r * 80, 78, 80);
      }
    }

    this.bumpers.forEach((b) => {
      ctx.fillStyle = 'rgba(35,42,50,0.26)';
      ctx.beginPath();
      ctx.arc(b.x + 5, b.y + 8, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F5B422';
      ctx.strokeStyle = '#232A32';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    });

    if (this.crown.holder === -1) {
      ctx.fillStyle = '#FFE135';
      ctx.strokeStyle = '#232A32';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(this.crown.x, this.crown.y, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    this.drawSparks(ctx);
    this.actors.forEach((a) =>
      this.drawActor(ctx, a, { hasCrown: this.crown.holder === a.index }),
    );
    end();
  }
}
