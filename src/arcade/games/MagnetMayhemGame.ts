import {
  drawBlock25D,
  drawCharacter25D,
  drawCylinder25D,
  drawSoftShadow,
  fillPatternRect,
} from '../engine/canvas25d';
import { ArcadeGameInstance, GameContext } from '../engine/gameInterface';
import { ArcadeHudSnapshot, PlayerInputState, RoundResult } from '../types';

interface MagnetPlayer {
  index: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  goalX: number;
  goalY: number;
  attracting: boolean;
  repelCooldown: number;
  repelAnim: number;
  stunTimer: number;
  score: number;
}

interface MetalObj {
  kind: 'orb' | 'crate' | 'sphere';
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  lastOwner: number;
}

export class MagnetMayhemGame implements ArcadeGameInstance {
  public readonly worldWidth = 920;
  public readonly worldHeight = 580;

  private ctx: GameContext;
  private players: MagnetPlayer[] = [];
  private objects: MetalObj[] = [];
  private coils: { x: number; y: number; r: number }[] = [];

  private orbSpawnTimer = 1.6;
  private timeElapsed = 0;
  private timeRemaining: number;
  private bannerText: string | null = 'ATTRACT ORBS · REPEL RIVALS!';
  private bannerTimer = 1.8;
  private result: RoundResult | null = null;

  constructor(ctx: GameContext) {
    this.ctx = ctx;
    this.timeRemaining = ctx.match.roundDuration;
    this.initArena();
    this.initPlayers();
    this.seedObjects();
  }

  private initArena(): void {
    if (this.ctx.match.arenaIndex === 1) {
      this.coils = [
        { x: 260, y: 170, r: 22 },
        { x: 660, y: 170, r: 22 },
        { x: 260, y: 410, r: 22 },
        { x: 660, y: 410, r: 22 },
      ];
    }
  }

  private initPlayers(): void {
    const goals: [number, number][] = [
      [110, 475],
      [810, 475],
      [810, 105],
      [110, 105],
    ];
    this.players = this.ctx.profiles.map((p, i) => ({
      index: p.index,
      x: goals[i][0] + (goals[i][0] < 460 ? 55 : -55),
      y: goals[i][1] + (goals[i][1] < 290 ? 45 : -45),
      vx: 0,
      vy: 0,
      facingX: goals[i][0] < 460 ? 1 : -1,
      facingY: 0,
      goalX: goals[i][0],
      goalY: goals[i][1],
      attracting: false,
      repelCooldown: 0,
      repelAnim: 0,
      stunTimer: 0,
      score: 0,
    }));
  }

  private seedObjects(): void {
    const cx = this.worldWidth / 2;
    const cy = this.worldHeight / 2;
    for (let i = 0; i < 6; i++) this.spawnOrb();
    this.objects.push(
      { kind: 'sphere', x: cx - 75, y: cy, vx: 0, vy: 0, r: 22, lastOwner: -1 },
      { kind: 'sphere', x: cx + 75, y: cy, vx: 0, vy: 0, r: 22, lastOwner: -1 },
      { kind: 'crate', x: cx, y: cy - 85, vx: 0, vy: 0, r: 20, lastOwner: -1 },
      { kind: 'crate', x: cx, y: cy + 85, vx: 0, vy: 0, r: 20, lastOwner: -1 },
    );
  }

