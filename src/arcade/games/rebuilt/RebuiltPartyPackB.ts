import { GameContext } from '../../engine/gameInterface';
import { PlayerInputState } from '../../types';
import { RebuiltArenaBase } from './RebuiltArenaBase';

/* ============================================================================
 * 6. ROOFTOP EXPRESS — Speeding canyon boxcars with overhead gantry bars!
 * ============================================================================ */
export class RooftopExpressGame extends RebuiltArenaBase {
  private gantries: { x: number; warn: boolean }[] = [];
  private sacks: { x: number; y: number }[] = [];
  private spawnT = 2.1;
  private railOffset = 0;

  constructor(ctx: GameContext) {
    super(ctx);
    const spots = [
      { x: 280, y: 385 },
      { x: 680, y: 385 },
      { x: 680, y: 255 },
      { x: 280, y: 255 },
    ];
    this.actors.forEach((a, i) => {
      a.x = spots[i % 4].x;
      a.y = spots[i % 4].y;
    });
    this.sacks = [
      { x: 420, y: 270 },
      { x: 640, y: 370 },
    ];
    this.setBanner('JUMP THE GANTRY BARS · GRAB GOLD!');
  }

  update(dt: number, inputs: PlayerInputState[]): void {
    this.tickTimers(dt);
    if (this.finished) return;

    this.railOffset = (this.railOffset + dt * 420) % 80;
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnT = 2.5 + Math.random() * 1.1;
      this.gantries.push({ x: 1120, warn: true });
    }

    for (let i = this.gantries.length - 1; i >= 0; i--) {
      this.gantries[i].x -= dt * 390;
      if (this.gantries[i].x < -60) this.gantries.splice(i, 1);
    }

    this.actors.forEach((a) => {
      if (!a.alive) return;
      const inp = inputs[a.index] ?? { moveX: 0, moveY: 0, action1Held: false, action1Pressed: false, action2Held: false, action2Pressed: false };
      if (Math.hypot(inp.moveX, inp.moveY) > 0.1) a.facing = Math.atan2(inp.moveY, inp.moveX);
      a.vx += inp.moveX * 820 * dt;
      a.vy += inp.moveY * 820 * dt;
      if (inp.action2Pressed && a.z <= 1 && a.cd2 <= 0) {
        a.cd2 = 0.55;
        a.vz = 380;
        this.ctx.audio.playJump();
      }
      if (inp.action1Pressed && a.cd1 <= 0) {
        a.cd1 = 0.65;
        a.vx += Math.cos(a.facing) * 320;
        a.vy += Math.sin(a.facing) * 320;
        this.ctx.audio.playDash();
      }
      a.vz -= 1040 * dt;
      a.z = Math.max(0, a.z + a.vz * dt);
      if (a.z === 0 && a.vz < 0) a.vz = 0;

      a.vx *= Math.pow(0.08, dt);
      a.vy *= Math.pow(0.08, dt);
      a.x = Math.max(85, Math.min(915, a.x + a.vx * dt));
      a.y = Math.max(175, Math.min(465, a.y + a.vy * dt));

      // Gantry hit check
      if (a.z < 30 && a.invuln <= 0) {
        if (this.gantries.some((g) => Math.abs(g.x - a.x) < 22)) {
          a.hp -= 25;
          a.invuln = 1.0;
          a.vx -= 260;
          this.shake = 0.6;
          this.ctx.audio.playHit();
          this.burst(a.x, a.y, '#EF4444', 12, 220);
          if (a.hp <= 0) a.alive = false;
        }
      }

      // Gold sacks
      this.sacks.forEach((s) => {
        if (Math.hypot(a.x - s.x, a.y - s.y) < 38) {
          a.score += 3;
          this.ctx.audio.playCoin();
          this.burst(s.x, s.y, '#FDE047', 10, 180);
          s.x = 180 + Math.random() * 640;
          s.y = 205 + Math.random() * 230;
        }
      });
    });

