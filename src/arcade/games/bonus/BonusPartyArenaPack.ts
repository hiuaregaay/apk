import { drawBlock25D, drawCylinder25D, fillPatternRect } from '../../engine/canvas25d';
import { ArcadeGameInstance, GameContext } from '../../engine/gameInterface';
import { ArcadeHudSnapshot, PlayerInputState, RoundResult } from '../../types';
import {
  BasePlayer,
  buildHud,
  buildResult,
  clampEllipse,
  clampRect,
  createCornerPlayers,
  CX,
  CY,
  drawPartyPlayer,
  drawShadow,
  drawStar,
  resolvePlayerBump,
  stepPlayerMovement,
  WORLD_H,
  WORLD_W,
} from './partyHelpers';

// ---------------------------------------------------------------------------
// 1. BUMPER CARS — Spinning Turntable + Tesla Corner Coils + Turbo Fuel Cans
// ---------------------------------------------------------------------------
interface FuelCan { x: number; y: number; life: number; }
interface SmokePuff { x: number; y: number; r: number; life: number; maxLife: number; color: string; }

export class BumperCarsGame implements ArcadeGameInstance {
  public readonly worldWidth = WORLD_W;
  public readonly worldHeight = WORLD_H;
  private players: BasePlayer[];
  private time = 0;
  private timeRemaining = 48;
  private ringRadius = 315;
  private tableAngle = 0;
  private coilTimer = 3.2;
  private activeCoil = -1;
  private coilZapTimer = 0;
  private fuelCans: FuelCan[] = [];
  private fuelTimer = 2.4;
  private puffs: SmokePuff[] = [];
  private banner = 'SPINNING TURNTABLE · RAM RIVALS OUT!';
  private bannerTimer = 2.4;
  private result: RoundResult | null = null;
  private readonly coils = [
    { x: CX - 220, y: CY - 140 },
    { x: CX + 220, y: CY - 140 },
    { x: CX + 220, y: CY + 140 },
    { x: CX - 220, y: CY + 140 },
  ];

  constructor(private ctx: GameContext) {
    this.players = createCornerPlayers(ctx, 185, 108);
    ctx.camera.reset(CX, CY, 1);
    ctx.particles.clear();
  }

  public update(dt: number, inputs: PlayerInputState[], vw: number, vh: number): void {
    if (this.result) return;
    this.time += dt;
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.bannerTimer > 0) this.bannerTimer -= dt;

    const fever = this.timeRemaining < 15;
    if (fever && this.bannerTimer <= 0) {
      this.banner = 'TURBO OVERDRIVE!';
      this.bannerTimer = 1.6;
    }

    // Shrinking arena rim
    this.ringRadius = Math.max(155, 315 - (48 - this.timeRemaining) * 3.1);
    this.tableAngle += dt * (fever ? 1.85 : 1.05);

    // Tesla coil zap cycle
    this.coilTimer -= dt;
    if (this.coilZapTimer > 0) {
      this.coilZapTimer -= dt;
      if (this.coilZapTimer <= 0) this.activeCoil = -1;
    } else if (this.coilTimer <= 0) {
      this.activeCoil = Math.floor(Math.random() * this.coils.length);
      this.coilZapTimer = 1.5;
      this.coilTimer = fever ? 2.5 : 3.8;
      this.ctx.audio.playLaser();
    }

    // Fuel cans spawn
    this.fuelTimer -= dt;
    if (this.fuelTimer <= 0 && this.fuelCans.length < 3) {
      const a = Math.random() * Math.PI * 2;
      const r = 45 + Math.random() * (this.ringRadius - 90);
      this.fuelCans.push({ x: CX + Math.cos(a) * r, y: CY + Math.sin(a) * r * 0.78, life: 10 });
      this.fuelTimer = fever ? 2.2 : 3.4;
    }
    this.fuelCans = this.fuelCans.filter((f) => { f.life -= dt; return f.life > 0; });

    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      if (!p.alive) continue;
      stepPlayerMovement(
        p, inputs[p.index], dt, 1080, 0.28, 700, 320,
        () => {
          this.ctx.audio.playDash();
          this.ctx.particles.ring(p.x, p.y, this.ctx.profiles[p.index].color.hex, 54);
          this.puffs.push({ x: p.x, y: p.y + 8, r: 16, life: 0.35, maxLife: 0.35, color: '#FEF08A' });
        },
        () => this.ctx.audio.playJump(),
      );

      // Exhaust smoke puffs
      if (Math.hypot(p.vx, p.vy) > 170 && Math.random() < dt * 16) {
        this.puffs.push({ x: p.x - p.fx * 22, y: p.y + 10 - p.fy * 12, r: 7, life: 0.42, maxLife: 0.42, color: p.speedTimer > 0 ? '#F97316' : '#E2E8F0' });
      }

      // Spinning turntable torque inside radius 125
      const dx = p.x - CX;
      const dy = (p.y - CY) / 0.8;
      const dist = Math.hypot(dx, dy);
      if (dist < 122 && p.z < 12) {
        const spin = fever ? 1.85 : 1.05;
        p.vx += (-dy * spin) * 1.45 * dt * 2.2;
        p.vy += (dx * spin * 0.8) * 1.45 * dt * 2.2;
      }

      // Tesla coil bounce & zap
      for (let ci = 0; ci < this.coils.length; ci++) {
        const c = this.coils[ci];
        if (Math.hypot(c.x - CX, (c.y - CY) / 0.8) > this.ringRadius + 15) continue;
        const cdx = p.x - c.x;
        const cdy = p.y - c.y;
        const cd = Math.hypot(cdx, cdy);
        if (cd < 40 && cd > 0.01) {
          const nx = cdx / cd;
          const ny = cdy / cd;
          p.x = c.x + nx * 42;
          p.y = c.y + ny * 42;
          const zap = ci === this.activeCoil && this.coilZapTimer > 0;
          const force = zap ? 610 : 350;
          p.vx = nx * force;
          p.vy = ny * force;
          if (zap && p.hitFlash <= 0) {
            p.stunTimer = 0.35;
            p.hitFlash = 0.6;
            this.ctx.audio.playLaser();
            this.ctx.camera.addShake(11, this.ctx.arcadeSettings.screenShake);
            this.ctx.particles.burst(p.x, p.y, '#38BDF8', 14, 240, 5);
          } else {
            this.ctx.audio.playHockeyClack();
          }
        }
      }

