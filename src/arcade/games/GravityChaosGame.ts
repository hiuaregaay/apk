import {
  drawBlock25D,
  drawCharacter25D,
  drawCylinder25D,
} from '../engine/canvas25d';
import { ArcadeGameInstance, GameContext } from '../engine/gameInterface';
import { ArcadeHudSnapshot, PlayerInputState, RoundResult } from '../types';

type GravityShiftMode = 'STEADY' | 'LOW-G' | 'HEAVY' | 'PULL NORTH' | 'PULL SOUTH' | 'PULL EAST' | 'PULL WEST';

interface SkyPlatform {
  x: number;
  y: number;
  w: number;
  h: number;
  baseX: number;
  baseY: number;
  ampX: number;
  ampY: number;
  spd: number;
  kind: 'solid' | 'spring' | 'conveyor';
  conveyorDx: number;
  dx: number;
  dy: number;
  springAnim: number;
}

interface SkyPlayer {
  index: number;
  x: number;
  y: number;
  z: number; // altitude above platform
  vx: number;
  vy: number;
  vz: number;
  facingX: number;
  facingY: number;
  grounded: boolean;
  jumpsLeft: number;
  alive: boolean;
  pulseCooldown: number;
  bonusStars: number;
  survivalTime: number;
}

interface MeteorHazard {
  x: number;
  y: number;
  r: number;
  warnTimer: number;
  dropZ: number;
}

export class GravityChaosGame implements ArcadeGameInstance {
  public readonly worldWidth = 940;
  public readonly worldHeight = 580;

  private ctx: GameContext;
  private platforms: SkyPlatform[] = [];
  private players: SkyPlayer[] = [];
  private stars: { x: number; y: number; bob: number }[] = [];
  private meteors: MeteorHazard[] = [];
  private windStreaks: { x: number; y: number; len: number }[] = [];

  private gravMode: GravityShiftMode = 'STEADY';
  private gravFlipTimer = 7.5;
  private warnTriggered = false;
  private meteorTimer = 3.2;
  private timeElapsed = 0;
  private timeRemaining: number;
  private result: RoundResult | null = null;
  private bannerText: string | null = 'STAY ON THE SKY ISLANDS!';
  private bannerTimer = 1.8;

  constructor(ctx: GameContext) {
    this.ctx = ctx;
    this.timeRemaining = ctx.match.roundDuration;
    if (ctx.match.arenaIndex === 2) {
      this.gravMode = 'LOW-G';
      this.bannerText = 'STAR DOCKS: LOW-G LEAPS!';
    }
    this.buildPlatforms();
    this.spawnPlayers();
    for (let i = 0; i < 24; i++) {
      this.windStreaks.push({
        x: Math.random() * this.worldWidth,
        y: Math.random() * this.worldHeight,
        len: 24 + Math.random() * 24,
      });
    }
    this.spawnStar();
    this.spawnStar();
  }

  private buildPlatforms(): void {
    const a = this.ctx.match.arenaIndex;
    const raw: Omit<SkyPlatform, 'dx' | 'dy' | 'springAnim'>[] =
      a === 2
        ? [
            { x: 100, y: 90, w: 200, h: 140, baseX: 100, baseY: 90, ampX: 35, ampY: 0, spd: 0.9, kind: 'solid', conveyorDx: 0 },
            { x: 640, y: 90, w: 200, h: 140, baseX: 640, baseY: 90, ampX: -35, ampY: 0, spd: 0.9, kind: 'solid', conveyorDx: 0 },
            { x: 100, y: 350, w: 200, h: 140, baseX: 100, baseY: 350, ampX: 0, ampY: -35, spd: 1.0, kind: 'solid', conveyorDx: 0 },
            { x: 640, y: 350, w: 200, h: 140, baseX: 640, baseY: 350, ampX: 0, ampY: 35, spd: 1.0, kind: 'solid', conveyorDx: 0 },
            { x: 375, y: 205, w: 190, h: 170, baseX: 375, baseY: 205, ampX: 55, ampY: 0, spd: 1.1, kind: 'spring', conveyorDx: 0 },
          ]
        : [
            { x: 85, y: 95, w: 220, h: 155, baseX: 85, baseY: 95, ampX: 0, ampY: 0, spd: 0, kind: 'solid', conveyorDx: 0 },
            { x: 635, y: 95, w: 220, h: 155, baseX: 635, baseY: 95, ampX: 0, ampY: 0, spd: 0, kind: 'solid', conveyorDx: 0 },
            { x: 85, y: 330, w: 220, h: 155, baseX: 85, baseY: 330, ampX: 0, ampY: 0, spd: 0, kind: 'solid', conveyorDx: 0 },
            { x: 635, y: 330, w: 220, h: 155, baseX: 635, baseY: 330, ampX: 0, ampY: 0, spd: 0, kind: 'solid', conveyorDx: 0 },
            { x: 365, y: 110, w: 210, h: 115, baseX: 365, baseY: 110, ampX: 0, ampY: 42, spd: 1.25, kind: a === 1 ? 'conveyor' : 'solid', conveyorDx: 105 },
            { x: 365, y: 355, w: 210, h: 115, baseX: 365, baseY: 355, ampX: 0, ampY: -42, spd: 1.25, kind: a === 1 ? 'conveyor' : 'solid', conveyorDx: -105 },
            { x: 405, y: 235, w: 130, h: 110, baseX: 405, baseY: 235, ampX: 0, ampY: 0, spd: 0, kind: 'spring', conveyorDx: 0 },
          ];
    this.platforms = raw.map((p) => ({ ...p, dx: 0, dy: 0, springAnim: 0 }));
  }