    this.checkStandardEnd('Gold');
  }

  render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    const end = this.beginRenderFit(ctx, vw, vh);
    // Red canyon desert
    ctx.fillStyle = '#9A3412';
    ctx.fillRect(0, 0, this.worldWidth, this.worldHeight);
    ctx.fillStyle = '#7C2D12';
    for (let x = -this.railOffset; x < this.worldWidth; x += 80) {
      ctx.fillRect(x, 0, 24, 155);
      ctx.fillRect(x, 485, 24, 155);
    }

    // Boxcar roof
    ctx.fillStyle = '#D97706';
    ctx.strokeStyle = '#090D14';
    ctx.lineWidth = 6;
    ctx.fillRect(60, 155, 880, 330);
    ctx.strokeRect(60, 155, 880, 330);
    ctx.fillStyle = '#B45309';
    ctx.fillRect(350, 155, 18, 330);
    ctx.fillRect(650, 155, 18, 330);

    // Gold sacks
    this.sacks.forEach((s) => {
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#090D14';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    this.actors.forEach((a) => this.drawActor(ctx, a));

    // Gantry warning bars
    this.gantries.forEach((g) => {
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#090D14';
      ctx.lineWidth = 4;
      ctx.fillRect(g.x - 16, 130, 32, 380);
      ctx.strokeRect(g.x - 16, 130, 32, 380);
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(g.x - 6, 130, 12, 380);
    });
    this.drawSparks(ctx);
    end();
  }
}

/* ============================================================================
 * 7. MIRROR PRISM — Rotating angled mirrors ricochet every laser bolt!
 * ============================================================================ */
export class MirrorPrismGame extends RebuiltArenaBase {
  private bolts: { x: number; y: number; vx: number; vy: number; owner: number; bounces: number; life: number }[] = [];
  private mirrors = [
    { x: 500, y: 320, len: 120, ang: 0.6 },
    { x: 260, y: 210, len: 95, ang: -0.5 },
    { x: 740, y: 210, len: 95, ang: 0.5 },
    { x: 260, y: 430, len: 95, ang: 0.5 },
    { x: 740, y: 430, len: 95, ang: -0.5 },
  ];

  constructor(ctx: GameContext) {
    super(ctx);
    this.setBanner('BOUNCE OFF MIRRORS FOR +2 TRICK HITS!');
  }

  update(dt: number, inputs: PlayerInputState[]): void {
    this.tickTimers(dt);
    if (this.finished) return;

    this.mirrors.forEach((m, i) => {
      m.ang += (i === 0 ? 0.5 : i % 2 === 0 ? 0.25 : -0.25) * dt;
    });

    this.actors.forEach((a) => {
      if (!a.alive) return;
      const inp = inputs[a.index] ?? { moveX: 0, moveY: 0, action1Held: false, action1Pressed: false, action2Held: false, action2Pressed: false };
      if (Math.hypot(inp.moveX, inp.moveY) > 0.1) a.facing = Math.atan2(inp.moveY, inp.moveX);
      a.vx += inp.moveX * 820 * dt;
      a.vy += inp.moveY * 820 * dt;
      if (inp.action2Pressed && a.cd2 <= 0) {
        a.cd2 = 1.0;
        a.invuln = 0.45;
        a.vx += Math.cos(a.facing) * 480;
        a.vy += Math.sin(a.facing) * 480;
        this.ctx.audio.playDash();
      }
      if (inp.action1Pressed && a.cd1 <= 0) {
        a.cd1 = 0.48;
        this.bolts.push({
          x: a.x + Math.cos(a.facing) * 28,
          y: a.y + Math.sin(a.facing) * 28,
          vx: Math.cos(a.facing) * 620,
          vy: Math.sin(a.facing) * 620,
          owner: a.index,
          bounces: 0,
          life: 2.2,
        });
        this.ctx.audio.playLaser();
      }
      a.vx *= Math.pow(0.08, dt);
      a.vy *= Math.pow(0.08, dt);
      a.x = Math.max(44, Math.min(this.worldWidth - 44, a.x + a.vx * dt));
      a.y = Math.max(44, Math.min(this.worldHeight - 44, a.y + a.vy * dt));
    });

    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.life -= dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (b.x < 16 || b.x > this.worldWidth - 16) {
        b.vx *= -1;
        b.bounces += 1;
      }
      if (b.y < 16 || b.y > this.worldHeight - 16) {
        b.vy *= -1;
        b.bounces += 1;
      }

      // Mirror reflections
      this.mirrors.forEach((m) => {
        const cx = Math.cos(m.ang);
        const sy = Math.sin(m.ang);
        const dx = b.x - m.x;
        const dy = b.y - m.y;
        const proj = dx * cx + dy * sy;
        const perp = -dx * sy + dy * cx;
        if (Math.abs(proj) < m.len * 0.5 && Math.abs(perp) < 12) {
          const nx = -sy;
          const ny = cx;
          const dot = b.vx * nx + b.vy * ny;
          b.vx -= 2 * dot * nx;
          b.vy -= 2 * dot * ny;
          b.bounces += 1;
          this.burst(b.x, b.y, '#38BDF8', 5, 140);
        }
      });

      const hit = this.actors.find(
        (a) => a.alive && a.invuln <= 0 && a.index !== b.owner && Math.hypot(a.x - b.x, a.y - b.y) < a.r + 7,
      );
      if (hit) {
        const shooter = this.actors.find((a) => a.index === b.owner);
        const pts = b.bounces > 0 ? 2 : 1;
        if (shooter) shooter.score += pts;
        hit.hp = Math.max(0, hit.hp - 18);
        hit.invuln = 0.6;
        this.bolts.splice(i, 1);
        this.ctx.audio.playHit();
        this.burst(hit.x, hit.y, '#38BDF8', 12, 210);
        if (hit.hp <= 0) hit.alive = false;
        continue;
      }
      if (b.life <= 0) this.bolts.splice(i, 1);
    }