      // Fuel can pickup
      for (let fi = this.fuelCans.length - 1; fi >= 0; fi--) {
        const f = this.fuelCans[fi];
        if (Math.hypot(p.x - f.x, p.y - f.y) < 34) {
          this.fuelCans.splice(fi, 1);
          p.speedTimer = 5.0;
          p.score += 1;
          this.ctx.audio.playPowerup();
          this.ctx.particles.burst(f.x, f.y, '#FACC15', 14, 200, 5);
          this.ctx.particles.popText(p.x, p.y - 36, 'TURBO!', '#FACC15');
        }
      }

      // Ring-out elimination
      if (dist > this.ringRadius + 22) {
        p.alive = false;
        p.eliminatedAt = this.time;
        this.ctx.audio.playEliminate();
        this.ctx.camera.addShake(14, this.ctx.arcadeSettings.screenShake);
        this.ctx.particles.burst(p.x, p.y, this.ctx.profiles[p.index].color.hex, 28, 300, 7);
        this.ctx.particles.popText(p.x, p.y - 24, 'RING OUT!', '#FFFFFF');
      }
    }

    // Bumper car collisions
    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i];
        const b = this.players[j];
        if (!a.alive || !b.alive) continue;
        if (resolvePlayerBump(a, b, 58, 430, 1.85)) {
          this.ctx.audio.playPinCrash();
          this.ctx.camera.addShake(7, this.ctx.arcadeSettings.screenShake);
          this.ctx.particles.burst((a.x + b.x) / 2, (a.y + b.y) / 2, '#FDE047', 12, 220, 4);
          if (a.dashTimer > 0) a.score += 1;
          if (b.dashTimer > 0) b.score += 1;
        }
      }
    }

    this.puffs = this.puffs.filter((s) => { s.life -= dt; s.r += dt * 22; return s.life > 0; });

    this.ctx.particles.update(dt);
    this.ctx.camera.update(this.players.filter((p) => p.alive), WORLD_W, WORLD_H, vw, vh, dt, 0.94, 1.08);

    const alive = this.players.filter((p) => p.alive);
    if (alive.length <= 1 || this.timeRemaining <= 0) {
      this.ctx.audio.playVictory();
      this.result = buildResult(this.ctx, this.players, 'KO', 'Rules the Bumper Pit!', true);
    }
  }

  public render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    const bg = ctx.createRadialGradient(CX, CY, 120, CX, CY, 620);
    bg.addColorStop(0, '#431407');
    bg.addColorStop(1, '#18181B');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, vw, vh);

    ctx.save();
    this.ctx.camera.applyTransform(ctx, WORLD_W, WORLD_H, vw, vh);

    // Pit floor hazard stripes
    fillPatternRect(ctx, 'factory', -80, -80, WORLD_W + 160, WORLD_H + 160);
    ctx.fillStyle = 'rgba(24,24,27,0.72)';
    ctx.fillRect(-80, -80, WORLD_W + 160, WORLD_H + 160);

    // Danger outside ring (even-odd)
    ctx.save();
    ctx.fillStyle = 'rgba(239,68,68,0.28)';
    ctx.beginPath();
    ctx.rect(-80, -80, WORLD_W + 160, WORLD_H + 160);
    ctx.ellipse(CX, CY, this.ringRadius + 16, (this.ringRadius + 16) * 0.8, 0, 0, Math.PI * 2);
    ctx.fill('evenodd');
    ctx.restore();

    // Arena deck extrusion
    ctx.save();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.ellipse(CX, CY + 22, this.ringRadius + 14, (this.ringRadius + 14) * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(CX, CY, this.ringRadius + 14, (this.ringRadius + 14) * 0.8, 0, 0, Math.PI * 2);
    ctx.clip();
    fillPatternRect(ctx, 'studio', CX - 340, CY - 280, 680, 560);
    // Concentric painted tracks
    ctx.strokeStyle = 'rgba(250,204,21,0.35)';
    ctx.lineWidth = 6;
    ctx.setLineDash([20, 14]);
    ctx.beginPath();
    ctx.ellipse(CX, CY, this.ringRadius - 12, (this.ringRadius - 12) * 0.8, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Striped outer bumper wall ring
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.ellipse(CX, CY, this.ringRadius + 14, (this.ringRadius + 14) * 0.8, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Spinning center turntable
    ctx.save();
    ctx.translate(CX, CY);
    ctx.scale(1, 0.8);
    ctx.rotate(this.tableAngle);
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#1E293B' : '#334155';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 122, (i * Math.PI) / 4, ((i + 1) * Math.PI) / 4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    // Rotation arrow chevrons on turntable
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 6;
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(0, 0, 74, a, a + 0.85);
      ctx.stroke();
    }
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();

    // Tesla corner coils
    this.coils.forEach((c, idx) => {
      if (Math.hypot(c.x - CX, (c.y - CY) / 0.8) > this.ringRadius + 15) return;
      const active = idx === this.activeCoil && this.coilZapTimer > 0;
      if (active) {
        const pulse = 1 + Math.sin(this.time * 40) * 0.14;
        ctx.save();
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 4;
        ctx.fillStyle = 'rgba(56,189,248,0.22)';
        ctx.beginPath();
        ctx.arc(c.x, c.y, 44 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      drawCylinder25D(ctx, c.x, c.y - 6, 21, 18, active ? '#38BDF8' : '#64748B', '#1E293B');
      ctx.fillStyle = active ? '#FFFFFF' : '#FACC15';
      ctx.beginPath();
      ctx.arc(c.x, c.y - 12, 8, 0, Math.PI * 2);
      ctx.fill();
    });

    // Fuel cans
    for (const f of this.fuelCans) {
      const bob = Math.sin(this.time * 6 + f.x) * 4;
      drawShadow(ctx, f.x, f.y + 8, 16, 10, 0.35);
      drawBlock25D(ctx, f.x - 11, f.y - 14 + bob, 22, 22, 8, '#EF4444', '#991B1B', '#111111', 5);
      ctx.fillStyle = '#FACC15';
      ctx.font = '900 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⚡', f.x, f.y - 3 + bob);
    }

    // Smoke puffs
    for (const s of this.puffs) {
      ctx.save();
      ctx.globalAlpha = s.life / s.maxLife;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Bumper car shells + characters
    const sorted = [...this.players].sort((a, b) => a.y - b.y);
    for (const p of sorted) {
      if (!p.alive) continue;
      const prof = this.ctx.profiles[p.index];
      const ang = Math.atan2(p.fy, p.fx);
      drawPartyPlayer(ctx, this.ctx, p, this.time, {
        underlay: () => {
          ctx.save();
          ctx.translate(p.x, p.y - p.z + 8);
          ctx.rotate(ang);
          drawShadow(ctx, 0, 8, 30, 22, 0.32);
          // Thick rubber bumper tire
          ctx.fillStyle = '#1E293B';
          ctx.strokeStyle = '#09090B';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.roundRect(-29, -21, 58, 42, 18);
          ctx.fill();
          ctx.stroke();
          // Painted chassis hood
          ctx.fillStyle = prof.color.hex;
          ctx.beginPath();
          ctx.roundRect(-22, -15, 44, 30, 12);
          ctx.fill();
          ctx.stroke();
          // Headlights
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.arc(20, -8, 4, 0, Math.PI * 2);
          ctx.arc(20, 8, 4, 0, Math.PI * 2);
          ctx.fill();
          // Antenna pole
          ctx.strokeStyle = '#E2E8F0';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(-18, -10);
          ctx.lineTo(-26, -34);
          ctx.stroke();
          ctx.restore();
        },
      });
    }

    this.ctx.particles.render(ctx);
    ctx.restore();
  }

  public getHudSnapshot(): ArcadeHudSnapshot {
    return buildHud(this.ctx, this.players, this.timeRemaining, this.bannerTimer > 0 ? this.banner : null, 'KO');
  }

  public isRoundOver(): RoundResult | null { return this.result; }
  public dispose(): void { this.ctx.particles.clear(); }
}

// ---------------------------------------------------------------------------
// 2. ICE SLIDE — Cracking Glacier Plates + Sliding Curling Stones + Hot Cocoa
// ---------------------------------------------------------------------------
interface IceTile { col: number; row: number; cx: number; cy: number; state: 'solid' | 'cracking' | 'gone'; timer: number; }
interface CurlingStone { x: number; y: number; vx: number; vy: number; r: number; color: string; }
interface CocoaPad { x: number; y: number; }

export class IceSlideGame implements ArcadeGameInstance {
  public readonly worldWidth = WORLD_W;
  public readonly worldHeight = WORLD_H;
  private players: BasePlayer[];
  private tiles: IceTile[] = [];
  private stones: CurlingStone[] = [];
  private cocoaPads: CocoaPad[] = [
    { x: CX - 135, y: CY - 75 },
    { x: CX + 135, y: CY + 75 },
  ];
  private time = 0;
  private timeRemaining = 50;
  private crackClock = 2.6;
  private banner = 'SLIPPERY ICE · DODGE CURLING STONES!';
  private bannerTimer = 2.5;
  private result: RoundResult | null = null;
  private readonly tw = 88;
  private readonly th = 68;

  constructor(private ctx: GameContext) {
    this.players = createCornerPlayers(ctx, 210, 120);
    // Build octagonal 7x5 glacier tile grid (skip extreme corners)
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 7; c++) {
        if ((r === 0 || r === 4) && (c === 0 || c === 6)) continue;
        this.tiles.push({
          col: c,
          row: r,
          cx: CX + (c - 3) * this.tw,
          cy: CY + (r - 2) * this.th,
          state: 'solid',
          timer: 0,
        });
      }
    }
    this.stones = [
      { x: CX - 160, y: CY, vx: 210, vy: 110, r: 22, color: '#EF4444' },
      { x: CX + 160, y: CY, vx: -195, vy: -125, r: 22, color: '#3B82F6' },
    ];
    ctx.camera.reset(CX, CY, 1);
    ctx.particles.clear();
  }

  private tileAt(x: number, y: number): IceTile | undefined {
    return this.tiles.find(
      (t) => t.state !== 'gone' && Math.abs(x - t.cx) <= this.tw * 0.56 && Math.abs(y - t.cy) <= this.th * 0.58,
    );
  }

  public update(dt: number, inputs: PlayerInputState[], vw: number, vh: number): void {
    if (this.result) return;
    this.time += dt;
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.bannerTimer > 0) this.bannerTimer -= dt;

    // Gradually crack outer tiles after 3.5s grace period
    if (this.time > 3.5) {
      this.crackClock -= dt;
      if (this.crackClock <= 0) {
        const solids = this.tiles.filter((t) => t.state === 'solid');
        if (solids.length > 9) {
          // Pick furthest from center for fair ring shrink
          solids.sort((a, b) => Math.hypot(b.cx - CX, b.cy - CY) - Math.hypot(a.cx - CX, a.cy - CY));
          const pick = solids[Math.floor(Math.random() * Math.min(4, solids.length))];
          pick.state = 'cracking';
          pick.timer = 2.0;
          this.ctx.audio.playWoodTap();
        }
        this.crackClock = this.timeRemaining < 18 ? 1.55 : 2.5;
      }
    }

    for (const t of this.tiles) {
      if (t.state === 'cracking') {
        t.timer -= dt;
        if (t.timer <= 0) {
          t.state = 'gone';
          this.ctx.audio.playPinCrash();
          this.ctx.particles.burst(t.cx, t.cy, '#BAE6FD', 12, 190, 6, 'square');
        }
      }
    }

    // Spawn 3rd curling stone during Fever
    if (this.timeRemaining < 20 && this.stones.length < 3) {
      this.stones.push({ x: CX, y: CY - 120, vx: 230, vy: 170, r: 22, color: '#FACC15' });
      this.banner = '3RD CURLING STONE INCOMING!';
      this.bannerTimer = 1.8;
    }

    // Update bouncing curling stones
    for (const s of this.stones) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      const minX = CX - 3.3 * this.tw;
      const maxX = CX + 3.3 * this.tw;
      const minY = CY - 2.3 * this.th;
      const maxY = CY + 2.3 * this.th;
      if (s.x < minX + s.r) { s.x = minX + s.r; s.vx = Math.abs(s.vx); this.ctx.audio.playHockeyClack(); }
      if (s.x > maxX - s.r) { s.x = maxX - s.r; s.vx = -Math.abs(s.vx); this.ctx.audio.playHockeyClack(); }
      if (s.y < minY + s.r) { s.y = minY + s.r; s.vy = Math.abs(s.vy); this.ctx.audio.playHockeyClack(); }
      if (s.y > maxY - s.r) { s.y = maxY - s.r; s.vy = -Math.abs(s.vy); this.ctx.audio.playHockeyClack(); }
    }

    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      if (!p.alive) continue;
      // Extra slippery friction (0.55) on ice!
      stepPlayerMovement(
        p, inputs[p.index], dt, 690, 0.54, 590, 390,
        () => this.ctx.audio.playDash(),
        () => this.ctx.audio.playJump(),
      );

      // Hot-cocoa pads warm boost + +1 score tick
      for (const pad of this.cocoaPads) {
        if (Math.hypot(p.x - pad.x, p.y - pad.y) < 34 && p.speedTimer <= 0.2) {
          p.speedTimer = 2.6;
          p.score += 1;
          this.ctx.audio.playPowerup();
          this.ctx.particles.burst(pad.x, pad.y, '#FDBA74', 8, 130, 4);
        }
      }

      // Curling stone knockback
      for (const s of this.stones) {
        const dx = p.x - s.x;
        const dy = p.y - s.y;
        const d = Math.hypot(dx, dy);
        if (d < s.r + 22 && p.z < 18 && d > 0.01) {
          const nx = dx / d;
          const ny = dy / d;
          p.vx = nx * 520;
          p.vy = ny * 520;
          s.vx = -nx * 240;
          s.vy = -ny * 240;
          p.hitFlash = 0.55;
          this.ctx.audio.playHockeyClack();
          this.ctx.camera.addShake(10, this.ctx.arcadeSettings.screenShake);
          this.ctx.particles.burst(s.x, s.y, '#E0F2FE', 12, 220, 4);
        }
      }

      // Water plunge if off all solid ice tiles and grounded (grace period 1.8s)
      if (this.time > 1.8 && p.z < 4 && !this.tileAt(p.x, p.y)) {
        p.alive = false;
        p.eliminatedAt = this.time;
        this.ctx.audio.playEliminate();
        this.ctx.camera.addShake(12, this.ctx.arcadeSettings.screenShake);
        this.ctx.particles.burst(p.x, p.y, '#38BDF8', 24, 240, 6);
        this.ctx.particles.popText(p.x, p.y - 20, 'SPLASH!', '#BAE6FD');
      }
    }

    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i];
        const b = this.players[j];
        if (!a.alive || !b.alive) continue;
        if (resolvePlayerBump(a, b, 46, 360, 1.75)) {
          this.ctx.audio.playSlap();
          this.ctx.particles.burst((a.x + b.x) / 2, (a.y + b.y) / 2, '#FFFFFF', 10, 170, 4);
        }
      }
    }

    this.ctx.particles.update(dt);
    this.ctx.camera.update(this.players.filter((p) => p.alive), WORLD_W, WORLD_H, vw, vh, dt, 0.94, 1.08);

    const alive = this.players.filter((p) => p.alive);
    if (alive.length <= 1 || this.timeRemaining <= 0) {
      this.ctx.audio.playVictory();
      this.result = buildResult(this.ctx, this.players, 'PTS', 'Stands Tall on the Glacier!', true);
    }
  }

  public render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    const sea = ctx.createLinearGradient(0, 0, 0, vh);
    sea.addColorStop(0, '#0C4A6E');
    sea.addColorStop(1, '#082F49');
    ctx.fillStyle = sea;
    ctx.fillRect(0, 0, vw, vh);

    ctx.save();
    this.ctx.camera.applyTransform(ctx, WORLD_W, WORLD_H, vw, vh);

    // Animated icy sea ripples
    ctx.strokeStyle = 'rgba(186,230,253,0.18)';
    ctx.lineWidth = 3;
    for (let y = 30; y < WORLD_H; y += 64) {
      ctx.beginPath();
      for (let x = -40; x < WORLD_W + 60; x += 40) {
        const wy = y + Math.sin(x * 0.02 + this.time * 1.8 + y) * 6;
        if (x === -40) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }

    // Glacier ice tiles
    for (const t of this.tiles) {
      if (t.state === 'gone') continue;
      const shake = t.state === 'cracking' ? Math.sin(this.time * 48 + t.col) * 3 : 0;
      const top = t.state === 'cracking' ? '#FCA5A5' : (t.col + t.row) % 2 === 0 ? '#E0F2FE' : '#BAE6FD';
      const side = t.state === 'cracking' ? '#EF4444' : '#38BDF8';
      drawBlock25D(ctx, t.cx - this.tw / 2 + 2 + shake, t.cy - this.th / 2 + 2, this.tw - 4, this.th - 4, 18, top, side, '#0C4A6E', 10);
      if (t.state === 'cracking') {
        ctx.strokeStyle = '#7F1D1D';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(t.cx - 18, t.cy - 14);
        ctx.lineTo(t.cx + 2, t.cy);
        ctx.lineTo(t.cx + 20, t.cy + 16);
        ctx.moveTo(t.cx + 2, t.cy);
        ctx.lineTo(t.cx - 10, t.cy + 18);
        ctx.stroke();
      }
    }

    // Hot cocoa boost pads
    for (const pad of this.cocoaPads) {
      drawCylinder25D(ctx, pad.x, pad.y, 26, 8, '#78350F', '#451A03', '#FDE68A');
      ctx.fillStyle = '#FEF3C7';
      ctx.font = '900 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('☕', pad.x, pad.y - 2);
    }

    // Sliding curling stones
    for (const s of this.stones) {
      drawCylinder25D(ctx, s.x, s.y - 4, s.r, 12, '#64748B', '#334155', '#0F172A');
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y - 5, s.r * 0.62, s.r * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    for (const p of [...this.players].sort((a, b) => a.y - b.y)) {
      drawPartyPlayer(ctx, this.ctx, p, this.time);
    }

    this.ctx.particles.render(ctx);
    ctx.restore();
  }

  public getHudSnapshot(): ArcadeHudSnapshot {
    return buildHud(this.ctx, this.players, this.timeRemaining, this.bannerTimer > 0 ? this.banner : null, 'PTS');
  }
  public isRoundOver(): RoundResult | null { return this.result; }
  public dispose(): void { this.ctx.particles.clear(); }
}

