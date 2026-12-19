import {
  drawBlock25D,
  drawCharacter25D,
  drawCylinder25D,
  fillPatternRect,
} from '../engine/canvas25d';
import { ArcadeGameInstance, GameContext } from '../engine/gameInterface';
import { ArcadeHudSnapshot, PlayerInputState, RoundResult } from '../types';

type PartType = 'gear' | 'core' | 'toy';

interface FactoryWorker {
  index: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  holding: PartType | null;
  shoveCooldown: number;
  shoveTimer: number;
  stunTimer: number;
  interactCooldown: number;
  delivered: number;
}

interface ConveyorBelt {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
}

interface AnvilStation {
  x: number;
  y: number;
  hasGear: boolean;
  hasCore: boolean;
  hasToy: boolean;
}

interface PressHazard {
  x: number;
  y: number;
  r: number;
  timer: number;
  slamming: number;
}

export class WackyWorkshopGame implements ArcadeGameInstance {
  public readonly worldWidth = 920;
  public readonly worldHeight = 580;

  private ctx: GameContext;
  private workers: FactoryWorker[] = [];
  private belts: ConveyorBelt[] = [];
  private anvils: AnvilStation[] = [];
  private presses: PressHazard[] = [];
  private dispensers: { x: number; y: number; part: 'gear' | 'core'; color: string }[] = [];
  private chute = { x: 460, y: 500, r: 42 };

  private teamTotal = 0;
  private targetTotal = 6;
  private timeElapsed = 0;
  private timeRemaining: number;
  private bannerText: string | null = 'COMBINE GEAR + CORE AT ANVILS!';
  private bannerTimer = 2.0;
  private result: RoundResult | null = null;

  constructor(ctx: GameContext) {
    this.ctx = ctx;
    this.timeRemaining = ctx.match.roundDuration;
    this.targetTotal = ctx.match.playerCount >= 4 ? 7 : 5;
    this.initFactory();
    this.initWorkers();
  }

  private initFactory(): void {
    const cx = this.worldWidth / 2;
    const cy = this.worldHeight / 2;

    this.dispensers = [
      { x: 115, y: 105, part: 'gear', color: '#fbbf24' },
      { x: 805, y: 105, part: 'core', color: '#38bdf8' },
      { x: 115, y: 470, part: 'core', color: '#38bdf8' },
      { x: 805, y: 470, part: 'gear', color: '#fbbf24' },
    ];

    this.anvils = [
      { x: cx - 140, y: cy, hasGear: false, hasCore: false, hasToy: false },
      { x: cx + 140, y: cy, hasGear: false, hasCore: false, hasToy: false },
    ];

    this.belts = [
      { x: 180, y: 140, w: 560, h: 48, vx: 95, vy: 0 },
      { x: 180, y: 380, w: 560, h: 48, vx: -95, vy: 0 },
    ];

    this.presses = [{ x: cx, y: cy, r: 34, timer: 2.8, slamming: 0 }];
    if (this.ctx.match.arenaIndex >= 1) {
      this.presses.push(
        { x: cx - 220, y: 164, r: 28, timer: 1.8, slamming: 0 },
        { x: cx + 220, y: 404, r: 28, timer: 3.2, slamming: 0 },
      );
    }
  }

