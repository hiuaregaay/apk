import {
  drawBlock25D,
  drawCharacter25D,
  drawCylinder25D,
  fillPatternRect,
  PatternTheme,
} from '../engine/canvas25d';
import { ArcadeGameInstance, GameContext } from '../engine/gameInterface';
import { ArcadeHudSnapshot, PlayerInputState, RoundResult } from '../types';

interface CrownPlayer {
  index: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fx: number;
  fy: number;
  points: number;
  stunTimer: number;
  stealGrace: number;
}

export class CrownCaptureGame implements ArcadeGameInstance {
  public readonly worldWidth = 900;
  public readonly worldHeight = 560;

  private ctx: GameContext;
  private players: CrownPlayer[] = [];
  private crownOwner: number | null = null;
  private crownX = 450;
  private crownY = 280;
  private crownPickupCooldown = 0;
  private jumpPads: { x: number; y: number; r: number; pulse: number }[] = [];
  private blocks: { x: number; y: number; w: number; h: number }[] = [];
  private timeElapsed = 0;
  private timeRemaining: number;
  private result: RoundResult | null = null;
  private bannerText: string | null = 'GRAB & HOLD THE CROWN!';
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
    this.jumpPads = [
      { x: 115, y: 115, r: 26, pulse: 0 },
      { x: this.worldWidth - 115, y: 115, r: 26, pulse: 0 },
      { x: 115, y: this.worldHeight - 115, r: 26, pulse: 0 },
      { x: this.worldWidth - 115, y: this.worldHeight - 115, r: 26, pulse: 0 },
    ];
    if (this.ctx.match.arenaIndex !== 2) {
      this.blocks = [
        { x: cx - 175, y: cy - 30, w: 46, h: 60 },
        { x: cx + 129, y: cy - 30, w: 46, h: 60 },
      ];
    }
  }

  private spawnPlayers(): void {
    const cx = this.worldWidth / 2;
    const cy = this.worldHeight / 2;
    const spawns: [number, number][] = [
      [cx - 250, cy + 150],
      [cx + 250, cy + 150],
      [cx + 250, cy - 150],
      [cx - 250, cy - 150],
    ];
    this.players = this.ctx.profiles.map((p, i) => ({
      index: p.index,
      x: spawns[i][0],
      y: spawns[i][1],
      vx: 0,
      vy: 0,
      fx: i % 2 === 0 ? 1 : -1,
      fy: 0,
      points: 0,
      stunTimer: 0,
      stealGrace: 0,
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
    this.crownPickupCooldown = Math.max(0, this.crownPickupCooldown - dt);
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }

    for (const jp of this.jumpPads) jp.pulse = Math.max(0, jp.pulse - dt * 4);

    const r = 20;
    const pad = 42;
    for (const p of this.players) {
      p.stunTimer = Math.max(0, p.stunTimer - dt);
      p.stealGrace = Math.max(0, p.stealGrace - dt);
      const inp = inputs[p.index];

      if (Math.hypot(inp.moveX, inp.moveY) > 0.1) {
        const len = Math.hypot(inp.moveX, inp.moveY);
        p.fx = inp.moveX / len;
        p.fy = inp.moveY / len;
      }

      const isKing = this.crownOwner === p.index;
      if (isKing) {
        p.points += 12 * dt;
        this.crownX = p.x;
        this.crownY = p.y;
      }

      const spd = isKing ? 245 : 290;
      if (p.stunTimer <= 0) {
        p.vx += (inp.moveX * spd - p.vx) * Math.min(1, dt * 13);
        p.vy += (inp.moveY * spd - p.vy) * Math.min(1, dt * 13);
      } else {
        p.vx *= 0.88;
        p.vy *= 0.88;
      }

      p.x = Math.max(pad + r, Math.min(this.worldWidth - pad - r, p.x + p.vx * dt));
      p.y = Math.max(pad + r, Math.min(this.worldHeight - pad - r, p.y + p.vy * dt));

      for (const blk of this.blocks) {
        const cx = Math.max(blk.x, Math.min(p.x, blk.x + blk.w));
        const cy = Math.max(blk.y, Math.min(p.y, blk.y + blk.h));
        const dx = p.x - cx;
        const dy = p.y - cy;
        const d = Math.hypot(dx, dy);
        if (d < r && d > 0.001) {
          p.x = cx + (dx / d) * r;
          p.y = cy + (dy / d) * r;
        }
      }

      for (const jp of this.jumpPads) {
        if (Math.hypot(p.x - jp.x, p.y - jp.y) < jp.r + 12) {
          const toCenterAng = Math.atan2(this.worldHeight / 2 - p.y, this.worldWidth / 2 - p.x);
          p.vx = Math.cos(toCenterAng) * 580;
          p.vy = Math.sin(toCenterAng) * 580;
          jp.pulse = 1;
          this.ctx.audio.playJump();
        }
      }

      if (this.crownOwner === null && this.crownPickupCooldown <= 0) {
        if (Math.hypot(p.x - this.crownX, p.y - this.crownY) < r + 20) {
          this.crownOwner = p.index;
          p.stealGrace = 0.65;
          this.ctx.audio.playPowerup();
          this.ctx.particles.popText(p.x, p.y - 24, 'CROWNED!', '#FACC15');
        }
      }
    }

    // Rival tackle knocks crown loose
    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i];
        const b = this.players[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d < r * 2.15 && d > 0.001) {
          const nx = dx / d;
          const ny = dy / d;
          if (this.crownOwner === a.index && a.stealGrace <= 0) {
            this.crownOwner = b.index;
            b.stealGrace = 0.7;
            a.stunTimer = 0.45;
            a.vx = -nx * 360;
            a.vy = -ny * 360;
            this.ctx.audio.playHit();
            this.ctx.particles.popText(b.x, b.y - 26, 'STOLEN!', '#FACC15');
          } else if (this.crownOwner === b.index && b.stealGrace <= 0) {
            this.crownOwner = a.index;
            a.stealGrace = 0.7;
            b.stunTimer = 0.45;
            b.vx = nx * 360;
            b.vy = ny * 360;
            this.ctx.audio.playHit();
            this.ctx.particles.popText(a.x, a.y - 26, 'STOLEN!', '#FACC15');
          }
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
    ctx.fillStyle = this.ctx.match.arenaIndex === 1 ? '#B8E99A' : '#F6DFB0';
    ctx.fillRect(0, 0, viewportW, viewportH);

    ctx.save();
    this.ctx.camera.applyTransform(ctx, this.worldWidth, this.worldHeight, viewportW, viewportH);

    const theme: PatternTheme =
      this.ctx.match.arenaIndex === 1 ? 'grass' : 'sand';
    drawBlock25D(ctx, 32, 32, this.worldWidth - 64, this.worldHeight - 64, 18, '#F5B422', '#B45309', '#232A32', 22);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(36, 36, this.worldWidth - 72, this.worldHeight - 72, 18);
    ctx.clip();
    fillPatternRect(ctx, theme, 36, 36, this.worldWidth - 72, this.worldHeight - 72);
    ctx.restore();

    for (const jp of this.jumpPads) {
      drawCylinder25D(ctx, jp.x, jp.y, jp.r * (1 + jp.pulse * 0.2), 10, '#1DA1E8', '#0284C7', '#232A32');
    }

    for (const blk of this.blocks) {
      drawBlock25D(ctx, blk.x, blk.y, blk.w, blk.h, 14, '#E2E8F0', '#94A3B8', '#232A32', 8);
    }

    // Dropped Crown on pedestal
    if (this.crownOwner === null) {
      const bob = Math.sin(this.timeElapsed * 5) * 5;
      drawCylinder25D(ctx, this.crownX, this.crownY, 22, 8, '#F5B422', '#B45309', '#232A32');
      ctx.fillStyle = '#FEF08A';
      ctx.font = '800 18px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('👑', this.crownX, this.crownY - 12 + bob);
    }

    const sorted = [...this.players].sort((a, b) => a.y - b.y);
    for (const p of sorted) {
      const isKing = this.crownOwner === p.index;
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
        crown: isKing,
        stunned: p.stunTimer > 0,
        carryLabel: `${Math.floor(p.points)} PTS`,
        carryColor: isKing ? '#FACC15' : '#FFFFFF',
        scale: 1.06,
      });
    }

    this.ctx.particles.render(ctx);
    ctx.restore();
  }

  private finishRound(): void {
    const best = Math.max(...this.players.map((p) => Math.floor(p.points)));
    const winners = this.players.filter((p) => Math.floor(p.points) === best).map((p) => p.index);
    const reason = winners.length === 1
      ? `${this.ctx.profiles[winners[0]].color.label} Rules the Crown!`
      : 'Shared Royal Victory!';
    const sorted = [...this.players].sort((a, b) => b.points - a.points);
    this.result = {
      winnerIndices: winners,
      reason,
      entries: sorted.map((p, idx) => ({
        playerIndex: p.index,
        roundScore: Math.floor(p.points),
        alive: true,
        placement: idx + 1,
        statText: `${Math.floor(p.points)} Crown Pts`,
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
        score: Math.floor(p.points),
        roundWins: this.ctx.roundWins[p.index] ?? 0,
        statusTag: this.crownOwner === p.index ? 'KING' : `${Math.floor(p.points)}`,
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