// ---------------------------------------------------------------------------
// 3. SUMO SPLASH — Resort Pool + Wave Surge Rings + Inflatable Duck Floaties
// ---------------------------------------------------------------------------
interface PoolWave { r: number; active: boolean; speed: number; }
interface Floatie { x: number; y: number; vx: number; vy: number; kind: 'duck' | 'lily'; }

export class SumoSplashGame implements ArcadeGameInstance {
  public readonly worldWidth = WORLD_W;
  public readonly worldHeight = WORLD_H;
  private players: BasePlayer[];
  private time = 0;
  private timeRemaining = 48;
  private poolRadius = 295;
  private wave: PoolWave = { r: 0, active: false, speed: 185 };
  private waveTimer = 3.2;
  private floaties: Floatie[] = [
    { x: CX - 110, y: CY - 40, vx: 38, vy: 28, kind: 'duck' },
    { x: CX + 110, y: CY + 40, vx: -42, vy: 24, kind: 'lily' },
  ];
  private banner = 'DODGE WAVE SURGES · STAY ON THE FLOAT!';
  private bannerTimer = 2.5;
  private result: RoundResult | null = null;

  constructor(private ctx: GameContext) {
    this.players = createCornerPlayers(ctx, 180, 100);
    ctx.camera.reset(CX, CY, 1);
    ctx.particles.clear();
  }

