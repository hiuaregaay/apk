import { GameContext } from '../../engine/gameInterface';
import {
  drawCannonball,
  drawExtrudedBlock,
  drawRealisticBoulder,
  getSurfaceGrainPattern,
} from '../../engine/stickman25d';
import { PlayerInputState } from '../../types';
import { RebuiltArenaBase } from './RebuiltArenaBase';

interface CannonBallObj {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  glowHot: boolean;
  life: number;
}

interface BoulderObj {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  spin: number;
  warnTimer: number;
  side: 'left' | 'right' | 'top';
}

interface OrePickup {
  x: number;
  y: number;
  pulse: number;
}

// ============================================================================
// 9. CANNON RAFT (Pirate deck over sparkling ocean waves dodging cannonballs!)
// ============================================================================
export class CannonRaftGame extends RebuiltArenaBase {
  private rx = 140;
  private ry = 92;
  private rw = 720;
  private rh = 436;
  private balls: CannonBallObj[] = [];
  private spawnTimer = 0.9;
  private waveTime = 0;

  constructor(ctx: GameContext) {
    super(ctx);
    const sp = [
      { x: 350, y: 400 },
      { x: 650, y: 400 },
      { x: 650, y: 220 },
      { x: 350, y: 220 },
    ];
    this.actors.forEach((a, i) => {
      a.x = sp[i % sp.length].x;
      a.y = sp[i % sp.length].y;
    });
  }

  public update(dt: number, inputs: PlayerInputState[]): void {
    this.tickTimers(dt);
    this.waveTime += dt;
    if (this.finished) return;

    // Spawn cannonballs from perimeter deck edges
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      const ramp = Math.max(0.42, 1.05 - this.elapsed * 0.015);
      this.spawnTimer = ramp;
      const side = Math.floor(Math.random() * 4);
      const hot = Math.random() < 0.3;
      const spd = hot ? 275 + this.elapsed * 1.4 : 210 + this.elapsed * 1.2;
      let bx = 0;
      let by = 0;
      let tx = 500 + (Math.random() - 0.5) * 440;
      let ty = 310 + (Math.random() - 0.5) * 260;

      if (side === 0) {
        bx = this.rx - 44;
        by = this.ry + 40 + Math.random() * (this.rh - 80);
      } else if (side === 1) {
        bx = this.rx + this.rw + 44;
        by = this.ry + 40 + Math.random() * (this.rh - 80);
      } else if (side === 2) {
        bx = this.rx + 40 + Math.random() * (this.rw - 80);
        by = this.ry - 44;
      } else {
        bx = this.rx + 40 + Math.random() * (this.rw - 80);
        by = this.ry + this.rh + 44;
      }

      const ang = Math.atan2(ty - by, tx - bx);
      this.balls.push({
        x: bx,
        y: by,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: hot ? 18 : 15,
        glowHot: hot,
        life: 6.5,
      });
      this.ctx.audio.playBounce();
    }

