import {
  drawBlock25D,
  drawCharacter25D,
  fillPatternRect,
  PatternTheme,
} from '../engine/canvas25d';
import { ArcadeGameInstance, GameContext } from '../engine/gameInterface';
import { ArcadeHudSnapshot, PlayerInputState, RoundResult } from '../types';

interface Dodger {
  index: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fx: number;
  fy: number;
  hp: number;
  alive: boolean;
  stars: number;
  hitFlash: number;
  survivalTime: number;
}

interface Meteor {
  x: number;
  y: number;
  r: number;
  warnTimer: number;
  boomTimer: number;
}

export class MeteorDodgeGame implements ArcadeGameInstance {
  public readonly worldWidth = 900;
  public readonly worldHeight = 560;

  private ctx: GameContext;
  private players: Dodger[] = [];
  private meteors: Meteor[] = [];
  private stars: { x: number; y: number; bob: number }[] = [];
  private spawnTimer = 0.8;
  private starTimer = 2.0;
  private timeElapsed = 0;
  private timeRemaining: number;
  private result: RoundResult | null = null;
  private bannerText: string | null = 'DODGE METEOR RINGS!';
  private bannerTimer = 2.0;

  constructor(ctx: GameContext) {
    this.ctx = ctx;
    this.timeRemaining = ctx.match.roundDuration;
    this.spawnPlayers();
  }

  private spawnPlayers(): void {
    const cx = this.worldWidth / 2;
    const cy = this.worldHeight / 2;
    const spawns: [number, number][] = [
      [cx - 180, cy + 110],
      [cx + 180, cy + 110],
      [cx + 180, cy - 110],
      [cx - 180, cy - 110],
    ];
    this.players = this.ctx.profiles.map((p, i) => ({
      index: p.index,
      x: spawns[i][0],
      y: spawns[i][1],
      vx: 0,
      vy: 0,
      fx: 1,
      fy: 0,
      hp: 100,
      alive: true,
      stars: 0,
      hitFlash: 0,
      survivalTime: 0,
    }));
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

    const diff = this.ctx.match.difficulty === 'mayhem' ? 1.45 : this.ctx.match.difficulty === 'chill' ? 0.72 : 1;
    const intensity = 1 + (1 - this.timeRemaining / this.ctx.match.roundDuration) * 1.1;

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = Math.max(0.28, (0.95 / diff) / intensity);
      const pad = 80;
      this.meteors.push({
        x: pad + Math.random() * (this.worldWidth - pad * 2),
        y: pad + Math.random() * (this.worldHeight - pad * 2),
        r: 44 + Math.random() * 24,
        warnTimer: 1.05 / Math.sqrt(intensity),
        boomTimer: 0,
      });
    }

    this.starTimer -= dt;
    if (this.starTimer <= 0 && this.stars.length < 4) {
      this.starTimer = 2.6;
      this.stars.push({
        x: 90 + Math.random() * (this.worldWidth - 180),
        y: 90 + Math.random() * (this.worldHeight - 180),
        bob: Math.random() * Math.PI * 2,
      });
    }

