import { GameContext } from '../../engine/gameInterface';
import { PlayerInputState } from '../../types';
import { RebuiltArenaBase } from './RebuiltArenaBase';

/* ============================================================================
 * 1. CLOCKWORK GEARS — Battle atop 4 counter-rotating brass watch gears!
 * ============================================================================ */
export class ClockworkGearsGame extends RebuiltArenaBase {
  private gears = [
    { x: 350, y: 420, r: 135, dir: -1, teeth: 12, ang: 0.4 },
    { x: 650, y: 420, r: 135, dir: 1, teeth: 12, ang: 0.1 },
    { x: 650, y: 245, r: 145, dir: -1, teeth: 14, ang: 0.22 },
    { x: 350, y: 245, r: 145, dir: 1, teeth: 14, ang: 0 },
  ];
  private keys: { x: number; y: number; life: number }[] = [];
  private reverseTimer = 9;
  private speedMult = 1;
  private keySpawnT = 1.6;

  constructor(ctx: GameContext) {
    super(ctx);
    this.actors.forEach((a, i) => {
      const g = this.gears[i % 4];
      a.x = g.x;
      a.y = g.y;
    });
    this.setBanner('RIDE THE GEARS · GRAB KEYS!');
  }

  update(dt: number, inputs: PlayerInputState[]): void {
    this.tickTimers(dt);
    if (this.finished) return;

    this.reverseTimer -= dt;
    if (this.reverseTimer <= 0) {
      this.reverseTimer = 7.5;
      this.gears.forEach((g) => (g.dir *= -1));
      this.speedMult = Math.min(1.85, this.speedMult + 0.18);
      this.setBanner('GEARS REVERSED! OVERDRIVE!', 1.3);
      this.ctx.audio.playGravityFlip();
      this.shake = 0.5;
    }

    this.gears.forEach((g) => (g.ang += g.dir * dt * 0.65 * this.speedMult));

    this.keySpawnT -= dt;
    if (this.keySpawnT <= 0 && this.keys.length < 4) {
      this.keySpawnT = 2.6;
      const g = this.gears[Math.floor(Math.random() * this.gears.length)];
      const a = Math.random() * Math.PI * 2;
      this.keys.push({ x: g.x + Math.cos(a) * 65, y: g.y + Math.sin(a) * 65, life: 10 });
    }

    this.actors.forEach((a) => {
      if (!a.alive) return;
      const inp = inputs[a.index] ?? { moveX: 0, moveY: 0, action1Held: false, action1Pressed: false, action2Held: false, action2Pressed: false };
      if (Math.hypot(inp.moveX, inp.moveY) > 0.1) a.facing = Math.atan2(inp.moveY, inp.moveX);

      // Stand on gear rotation carry
      const gear = this.gears.find((g) => Math.hypot(a.x - g.x, a.y - g.y) <= g.r + 14);
      if (gear && a.z <= 1) {
        const dx = a.x - gear.x;
        const dy = a.y - gear.y;
        const w = gear.dir * 0.65 * this.speedMult;
        a.x += -dy * w * dt;
        a.y += dx * w * dt;
      }

      if (a.stun <= 0) {
        a.vx += inp.moveX * 820 * dt;
        a.vy += inp.moveY * 820 * dt;
      }
      if (inp.action1Pressed && a.cd1 <= 0) {
        a.cd1 = 0.7;
        a.vx += Math.cos(a.facing) * 380;
        a.vy += Math.sin(a.facing) * 380;
        this.ctx.audio.playDash();
        this.burst(a.x, a.y, '#FDE047', 6, 150);
      }
      if (inp.action2Pressed && a.cd2 <= 0 && a.z <= 1) {
        a.cd2 = 0.85;
        a.vz = 320;
        this.ctx.audio.playJump();
      }

      a.vz -= 980 * dt;
      a.z = Math.max(0, a.z + a.vz * dt);
      if (a.z === 0 && a.vz < 0) a.vz = 0;

      a.vx *= Math.pow(0.06, dt);
      a.vy *= Math.pow(0.06, dt);
      a.x += a.vx * dt;
      a.y += a.vy * dt;

      // Void check if not jumping
      if (a.z <= 2 && !this.gears.some((g) => Math.hypot(a.x - g.x, a.y - g.y) <= g.r + 16)) {
        a.alive = false;
        this.ctx.audio.playEliminate();
        this.burst(a.x, a.y, a.hex, 18, 260);
        this.shake = 0.7;
      }
    });

    // Player collisions / shove
    for (let i = 0; i < this.actors.length; i++) {
      for (let j = i + 1; j < this.actors.length; j++) {
        const a = this.actors[i];
        const b = this.actors[j];
        if (!a.alive || !b.alive) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d < a.r + b.r && d > 0.1) {
          const nx = dx / d;
          const ny = dy / d;
          const push = 280;
          a.vx -= nx * push;
          a.vy -= ny * push;
          b.vx += nx * push;
          b.vy += ny * push;
          this.ctx.audio.playHit();
          this.burst((a.x + b.x) / 2, (a.y + b.y) / 2, '#FACC15', 6, 160);
        }
      }
    }