    // Move & bounce actors (push rivals into cannonballs or water!)
    this.actors.forEach((a) => {
      if (!a.alive) return;
      const inp = inputs[a.index];
      if (!inp) return;

      const spd = 248;
      a.vx += (inp.moveX * spd - a.vx) * Math.min(1, dt * 10);
      a.vy += (inp.moveY * spd - a.vy) * Math.min(1, dt * 10);

      const mag = Math.hypot(inp.moveX, inp.moveY);
      const ballClose = this.balls.some((b) => Math.hypot(b.x - a.x, b.y - a.y) < a.r + b.r + 30);
      // Auto-shove dash at full deflection (1-finger play!)
      if ((inp.action1Pressed || mag > 0.94) && a.cd1 <= 0) {
        a.cd1 = 1.1;
        a.actionTimer = 0.28;
        a.vx += Math.cos(a.facing) * 260;
        a.vy += Math.sin(a.facing) * 260;
        this.emitRing(a.x, a.y, a.hex, 12);
        this.ctx.audio.playUiClick();
      }
      // Auto-hop over incoming rolling cannonballs!
      if ((inp.action2Pressed || ballClose) && a.z <= 1 && a.cd2 <= 0) {
        a.cd2 = 0.95;
        a.vz = 285;
        this.ctx.audio.playJump();
      }

      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.vz -= 690 * dt;
      a.z += a.vz * dt;
      if (a.z < 0) {
        a.z = 0;
        a.vz = 0;
      }

      // Splash elimination if knocked off the wooden raft!
      if (
        a.x < this.rx + 6 ||
        a.x > this.rx + this.rw - 6 ||
        a.y < this.ry + 6 ||
        a.y > this.ry + this.rh - 6
      ) {
        a.alive = false;
        a.hp = 0;
        this.burst(a.x, a.y, '#BAE6FD', 22, 240);
        this.triggerImpact({ heavy: true, x: a.x, y: a.y, col: '#38BDF8', label: 'SPLASH!', hitStop: 0.055, shake: 0.8 });
        this.ctx.audio.playEliminate();
        this.setBanner(`${a.label} OVERBOARD!`, 0.9);
      }

      this.stepActorMotion(a, dt, '#FEF3C7');
      if (a.alive) a.score = Math.floor(this.elapsed);
    });

    this.resolveActorCollisions(175, { dashMult: 2.2, stunOnDash: 0.26 });

    // Update cannonballs
    for (let i = this.balls.length - 1; i >= 0; i--) {
      const b = this.balls[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;

      if (b.life <= 0) {
        this.balls.splice(i, 1);
        continue;
      }

      this.actors.forEach((a) => {
        if (!a.alive || a.z > 20) return;
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const d = Math.hypot(dx, dy);
        if (d < a.r + b.r) {
          const nx = dx / (d || 1);
          const ny = dy / (d || 1);
          const knock = b.glowHot ? 540 : 410;
          a.vx = nx * knock;
          a.vy = ny * knock;
          a.hurtTimer = 0.25;
          a.invuln = 0.35;
          this.burst(b.x, b.y, b.glowHot ? '#FB923C' : '#CBD5E1', 14, 250);
          this.triggerImpact({
            heavy: b.glowHot,
            x: a.x,
            y: a.y,
            col: b.glowHot ? '#FB923C' : '#FFFFFF',
            label: b.glowHot ? 'BLAST!' : 'BONK!',
            hitStop: b.glowHot ? 0.05 : 0.032,
            shake: b.glowHot ? 0.9 : 0.55,
          });
          this.ctx.audio.playHeavyClash(b.glowHot ? 1.25 : 0.95);
        }
      });
    }

    this.checkStandardEnd('Sec');
  }

  public render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    const end = this.beginRenderFit(ctx, vw, vh, '#0369A1');

    // Animated deep turquoise ocean water
    const waterGrad = ctx.createRadialGradient(500, 310, 120, 500, 310, 860);
    waterGrad.addColorStop(0, '#0EA5E9');
    waterGrad.addColorStop(0.55, '#0369A1');
    waterGrad.addColorStop(1, '#082F49');
    ctx.fillStyle = waterGrad;
    ctx.fillRect(-400, -300, 1800, 1220);

