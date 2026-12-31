import {
  drawBlock25D,
  drawCylinder25D,
  drawSoftShadow,
  fillPatternRect,
} from '../engine/canvas25d';
import { ArcadeGameInstance, GameContext } from '../engine/gameInterface';
import { ArcadeHudSnapshot, PlayerInputState, RoundResult } from '../types';

interface TankPlayer {
  index: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  turretAngle: number;
  fireCooldown: number;
  mineCooldown: number;
  respawnTimer: number;
  ammoKind: 'normal' | 'spread' | 'laser';
  ammoShots: number;
  shieldTimer: number;
  hits: number;
}

interface WallBlock {
  x: number;
  y: number;
  w: number;
  h: number;
  steel: boolean;
  hp: number;
}

interface TankShell {
  owner: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  bounces: number;
  r: number;
  color: string;
  laser: boolean;
}

interface TankMine {
  owner: number;
  x: number;
  y: number;
  armTimer: number;
  life: number;
}

interface AmmoCrate {
  x: number;
  y: number;
  kind: 'spread' | 'laser' | 'shield';
}

export class TinyTankTacticsGame implements ArcadeGameInstance {
  public readonly worldWidth = 920;
  public readonly worldHeight = 580;

  private ctx: GameContext;
  private tanks: TankPlayer[] = [];
  private walls: WallBlock[] = [];
  private shells: TankShell[] = [];
  private mines: TankMine[] = [];
  private crates: AmmoCrate[] = [];

  private crateTimer = 4.5;
  private timeElapsed = 0;
  private timeRemaining: number;
  private bannerText: string | null = 'BANK SHOTS OFF STEEL WALLS!';
  private bannerTimer = 1.8;
  private result: RoundResult | null = null;

  private readonly bounds = { x: 48, y: 40, w: 824, h: 500 };

  constructor(ctx: GameContext) {
    this.ctx = ctx;
    this.timeRemaining = ctx.match.roundDuration;
    this.initWalls();
    this.initTanks();
  }

  private initWalls(): void {
    const cx = this.worldWidth / 2;
    const cy = this.worldHeight / 2;
    this.walls = [
      { x: cx - 190, y: cy - 130, w: 54, h: 104, steel: true, hp: 99 },
      { x: cx + 136, y: cy + 26, w: 54, h: 104, steel: true, hp: 99 },
      { x: cx - 190, y: cy + 30, w: 54, h: 96, steel: false, hp: 2 },
      { x: cx + 136, y: cy - 126, w: 54, h: 96, steel: false, hp: 2 },
      { x: cx - 32, y: cy - 42, w: 64, h: 84, steel: this.ctx.match.arenaIndex === 1, hp: 3 },
      { x: cx - 55, y: 95, w: 110, h: 40, steel: false, hp: 2 },
      { x: cx - 55, y: this.worldHeight - 135, w: 110, h: 40, steel: false, hp: 2 },
    ];
  }