    // Collect keys
    for (let i = this.keys.length - 1; i >= 0; i--) {
      const k = this.keys[i];
      k.life -= dt;
      const taker = this.actors.find((a) => a.alive && Math.hypot(a.x - k.x, a.y - k.y) < 34);
      if (taker) {
        taker.score += 2;
        this.keys.splice(i, 1);
        this.ctx.audio.playCoin();
        this.burst(k.x, k.y, '#FDE047', 12, 180);
      } else if (k.life <= 0) {
        this.keys.splice(i, 1);
      }
    }

    this.checkStandardEnd('Keys');
  }

  render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    const end = this.beginRenderFit(ctx, vw, vh);
    const bg = ctx.createRadialGradient(500, 320, 60, 500, 320, 560);
    bg.addColorStop(0, '#2C2214');
    bg.addColorStop(1, '#0F0C08');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, this.worldWidth, this.worldHeight);

    // Draw brass gears
    this.gears.forEach((g) => {
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(g.ang);
      ctx.fillStyle = '#92400E';
      ctx.strokeStyle = '#090D14';
      ctx.lineWidth = 4;
      for (let t = 0; t < g.teeth; t++) {
        ctx.save();
        ctx.rotate((t * Math.PI * 2) / g.teeth);
        ctx.fillRect(g.r - 8, -14, 24, 28);
        ctx.strokeRect(g.r - 8, -14, 24, 28);
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(0, 0, g.r, 0, Math.PI * 2);
      ctx.fillStyle = '#D97706';
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, g.r * 0.72, 0, Math.PI * 2);
      ctx.fillStyle = '#B45309';
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fillStyle = '#FDE68A';
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });

    // Winding Keys
    this.keys.forEach((k) => {
      ctx.fillStyle = '#FDE047';
      ctx.strokeStyle = '#090D14';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(k.x, k.y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    this.actors.forEach((a) => this.drawActor(ctx, a));
    this.drawSparks(ctx);
    end();
  }
}

/* ============================================================================
 * 2. ABYSS ESCAPE — Flooding submarine with dry bulkhead hatches & air bubbles!
 * ============================================================================ */
export class AbyssEscapeGame extends RebuiltArenaBase {
  private hatches: { x: number; y: number; r: number; safe: boolean }[] = [];
  private bubbles: { x: number; y: number }[] = [];
  private floodState: 'calm' | 'warn' | 'flood' = 'calm';
  private phaseT = 4.5;

  constructor(ctx: GameContext) {
    super(ctx);
    this.pickHatches();
    this.setBanner('GET TO LIT HATCHES BEFORE FLOOD!');
  }

  private pickHatches(): void {
    this.hatches = [
      { x: 250, y: 200, r: 78, safe: true },
      { x: 750, y: 200, r: 78, safe: false },
      { x: 500, y: 320, r: 84, safe: true },
      { x: 250, y: 440, r: 78, safe: false },
      { x: 750, y: 440, r: 78, safe: true },
    ].map((h) => ({ ...h, safe: Math.random() < 0.6 }));
    if (!this.hatches.some((h) => h.safe)) this.hatches[2].safe = true;
  }

  update(dt: number, inputs: PlayerInputState[]): void {
    this.tickTimers(dt);
    if (this.finished) return;

    this.phaseT -= dt;
    if (this.phaseT <= 0) {
      if (this.floodState === 'calm') {
        this.floodState = 'warn';
        this.phaseT = 2.6;
        this.setBanner('SURGE WARNING! STAND ON CYAN HATCHES!');
        this.ctx.audio.playGravityFlip();
      } else if (this.floodState === 'warn') {
        this.floodState = 'flood';
        this.phaseT = 3.2;
        this.setBanner('COMPARTMENT FLOODED!');
        this.ctx.audio.playExplosion();
        this.shake = 0.65;
      } else {
        this.floodState = 'calm';
        this.phaseT = 4.2;
        this.pickHatches();
        this.actors.forEach((a) => {
          if (a.alive) a.score += 1;
        });
      }
    }

    if (this.bubbles.length < 5 && Math.random() < dt * 1.4) {
      this.bubbles.push({ x: 120 + Math.random() * 760, y: 110 + Math.random() * 420 });
    }

    this.actors.forEach((a) => {
      if (!a.alive) return;
      const inp = inputs[a.index] ?? { moveX: 0, moveY: 0, action1Held: false, action1Pressed: false, action2Held: false, action2Pressed: false };
      if (Math.hypot(inp.moveX, inp.moveY) > 0.1) a.facing = Math.atan2(inp.moveY, inp.moveX);
      const spd = inp.action2Pressed && a.cd2 <= 0 ? 1150 : 780;
      if (inp.action2Pressed && a.cd2 <= 0) {
        a.cd2 = 0.9;
        this.ctx.audio.playDash();
      }
      a.vx += inp.moveX * spd * dt;
      a.vy += inp.moveY * spd * dt;
      a.vx *= Math.pow(0.08, dt);
      a.vy *= Math.pow(0.08, dt);
      a.x = Math.max(46, Math.min(this.worldWidth - 46, a.x + a.vx * dt));
      a.y = Math.max(46, Math.min(this.worldHeight - 46, a.y + a.vy * dt));

      if (inp.action1Pressed && a.cd1 <= 0) {
        a.cd1 = 0.7;
        this.actors.forEach((b) => {
          if (b === a || !b.alive) return;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d = Math.hypot(dx, dy);
          if (d < 85 && d > 0.1) {
            b.vx += (dx / d) * 460;
            b.vy += (dy / d) * 460;
            this.ctx.audio.playHit();
          }
        });
      }

      if (this.floodState === 'flood') {
        const safe = this.hatches.some((h) => h.safe && Math.hypot(a.x - h.x, a.y - h.y) <= h.r);
        if (!safe) {
          a.hp = Math.max(0, a.hp - dt * 26);
          if (a.hp <= 0) {
            a.alive = false;
            this.ctx.audio.playEliminate();
          }
        }
      }

      for (let i = this.bubbles.length - 1; i >= 0; i--) {
        const b = this.bubbles[i];
        if (Math.hypot(a.x - b.x, a.y - b.y) < 34) {
          this.bubbles.splice(i, 1);
          a.hp = Math.min(100, a.hp + 15);
          a.score += 2;
          this.ctx.audio.playCoin();
          this.burst(b.x, b.y, '#67E8F9', 8, 130);
        }
      }
    });

    this.checkStandardEnd('Pearls');
  }

  render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    const end = this.beginRenderFit(ctx, vw, vh);
    ctx.fillStyle = this.floodState === 'flood' ? '#0C4A6E' : '#1E293B';
    ctx.fillRect(0, 0, this.worldWidth, this.worldHeight);

    // Steel hull rivets
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 10;
    ctx.strokeRect(20, 20, this.worldWidth - 40, this.worldHeight - 40);

    // Hatches
    this.hatches.forEach((h) => {
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
      ctx.fillStyle = h.safe
        ? this.floodState === 'warn'
          ? '#FDE047'
          : '#06B6D4'
        : '#334155';
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#090D14';
      ctx.stroke();
    });

    // Oxygen bubbles
    this.bubbles.forEach((b) => {
      ctx.beginPath();
      ctx.arc(b.x, b.y, 14, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(103,232,249,0.75)';
      ctx.fill();
      ctx.strokeStyle = '#ECFEFF';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    });

    this.actors.forEach((a) => this.drawActor(ctx, a));
    this.drawSparks(ctx);
    end();
  }
}

/* ============================================================================
 * 3. CONVEYOR KITCHEN — Spinning concentric sushi belts & wasabi bombs!
 * ============================================================================ */
export class SushiConveyorGame extends RebuiltArenaBase {
  private plates: { ring: 0 | 1; ang: number; kind: 'salmon' | 'gold' | 'wasabi' }[] = [];
  private spawnT = 0.6;

  constructor(ctx: GameContext) {
    super(ctx);
    this.setBanner('GRAB SUSHI · DODGE WASABI!');
  }

  update(dt: number, inputs: PlayerInputState[]): void {
    this.tickTimers(dt);
    if (this.finished) return;

    this.spawnT -= dt;
    if (this.spawnT <= 0 && this.plates.length < 14) {
      this.spawnT = 0.65;
      const roll = Math.random();
      this.plates.push({
        ring: Math.random() < 0.5 ? 0 : 1,
        ang: Math.random() * Math.PI * 2,
        kind: roll < 0.25 ? 'wasabi' : roll < 0.5 ? 'gold' : 'salmon',
      });
    }

    const cx = 500;
    const cy = 320;
    const r0 = 130;
    const r1 = 235;

    this.plates.forEach((p) => {
      p.ang += (p.ring === 0 ? 1.15 : -0.78) * dt;
    });

    this.actors.forEach((a) => {
      if (!a.alive) return;
      const inp = inputs[a.index] ?? { moveX: 0, moveY: 0, action1Held: false, action1Pressed: false, action2Held: false, action2Pressed: false };
      if (Math.hypot(inp.moveX, inp.moveY) > 0.1) a.facing = Math.atan2(inp.moveY, inp.moveX);
      if (a.stun <= 0) {
        a.vx += inp.moveX * 860 * dt;
        a.vy += inp.moveY * 860 * dt;
      }
      if (inp.action2Pressed && a.cd2 <= 0) {
        a.cd2 = 0.65;
        a.vx += Math.cos(a.facing) * 380;
        a.vy += Math.sin(a.facing) * 380;
        this.ctx.audio.playDash();
      }
      a.vx *= Math.pow(0.08, dt);
      a.vy *= Math.pow(0.08, dt);
      a.x = Math.max(40, Math.min(this.worldWidth - 40, a.x + a.vx * dt));
      a.y = Math.max(40, Math.min(this.worldHeight - 40, a.y + a.vy * dt));

      for (let i = this.plates.length - 1; i >= 0; i--) {
        const p = this.plates[i];
        const r = p.ring === 0 ? r0 : r1;
        const px = cx + Math.cos(p.ang) * r;
        const py = cy + Math.sin(p.ang) * r;
        if (Math.hypot(a.x - px, a.y - py) < 38) {
          this.plates.splice(i, 1);
          if (p.kind === 'wasabi') {
            a.stun = 0.7;
            a.score = Math.max(0, a.score - 2);
            this.ctx.audio.playHit();
            this.burst(px, py, '#4ADE80', 12, 200);
          } else {
            a.score += p.kind === 'gold' ? 4 : 1;
            this.ctx.audio.playCoin();
            this.burst(px, py, p.kind === 'gold' ? '#FDE047' : '#FB7185', 10, 170);
          }
        }
      }
    });

    this.checkStandardEnd('Sushi');
  }

  render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    const end = this.beginRenderFit(ctx, vw, vh);
    ctx.fillStyle = '#3B1810';
    ctx.fillRect(0, 0, this.worldWidth, this.worldHeight);
    ctx.strokeStyle = '#6B2D1F';
    ctx.lineWidth = 42;
    ctx.beginPath();
    ctx.arc(500, 320, 235, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(500, 320, 130, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 12]);
    ctx.beginPath();
    ctx.arc(500, 320, 235, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(500, 320, 130, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    this.plates.forEach((p) => {
      const r = p.ring === 0 ? 130 : 235;
      const px = 500 + Math.cos(p.ang) * r;
      const py = 320 + Math.sin(p.ang) * r;
      ctx.fillStyle = p.kind === 'wasabi' ? '#22C55E' : p.kind === 'gold' ? '#FDE047' : '#FB7185';
      ctx.strokeStyle = '#090D14';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(px, py, p.kind === 'gold' ? 19 : 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    this.actors.forEach((a) => this.drawActor(ctx, a));
    this.drawSparks(ctx);
    end();
  }
}

/* ============================================================================
 * 4. SHADOW LANTERN — Dark bamboo courtyard lit by warm lantern cones!
 * ============================================================================ */
export class ShadowLanternGame extends RebuiltArenaBase {
  private fireflies: { x: number; y: number }[] = [];

  constructor(ctx: GameContext) {
    super(ctx);
    this.setBanner('SPOT RIVALS WITH YOUR LANTERN!');
    for (let i = 0; i < 6; i++) {
      this.fireflies.push({ x: 120 + Math.random() * 760, y: 100 + Math.random() * 440 });
    }
  }

  update(dt: number, inputs: PlayerInputState[]): void {
    this.tickTimers(dt);
    if (this.finished) return;

    this.actors.forEach((a) => {
      if (!a.alive) return;
      const inp = inputs[a.index] ?? { moveX: 0, moveY: 0, action1Held: false, action1Pressed: false, action2Held: false, action2Pressed: false };
      if (Math.hypot(inp.moveX, inp.moveY) > 0.1) a.facing = Math.atan2(inp.moveY, inp.moveX);
      a.vx += inp.moveX * 820 * dt;
      a.vy += inp.moveY * 820 * dt;
      if (inp.action2Pressed && a.cd2 <= 0) {
        a.cd2 = 0.75;
        a.vx += Math.cos(a.facing) * 420;
        a.vy += Math.sin(a.facing) * 420;
        this.ctx.audio.playDash();
      }
      a.vx *= Math.pow(0.08, dt);
      a.vy *= Math.pow(0.08, dt);
      a.x = Math.max(44, Math.min(this.worldWidth - 44, a.x + a.vx * dt));
      a.y = Math.max(44, Math.min(this.worldHeight - 44, a.y + a.vy * dt));

      // Beam check
      const beamLen = inp.action1Held ? 250 : 185;
      this.actors.forEach((b) => {
        if (b === a || !b.alive) return;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        if (dist < beamLen) {
          const ang = Math.atan2(dy, dx);
          const diff = Math.abs(Math.atan2(Math.sin(ang - a.facing), Math.cos(ang - a.facing)));
          if (diff < 0.42) {
            a.score += dt * 2.5;
            b.hp = Math.max(15, b.hp - dt * 10);
          }
        }
      });

      // Fireflies
      for (let i = this.fireflies.length - 1; i >= 0; i--) {
        const f = this.fireflies[i];
        if (Math.hypot(a.x - f.x, a.y - f.y) < 34) {
          a.score += 3;
          this.ctx.audio.playCoin();
          this.burst(f.x, f.y, '#FDE047', 10, 140);
          this.fireflies[i] = { x: 100 + Math.random() * 800, y: 100 + Math.random() * 440 };
        }
      }
    });

    this.checkStandardEnd('Embers');
  }

  render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    const end = this.beginRenderFit(ctx, vw, vh);
    ctx.fillStyle = '#07110C';
    ctx.fillRect(0, 0, this.worldWidth, this.worldHeight);

    // Draw warm lantern cones
    this.actors.forEach((a) => {
      if (!a.alive) return;
      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.rotate(a.facing);
      const g = ctx.createRadialGradient(0, 0, 10, 0, 0, 210);
      g.addColorStop(0, 'rgba(253,224,71,0.55)');
      g.addColorStop(1, 'rgba(253,224,71,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 210, -0.45, 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });

    // Fireflies
    this.fireflies.forEach((f) => {
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(f.x, f.y, 7 + Math.sin(this.elapsed * 7 + f.x) * 2, 0, Math.PI * 2);
      ctx.fill();
    });

    this.actors.forEach((a) => this.drawActor(ctx, a));
    this.drawSparks(ctx);
    end();
  }
}

/* ============================================================================
 * 5. SKY TRAMPOLINES — Bouncy circus nets with ground-pound shockwaves!
 * ============================================================================ */
export class SkyTrampolinesGame extends RebuiltArenaBase {
  private pads = [
    { x: 500, y: 320, r: 96, col: '#FACC15' },
    { x: 250, y: 200, r: 78, col: '#EC4899' },
    { x: 750, y: 200, r: 78, col: '#38BDF8' },
    { x: 250, y: 440, r: 78, col: '#34D399' },
    { x: 750, y: 440, r: 78, col: '#A855F7' },
  ];
  private stars: { x: number; y: number }[] = [];

  constructor(ctx: GameContext) {
    super(ctx);
    const cornerPadOrder = [3, 4, 2, 1];
    this.actors.forEach((a, i) => {
      const p = this.pads[cornerPadOrder[i % 4]];
      a.x = p.x;
      a.y = p.y;
      a.vz = 260;
    });
    this.stars = [
      { x: 500, y: 320 },
      { x: 375, y: 260 },
      { x: 625, y: 380 },
    ];
    this.setBanner('BOUNCE & STOMP RIVALS OFF!');
  }

  update(dt: number, inputs: PlayerInputState[]): void {
    this.tickTimers(dt);
    if (this.finished) return;

    this.actors.forEach((a) => {
      if (!a.alive) return;
      const inp = inputs[a.index] ?? { moveX: 0, moveY: 0, action1Held: false, action1Pressed: false, action2Held: false, action2Pressed: false };
      if (Math.hypot(inp.moveX, inp.moveY) > 0.1) a.facing = Math.atan2(inp.moveY, inp.moveX);

      a.vx += inp.moveX * 720 * dt;
      a.vy += inp.moveY * 720 * dt;
      if (inp.action1Pressed && a.z > 20 && a.cd1 <= 0) {
        a.cd1 = 0.8;
        a.vz = -680;
        this.ctx.audio.playDash();
      }
      a.vz -= 780 * dt;
      a.z += a.vz * dt;

      if (a.z <= 0) {
        const pad = this.pads.find((p) => Math.hypot(a.x - p.x, a.y - p.y) <= p.r + 12);
        if (pad) {
          const slammed = a.vz < -520;
          a.z = 0;
          a.vz = slammed ? 430 : 310;
          this.ctx.audio.playBounce();
          if (slammed) {
            this.shake = 0.5;
            this.burst(a.x, a.y, pad.col, 14, 240);
            this.actors.forEach((b) => {
              if (b === a || !b.alive) return;
              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const d = Math.hypot(dx, dy);
              if (d < 170 && d > 0.1) {
                b.vx += (dx / d) * 480;
                b.vy += (dy / d) * 480;
                b.vz = 260;
              }
            });
          }
        } else if (a.z < -10) {
          a.alive = false;
          this.ctx.audio.playEliminate();
        }
      }

      a.vx *= Math.pow(0.14, dt);
      a.vy *= Math.pow(0.14, dt);
      a.x += a.vx * dt;
      a.y += a.vy * dt;

      this.stars.forEach((st) => {
        if (Math.hypot(a.x - st.x, a.y - st.y) < 38) {
          a.score += 2;
          this.ctx.audio.playCoin();
          this.burst(st.x, st.y, '#FDE047', 10, 170);
          st.x = 180 + Math.random() * 640;
          st.y = 140 + Math.random() * 360;
        }
      });
    });

    this.checkStandardEnd('Stars');
  }

  render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    const end = this.beginRenderFit(ctx, vw, vh);
    const sky = ctx.createLinearGradient(0, 0, 0, this.worldHeight);
    sky.addColorStop(0, '#1E1B4B');
    sky.addColorStop(1, '#312E81');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, this.worldWidth, this.worldHeight);

    this.pads.forEach((p) => {
      ctx.fillStyle = p.col;
      ctx.strokeStyle = '#090D14';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 0.65, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 3;
      ctx.stroke();
    });

    this.stars.forEach((st) => {
      ctx.fillStyle = '#FDE047';
      ctx.strokeStyle = '#090D14';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(st.x, st.y, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    this.actors.forEach((a) => this.drawActor(ctx, a));
    this.drawSparks(ctx);
    end();
  }
}