    // Shimmering ocean wave crests
    ctx.strokeStyle = 'rgba(224,242,254,0.22)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let y = -160; y < 860; y += 68) {
      for (let x = -240; x < 1260; x += 140) {
        const ox = Math.sin(this.waveTime * 1.9 + y * 0.03 + x * 0.02) * 20;
        const oy = Math.cos(this.waveTime * 1.4 + x * 0.02) * 5;
        ctx.beginPath();
        ctx.moveTo(x + ox, y + oy);
        ctx.quadraticCurveTo(x + ox + 26, y + oy - 6, x + ox + 52, y + oy);
        ctx.stroke();
      }
    }

    // Foam ring hugging the floating timber raft
    ctx.fillStyle = 'rgba(224,242,254,0.34)';
    ctx.beginPath();
    ctx.roundRect(
      this.rx - 14 - Math.sin(this.waveTime * 2.5) * 3,
      this.ry - 10 - Math.cos(this.waveTime * 2.5) * 2,
      this.rw + 28 + Math.sin(this.waveTime * 2.5) * 6,
      this.rh + 32,
      20,
    );
    ctx.fill();

    // Extruded realistic timber raft hull
    drawExtrudedBlock(
      ctx,
      this.rx,
      this.ry,
      this.rw,
      this.rh,
      24,
      '#B45309',
      '#78350F',
      '#451A03',
      'rgba(254,243,199,0.45)',
    );

    // Sun-bleached oak deck surface + wood grain pattern
    ctx.fillStyle = '#C2783B';
    ctx.beginPath();
    ctx.roundRect(this.rx + 10, this.ry, this.rw - 20, this.rh - 18, 10);
    ctx.fill();

    const woodPat = getSurfaceGrainPattern(ctx, 'wood');
    if (woodPat) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(this.rx + 10, this.ry, this.rw - 20, this.rh - 18, 10);
      ctx.clip();
      ctx.fillStyle = woodPat;
      ctx.fillRect(this.rx, this.ry - 20, this.rw, this.rh + 20);
      ctx.restore();
    }

    // Painted compass rose medallion on deck center
    ctx.strokeStyle = 'rgba(255,251,235,0.28)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(500, 300, 92, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(500, 200);
    ctx.lineTo(500, 400);
    ctx.moveTo(400, 300);
    ctx.lineTo(600, 300);
    ctx.stroke();

    // Corner brass rope bollards
    [
      [this.rx + 26, this.ry + 18],
      [this.rx + this.rw - 26, this.ry + 18],
      [this.rx + 26, this.ry + this.rh - 32],
      [this.rx + this.rw - 26, this.ry + this.rh - 32],
    ].forEach(([px, py]) => {
      ctx.fillStyle = '#78350F';
      ctx.strokeStyle = '#291D14';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(px, py, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(px, py - 2, 7, 0, Math.PI * 2);
      ctx.fill();
    });

    this.drawSparks(ctx);
    this.balls.forEach((b) => drawCannonball(ctx, b.x, b.y, b.r, this.elapsed, b.glowHot));
    this.actors.forEach((a) => {
      if (a.alive) this.drawActor(ctx, a, { prop: 'shield' });
    });

    end();
  }
}

// ============================================================================
// 10. BOULDER RUN (Red-rock canyon ore dash dodging giant tumbling boulders!)
// ============================================================================
export class BoulderCanyonGame extends RebuiltArenaBase {
  private ax = 120;
  private ay = 86;
  private aw = 760;
  private ah = 448;
  private boulders: BoulderObj[] = [];
  private ores: OrePickup[] = [];
  private spawnTimer = 0.8;

  constructor(ctx: GameContext) {
    super(ctx);
    const sp = [
      { x: 340, y: 380 },
      { x: 660, y: 380 },
      { x: 660, y: 240 },
      { x: 340, y: 240 },
    ];
    this.actors.forEach((a, i) => {
      a.x = sp[i % sp.length].x;
      a.y = sp[i % sp.length].y;
    });
    for (let i = 0; i < 4; i++) this.spawnOre();
  }

  private spawnOre(): void {
    this.ores.push({
      x: this.ax + 70 + Math.random() * (this.aw - 140),
      y: this.ay + 60 + Math.random() * (this.ah - 120),
      pulse: Math.random() * Math.PI * 2,
    });
  }

