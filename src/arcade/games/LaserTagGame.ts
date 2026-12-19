import {
  drawBlock25D,
  drawCharacter25D,
  fillPatternRect,
} from '../engine/canvas25d';
import { ArcadeGameInstance, GameContext } from '../engine/gameInterface';
import { ArcadeHudSnapshot, PlayerInputState, RoundResult } from '../types';

interface LaserBot {
  index: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fx: number;
  fy: number;
  hits: number;
  fireCd: number;
  invulnTimer: number;
  spreadTimer: number;
}

interface LaserBolt {
  x: number;
  y: number;
  vx: number;
  vy: number;
  owner: number;
  col: string;
  bounces: number;
}

export class LaserTagGame implements ArcadeGameInstance {
  public readonly worldWidth = 900;
  public readonly worldHeight = 560;

  private ctx: GameContext;
  private players: LaserBot[] = [];
  private bolts: LaserBolt[] = [];
  private prisms: { x: number; y: number; w: number; h: number }[] = [];
  private pickups: { x: number; y: number; bob: number }[] = [];
  private pickupTimer = 4.0;
  private timeElapsed = 0;
  private timeRemaining: number;
  private result: RoundResult | null = null;
  private bannerText: string | null = 'AUTO-AIM LASER TAG!';
  private bannerTimer = 2.0;

  constructor(ctx: GameContext) {
    this.ctx = ctx;
    this.timeRemaining = ctx.match.roundDuration;
    this.initArena();
    this.spawnPlayers();
  }

  private initArena(): void {
    const cx = this.worldWidth / 2;
    const cy = this.worldHeight / 2;
    this.prisms = [
      { x: cx - 185, y: cy - 115, w: 68, h: 36 },
      { x: cx + 117, y: cy - 115, w: 68, h: 36 },
      { x: cx - 34, y: cy - 22, w: 68, h: 44 },
      { x: cx - 185, y: cy + 79, w: 68, h: 36 },
      { x: cx + 117, y: cy + 79, w: 68, h: 36 },
    ];
  }

  private spawnPlayers(): void {
    const cx = this.worldWidth / 2;
    const cy = this.worldHeight / 2;
    const spawns: [number, number][] = [
      [cx - 310, cy + 170],
      [cx + 310, cy + 170],
      [cx + 310, cy - 170],
      [cx - 310, cy - 170],
    ];
    this.players = this.ctx.profiles.map((p, i) => ({
      index: p.index,
      x: spawns[i][0],
      y: spawns[i][1],
      vx: 0,
      vy: 0,
      fx: i % 2 === 0 ? 1 : -1,
      fy: 0,
      hits: 0,
      fireCd: 0.5,
      invulnTimer: 0,
      spreadTimer: 0,
    }));
  }