  private spawnPlayers(): void {
    const spots: [number, number][] = [
      [190, 410],
      [740, 410],
      [740, 170],
      [190, 170],
    ];
    this.players = this.ctx.profiles.map((p, idx) => ({
      index: p.index,
      x: spots[idx][0],
      y: spots[idx][1],
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      facingX: idx % 2 === 0 ? 1 : -1,
      facingY: 0,
      grounded: true,
      jumpsLeft: 2,
      alive: true,
      pulseCooldown: 0,
      bonusStars: 0,
      survivalTime: 0,
    }));
  }

  private spawnStar(): void {
    const pl = this.platforms[Math.floor(Math.random() * this.platforms.length)];
    this.stars.push({
      x: pl.x + 30 + Math.random() * Math.max(20, pl.w - 60),
      y: pl.y + 30 + Math.random() * Math.max(20, pl.h - 60),
      bob: Math.random() * Math.PI * 2,
    });
  }

  private shiftGravity(): void {
    const modes: GravityShiftMode[] = ['STEADY', 'LOW-G', 'HEAVY', 'PULL NORTH', 'PULL SOUTH', 'PULL EAST', 'PULL WEST'];
    const options = modes.filter((m) => m !== this.gravMode);
    this.gravMode = options[Math.floor(Math.random() * options.length)];
    this.bannerText = `GRAVITY SHIFT: ${this.gravMode}!`;
    this.bannerTimer = 2.0;
    this.warnTriggered = false;
    this.ctx.audio.playGravityFlip();
    this.ctx.camera.addShake(8, this.ctx.arcadeSettings.screenShake);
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

    const diffMult =
      this.ctx.match.difficulty === 'mayhem' ? 1.45 : this.ctx.match.difficulty === 'chill' ? 0.65 : 1;

    this.gravFlipTimer -= dt;
    if (this.gravFlipTimer <= 1.8 && !this.warnTriggered) {
      this.warnTriggered = true;
      this.bannerText = 'WARNING: GRAVITY SHIFTING!';
      this.bannerTimer = 1.6;
    }
    if (this.gravFlipTimer <= 0) {
      this.gravFlipTimer = 7.5 / diffMult;
      this.shiftGravity();
    }

    // Move platforms
    for (const pl of this.platforms) {
      const px = pl.x;
      const py = pl.y;
      pl.x = pl.baseX + Math.sin(this.timeElapsed * pl.spd) * pl.ampX;
      pl.y = pl.baseY + Math.sin(this.timeElapsed * pl.spd) * pl.ampY;
      pl.dx = pl.x - px;
      pl.dy = pl.y - py;
      pl.springAnim = Math.max(0, pl.springAnim - dt * 5);
    }

    // Directional wind streaks
    const pullVec =
      this.gravMode === 'PULL NORTH'
        ? { x: 0, y: -260 }
        : this.gravMode === 'PULL SOUTH'
        ? { x: 0, y: 260 }
        : this.gravMode === 'PULL EAST'
        ? { x: 260, y: 0 }
        : this.gravMode === 'PULL WEST'
        ? { x: -260, y: 0 }
        : { x: 35, y: 35 };

    for (const st of this.windStreaks) {
      st.x = (st.x + pullVec.x * dt + this.worldWidth) % this.worldWidth;
      st.y = (st.y + pullVec.y * dt + this.worldHeight) % this.worldHeight;
    }

    // Falling Meteor Hazards
    this.meteorTimer -= dt;
    if (this.meteorTimer <= 0) {
      this.meteorTimer = (this.ctx.match.arenaIndex === 2 ? 2.1 : 3.2) / diffMult;
      const pl = this.platforms[Math.floor(Math.random() * this.platforms.length)];
      this.meteors.push({
        x: pl.x + 25 + Math.random() * Math.max(10, pl.w - 50),
        y: pl.y + 25 + Math.random() * Math.max(10, pl.h - 50),
        r: 36,
        warnTimer: 1.0,
        dropZ: 240,
      });
    }

    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      m.warnTimer -= dt;
      m.dropZ = Math.max(0, m.warnTimer * 240);
      if (m.warnTimer <= 0) {
        this.ctx.audio.playExplosion();
        this.ctx.camera.addShake(9, this.ctx.arcadeSettings.screenShake);
        this.ctx.particles.burst(m.x, m.y, '#fb923c', 16, 200, 5);
        for (const p of this.players) {
          if (!p.alive || p.z > 24) continue;
          const d = Math.hypot(p.x - m.x, p.y - m.y);
          if (d < m.r + 16) {
            const ang = Math.atan2(p.y - m.y, p.x - m.x);
            p.vx += Math.cos(ang) * 380;
            p.vy += Math.sin(ang) * 380;
            p.vz = 220;
            p.grounded = false;
          }
        }
        this.meteors.splice(i, 1);
      }
    }