    this.checkStandardEnd('Hits');
  }

  render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    const end = this.beginRenderFit(ctx, vw, vh);
    ctx.fillStyle = '#082F49';
    ctx.fillRect(0, 0, this.worldWidth, this.worldHeight);
    ctx.strokeStyle = 'rgba(56,189,248,0.18)';
    ctx.lineWidth = 2;
    for (let x = 0; x <= this.worldWidth; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.worldHeight);
      ctx.stroke();
    }

    this.mirrors.forEach((m) => {
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.rotate(m.ang);
      ctx.fillStyle = '#BAE6FD';
      ctx.strokeStyle = '#0284C7';
      ctx.lineWidth = 4;
      ctx.fillRect(-m.len / 2, -6, m.len, 12);
      ctx.strokeRect(-m.len / 2, -6, m.len, 12);
      ctx.restore();
    });

    this.bolts.forEach((b) => {
      ctx.fillStyle = b.bounces > 0 ? '#FDE047' : '#38BDF8';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 7, 0, Math.PI * 2);
      ctx.fill();
    });

    this.actors.forEach((a) => this.drawActor(ctx, a));
    this.drawSparks(ctx);
    end();
  }
}

/* ============================================================================
 * 8. TIDAL FORTRESS — Scoop beach shells & hide behind forts from rolling surf!
 * ============================================================================ */
export class TidalFortressGame extends RebuiltArenaBase {
  private waveX = -100;
  private waveActive = false;
  private waveTimer = 5.5;
  private shells: { x: number; y: number }[] = [];
  private forts: { x: number; y: number; r: number }[] = [
    { x: 240, y: 185, r: 58 },
    { x: 760, y: 185, r: 58 },
    { x: 240, y: 455, r: 58 },
    { x: 760, y: 455, r: 58 },
  ];

  constructor(ctx: GameContext) {
    super(ctx);
    for (let i = 0; i < 6; i++) {
      this.shells.push({ x: 220 + Math.random() * 560, y: 110 + Math.random() * 420 });
    }
    this.setBanner('GRAB SHELLS · HIDE IN FORTS ON WAVE!');
  }

