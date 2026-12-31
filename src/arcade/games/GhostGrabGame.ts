import {
  drawBlock25D,
  drawCharacter25D,
  drawCylinder25D,
  fillPatternRect,
} from '../engine/canvas25d';
import { ArcadeGameInstance, GameContext } from '../engine/gameInterface';
import { ArcadeHudSnapshot, PlayerInputState, RoundResult } from '../types';

interface GhostPlayer {
  index: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  score: number;
  hidden: boolean;
  hideCooldown: number;
  actionCooldown: number;
  flashAnim: number;
  caughtTimer: number;
  survivalAccum: number;
}

interface MansionProp {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
}

interface DecoyGhost {
  x: number;
  y: number;
  color: string;
  life: number;
}

export class GhostGrabGame implements ArcadeGameInstance {
  public readonly worldWidth = 920;
  public readonly worldHeight = 580;

  private ctx: GameContext;
  private players: GhostPlayer[] = [];
  private props: MansionProp[] = [];
  private decoys: DecoyGhost[] = [];
  private armor = { x: 460, y: 290, vx: 110, vy: 80, active: false };

  private seekerIdx = 0;
  private roleTimer = 20;
  private radarTimer = 0;
  private timeElapsed = 0;
  private timeRemaining: number;
  private bannerText: string | null = 'P1 IS THE SEEKER!';
  private bannerTimer = 2.0;
  private result: RoundResult | null = null;

  constructor(ctx: GameContext) {
    this.ctx = ctx;
    this.timeRemaining = ctx.match.roundDuration;
    this.initMansion();
    this.initPlayers();
  }

  private initMansion(): void {
    const aIdx = this.ctx.match.arenaIndex;
    this.armor.active = aIdx === 1;
    const propCol = aIdx === 1 ? '#166534' : '#78350f';
    this.props = [
      { x: 185, y: 125, w: 96, h: 48, color: propCol },
      { x: 640, y: 125, w: 96, h: 48, color: propCol },
      { x: 185, y: 405, w: 96, h: 48, color: propCol },
      { x: 640, y: 405, w: 96, h: 48, color: propCol },
      { x: 410, y: 255, w: 100, h: 70, color: propCol },
      { x: 110, y: 255, w: 56, h: 70, color: propCol },
      { x: 754, y: 255, w: 56, h: 70, color: propCol },
    ];
  }

  private initPlayers(): void {
    const spawns: [number, number][] = [
      [130, 450],
      [790, 450],
      [790, 130],
      [130, 130],
    ];
    this.players = this.ctx.profiles.map((p, i) => ({
      index: p.index,
      x: spawns[i][0],
      y: spawns[i][1],
      vx: 0,
      vy: 0,
      facingX: 0,
      facingY: 1,
      score: 0,
      hidden: false,
      hideCooldown: 0,
      actionCooldown: 0,
      flashAnim: 0,
      caughtTimer: 0,
      survivalAccum: 0,
    }));
  }

  public update(dt: number, inputs: PlayerInputState[], viewportW: number, viewportH: number): void {
    this.timeElapsed += dt;
    if (this.result) {
      this.ctx.particles.update(dt);
      this.ctx.camera.update([], this.worldWidth, this.worldHeight, viewportW, viewportH, dt, 0.94, 1.04);
      return;
    }

    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    this.radarTimer = Math.max(0, this.radarTimer - dt);
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }

    // Rotate seeker every 20s so everyone hunts!
    this.roleTimer -= dt;
    if (this.roleTimer <= 0) {
      this.roleTimer = 20;
      this.seekerIdx = (this.seekerIdx + 1) % this.players.length;
      for (const p of this.players) {
        p.hidden = false;
        p.caughtTimer = 0;
      }
      this.ctx.audio.playGravityFlip();
      this.bannerText = `${this.ctx.profiles[this.seekerIdx].color.label} IS NOW THE SEEKER!`;
      this.bannerTimer = 2.0;
    }

    // Patrolling armor
    if (this.armor.active) {
      this.armor.x += this.armor.vx * dt;
      this.armor.y += this.armor.vy * dt;
      if (this.armor.x < 90 || this.armor.x > this.worldWidth - 90) this.armor.vx *= -1;
      if (this.armor.y < 80 || this.armor.y > this.worldHeight - 80) this.armor.vy *= -1;
    }

    for (let i = this.decoys.length - 1; i >= 0; i--) {
      this.decoys[i].life -= dt;
      if (this.decoys[i].life <= 0) this.decoys.splice(i, 1);
    }