    // Update meteors
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      if (m.warnTimer > 0) {
        m.warnTimer -= dt;
        if (m.warnTimer <= 0) {
          m.boomTimer = 0.35;
          this.ctx.audio.playExplosion();
          this.ctx.camera.addShake(9, this.ctx.arcadeSettings.screenShake);
          this.ctx.particles.burst(m.x, m.y, '#F97316', 18, 230, 6);
          for (const p of this.players) {
            if (!p.alive) continue;
            const d = Math.hypot(p.x - m.x, p.y - m.y);
            if (d < m.r + 16) {
              const ang = Math.atan2(p.y - m.y, p.x - m.x);
              p.hp = Math.max(0, p.hp - 34);
              p.hitFlash = 0.2;
              p.vx = Math.cos(ang) * 440;
              p.vy = Math.sin(ang) * 440;
              if (p.hp <= 0) {
                p.alive = false;
                this.ctx.audio.playEliminate();
                this.ctx.particles.popText(p.x, p.y - 18, 'CRUSHED!', '#EF4444');
              }
            }
          }
        }
      } else {
        m.boomTimer -= dt;
        if (m.boomTimer <= 0) this.meteors.splice(i, 1);
      }
    }

    const r = 20;
    const pad = 42;
    for (const p of this.players) {
      if (!p.alive) continue;
      p.survivalTime += dt;
      p.hitFlash = Math.max(0, p.hitFlash - dt);
      const inp = inputs[p.index];
      if (Math.hypot(inp.moveX, inp.moveY) > 0.1) {
        const len = Math.hypot(inp.moveX, inp.moveY);
        p.fx = inp.moveX / len;
        p.fy = inp.moveY / len;
      }

      p.vx += (inp.moveX * 285 - p.vx) * Math.min(1, dt * 13);
      p.vy += (inp.moveY * 285 - p.vy) * Math.min(1, dt * 13);
      p.x = Math.max(pad + r, Math.min(this.worldWidth - pad - r, p.x + p.vx * dt));
      p.y = Math.max(pad + r, Math.min(this.worldHeight - pad - r, p.y + p.vy * dt));

      for (let i = this.stars.length - 1; i >= 0; i--) {
        if (Math.hypot(p.x - this.stars[i].x, p.y - this.stars[i].y) < r + 18) {
          p.stars += 1;
          p.hp = Math.min(100, p.hp + 15);
          this.ctx.audio.playCoin();
          this.ctx.particles.popText(p.x, p.y - 20, '+STAR!', '#FACC15');
          this.stars.splice(i, 1);
        }
      }
    }

    // Bump rivals!
    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i];
        const b = this.players[j];
        if (!a.alive || !b.alive) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d < r * 2 && d > 0.001) {
          const nx = dx / d;
          const ny = dy / d;
          const ov = r * 2 - d;
          a.x -= nx * ov * 0.5;
          a.y -= ny * ov * 0.5;
          b.x += nx * ov * 0.5;
          b.y += ny * ov * 0.5;
          a.vx -= nx * 160;
          a.vy -= ny * 160;
          b.vx += nx * 160;
          b.vy += ny * 160;
        }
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
    ctx.fillStyle = '#2B0D06';
    ctx.fillRect(0, 0, viewportW, viewportH);

    ctx.save();
    this.ctx.camera.applyTransform(ctx, this.worldWidth, this.worldHeight, viewportW, viewportH);

    const theme: PatternTheme =
      this.ctx.match.arenaIndex === 1 ? 'ice' : 'lava_rock';
    drawBlock25D(ctx, 32, 32, this.worldWidth - 64, this.worldHeight - 64, 18, '#F97316', '#7C2D12', '#111111', 22);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(36, 36, this.worldWidth - 72, this.worldHeight - 72, 18);
    ctx.clip();
    fillPatternRect(ctx, theme, 36, 36, this.worldWidth - 72, this.worldHeight - 72);
    ctx.restore();

    // Stars
    for (const s of this.stars) {
      const sy = s.y + Math.sin(this.timeElapsed * 5 + s.bob) * 4;
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(s.x, sy, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Meteor target rings & falling rock
    for (const m of this.meteors) {
      if (m.warnTimer > 0) {
        const prog = Math.max(0.15, 1 - m.warnTimer);
        ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = 'rgba(250, 204, 21, 0.45)';
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r * prog, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#F97316';
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r * 0.88, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    const sorted = [...this.players].sort((a, b) => a.y - b.y);
    for (const p of sorted) {
      if (!p.alive) continue;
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
        hitFlash: p.hitFlash > 0,
        hpRatio: p.hp / 100,
        showHpBar: true,
        scale: 1.06,
      });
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
      ? `${this.ctx.profiles[alive[0].index].color.label} Outlasts the Meteor Shower!`
      : 'Survivors Beat the Storm!';

    const sorted = [...this.players].sort((a, b) => {
      if (a.alive !== b.alive) return a.alive ? -1 : 1;
      if (b.hp !== a.hp) return b.hp - a.hp;
      return b.stars - a.stars;
    });

    this.result = {
      winnerIndices: winners,
      reason,
      entries: sorted.map((p, idx) => ({
        playerIndex: p.index,
        roundScore: (p.alive ? 100 : 0) + p.stars * 20 + Math.round(p.hp),
        alive: p.alive,
        placement: idx + 1,
        statText: `${p.alive ? `${Math.round(p.hp)} HP` : 'OUT'} · ${p.stars} Stars`,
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
        hp: p.hp,
        score: p.stars,
        roundWins: this.ctx.roundWins[p.index] ?? 0,
        statusTag: p.alive ? `${Math.round(p.hp)} HP` : 'OUT',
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
