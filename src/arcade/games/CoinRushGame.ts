import {
  drawBlock25D,
  drawCharacter25D,
  fillPatternRect,
} from '../engine/canvas25d';
import { ArcadeGameInstance, GameContext } from '../engine/gameInterface';
import { ArcadeHudSnapshot, PlayerInputState, RoundResult } from '../types';

interface Collector {
  index: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fx: number;
  fy: number;
  coins: number;
  bumpCd: number;
  stunTimer: number;
}

interface LootCoin {
  x: number;
  y: number;
  vx: number;
  vy: number;
  value: number;
  col: string;
  bob: number;
}

export class CoinRushGame implements ArcadeGameInstance {
  public readonly worldWidth = 900;
  public readonly worldHeight = 560;

  private ctx: GameContext;
  private players: Collector[] = [];
  private coins: LootCoin[] = [];
  private chestTimer = 2.0;
  private timeElapsed = 0;
  private timeRemaining: number;
  private result: RoundResult | null = null;
  private bannerText: string | null = 'GRAB COINS · BUMP RIVALS!';
  private bannerTimer = 2.0;

  constructor(ctx: GameContext) {
    this.ctx = ctx;
    this.timeRemaining = ctx.match.roundDuration;
    this.spawnPlayers();
    this.burstCoins(this.worldWidth / 2, this.worldHeight / 2, 12);
  }

  private spawnPlayers(): void {
    const cx = this.worldWidth / 2;
    const cy = this.worldHeight / 2;
    const spawns: [number, number][] = [
      [cx - 250, cy + 140],
      [cx + 250, cy + 140],
      [cx + 250, cy - 140],
      [cx - 250, cy - 140],
    ];
    this.players = this.ctx.profiles.map((p, i) => ({
      index: p.index,
      x: spawns[i][0],
      y: spawns[i][1],
      vx: 0,
      vy: 0,
      fx: i % 2 === 0 ? 1 : -1,
      fy: 0,
      coins: 0,
      bumpCd: 0,
      stunTimer: 0,
    }));
  }