  public update(dt: number, inputs: PlayerInputState[]): void {
    this.tickTimers(dt);
    if (this.finished) return;

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = Math.max(0.65, 1.35 - this.elapsed * 0.012);
      const roll = Math.random();
      const r = 28 + Math.random() * 14;
      if (roll < 0.4) {
        this.boulders.push({
          x: this.ax - 46,
          y: this.ay + 60 + Math.random() * (this.ah - 120),
          vx: 215 + Math.random() * 85,
          vy: (Math.random() - 0.5) * 45,
          r,
          spin: 0,
          warnTimer: 0.45,
          side: 'left',
        });
      } else if (roll < 0.8) {
        this.boulders.push({
          x: this.ax + this.aw + 46,
          y: this.ay + 60 + Math.random() * (this.ah - 120),
          vx: -(215 + Math.random() * 85),
          vy: (Math.random() - 0.5) * 45,
          r,
          spin: 0,
          warnTimer: 0.45,
          side: 'right',
        });
      } else {
        this.boulders.push({
          x: this.ax + 90 + Math.random() * (this.aw - 180),
          y: this.ay - 48,
          vx: (Math.random() - 0.5) * 55,
          vy: 230 + Math.random() * 70,
          r: r * 1.08,
          spin: 0,
          warnTimer: 0.5,
          side: 'top',
        });
      }
    }

    this.actors.forEach((a) => {
      const inp = inputs[a.index];
      if (!inp) return;
      const spd = 258;
      a.vx += (inp.moveX * spd - a.vx) * Math.min(1, dt * 11);
      a.vy += (inp.moveY * spd - a.vy) * Math.min(1, dt * 11);
      const mag = Math.hypot(inp.moveX, inp.moveY);
      const boulderNear = this.boulders.some(
        (b) => b.warnTimer <= 0 && Math.hypot(b.x - a.x, b.y - a.y) < a.r + b.r + 24,
      );
      if ((inp.action1Pressed || mag > 0.94) && a.cd1 <= 0) {
        a.cd1 = 1.1;
        a.actionTimer = 0.24;
        a.vx += Math.cos(a.facing) * 255;
        a.vy += Math.sin(a.facing) * 255;
        this.emitRing(a.x, a.y, '#FDE047', 12);
      }
      if ((inp.action2Pressed || boulderNear) && a.cd2 <= 0 && a.z <= 1) {
        a.cd2 = 0.95;
        a.vz = 275;
        this.ctx.audio.playJump();
      }
      a.x = Math.max(this.ax + a.r, Math.min(this.ax + this.aw - a.r, a.x + a.vx * dt));
      a.y = Math.max(this.ay + a.r, Math.min(this.ay + this.ah - a.r, a.y + a.vy * dt));
      a.vz -= 690 * dt;
      a.z += a.vz * dt;
      if (a.z < 0) {
        a.z = 0;
        a.vz = 0;
      }
      this.stepActorMotion(a, dt, '#FDBA74');
    });

    this.resolveActorCollisions(150);

    // Gold ore collection
    for (let i = this.ores.length - 1; i >= 0; i--) {
      const o = this.ores[i];
      o.pulse += dt * 5;
      const collector = this.actors.find((a) => Math.hypot(a.x - o.x, a.y - o.y) < a.r + 16);
      if (collector) {
        collector.score += 1;
        this.burst(o.x, o.y, '#FACC15', 14, 190);
        this.emitRing(o.x, o.y, '#FEF08A', 15);
        this.ctx.audio.playCoin();
        this.ores.splice(i, 1);
        this.spawnOre();
      }
    }

