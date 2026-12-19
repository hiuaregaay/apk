import {
  drawBlock25D,
  drawCharacter25D,
  drawCylinder25D,
  fillPatternRect,
  PatternTheme,
} from '../engine/canvas25d';
import { ArcadeGameInstance, GameContext } from '../engine/gameInterface';
import { ArcadeHudSnapshot, PlayerInputState, RoundResult } from '../types';

interface Runner {
  index: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fx: number;
  fy: number;
  alive: boolean;
  passShield: number;
  stunTimer: number;
  survivalTime: number;
  passes: number;
}

export class HotPotatoGame implements ArcadeGameInstance {
  public readonly worldWidth = 900;
  public readonly worldHeight = 560;

  private ctx: GameContext;
  private players: Runner[] = [];
  private pillars: { x: number; y: number; w: number; h: number }[] = [];
  private bumpers: { x: number; y: number; r: number; pulse: number }[] = [];
  private holderIndex = 0;
  private fuseTimer = 7.5;
  private fuseMax = 7.5;
  private timeElapsed = 0;
  private timeRemaining: number;
  private result: RoundResult | null = null;
  private bannerText: string | null = 'PASS THE BOMB BEFORE BOOM!';
  private bannerTimer = 2.0;

  constructor(ctx: GameContext) {
    this.ctx = ctx;
    this.timeRemaining = ctx.match.roundDuration;
    this.initArena();
    this.spawnPlayers();
    this.pickRandomHolder();
  }

  private initArena(): void {
    const cx = this.worldWidth / 2;
    const cy = this.worldHeight / 2;
    const aIdx = this.ctx.match.arenaIndex;
    if (aIdx === 0) {
      this.pillars = [
        { x: cx - 180, y: cy - 105, w: 56, h: 56 },
        { x: cx + 124, y: cy - 105, w: 56, h: 56 },
        { x: cx - 180, y: cy + 49, w: 56, h: 56 },
        { x: cx + 124, y: cy + 49, w: 56, h: 56 },
      ];
    } else if (aIdx === 1) {
      this.bumpers = [
        { x: cx, y: cy, r: 34, pulse: 0 },
        { x: cx - 210, y: cy, r: 26, pulse: 0 },
        { x: cx + 210, y: cy, r: 26, pulse: 0 },
      ];
    } else {
      this.pillars = [
        { x: cx - 28, y: cy - 135, w: 56, h: 90 },
        { x: cx - 28, y: cy + 45, w: 56, h: 90 },
      ];
    }
  }

  private spawnPlayers(): void {
    const cx = this.worldWidth / 2;
    const cy = this.worldHeight / 2;
    const spawns: [number, number][] = [
      [cx - 260, cy + 140],
      [cx + 260, cy + 140],
      [cx + 260, cy - 140],
      [cx - 260, cy - 140],
    ];
    this.players = this.ctx.profiles.map((p, i) => ({
      index: p.index,
      x: spawns[i][0],
      y: spawns[i][1],
      vx: 0,
      vy: 0,
      fx: i % 2 === 0 ? 1 : -1,
      fy: 0,
      alive: true,
      passShield: 0,
      stunTimer: 0,
      survivalTime: 0,
      passes: 0,
    }));
  }