    const r = 18;
    for (const p of this.players) {
      p.hideCooldown = Math.max(0, p.hideCooldown - dt);
      p.actionCooldown = Math.max(0, p.actionCooldown - dt);
      p.flashAnim = Math.max(0, p.flashAnim - dt);

      if (p.caughtTimer > 0) {
        p.caughtTimer -= dt;
        continue;
      }

      const isSeeker = p.index === this.seekerIdx;
      const inp = inputs[p.index];

      if (Math.hypot(inp.moveX, inp.moveY) > 0.1) {
        const len = Math.hypot(inp.moveX, inp.moveY);
        p.facingX = inp.moveX / len;
        p.facingY = inp.moveY / len;
      }

      const spd = isSeeker ? 275 : p.hidden ? 140 : 250;
      p.vx += (inp.moveX * spd - p.vx) * Math.min(1, dt * 13);
      p.vy += (inp.moveY * spd - p.vy) * Math.min(1, dt * 13);
      p.x = Math.max(54, Math.min(this.worldWidth - 54, p.x + p.vx * dt));
      p.y = Math.max(46, Math.min(this.worldHeight - 46, p.y + p.vy * dt));

      // Collide with props
      let nearProp = false;
      for (const pr of this.props) {
        const nearX = Math.max(pr.x, Math.min(p.x, pr.x + pr.w));
        const nearY = Math.max(pr.y, Math.min(p.y, pr.y + pr.h));
        const dx = p.x - nearX;
        const dy = p.y - nearY;
        const d = Math.hypot(dx, dy);
        if (d < 46) nearProp = true;
        if (d < r && d > 0.001) {
          p.x = nearX + (dx / d) * r;
          p.y = nearY + (dy / d) * r;
        }
      }

      if (isSeeker) {
        p.hidden = false;
        const hiderInCone = this.players.some((o) => {
          if (o.index === p.index || o.caughtTimer > 0) return false;
          const dx = o.x - p.x;
          const dy = o.y - p.y;
          const d = Math.hypot(dx, dy);
          if (d >= 175 || d <= 0.01) return false;
          return (dx / d) * p.facingX + (dy / d) * p.facingY > 0.45;
        });

        // FLASH cone capture (auto-catches inside cone!)
        if ((inp.action1Pressed || inp.action1Held || hiderInCone) && p.actionCooldown <= 0) {
          p.actionCooldown = 0.52;
          p.flashAnim = 0.25;
          this.ctx.audio.playLaser();

          for (const o of this.players) {
            if (o.index === p.index || o.caughtTimer > 0) continue;
            const dx = o.x - p.x;
            const dy = o.y - p.y;
            const d = Math.hypot(dx, dy);
            if (d < 175 && d > 0.01) {
              const dot = (dx / d) * p.facingX + (dy / d) * p.facingY;
              if (dot > 0.45) {
                p.score += 3;
                o.caughtTimer = 1.6;
                o.hidden = false;
                o.x = 80 + Math.random() * (this.worldWidth - 160);
                o.y = 80 + Math.random() * (this.worldHeight - 160);
                this.ctx.audio.playGoal();
                this.ctx.particles.burst(dx + p.x, dy + p.y, '#fde047', 16, 200, 5);
                this.ctx.particles.popText(p.x, p.y - 24, 'CAUGHT +3!', '#fde047');
              }
            }
          }
        }

        // Auto-RADAR reveal
        if (p.hideCooldown <= 0) {
          p.hideCooldown = 5.4;
          this.radarTimer = 2.4;
          this.ctx.audio.playPowerup();
          this.ctx.particles.ring(p.x, p.y, '#a78bfa', 180);
        }
      } else {
        // Hider survival points
        p.survivalAccum += dt;
        if (p.survivalAccum >= 2.5) {
          p.survivalAccum -= 2.5;
          p.score += 1;
        }

        // Automatically camouflage near props when creeping or stationary
        p.hidden = nearProp && Math.hypot(p.vx, p.vy) < 165;

        const seeker = this.players[this.seekerIdx];
        const seekerClose =
          seeker && Math.hypot(seeker.x - p.x, seeker.y - p.y) < 115;
        if ((inp.action2Pressed || inp.action1Pressed || seekerClose) && p.actionCooldown <= 0) {
          p.actionCooldown = 4.0;
          this.decoys.push({
            x: p.x,
            y: p.y,
            color: this.ctx.profiles[p.index].color.hex,
            life: 3.5,
          });
          p.vx = p.facingX * 480;
          p.vy = p.facingY * 480;
          this.ctx.audio.playDash();
          this.ctx.particles.burst(p.x, p.y, '#a78bfa', 10, 140, 4);
        }
      }
    }