  private fire(p: LaserBot, ang: number): void {
    const angles = p.spreadTimer > 0 ? [ang - 0.22, ang, ang + 0.22] : [ang];
    const col = this.ctx.profiles[p.index].color.hex;
    for (const a of angles) {
      this.bolts.push({
        x: p.x + Math.cos(a) * 26,
        y: p.y + Math.sin(a) * 26,
        vx: Math.cos(a) * 560,
        vy: Math.sin(a) * 560,
        owner: p.index,
        col,
        bounces: 1,
      });
    }
    this.ctx.audio.playLaser();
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

    this.pickupTimer -= dt;
    if (this.pickupTimer <= 0 && this.pickups.length < 2) {
      this.pickupTimer = 5.5;
      this.pickups.push({
        x: 130 + Math.random() * (this.worldWidth - 260),
        y: 110 + Math.random() * (this.worldHeight - 220),
        bob: Math.random() * Math.PI * 2,
      });
    }

    const r = 20;
    const pad = 42;
    for (const p of this.players) {
      p.fireCd = Math.max(0, p.fireCd - dt);
      p.invulnTimer = Math.max(0, p.invulnTimer - dt);
      p.spreadTimer = Math.max(0, p.spreadTimer - dt);

      const inp = inputs[p.index];
      if (Math.hypot(inp.moveX, inp.moveY) > 0.1) {
        const len = Math.hypot(inp.moveX, inp.moveY);
        p.fx = inp.moveX / len;
        p.fy = inp.moveY / len;
      }

      p.vx += (inp.moveX * 265 - p.vx) * Math.min(1, dt * 13);
      p.vy += (inp.moveY * 265 - p.vy) * Math.min(1, dt * 13);
      p.x = Math.max(pad + r, Math.min(this.worldWidth - pad - r, p.x + p.vx * dt));
      p.y = Math.max(pad + r, Math.min(this.worldHeight - pad - r, p.y + p.vy * dt));

      for (const pr of this.prisms) {
        const cx = Math.max(pr.x, Math.min(p.x, pr.x + pr.w));
        const cy = Math.max(pr.y, Math.min(p.y, pr.y + pr.h));
        const dx = p.x - cx;
        const dy = p.y - cy;
        const d = Math.hypot(dx, dy);
        if (d < r && d > 0.001) {
          p.x = cx + (dx / d) * r;
          p.y = cy + (dy / d) * r;
        }
      }

      for (let i = this.pickups.length - 1; i >= 0; i--) {
        if (Math.hypot(p.x - this.pickups[i].x, p.y - this.pickups[i].y) < r + 18) {
          p.spreadTimer = 6.0;
          this.ctx.audio.playPowerup();
          this.ctx.particles.popText(p.x, p.y - 22, 'TRIPLE LASER!', '#38BDF8');
          this.pickups.splice(i, 1);
        }
      }

      // Auto-aim toward nearest rival within 360px or fire along facing on tap
      if (p.fireCd <= 0) {
        let bestTarget: LaserBot | null = null;
        let bestDist = 360;
        for (const o of this.players) {
          if (o.index === p.index || o.invulnTimer > 0) continue;
          const d = Math.hypot(o.x - p.x, o.y - p.y);
          if (d < bestDist) {
            bestDist = d;
            bestTarget = o;
          }
        }
        if (bestTarget) {
          p.fireCd = 0.65;
          const ang = Math.atan2(bestTarget.y - p.y, bestTarget.x - p.x);
          p.fx = Math.cos(ang);
          p.fy = Math.sin(ang);
          this.fire(p, ang);
        } else if (inp.action1Pressed) {
          p.fireCd = 0.55;
          this.fire(p, Math.atan2(p.fy, p.fx));
        }
      }
    }

    // Update Laser Bolts
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      let bounced = false;
      if (b.x < pad || b.x > this.worldWidth - pad) {
        b.vx = -b.vx;
        b.x = Math.max(pad, Math.min(this.worldWidth - pad, b.x));
        bounced = true;
      }
      if (b.y < pad || b.y > this.worldHeight - pad) {
        b.vy = -b.vy;
        b.y = Math.max(pad, Math.min(this.worldHeight - pad, b.y));
        bounced = true;
      }

      for (const pr of this.prisms) {
        if (b.x >= pr.x - 5 && b.x <= pr.x + pr.w + 5 && b.y >= pr.y - 5 && b.y <= pr.y + pr.h + 5) {
          const px = Math.min(Math.abs(b.x - pr.x), Math.abs(b.x - (pr.x + pr.w)));
          const py = Math.min(Math.abs(b.y - pr.y), Math.abs(b.y - (pr.y + pr.h)));
          if (px < py) b.vx = -b.vx;
          else b.vy = -b.vy;
          b.x += b.vx * dt * 2;
          b.y += b.vy * dt * 2;
          bounced = true;
        }
      }

      if (bounced) {
        b.bounces -= 1;
        if (b.bounces < 0) {
          this.bolts.splice(i, 1);
          continue;
        }
      }

      // Hit check
      let hit = false;
      for (const p of this.players) {
        if (p.index === b.owner || p.invulnTimer > 0) continue;
        if (Math.hypot(b.x - p.x, b.y - p.y) < r + 8) {
          p.invulnTimer = 1.4;
          const shooter = this.players.find((pl) => pl.index === b.owner);
          if (shooter) shooter.hits += 1;
          this.ctx.audio.playHit();
          this.ctx.particles.burst(p.x, p.y, b.col, 14, 210, 5);
          this.ctx.particles.popText(p.x, p.y - 22, 'ZAP!', b.col);
          this.bolts.splice(i, 1);
          hit = true;
          break;
        }
      }
      if (hit) continue;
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
    ctx.fillStyle = '#070B19';
    ctx.fillRect(0, 0, viewportW, viewportH);

    ctx.save();
    this.ctx.camera.applyTransform(ctx, this.worldWidth, this.worldHeight, viewportW, viewportH);

    drawBlock25D(ctx, 32, 32, this.worldWidth - 64, this.worldHeight - 64, 18, '#38BDF8', '#0F172A', '#111111', 22);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(36, 36, this.worldWidth - 72, this.worldHeight - 72, 18);
    ctx.clip();
    fillPatternRect(ctx, 'cyber', 36, 36, this.worldWidth - 72, this.worldHeight - 72);
    ctx.restore();

    for (const pr of this.prisms) {
      drawBlock25D(ctx, pr.x, pr.y, pr.w, pr.h, 14, '#22D3EE', '#0E7490', '#111111', 9);
    }

    for (const pk of this.pickups) {
      const py = pk.y + Math.sin(this.timeElapsed * 5 + pk.bob) * 4;
      drawBlock25D(ctx, pk.x - 12, py - 12, 24, 24, 6, '#A855F7', '#581C87', '#111111', 6);
    }

    for (const b of this.bolts) {
      const ang = Math.atan2(b.vy, b.vx);
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(ang);
      ctx.fillStyle = b.col;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-12, -4, 24, 8, 4);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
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
        invulnBlink: p.invulnTimer > 0,
        carryLabel: `${p.hits} ZAPS`,
        carryColor: '#38BDF8',
        scale: 1.06,
      });
    }

    this.ctx.particles.render(ctx);
    ctx.restore();
  }

  private finishRound(): void {
    const best = Math.max(...this.players.map((p) => p.hits));
    const winners = this.players.filter((p) => p.hits === best).map((p) => p.index);
    const reason = winners.length === 1
      ? `${this.ctx.profiles[winners[0]].color.label} Wins Laser Tag!`
      : 'Laser Tag Draw!';
    const sorted = [...this.players].sort((a, b) => b.hits - a.hits);
    this.result = {
      winnerIndices: winners,
      reason,
      entries: sorted.map((p, idx) => ({
        playerIndex: p.index,
        roundScore: p.hits,
        alive: true,
        placement: idx + 1,
        statText: `${p.hits} Zaps`,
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
        score: p.hits,
        roundWins: this.ctx.roundWins[p.index] ?? 0,
        statusTag: `${p.hits} ⚡`,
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