  public update(dt: number, inputs: PlayerInputState[], vw: number, vh: number): void {
    if (this.result) return;
    this.time += dt;
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.bannerTimer > 0) this.bannerTimer -= dt;

    const fever = this.timeRemaining < 15;
    this.poolRadius = Math.max(150, 295 - (48 - this.timeRemaining) * 2.8);

    // Wave surge cycle
    if (this.wave.active) {
      this.wave.r += this.wave.speed * dt;
      if (this.wave.r > this.poolRadius + 40) this.wave.active = false;
    } else {
      this.waveTimer -= dt;
      if (this.waveTimer <= 0) {
        this.wave = { r: 22, active: true, speed: fever ? 245 : 185 };
        this.waveTimer = fever ? 2.4 : 4.2;
        this.ctx.audio.playGravityFlip();
        this.ctx.particles.ring(CX, CY, '#7DD3FC', 90);
      }
    }

    // Drifting floaties
    for (const f of this.floaties) {
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      const d = Math.hypot(f.x - CX, (f.y - CY) / 0.8);
      if (d > this.poolRadius - 50) {
        const ang = Math.atan2(f.y - CY, f.x - CX);
        f.vx = -Math.cos(ang) * 52;
        f.vy = -Math.sin(ang) * 44;
      }
    }