    this.ctx.particles.update(dt);
    this.ctx.camera.update([], this.worldWidth, this.worldHeight, viewportW, viewportH, dt, 0.94, 1.04);

    if (this.timeRemaining <= 0) {
      this.finishRound();
    }
  }

  public render(ctx: CanvasRenderingContext2D, viewportW: number, viewportH: number): void {
    ctx.fillStyle = this.ctx.match.arenaIndex === 1 ? '#B8E99A' : '#DDD6FE';
    ctx.fillRect(0, 0, viewportW, viewportH);

    ctx.save();
    this.ctx.camera.applyTransform(ctx, this.worldWidth, this.worldHeight, viewportW, viewportH);

    drawBlock25D(ctx, 26, 20, this.worldWidth - 52, this.worldHeight - 40, 14, '#9A6B4A', '#6B4226', '#232A32', 20);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(36, 28, this.worldWidth - 72, this.worldHeight - 56, 12);
    ctx.clip();
    fillPatternRect(ctx, this.ctx.match.arenaIndex === 1 ? 'grass' : 'mansion', 36, 28, this.worldWidth - 72, this.worldHeight - 56);
    ctx.restore();

    // Seeker Flashlight Cone
    const seeker = this.players[this.seekerIdx];
    if (seeker) {
      const ang = Math.atan2(seeker.facingY, seeker.facingX);
      ctx.save();
      ctx.fillStyle = seeker.flashAnim > 0 ? 'rgba(254, 240, 138, 0.58)' : 'rgba(253, 224, 71, 0.24)';
      ctx.beginPath();
      ctx.moveTo(seeker.x, seeker.y);
      ctx.arc(seeker.x, seeker.y, 175, ang - 0.52, ang + 0.52);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Props
    for (const pr of this.props) {
      drawBlock25D(ctx, pr.x, pr.y, pr.w, pr.h, 16, pr.color, '#1e1b2e', '#09050e', 8);
    }

    // Patrol Armor
    if (this.armor.active) {
      drawCylinder25D(ctx, this.armor.x, this.armor.y, 20, 16, '#94a3b8', '#334155');
    }

    // Decoys
    for (const d of this.decoys) {
      ctx.save();
      ctx.globalAlpha = 0.65;
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(d.x, d.y, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Players
    const sorted = [...this.players].sort((a, b) => a.y - b.y);
    for (const p of sorted) {
      if (p.caughtTimer > 0) continue;
      const prof = this.ctx.profiles[p.index];
      const isSeeker = p.index === this.seekerIdx;
      ctx.save();
      if (p.hidden) ctx.globalAlpha = 0.26;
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
        crown: isSeeker,
        carryLabel: isSeeker ? 'SEEKER' : p.hidden ? 'HIDDEN' : undefined,
        carryColor: isSeeker ? '#fde047' : '#a78bfa',
        scale: 1.05,
      });
      ctx.restore();

      if (!isSeeker && this.radarTimer > 0) {
        ctx.save();
        ctx.strokeStyle = '#a78bfa';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 26 + Math.sin(this.timeElapsed * 12) * 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    this.ctx.particles.render(ctx);
    ctx.restore();
  }

  private finishRound(): void {
    const sorted = [...this.players].sort((a, b) => b.score - a.score);
    const best = sorted[0].score;
    const winners = this.players.filter((p) => p.score === best).map((p) => p.index);
    this.result = {
      winnerIndices: winners,
      reason:
        winners.length === 1
          ? `${this.ctx.profiles[winners[0]].color.label} Wins Ghost Grab (${best} Pts)!`
          : `Mansion Tie at ${best} Pts!`,
      entries: sorted.map((p, idx) => ({
        playerIndex: p.index,
        roundScore: p.score * 100,
        alive: true,
        placement: idx + 1,
        statText: `${p.score} Points`,
      })),
    };
  }

  public getHudSnapshot(): ArcadeHudSnapshot {
    return {
      timeRemaining: this.timeRemaining,
      roundNumber: this.ctx.roundNumber,
      totalRoundsToWin: this.ctx.match.roundsToWin,
      bannerText: this.bannerText,
      waveLabel: `Seeker: P${this.seekerIdx + 1}`,
      players: this.players.map((p) => ({
        index: p.index,
        label: this.ctx.profiles[p.index].color.label,
        hex: this.ctx.profiles[p.index].color.hex,
        alive: p.caughtTimer <= 0,
        hp: 100,
        score: p.score,
        roundWins: this.ctx.roundWins[p.index] ?? 0,
        statusTag: p.index === this.seekerIdx ? 'SEEKER' : `${p.score} Pts`,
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
