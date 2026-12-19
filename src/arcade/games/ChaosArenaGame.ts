import { getLoadedArtImage } from '../data/gameArt';
import {
  drawBlock25D,
  drawCharacter25D,
  drawCylinder25D,
  fillPatternRect,
  PatternTheme,
} from '../engine/canvas25d';
import { ArcadeGameInstance, GameContext } from '../engine/gameInterface';
import { ArcadeHudSnapshot, PlayerInputState, RoundResult } from '../types';

interface Fighter {
  index: number;
  team: number; // 0 = A (P1,P3), 1 = B (P2,P4)
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  hp: number;
  alive: boolean;
  bashCooldown: number;
  bashAnim: number;
  dashCooldown: number;
  dashTimer: number;
  stunTimer: number;
  hitFlashTimer: number;
  shieldTimer: number;
  hammerTimer: number;
  overdriveTimer: number;
  kos: number;
  survivalTime: number;
}

interface PowerUp {
  x: number;
  y: number;
  kind: 'shield' | 'hammer' | 'overdrive';
  bobOffset: number;
}

interface Bumper {
  x: number;
  y: number;
  r: number;
  pulse: number;
}

interface SawBlade {
  orbitR: number;
  angle: number;
  speed: number;
  r: number;
  x: number;
  y: number;
}

interface LightningStrike {
  x: number;
  y: number;
  r: number;
  warnTimer: number;
  flashTimer: number;
}

export class ChaosArenaGame implements ArcadeGameInstance {
  public readonly worldWidth = 920;
  public readonly worldHeight = 580;

  private ctx: GameContext;
  private fighters: Fighter[] = [];
  private powerups: PowerUp[] = [];
  private bumpers: Bumper[] = [];
  private saws: SawBlade[] = [];
  private strikes: LightningStrike[] = [];

  private arenaRadius = 265;
  private minArenaRadius = 115;
  private laserAngle = 0;
  private powerupTimer = 3.2;
  private strikeTimer = 2.6;
  private timeElapsed = 0;
  private timeRemaining: number;
  private result: RoundResult | null = null;
  private bannerText: string | null = null;
  private bannerTimer = 0;

  constructor(ctx: GameContext) {
    this.ctx = ctx;
    this.timeRemaining = ctx.match.roundDuration;
    this.bannerText = ctx.match.teamMode ? '2v2 TEAM BATTLE!' : 'FIGHT!';
    this.bannerTimer = 1.6;
    this.initArena();
    this.spawnFighters();
  }

  private initArena(): void {
    const cx = this.worldWidth / 2;
    const cy = this.worldHeight / 2;

    if (this.ctx.match.arenaIndex === 1) {
      this.bumpers = [
        { x: cx - 145, y: cy - 85, r: 24, pulse: 0 },
        { x: cx + 145, y: cy - 85, r: 24, pulse: 0 },
        { x: cx - 145, y: cy + 85, r: 24, pulse: 0 },
        { x: cx + 145, y: cy + 85, r: 24, pulse: 0 },
      ];
    } else if (this.ctx.match.arenaIndex === 2) {
      this.saws = [
        { orbitR: 155, angle: 0, speed: 1.5, r: 22, x: cx + 155, y: cy },
        { orbitR: 155, angle: Math.PI, speed: 1.5, r: 22, x: cx - 155, y: cy },
      ];
    }
  }

  private spawnFighters(): void {
    const cx = this.worldWidth / 2;
    const cy = this.worldHeight / 2;
    const spawns: [number, number][] = [
      [cx - 145, cy + 95],
      [cx + 145, cy + 95],
      [cx + 145, cy - 95],
      [cx - 145, cy - 95],
    ];

    this.fighters = this.ctx.profiles.map((p, idx) => {
      const [sx, sy] = spawns[idx];
      const ang = Math.atan2(cy - sy, cx - sx);
      return {
        index: p.index,
        team: idx % 2, // P1+P3 vs P2+P4
        x: sx,
        y: sy,
        vx: 0,
        vy: 0,
        facingX: Math.cos(ang),
        facingY: Math.sin(ang),
        hp: 100,
        alive: true,
        bashCooldown: 0,
        bashAnim: 0,
        dashCooldown: 0,
        dashTimer: 0,
        stunTimer: 0,
        hitFlashTimer: 0,
        shieldTimer: 0,
        hammerTimer: 0,
        overdriveTimer: 0,
        kos: 0,
        survivalTime: 0,
      };
    });
  }

