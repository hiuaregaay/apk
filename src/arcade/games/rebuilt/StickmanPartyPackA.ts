import { GameContext } from '../../engine/gameInterface';
import {
  drawExtrudedBlock,
  drawIceCreamScoop,
  drawPenguinSpectator,
  drawPineTree,
  drawSkullTile,
  drawSoccerBall,
  getSurfaceGrainPattern,
  resolveCircleAABB,
} from '../../engine/stickman25d';
import { PlayerInputState } from '../../types';
import { RebuiltActor, RebuiltArenaBase } from './RebuiltArenaBase';

// ============================================================================
// 1. STICKMAN SOCCER (modeled directly on the lush striped pitch reference!)
// ============================================================================
export class StickmanSoccerGame extends RebuiltArenaBase {
  private ball = { x: 500, y: 310, vx: 0, vy: 0, z: 0, vz: 0, r: 14, spin: 0 };
  private redGoals = 0;
  private blueGoals = 0;
  private goalPause = 0;
  private netShakeL = 0;
  private netShakeR = 0;
  private readonly pL = 110;
  private readonly pR = 890;
  private readonly pT = 82;
  private readonly pB = 538;
  private readonly goalT = 232;
  private readonly goalB = 388;

  constructor(ctx: GameContext) {
    super(ctx);
    this.resetKickoff();
  }

  private isRedTeam(idx: number): boolean {
    return idx === 0 || idx === 2;
  }

  private resetKickoff(): void {
    this.ball = { x: 500, y: 310, vx: 0, vy: 0, z: 32, vz: 0, r: 14, spin: 0 };
    const isLeftSide = (idx: number) =>
      this.ctx.match.teamMode ? this.isRedTeam(idx) : idx === 0 || idx === 3;
    const leftActors = this.actors.filter((a) => isLeftSide(a.index));
    const rightActors = this.actors.filter((a) => !isLeftSide(a.index));
    leftActors.forEach((a) => {
      a.x = 320;
      a.y = leftActors.length === 1 ? 310 : a.index === 0 ? 400 : 220;
      a.vx = 0;
      a.vy = 0;
      a.facing = 0;
    });
    rightActors.forEach((a) => {
      a.x = 680;
      a.y = rightActors.length === 1 ? 310 : a.index === 1 ? 400 : 220;
      a.vx = 0;
      a.vy = 0;
      a.facing = Math.PI;
    });
  }

  public update(dt: number, inputs: PlayerInputState[]): void {
    this.tickTimers(dt);
    this.netShakeL = Math.max(0, this.netShakeL - dt * 2.5);
    this.netShakeR = Math.max(0, this.netShakeR - dt * 2.5);
    if (this.finished) return;

    if (this.goalPause > 0) {
      this.goalPause -= dt;
      if (this.goalPause <= 0) this.resetKickoff();
      return;
    }

    this.actors.forEach((a) => {
      const inp = inputs[a.index];
      if (!inp) return;
      if (a.stun <= 0) {
        const spd = 250;
        a.vx += (inp.moveX * spd - a.vx) * Math.min(1, dt * 11);
        a.vy += (inp.moveY * spd - a.vy) * Math.min(1, dt * 11);

        // Act 1: Power Kick / Dash tackle
        if (inp.action1Pressed && a.cd1 <= 0) {
          a.cd1 = 0.55;
          a.actionTimer = 0.25;
          const dx = Math.cos(a.facing);
          const dy = Math.sin(a.facing);
          a.vx += dx * 290;
          a.vy += dy * 290;
          this.ctx.audio.playDash();
          const distBall = Math.hypot(this.ball.x - a.x, this.ball.y - a.y);
          if (distBall < a.r + this.ball.r + 36) {
            const bx = this.ball.x - a.x;
            const by = this.ball.y - a.y;
            const bl = Math.max(1, Math.hypot(bx, by));
            this.ball.vx = (bx / bl) * 610 + a.vx * 0.25;
            this.ball.vy = (by / bl) * 610 + a.vy * 0.25;
            this.ball.vz = 155;
            this.triggerImpact({ heavy: false, x: this.ball.x, y: this.ball.y, col: a.hex, label: 'KICK!', hitStop: 0.024, shake: 0.4 });
            this.burst(this.ball.x, this.ball.y, '#FFFFFF', 10, 195);
            this.ctx.audio.playHeavyClash(0.95);
          }
        }
        // Act 2: Sprint Burst
        if (inp.action2Pressed && a.cd2 <= 0) {
          a.cd2 = 1.0;
          a.vx += Math.cos(a.facing) * 320;
          a.vy += Math.sin(a.facing) * 320;
          this.emitDust(a.x, a.y, 'rgba(255,255,255,0.65)');
        }
      }
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      this.stepActorMotion(a, dt, 'rgba(220,252,231,0.45)');
      a.x = Math.max(this.pL + a.r, Math.min(this.pR - a.r, a.x));
      a.y = Math.max(this.pT + a.r, Math.min(this.pB - a.r, a.y));

      // Auto-power dribble & shot kick on contact (pure 1-finger joystick!)
      const dx = this.ball.x - a.x;
      const dy = this.ball.y - a.y;
      const d = Math.hypot(dx, dy);
      const minD = a.r + this.ball.r;
      if (d > 0.01 && d < minD) {
        const nx = dx / d;
        const ny = dy / d;
        this.ball.x = a.x + nx * (minD + 1);
        this.ball.y = a.y + ny * (minD + 1);
        const speedNow = Math.hypot(a.vx, a.vy);
        const kickMult = speedNow > 160 && a.cd1 <= 0 ? 1.85 : 1.48;
        if (kickMult > 1.6) {
          a.cd1 = 0.45;
          a.actionTimer = 0.22;
          this.ball.vz = 140;
          this.emitRing(this.ball.x, this.ball.y, a.hex, 11);
          this.burst(this.ball.x, this.ball.y, '#FFFFFF', 6, 150);
          this.ctx.audio.playBounce();
        } else {
          this.ctx.audio.playWoodTap();
        }
        const kickSpd = Math.max(210, speedNow * kickMult);
        this.ball.vx = nx * kickSpd;
        this.ball.vy = ny * kickSpd;
      }
    });

    this.resolveActorCollisions(110);

    // Ball physics
    this.ball.x += this.ball.vx * dt;
    this.ball.y += this.ball.vy * dt;
    this.ball.z += this.ball.vz * dt;
    this.ball.vz -= 640 * dt;
    if (this.ball.z < 0) {
      this.ball.z = 0;
      this.ball.vz = Math.abs(this.ball.vz) > 45 ? -this.ball.vz * 0.45 : 0;
    }
    this.ball.vx *= Math.pow(0.32, dt);
    this.ball.vy *= Math.pow(0.32, dt);
    this.ball.spin += Math.hypot(this.ball.vx, this.ball.vy) * dt * 0.03;

    // Top & bottom pitch bounce
    if (this.ball.y - this.ball.r < this.pT) {
      this.ball.y = this.pT + this.ball.r;
      this.ball.vy = Math.abs(this.ball.vy) * 0.85;
    } else if (this.ball.y + this.ball.r > this.pB) {
      this.ball.y = this.pB - this.ball.r;
      this.ball.vy = -Math.abs(this.ball.vy) * 0.85;
    }

    const inGoalY = this.ball.y > this.goalT && this.ball.y < this.goalB;
    if (this.ball.x - this.ball.r < this.pL) {
      if (inGoalY) {
        this.blueGoals++;
        this.actors.filter((a) => !this.isRedTeam(a.index)).forEach((a) => (a.score += 1));
        this.netShakeL = 1;
        this.goalPause = 1.3;
        this.burst(this.pL, this.ball.y, '#007AFF', 28, 320);
        this.burst(this.pL, this.ball.y, '#FDE047', 16, 260);
        this.triggerImpact({ heavy: true, x: this.pL + 24, y: this.ball.y, col: '#60A5FA', label: 'GOAL!', hitStop: 0.065, shake: 0.9 });
        this.setBanner('GOAL! BLUE SCORES!', 1.2);
        this.ctx.audio.playGoal();
      } else {
        this.ball.x = this.pL + this.ball.r;
        this.ball.vx = Math.abs(this.ball.vx) * 0.85;
      }
    } else if (this.ball.x + this.ball.r > this.pR) {
      if (inGoalY) {
        this.redGoals++;
        this.actors.filter((a) => this.isRedTeam(a.index)).forEach((a) => (a.score += 1));
        this.netShakeR = 1;
        this.goalPause = 1.3;
        this.burst(this.pR, this.ball.y, '#FF3B30', 28, 320);
        this.burst(this.pR, this.ball.y, '#FDE047', 16, 260);
        this.triggerImpact({ heavy: true, x: this.pR - 24, y: this.ball.y, col: '#FCA5A5', label: 'GOAL!', hitStop: 0.065, shake: 0.9 });
        this.setBanner('GOAL! RED SCORES!', 1.2);
        this.ctx.audio.playGoal();
      } else {
        this.ball.x = this.pR - this.ball.r;
        this.ball.vx = -Math.abs(this.ball.vx) * 0.85;
      }
    }

    if (this.timeRemaining <= 0) {
      this.finished = this.buildScoreResult(
        this.redGoals === this.blueGoals
          ? `Full Time Draw (${this.redGoals}-${this.blueGoals})`
          : this.redGoals > this.blueGoals
            ? `Red Team Wins ${this.redGoals}-${this.blueGoals}!`
            : `Blue Team Wins ${this.blueGoals}-${this.redGoals}!`,
        'Goals',
      );
    }
  }