    const gravZ = this.gravMode === 'LOW-G' ? 540 : this.gravMode === 'HEAVY' ? 1420 : 940;
    const pullAccel = 185 * diffMult;
    const r = 16;

    for (const p of this.players) {
      if (!p.alive) continue;
      p.survivalTime += dt;
      p.pulseCooldown = Math.max(0, p.pulseCooldown - dt);

      const inp = inputs[p.index];
      if (Math.hypot(inp.moveX, inp.moveY) > 0.1) {
        const len = Math.hypot(inp.moveX, inp.moveY);
        p.facingX = inp.moveX / len;
        p.facingY = inp.moveY / len;
      }

      const spd = 250;
      p.vx += (inp.moveX * spd - p.vx) * Math.min(1, dt * (p.grounded ? 12 : 6));
      p.vy += (inp.moveY * spd - p.vy) * Math.min(1, dt * (p.grounded ? 12 : 6));

      if (this.gravMode === 'PULL NORTH') p.vy -= pullAccel * dt;
      else if (this.gravMode === 'PULL SOUTH') p.vy += pullAccel * dt;
      else if (this.gravMode === 'PULL EAST') p.vx += pullAccel * dt;
      else if (this.gravMode === 'PULL WEST') p.vx -= pullAccel * dt;

      const lookX = p.x + p.facingX * 22;
      const lookY = p.y + p.facingY * 22;
      const nextOnPlatform = this.platforms.some(
        (pl) => lookX >= pl.x - 4 && lookX <= pl.x + pl.w + 4 && lookY >= pl.y - 4 && lookY <= pl.y + pl.h + 4,
      );
      const curOnPlatform = this.platforms.some(
        (pl) => p.x >= pl.x - 6 && p.x <= pl.x + pl.w + 6 && p.y >= pl.y - 6 && p.y <= pl.y + pl.h + 6,
      );
      const movingFast = Math.hypot(inp.moveX, inp.moveY) > 0.45;
      const autoEdgeLeap = p.grounded && movingFast && !nextOnPlatform;
      const autoRescue = !p.grounded && !curOnPlatform && p.vz < -90 && p.z < 12 && p.jumpsLeft > 0;

      if ((inp.action1Pressed || autoEdgeLeap || autoRescue) && p.jumpsLeft > 0) {
        p.vz = this.gravMode === 'LOW-G' ? 375 : this.gravMode === 'HEAVY' ? 430 : 395;
        p.grounded = false;
        p.jumpsLeft--;
        this.ctx.audio.playJump();
        this.ctx.particles.burst(p.x, p.y, this.ctx.profiles[p.index].color.hex, 7, 110, 4);
      }

      const rivalNear = this.players.some(
        (o) => o.index !== p.index && o.alive && Math.hypot(o.x - p.x, o.y - p.y) < 76,
      );
      if ((inp.action2Pressed || inp.action2Held || rivalNear) && p.pulseCooldown <= 0) {
        p.pulseCooldown = 1.9;
        this.ctx.audio.playDash();
        this.ctx.particles.ring(p.x, p.y, this.ctx.profiles[p.index].color.hex, 95);
        for (const o of this.players) {
          if (o.index === p.index || !o.alive) continue;
          const dx = o.x - p.x;
          const dy = o.y - p.y;
          const d = Math.hypot(dx, dy);
          if (d < 105 && d > 0.01) {
            o.vx += (dx / d) * 440;
            o.vy += (dy / d) * 440;
            o.vz = Math.max(o.vz, 170);
            o.grounded = false;
          }
        }
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vz -= gravZ * dt;
      p.z += p.vz * dt;

      const standingOn = this.platforms.find(
        (pl) => p.x >= pl.x - 8 && p.x <= pl.x + pl.w + 8 && p.y >= pl.y - 8 && p.y <= pl.y + pl.h + 8,
      );

      if (p.z <= 0) {
        if (standingOn) {
          p.z = 0;
          if (standingOn.kind === 'spring') {
            p.vz = 520;
            p.grounded = false;
            p.jumpsLeft = 2;
            standingOn.springAnim = 1;
            this.ctx.audio.playJump();
            this.ctx.particles.ring(p.x, p.y, '#34d399', 48);
          } else {
            p.vz = 0;
            p.grounded = true;
            p.jumpsLeft = 2;
            p.x += standingOn.dx + standingOn.conveyorDx * dt;
            p.y += standingOn.dy;
          }
        } else if (p.z < -48) {
          p.alive = false;
          this.ctx.audio.playEliminate();
          this.ctx.camera.addShake(11, this.ctx.arcadeSettings.screenShake);
          this.ctx.particles.burst(p.x, p.y, '#f43f5e', 20, 220, 5);
          this.ctx.particles.popText(p.x, p.y, 'VOID FALL!', '#f43f5e');
        }
      } else {
        p.grounded = false;
      }

      // Collectibles
      for (let i = this.stars.length - 1; i >= 0; i--) {
        const s = this.stars[i];
        if (p.z < 40 && Math.hypot(p.x - s.x, p.y - s.y) < r + 18) {
          p.bonusStars += 2;
          this.ctx.audio.playCoin();
          this.ctx.particles.popText(p.x, p.y - 20, '+2 STAR', '#fde047');
          this.stars.splice(i, 1);
          this.spawnStar();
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

    if (alive.length <= 1 || this.timeRemaining <= 0) this.finishRound();
  }

  public render(ctx: CanvasRenderingContext2D, viewportW: number, viewportH: number): void {
    // Deep Space Nebula Void
    ctx.fillStyle = this.ctx.match.arenaIndex === 1 ? '#120826' : '#060c1d';
    ctx.fillRect(0, 0, viewportW, viewportH);

    ctx.save();
    this.ctx.camera.applyTransform(ctx, this.worldWidth, this.worldHeight, viewportW, viewportH);

    // Directional Gravity Field Streaks
    ctx.save();
    ctx.strokeStyle = this.warnTriggered ? '#fbbf24' : '#38bdf8';
    ctx.globalAlpha = this.warnTriggered ? 0.55 : 0.25;
    ctx.lineWidth = 2.5;
    for (const st of this.windStreaks) {
      ctx.beginPath();
      ctx.moveTo(st.x, st.y);
      if (this.gravMode === 'PULL NORTH' || this.gravMode === 'PULL SOUTH') {
        ctx.lineTo(st.x, st.y + st.len);
      } else {
        ctx.lineTo(st.x + st.len, st.y);
      }
      ctx.stroke();
    }
    ctx.restore();

    // Raised 2.5D Sky Platforms
    for (const pl of this.platforms) {
      const topCol =
        pl.kind === 'spring' ? '#047857' : pl.kind === 'conveyor' ? '#3730a3' : '#334155';
      const sideCol =
        pl.kind === 'spring' ? '#064e3b' : pl.kind === 'conveyor' ? '#1e1b4b' : '#0f172a';
      const borderCol =
        pl.kind === 'spring' ? '#34d399' : pl.kind === 'conveyor' ? '#818cf8' : '#38bdf8';
      drawBlock25D(ctx, pl.x, pl.y, pl.w, pl.h, 16, topCol, sideCol, borderCol, 12);

      if (pl.kind === 'spring') {
        const sc = 1 + Math.sin(pl.springAnim * Math.PI) * 0.25;
        drawCylinder25D(ctx, pl.x + pl.w / 2, pl.y + pl.h / 2, 24 * sc, 7, '#34d399', '#065f46');
        ctx.fillStyle = '#ecfdf5';
        ctx.font = '800 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('▲▲', pl.x + pl.w / 2, pl.y + pl.h / 2);
      } else if (pl.kind === 'conveyor') {
        ctx.save();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 3;
        const dir = Math.sign(pl.conveyorDx);
        const shift = ((this.timeElapsed * 80 * dir) % 36 + 36) % 36;
        for (let cx = pl.x + 18 + shift; cx < pl.x + pl.w - 18; cx += 36) {
          ctx.beginPath();
          ctx.moveTo(cx - dir * 6, pl.y + pl.h / 2 - 8);
          ctx.lineTo(cx + dir * 6, pl.y + pl.h / 2);
          ctx.lineTo(cx - dir * 6, pl.y + pl.h / 2 + 8);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // Collectible Stars
    for (const s of this.stars) {
      const sy = s.y + Math.sin(this.timeElapsed * 5 + s.bob) * 4;
      drawCylinder25D(ctx, s.x, sy, 12, 4, '#fde047', '#ca8a04');
      ctx.fillStyle = '#0f172a';
      ctx.font = '800 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★', s.x, sy);
    }

    // Meteor warnings
    for (const m of this.meteors) {
      ctx.save();
      ctx.strokeStyle = '#ef4444';
      ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.arc(m.x, m.y - m.dropZ, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Players sorted by depth
    const sorted = [...this.players].sort((a, b) => a.y - b.y);
    for (const p of sorted) {
      if (!p.alive) continue;
      const prof = this.ctx.profiles[p.index];
      drawCharacter25D(ctx, {
        x: p.x,
        y: p.y,
        altitudeZ: Math.max(0, p.z),
        vx: p.vx,
        vy: p.vy,
        facingX: p.facingX,
        facingY: p.facingY,
        time: this.timeElapsed,
        characterId: prof.characterId,
        color: prof.color,
        alive: p.alive,
        scale: p.z < 0 ? Math.max(0.35, 1 + p.z / 60) : 1.08,
      });
    }

    this.ctx.particles.render(ctx);
    ctx.restore();
  }

  private finishRound(): void {
    const alive = this.players.filter((p) => p.alive);
    let winners: number[];
    let reason = 'Sky Survival Complete!';
    if (alive.length === 1) {
      winners = [alive[0].index];
      reason = `${this.ctx.profiles[alive[0].index].color.label} Ruled the Sky Islands!`;
    } else if (alive.length > 1) {
      const best = Math.max(...alive.map((p) => p.bonusStars));
      winners = alive.filter((p) => p.bonusStars === best).map((p) => p.index);
      reason = 'Survivors Shared Victory!';
    } else {
      const bestTime = Math.max(...this.players.map((p) => p.survivalTime));
      winners = this.players.filter((p) => p.survivalTime === bestTime).map((p) => p.index);
    }

    const sorted = [...this.players].sort((a, b) => {
      if (a.alive !== b.alive) return a.alive ? -1 : 1;
      return b.survivalTime + b.bonusStars - (a.survivalTime + a.bonusStars);
    });

    this.result = {
      winnerIndices: winners,
      reason,
      entries: sorted.map((p, idx) => ({
        playerIndex: p.index,
        roundScore: Math.round(p.survivalTime * 10) + p.bonusStars * 15 + (p.alive ? 150 : 0),
        alive: p.alive,
        placement: idx + 1,
        statText: `${p.alive ? 'Survived' : 'Fell'} · ${p.bonusStars} Stars`,
      })),
    };
  }

  public getHudSnapshot(): ArcadeHudSnapshot {
    return {
      timeRemaining: this.timeRemaining,
      roundNumber: this.ctx.roundNumber,
      totalRoundsToWin: this.ctx.match.roundsToWin,
      bannerText: this.bannerText,
      gravityLabel: this.gravMode,
      players: this.players.map((p) => ({
        index: p.index,
        label: this.ctx.profiles[p.index].color.label,
        hex: this.ctx.profiles[p.index].color.hex,
        alive: p.alive,
        hp: p.alive ? 100 : 0,
        score: Math.round(p.survivalTime) + p.bonusStars,
        roundWins: this.ctx.roundWins[p.index] ?? 0,
        statusTag: p.alive ? `${p.bonusStars}★` : 'OUT',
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