  private pickRandomHolder(): void {
    const alive = this.players.filter((p) => p.alive);
    if (alive.length <= 1) return;
    const pick = alive[Math.floor(Math.random() * alive.length)];
    this.holderIndex = pick.index;
    this.fuseMax = this.ctx.match.difficulty === 'mayhem' ? 5.8 : 7.5;
    this.fuseTimer = this.fuseMax;
    pick.passShield = 0.8;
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

    for (const b of this.bumpers) {
      b.pulse = Math.max(0, b.pulse - dt * 5);
    }

    const r = 20;
    const pad = 42;
    for (const p of this.players) {
      if (!p.alive) continue;
      p.survivalTime += dt;
      p.passShield = Math.max(0, p.passShield - dt);
      p.stunTimer = Math.max(0, p.stunTimer - dt);

      const inp = inputs[p.index];
      if (Math.hypot(inp.moveX, inp.moveY) > 0.1) {
        const len = Math.hypot(inp.moveX, inp.moveY);
        p.fx = inp.moveX / len;
        p.fy = inp.moveY / len;
      }

      const isHolder = p.index === this.holderIndex;
      const spd = isHolder ? 315 : 265;
      if (p.stunTimer <= 0) {
        p.vx += (inp.moveX * spd - p.vx) * Math.min(1, dt * 13);
        p.vy += (inp.moveY * spd - p.vy) * Math.min(1, dt * 13);
      } else {
        p.vx *= 0.88;
        p.vy *= 0.88;
      }

      p.x = Math.max(pad + r, Math.min(this.worldWidth - pad - r, p.x + p.vx * dt));
      p.y = Math.max(pad + r, Math.min(this.worldHeight - pad - r, p.y + p.vy * dt));

      for (const pl of this.pillars) {
        const cx = Math.max(pl.x, Math.min(p.x, pl.x + pl.w));
        const cy = Math.max(pl.y, Math.min(p.y, pl.y + pl.h));
        const dx = p.x - cx;
        const dy = p.y - cy;
        const d = Math.hypot(dx, dy);
        if (d < r && d > 0.001) {
          p.x = cx + (dx / d) * r;
          p.y = cy + (dy / d) * r;
        }
      }

      for (const bmp of this.bumpers) {
        const dx = p.x - bmp.x;
        const dy = p.y - bmp.y;
        const d = Math.hypot(dx, dy);
        if (d < r + bmp.r && d > 0.001) {
          p.x = bmp.x + (dx / d) * (r + bmp.r);
          p.y = bmp.y + (dy / d) * (r + bmp.r);
          p.vx = (dx / d) * 480;
          p.vy = (dy / d) * 480;
          bmp.pulse = 1;
          this.ctx.audio.playPaddleHit();
        }
      }
    }

    // Bomb Tag passing + soft bump
    const holder = this.players.find((p) => p.index === this.holderIndex && p.alive);
    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i];
        const b = this.players[j];
        if (!a.alive || !b.alive) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d < r * 2.1 && d > 0.001) {
          if (holder && (a.index === holder.index || b.index === holder.index)) {
            const other = a.index === holder.index ? b : a;
            if (holder.passShield <= 0 && other.passShield <= 0) {
              this.holderIndex = other.index;
              holder.passes += 1;
              other.passShield = 0.6;
              holder.passShield = 0.6;
              this.ctx.audio.playBombPlace();
              this.ctx.particles.popText(other.x, other.y - 26, 'TAGGED!', '#FACC15');
              this.ctx.particles.ring(other.x, other.y, '#F97316', 44);
            }
          }
          const nx = dx / d;
          const ny = dy / d;
          const ov = r * 2 - d;
          if (ov > 0) {
            a.x -= nx * ov * 0.5;
            a.y -= ny * ov * 0.5;
            b.x += nx * ov * 0.5;
            b.y += ny * ov * 0.5;
          }
        }
      }
    }

    // Fuse countdown
    if (holder) {
      this.fuseTimer -= dt;
      if (this.fuseTimer <= 0) {
        holder.alive = false;
        this.ctx.audio.playExplosion();
        this.ctx.camera.addShake(16, this.ctx.arcadeSettings.screenShake);
        this.ctx.particles.burst(holder.x, holder.y, '#EF4444', 28, 280, 7);
        this.ctx.particles.burst(holder.x, holder.y, '#FACC15', 18, 220, 5);
        this.ctx.particles.popText(holder.x, holder.y - 20, 'BOOM!', '#EF4444');
        this.bannerText = `${this.ctx.profiles[holder.index].color.label} EXPLODED!`;
        this.bannerTimer = 1.6;
        this.pickRandomHolder();
      }
    }

    this.ctx.particles.update(dt);
    const alive = this.players.filter((p) => p.alive);
    this.ctx.camera.update(
      alive.map((p) => ({ x: p.x, y: p.y })),
      this.worldWidth,
      this.worldHeight,
      viewportW,
      viewportH,
      dt,
      0.92,
      1.1,
    );

    if (alive.length <= 1 || this.timeRemaining <= 0) {
      this.finishRound();
    }
  }

  public render(ctx: CanvasRenderingContext2D, viewportW: number, viewportH: number): void {
    ctx.fillStyle = '#1E1B4B';
    ctx.fillRect(0, 0, viewportW, viewportH);

    ctx.save();
    this.ctx.camera.applyTransform(ctx, this.worldWidth, this.worldHeight, viewportW, viewportH);

    const theme: PatternTheme =
      this.ctx.match.arenaIndex === 1 ? 'cyber' : this.ctx.match.arenaIndex === 2 ? 'factory' : 'stone';
    drawBlock25D(ctx, 32, 32, this.worldWidth - 64, this.worldHeight - 64, 18, '#334155', '#0F172A', '#111111', 22);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(36, 36, this.worldWidth - 72, this.worldHeight - 72, 18);
    ctx.clip();
    fillPatternRect(ctx, theme, 36, 36, this.worldWidth - 72, this.worldHeight - 72);
    ctx.restore();

    for (const pl of this.pillars) {
      drawBlock25D(ctx, pl.x, pl.y, pl.w, pl.h, 16, '#F59E0B', '#B45309', '#111111', 10);
    }

    for (const bmp of this.bumpers) {
      const sc = 1 + bmp.pulse * 0.25;
      drawCylinder25D(ctx, bmp.x, bmp.y, bmp.r * sc, 12, '#38BDF8', '#0284C7', '#111111');
    }

    const sorted = [...this.players].sort((a, b) => a.y - b.y);
    for (const p of sorted) {
      if (!p.alive) continue;
      const isHolder = p.index === this.holderIndex;
      if (isHolder) {
        const pulse = 0.5 + 0.5 * Math.sin(this.timeElapsed * (this.fuseTimer < 2.2 ? 26 : 12));
        ctx.save();
        ctx.strokeStyle = this.fuseTimer < 2.2 ? '#EF4444' : '#FACC15';
        ctx.lineWidth = 4 + pulse * 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 34 + pulse * 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      drawCharacter25D(ctx, {
        x: p.x,
        y: p.y,
        vx: p.vx,
        vy: p.vy,
        facingX: p.fx,
        facingY: p.fy,
        time: this.timeElapsed,
        characterId: this.ctx.profiles[p.index].characterId,
        color: this.ctx.profiles[p.index].color,
        alive: p.alive,
        carryLabel: isHolder ? `BOMB ${this.fuseTimer.toFixed(1)}s` : undefined,
        carryColor: this.fuseTimer < 2.2 ? '#EF4444' : '#FACC15',
        scale: 1.06,
      });

      if (isHolder) {
        ctx.save();
        ctx.fillStyle = '#111111';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x + 15, p.y - 24, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.arc(p.x + 21, p.y - 34, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    this.ctx.particles.render(ctx);
    ctx.restore();
  }

  private finishRound(): void {
    const alive = this.players.filter((p) => p.alive);
    const winners = alive.length === 1
      ? [alive[0].index]
      : alive.map((p) => p.index);
    const reason = alive.length === 1
      ? `${this.ctx.profiles[alive[0].index].color.label} Survives the Blast!`
      : 'Survivors Split the Round!';

    const sorted = [...this.players].sort((a, b) => {
      if (a.alive !== b.alive) return a.alive ? -1 : 1;
      if (b.survivalTime !== a.survivalTime) return b.survivalTime - a.survivalTime;
      return b.passes - a.passes;
    });

    this.result = {
      winnerIndices: winners,
      reason,
      entries: sorted.map((p, idx) => ({
        playerIndex: p.index,
        roundScore: (p.alive ? 120 : 0) + Math.round(p.survivalTime) + p.passes * 15,
        alive: p.alive,
        placement: idx + 1,
        statText: `${p.alive ? 'SURVIVED' : 'BOOM'} · ${p.passes} Tags`,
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
        alive: p.alive,
        hp: p.alive ? 100 : 0,
        score: p.passes,
        roundWins: this.ctx.roundWins[p.index] ?? 0,
        statusTag: !p.alive ? 'BOOM' : p.index === this.holderIndex ? 'BOMB!' : 'SAFE',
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