  public render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    const end = this.beginRenderFit(ctx, vw, vh, '#156A1B');

    // Outer stadium mowed emerald grass apron (bleeds smoothly beyond pitch)
    const outerGrad = ctx.createRadialGradient(500, 310, 120, 500, 310, 820);
    outerGrad.addColorStop(0, '#2A9D2F');
    outerGrad.addColorStop(1, '#0F5217');
    ctx.fillStyle = outerGrad;
    ctx.fillRect(-400, -300, 1800, 1220);

    // Striped lush grass pitch
    const stripeCount = 12;
    const sw = (this.pR - this.pL) / stripeCount;
    for (let i = 0; i < stripeCount; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#2E9E2E' : '#248725';
      ctx.fillRect(this.pL + i * sw, this.pT, sw + 0.5, this.pB - this.pT);
    }

    // Fine procedural turf blade grain texture
    const turfPat = getSurfaceGrainPattern(ctx, 'turf');
    if (turfPat) {
      ctx.save();
      ctx.fillStyle = turfPat;
      ctx.fillRect(this.pL, this.pT, this.pR - this.pL, this.pB - this.pT);
      ctx.restore();
    }

    // Subtle turf shadow framing
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 10;
    ctx.strokeRect(this.pL, this.pT, this.pR - this.pL, this.pB - this.pT);