  private initTanks(): void {
    const spawns: [number, number, number][] = [
      [115, 470, -0.35],
      [805, 470, Math.PI + 0.35],
      [805, 110, Math.PI - 0.35],
      [115, 110, 0.35],
    ];
    this.tanks = this.ctx.profiles.map((p, i) => ({
      index: p.index,
      x: spawns[i][0],
      y: spawns[i][1],
      vx: 0,
      vy: 0,
      turretAngle: spawns[i][2],
      fireCooldown: 0,
      mineCooldown: 0,
      respawnTimer: 0,
      ammoKind: 'normal',
      ammoShots: 0,
      shieldTimer: 0,
      hits: 0,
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

    this.crateTimer -= dt;
    if (this.crateTimer <= 0 && this.crates.length < 3) {
      this.crateTimer = 5.5;
      const kinds: AmmoCrate['kind'][] = ['spread', 'laser', 'shield'];
      this.crates.push({
        x: this.worldWidth / 2 + (Math.random() - 0.5) * 260,
        y: this.worldHeight / 2 + (Math.random() - 0.5) * 220,
        kind: kinds[Math.floor(Math.random() * kinds.length)],
      });
    }

    const r = 18;
    for (const t of this.tanks) {
      if (t.respawnTimer > 0) {
        t.respawnTimer -= dt;
        if (t.respawnTimer <= 0) {
          const corners: [number, number][] = [
            [115, 470],
            [805, 470],
            [805, 110],
            [115, 110],
          ];
          t.x = corners[t.index][0];
          t.y = corners[t.index][1];
          t.shieldTimer = 1.2;
        }
        continue;
      }

      t.fireCooldown = Math.max(0, t.fireCooldown - dt);
      t.mineCooldown = Math.max(0, t.mineCooldown - dt);
      t.shieldTimer = Math.max(0, t.shieldTimer - dt);

      const inp = inputs[t.index];
      const spd = 215;
      t.vx += (inp.moveX * spd - t.vx) * Math.min(1, dt * 12);
      t.vy += (inp.moveY * spd - t.vy) * Math.min(1, dt * 12);

      if (Math.hypot(inp.moveX, inp.moveY) > 0.14) {
        t.turretAngle = Math.atan2(inp.moveY, inp.moveX);
      }

      t.x = Math.max(this.bounds.x + r, Math.min(this.bounds.x + this.bounds.w - r, t.x + t.vx * dt));
      t.y = Math.max(this.bounds.y + r, Math.min(this.bounds.y + this.bounds.h - r, t.y + t.vy * dt));

      // Wall push-out
      for (const w of this.walls) {
        const nearX = Math.max(w.x, Math.min(t.x, w.x + w.w));
        const nearY = Math.max(w.y, Math.min(t.y, w.y + w.h));
        const dx = t.x - nearX;
        const dy = t.y - nearY;
        const d = Math.hypot(dx, dy);
        if (d < r && d > 0.001) {
          t.x = nearX + (dx / d) * r;
          t.y = nearY + (dy / d) * r;
        }
      }

      // Crate pickup
      for (let i = this.crates.length - 1; i >= 0; i--) {
        const c = this.crates[i];
        if (Math.hypot(t.x - c.x, t.y - c.y) < r + 16) {
          this.ctx.audio.playPowerup();
          if (c.kind === 'shield') {
            t.shieldTimer = 5;
            this.ctx.particles.popText(t.x, t.y - 20, 'SHIELD!', '#38bdf8');
          } else {
            t.ammoKind = c.kind;
            t.ammoShots = 4;
            this.ctx.particles.popText(t.x, t.y - 20, c.kind.toUpperCase() + '!', '#fde047');
          }
          this.crates.splice(i, 1);
        }
      }

      // Auto-Fire + Snap-Aim Assist (one joystick only)
      let aimTarget: { x: number; y: number } | null = null;
      let bestTargetDist = 340;
      for (const o of this.tanks) {
        if (o.index === t.index || o.respawnTimer > 0) continue;
        const d = Math.hypot(o.x - t.x, o.y - t.y);
        if (d < bestTargetDist) {
          bestTargetDist = d;
          aimTarget = o;
        }
      }
      if (!aimTarget && Math.hypot(inp.moveX, inp.moveY) > 0.35) {
        // Check destructible brick nearby ahead
        for (const w of this.walls) {
          if (w.steel) continue;
          const wcx = w.x + w.w / 2;
          const wcy = w.y + w.h / 2;
          const d = Math.hypot(wcx - t.x, wcy - t.y);
          if (d < 130) {
            aimTarget = { x: wcx, y: wcy };
            break;
          }
        }
      }

      if ((inp.action1Pressed || inp.action1Held || Boolean(aimTarget)) && t.fireCooldown <= 0) {
        t.fireCooldown = 0.65;
        let aim = t.turretAngle;
        if (aimTarget) {
          aim = Math.atan2(aimTarget.y - t.y, aimTarget.x - t.x);
          t.turretAngle = aim;
        }

        const angles =
          t.ammoKind === 'spread' ? [aim - 0.22, aim, aim + 0.22] : [aim];
        const isLaser = t.ammoKind === 'laser';
        const shellSpd = isLaser ? 620 : 410;
        for (const a of angles) {
          this.shells.push({
            owner: t.index,
            x: t.x + Math.cos(a) * 24,
            y: t.y + Math.sin(a) * 24,
            vx: Math.cos(a) * shellSpd,
            vy: Math.sin(a) * shellSpd,
            bounces: isLaser ? 1 : 2,
            r: isLaser ? 7 : 6,
            color: this.ctx.profiles[t.index].color.hex,
            laser: isLaser,
          });
        }
        if (t.ammoShots > 0) {
          t.ammoShots -= 1;
          if (t.ammoShots <= 0) t.ammoKind = 'normal';
        }
        if (isLaser) this.ctx.audio.playLaser();
        else this.ctx.audio.playBombPlace();
      }

      // Auto-MINE when rival tank chases close
      const tankChasing = this.tanks.some(
        (o) => o.index !== t.index && o.respawnTimer <= 0 && Math.hypot(o.x - t.x, o.y - t.y) < 115,
      );
      if ((inp.action2Pressed || inp.action2Held || tankChasing) && t.mineCooldown <= 0) {
        t.mineCooldown = 4.2;
        this.mines.push({
          owner: t.index,
          x: t.x - Math.cos(t.turretAngle) * 20,
          y: t.y - Math.sin(t.turretAngle) * 20,
          armTimer: 0.75,
          life: 12,
        });
        this.ctx.audio.playUiClick();
      }
    }

    // Update shells + ricochets
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const s = this.shells[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;

      let alive = true;
      // Arena wall bounce
      if (s.x - s.r < this.bounds.x || s.x + s.r > this.bounds.x + this.bounds.w) {
        if (s.bounces > 0) {
          s.bounces -= 1;
          s.vx *= -1;
          s.x = Math.max(this.bounds.x + s.r, Math.min(this.bounds.x + this.bounds.w - s.r, s.x));
          this.ctx.audio.playUiClick();
        } else alive = false;
      } else if (s.y - s.r < this.bounds.y || s.y + s.r > this.bounds.y + this.bounds.h) {
        if (s.bounces > 0) {
          s.bounces -= 1;
          s.vy *= -1;
          s.y = Math.max(this.bounds.y + s.r, Math.min(this.bounds.y + this.bounds.h - s.r, s.y));
          this.ctx.audio.playUiClick();
        } else alive = false;
      }

      // Obstacle block collision
      if (alive) {
        for (let wi = this.walls.length - 1; wi >= 0; wi--) {
          const w = this.walls[wi];
          if (s.x + s.r > w.x && s.x - s.r < w.x + w.w && s.y + s.r > w.y && s.y - s.r < w.y + w.h) {
            if (!w.steel) {
              w.hp -= 1;
              if (w.hp <= 0) {
                this.ctx.particles.burst(w.x + w.w / 2, w.y + w.h / 2, '#b45309', 14, 180, 5, 'square');
                this.walls.splice(wi, 1);
              }
              alive = false;
            } else if (s.bounces > 0) {
              s.bounces -= 1;
              const overlapLeft = s.x + s.r - w.x;
              const overlapRight = w.x + w.w - (s.x - s.r);
              const overlapTop = s.y + s.r - w.y;
              const overlapBottom = w.y + w.h - (s.y - s.r);
              if (Math.min(overlapLeft, overlapRight) < Math.min(overlapTop, overlapBottom)) {
                s.vx *= -1;
              } else {
                s.vy *= -1;
              }
              this.ctx.audio.playUiClick();
            } else {
              alive = false;
            }
            break;
          }
        }
      }

      // Tank hit
      if (alive) {
        for (const t of this.tanks) {
          if (t.respawnTimer > 0) continue;
          if (t.index === s.owner && s.bounces === 2) continue;
          if (Math.hypot(s.x - t.x, s.y - t.y) < r + s.r) {
            alive = false;
            if (t.shieldTimer > 0) {
              t.shieldTimer = 0;
              this.ctx.particles.popText(t.x, t.y - 20, 'DEFLECTED!', '#38bdf8');
            } else {
              t.respawnTimer = 1.65;
              if (s.owner !== t.index) this.tanks[s.owner].hits += 1;
              this.ctx.audio.playExplosion();
              this.ctx.camera.addShake(9, this.ctx.arcadeSettings.screenShake);
              this.ctx.particles.burst(t.x, t.y, '#f97316', 18, 210, 5);
              this.ctx.particles.popText(t.x, t.y - 20, 'BOOM!', '#fde047');
            }
            break;
          }
        }
      }

      if (!alive) this.shells.splice(i, 1);
    }

    // Mines
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const m = this.mines[i];
      m.armTimer = Math.max(0, m.armTimer - dt);
      m.life -= dt;
      if (m.life <= 0) {
        this.mines.splice(i, 1);
        continue;
      }
      if (m.armTimer <= 0) {
        for (const t of this.tanks) {
          if (t.respawnTimer > 0 || t.index === m.owner) continue;
          if (Math.hypot(t.x - m.x, t.y - m.y) < 34) {
            this.mines.splice(i, 1);
            if (t.shieldTimer <= 0) {
              t.respawnTimer = 1.65;
              this.tanks[m.owner].hits += 1;
              this.ctx.particles.popText(t.x, t.y - 20, 'MINED!', '#fb7185');
            }
            this.ctx.audio.playExplosion();
            this.ctx.particles.burst(m.x, m.y, '#ef4444', 18, 200, 5);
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
    ctx.fillStyle = this.ctx.match.arenaIndex === 0 ? '#F2D8A7' : '#DCE8F3';
    ctx.fillRect(0, 0, viewportW, viewportH);

    ctx.save();
    this.ctx.camera.applyTransform(ctx, this.worldWidth, this.worldHeight, viewportW, viewportH);

    drawBlock25D(ctx, 26, 20, this.worldWidth - 52, this.worldHeight - 40, 14, '#CBD5E1', '#64748B', '#232A32', 18);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(this.bounds.x, this.bounds.y, this.bounds.w, this.bounds.h, 10);
    ctx.clip();
    fillPatternRect(ctx, this.ctx.match.arenaIndex === 0 ? 'sand' : 'stone', this.bounds.x, this.bounds.y, this.bounds.w, this.bounds.h);
    ctx.restore();

    // Walls
    for (const w of this.walls) {
      drawBlock25D(
        ctx,
        w.x,
        w.y,
        w.w,
        w.h,
        14,
        w.steel ? '#94A3B8' : '#E08B3E',
        w.steel ? '#64748B' : '#B45309',
        '#232A32',
        6,
      );
    }

    // Crates
    for (const c of this.crates) {
      const col = c.kind === 'spread' ? '#F5B422' : c.kind === 'laser' ? '#1DA1E8' : '#58B847';
      drawBlock25D(ctx, c.x - 13, c.y - 13, 26, 26, 8, col, '#475569', '#232A32', 6);
      ctx.fillStyle = '#232A32';
      ctx.font = '800 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(c.kind === 'spread' ? '3X' : c.kind === 'laser' ? 'L' : 'S', c.x, c.y);
    }

    // Mines
    for (const m of this.mines) {
      drawCylinder25D(ctx, m.x, m.y, 10, 4, m.armTimer > 0 ? '#94a3b8' : '#ef4444', '#1e293b');
    }

    // Shells
    for (const s of this.shells) {
      ctx.save();
      ctx.fillStyle = s.laser ? '#38bdf8' : '#fef08a';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Tanks
    for (const t of this.tanks) {
      if (t.respawnTimer > 0) continue;
      const col = this.ctx.profiles[t.index].color;
      drawSoftShadow(ctx, t.x, t.y + 8, 22, 16, 0.34);

      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.rotate(t.turretAngle);

      // Treads
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-16, -16, 32, 6);
      ctx.fillRect(-16, 10, 32, 6);

      // Hull
      ctx.fillStyle = col.hex;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-14, -12, 28, 24, 5);
      ctx.fill();
      ctx.stroke();

      // Cannon barrel
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(4, -3.5, 22, 7);
      ctx.strokeRect(4, -3.5, 22, 7);

      // Turret dome
      ctx.fillStyle = col.darkHex;
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      if (t.shieldTimer > 0) {
        ctx.save();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(t.x, t.y, 26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Label
      ctx.save();
      ctx.fillStyle = 'rgba(11, 18, 34, 0.9)';
      ctx.strokeStyle = col.hex;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(t.x - 14, t.y - 34, 28, 15, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 10px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(col.label, t.x, t.y - 26.5);
      ctx.restore();
    }

    this.ctx.particles.render(ctx);
    ctx.restore();
  }

  private finishRound(): void {
    const sorted = [...this.tanks].sort((a, b) => b.hits - a.hits);
    const best = sorted[0].hits;
    const winners = this.tanks.filter((t) => t.hits === best).map((t) => t.index);
    this.result = {
      winnerIndices: winners,
      reason:
        winners.length === 1
          ? `${this.ctx.profiles[winners[0]].color.label} Wins Tank Battle (${best} Hits)!`
          : `Tank Draw at ${best} Hits!`,
      entries: sorted.map((t, idx) => ({
        playerIndex: t.index,
        roundScore: t.hits * 100,
        alive: true,
        placement: idx + 1,
        statText: `${t.hits} Tank Hits`,
      })),
    };
  }

  public getHudSnapshot(): ArcadeHudSnapshot {
    return {
      timeRemaining: this.timeRemaining,
      roundNumber: this.ctx.roundNumber,
      totalRoundsToWin: this.ctx.match.roundsToWin,
      bannerText: this.bannerText,
      players: this.tanks.map((t) => ({
        index: t.index,
        label: this.ctx.profiles[t.index].color.label,
        hex: this.ctx.profiles[t.index].color.hex,
        alive: t.respawnTimer <= 0,
        hp: 100,
        score: t.hits,
        roundWins: this.ctx.roundWins[t.index] ?? 0,
        statusTag: `${t.hits} Hits`,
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