  public update(dt: number, inputs: PlayerInputState[], viewportW: number, viewportH: number): void {
    this.timeElapsed += dt;

    if (this.result) {
      this.ctx.particles.update(dt);
      this.ctx.camera.update([], this.worldWidth, this.worldHeight, viewportW, viewportH, dt, 0.94, 1.05);
      return;
    }

    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }

    const diffMult =
      this.ctx.match.difficulty === 'mayhem' ? 1.45 : this.ctx.match.difficulty === 'chill' ? 0.65 : 1;

    // Shrinking arena
    const shrinkRate =
      this.ctx.match.arenaIndex === 0 ? 3.2 * diffMult : 1.8 * diffMult;
    if (this.timeRemaining < this.ctx.match.roundDuration * 0.72) {
      this.arenaRadius = Math.max(this.minArenaRadius, this.arenaRadius - shrinkRate * dt);
    }

    // Power-ups
    this.powerupTimer -= dt;
    if (this.powerupTimer <= 0 && this.powerups.length < 3) {
      this.powerupTimer = 5.0 / diffMult;
      const ang = Math.random() * Math.PI * 2;
      const dist = Math.random() * (this.arenaRadius - 50);
      const kinds: PowerUp['kind'][] = ['shield', 'hammer', 'overdrive'];
      this.powerups.push({
        x: this.worldWidth / 2 + Math.cos(ang) * dist,
        y: this.worldHeight / 2 + Math.sin(ang) * dist,
        kind: kinds[Math.floor(Math.random() * kinds.length)],
        bobOffset: Math.random() * Math.PI * 2,
      });
    }

    // Arena 1: Laser & Bumpers
    if (this.ctx.match.arenaIndex === 1) {
      this.laserAngle += dt * 0.9 * diffMult;
      for (const b of this.bumpers) {
        b.pulse = Math.max(0, b.pulse - dt * 5);
      }
    }

    // Arena 2: Saws & Lightning
    const cx = this.worldWidth / 2;
    const cy = this.worldHeight / 2;
    if (this.ctx.match.arenaIndex === 2) {
      for (const s of this.saws) {
        s.angle += s.speed * diffMult * dt;
        const rNow = Math.min(s.orbitR, this.arenaRadius - 30);
        s.x = cx + Math.cos(s.angle) * rNow;
        s.y = cy + Math.sin(s.angle) * rNow;
      }

      this.strikeTimer -= dt;
      if (this.strikeTimer <= 0) {
        this.strikeTimer = 2.6 / diffMult;
        const ang = Math.random() * Math.PI * 2;
        const dist = Math.random() * (this.arenaRadius - 42);
        this.strikes.push({
          x: cx + Math.cos(ang) * dist,
          y: cy + Math.sin(ang) * dist,
          r: 46,
          warnTimer: 0.95,
          flashTimer: 0,
        });
      }
    }

    for (let i = this.strikes.length - 1; i >= 0; i--) {
      const st = this.strikes[i];
      if (st.warnTimer > 0) {
        st.warnTimer -= dt;
        if (st.warnTimer <= 0) {
          st.flashTimer = 0.25;
          this.ctx.audio.playExplosion();
          this.ctx.camera.addShake(9, this.ctx.arcadeSettings.screenShake);
          this.ctx.particles.burst(st.x, st.y, '#fde047', 16, 220, 5);
          for (const f of this.fighters) {
            if (!f.alive) continue;
            const d = Math.hypot(f.x - st.x, f.y - st.y);
            if (d < st.r + 18) {
              const ang = Math.atan2(f.y - st.y, f.x - st.x);
              this.applyHit(f, 22, Math.cos(ang) * 440, Math.sin(ang) * 440);
            }
          }
        }
      } else {
        st.flashTimer -= dt;
        if (st.flashTimer <= 0) this.strikes.splice(i, 1);
      }
    }