  private initWorkers(): void {
    const spawns: [number, number][] = [
      [240, 465],
      [680, 465],
      [680, 105],
      [240, 105],
    ];
    this.workers = this.ctx.profiles.map((p, i) => ({
      index: p.index,
      x: spawns[i][0],
      y: spawns[i][1],
      vx: 0,
      vy: 0,
      facingX: 0,
      facingY: 1,
      holding: null,
      shoveCooldown: 0,
      shoveTimer: 0,
      stunTimer: 0,
      interactCooldown: 0,
      delivered: 0,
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
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }

    // Stamping presses
    for (const pr of this.presses) {
      if (pr.slamming > 0) {
        pr.slamming = Math.max(0, pr.slamming - dt);
      } else {
        pr.timer -= dt;
        if (pr.timer <= 0) {
          pr.timer = this.ctx.match.arenaIndex === 1 ? 2.6 : 3.4;
          pr.slamming = 0.35;
          this.ctx.audio.playExplosion();
          this.ctx.particles.ring(pr.x, pr.y, '#fbbf24', pr.r + 22);
          for (const w of this.workers) {
            if (Math.hypot(w.x - pr.x, w.y - pr.y) < pr.r + 16) {
              const ang = Math.atan2(w.y - pr.y, w.x - pr.x);
              w.vx = Math.cos(ang) * 440;
              w.vy = Math.sin(ang) * 440;
              w.stunTimer = 0.5;
              this.ctx.particles.popText(w.x, w.y - 20, 'SQUISHED!', '#f87171');
            }
          }
        }
      }
    }

    for (const w of this.workers) {
      w.shoveCooldown = Math.max(0, w.shoveCooldown - dt);
      w.shoveTimer = Math.max(0, w.shoveTimer - dt);
      w.stunTimer = Math.max(0, w.stunTimer - dt);
      w.interactCooldown = Math.max(0, w.interactCooldown - dt);

      const inp = inputs[w.index];
      if (w.stunTimer <= 0) {
        if (Math.hypot(inp.moveX, inp.moveY) > 0.1) {
          const len = Math.hypot(inp.moveX, inp.moveY);
          w.facingX = inp.moveX / len;
          w.facingY = inp.moveY / len;
        }
        const spd = 250 * (w.shoveTimer > 0 ? 1.9 : 1);
        w.vx += (inp.moveX * spd - w.vx) * Math.min(1, dt * 13);
        w.vy += (inp.moveY * spd - w.vy) * Math.min(1, dt * 13);

        // Conveyor push
        for (const b of this.belts) {
          if (w.x >= b.x && w.x <= b.x + b.w && w.y >= b.y && w.y <= b.y + b.h) {
            w.x += b.vx * dt;
            w.y += b.vy * dt;
          }
        }

        if (inp.action1Pressed || w.interactCooldown <= 0) {
          if (this.handleGrabOrDrop(w)) w.interactCooldown = 0.5;
        }

        // Auto-deliver when stepping onto green chute with toy
        if (w.holding === 'toy' && Math.hypot(w.x - this.chute.x, w.y - this.chute.y) < this.chute.r + 12) {
          w.holding = null;
          w.delivered += 1;
          this.teamTotal += 1;
          this.ctx.audio.playGoal();
          this.ctx.particles.burst(this.chute.x, this.chute.y, '#4ade80', 18, 220, 5, 'square');
          this.ctx.particles.popText(this.chute.x, this.chute.y - 24, 'TOY DELIVERED! +1', '#4ade80');
        }

        const rivalClose = this.workers.some(
          (o) => o.index !== w.index && Math.hypot(o.x - w.x, o.y - w.y) < 52,
        );
        if ((inp.action2Pressed || inp.action2Held || (rivalClose && !this.ctx.match.coopMode)) && w.shoveCooldown <= 0) {
          w.shoveCooldown = 1.45;
          w.shoveTimer = 0.2;
          w.vx = w.facingX * 520;
          w.vy = w.facingY * 520;
          this.ctx.audio.playDash();
          for (const o of this.workers) {
            if (o.index === w.index) continue;
            if (Math.hypot(o.x - w.x, o.y - w.y) < 58) {
              const ang = Math.atan2(o.y - w.y, o.x - w.x);
              o.vx = Math.cos(ang) * 420;
              o.vy = Math.sin(ang) * 420;
              o.stunTimer = 0.28;
              this.ctx.audio.playHit();
            }
          }
        }
      } else {
        w.vx *= 0.88;
        w.vy *= 0.88;
      }

      w.x = Math.max(52, Math.min(this.worldWidth - 52, w.x + w.vx * dt));
      w.y = Math.max(44, Math.min(this.worldHeight - 44, w.y + w.vy * dt));
    }

    this.ctx.particles.update(dt);
    this.ctx.camera.update([], this.worldWidth, this.worldHeight, viewportW, viewportH, dt, 0.94, 1.04);

    if ((this.ctx.match.coopMode && this.teamTotal >= this.targetTotal) || this.timeRemaining <= 0) {
      this.finishRound();
    }
  }

  private handleGrabOrDrop(w: FactoryWorker): boolean {
    if (!w.holding) {
      for (const d of this.dispensers) {
        if (Math.hypot(w.x - d.x, w.y - d.y) < 50) {
          w.holding = d.part;
          this.ctx.audio.playUiClick();
          this.ctx.particles.popText(w.x, w.y - 20, `+${d.part.toUpperCase()}`, d.color);
          return true;
        }
      }
    }

    for (const a of this.anvils) {
      if (Math.hypot(w.x - a.x, w.y - a.y) < 56) {
        if (a.hasToy && !w.holding) {
          a.hasToy = false;
          w.holding = 'toy';
          this.ctx.audio.playCoin();
          return true;
        }
        if (w.holding === 'gear' && !a.hasGear && !a.hasToy) {
          a.hasGear = true;
          w.holding = null;
          this.ctx.audio.playUiClick();
          if (a.hasGear && a.hasCore) {
            a.hasGear = false;
            a.hasCore = false;
            a.hasToy = true;
            this.ctx.audio.playPowerup();
            this.ctx.particles.popText(a.x, a.y - 24, 'BOT BUILT!', '#4ade80');
          }
          return true;
        } else if (w.holding === 'core' && !a.hasCore && !a.hasToy) {
          a.hasCore = true;
          w.holding = null;
          this.ctx.audio.playUiClick();
          if (a.hasGear && a.hasCore) {
            a.hasGear = false;
            a.hasCore = false;
            a.hasToy = true;
            this.ctx.audio.playPowerup();
            this.ctx.particles.popText(a.x, a.y - 24, 'BOT BUILT!', '#4ade80');
          }
          return true;
        }
      }
    }
    return false;
  }

  public render(ctx: CanvasRenderingContext2D, viewportW: number, viewportH: number): void {
    ctx.fillStyle = '#121826';
    ctx.fillRect(0, 0, viewportW, viewportH);

    ctx.save();
    this.ctx.camera.applyTransform(ctx, this.worldWidth, this.worldHeight, viewportW, viewportH);

    drawBlock25D(ctx, 26, 20, this.worldWidth - 52, this.worldHeight - 40, 14, '#334155', '#0f172a', '#020617', 18);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(36, 28, this.worldWidth - 72, this.worldHeight - 56, 12);
    ctx.clip();
    fillPatternRect(ctx, 'factory', 36, 28, this.worldWidth - 72, this.worldHeight - 56);
    ctx.restore();

    // Conveyors
    for (const b of this.belts) {
      drawBlock25D(ctx, b.x, b.y, b.w, b.h, 8, '#1e293b', '#0f172a', '#020617', 8);
      ctx.save();
      ctx.fillStyle = '#fbbf24';
      const dir = b.vx >= 0 ? 1 : -1;
      const shift = ((this.timeElapsed * 80 * dir) % 40 + 40) % 40;
      for (let x = b.x + shift; x < b.x + b.w - 16; x += 40) {
        ctx.font = '800 14px sans-serif';
        ctx.fillText(dir > 0 ? '>>' : '<<', x, b.y + b.h / 2 + 5);
      }
      ctx.restore();
    }

    // Dispensers
    for (const d of this.dispensers) {
      drawCylinder25D(ctx, d.x, d.y, 28, 12, d.color, '#334155');
      ctx.fillStyle = '#0f172a';
      ctx.font = '800 10px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(d.part.toUpperCase(), d.x, d.y + 3);
    }

    // Anvils
    for (const a of this.anvils) {
      drawBlock25D(ctx, a.x - 32, a.y - 24, 64, 48, 10, '#475569', '#1e293b', '#0f172a', 10);
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 10px sans-serif';
      ctx.textAlign = 'center';
      const txt = a.hasToy
        ? 'BOT READY!'
        : `${a.hasGear ? 'GEAR ✓' : 'GEAR'} + ${a.hasCore ? 'CORE ✓' : 'CORE'}`;
      ctx.fillText(txt, a.x, a.y + 4);
    }

    // Green Delivery Chute
    drawCylinder25D(ctx, this.chute.x, this.chute.y, this.chute.r, 10, '#22c55e', '#14532d');
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 11px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DELIVER', this.chute.x, this.chute.y + 4);

    // Presses
    for (const pr of this.presses) {
      ctx.save();
      ctx.strokeStyle = pr.timer < 0.8 || pr.slamming > 0 ? '#ef4444' : '#facc15';
      ctx.fillStyle = pr.slamming > 0 ? 'rgba(239, 68, 68, 0.72)' : 'rgba(250, 204, 21, 0.18)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Workers
    const sorted = [...this.workers].sort((a, b) => a.y - b.y);
    for (const w of sorted) {
      const prof = this.ctx.profiles[w.index];
      drawCharacter25D(ctx, {
        x: w.x,
        y: w.y,
        vx: w.vx,
        vy: w.vy,
        facingX: w.facingX,
        facingY: w.facingY,
        time: this.timeElapsed,
        characterId: prof.characterId,
        color: prof.color,
        dashing: w.shoveTimer > 0,
        stunned: w.stunTimer > 0,
        carryLabel: w.holding ? w.holding.toUpperCase() : undefined,
        carryColor: w.holding === 'toy' ? '#4ade80' : w.holding === 'gear' ? '#fbbf24' : '#38bdf8',
        scale: 1.05,
      });
    }

    this.ctx.particles.render(ctx);
    ctx.restore();
  }

  private finishRound(): void {
    const sorted = [...this.workers].sort((a, b) => b.delivered - a.delivered);
    if (this.ctx.match.coopMode) {
      const won = this.teamTotal >= this.targetTotal;
      this.result = {
        winnerIndices: won ? this.workers.map((w) => w.index) : [],
        isCoopWin: won,
        reason: won
          ? `Quota Met! ${this.teamTotal} Toy Bots Built!`
          : `Built ${this.teamTotal} / ${this.targetTotal} Bots`,
        entries: sorted.map((w, idx) => ({
          playerIndex: w.index,
          roundScore: this.teamTotal * 100 + w.delivered * 40,
          alive: won,
          placement: idx + 1,
          statText: `${w.delivered} Delivered`,
        })),
      };
      return;
    }

    const best = sorted[0].delivered;
    const winners = this.workers.filter((w) => w.delivered === best).map((w) => w.index);
    this.result = {
      winnerIndices: winners,
      reason:
        winners.length === 1
          ? `${this.ctx.profiles[winners[0]].color.label} Built ${best} Toys!`
          : `Workshop Tie at ${best} Toys!`,
      entries: sorted.map((w, idx) => ({
        playerIndex: w.index,
        roundScore: w.delivered * 100,
        alive: true,
        placement: idx + 1,
        statText: `${w.delivered} Toys`,
      })),
    };
  }

  public getHudSnapshot(): ArcadeHudSnapshot {
    return {
      timeRemaining: this.timeRemaining,
      roundNumber: this.ctx.roundNumber,
      totalRoundsToWin: this.ctx.match.roundsToWin,
      bannerText: this.bannerText,
      coopProgress: this.ctx.match.coopMode
        ? { score: this.teamTotal, target: this.targetTotal, label: 'Toys' }
        : undefined,
      players: this.workers.map((w) => ({
        index: w.index,
        label: this.ctx.profiles[w.index].color.label,
        hex: this.ctx.profiles[w.index].color.hex,
        alive: true,
        hp: 100,
        score: w.delivered,
        roundWins: this.ctx.roundWins[w.index] ?? 0,
        statusTag: w.holding ? w.holding.toUpperCase() : `${w.delivered} Toys`,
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
