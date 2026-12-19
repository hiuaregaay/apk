import {
  drawBlock25D,
  drawCharacter25D,
  drawCylinder25D,
  fillPatternRect,
} from '../engine/canvas25d';
import { ArcadeGameInstance, GameContext } from '../engine/gameInterface';
import { ArcadeHudSnapshot, PlayerInputState, RoundResult } from '../types';

interface Raider {
  index: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  score: number;
  stealCooldown: number;
  stealTimer: number;
  trapCooldown: number;
  stunTimer: number;
  invulnTimer: number;
  hitFlashTimer: number;
  hasCrown: boolean;
  crownTick: number;
}

interface Loot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: 'coin' | 'emerald' | 'crown';
  delay: number;
}

interface Boulder {
  x: number;
  y: number;
  vx: number;
  r: number;
  warnTimer: number;
}

interface Dart {
  x: number;
  y: number;
  vy: number;
  warnTimer: number;
}

export class TreasureTroubleGame implements ArcadeGameInstance {
  public readonly worldWidth = 920;
  public readonly worldHeight = 580;

  private ctx: GameContext;
  private players: Raider[] = [];
  private loot: Loot[] = [];
  private chests: { x: number; y: number }[] = [];
  private traps: { ownerIdx: number; x: number; y: number; arm: number }[] = [];
  private boulders: Boulder[] = [];
  private darts: Dart[] = [];
  private spikes: { x: number; y: number; w: number; h: number; offset: number }[] = [];
  private pillars: { x: number; y: number; r: number }[] = [];
  private walls: { x: number; y: number; w: number; h: number }[] = [];

  private spawnTimer = 0.6;
  private chestTimer = 5.5;
  private boulderTimer = 3.4;
  private dartTimer = 3.0;
  private timeElapsed = 0;
  private timeRemaining: number;
  private result: RoundResult | null = null;
  private bannerText: string | null = 'GRAB THE CURSED CROWN!';
  private bannerTimer = 2.0;

  constructor(ctx: GameContext) {
    this.ctx = ctx;
    this.timeRemaining = ctx.match.roundDuration;
    this.buildTemple();
    this.spawnPlayers();
    this.loot.push({ x: this.worldWidth / 2, y: this.worldHeight / 2, vx: 0, vy: 0, kind: 'crown', delay: 0 });
    for (let i = 0; i < 10; i++) this.spawnRandomLoot(i % 4 === 0 ? 'emerald' : 'coin');
    this.spawnChest();
  }

  private buildTemple(): void {
    const cx = this.worldWidth / 2;
    const cy = this.worldHeight / 2;
    this.pillars = [
      { x: cx - 190, y: cy - 115, r: 24 },
      { x: cx + 190, y: cy - 115, r: 24 },
      { x: cx - 190, y: cy + 115, r: 24 },
      { x: cx + 190, y: cy + 115, r: 24 },
    ];

    if (this.ctx.match.arenaIndex === 1) {
      this.spikes = [
        { x: cx - 95, y: cy - 75, w: 68, h: 68, offset: 0 },
        { x: cx + 27, y: cy + 7, w: 68, h: 68, offset: 2.2 },
        { x: cx - 34, y: cy - 185, w: 68, h: 58, offset: 1.1 },
        { x: cx - 34, y: cy + 127, w: 68, h: 58, offset: 3.3 },
      ];
    } else if (this.ctx.match.arenaIndex === 2) {
      this.walls = [
        { x: cx - 120, y: cy - 165, w: 90, h: 24 },
        { x: cx + 30, y: cy - 165, w: 90, h: 24 },
        { x: cx - 120, y: cy + 141, w: 90, h: 24 },
        { x: cx + 30, y: cy + 141, w: 90, h: 24 },
        { x: cx - 285, y: cy - 60, w: 26, h: 120 },
        { x: cx + 259, y: cy - 60, w: 26, h: 120 },
      ];
    }
  }