    // White chalk field markings
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 4;
    ctx.strokeRect(this.pL, this.pT, this.pR - this.pL, this.pB - this.pT);
    ctx.beginPath();
    ctx.moveTo(500, this.pT);
    ctx.lineTo(500, this.pB);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(500, 310, 68, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(500, 310, 5, 0, Math.PI * 2);
    ctx.fill();

    // Penalty boxes
    ctx.strokeRect(this.pL, 184, 112, 252);
    ctx.strokeRect(this.pR - 112, 184, 112, 252);
    ctx.strokeRect(this.pL, 232, 48, 156);
    ctx.strokeRect(this.pR - 48, 232, 48, 156);
    ctx.beginPath();
    ctx.arc(this.pL + 112, 310, 44, -0.85, 0.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(this.pR - 112, 310, 44, Math.PI - 0.85, Math.PI + 0.85);
    ctx.stroke();

    // Side sponsor ad banners (Red left, Blue right like the reference screenshot!)
    const drawBanner = (x: number, y: number, col: string, label: string) => {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(x + 6, y + 6, 32, 134);
      ctx.fillStyle = col;
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 2;
      ctx.fillRect(x, y, 32, 134);
      ctx.strokeRect(x, y, 32, 134);
      ctx.save();
      ctx.translate(x + 16, y + 67);
      ctx.rotate(-Math.PI / 2);
      ctx.font = '900 11px "Fredoka", sans-serif';
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 0, 0);
      ctx.restore();
    };
    drawBanner(34, 120, '#DC2626', 'CLASHPOP');
    drawBanner(34, 366, '#DC2626', 'CLASHPOP');
    drawBanner(934, 120, '#2563EB', 'CLASHPOP');
    drawBanner(934, 366, '#2563EB', 'CLASHPOP');

    // Extruded 3D White Mesh Goals (Left & Right)
    const drawGoal = (left: boolean, shake: number) => {
      const gx = left ? this.pL - 44 - shake * 4 : this.pR;
      const gw = 44 + shake * 4;
      const gy = this.goalT;
      const gh = this.goalB - this.goalT;
      // Goal shadow
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(gx + 5, gy + 8, gw, gh);
      // Net mesh grid
      ctx.fillStyle = 'rgba(241,245,249,0.22)';
      ctx.fillRect(gx, gy, gw, gh);
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 1.5;
      for (let mx = 0; mx <= gw; mx += 9) {
        ctx.beginPath();
        ctx.moveTo(gx + mx, gy);
        ctx.lineTo(gx + mx, gy + gh);
        ctx.stroke();
      }
      for (let my = 0; my <= gh; my += 10) {
        ctx.beginPath();
        ctx.moveTo(gx, gy + my);
        ctx.lineTo(gx + gw, gy + my);
        ctx.stroke();
      }
      // Solid white metal goalpost frame
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 6;
      ctx.strokeRect(gx, gy, gw, gh);
      ctx.fillStyle = '#E2E8F0';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2;
      const px = left ? this.pL : this.pR;
      [gy, gy + gh].forEach((py) => {
        ctx.beginPath();
        ctx.arc(px, py, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
    };
    drawGoal(true, this.netShakeL);
    drawGoal(false, this.netShakeR);

    // Draw sparks & actors & ball
    this.drawSparks(ctx);
    this.actors.forEach((a) => this.drawActor(ctx, a));
    drawSoccerBall(ctx, this.ball.x, this.ball.y, this.ball.z, this.ball.r, this.ball.spin);

    end();
  }
}

// ============================================================================
// 2. LAVA SKULL FLOOR (modeled directly on the molten tile grid reference!)
// ============================================================================
interface SkullTileState {
  c: number;
  r: number;
  state: 'solid' | 'warn' | 'falling' | 'gone';
  timer: number;
}

export class LavaTilesGame extends RebuiltArenaBase {
  private cols = 7;
  private rows = 5;
  private tileW = 86;
  private tileH = 82;
  private gridX = 500 - (7 * 86) / 2;
  private gridY = 310 - (5 * 82) / 2;
  private tiles: SkullTileState[] = [];
  private embers: { x: number; y: number; r: number; sp: number; ph: number }[] = [];

  constructor(ctx: GameContext) {
    super(ctx);
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        this.tiles.push({ c, r, state: 'solid', timer: 0 });
      }
    }
    this.embers = Array.from({ length: 26 }, () => ({
      x: Math.random() * 1400 - 200,
      y: Math.random() * 900 - 140,
      r: 2 + Math.random() * 4,
      sp: 20 + Math.random() * 34,
      ph: Math.random() * 6.28,
    }));
    const spawns = [
      { c: 1, r: 3 },
      { c: 5, r: 3 },
      { c: 5, r: 1 },
      { c: 1, r: 1 },
    ];
    this.actors.forEach((a, i) => {
      const sp = spawns[i % spawns.length];
      a.x = this.gridX + (sp.c + 0.5) * this.tileW;
      a.y = this.gridY + (sp.r + 0.5) * this.tileH;
    });
  }

  public update(dt: number, inputs: PlayerInputState[]): void {
    this.tickTimers(dt);
    if (this.finished) return;

    this.embers.forEach((e) => {
      e.y -= e.sp * dt;
      e.x += Math.sin(this.elapsed * 2 + e.ph) * 14 * dt;
      if (e.y < -150) e.y = 760;
    });

    // Update crumbling tiles
    this.tiles.forEach((t) => {
      if (t.state === 'warn') {
        t.timer += dt;
        if (t.timer >= 0.85) {
          t.state = 'falling';
          t.timer = 0;
          this.ctx.audio.playWoodTap();
        }
      } else if (t.state === 'falling') {
        t.timer += dt;
        if (t.timer >= 0.45) {
          t.state = 'gone';
          this.burst(
            this.gridX + (t.c + 0.5) * this.tileW,
            this.gridY + (t.r + 0.5) * this.tileH,
            '#FB923C',
            8,
            150,
          );
        }
      }
    });

    // Randomly warn a random solid tile periodically so endgame gets spicy
    if (Math.random() < dt * 0.85) {
      const solids = this.tiles.filter((t) => t.state === 'solid');
      if (solids.length > 5) {
        const pick = solids[Math.floor(Math.random() * solids.length)];
        pick.state = 'warn';
      }
    }

    this.actors.forEach((a) => {
      if (!a.alive) return;
      const inp = inputs[a.index];
      if (inp && a.stun <= 0) {
        const spd = 240;
        a.vx += (inp.moveX * spd - a.vx) * Math.min(1, dt * 10);
        a.vy += (inp.moveY * spd - a.vy) * Math.min(1, dt * 10);
        const mag = Math.hypot(inp.moveX, inp.moveY);
        const autoHopAhead = (() => {
          if (a.z > 1 || a.cd2 > 0 || mag < 0.5) return false;
          const lx = a.x + Math.cos(a.facing) * 52;
          const ly = a.y + Math.sin(a.facing) * 52;
          const lc = Math.floor((lx - this.gridX) / this.tileW);
          const lr = Math.floor((ly - this.gridY) / this.tileH);
          const nextT =
            lc >= 0 && lc < this.cols && lr >= 0 && lr < this.rows
              ? this.tiles[lr * this.cols + lc]
              : null;
          return !!nextT && (nextT.state === 'gone' || nextT.state === 'falling');
        })();
        if ((inp.action1Pressed || (mag > 0.92 && a.cd1 <= 0)) && a.cd1 <= 0) {
          a.cd1 = 1.05;
          a.actionTimer = 0.25;
          a.vx += Math.cos(a.facing) * 260;
          a.vy += Math.sin(a.facing) * 260;
          this.emitRing(a.x, a.y, '#FDE047', 10);
          this.ctx.audio.playDash();
        }
        if ((inp.action2Pressed || autoHopAhead) && a.z <= 1 && a.cd2 <= 0) {
          a.cd2 = 0.78;
          a.vz = 335;
          this.ctx.audio.playJump();
        }
      }
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.z += a.vz * dt;
      a.vz -= 980 * dt;
      if (a.z < 0) {
        a.z = 0;
        a.vz = 0;
      }
      this.stepActorMotion(a, dt, 'rgba(254,240,138,0.35)');

      // Check tile beneath feet
      if (a.z <= 1) {
        const c = Math.floor((a.x - this.gridX) / this.tileW);
        const r = Math.floor((a.y - this.gridY) / this.tileH);
        const tile =
          c >= 0 && c < this.cols && r >= 0 && r < this.rows
            ? this.tiles[r * this.cols + c]
            : null;
        if (!tile || tile.state === 'gone') {
          a.alive = false;
          this.burst(a.x, a.y, '#FF6B00', 24, 280);
          this.burst(a.x, a.y, '#FDE047', 12, 200);
          this.triggerImpact({ heavy: true, x: a.x, y: a.y, col: '#FF6B00', label: 'KO!', hitStop: 0.055, shake: 0.75 });
          this.ctx.audio.playEliminate();
          this.setBanner(`${a.label} FELL IN LAVA!`, 1.0);
        } else {
          a.score += dt;
          if (tile.state === 'solid') tile.state = 'warn';
        }
      }
    });

    this.resolveActorCollisions(210, { dashMult: 2.25, stunOnDash: 0.25 });
    this.checkStandardEnd('Sec');
  }

  public render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    const end = this.beginRenderFit(ctx, vw, vh, '#EA580C');

    // Full-bleed glowing molten lava background!
    const lava = ctx.createRadialGradient(500, 310, 80, 500, 310, 860);
    lava.addColorStop(0, '#FDBA74');
    lava.addColorStop(0.45, '#F97316');
    lava.addColorStop(0.85, '#C2410C');
    lava.addColorStop(1, '#7C2D12');
    ctx.fillStyle = lava;
    ctx.fillRect(-400, -300, 1800, 1220);

    // Subtle swirling magma ribbons
    ctx.strokeStyle = 'rgba(254,240,138,0.22)';
    ctx.lineWidth = 22;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const y = i * 130 - 40 + Math.sin(this.elapsed * 0.9 + i) * 26;
      ctx.beginPath();
      ctx.moveTo(-360, y);
      ctx.bezierCurveTo(100, y + 60, 700, y - 60, 1360, y + 20);
      ctx.stroke();
    }