  update(dt: number, inputs: PlayerInputState[]): void {
    this.tickTimers(dt);
    if (this.finished) return;

    this.waveTimer -= dt;
    if (!this.waveActive && this.waveTimer <= 0) {
      this.waveActive = true;
      this.waveX = -60;
      this.setBanner('TSUNAMI WAVE! STAND IN A FORT!');
      this.ctx.audio.playGravityFlip();
    }
    if (this.waveActive) {
      this.waveX += dt * 440;
      if (this.waveX > this.worldWidth + 120) {
        this.waveActive = false;
        this.waveTimer = 5.2;
      }
    }

    this.actors.forEach((a) => {
      if (!a.alive) return;
      const inp = inputs[a.index] ?? { moveX: 0, moveY: 0, action1Held: false, action1Pressed: false, action2Held: false, action2Pressed: false };
      if (Math.hypot(inp.moveX, inp.moveY) > 0.1) a.facing = Math.atan2(inp.moveY, inp.moveX);
      a.vx += inp.moveX * 820 * dt;
      a.vy += inp.moveY * 820 * dt;
      if (inp.action2Pressed && a.cd2 <= 0) {
        a.cd2 = 0.7;
        a.vx += Math.cos(a.facing) * 400;
        a.vy += Math.sin(a.facing) * 400;
        this.ctx.audio.playDash();
      }
      a.vx *= Math.pow(0.08, dt);
      a.vy *= Math.pow(0.08, dt);
      a.x = Math.max(44, Math.min(this.worldWidth - 44, a.x + a.vx * dt));
      a.y = Math.max(44, Math.min(this.worldHeight - 44, a.y + a.vy * dt));

      if (this.waveActive && Math.abs(a.x - this.waveX) < 38) {
        const sheltered = this.forts.some((f) => Math.hypot(a.x - f.x, a.y - f.y) < f.r);
        if (!sheltered && a.invuln <= 0) {
          a.vx += 420;
          a.hp = Math.max(0, a.hp - 22);
          a.invuln = 0.75;
          this.ctx.audio.playHit();
          if (a.hp <= 0) a.alive = false;
        }
      }

      this.shells.forEach((sh) => {
        if (Math.hypot(a.x - sh.x, a.y - sh.y) < 36) {
          a.score += 2;
          this.ctx.audio.playCoin();
          sh.x = 180 + Math.random() * 640;
          sh.y = 100 + Math.random() * 440;
        }
      });
    });

    this.checkStandardEnd('Shells');
  }

  render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    const end = this.beginRenderFit(ctx, vw, vh);
    ctx.fillStyle = '#FDE68A';
    ctx.fillRect(0, 0, this.worldWidth, this.worldHeight);
    ctx.fillStyle = '#0EA5E9';
    ctx.fillRect(0, 0, 110, this.worldHeight);

    this.forts.forEach((f) => {
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = '#D97706';
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#92400E';
      ctx.stroke();
    });

    this.shells.forEach((sh) => {
      ctx.fillStyle = '#FB7185';
      ctx.strokeStyle = '#090D14';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(sh.x, sh.y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    this.actors.forEach((a) => this.drawActor(ctx, a));

    if (this.waveActive) {
      ctx.fillStyle = 'rgba(56,189,248,0.82)';
      ctx.fillRect(this.waveX - 38, 0, 76, this.worldHeight);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(this.waveX + 26, 0, 12, this.worldHeight);
    }
    this.drawSparks(ctx);
    end();
  }
}

/* ============================================================================
 * 9. DOMINO QUAKE — Chain-reaction falling marble domino slabs!
 * ============================================================================ */
export class DominoQuakeGame extends RebuiltArenaBase {
  private slabs: { x: number; y: number; fallen: boolean; dirX: number; timer: number }[] = [];

  constructor(ctx: GameContext) {
    super(ctx);
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 8; c++) {
        this.slabs.push({ x: 200 + c * 85, y: 170 + r * 150, fallen: false, dirX: 1, timer: 0 });
      }
    }
    this.setBanner('SLAM DOMINOES TO START CHAINS!');
  }

