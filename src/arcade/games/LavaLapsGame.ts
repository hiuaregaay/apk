import {
  drawBlock25D,
  drawCylinder25D,
  drawSoftShadow,
  fillPatternRect,
} from '../engine/canvas25d';
import { ArcadeGameInstance, GameContext } from '../engine/gameInterface';
import { ArcadeHudSnapshot, PlayerInputState, RoundResult } from '../types';

interface Kart {
  index: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  nextCp: number;
  laps: number;
  totalCps: number;
  boostCharge: number;
  boostTimer: number;
  bumpCooldown: number;
  respawnTimer: number;
}

interface NitroOrb {
  x: number;
  y: number;
  active: boolean;
  respawn: number;
}

interface BoostStrip {
  x: number;
  y: number;
  r: number;
  ang: number;
}

export class LavaLapsGame implements ArcadeGameInstance {
  public readonly worldWidth = 920;
  public readonly worldHeight = 580;

  private ctx: GameContext;
  private karts: Kart[] = [];
  private checkpoints: { x: number; y: number; r: number }[] = [];
  private orbs: NitroOrb[] = [];
  private pads: BoostStrip[] = [];
  private crusherAngle = 0;

  private timeElapsed = 0;
  private timeRemaining: number;
  private bannerText: string | null = 'RACE CLOCKWISE AROUND THE CALDERA!';
  private bannerTimer = 2.0;
  private result: RoundResult | null = null;

  private readonly cx = 460;
  private readonly cy = 290;

  constructor(ctx: GameContext) {
    this.ctx = ctx;
    this.timeRemaining = ctx.match.roundDuration;
    this.initTrack();
    this.initKarts();
  }