    for (const p of this.players) {
      if (!p.alive) continue;
      stepPlayerMovement(
        p, inputs[p.index], dt, 980, 0.24, 660, 420,
        () => this.ctx.audio.playDash(),
        () => this.ctx.audio.playJump(),
      );

      // Wave ring pushes grounded players outward!
      if (this.wave.active && p.z < 20) {
        const dx = p.x - CX;
        const dy = p.y - CY;
        const dist = Math.hypot(dx, dy / 0.8);
        if (Math.abs(dist - this.wave.r) < 18 && dist > 1) {
          p.vx += (dx / dist) * 560 * dt * 10;
          p.vy += (dy / dist) * 560 * dt * 10;
          p.hitFlash = 0.25;
        }
      }

      // Fever Time whirlpool pull toward center drain!
      if (fever && p.z < 10) {
        const dx = CX - p.x;
        const dy = CY - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 14) {
          p.vx += (dx / dist) * 140 * dt;
          p.vy += (dy / dist) * 140 * dt;
        }
      }

      // Bouncy inflatable floaties
      for (const f of this.floaties) {
        const dx = p.x - f.x;
        const dy = p.y - f.y;
        const d = Math.hypot(dx, dy);
        if (d < 46 && d > 0.01) {
          const nx = dx / d;
          const ny = dy / d;
          p.vx = nx * 410;
          p.vy = ny * 410;
          f.vx = -nx * 140;
          f.vy = -ny * 140;
          this.ctx.audio.playPaddleHit();
          this.ctx.particles.burst(f.x, f.y, '#FACC15', 6, 120, 4);
        }
      }