  update(dt: number, inputs: PlayerInputState[]): void {
    this.tickTimers(dt);
    if (this.finished) return;

    // Chain propagation
    this.slabs.forEach((s) => {
      if (s.fallen && s.timer > 0) {
        s.timer -= dt;
        if (s.timer <= 0) {
          this.slabs.forEach((n) => {
            if (!n.fallen && Math.abs(n.y - s.y) < 30 && Math.abs(n.x - (s.x + s.dirX * 85)) < 25) {
              n.fallen = true;
              n.dirX = s.dirX;
              n.timer = 0.24;
              this.ctx.audio.playWoodTap();
              this.actors.forEach((a) => {
                if (a.alive && a.invuln <= 0 && Math.hypot(a.x - n.x, a.y - n.y) < 42) {
                  a.stun = 0.55;
                  a.hp = Math.max(0, a.hp - 14);
                  a.invuln = 0.6;
                  if (a.hp <= 0) a.alive = false;
                }
              });
            }
          });
        }
      }
    });

    if (this.slabs.every((s) => s.fallen)) {
      this.slabs.forEach((s) => {
        s.fallen = false;
        s.timer = 0;
      });
    }

    this.actors.forEach((a) => {
      if (!a.alive) return;
      const inp = inputs[a.index] ?? { moveX: 0, moveY: 0, action1Held: false, action1Pressed: false, action2Held: false, action2Pressed: false };
      if (Math.hypot(inp.moveX, inp.moveY) > 0.1) a.facing = Math.atan2(inp.moveY, inp.moveX);
      if (a.stun <= 0) {
        a.vx += inp.moveX * 840 * dt;
        a.vy += inp.moveY * 840 * dt;
      }
      if (inp.action2Pressed && a.cd2 <= 0) {
        a.cd2 = 0.7;
        a.invuln = 0.4;
        a.vx += Math.cos(a.facing) * 440;
        a.vy += Math.sin(a.facing) * 440;
        this.ctx.audio.playDash();
      }
      if (inp.action1Pressed && a.cd1 <= 0) {
        a.cd1 = 0.55;
        const near = this.slabs.find((s) => !s.fallen && Math.hypot(a.x - s.x, a.y - s.y) < 75);
        if (near) {
          near.fallen = true;
          near.dirX = Math.cos(a.facing) >= 0 ? 1 : -1;
          near.timer = 0.22;
          a.score += 3;
          this.ctx.audio.playHit();
          this.shake = 0.4;
          this.burst(near.x, near.y, '#C084FC', 10, 180);
        }
      }
      a.vx *= Math.pow(0.08, dt);
      a.vy *= Math.pow(0.08, dt);
      a.x = Math.max(44, Math.min(this.worldWidth - 44, a.x + a.vx * dt));
      a.y = Math.max(44, Math.min(this.worldHeight - 44, a.y + a.vy * dt));
    });

    this.checkStandardEnd('Topples');
  }

  render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    const end = this.beginRenderFit(ctx, vw, vh);
    ctx.fillStyle = '#2E1065';
    ctx.fillRect(0, 0, this.worldWidth, this.worldHeight);
    this.slabs.forEach((s) => {
      ctx.fillStyle = s.fallen ? '#6D28D9' : '#F8FAFC';
      ctx.strokeStyle = '#090D14';
      ctx.lineWidth = 3;
      ctx.beginPath();
      if (s.fallen) {
        ctx.roundRect(s.x - 28, s.y - 11, 56, 22, 4);
      } else {
        ctx.roundRect(s.x - 10, s.y - 28, 20, 56, 4);
      }
      ctx.fill();
      ctx.stroke();
    });
    this.actors.forEach((a) => this.drawActor(ctx, a));
    this.drawSparks(ctx);
    end();
  }
}

/* ============================================================================
 * 10. TETHER ORBIT — Plasma bungee cords linked to central asteroid core!
 * ============================================================================ */
export class TetherOrbitGame extends RebuiltArenaBase {
  private orbs: { x: number; y: number }[] = [];