    // Dark chasm shadow under tile island
    ctx.fillStyle = 'rgba(28, 10, 4, 0.55)';
    ctx.beginPath();
    ctx.roundRect(this.gridX - 10, this.gridY + 14, this.cols * this.tileW + 20, this.rows * this.tileH + 16, 12);
    ctx.fill();

    // Embossed skull tiles
    this.tiles.forEach((t) => {
      const progress = t.state === 'warn' ? t.timer / 0.85 : t.state === 'falling' ? t.timer / 0.45 : 0;
      drawSkullTile(
        ctx,
        this.gridX + t.c * this.tileW,
        this.gridY + t.r * this.tileH,
        this.tileW,
        this.tileH,
        t.state,
        progress,
      );
    });

    this.drawSparks(ctx);
    this.actors.forEach((a) => this.drawActor(ctx, a));

    // Floating warm embers above lava
    this.embers.forEach((e) => {
      ctx.fillStyle = 'rgba(254,240,138,0.68)';
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
      ctx.fill();
    });

    end();
  }
}

// ============================================================================
// 3. TEMPLE MAZE RELICS (modeled directly on the Egyptian sandstone maze ref!)
// ============================================================================
interface WallRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export class TempleRelicsGame extends RebuiltArenaBase {
  private walls: WallRect[] = [
    // Outer temple frame walls
    { x: 140, y: 60, w: 720, h: 24 },
    { x: 140, y: 536, w: 720, h: 24 },
    { x: 140, y: 60, w: 24, h: 500 },
    { x: 836, y: 60, w: 24, h: 500 },
    // Symmetric inner extruded sandstone maze barriers
    { x: 240, y: 155, w: 120, h: 20 },
    { x: 640, y: 155, w: 120, h: 20 },
    { x: 240, y: 445, w: 120, h: 20 },
    { x: 640, y: 445, w: 120, h: 20 },
    { x: 320, y: 245, w: 20, h: 130 },
    { x: 660, y: 245, w: 20, h: 130 },
    { x: 430, y: 165, w: 140, h: 20 },
    { x: 430, y: 435, w: 140, h: 20 },
  ];
  private relic = { x: 500, y: 310, holder: -1 };
  private birds = Array.from({ length: 4 }, (_, i) => ({
    x: Math.random() * 900,
    y: 120 + i * 110,
    sp: 55 + Math.random() * 35,
  }));

  constructor(ctx: GameContext) {
    super(ctx);
    const pts = [
      { x: 200, y: 495 },
      { x: 800, y: 495 },
      { x: 800, y: 125 },
      { x: 200, y: 125 },
    ];
    this.actors.forEach((a, i) => {
      a.x = pts[i % pts.length].x;
      a.y = pts[i % pts.length].y;
    });
  }

  private collideWall(a: RebuiltActor, w: WallRect): void {
    const res = resolveCircleAABB(a.x, a.y, a.r, w);
    if (res.hit) {
      a.x = res.x;
      a.y = res.y;
    }
  }