  private spawnPlayers(): void {
    const corners: [number, number][] = [
      [105, this.worldHeight - 105],
      [this.worldWidth - 105, this.worldHeight - 105],
      [this.worldWidth - 105, 105],
      [105, 105],
    ];
    this.players = this.ctx.profiles.map((p, idx) => ({
      index: p.index,
      x: corners[idx][0],
      y: corners[idx][1],
      vx: 0,
      vy: 0,
      facingX: idx % 2 === 0 ? 1 : -1,
      facingY: 0,
      score: 0,
      stealCooldown: 0,
      stealTimer: 0,
      trapCooldown: 0,
      stunTimer: 0,
      invulnTimer: 0,
      hitFlashTimer: 0,
      hasCrown: false,
      crownTick: 0,
    }));
  }

  private spawnRandomLoot(kind: 'coin' | 'emerald'): void {
    const x = 65 + Math.random() * (this.worldWidth - 130);
    const y = 65 + Math.random() * (this.worldHeight - 130);
    if (this.pillars.some((pl) => Math.hypot(pl.x - x, pl.y - y) < pl.r + 24)) return;
    this.loot.push({ x, y, vx: 0, vy: 0, kind, delay: 0 });
  }

  private spawnChest(): void {
    if (this.chests.length >= 2) return;
    const x = 150 + Math.random() * (this.worldWidth - 300);
    const y = 120 + Math.random() * (this.worldHeight - 240);
    if (this.pillars.some((pl) => Math.hypot(pl.x - x, pl.y - y) < pl.r + 36)) return;
    this.chests.push({ x, y });
    this.ctx.particles.ring(x, y, '#fbbf24', 48);
  }

  public update(dt: number, inputs: PlayerInputState[], viewportW: number, viewportH: number): void {
    this.timeElapsed += dt;
    if (this.result) {
      this.ctx.particles.update(dt);
      this.ctx.camera.update([], this.worldWidth, this.worldHeight, viewportW, viewportH, dt, 0.94, 1.08);
      return;
    }

    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }

    const diffMult =
      this.ctx.match.difficulty === 'mayhem' ? 1.45 : this.ctx.match.difficulty === 'chill' ? 0.65 : 1;

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.loot.length < 18) {
      this.spawnTimer = 0.9;
      this.spawnRandomLoot(Math.random() < 0.28 ? 'emerald' : 'coin');
    }

    this.chestTimer -= dt;
    if (this.chestTimer <= 0) {
      this.chestTimer = 7.5;
      this.spawnChest();
    }

    // Boulders
    this.boulderTimer -= dt;
    if (this.boulderTimer <= 0) {
      this.boulderTimer = 3.2 / diffMult;
      const fromLeft = Math.random() < 0.5;
      this.boulders.push({
        x: fromLeft ? -30 : this.worldWidth + 30,
        y: 110 + Math.random() * (this.worldHeight - 220),
        vx: (fromLeft ? 1 : -1) * (235 * diffMult),
        r: 25,
        warnTimer: 0.65,
      });
    }

    for (let i = this.boulders.length - 1; i >= 0; i--) {
      const b = this.boulders[i];
      if (b.warnTimer > 0) {
        b.warnTimer -= dt;
        continue;
      }
      b.x += b.vx * dt;
      if (b.x < -70 || b.x > this.worldWidth + 70) this.boulders.splice(i, 1);
    }

    // Darts
    if (this.ctx.match.arenaIndex !== 1) {
      this.dartTimer -= dt;
      if (this.dartTimer <= 0) {
        this.dartTimer = 2.8 / diffMult;
        const fromTop = Math.random() < 0.5;
        this.darts.push({
          x: 150 + Math.random() * (this.worldWidth - 300),
          y: fromTop ? -15 : this.worldHeight + 15,
          vy: (fromTop ? 1 : -1) * (350 * diffMult),
          warnTimer: 0.65,
        });
      }
    }

    for (let i = this.darts.length - 1; i >= 0; i--) {
      const d = this.darts[i];
      if (d.warnTimer > 0) {
        d.warnTimer -= dt;
        continue;
      }
      d.y += d.vy * dt;
      if (d.y < -40 || d.y > this.worldHeight + 40) this.darts.splice(i, 1);
    }

    for (const l of this.loot) {
      l.delay = Math.max(0, l.delay - dt);
      l.x = Math.max(40, Math.min(this.worldWidth - 40, l.x + l.vx * dt));
      l.y = Math.max(40, Math.min(this.worldHeight - 40, l.y + l.vy * dt));
      l.vx *= 0.9;
      l.vy *= 0.9;
    }

    for (const t of this.traps) t.arm = Math.max(0, t.arm - dt);

    const r = 18;
    for (const p of this.players) {
      p.stealCooldown = Math.max(0, p.stealCooldown - dt);
      p.stealTimer = Math.max(0, p.stealTimer - dt);
      p.trapCooldown = Math.max(0, p.trapCooldown - dt);
      p.stunTimer = Math.max(0, p.stunTimer - dt);
      p.invulnTimer = Math.max(0, p.invulnTimer - dt);
      p.hitFlashTimer = Math.max(0, p.hitFlashTimer - dt);

      if (p.hasCrown) {
        p.crownTick += dt;
        if (p.crownTick >= 0.5) {
          p.crownTick -= 0.5;
          p.score += 1;
          this.ctx.particles.popText(p.x, p.y - 24, '+1', '#fbbf24');
        }
      }

      const inp = inputs[p.index];
      if (p.stunTimer <= 0) {
        if (Math.hypot(inp.moveX, inp.moveY) > 0.1) {
          const len = Math.hypot(inp.moveX, inp.moveY);
          p.facingX = inp.moveX / len;
          p.facingY = inp.moveY / len;
        }
        const spd = (p.hasCrown ? 230 : 255) * (p.stealTimer > 0 ? 2.1 : 1);
        p.vx += (inp.moveX * spd - p.vx) * Math.min(1, dt * 13);
        p.vy += (inp.moveY * spd - p.vy) * Math.min(1, dt * 13);

        const target = this.players.find(
          (o) =>
            o.index !== p.index &&
            o.invulnTimer <= 0 &&
            (o.score > 0 || o.hasCrown) &&
            Math.hypot(o.x - p.x, o.y - p.y) < 70,
        );
        const autoSteal = Boolean(target) && Math.hypot(inp.moveX, inp.moveY) > 0.2;

        if ((inp.action1Pressed || inp.action1Held || autoSteal) && p.stealCooldown <= 0) {
          p.stealCooldown = 0.85;
          p.stealTimer = 0.2;
          if (target) {
            const d = Math.max(1, Math.hypot(target.x - p.x, target.y - p.y));
            p.facingX = (target.x - p.x) / d;
            p.facingY = (target.y - p.y) / d;
          }
          p.vx = p.facingX * 520;
          p.vy = p.facingY * 520;
          this.ctx.audio.playDash();
          this.ctx.particles.ring(p.x + p.facingX * 22, p.y + p.facingY * 22, '#fde047', 48);
        }

        const chaserClose = this.players.some(
          (o) => o.index !== p.index && Math.hypot(o.x - p.x, o.y - p.y) < 105,
        );
        const autoTrap = (p.hasCrown || p.score >= 5) && chaserClose && Math.hypot(inp.moveX, inp.moveY) > 0.3;

        if ((inp.action2Pressed || inp.action2Held || autoTrap) && p.trapCooldown <= 0) {
          p.trapCooldown = 3.6;
          this.traps.push({
            ownerIdx: p.index,
            x: p.x - p.facingX * 24,
            y: p.y - p.facingY * 24,
            arm: 0.55,
          });
          this.ctx.audio.playBombPlace();
          this.ctx.particles.popText(p.x, p.y - 20, 'TRAP SET', '#c084fc');
        }
      } else {
        p.vx *= 0.9;
        p.vy *= 0.9;
      }

      p.x = Math.max(36, Math.min(this.worldWidth - 36, p.x + p.vx * dt));
      p.y = Math.max(36, Math.min(this.worldHeight - 36, p.y + p.vy * dt));

      for (const pl of this.pillars) {
        const dx = p.x - pl.x;
        const dy = p.y - pl.y;
        const d = Math.hypot(dx, dy);
        if (d < r + pl.r && d > 0.01) {
          p.x = pl.x + (dx / d) * (r + pl.r);
          p.y = pl.y + (dy / d) * (r + pl.r);
        }
      }

      for (const w of this.walls) {
        const nx = Math.max(w.x, Math.min(p.x, w.x + w.w));
        const ny = Math.max(w.y, Math.min(p.y, w.y + w.h));
        const dx = p.x - nx;
        const dy = p.y - ny;
        const d = Math.hypot(dx, dy);
        if (d < r && d > 0.001) {
          p.x = nx + (dx / d) * r;
          p.y = ny + (dy / d) * r;
        }
      }

      // Open chests
      for (let i = this.chests.length - 1; i >= 0; i--) {
        const ch = this.chests[i];
        if (Math.hypot(p.x - ch.x, p.y - ch.y) < r + 24) {
          this.ctx.audio.playPowerup();
          this.ctx.particles.burst(ch.x, ch.y, '#fbbf24', 20, 220, 5);
          this.ctx.particles.popText(ch.x, ch.y - 24, 'CHEST JACKPOT!', '#fde047');
          for (let k = 0; k < 5; k++) {
            const ang = (k / 5) * Math.PI * 2;
            this.loot.push({
              x: ch.x,
              y: ch.y,
              vx: Math.cos(ang) * 180,
              vy: Math.sin(ang) * 180,
              kind: k === 0 ? 'emerald' : 'coin',
              delay: 0.2,
            });
          }
          this.chests.splice(i, 1);
        }
      }

      if (p.stealTimer > 0) {
        for (const o of this.players) {
          if (o.index === p.index || o.invulnTimer > 0) continue;
          if (Math.hypot(o.x - p.x, o.y - p.y) < r * 2 + 12) {
            this.knockLoose(o, 4, (o.x - p.x) * 8, (o.y - p.y) * 8);
          }
        }
      }

      for (const b of this.boulders) {
        if (b.warnTimer <= 0 && p.invulnTimer <= 0 && Math.hypot(p.x - b.x, p.y - b.y) < r + b.r) {
          this.knockLoose(p, 5, b.vx * 1.4, (p.y - b.y) * 6);
        }
      }

      for (let i = this.darts.length - 1; i >= 0; i--) {
        const d = this.darts[i];
        if (d.warnTimer <= 0 && p.invulnTimer <= 0 && Math.hypot(p.x - d.x, p.y - d.y) < r + 14) {
          this.knockLoose(p, 3, (p.x - d.x) * 5, d.vy * 0.6);
          this.darts.splice(i, 1);
        }
      }

      for (const sp of this.spikes) {
        if (((this.timeElapsed + sp.offset) % 4.0) > 2.8 && p.invulnTimer <= 0 && p.x > sp.x && p.x < sp.x + sp.w && p.y > sp.y && p.y < sp.y + sp.h) {
          this.knockLoose(p, 3, -p.facingX * 260, -p.facingY * 260);
        }
      }

      for (let i = this.traps.length - 1; i >= 0; i--) {
        const tr = this.traps[i];
        if (tr.arm > 0 || tr.ownerIdx === p.index) continue;
        if (Math.hypot(p.x - tr.x, p.y - tr.y) < r + 16) {
          this.knockLoose(p, 3, 0, 0);
          p.stunTimer = 1.25;
          this.traps.splice(i, 1);
        }
      }

      for (let i = this.loot.length - 1; i >= 0; i--) {
        const l = this.loot[i];
        if (l.delay > 0) continue;
        const ld = Math.hypot(p.x - l.x, p.y - l.y);
        if (ld < 46 && ld > 1) {
          l.x += ((p.x - l.x) / ld) * 180 * dt;
          l.y += ((p.y - l.y) / ld) * 180 * dt;
        }
        if (ld < r + 18) {
          if (l.kind === 'crown') {
            p.hasCrown = true;
            this.ctx.audio.playPowerup();
            this.ctx.particles.popText(p.x, p.y - 24, 'CROWN CLAIMED!', '#fbbf24');
          } else {
            const val = l.kind === 'emerald' ? 3 : 1;
            p.score += val;
            this.ctx.audio.playCoin();
            this.ctx.particles.popText(p.x, p.y - 20, `+${val}`, l.kind === 'emerald' ? '#34d399' : '#fde047');
          }
          this.loot.splice(i, 1);
        }
      }
    }

    this.ctx.particles.update(dt);
    this.ctx.camera.update(
      this.players.map((p) => ({ x: p.x, y: p.y })),
      this.worldWidth,
      this.worldHeight,
      viewportW,
      viewportH,
      dt,
      0.92,
      1.14,
    );

    const goal = this.ctx.match.scoreLimit;
    if (this.timeRemaining <= 0 || (goal > 0 && this.players.some((p) => p.score >= goal))) {
      this.finishRound();
    }
  }

  private knockLoose(target: Raider, maxDrop: number, kbX: number, kbY: number): void {
    target.invulnTimer = 0.85;
    target.stunTimer = 0.4;
    target.hitFlashTimer = 0.16;
    target.vx = kbX;
    target.vy = kbY;
    this.ctx.audio.playHit();
    this.ctx.camera.addShake(8, this.ctx.arcadeSettings.screenShake);
    if (target.hasCrown) {
      target.hasCrown = false;
      this.loot.push({ x: target.x, y: target.y, vx: (Math.random() - 0.5) * 240, vy: (Math.random() - 0.5) * 240, kind: 'crown', delay: 0.5 });
      this.ctx.particles.popText(target.x, target.y - 24, 'CROWN DROPPED!', '#f87171');
    }
    const drop = Math.min(target.score, maxDrop);
    target.score -= drop;
    for (let i = 0; i < drop; i++) {
      const a = Math.random() * Math.PI * 2;
      this.loot.push({ x: target.x, y: target.y, vx: Math.cos(a) * 200, vy: Math.sin(a) * 200, kind: 'coin', delay: 0.45 });
    }
  }

  public render(ctx: CanvasRenderingContext2D, viewportW: number, viewportH: number): void {
    ctx.fillStyle = '#1f140a';
    ctx.fillRect(0, 0, viewportW, viewportH);

    ctx.save();
    this.ctx.camera.applyTransform(ctx, this.worldWidth, this.worldHeight, viewportW, viewportH);

    fillPatternRect(ctx, 'sand', 0, 0, this.worldWidth, this.worldHeight);
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, this.worldWidth - 14, this.worldHeight - 14);

    // Center Crown Pedestal
    const cx = this.worldWidth / 2;
    const cy = this.worldHeight / 2;
    drawCylinder25D(ctx, cx, cy, 52, 6, '#f59e0b', '#92400e');

    // Spikes
    for (const sp of this.spikes) {
      const cycle = (this.timeElapsed + sp.offset) % 4.0;
      const warn = cycle > 2.0 && cycle <= 2.8;
      const active = cycle > 2.8;
      drawBlock25D(ctx, sp.x, sp.y, sp.w, sp.h, 3, active ? '#991b1b' : warn ? '#d97706' : '#334155', '#1c1917');
      if (active) {
        ctx.fillStyle = '#f8fafc';
        for (let sx = sp.x + 14; sx < sp.x + sp.w - 6; sx += 20) {
          for (let sy = sp.y + 14; sy < sp.y + sp.h - 6; sy += 20) {
            ctx.beginPath();
            ctx.moveTo(sx - 6, sy + 6);
            ctx.lineTo(sx, sy - 8);
            ctx.lineTo(sx + 6, sy + 6);
            ctx.closePath();
            ctx.fill();
          }
        }
      }
    }

    // Telegraphs for boulders & darts
    for (const b of this.boulders) {
      if (b.warnTimer > 0) {
        ctx.fillStyle = 'rgba(245, 158, 11, 0.25)';
        ctx.fillRect(0, b.y - b.r, this.worldWidth, b.r * 2);
      }
    }
    for (const d of this.darts) {
      if (d.warnTimer > 0) {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
        ctx.fillRect(d.x - 10, 0, 20, this.worldHeight);
      }
    }

    // Traps
    for (const tr of this.traps) {
      ctx.save();
      ctx.strokeStyle = '#a855f7';
      ctx.fillStyle = 'rgba(168, 85, 247, 0.28)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(tr.x, tr.y, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Walls & Pillars
    for (const w of this.walls) drawBlock25D(ctx, w.x, w.y - 6, w.w, w.h, 14, '#854d0e', '#451a03', '#292524', 6);
    for (const pl of this.pillars) drawCylinder25D(ctx, pl.x, pl.y, pl.r, 14, '#d97706', '#78350f');

    // Chests
    for (const ch of this.chests) {
      drawBlock25D(ctx, ch.x - 18, ch.y - 14, 36, 26, 10, '#b45309', '#78350f', '#fbbf24', 6);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(ch.x - 4, ch.y - 4, 8, 10);
    }

    // Loot
    for (const l of this.loot) {
      const ly = l.y + Math.sin(this.timeElapsed * 5 + l.x * 0.05) * 3;
      if (l.kind === 'crown') {
        drawCylinder25D(ctx, l.x, ly, 16, 6, '#fde047', '#b45309');
        ctx.fillStyle = '#0f172a';
        ctx.font = '800 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('👑', l.x, ly);
      } else if (l.kind === 'emerald') {
        drawBlock25D(ctx, l.x - 9, ly - 9, 18, 18, 4, '#10b981', '#047857', '#064e3b', 4);
      } else {
        drawCylinder25D(ctx, l.x, ly, 9, 3, '#fde047', '#ca8a04');
      }
    }

    // Boulders & Darts
    for (const b of this.boulders) {
      if (b.warnTimer <= 0) drawCylinder25D(ctx, b.x, b.y, b.r, 10, '#a8a29e', '#57534e');
    }
    for (const d of this.darts) {
      if (d.warnTimer <= 0) {
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(d.x, d.y, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Players
    for (const p of [...this.players].sort((a, b) => a.y - b.y)) {
      const prof = this.ctx.profiles[p.index];
      drawCharacter25D(ctx, {
        x: p.x,
        y: p.y,
        vx: p.vx,
        vy: p.vy,
        facingX: p.facingX,
        facingY: p.facingY,
        time: this.timeElapsed,
        characterId: prof.characterId,
        color: prof.color,
        alive: true,
        dashing: p.stealTimer > 0,
        stunned: p.stunTimer > 0,
        hitFlash: p.hitFlashTimer > 0,
        invulnBlink: p.invulnTimer > 0,
        crown: p.hasCrown,
        scale: 1.08,
      });
    }

    this.ctx.particles.render(ctx);
    ctx.restore();
  }

  private finishRound(): void {
    const best = Math.max(...this.players.map((p) => p.score));
    const winners = this.players.filter((p) => p.score === best).map((p) => p.index);
    const sorted = [...this.players].sort((a, b) => b.score - a.score);
    this.result = {
      winnerIndices: winners,
      reason: winners.length === 1 ? `${this.ctx.profiles[winners[0]].color.label} Escaped with ${best} Gold!` : `Tie Heist (${best} Gold)!`,
      entries: sorted.map((p, idx) => ({
        playerIndex: p.index,
        roundScore: p.score,
        alive: true,
        placement: idx + 1,
        statText: `${p.score} Gold${p.hasCrown ? ' · Crown' : ''}`,
      })),
    };
  }

  public getHudSnapshot(): ArcadeHudSnapshot {
    return {
      timeRemaining: this.timeRemaining,
      roundNumber: this.ctx.roundNumber,
      totalRoundsToWin: this.ctx.match.roundsToWin,
      bannerText: this.bannerText,
      players: this.players.map((p) => ({
        index: p.index,
        label: this.ctx.profiles[p.index].color.label,
        hex: this.ctx.profiles[p.index].color.hex,
        alive: true,
        hp: 100,
        score: p.score,
        roundWins: this.ctx.roundWins[p.index] ?? 0,
        statusTag: `${p.score}g${p.hasCrown ? ' ★' : ''}`,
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