  constructor(ctx: GameContext) {
    super(ctx);
    this.orbs = [
      { x: 500, y: 120 },
      { x: 500, y: 520 },
      { x: 260, y: 320 },
      { x: 740, y: 320 },
    ];
    this.setBanner('SNAP-SWING INTO RIVALS!');
  }

  update(dt: number, inputs: PlayerInputState[]): void {
    this.tickTimers(dt);
    if (this.finished) return;

    const cx = 500;
    const cy = 320;
    const maxLen = 225;

    this.actors.forEach((a) => {
      if (!a.alive) return;
      const inp = inputs[a.index] ?? { moveX: 0, moveY: 0, action1Held: false, action1Pressed: false, action2Held: false, action2Pressed: false };
      if (Math.hypot(inp.moveX, inp.moveY) > 0.1) a.facing = Math.atan2(inp.moveY, inp.moveX);
      a.vx += inp.moveX * 880 * dt;
      a.vy += inp.moveY * 880 * dt;

      if (inp.action1Pressed && a.cd1 <= 0) {
        a.cd1 = 0.75;
        a.vx += Math.cos(a.facing) * 520;
        a.vy += Math.sin(a.facing) * 520;
        this.ctx.audio.playDash();
      }

      // Elastic tether constraint to central core
      const dx = a.x - cx;
      const dy = a.y - cy;
      const d = Math.hypot(dx, dy);
      if (d > maxLen && d > 0.1) {
        const nx = dx / d;
        const ny = dy / d;
        const pull = (d - maxLen) * 11;
        a.vx -= nx * pull * dt * 6;
        a.vy -= ny * pull * dt * 6;
      }

      a.vx *= Math.pow(0.16, dt);
      a.vy *= Math.pow(0.16, dt);
      a.x += a.vx * dt;
      a.y += a.vy * dt;

      this.orbs.forEach((o) => {
        if (Math.hypot(a.x - o.x, a.y - o.y) < 34) {
          a.score += 2;
          this.ctx.audio.playCoin();
          const ang = Math.random() * Math.PI * 2;
          o.x = cx + Math.cos(ang) * 185;
          o.y = cy + Math.sin(ang) * 165;
        }
      });
    });

    for (let i = 0; i < this.actors.length; i++) {
      for (let j = i + 1; j < this.actors.length; j++) {
        const a = this.actors[i];
        const b = this.actors[j];
        if (!a.alive || !b.alive) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d < a.r + b.r && d > 0.1) {
          const sa = Math.hypot(a.vx, a.vy);
          const sb = Math.hypot(b.vx, b.vy);
          const winner = sa >= sb ? a : b;
          winner.score += 1;
          const nx = dx / d;
          const ny = dy / d;
          a.vx -= nx * 360;
          a.vy -= ny * 360;
          b.vx += nx * 360;
          b.vy += ny * 360;
          this.ctx.audio.playHit();
          this.burst((a.x + b.x) / 2, (a.y + b.y) / 2, '#4ADE80', 10, 220);
        }
      }
    }

    this.checkStandardEnd('Impacts');
  }

  render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    const end = this.beginRenderFit(ctx, vw, vh);
    ctx.fillStyle = '#052E16';
    ctx.fillRect(0, 0, this.worldWidth, this.worldHeight);
    ctx.strokeStyle = 'rgba(74,222,128,0.22)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(500, 320, 225, 0, Math.PI * 2);
    ctx.stroke();

    // Tethers
    this.actors.forEach((a) => {
      if (!a.alive) return;
      ctx.strokeStyle = a.hex;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(500, 320);
      ctx.lineTo(a.x, a.y);
      ctx.stroke();
    });

    // Core asteroid
    ctx.fillStyle = '#14532D';
    ctx.strokeStyle = '#4ADE80';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(500, 320, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    this.orbs.forEach((o) => {
      ctx.fillStyle = '#22D3EE';
      ctx.beginPath();
      ctx.arc(o.x, o.y, 12, 0, Math.PI * 2);
      ctx.fill();
    });

    this.actors.forEach((a) => this.drawActor(ctx, a));
    this.drawSparks(ctx);
    end();
  }
}