  public update(dt: number, inputs: PlayerInputState[]): void {
    this.tickTimers(dt);
    if (this.finished) return;

    this.birds.forEach((b) => {
      b.x += b.sp * dt;
      b.y += Math.sin(this.elapsed * 2 + b.sp) * 18 * dt;
      if (b.x > 1100) b.x = -120;
    });

    this.actors.forEach((a) => {
      const inp = inputs[a.index];
      if (!inp) return;
      if (a.stun <= 0) {
        const isHolder = this.relic.holder === a.index;
        const spd = isHolder ? 205 : 248;
        a.vx += (inp.moveX * spd - a.vx) * Math.min(1, dt * 11);
        a.vy += (inp.moveY * spd - a.vy) * Math.min(1, dt * 11);
        const mag = Math.hypot(inp.moveX, inp.moveY);
        if ((inp.action1Pressed || mag > 0.92) && a.cd1 <= 0) {
          a.cd1 = 1.15;
          a.actionTimer = 0.25;
          a.vx += Math.cos(a.facing) * 250;
          a.vy += Math.sin(a.facing) * 250;
          this.ctx.audio.playDash();
          this.emitRing(a.x, a.y, '#FDE047', 12);
        }
        if (inp.action2Pressed && a.cd2 <= 0) {
          a.cd2 = 1.2;
          a.vx += Math.cos(a.facing) * 260;
          a.vy += Math.sin(a.facing) * 260;
          this.emitDust(a.x, a.y, 'rgba(254,215,170,0.6)');
        }
      }
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      this.stepActorMotion(a, dt, 'rgba(217,179,130,0.4)');
      this.walls.forEach((w) => this.collideWall(a, w));

      // Pickup loose relic
      if (this.relic.holder === -1 && Math.hypot(this.relic.x - a.x, this.relic.y - a.y) < a.r + 18) {
        this.relic.holder = a.index;
        this.burst(this.relic.x, this.relic.y, '#FFFFFF', 14, 180);
        this.ctx.audio.playCoin();
        this.setBanner(`${a.label} HAS THE RELIC!`, 1.0);
      }
    });

    // Steal relic on tackle bump
    for (let i = 0; i < this.actors.length; i++) {
      for (let j = i + 1; j < this.actors.length; j++) {
        const a = this.actors[i];
        const b = this.actors[j];
        if (Math.hypot(b.x - a.x, b.y - a.y) < a.r + b.r + 2) {
          if (this.relic.holder === a.index && b.invuln <= 0 && a.invuln <= 0) {
            this.relic.holder = b.index;
            a.invuln = 0.85;
            b.invuln = 0.8;
            a.stun = 0.45;
            this.burst(a.x, a.y, '#FDE047', 14, 220);
            this.triggerImpact({ heavy: true, x: a.x, y: a.y, col: '#FDE047', label: 'STOLEN!', hitStop: 0.045, shake: 0.55 });
            this.ctx.audio.playHeavyClash(1.1);
          } else if (this.relic.holder === b.index && a.invuln <= 0 && b.invuln <= 0) {
            this.relic.holder = a.index;
            a.invuln = 0.8;
            b.invuln = 0.85;
            b.stun = 0.45;
            this.burst(b.x, b.y, '#FDE047', 14, 220);
            this.triggerImpact({ heavy: true, x: b.x, y: b.y, col: '#FDE047', label: 'STOLEN!', hitStop: 0.045, shake: 0.55 });
            this.ctx.audio.playHeavyClash(1.1);
          }
        }
      }
    }
    this.resolveActorCollisions(145);

    if (this.relic.holder !== -1) {
      const h = this.actors.find((a) => a.index === this.relic.holder);
      if (h) {
        this.relic.x = h.x;
        this.relic.y = h.y;
        h.score += dt * 3;
      }
    }
    this.checkStandardEnd('Relic Pts');
  }

  public render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    const end = this.beginRenderFit(ctx, vw, vh, '#E3B878');

    // Warm sunlit ancient temple outer sandstone floor (bleeding edge-to-edge)
    const hallGrad = ctx.createRadialGradient(500, 310, 220, 500, 310, 980);
    hallGrad.addColorStop(0, '#F6D99F');
    hallGrad.addColorStop(0.55, '#DDA96A');
    hallGrad.addColorStop(1, '#B87A3F');
    ctx.fillStyle = hallGrad;
    ctx.fillRect(-500, -450, 2000, 1520);

    // Outer subtle temple flagstones so portrait margins look crafted, never blank void
    ctx.strokeStyle = 'rgba(35,42,50,0.22)';
    ctx.lineWidth = 2.5;
    for (let x = -400; x <= 1400; x += 84) {
      ctx.beginPath();
      ctx.moveTo(x, -400);
      ctx.lineTo(x, 1020);
      ctx.stroke();
    }
    for (let y = -400; y <= 1020; y += 84) {
      ctx.beginPath();
      ctx.moveTo(-400, y);
      ctx.lineTo(1400, y);
      ctx.stroke();
    }