    const r = 19;
    for (const f of this.fighters) {
      if (!f.alive) continue;
      f.survivalTime += dt;
      f.bashCooldown = Math.max(0, f.bashCooldown - dt);
      f.bashAnim = Math.max(0, f.bashAnim - dt);
      f.dashCooldown = Math.max(0, f.dashCooldown - dt);
      f.dashTimer = Math.max(0, f.dashTimer - dt);
      f.stunTimer = Math.max(0, f.stunTimer - dt);
      f.hitFlashTimer = Math.max(0, f.hitFlashTimer - dt);
      f.shieldTimer = Math.max(0, f.shieldTimer - dt);
      f.hammerTimer = Math.max(0, f.hammerTimer - dt);
      f.overdriveTimer = Math.max(0, f.overdriveTimer - dt);

      const inp = inputs[f.index];
      const speedMult = f.overdriveTimer > 0 ? 1.35 : 1;

      if (f.stunTimer <= 0) {
        if (Math.hypot(inp.moveX, inp.moveY) > 0.1) {
          const len = Math.hypot(inp.moveX, inp.moveY);
          f.facingX = inp.moveX / len;
          f.facingY = inp.moveY / len;
        }
        const spd = 250 * speedMult * (f.dashTimer > 0 ? 2.15 : 1);
        f.vx += (inp.moveX * spd - f.vx) * Math.min(1, dt * 13);
        f.vy += (inp.moveY * spd - f.vy) * Math.min(1, dt * 13);

        const nearbyRival = this.fighters.find(
          (o) =>
            o.index !== f.index &&
            o.alive &&
            (!this.ctx.match.teamMode || o.team !== f.team) &&
            Math.hypot(o.x - f.x, o.y - f.y) < 74,
        );
        const autoBash = Boolean(nearbyRival) && f.bashCooldown <= 0;

        if ((inp.action1Pressed || inp.action1Held || autoBash) && f.bashCooldown <= 0) {
          f.bashCooldown = f.overdriveTimer > 0 ? 0.36 : 0.58;
          f.bashAnim = 0.22;
          if (nearbyRival) {
            const d = Math.max(1, Math.hypot(nearbyRival.x - f.x, nearbyRival.y - f.y));
            f.facingX = (nearbyRival.x - f.x) / d;
            f.facingY = (nearbyRival.y - f.y) / d;
          }
          this.ctx.audio.playDash();
          const reach = f.hammerTimer > 0 ? 96 : 76;
          const kb = f.hammerTimer > 0 ? 640 : 460;
          const dmg = f.hammerTimer > 0 ? 28 : 18;

          for (const o of this.fighters) {
            if (o.index === f.index || !o.alive) continue;
            if (this.ctx.match.teamMode && o.team === f.team) continue;
            const dx = o.x - f.x;
            const dy = o.y - f.y;
            const dist = Math.hypot(dx, dy);
            if (dist < reach && dist > 0.01) {
              const dot = (dx / dist) * f.facingX + (dy / dist) * f.facingY;
              if (dot > -0.25) {
                const ko = this.applyHit(o, dmg, (dx / dist) * kb, (dy / dist) * kb);
                if (ko) f.kos += 1;
              }
            }
          }
        }

        const nearEdge = Math.hypot(f.x - cx, f.y - cy) > this.arenaRadius - 24;
        const autoDash = nearEdge && Math.hypot(inp.moveX, inp.moveY) > 0.7;
        if ((inp.action2Pressed || inp.action2Held || autoDash) && f.dashCooldown <= 0) {
          f.dashCooldown = f.overdriveTimer > 0 ? 1.0 : 1.5;
          f.dashTimer = 0.22;
          f.vx = f.facingX * 560;
          f.vy = f.facingY * 560;
          this.ctx.audio.playDash();
          this.ctx.particles.burst(f.x, f.y, this.ctx.profiles[f.index].color.hex, 10, 160, 4);
        }
      } else {
        f.vx *= 0.88;
        f.vy *= 0.88;
      }

      f.x += f.vx * dt;
      f.y += f.vy * dt;

      // Bumper collisions
      for (const b of this.bumpers) {
        const dx = f.x - b.x;
        const dy = f.y - b.y;
        const d = Math.hypot(dx, dy);
        if (d < r + b.r && d > 0.01) {
          f.x = b.x + (dx / d) * (r + b.r);
          f.y = b.y + (dy / d) * (r + b.r);
          f.vx = (dx / d) * 460;
          f.vy = (dy / d) * 460;
          b.pulse = 1;
          this.ctx.audio.playHit();
        }
      }

      // Laser collision (Arena 1)
      if (this.ctx.match.arenaIndex === 1 && f.dashTimer <= 0) {
        const lx = Math.cos(this.laserAngle);
        const ly = Math.sin(this.laserAngle);
        const relX = f.x - cx;
        const relY = f.y - cy;
        const distFromLine = Math.abs(relX * ly - relY * lx);
        if (distFromLine < 14 && Math.hypot(relX, relY) < this.arenaRadius - 10) {
          const pushAng = this.laserAngle + Math.PI / 2;
          this.applyHit(f, 12 * dt * 8, Math.cos(pushAng) * 260, Math.sin(pushAng) * 260);
        }
      }

      // Saw collisions
      for (const s of this.saws) {
        if (f.dashTimer <= 0 && Math.hypot(f.x - s.x, f.y - s.y) < r + s.r) {
          const dx = f.x - s.x;
          const dy = f.y - s.y;
          const d = Math.max(1, Math.hypot(dx, dy));
          this.applyHit(f, 16, (dx / d) * 420, (dy / d) * 420);
        }
      }

      // Powerup pickup
      for (let i = this.powerups.length - 1; i >= 0; i--) {
        const pu = this.powerups[i];
        if (Math.hypot(f.x - pu.x, f.y - pu.y) < r + 18) {
          this.ctx.audio.playPowerup();
          if (pu.kind === 'shield') {
            f.shieldTimer = 5.5;
            this.ctx.particles.popText(f.x, f.y - 20, 'SHIELD!', '#38bdf8');
          } else if (pu.kind === 'hammer') {
            f.hammerTimer = 6.5;
            this.ctx.particles.popText(f.x, f.y - 20, 'TITAN BASH!', '#fbbf24');
          } else {
            f.overdriveTimer = 5.5;
            this.ctx.particles.popText(f.x, f.y - 20, 'OVERDRIVE!', '#f43f5e');
          }
          this.ctx.particles.ring(pu.x, pu.y, '#fde047', 48);
          this.powerups.splice(i, 1);
        }
      }

      // Ring-out check
      const distCenter = Math.hypot(f.x - cx, f.y - cy);
      if (distCenter > this.arenaRadius + 10) {
        this.eliminate(f, 'RING OUT!');
      }
    }