  private initTrack(): void {
    // 8 clockwise checkpoints around the volcanic loop
    const count = 8;
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI * 2) / count;
      const rx = 315;
      const ry = 190;
      this.checkpoints.push({
        x: this.cx + Math.cos(ang) * rx,
        y: this.cy + Math.sin(ang) * ry,
        r: 72,
      });
    }

    this.orbs = [
      { x: this.cx + 315, y: this.cy, active: true, respawn: 0 },
      { x: this.cx - 315, y: this.cy, active: true, respawn: 0 },
      { x: this.cx, y: this.cy + 190, active: true, respawn: 0 },
    ];

    this.pads = [
      { x: this.cx + 150, y: this.cy - 185, r: 28, ang: 0.35 },
      { x: this.cx - 150, y: this.cy + 185, r: 28, ang: Math.PI + 0.35 },
    ];
  }

  private initKarts(): void {
    const startX = this.cx;
    const startY = this.cy - 190;
    const offsets: [number, number][] = [
      [-52, 22],
      [-18, 22],
      [-18, -22],
      [-52, -22],
    ];
    this.karts = this.ctx.profiles.map((p, i) => ({
      index: p.index,
      x: startX + offsets[i][0],
      y: startY + offsets[i][1],
      vx: 0,
      vy: 0,
      angle: 0,
      nextCp: 1,
      laps: 0,
      totalCps: 0,
      boostCharge: 1,
      boostTimer: 0,
      bumpCooldown: 0,
      respawnTimer: 0,
    }));
  }

  private isOnTrack(x: number, y: number): boolean {
    const dx = x - this.cx;
    const dy = y - this.cy;
    const norm = Math.hypot(dx / 385, dy / 250);
    const innerHole = Math.hypot(dx / 215, dy / 108);

    // Shortcut bridge across center in Arena 1
    if (this.ctx.match.arenaIndex === 1 && Math.abs(dx) < 38 && Math.abs(dy) < 150) {
      return true;
    }

    // Arena 2 narrows outer rim slightly near end
    const outerLimit =
      this.ctx.match.arenaIndex === 2
        ? Math.max(0.88, 1.0 - (1 - this.timeRemaining / this.ctx.match.roundDuration) * 0.1)
        : 1.02;
    return norm <= outerLimit && innerHole >= 0.86;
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

    this.crusherAngle += dt * (this.ctx.match.arenaIndex === 2 ? 2.1 : 1.45);

    for (const o of this.orbs) {
      if (!o.active) {
        o.respawn -= dt;
        if (o.respawn <= 0) o.active = true;
      }
    }

    // Crusher orb positions
    const hasCrusher = this.ctx.match.arenaIndex >= 1;
    const crusherX = this.cx + Math.cos(this.crusherAngle) * 305;
    const crusherY = this.cy + Math.sin(this.crusherAngle) * 185;

    for (const k of this.karts) {
      k.boostTimer = Math.max(0, k.boostTimer - dt);
      k.bumpCooldown = Math.max(0, k.bumpCooldown - dt);

      if (k.respawnTimer > 0) {
        k.respawnTimer -= dt;
        if (k.respawnTimer <= 0) {
          const prevCp = this.checkpoints[(k.nextCp - 1 + this.checkpoints.length) % this.checkpoints.length];
          k.x = prevCp.x;
          k.y = prevCp.y;
          k.vx = 0;
          k.vy = 0;
        }
        continue;
      }

      const inp = inputs[k.index];
      const mag = Math.hypot(inp.moveX, inp.moveY);
      if (mag > 0.12) {
        const targetAngle = Math.atan2(inp.moveY, inp.moveX);
        let diff = targetAngle - k.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        k.angle += diff * Math.min(1, dt * 12);
      }

      // Auto-Boost at full charge or stick tap
      const wantBoost = inp.action1Pressed || inp.action1Held || (k.boostCharge >= 0.96 && mag > 0.75);
      if (wantBoost && k.boostCharge > 0.25 && k.boostTimer <= 0) {
        k.boostTimer = 0.75;
        k.boostCharge = Math.max(0, k.boostCharge - 0.55);
        this.ctx.audio.playDash();
        this.ctx.particles.burst(k.x, k.y, '#fb923c', 10, 160, 4);
      } else {
        k.boostCharge = Math.min(1, k.boostCharge + dt * 0.24);
      }

      // Auto-Bump side-check when rubbing alongside another kart
      const kartClose = this.karts.some(
        (o) => o.index !== k.index && o.respawnTimer <= 0 && Math.hypot(o.x - k.x, o.y - k.y) < 42,
      );
      if ((inp.action2Pressed || inp.action2Held || kartClose) && k.bumpCooldown <= 0) {
        k.bumpCooldown = 1.25;
        this.ctx.audio.playDash();
        this.ctx.particles.ring(k.x, k.y, this.ctx.profiles[k.index].color.hex, 48);
        for (const o of this.karts) {
          if (o.index === k.index || o.respawnTimer > 0) continue;
          const dx = o.x - k.x;
          const dy = o.y - k.y;
          const d = Math.hypot(dx, dy);
          if (d < 68 && d > 0.01) {
            o.vx += (dx / d) * 440;
            o.vy += (dy / d) * 440;
            this.ctx.audio.playHit();
          }
        }
      }

      // Boost pad check
      for (const pad of this.pads) {
        if (Math.hypot(k.x - pad.x, k.y - pad.y) < pad.r + 14) {
          k.boostTimer = Math.max(k.boostTimer, 0.55);
        }
      }

      const driveSpd = (mag > 0.12 ? 275 * Math.min(1, mag) : 95) * (k.boostTimer > 0 ? 1.52 : 1);
      k.vx += (Math.cos(k.angle) * driveSpd - k.vx) * Math.min(1, dt * 8);
      k.vy += (Math.sin(k.angle) * driveSpd - k.vy) * Math.min(1, dt * 8);

      k.x += k.vx * dt;
      k.y += k.vy * dt;

      // Nitro orb pickup
      for (const o of this.orbs) {
        if (o.active && Math.hypot(k.x - o.x, k.y - o.y) < 28) {
          o.active = false;
          o.respawn = 4.5;
          k.boostCharge = 1;
          k.boostTimer = 0.9;
          this.ctx.audio.playPowerup();
          this.ctx.particles.popText(o.x, o.y - 16, 'NITRO!', '#fde047');
        }
      }

      // Crusher hit
      if (hasCrusher && Math.hypot(k.x - crusherX, k.y - crusherY) < 34) {
        const dx = k.x - crusherX;
        const dy = k.y - crusherY;
        const d = Math.max(1, Math.hypot(dx, dy));
        k.vx = (dx / d) * 420;
        k.vy = (dy / d) * 420;
        this.ctx.audio.playHit();
      }

      // Lava out-of-bounds respawn
      if (!this.isOnTrack(k.x, k.y)) {
        k.respawnTimer = 0.85;
        this.ctx.audio.playExplosion();
        this.ctx.particles.burst(k.x, k.y, '#f97316', 16, 190, 5);
        this.ctx.particles.popText(k.x, k.y - 12, 'LAVA SPLASH!', '#fb923c');
        continue;
      }

      // Checkpoint & Lap progression
      const cp = this.checkpoints[k.nextCp];
      if (Math.hypot(k.x - cp.x, k.y - cp.y) < cp.r) {
        k.totalCps += 1;
        k.nextCp = (k.nextCp + 1) % this.checkpoints.length;
        if (k.nextCp === 1 && k.totalCps >= this.checkpoints.length) {
          k.laps += 1;
          this.ctx.audio.playGoal();
          this.ctx.particles.popText(k.x, k.y - 24, `LAP ${k.laps}!`, '#4ade80');
          this.bannerText = `${this.ctx.profiles[k.index].color.label} COMPLETED LAP ${k.laps}!`;
          this.bannerTimer = 1.4;
        }
      }
    }

    // Kart-to-kart bump
    for (let i = 0; i < this.karts.length; i++) {
      for (let j = i + 1; j < this.karts.length; j++) {
        const a = this.karts[i];
        const b = this.karts[j];
        if (a.respawnTimer > 0 || b.respawnTimer > 0) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d < 34 && d > 0.01) {
          const push = (34 - d) * 0.5;
          a.x -= (dx / d) * push;
          a.y -= (dy / d) * push;
          b.x += (dx / d) * push;
          b.y += (dy / d) * push;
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
    ctx.fillStyle = '#3b0c04';
    ctx.fillRect(0, 0, viewportW, viewportH);

    ctx.save();
    this.ctx.camera.applyTransform(ctx, this.worldWidth, this.worldHeight, viewportW, viewportH);

    // Animated magma background rivers
    ctx.save();
    ctx.fillStyle = '#ea580c';
    ctx.globalAlpha = 0.25;
    for (let i = 0; i < 6; i++) {
      const y = ((i * 105 + this.timeElapsed * 25) % (this.worldHeight + 80)) - 40;
      ctx.fillRect(0, y, this.worldWidth, 26);
    }
    ctx.restore();

    // Outer Track Island (2.5D extruded volcanic asphalt ring)
    ctx.save();
    ctx.fillStyle = '#451a03';
    ctx.beginPath();
    ctx.ellipse(this.cx, this.cy + 16, 392, 255, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(this.cx, this.cy, 392, 255, 0, 0, Math.PI * 2);
    ctx.clip();
    fillPatternRect(ctx, 'lava_rock', 40, 20, 840, 540);
    ctx.restore();

    // Track lane markings
    ctx.save();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.36)';
    ctx.lineWidth = 4;
    ctx.setLineDash([20, 16]);
    ctx.beginPath();
    ctx.ellipse(this.cx, this.cy, 305, 185, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Center Shortcut Bridge (Arena 1)
    if (this.ctx.match.arenaIndex === 1) {
      drawBlock25D(ctx, this.cx - 34, this.cy - 130, 68, 260, 10, '#64748b', '#334155', '#0f172a', 8);
    }

    // Center Molten Lava Lake
    ctx.save();
    ctx.fillStyle = '#f97316';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(this.cx, this.cy, 185, 92, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.globalAlpha = 0.45 + Math.sin(this.timeElapsed * 4) * 0.15;
    ctx.beginPath();
    ctx.ellipse(this.cx - 30, this.cy - 10, 82, 34, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Finish Line (top straight)
    ctx.save();
    for (let row = 0; row < 6; row++) {
      for (let col = 0; col < 2; col++) {
        ctx.fillStyle = (row + col) % 2 === 0 ? '#ffffff' : '#0f172a';
        ctx.fillRect(this.cx - 10 + col * 10, this.cy - 246 + row * 18, 10, 18);
      }
    }
    ctx.restore();

    // Boost strips
    for (const pad of this.pads) {
      ctx.save();
      ctx.translate(pad.x, pad.y);
      ctx.rotate(pad.ang);
      ctx.fillStyle = '#22d3ee';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-22, -16, 44, 32, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.font = '800 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('>>', 0, 0);
      ctx.restore();
    }

    // Nitro Orbs
    for (const o of this.orbs) {
      if (!o.active) continue;
      drawCylinder25D(ctx, o.x, o.y, 12, 6, '#fde047', '#ea580c');
    }

    // Crusher ball
    if (this.ctx.match.arenaIndex >= 1) {
      const cx2 = this.cx + Math.cos(this.crusherAngle) * 305;
      const cy2 = this.cy + Math.sin(this.crusherAngle) * 185;
      drawCylinder25D(ctx, cx2, cy2, 22, 14, '#cbd5e1', '#475569');
    }

    // Karts
    for (const k of this.karts) {
      if (k.respawnTimer > 0) continue;
      const col = this.ctx.profiles[k.index].color;
      drawSoftShadow(ctx, k.x, k.y + 8, 22, 14, 0.35);

      ctx.save();
      ctx.translate(k.x, k.y);
      ctx.rotate(k.angle);

      // Flame trail when boosting
      if (k.boostTimer > 0) {
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.moveTo(-20, -6);
        ctx.lineTo(-34 - Math.random() * 8, 0);
        ctx.lineTo(-20, 6);
        ctx.closePath();
        ctx.fill();
      }

      // Tires
      ctx.fillStyle = '#0f172a';
      for (const [wx, wy] of [
        [-12, -14],
        [10, -14],
        [-12, 10],
        [10, 10],
      ]) {
        ctx.fillRect(wx, wy, 9, 5);
      }

      // Kart body
      ctx.fillStyle = col.hex;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-18, -11, 36, 22, 7);
      ctx.fill();
      ctx.stroke();

      // Driver helmet
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(-2, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Player tag
      ctx.save();
      ctx.fillStyle = 'rgba(11, 18, 34, 0.9)';
      ctx.strokeStyle = col.hex;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(k.x - 14, k.y - 32, 28, 15, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 10px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(col.label, k.x, k.y - 24.5);
      ctx.restore();
    }

    this.ctx.particles.render(ctx);
    ctx.restore();
  }

  private finishRound(): void {
    const sorted = [...this.karts].sort((a, b) => b.totalCps - a.totalCps);
    const top = sorted[0].totalCps;
    const winners = this.karts.filter((k) => k.totalCps === top).map((k) => k.index);
    this.result = {
      winnerIndices: winners,
      reason:
        winners.length === 1
          ? `${this.ctx.profiles[winners[0]].color.label} Wins Lava Laps (${sorted[0].laps} Laps)!`
          : 'Photo Finish Tie!',
      entries: sorted.map((k, idx) => ({
        playerIndex: k.index,
        roundScore: k.totalCps * 25,
        alive: true,
        placement: idx + 1,
        statText: `${k.laps} Laps · ${k.totalCps} Checkpoints`,
      })),
    };
  }

  public getHudSnapshot(): ArcadeHudSnapshot {
    return {
      timeRemaining: this.timeRemaining,
      roundNumber: this.ctx.roundNumber,
      totalRoundsToWin: this.ctx.match.roundsToWin,
      bannerText: this.bannerText,
      players: this.karts.map((k) => ({
        index: k.index,
        label: this.ctx.profiles[k.index].color.label,
        hex: this.ctx.profiles[k.index].color.hex,
        alive: k.respawnTimer <= 0,
        hp: Math.round(k.boostCharge * 100),
        score: k.laps,
        roundWins: this.ctx.roundWins[k.index] ?? 0,
        statusTag: `Lap ${k.laps}`,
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