  private burstCoins(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 190;
      const roll = Math.random();
      const value = roll < 0.14 ? 5 : roll < 0.4 ? 3 : 1;
      const col = value === 5 ? '#38BDF8' : value === 3 ? '#FACC15' : '#FB923C';
      this.coins.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        value,
        col,
        bob: Math.random() * Math.PI * 2,
      });
    }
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

    this.chestTimer -= dt;
    if (this.chestTimer <= 0 && this.coins.length < 36) {
      this.chestTimer = 2.6;
      const rx = 140 + Math.random() * (this.worldWidth - 280);
      const ry = 120 + Math.random() * (this.worldHeight - 240);
      this.burstCoins(rx, ry, 7);
      this.ctx.audio.playPowerup();
      this.ctx.particles.ring(rx, ry, '#FACC15', 56);
    }

    const pad = 42;
    for (const c of this.coins) {
      c.x = Math.max(pad + 12, Math.min(this.worldWidth - pad - 12, c.x + c.vx * dt));
      c.y = Math.max(pad + 12, Math.min(this.worldHeight - pad - 12, c.y + c.vy * dt));
      c.vx *= 0.91;
      c.vy *= 0.91;
    }

    const r = 20;
    for (const p of this.players) {
      p.bumpCd = Math.max(0, p.bumpCd - dt);
      p.stunTimer = Math.max(0, p.stunTimer - dt);
      const inp = inputs[p.index];
      if (Math.hypot(inp.moveX, inp.moveY) > 0.1) {
        const len = Math.hypot(inp.moveX, inp.moveY);
        p.fx = inp.moveX / len;
        p.fy = inp.moveY / len;
      }

      if (p.stunTimer <= 0) {
        p.vx += (inp.moveX * 290 - p.vx) * Math.min(1, dt * 13);
        p.vy += (inp.moveY * 290 - p.vy) * Math.min(1, dt * 13);
      } else {
        p.vx *= 0.88;
        p.vy *= 0.88;
      }

      // Arena 1 moving conveyor belt in center
      if (this.ctx.match.arenaIndex === 1 && Math.abs(p.y - this.worldHeight / 2) < 55) {
        p.x += 120 * dt;
      }

      p.x = Math.max(pad + r, Math.min(this.worldWidth - pad - r, p.x + p.vx * dt));
      p.y = Math.max(pad + r, Math.min(this.worldHeight - pad - r, p.y + p.vy * dt));

      for (let i = this.coins.length - 1; i >= 0; i--) {
        const c = this.coins[i];
        if (Math.hypot(p.x - c.x, p.y - c.y) < r + 18) {
          p.coins += c.value;
          this.ctx.audio.playCoin();
          if (c.value >= 3) {
            this.ctx.particles.popText(p.x, p.y - 22, `+${c.value}`, c.col);
          }
          this.coins.splice(i, 1);
        }
      }
    }

    // Rival bump knocks coins loose!
    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i];
        const b = this.players[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d < r * 2.1 && d > 0.001) {
          const nx = dx / d;
          const ny = dy / d;
          if (a.bumpCd <= 0 && b.bumpCd <= 0) {
            a.bumpCd = 0.7;
            b.bumpCd = 0.7;
            a.vx = -nx * 320;
            a.vy = -ny * 320;
            b.vx = nx * 320;
            b.vy = ny * 320;
            this.ctx.audio.playHit();
            const dropA = Math.min(2, a.coins);
            const dropB = Math.min(2, b.coins);
            if (dropA > 0) {
              a.coins -= dropA;
              this.burstCoins(a.x - nx * 28, a.y - ny * 28, dropA);
            }
            if (dropB > 0) {
              b.coins -= dropB;
              this.burstCoins(b.x + nx * 28, b.y + ny * 28, dropB);
            }
          }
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
      1.1,
    );

    if (this.timeRemaining <= 0) {
      this.finishRound();
    }
  }

  public render(ctx: CanvasRenderingContext2D, viewportW: number, viewportH: number): void {
    ctx.fillStyle = '#FFE4A3';
    ctx.fillRect(0, 0, viewportW, viewportH);

    ctx.save();
    this.ctx.camera.applyTransform(ctx, this.worldWidth, this.worldHeight, viewportW, viewportH);

    drawBlock25D(ctx, 32, 32, this.worldWidth - 64, this.worldHeight - 64, 18, '#F5B422', '#B45309', '#232A32', 22);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(36, 36, this.worldWidth - 72, this.worldHeight - 72, 18);
    ctx.clip();
    fillPatternRect(ctx, 'wood', 36, 36, this.worldWidth - 72, this.worldHeight - 72);
    ctx.restore();

    if (this.ctx.match.arenaIndex === 1) {
      ctx.fillStyle = '#64748B';
      ctx.strokeStyle = '#232A32';
      ctx.lineWidth = 3.5;
      ctx.fillRect(80, this.worldHeight / 2 - 48, this.worldWidth - 160, 96);
      ctx.strokeRect(80, this.worldHeight / 2 - 48, this.worldWidth - 160, 96);
    }

    for (const c of this.coins) {
      const cy = c.y + Math.sin(this.timeElapsed * 5 + c.bob) * 3;
      ctx.fillStyle = c.col;
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(c.x, cy, c.value >= 3 ? 13 : 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    const sorted = [...this.players].sort((a, b) => a.y - b.y);
    for (const p of sorted) {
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
        carryLabel: `${p.coins} 💰`,
        carryColor: '#FDE047',
        scale: 1.06,
      });
    }

    this.ctx.particles.render(ctx);
    ctx.restore();
  }

  private finishRound(): void {
    const best = Math.max(...this.players.map((p) => p.coins));
    const winners = this.players.filter((p) => p.coins === best).map((p) => p.index);
    const reason = winners.length === 1
      ? `${this.ctx.profiles[winners[0]].color.label} Collects the Most Gold!`
      : 'Coin Rush Tie!';
    const sorted = [...this.players].sort((a, b) => b.coins - a.coins);
    this.result = {
      winnerIndices: winners,
      reason,
      entries: sorted.map((p, idx) => ({
        playerIndex: p.index,
        roundScore: p.coins,
        alive: true,
        placement: idx + 1,
        statText: `${p.coins} Coins`,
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
        score: p.coins,
        roundWins: this.ctx.roundWins[p.index] ?? 0,
        statusTag: `${p.coins} 💰`,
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