      // Ring-out splash
      if (Math.hypot(p.x - CX, (p.y - CY) / 0.8) > this.poolRadius + 20) {
        p.alive = false;
        p.eliminatedAt = this.time;
        this.ctx.audio.playEliminate();
        this.ctx.camera.addShake(12, this.ctx.arcadeSettings.screenShake);
        this.ctx.particles.burst(p.x, p.y, '#FFFFFF', 26, 280, 6);
        this.ctx.particles.popText(p.x, p.y - 20, 'SPLASH!', '#7DD3FC');
      }
    }

    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i];
        const b = this.players[j];
        if (!a.alive || !b.alive) continue;
        if (resolvePlayerBump(a, b, 52, 390, 1.8)) {
          this.ctx.audio.playSlap();
          if (a.dashTimer > 0) a.score += 1;
          if (b.dashTimer > 0) b.score += 1;
          this.ctx.particles.burst((a.x + b.x) / 2, (a.y + b.y) / 2, '#E0F2FE', 10, 190, 4);
        }
      }
    }

    this.ctx.particles.update(dt);
    this.ctx.camera.update(this.players.filter((p) => p.alive), WORLD_W, WORLD_H, vw, vh, dt, 0.94, 1.08);
    if (this.players.filter((p) => p.alive).length <= 1 || this.timeRemaining <= 0) {
      this.ctx.audio.playVictory();
      this.result = buildResult(this.ctx, this.players, 'BUMP', 'Rules the Resort Pool!', true);
    }
  }

  public render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    ctx.fillStyle = '#0EA5E9';
    ctx.fillRect(0, 0, vw, vh);
    ctx.save();
    this.ctx.camera.applyTransform(ctx, WORLD_W, WORLD_H, vw, vh);

    // Resort pool tiles
    fillPatternRect(ctx, 'ice', -80, -80, WORLD_W + 160, WORLD_H + 160);
    ctx.fillStyle = 'rgba(2,132,199,0.58)';
    ctx.fillRect(-80, -80, WORLD_W + 160, WORLD_H + 160);

    // Shrinking danger overlay
    ctx.save();
    ctx.fillStyle = 'rgba(12,74,110,0.45)';
    ctx.beginPath();
    ctx.rect(-80, -80, WORLD_W + 160, WORLD_H + 160);
    ctx.ellipse(CX, CY, this.poolRadius + 14, (this.poolRadius + 14) * 0.8, 0, 0, Math.PI * 2);
    ctx.fill('evenodd');
    ctx.restore();

    // Resort mat deck
    ctx.fillStyle = '#0369A1';
    ctx.beginPath();
    ctx.ellipse(CX, CY + 16, this.poolRadius + 12, (this.poolRadius + 12) * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
    const deck = ctx.createRadialGradient(CX - 50, CY - 40, 20, CX, CY, this.poolRadius);
    deck.addColorStop(0, '#FEF08A');
    deck.addColorStop(0.65, '#FDE047');
    deck.addColorStop(1, '#F97316');
    ctx.fillStyle = deck;
    ctx.beginPath();
    ctx.ellipse(CX, CY, this.poolRadius + 10, (this.poolRadius + 10) * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 8;
    ctx.stroke();

    // Center emblem / Fever whirlpool
    ctx.save();
    ctx.translate(CX, CY);
    ctx.scale(1, 0.8);
    ctx.rotate(this.time * (this.timeRemaining < 15 ? 4 : 0.7));
    ctx.strokeStyle = this.timeRemaining < 15 ? '#0284C7' : 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 6;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, 56, (i * Math.PI) / 2, (i * Math.PI) / 2 + 0.9);
      ctx.stroke();
    }
    ctx.restore();

    // Active wave surge ring
    if (this.wave.active) {
      ctx.save();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.ellipse(CX, CY, this.wave.r, this.wave.r * 0.8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.restore();
    }

    // Inflatable floaties
    for (const f of this.floaties) {
      drawShadow(ctx, f.x, f.y + 10, 28, 18, 0.25);
      if (f.kind === 'duck') {
        drawCylinder25D(ctx, f.x, f.y, 24, 10, '#FACC15', '#CA8A04', '#111111');
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.ellipse(f.x + 20, f.y - 2, 9, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        drawCylinder25D(ctx, f.x, f.y, 25, 6, '#22C55E', '#15803D', '#052E16');
        ctx.fillStyle = '#F472B6';
        ctx.beginPath();
        ctx.arc(f.x, f.y - 3, 9, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    for (const p of [...this.players].sort((a, b) => a.y - b.y)) {
      if (!p.alive) continue;
      const col = this.ctx.profiles[p.index].color.hex;
      drawPartyPlayer(ctx, this.ctx, p, this.time, {
        underlay: () => {
          ctx.save();
          ctx.translate(p.x, p.y - p.z + 10);
          ctx.strokeStyle = col;
          ctx.lineWidth = 10;
          ctx.beginPath();
          ctx.ellipse(0, 0, 24, 15, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = '#FFFFFF';
          ctx.setLineDash([10, 10]);
          ctx.lineWidth = 6;
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        },
      });
    }

    this.ctx.particles.render(ctx);
    ctx.restore();
  }

  public getHudSnapshot(): ArcadeHudSnapshot {
    return buildHud(this.ctx, this.players, this.timeRemaining, this.bannerTimer > 0 ? this.banner : null, 'BUMP');
  }
  public isRoundOver(): RoundResult | null { return this.result; }
  public dispose(): void { this.ctx.particles.clear(); }
}

// ---------------------------------------------------------------------------
// 4. BOUNCY CASTLE — Corner Spring Launchers + High-Altitude Balloons + Slam!
// ---------------------------------------------------------------------------
interface Balloon { x: number; y: number; z: number; color: string; value: number; }

export class BouncyCastleGame implements ArcadeGameInstance {
  public readonly worldWidth = WORLD_W;
  public readonly worldHeight = WORLD_H;
  private players: BasePlayer[];
  private prevZ: number[];
  private time = 0;
  private timeRemaining = 45;
  private balloons: Balloon[] = [];
  private spawnTimer = 0.6;
  private readonly springs = [
    { x: CX - 260, y: CY - 145 },
    { x: CX + 260, y: CY - 145 },
    { x: CX + 260, y: CY + 145 },
    { x: CX - 260, y: CY + 145 },
  ];
  private banner = 'JUMP HIGH FOR GOLDEN BALLOONS · SLAM RIVALS!';
  private bannerTimer = 2.6;
  private result: RoundResult | null = null;

  constructor(private ctx: GameContext) {
    this.players = createCornerPlayers(ctx, 195, 110);
    this.prevZ = this.players.map(() => 0);
    this.spawnBalloon(true);
    this.spawnBalloon(false);
    this.spawnBalloon(false);
    ctx.camera.reset(CX, CY, 1);
    ctx.particles.clear();
  }

  private spawnBalloon(gold: boolean): void {
    this.balloons.push({
      x: CX + (Math.random() - 0.5) * 480,
      y: CY + (Math.random() - 0.5) * 260,
      z: gold ? 86 : 58,
      color: gold ? '#FACC15' : '#F472B6',
      value: gold ? 3 : 1,
    });
  }

  public update(dt: number, inputs: PlayerInputState[], vw: number, vh: number): void {
    if (this.result) return;
    this.time += dt;
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.bannerTimer > 0) this.bannerTimer -= dt;

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.balloons.length < 6) {
      this.spawnBalloon(Math.random() < 0.35);
      this.spawnTimer = 1.65;
    }

    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      const wasZ = this.prevZ[i];
      stepPlayerMovement(
        p, inputs[p.index], dt, 980, 0.25, 640, 560,
        () => this.ctx.audio.playDash(),
        () => this.ctx.audio.playJump(),
      );
      clampRect(p, CX - 340, CX + 340, CY - 210, CY + 210, 0.78);

      // Corner spring launchers skyrocket players!
      for (const sp of this.springs) {
        if (Math.hypot(p.x - sp.x, p.y - sp.y) < 38 && p.z < 12) {
          p.vz = 760;
          this.ctx.audio.playGravityFlip();
          this.ctx.particles.ring(sp.x, sp.y, '#FACC15', 56);
        }
      }

      // Ground-pound shockwave slam on landing from high jump!
      if (wasZ > 36 && p.z <= 0) {
        this.ctx.audio.playBombPlace();
        this.ctx.particles.ring(p.x, p.y, this.ctx.profiles[p.index].color.hex, 95);
        this.ctx.camera.addShake(6, this.ctx.arcadeSettings.screenShake);
        for (const o of this.players) {
          if (o === p) continue;
          const dx = o.x - p.x;
          const dy = o.y - p.y;
          const d = Math.hypot(dx, dy);
          if (d < 115 && o.z < 28 && d > 0.01) {
            o.vx += (dx / d) * 440;
            o.vy += (dy / d) * 440;
            o.vz = 320;
            o.hitFlash = 0.4;
          }
        }
      }

      // Pop floating balloons when airborne near them!
      for (let bi = this.balloons.length - 1; bi >= 0; bi--) {
        const b = this.balloons[bi];
        if (Math.hypot(p.x - b.x, p.y - b.y) < 38 && Math.abs(p.z - b.z) < 42) {
          this.balloons.splice(bi, 1);
          p.score += b.value;
          p.vz = Math.max(p.vz, 340);
          this.ctx.audio.playCoin();
          this.ctx.particles.burst(b.x, b.y - b.z, b.color, 14, 220, 5);
          this.ctx.particles.popText(b.x, b.y - b.z - 22, `+${b.value}`, b.color);
        }
      }

      this.prevZ[i] = p.z;
    }

    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        if (resolvePlayerBump(this.players[i], this.players[j], 46, 320, 1.5)) {
          this.ctx.audio.playPaddleHit();
        }
      }
    }

    this.ctx.particles.update(dt);
    this.ctx.camera.update(this.players, WORLD_W, WORLD_H, vw, vh, dt, 0.94, 1.08);
    if (this.timeRemaining <= 0) {
      this.ctx.audio.playVictory();
      this.result = buildResult(this.ctx, this.players, 'PTS', 'Is the Bounce Champion!', false);
    }
  }

  public render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    const sky = ctx.createLinearGradient(0, 0, 0, vh);
    sky.addColorStop(0, '#38BDF8');
    sky.addColorStop(1, '#FDE68A');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, vw, vh);

    ctx.save();
    this.ctx.camera.applyTransform(ctx, WORLD_W, WORLD_H, vw, vh);

    // Inflatable castle walls & bouncy floor
    drawBlock25D(ctx, CX - 360, CY - 230, 720, 460, 28, '#EC4899', '#9D174D', '#111111', 30);
    drawBlock25D(ctx, CX - 340, CY - 210, 680, 420, 8, '#A855F7', '#6B21A8', '#111111', 22);

    // Quilt pillow bounce pads
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 5; c++) {
        const px = CX - 320 + c * 130;
        const py = CY - 190 + r * 130;
        ctx.fillStyle = (r + c) % 2 === 0 ? '#F472B6' : '#FACC15';
        ctx.beginPath();
        ctx.roundRect(px, py, 118, 118, 18);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }

    // Corner spring launchers
    for (const sp of this.springs) {
      drawCylinder25D(ctx, sp.x, sp.y, 28, 12, '#FACC15', '#CA8A04', '#111111');
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('▲', sp.x, sp.y - 2);
    }

    // Floating balloons (with ground target rings!)
    for (const b of this.balloons) {
      const bob = Math.sin(this.time * 4 + b.x) * 6;
      drawShadow(ctx, b.x, b.y + 4, 18, 10, 0.25);
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y + 2);
      ctx.lineTo(b.x, b.y - b.z + bob + 18);
      ctx.stroke();

      ctx.fillStyle = b.color;
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(b.x, b.y - b.z + bob, 18, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#111111';
      ctx.font = '900 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`+${b.value}`, b.x, b.y - b.z + bob);
    }

    for (const p of [...this.players].sort((a, b) => a.y - b.y)) {
      drawPartyPlayer(ctx, this.ctx, p, this.time);
    }

    this.ctx.particles.render(ctx);
    ctx.restore();
  }

  public getHudSnapshot(): ArcadeHudSnapshot {
    return buildHud(this.ctx, this.players, this.timeRemaining, this.bannerTimer > 0 ? this.banner : null, 'PTS');
  }
  public isRoundOver(): RoundResult | null { return this.result; }
  public dispose(): void { this.ctx.particles.clear(); }
}