    // Fighter-to-fighter soft separation
    for (let i = 0; i < this.fighters.length; i++) {
      for (let j = i + 1; j < this.fighters.length; j++) {
        const a = this.fighters[i];
        const b = this.fighters[j];
        if (!a.alive || !b.alive) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d < r * 2 && d > 0.01) {
          const push = (r * 2 - d) * 0.5;
          a.x -= (dx / d) * push;
          a.y -= (dy / d) * push;
          b.x += (dx / d) * push;
          b.y += (dy / d) * push;
        }
      }
    }

    this.ctx.particles.update(dt);
    const alive = this.fighters.filter((f) => f.alive);
    this.ctx.camera.update(
      alive.map((f) => ({ x: f.x, y: f.y })),
      this.worldWidth,
      this.worldHeight,
      viewportW,
      viewportH,
      dt,
      0.92,
      1.14,
    );

    if (this.ctx.match.teamMode) {
      const t0 = alive.some((f) => f.team === 0);
      const t1 = alive.some((f) => f.team === 1);
      if (!t0 || !t1 || this.timeRemaining <= 0) {
        this.finishRound();
      }
    } else if (alive.length <= 1 || this.timeRemaining <= 0) {
      this.finishRound();
    }
  }

  private applyHit(target: Fighter, dmg: number, kbX: number, kbY: number): boolean {
    if (target.dashTimer > 0) return false;
    if (target.shieldTimer > 0) {
      target.shieldTimer = 0;
      target.vx = kbX * 0.35;
      target.vy = kbY * 0.35;
      this.ctx.audio.playHit();
      this.ctx.particles.popText(target.x, target.y - 20, 'BLOCKED!', '#38bdf8');
      return false;
    }
    target.hp = Math.max(0, target.hp - dmg);
    target.vx = kbX;
    target.vy = kbY;
    target.stunTimer = 0.24;
    target.hitFlashTimer = 0.16;
    this.ctx.audio.playHit();
    this.ctx.camera.addShake(8, this.ctx.arcadeSettings.screenShake);
    this.ctx.particles.burst(target.x, target.y, '#fbbf24', 10, 190, 4);

    if (target.hp <= 0) {
      this.eliminate(target, 'KNOCKOUT!');
      return true;
    }
    return false;
  }

  private eliminate(f: Fighter, msg: string): void {
    f.alive = false;
    f.hp = 0;
    this.ctx.audio.playEliminate();
    this.ctx.camera.addShake(14, this.ctx.arcadeSettings.screenShake);
    this.ctx.particles.burst(f.x, f.y, this.ctx.profiles[f.index].color.hex, 24, 240, 6);
    this.ctx.particles.popText(f.x, f.y - 16, msg, '#f87171');
  }

  public render(ctx: CanvasRenderingContext2D, viewportW: number, viewportH: number): void {
    const aIdx = this.ctx.match.arenaIndex;
    // Deep volcanic/cyber/storm void background
    ctx.fillStyle = aIdx === 0 ? '#2b0d06' : aIdx === 1 ? '#071124' : '#0b1424';
    ctx.fillRect(0, 0, viewportW, viewportH);

    // Animated magma / void shimmer waves in background
    if (aIdx === 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(249, 115, 22, 0.22)';
      for (let i = 0; i < 6; i++) {
        const y = ((i * 110 + this.timeElapsed * 22) % (viewportH + 80)) - 40;
        ctx.fillRect(0, y, viewportW, 24);
      }
      ctx.restore();
    }

    ctx.save();
    this.ctx.camera.applyTransform(ctx, this.worldWidth, this.worldHeight, viewportW, viewportH);

    const cx = this.worldWidth / 2;
    const cy = this.worldHeight / 2;

    // 2.5D Extruded Circular Platform Island
    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
    ctx.beginPath();
    ctx.arc(cx + 8, cy + 28, this.arenaRadius + 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = aIdx === 0 ? '#451a03' : aIdx === 1 ? '#0f172a' : '#1e293b';
    ctx.beginPath();
    ctx.arc(cx, cy + 18, this.arenaRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, this.arenaRadius, 0, Math.PI * 2);
    ctx.clip();
    const theme: PatternTheme = aIdx === 0 ? 'lava_rock' : aIdx === 1 ? 'cyber' : 'stone';
    fillPatternRect(ctx, theme, cx - this.arenaRadius, cy - this.arenaRadius, this.arenaRadius * 2, this.arenaRadius * 2);

    // Subtle center cover emblem
    const art = getLoadedArtImage(this.ctx.profiles.length > 0 ? undefined : undefined);
    if (art) {
      ctx.globalAlpha = 0.14;
      ctx.drawImage(art, cx - 70, cy - 70, 140, 140);
      ctx.globalAlpha = 1;
    }

    // Center glowing arena ring
    ctx.strokeStyle = aIdx === 0 ? 'rgba(249,115,22,0.5)' : 'rgba(56,189,248,0.45)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(40, this.arenaRadius * 0.45), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Platform hazard rim
    ctx.strokeStyle = aIdx === 0 ? '#f97316' : aIdx === 1 ? '#38bdf8' : '#a855f7';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, this.arenaRadius, 0, Math.PI * 2);
    ctx.stroke();

    // Arena 1: Laser beam & Bumpers
    if (aIdx === 1) {
      const len = this.arenaRadius - 8;
      const lx = Math.cos(this.laserAngle) * len;
      const ly = Math.sin(this.laserAngle) * len;
      ctx.save();
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.35)';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(cx - lx, cy - ly);
      ctx.lineTo(cx + lx, cy + ly);
      ctx.stroke();
      ctx.strokeStyle = '#fda4af';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();

      drawCylinder25D(ctx, cx, cy, 18, 12, '#334155', '#0f172a');
      for (const b of this.bumpers) {
        const sc = 1 + b.pulse * 0.25;
        drawCylinder25D(ctx, b.x, b.y, b.r * sc, 12, '#38bdf8', '#0369a1');
      }
    }

    // Arena 2: Spinning Saws & Lightning
    for (const s of this.saws) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(this.timeElapsed * 12);
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.lineTo(Math.cos(a) * (s.r + 4), Math.sin(a) * (s.r + 4));
        ctx.lineTo(Math.cos(a + Math.PI / 8) * (s.r * 0.65), Math.sin(a + Math.PI / 8) * (s.r * 0.65));
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const st of this.strikes) {
      ctx.save();
      if (st.warnTimer > 0) {
        ctx.strokeStyle = '#fde047';
        ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(254, 240, 138, 0.85)';
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Power-ups
    for (const pu of this.powerups) {
      const py = pu.y + Math.sin(this.timeElapsed * 5 + pu.bobOffset) * 4;
      const col = pu.kind === 'shield' ? '#38bdf8' : pu.kind === 'hammer' ? '#fbbf24' : '#f43f5e';
      drawBlock25D(ctx, pu.x - 13, py - 13, 26, 26, 6, col, '#0f172a', '#020617', 8);
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 13px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pu.kind === 'shield' ? 'S' : pu.kind === 'hammer' ? 'H' : '⚡', pu.x, py);
    }

    // Fighters sorted by Y for crisp 2.5D overlap
    const sortedFighters = [...this.fighters].sort((a, b) => a.y - b.y);
    for (const f of sortedFighters) {
      if (!f.alive) continue;
      const prof = this.ctx.profiles[f.index];
      // Bash slash arc
      if (f.bashAnim > 0) {
        const ang = Math.atan2(f.facingY, f.facingX);
        const reach = f.hammerTimer > 0 ? 78 : 58;
        ctx.save();
        ctx.strokeStyle = f.hammerTimer > 0 ? '#fde047' : '#ffffff';
        ctx.lineWidth = 10 * (f.bashAnim / 0.22);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(f.x, f.y, reach, ang - 0.9, ang + 0.9);
        ctx.stroke();
        ctx.restore();
      }

      drawCharacter25D(ctx, {
        x: f.x,
        y: f.y,
        vx: f.vx,
        vy: f.vy,
        facingX: f.facingX,
        facingY: f.facingY,
        time: this.timeElapsed,
        characterId: prof.characterId,
        color: prof.color,
        alive: f.alive,
        dashing: f.dashTimer > 0,
        stunned: f.stunTimer > 0,
        shielded: f.shieldTimer > 0,
        hitFlash: f.hitFlashTimer > 0,
        hpRatio: f.hp / 100,
        showHpBar: true,
        carryLabel: this.ctx.match.teamMode ? (f.team === 0 ? 'TEAM A' : 'TEAM B') : undefined,
        carryColor: f.team === 0 ? '#38bdf8' : '#fb7185',
        scale: 1.08,
      });
    }

    this.ctx.particles.render(ctx);
    ctx.restore();
  }

  private finishRound(): void {
    const alive = this.fighters.filter((f) => f.alive);
    let winners: number[] = [];
    let reason = 'Time Up!';

    if (this.ctx.match.teamMode) {
      const aAlive = alive.filter((f) => f.team === 0).length;
      const bAlive = alive.filter((f) => f.team === 1).length;
      if (aAlive > bAlive) {
        winners = this.fighters.filter((f) => f.team === 0).map((f) => f.index);
        reason = 'Team A (P1 & P3) Wins the Clash!';
      } else if (bAlive > aAlive) {
        winners = this.fighters.filter((f) => f.team === 1).map((f) => f.index);
        reason = 'Team B (P2 & P4) Wins the Clash!';
      } else {
        winners = alive.map((f) => f.index);
        reason = 'Team Tie!';
      }
    } else if (alive.length === 1) {
      winners = [alive[0].index];
      reason = `${this.ctx.profiles[alive[0].index].color.label} Wins Last Standing!`;
    } else {
      const bestHp = Math.max(...this.fighters.map((f) => (f.alive ? f.hp : 0)));
      winners = this.fighters.filter((f) => f.alive && f.hp === bestHp).map((f) => f.index);
      reason = winners.length === 1 ? `${this.ctx.profiles[winners[0]].color.label} Wins on HP!` : 'Arena Draw!';
    }

    const sorted = [...this.fighters].sort((a, b) => {
      if (a.alive !== b.alive) return a.alive ? -1 : 1;
      if (b.hp !== a.hp) return b.hp - a.hp;
      return b.kos - a.kos;
    });

    this.result = {
      winnerIndices: winners,
      reason,
      entries: sorted.map((f, idx) => ({
        playerIndex: f.index,
        roundScore: (f.alive ? 100 : 0) + f.kos * 50 + Math.round(f.hp),
        alive: f.alive,
        placement: idx + 1,
        statText: `${f.alive ? `${Math.round(f.hp)} HP` : 'KO'} · ${f.kos} KOs`,
      })),
    };
  }

  public getHudSnapshot(): ArcadeHudSnapshot {
    return {
      timeRemaining: this.timeRemaining,
      roundNumber: this.ctx.roundNumber,
      totalRoundsToWin: this.ctx.match.roundsToWin,
      bannerText: this.bannerText,
      players: this.fighters.map((f) => ({
        index: f.index,
        label: this.ctx.profiles[f.index].color.label,
        hex: this.ctx.profiles[f.index].color.hex,
        alive: f.alive,
        hp: f.hp,
        score: f.kos,
        roundWins: this.ctx.roundWins[f.index] ?? 0,
        statusTag: f.alive ? `${Math.round(f.hp)} HP` : 'OUT',
      })),
    };
  }

  public isRoundOver(): RoundResult | null {
    return this.result;
  }

  public dispose(): void {
    this.ctx.particles.clear();
  }
}