    // Giant carved outer temple floor medallions left & right (like the reference!)
    const drawOuterMedallion = (mx: number, my: number, mr: number) => {
      ctx.save();
      ctx.translate(mx, my);
      ctx.strokeStyle = 'rgba(130,78,38,0.22)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(0, 0, mr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, mr * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI * 2) / 12;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * mr * 0.72, Math.sin(a) * mr * 0.72);
        ctx.lineTo(Math.cos(a) * mr, Math.sin(a) * mr);
        ctx.stroke();
      }
      ctx.restore();
    };
    drawOuterMedallion(-20, 310, 175);
    drawOuterMedallion(1020, 310, 175);

    // Subtle warm sunlit outer temple wall drop shadow
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.fillRect(130, 56, 744, 520);

    // Warm sunlit sandstone inner floor
    const floorGrad = ctx.createRadialGradient(500, 310, 36, 500, 310, 480);
    floorGrad.addColorStop(0, '#D49A62');
    floorGrad.addColorStop(0.55, '#AE7340');
    floorGrad.addColorStop(1, '#7A4A24');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(140, 60, 720, 500);

    // Smooth painterly sandstone washes (NO speckled dot noise!)
    const stonePat = getSurfaceGrainPattern(ctx, 'stone');
    if (stonePat) {
      ctx.fillStyle = stonePat;
      ctx.fillRect(140, 60, 720, 500);
    }

    // Carved floor tile grid with subtle beveled edges & small turquoise inlays
    for (let x = 164; x < 836; x += 64) {
      for (let y = 84; y < 536; y += 64) {
        const alt = ((x + y) / 64) % 2 === 0;
        ctx.fillStyle = alt ? 'rgba(255,224,180,0.06)' : 'rgba(43,24,13,0.06)';
        ctx.fillRect(x, y, 64, 64);
        ctx.strokeStyle = 'rgba(43,24,13,0.22)';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(x, y, 64, 64);
      }
    }

    // Ornate carved hieroglyphic inner border frame
    ctx.strokeStyle = 'rgba(92,48,20,0.55)';
    ctx.lineWidth = 12;
    ctx.strokeRect(172, 92, 656, 436);
    ctx.strokeStyle = 'rgba(253,224,71,0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(172, 92, 656, 436);

    // Subtle tiny sapphire/gold scarab mosaic dots at tile intersections
    [228, 356, 644, 772].forEach((tx) => {
      [148, 276, 340, 468].forEach((ty) => {
        ctx.fillStyle = 'rgba(14,165,233,0.28)';
        ctx.beginPath();
        ctx.arc(tx, ty, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(253,224,71,0.35)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      });
    });

    // Cracked dark sandstone concentric sanctuary ring in center
    ctx.fillStyle = 'rgba(66,34,15,0.55)';
    ctx.beginPath();
    ctx.arc(500, 310, 128, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6B3E1D';
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.fillStyle = 'rgba(148,88,42,0.52)';
    ctx.beginPath();
    ctx.arc(500, 310, 108, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(253,224,71,0.32)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Fractures radiating from central sanctuary
    ctx.strokeStyle = 'rgba(43,20,8,0.42)';
    ctx.lineWidth = 2.5;
    [
      [[380, 326], [348, 344], [326, 336]],
      [[620, 294], [656, 278], [682, 292]],
      [[508, 434], [496, 468], [514, 492]],
    ].forEach((pts) => {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      pts.slice(1).forEach((p) => ctx.lineTo(p[0], p[1]));
      ctx.stroke();
    });

    // Glowing golden sun orb centerpiece
    const orb = ctx.createRadialGradient(500, 260, 4, 500, 260, 38);
    orb.addColorStop(0, '#FEF9C3');
    orb.addColorStop(0.5, '#F59E0B');
    orb.addColorStop(1, 'rgba(245,158,11,0)');
    ctx.fillStyle = orb;
    ctx.beginPath();
    ctx.arc(500, 260, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FCD34D';
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(500, 260, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.ellipse(494, 254, 6, 3.5, -0.5, 0, Math.PI * 2);
    ctx.fill();

    // Twin Ornate Painted Golden Pharaoh Sarcophagi (matching the reference!)
    const drawSarcophagus = (x: number, y: number, ang: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      // Low-profile stone floor monument plinth so walking past never clips awkwardly
      drawExtrudedBlock(ctx, -20, -40, 40, 80, 5, '#B45309', '#6B3410', '#451A03', '#FCD34D');
      // Painted royal blue & gold stripes
      const bodyGrad = ctx.createLinearGradient(-15, 0, 15, 0);
      bodyGrad.addColorStop(0, '#B45309');
      bodyGrad.addColorStop(0.5, '#FDE047');
      bodyGrad.addColorStop(1, '#92400E');
      ctx.fillStyle = bodyGrad;
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-14, -32, 28, 64, 13);
      ctx.fill();
      ctx.stroke();
      // Cobalt collar stripes
      ctx.fillStyle = '#1D4ED8';
      [-24, -14, -2, 10, 22].forEach((sy) => {
        ctx.fillRect(-12, sy, 24, 4);
      });
      // Pharaoh mask headpiece
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(0, -20, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1E3A8A';
      ctx.fillRect(-10, -22, 20, 4);
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(-4, -20, 1.5, 0, Math.PI * 2);
      ctx.arc(4, -20, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    drawSarcophagus(422, 322, -0.26);
    drawSarcophagus(578, 322, 0.22);

    // Extruded beveled sandstone maze walls with carved stone joints
    this.walls.forEach((w) => {
      drawExtrudedBlock(ctx, w.x, w.y, w.w, w.h, 22, '#E5B87B', '#8F592C', '#5C3416', '#FEF08A', '#3B1E0A');
      // Subtle engraved block joints on top face
      ctx.strokeStyle = 'rgba(84,46,20,0.34)';
      ctx.lineWidth = 1.5;
      const ty = w.y - 22 * 0.42;
      if (w.w > w.h) {
        for (let bx = w.x + 32; bx < w.x + w.w - 8; bx += 32) {
          ctx.beginPath();
          ctx.moveTo(bx, ty + 2);
          ctx.lineTo(bx, ty + w.h - 2);
          ctx.stroke();
        }
      } else {
        for (let by = ty + 28; by < ty + w.h - 8; by += 28) {
          ctx.beginPath();
          ctx.moveTo(w.x + 2, by);
          ctx.lineTo(w.x + w.w - 2, by);
          ctx.stroke();
        }
      }
    });

    // Flickering Golden Fire Braziers mounted on perimeter pillars!
    const drawBrazier = (px: number, py: number, ph: number) => {
      const flick = Math.sin(this.elapsed * 16 + ph) * 3;
      // Warm amber torchlight pool
      const glow = ctx.createRadialGradient(px, py, 4, px, py, 76 + flick * 2);
      glow.addColorStop(0, 'rgba(254,240,138,0.42)');
      glow.addColorStop(0.45, 'rgba(249,115,22,0.18)');
      glow.addColorStop(1, 'rgba(249,115,22,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(px, py, 76 + flick * 2, 0, Math.PI * 2);
      ctx.fill();

      // Carved pillar cap
      ctx.fillStyle = '#5C3416';
      ctx.strokeStyle = '#291408';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(px, py, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Brass fire bowl
      ctx.fillStyle = '#B45309';
      ctx.beginPath();
      ctx.arc(px, py - 2, 12, 0, Math.PI * 2);
      ctx.fill();

      // Flickering flame core
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.arc(px, py - 3, 9 + flick * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(px - 1, py - 4, 5 + flick * 0.15, 0, Math.PI * 2);
      ctx.fill();
    };
    const braziers = [
      [152, 72],
      [848, 72],
      [152, 548],
      [848, 548],
      [152, 230],
      [152, 390],
      [848, 230],
      [848, 390],
      [380, 72],
      [620, 72],
      [380, 548],
      [620, 548],
    ];
    braziers.forEach(([bx, by], idx) => drawBrazier(bx, by, idx * 1.37));

    // Loose glowing diamond relic gem on sanctuary floor
    if (this.relic.holder === -1) {
      const bob = Math.sin(this.elapsed * 5) * 4;
      const g = ctx.createRadialGradient(this.relic.x, this.relic.y + bob, 2, this.relic.x, this.relic.y + bob, 32);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(0.45, 'rgba(253,224,71,0.82)');
      g.addColorStop(1, 'rgba(253,224,71,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(this.relic.x, this.relic.y + bob, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F8FAFC';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(this.relic.x, this.relic.y - 13 + bob);
      ctx.lineTo(this.relic.x + 12, this.relic.y + bob);
      ctx.lineTo(this.relic.x, this.relic.y + 13 + bob);
      ctx.lineTo(this.relic.x - 12, this.relic.y + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.moveTo(this.relic.x, this.relic.y - 7 + bob);
      ctx.lineTo(this.relic.x + 6, this.relic.y + bob);
      ctx.lineTo(this.relic.x, this.relic.y + 7 + bob);
      ctx.lineTo(this.relic.x - 6, this.relic.y + bob);
      ctx.closePath();
      ctx.fill();
    }

    this.drawSparks(ctx);
    this.actors.forEach((a) =>
      this.drawActor(ctx, a, {
        prop: this.relic.holder === a.index ? 'relic' : 'none',
        hasCrown: this.relic.holder === a.index,
      }),
    );

    // Ambient fluttering desert bird silhouettes crossing the sunlit temple
    ctx.fillStyle = 'rgba(18,8,2,0.52)';
    this.birds.forEach((b) => {
      const flap = Math.sin(this.elapsed * 14 + b.sp) * 6;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x - 11, b.y - 5 + flap);
      ctx.lineTo(b.x - 3, b.y + 2);
      ctx.lineTo(b.x - 11, b.y + 8 - flap);
      ctx.closePath();
      ctx.fill();
    });

    // Translucent diagonal warm sunbeams cutting across the courtyard
    ctx.save();
    ctx.fillStyle = 'rgba(254,243,199,0.065)';
    ctx.beginPath();
    ctx.moveTo(220, 60);
    ctx.lineTo(390, 60);
    ctx.lineTo(660, 560);
    ctx.lineTo(480, 560);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(560, 60);
    ctx.lineTo(650, 60);
    ctx.lineTo(860, 440);
    ctx.lineTo(780, 440);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    end();
  }
}

// ============================================================================
// 4. SUNDAE RINK (modeled directly on the ice cream bumper winter reference!)
// ============================================================================
export class IceCreamBumpersGame extends RebuiltArenaBase {
  private scoops = [
    { x: 350, y: 205, r: 62, base: '#FDE047', dark: '#CA8A04', light: '#FEF9C3', choc: false },
    { x: 280, y: 388, r: 68, base: '#38BDF8', dark: '#0284C7', light: '#BAE6FD', choc: false },
    { x: 465, y: 428, r: 72, base: '#FB7185', dark: '#BE123C', light: '#FECDD3', choc: true },
    { x: 705, y: 230, r: 50, base: '#4ADE80', dark: '#15803D', light: '#BBF7D0', choc: false },
    { x: 690, y: 405, r: 46, base: '#60A5FA', dark: '#1D4ED8', light: '#DBEAFE', choc: false },
  ];
  private cherries: { x: number; y: number }[] = [];
  private rinkL = 138;
  private rinkR = 862;
  private rinkT = 74;
  private rinkB = 548;

  constructor(ctx: GameContext) {
    super(ctx);
    for (let i = 0; i < 6; i++) this.spawnCherry();
    const sp = [
      { x: 210, y: 490 },
      { x: 790, y: 490 },
      { x: 790, y: 140 },
      { x: 210, y: 140 },
    ];
    this.actors.forEach((a, i) => {
      a.x = sp[i % sp.length].x;
      a.y = sp[i % sp.length].y;
    });
  }

  private spawnCherry(): void {
    for (let attempt = 0; attempt < 25; attempt++) {
      const x = 185 + Math.random() * 630;
      const y = 120 + Math.random() * 380;
      const blocked = this.scoops.some((sc) => Math.hypot(x - sc.x, y - sc.y) < sc.r + 24);
      if (!blocked) {
        this.cherries.push({ x, y });
        return;
      }
    }
    this.cherries.push({ x: 500, y: 140 });
  }

  public update(dt: number, inputs: PlayerInputState[]): void {
    this.tickTimers(dt);
    if (this.finished) return;

    this.actors.forEach((a) => {
      const inp = inputs[a.index];
      if (!inp) return;
      if (a.stun <= 0) {
        // Slippery glacial ice physics!
        a.vx += inp.moveX * 480 * dt;
        a.vy += inp.moveY * 480 * dt;
        a.vx *= Math.pow(0.45, dt);
        a.vy *= Math.pow(0.45, dt);
        const mag = Math.hypot(inp.moveX, inp.moveY);
        if ((inp.action1Pressed || mag > 0.94) && a.cd1 <= 0) {
          a.cd1 = 1.05;
          a.actionTimer = 0.24;
          a.vx += Math.cos(a.facing) * 260;
          a.vy += Math.sin(a.facing) * 260;
          this.ctx.audio.playDash();
          this.emitDust(a.x, a.y, 'rgba(224,242,254,0.85)');
        }
        if (inp.action2Pressed && a.cd2 <= 0) {
          a.cd2 = 0.9;
          a.vx *= 0.25;
          a.vy *= 0.25;
          this.emitRing(a.x, a.y, '#FFFFFF', 14);
        }
      }
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      this.stepActorMotion(a, dt, 'rgba(255,255,255,0.55)');

      // Bounce off rink snowbank borders
      if (a.x < this.rinkL + a.r) {
        a.x = this.rinkL + a.r;
        a.vx = Math.abs(a.vx) * 0.78;
      } else if (a.x > this.rinkR - a.r) {
        a.x = this.rinkR - a.r;
        a.vx = -Math.abs(a.vx) * 0.78;
      }
      if (a.y < this.rinkT + a.r) {
        a.y = this.rinkT + a.r;
        a.vy = Math.abs(a.vy) * 0.78;
      } else if (a.y > this.rinkB - a.r) {
        a.y = this.rinkB - a.r;
        a.vy = -Math.abs(a.vy) * 0.78;
      }

      // Bouncy glossy ice-cream scoops!
      this.scoops.forEach((sc) => {
        const dx = a.x - sc.x;
        const dy = a.y - sc.y;
        const d = Math.hypot(dx, dy);
        const minD = a.r + sc.r;
        if (d > 0.01 && d < minD) {
          const nx = dx / d;
          const ny = dy / d;
          a.x = sc.x + nx * minD;
          a.y = sc.y + ny * minD;
          const sp = Math.max(275, Math.hypot(a.vx, a.vy) * 1.22);
          a.vx = nx * sp;
          a.vy = ny * sp;
          this.shake = Math.max(this.shake, 0.28);
          this.burst(sc.x + nx * sc.r, sc.y + ny * sc.r, sc.light, 10, 190);
          this.emitRing(sc.x + nx * sc.r, sc.y + ny * sc.r, sc.base, 12);
          this.ctx.audio.playHeavyClash(0.78);
        }
      });

      // Collect falling glossy cherries!
      for (let i = this.cherries.length - 1; i >= 0; i--) {
        const ch = this.cherries[i];
        if (Math.hypot(a.x - ch.x, a.y - ch.y) < a.r + 16) {
          this.cherries.splice(i, 1);
          a.score += 1;
          this.burst(ch.x, ch.y, '#FB7185', 10, 170);
          this.popText(ch.x, ch.y - 16, '+1', '#FECDD3', 0.55);
          this.ctx.audio.playCoin();
          this.spawnCherry();
        }
      }
    });

    this.resolveActorCollisions(255, { dashMult: 2.0 });
    this.checkStandardEnd('Cherries');
  }

  public render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    const end = this.beginRenderFit(ctx, vw, vh, '#BAE6FD');

    // Outer winter snowdrift background
    const snowBg = ctx.createRadialGradient(500, 310, 160, 500, 310, 820);
    snowBg.addColorStop(0, '#F0F9FF');
    snowBg.addColorStop(1, '#7DD3FC');
    ctx.fillStyle = snowBg;
    ctx.fillRect(-400, -300, 1800, 1220);

    // Thick snowy rim walls around rink
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(this.rinkL - 18, this.rinkT - 18, this.rinkR - this.rinkL + 36, this.rinkB - this.rinkT + 36, 32);
    ctx.fill();
    ctx.stroke();

    // Glossy cyan glacial ice rink floor with diagonal shine streaks
    const iceGrad = ctx.createLinearGradient(this.rinkL, this.rinkT, this.rinkR, this.rinkB);
    iceGrad.addColorStop(0, '#0EA5E9');
    iceGrad.addColorStop(0.5, '#38BDF8');
    iceGrad.addColorStop(1, '#0284C7');
    ctx.fillStyle = iceGrad;
    ctx.beginPath();
    ctx.roundRect(this.rinkL, this.rinkT, this.rinkR - this.rinkL, this.rinkB - this.rinkT, 22);
    ctx.fill();

    // Diagonal specular ice reflection bands
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(this.rinkL, this.rinkT, this.rinkR - this.rinkL, this.rinkB - this.rinkT, 22);
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.transform(1, 0, -0.42, 1, 0, 0);
    ctx.fillRect(360, 0, 90, 620);
    ctx.fillRect(580, 0, 50, 620);
    ctx.fillRect(780, 0, 110, 620);
    ctx.restore();

    // Outer winter pine trees & bobbing penguin spectators!
    drawPineTree(ctx, 56, 130, 44);
    drawPineTree(ctx, 64, 485, 48);
    drawPineTree(ctx, 944, 150, 42);
    drawPineTree(ctx, 940, 470, 46);
    drawPenguinSpectator(ctx, 916, 312, this.elapsed, 0.2);
    drawPenguinSpectator(ctx, 84, 305, this.elapsed, 1.9);

    // Glossy 3D ice cream scoop bumpers
    this.scoops.forEach((sc) =>
      drawIceCreamScoop(ctx, sc.x, sc.y, sc.r, sc.base, sc.dark, sc.light, sc.choc),
    );

    // Glossy red cherry pickups
    this.cherries.forEach((ch) => {
      const bob = Math.sin(this.elapsed * 5 + ch.x) * 3;
      ctx.fillStyle = 'rgba(12,74,110,0.32)';
      ctx.beginPath();
      ctx.ellipse(ch.x + 2, ch.y + 8, 9, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#16A34A';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(ch.x, ch.y - 6 + bob);
      ctx.quadraticCurveTo(ch.x + 6, ch.y - 18 + bob, ch.x + 12, ch.y - 13 + bob);
      ctx.stroke();
      ctx.fillStyle = '#E11D48';
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ch.x, ch.y + bob, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.arc(ch.x - 3, ch.y - 3 + bob, 3, 0, Math.PI * 2);
      ctx.fill();
    });

    this.drawSparks(ctx);
    // All stickmen wear cute fluffy winter bobble hats on Sundae Rink!
    this.actors.forEach((a) => this.drawActor(ctx, a, { winterHat: true }));
    end();
  }
}