  private spawnOrb(): void {
    const cx = this.worldWidth / 2;
    const cy = this.worldHeight / 2;
    const ang = Math.random() * Math.PI * 2;
    const dist = Math.random() * 140;
    this.objects.push({
      kind: 'orb',
      x: cx + Math.cos(ang) * dist,
      y: cy + Math.sin(ang) * dist,
      vx: 0,
      vy: 0,
      r: 13,
      lastOwner: -1,
    });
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

    const orbCount = this.objects.filter((o) => o.kind === 'orb').length;
    this.orbSpawnTimer -= dt;
    if (this.orbSpawnTimer <= 0 && orbCount < 8) {
      this.orbSpawnTimer = 2.0;
      this.spawnOrb();
    }

    const pr = 19;
    for (const p of this.players) {
      p.repelCooldown = Math.max(0, p.repelCooldown - dt);
      p.repelAnim = Math.max(0, p.repelAnim - dt);
      p.stunTimer = Math.max(0, p.stunTimer - dt);

      const inp = inputs[p.index];
      if (p.stunTimer <= 0) {
        if (Math.hypot(inp.moveX, inp.moveY) > 0.1) {
          const len = Math.hypot(inp.moveX, inp.moveY);
          p.facingX = inp.moveX / len;
          p.facingY = inp.moveY / len;
        }
        p.vx += (inp.moveX * 255 - p.vx) * Math.min(1, dt * 13);
        p.vy += (inp.moveY * 255 - p.vy) * Math.min(1, dt * 13);
        const moving = Math.hypot(inp.moveX, inp.moveY) > 0.12;
        const nearMetal = this.objects.some((obj) => Math.hypot(obj.x - p.x, obj.y - p.y) < 185);
        p.attracting = inp.action1Held || inp.action1Pressed || (moving && nearMetal);

        // Attract metal objects & nearby magnetized rivals
        if (p.attracting) {
          for (const obj of this.objects) {
            const dx = p.x - obj.x;
            const dy = p.y - obj.y;
            const d = Math.hypot(dx, dy);
            if (d < 210 && d > 28) {
              const pull = obj.kind === 'orb' ? 690 : 480;
              obj.vx += (dx / d) * pull * dt;
              obj.vy += (dy / d) * pull * dt;
              obj.lastOwner = p.index;
            }
          }
          for (const o of this.players) {
            if (o.index === p.index) continue;
            const dx = p.x - o.x;
            const dy = p.y - o.y;
            const d = Math.hypot(dx, dy);
            if (d < 160 && d > 34) {
              o.vx += (dx / d) * 260 * dt;
              o.vy += (dy / d) * 260 * dt;
            }
          }
        }

        const rivalClose = this.players.some(
          (o) => o.index !== p.index && Math.hypot(o.x - p.x, o.y - p.y) < 120,
        );
        const heavyClose = this.objects.some(
          (obj) => obj.kind !== 'orb' && Math.hypot(obj.x - p.x, obj.y - p.y) < 58,
        );
        const autoRepel = (rivalClose && heavyClose) || (rivalClose && Math.hypot(inp.moveX, inp.moveY) > 0.85);

        // Repel radial shockwave
        if ((inp.action2Pressed || inp.action2Held || autoRepel) && p.repelCooldown <= 0) {
          p.repelCooldown = 1.05;
          p.repelAnim = 0.24;
          this.ctx.audio.playLaser();
          this.ctx.particles.ring(p.x, p.y, '#fb7185', 145);
          for (const obj of this.objects) {
            const dx = obj.x - p.x;
            const dy = obj.y - p.y;
            const d = Math.hypot(dx, dy);
            if (d < 185 && d > 0.01) {
              const spd = obj.kind === 'orb' ? 620 : 540;
              obj.vx = (dx / d) * spd;
              obj.vy = (dy / d) * spd;
              obj.lastOwner = p.index;
            }
          }
          for (const o of this.players) {
            if (o.index === p.index) continue;
            const dx = o.x - p.x;
            const dy = o.y - p.y;
            const d = Math.hypot(dx, dy);
            if (d < 140 && d > 0.01) {
              o.vx = (dx / d) * 460;
              o.vy = (dy / d) * 460;
              o.stunTimer = 0.32;
            }
          }
        }
      } else {
        p.vx *= 0.88;
        p.vy *= 0.88;
      }

      p.x = Math.max(54, Math.min(this.worldWidth - 54, p.x + p.vx * dt));
      p.y = Math.max(46, Math.min(this.worldHeight - 46, p.y + p.vy * dt));

      for (const coil of this.coils) {
        const dx = p.x - coil.x;
        const dy = p.y - coil.y;
        const d = Math.hypot(dx, dy);
        if (d < pr + coil.r && d > 0.01) {
          p.vx = (dx / d) * 380;
          p.vy = (dy / d) * 380;
          p.stunTimer = 0.25;
          this.ctx.audio.playHit();
        }
      }
    }

    // Update metal objects
    for (let i = this.objects.length - 1; i >= 0; i--) {
      const obj = this.objects[i];
      obj.x += obj.vx * dt;
      obj.y += obj.vy * dt;
      obj.vx *= Math.pow(0.965, dt * 60);
      obj.vy *= Math.pow(0.965, dt * 60);

      if (obj.x < 52 + obj.r) {
        obj.x = 52 + obj.r;
        obj.vx = Math.abs(obj.vx) * 0.85;
      } else if (obj.x > this.worldWidth - 52 - obj.r) {
        obj.x = this.worldWidth - 52 - obj.r;
        obj.vx = -Math.abs(obj.vx) * 0.85;
      }
      if (obj.y < 44 + obj.r) {
        obj.y = 44 + obj.r;
        obj.vy = Math.abs(obj.vy) * 0.85;
      } else if (obj.y > this.worldHeight - 44 - obj.r) {
        obj.y = this.worldHeight - 44 - obj.r;
        obj.vy = -Math.abs(obj.vy) * 0.85;
      }

      // High-speed sphere/crate slams rivals!
      const spd = Math.hypot(obj.vx, obj.vy);
      if (obj.kind !== 'orb' && spd > 210) {
        for (const p of this.players) {
          if (p.index === obj.lastOwner && spd < 340) continue;
          if (p.stunTimer <= 0 && Math.hypot(p.x - obj.x, p.y - obj.y) < pr + obj.r) {
            p.stunTimer = 0.55;
            p.vx = obj.vx * 0.8;
            p.vy = obj.vy * 0.8;
            if (obj.lastOwner >= 0 && obj.lastOwner !== p.index) {
              this.players[obj.lastOwner].score += 2;
              this.ctx.particles.popText(p.x, p.y - 22, 'SMASH +2!', '#fde047');
            }
            this.ctx.audio.playHit();
            this.ctx.camera.addShake(8, this.ctx.arcadeSettings.screenShake);
          }
        }
      }

      // Orbs entering a player's collector zone score!
      if (obj.kind === 'orb') {
        for (const p of this.players) {
          if (Math.hypot(obj.x - p.goalX, obj.y - p.goalY) < 44) {
            p.score += 1;
            this.ctx.audio.playCoin();
            this.ctx.particles.ring(p.goalX, p.goalY, this.ctx.profiles[p.index].color.hex, 54);
            this.ctx.particles.popText(p.goalX, p.goalY - 18, '+1 CORE', '#38bdf8');
            this.objects.splice(i, 1);
            break;
          }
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
    ctx.fillStyle = '#DCE8F3';
    ctx.fillRect(0, 0, viewportW, viewportH);

    ctx.save();
    this.ctx.camera.applyTransform(ctx, this.worldWidth, this.worldHeight, viewportW, viewportH);

    drawBlock25D(ctx, 26, 20, this.worldWidth - 52, this.worldHeight - 40, 14, '#1DA1E8', '#0369A1', '#232A32', 20);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(36, 28, this.worldWidth - 72, this.worldHeight - 56, 12);
    ctx.clip();
    fillPatternRect(ctx, this.ctx.match.arenaIndex === 0 ? 'cyber' : 'factory', 36, 28, this.worldWidth - 72, this.worldHeight - 56);
    ctx.restore();

    // Collector Zones
    for (const p of this.players) {
      const col = this.ctx.profiles[p.index].color;
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.strokeStyle = col.hex;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(p.goalX, p.goalY, 40, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = col.hex;
      ctx.font = '800 11px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${col.label} ZONE`, p.goalX, p.goalY + 4);
      ctx.restore();
    }

    // Tesla Coils
    for (const coil of this.coils) {
      drawCylinder25D(ctx, coil.x, coil.y, coil.r, 14, '#60a5fa', '#1e40af');
    }

    // Magnetic rings when attracting
    for (const p of this.players) {
      if (p.attracting) {
        ctx.save();
        const r = 135 - ((this.timeElapsed * 150) % 90);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Metal Objects
    for (const obj of this.objects) {
      drawSoftShadow(ctx, obj.x, obj.y + obj.r * 0.65, obj.r, obj.r * 0.55, 0.32);
      if (obj.kind === 'orb') {
        drawCylinder25D(ctx, obj.x, obj.y, obj.r, 6, '#38bdf8', '#0284c7');
      } else if (obj.kind === 'sphere') {
        drawCylinder25D(ctx, obj.x, obj.y, obj.r, 10, '#cbd5e1', '#475569');
      } else {
        drawBlock25D(ctx, obj.x - obj.r, obj.y - obj.r, obj.r * 2, obj.r * 2, 10, '#94a3b8', '#475569', '#0f172a', 6);
      }
    }

    // Players
    const sorted = [...this.players].sort((a, b) => a.y - b.y);
    for (const p of sorted) {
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
        stunned: p.stunTimer > 0,
        shielded: p.attracting,
        scale: 1.05,
      });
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
          ? `${this.ctx.profiles[winners[0]].color.label} Wins Magnet Mayhem (${best} Pts)!`
          : `Polarity Tie at ${best} Pts!`,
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
      players: this.players.map((p) => ({
        index: p.index,
        label: this.ctx.profiles[p.index].color.label,
        hex: this.ctx.profiles[p.index].color.hex,
        alive: true,
        hp: 100,
        score: p.score,
        roundWins: this.ctx.roundWins[p.index] ?? 0,
        statusTag: `${p.score} Pts`,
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