// ---------------------------------------------------------------------------
// 5. CANNON ROYALE — Pirate Galleon Deck + Kickable Fuse Bombs + Swinging Boom
// ---------------------------------------------------------------------------
interface FuseBomb { x: number; y: number; vx: number; vy: number; fuse: number; owner: number; }
interface Broadside { y: number; side: 'left' | 'right'; warn: number; x: number; fired: boolean; }

export class CannonRoyaleGame implements ArcadeGameInstance {
  public readonly worldWidth = WORLD_W;
  public readonly worldHeight = WORLD_H;
  private players: BasePlayer[];
  private time = 0;
  private timeRemaining = 50;
  private boomAngle = 0;
  private bombs: FuseBomb[] = [];
  private bombSpawn = 2.0;
  private broadsides: Broadside[] = [];
  private cannonTimer = 2.8;
  private banner = 'KICK FUSE BOMBS · JUMP THE SWINGING BOOM!';
  private bannerTimer = 2.6;
  private result: RoundResult | null = null;

  constructor(private ctx: GameContext) {
    this.players = createCornerPlayers(ctx, 215, 115);
    ctx.camera.reset(CX, CY, 1);
    ctx.particles.clear();
  }

  public update(dt: number, inputs: PlayerInputState[], vw: number, vh: number): void {
    if (this.result) return;
    this.time += dt;
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.bannerTimer > 0) this.bannerTimer -= dt;

    const fever = this.timeRemaining < 16;
    this.boomAngle += dt * (fever ? 1.55 : 0.92);

    // Spawn kickable fuse bombs
    this.bombSpawn -= dt;
    if (this.bombSpawn <= 0 && this.bombs.length < 3) {
      this.bombs.push({
        x: CX + (Math.random() - 0.5) * 320,
        y: CY + (Math.random() - 0.5) * 180,
        vx: 0,
        vy: 0,
        fuse: 3.4,
        owner: -1,
      });
      this.bombSpawn = fever ? 2.1 : 3.2;
      this.ctx.audio.playBombPlace();
    }

    // Spawn broadside cannon shots from left/right ship edges
    this.cannonTimer -= dt;
    if (this.cannonTimer <= 0) {
      const side = Math.random() < 0.5 ? 'left' : 'right';
      this.broadsides.push({
        y: CY + (Math.random() - 0.5) * 310,
        side,
        warn: 1.05,
        x: side === 'left' ? CX - 380 : CX + 380,
        fired: false,
      });
      this.cannonTimer = fever ? 1.5 : 2.6;
    }