    // Update tumbling boulders
    for (let i = this.boulders.length - 1; i >= 0; i--) {
      const b = this.boulders[i];
      if (b.warnTimer > 0) {
        b.warnTimer -= dt;
        continue;
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.spin += (Math.hypot(b.vx, b.vy) / Math.max(12, b.r)) * dt * 0.85;

      if (b.x < this.ax - 120 || b.x > this.ax + this.aw + 120 || b.y > this.ay + this.ah + 120) {
        this.boulders.splice(i, 1);
        continue;
      }

      this.actors.forEach((a) => {
        if (a.invuln > 0 || a.z > 24) return;
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < a.r + b.r * 0.85) {
          const nx = (a.x - b.x) / (d || 1);
          const ny = (a.y - b.y) / (d || 1);
          a.vx = nx * 460;
          a.vy = ny * 460;
          a.hurtTimer = 0.28;
          a.invuln = 0.85;
          a.stun = 0.45;
          a.score = Math.max(0, a.score - 1);
          this.burst(a.x, a.y, '#D6D3D1', 14, 230);
          this.triggerImpact({ heavy: true, x: a.x, y: a.y, col: '#F97316', label: '-1 GOLD', hitStop: 0.048, shake: 0.85 });
          this.ctx.audio.playHeavyClash(1.2);
        }
      });
    }

    this.checkStandardEnd('Gold');
  }

  public render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    const end = this.beginRenderFit(ctx, vw, vh, '#7C2D12');

    // Warm desert red-rock canyon backdrop
    const bg = ctx.createRadialGradient(500, 310, 120, 500, 310, 860);
    bg.addColorStop(0, '#EA580C');
    bg.addColorStop(0.65, '#9A3412');
    bg.addColorStop(1, '#431407');
    ctx.fillStyle = bg;
    ctx.fillRect(-400, -300, 1800, 1220);

    // Extruded canyon floor plateau
    drawExtrudedBlock(
      ctx,
      this.ax - 14,
      this.ay - 12,
      this.aw + 28,
      this.ah + 28,
      26,
      '#C2410C',
      '#7C2D12',
      '#431407',
      'rgba(254,215,170,0.45)',
    );

    // Sunlit sandy floor + stone grit pattern
    ctx.fillStyle = '#D97736';
    ctx.beginPath();
    ctx.roundRect(this.ax, this.ay, this.aw, this.ah, 12);
    ctx.fill();

    const stonePat = getSurfaceGrainPattern(ctx, 'stone');
    if (stonePat) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(this.ax, this.ay, this.aw, this.ah, 12);
      ctx.clip();
      ctx.fillStyle = stonePat;
      ctx.fillRect(this.ax, this.ay, this.aw, this.ah);
      ctx.restore();
    }

    // Subtle dusty boulder lane markers
    ctx.strokeStyle = 'rgba(124,45,18,0.18)';
    ctx.setLineDash([12, 14]);
    ctx.lineWidth = 3;
    [this.ay + 112, this.ay + 224, this.ay + 336].forEach((ly) => {
      ctx.beginPath();
      ctx.moveTo(this.ax + 12, ly);
      ctx.lineTo(this.ax + this.aw - 12, ly);
      ctx.stroke();
    });
    ctx.setLineDash([]);

    // Glowing warning paths for incoming boulders
    this.boulders.forEach((b) => {
      if (b.warnTimer > 0) {
        ctx.fillStyle = `rgba(254, 240, 138, ${0.18 + Math.sin(this.elapsed * 30) * 0.1})`;
        if (b.side === 'top') {
          ctx.fillRect(b.x - b.r, this.ay, b.r * 2, this.ah);
        } else {
          ctx.fillRect(this.ax, b.y - b.r, this.aw, b.r * 2);
        }
      }
    });

    // Gold ore nuggets
    this.ores.forEach((o) => {
      const s = 1 + Math.sin(o.pulse) * 0.1;
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.scale(s, s);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(3, 7, 13, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, -13);
      ctx.lineTo(13, -3);
      ctx.lineTo(8, 12);
      ctx.lineTo(-9, 10);
      ctx.lineTo(-12, -5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FEF9C3';
      ctx.beginPath();
      ctx.arc(-3, -4, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    this.drawSparks(ctx);
    this.actors.forEach((a) => this.drawActor(ctx, a, { hasCrown: a.score >= 5 }));
    this.boulders.forEach((b) => {
      if (b.warnTimer <= 0) drawRealisticBoulder(ctx, b.x, b.y, b.r, b.spin);
    });

    end();
  }
}