    // Update players
    for (const p of this.players) {
      if (!p.alive) continue;
      stepPlayerMovement(
        p, inputs[p.index], dt, 980, 0.24, 650, 410,
        () => this.ctx.audio.playDash(),
        () => this.ctx.audio.playJump(),
      );
      clampRect(p, CX - 350, CX + 350, CY - 190, CY + 190, 0.55);

      // Swinging wooden ship boom collision (jumpable!)
      if (p.z < 24) {
        const bx = Math.cos(this.boomAngle);
        const by = Math.sin(this.boomAngle);
        const px = p.x - CX;
        const py = p.y - CY;
        const proj = px * bx + py * by;
        if (Math.abs(proj) < 165) {
          const perp = Math.abs(px * -by + py * bx);
          if (perp < 24 && p.hitFlash <= 0) {
            p.vx += -by * 480 * (proj >= 0 ? 1 : -1);
            p.vy += bx * 480 * (proj >= 0 ? 1 : -1);
            p.hp -= 12;
            p.hitFlash = 0.65;
            this.ctx.audio.playHit();
            this.ctx.camera.addShake(8, this.ctx.arcadeSettings.screenShake);
          }
        }
      }

      // Kick fuse bombs on contact / dash
      for (const b of this.bombs) {
        const dx = b.x - p.x;
        const dy = b.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d < 36 && d > 0.01) {
          const nx = dx / d;
          const ny = dy / d;
          const spd = p.dashTimer > 0 ? 520 : 280;
          b.vx = nx * spd;
          b.vy = ny * spd;
          b.owner = p.index;
          this.ctx.audio.playPaddleHit();
        }
      }
    }

    // Update fuse bombs
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const b = this.bombs[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vx *= Math.pow(0.42, dt);
      b.vy *= Math.pow(0.42, dt);
      if (b.x < CX - 340 || b.x > CX + 340) b.vx *= -0.8;
      if (b.y < CY - 180 || b.y > CY + 180) b.vy *= -0.8;
      b.fuse -= dt;
      if (b.fuse <= 0) {
        this.bombs.splice(i, 1);
        this.ctx.audio.playExplosion();
        this.ctx.camera.addShake(15, this.ctx.arcadeSettings.screenShake);
        this.ctx.particles.burst(b.x, b.y, '#F97316', 28, 300, 6);
        this.ctx.particles.ring(b.x, b.y, '#FDE047', 110);
        for (const p of this.players) {
          if (!p.alive) continue;
          const d = Math.hypot(p.x - b.x, p.y - b.y);
          if (d < 118) {
            const ang = Math.atan2(p.y - b.y, p.x - b.x);
            p.vx += Math.cos(ang) * 440;
            p.vy += Math.sin(ang) * 440;
            p.hp -= 24;
            p.hitFlash = 0.7;
            if (b.owner >= 0 && b.owner !== p.index) this.players[b.owner].score += 1;
          }
        }
      }
    }

    // Broadside cannonballs
    for (let i = this.broadsides.length - 1; i >= 0; i--) {
      const br = this.broadsides[i];
      if (br.warn > 0) {
        br.warn -= dt;
        if (br.warn <= 0) {
          br.fired = true;
          this.ctx.audio.playExplosion();
        }
        continue;
      }
      br.x += (br.side === 'left' ? 560 : -560) * dt;
      for (const p of this.players) {
        if (!p.alive || p.z > 24) continue;
        if (Math.hypot(p.x - br.x, p.y - br.y) < 30 && p.hitFlash <= 0) {
          p.hp -= 18;
          p.hitFlash = 0.7;
          p.vx += br.side === 'left' ? 380 : -380;
          this.ctx.audio.playHit();
          this.ctx.camera.addShake(9, this.ctx.arcadeSettings.screenShake);
          this.ctx.particles.burst(p.x, p.y, '#F97316', 14, 220, 5);
        }
      }
      if (br.x < CX - 440 || br.x > CX + 440) this.broadsides.splice(i, 1);
    }

    for (const p of this.players) {
      if (p.alive && p.hp <= 0) {
        p.hp = 0;
        p.alive = false;
        p.eliminatedAt = this.time;
        this.ctx.audio.playEliminate();
        this.ctx.particles.burst(p.x, p.y, this.ctx.profiles[p.index].color.hex, 24, 260, 6);
      }
    }

    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        if (this.players[i].alive && this.players[j].alive) {
          if (resolvePlayerBump(this.players[i], this.players[j], 46, 300, 1.5)) {
            this.ctx.audio.playSlap();
          }
        }
      }
    }

    this.ctx.particles.update(dt);
    this.ctx.camera.update(this.players.filter((p) => p.alive), WORLD_W, WORLD_H, vw, vh, dt, 0.94, 1.08);
    if (this.players.filter((p) => p.alive).length <= 1 || this.timeRemaining <= 0) {
      this.ctx.audio.playVictory();
      this.result = buildResult(this.ctx, this.players, 'HP', 'Commands the High Seas!', true, true);
    }
  }

  public render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    ctx.fillStyle = '#0369A1';
    ctx.fillRect(0, 0, vw, vh);
    ctx.save();
    this.ctx.camera.applyTransform(ctx, WORLD_W, WORLD_H, vw, vh);

    // Ocean waves
    ctx.strokeStyle = 'rgba(186,230,253,0.28)';
    ctx.lineWidth = 4;
    for (let y = 20; y < WORLD_H; y += 52) {
      ctx.beginPath();
      for (let x = -40; x < WORLD_W + 60; x += 40) {
        const wy = y + Math.sin(x * 0.025 + this.time * 2.5 + y) * 7;
        if (x === -40) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }

    // Pirate galleon deck
    drawBlock25D(ctx, CX - 380, CY - 210, 760, 420, 26, '#92400E', '#451A03', '#111111', 28);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(CX - 365, CY - 196, 730, 392, 22);
    ctx.clip();
    fillPatternRect(ctx, 'wood', CX - 365, CY - 196, 730, 392);
    ctx.restore();
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(CX - 365, CY - 196, 730, 392, 22);
    ctx.stroke();

    // Broadside telegraph lanes & cannonballs
    for (const br of this.broadsides) {
      if (br.warn > 0) {
        ctx.save();
        ctx.fillStyle = 'rgba(239,68,68,0.26)';
        ctx.fillRect(CX - 365, br.y - 16, 730, 32);
        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = 3;
        ctx.setLineDash([12, 10]);
        ctx.beginPath();
        ctx.moveTo(CX - 365, br.y);
        ctx.lineTo(CX + 365, br.y);
        ctx.stroke();
        ctx.restore();
      } else {
        drawCylinder25D(ctx, br.x, br.y - 6, 15, 8, '#334155', '#0F172A', '#111111');
      }
    }

    // Swinging ship mast & boom arm
    ctx.save();
    ctx.translate(CX, CY);
    ctx.rotate(this.boomAngle);
    ctx.fillStyle = '#B45309';
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-165, -11, 330, 22, 8);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    drawCylinder25D(ctx, CX, CY - 8, 22, 20, '#78350F', '#451A03', '#111111');

    // Kickable fuse bombs
    for (const b of this.bombs) {
      const flash = b.fuse < 1.0 && Math.floor(this.time * 16) % 2 === 0;
      drawCylinder25D(ctx, b.x, b.y - 6, 17, 10, flash ? '#EF4444' : '#1E293B', '#09090B', '#111111');
      ctx.fillStyle = '#FACC15';
      ctx.font = '900 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(Math.ceil(b.fuse).toString(), b.x, b.y - 6);
    }

    for (const p of [...this.players].sort((a, b) => a.y - b.y)) {
      drawPartyPlayer(ctx, this.ctx, p, this.time, { showHpBar: true });
    }

    this.ctx.particles.render(ctx);
    ctx.restore();
  }

  public getHudSnapshot(): ArcadeHudSnapshot {
    return buildHud(this.ctx, this.players, this.timeRemaining, this.bannerTimer > 0 ? this.banner : null, 'HP', true);
  }
  public isRoundOver(): RoundResult | null { return this.result; }
  public dispose(): void { this.ctx.particles.clear(); }
}
