import { drawBlock25D, drawCylinder25D, fillPatternRect } from '../../engine/canvas25d';
import { ArcadeGameInstance, GameContext } from '../../engine/gameInterface';
import { ArcadeHudSnapshot, PlayerInputState, RoundResult } from '../../types';
import {
  BasePlayer,
  buildHud,
  buildResult,
  clampEllipse,
  clampRect,
  createCornerPlayers,
  CX,
  CY,
  drawPartyPlayer,
  drawShadow,
  resolvePlayerBump,
  stepPlayerMovement,
  WORLD_H,
  WORLD_W,
} from './partyHelpers';

// ---------------------------------------------------------------------------
// 1. SNOWBALL FIGHT — Destructible Snow Forts + Dash Snowballs + Roaming Yeti
// ---------------------------------------------------------------------------
interface SnowFort { x: number; y: number; w: number; h: number; hp: number; maxHp: number; }
interface Snowball { x: number; y: number; vx: number; vy: number; r: number; owner: number; color: string; }

export class SnowballFightGame implements ArcadeGameInstance {
  public readonly worldWidth = WORLD_W;
  public readonly worldHeight = WORLD_H;
  private players: BasePlayer[];
  private forts: SnowFort[] = [
    { x: CX - 165, y: CY - 105, w: 66, h: 36, hp: 3, maxHp: 3 },
    { x: CX + 99, y: CY - 105, w: 66, h: 36, hp: 3, maxHp: 3 },
    { x: CX - 165, y: CY + 70, w: 66, h: 36, hp: 3, maxHp: 3 },
    { x: CX + 99, y: CY + 70, w: 66, h: 36, hp: 3, maxHp: 3 },
  ];
  private balls: Snowball[] = [];
  private yeti = { x: CX, y: CY, angle: 0, fireTimer: 2.2 };
  private time = 0;
  private timeRemaining = 50;
  private banner = 'DASH TO HURL SNOWBALLS · TAKE COVER!';
  private bannerTimer = 2.5;
  private result: RoundResult | null = null;

  constructor(private ctx: GameContext) {
    this.players = createCornerPlayers(ctx, 250, 130);
    ctx.camera.reset(CX, CY, 1);
    ctx.particles.clear();
  }

  public update(dt: number, inputs: PlayerInputState[], vw: number, vh: number): void {
    if (this.result) return;
    this.time += dt;
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.bannerTimer > 0) this.bannerTimer -= dt;

    // Roaming Snow Yeti patrols the frozen pond & throws snowballs
    this.yeti.angle += dt * 0.72;
    this.yeti.x = CX + Math.cos(this.yeti.angle) * 76;
    this.yeti.y = CY + Math.sin(this.yeti.angle * 1.4) * 42;
    this.yeti.fireTimer -= dt;
    if (this.yeti.fireTimer <= 0) {
      const targets = this.players.filter((p) => p.alive);
      if (targets.length > 0) {
        const tgt = targets[Math.floor(Math.random() * targets.length)];
        const ang = Math.atan2(tgt.y - this.yeti.y, tgt.x - this.yeti.x);
        this.balls.push({
          x: this.yeti.x,
          y: this.yeti.y,
          vx: Math.cos(ang) * 420,
          vy: Math.sin(ang) * 420,
          r: 14,
          owner: -1,
          color: '#7DD3FC',
        });
        this.ctx.audio.playSlap();
      }
      this.yeti.fireTimer = this.timeRemaining < 16 ? 1.4 : 2.3;
    }

    for (const p of this.players) {
      if (!p.alive) continue;
      const onPond = Math.hypot(p.x - CX, (p.y - CY) / 0.7) < 95;
      stepPlayerMovement(
        p, inputs[p.index], dt, onPond ? 740 : 960, onPond ? 0.56 : 0.22, 620, 400,
        () => {
          this.ctx.audio.playDash();
          // Dash fires a snowball in facing direction!
          this.balls.push({
            x: p.x + p.fx * 28,
            y: p.y + p.fy * 22,
            vx: p.fx * 640,
            vy: p.fy * 640,
            r: p.speedTimer > 0 ? 17 : 12,
            owner: p.index,
            color: '#FFFFFF',
          });
        },
        () => this.ctx.audio.playJump(),
      );
      clampRect(p, CX - 365, CX + 365, CY - 210, CY + 210, 0.5);

      // Fort collision
      for (const f of this.forts) {
        if (f.hp <= 0) continue;
        if (p.x > f.x - 20 && p.x < f.x + f.w + 20 && p.y > f.y - 18 && p.y < f.y + f.h + 18) {
          const cx = f.x + f.w / 2;
          const cy = f.y + f.h / 2;
          const dx = p.x - cx;
          const dy = p.y - cy;
          if (Math.abs(dx) / f.w > Math.abs(dy) / f.h) p.x = dx > 0 ? f.x + f.w + 20 : f.x - 20;
          else p.y = dy > 0 ? f.y + f.h + 18 : f.y - 18;
        }
      }
    }

    // Update snowballs
    for (let i = this.balls.length - 1; i >= 0; i--) {
      const b = this.balls[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < CX - 400 || b.x > CX + 400 || b.y < CY - 250 || b.y > CY + 250) {
        this.balls.splice(i, 1);
        continue;
      }
      // Hit destructible snow fort
      let hit = false;
      for (const f of this.forts) {
        if (f.hp <= 0) continue;
        if (b.x > f.x && b.x < f.x + f.w && b.y > f.y && b.y < f.y + f.h) {
          f.hp -= 1;
          this.ctx.audio.playWoodTap();
          this.ctx.particles.burst(b.x, b.y, '#E0F2FE', 10, 170, 5);
          this.balls.splice(i, 1);
          hit = true;
          break;
        }
      }
      if (hit) continue;

      // Hit players
      for (const p of this.players) {
        if (!p.alive || p.index === b.owner || p.z > 28) continue;
        if (Math.hypot(p.x - b.x, p.y - b.y) < b.r + 21) {
          p.hp -= b.r > 13 ? 16 : 12;
          p.hitFlash = 0.5;
          p.vx += b.vx * 0.42;
          p.vy += b.vy * 0.42;
          if (b.owner >= 0) this.players[b.owner].score += 1;
          this.ctx.audio.playHit();
          this.ctx.camera.addShake(6, this.ctx.arcadeSettings.screenShake);
          this.ctx.particles.burst(b.x, b.y, '#FFFFFF', 14, 210, 5);
          this.balls.splice(i, 1);
          break;
        }
      }
    }

    for (const p of this.players) {
      if (p.alive && p.hp <= 0) {
        p.hp = 0;
        p.alive = false;
        p.eliminatedAt = this.time;
        this.ctx.audio.playEliminate();
        this.ctx.particles.burst(p.x, p.y, '#BAE6FD', 24, 260, 6);
      }
    }

    this.ctx.particles.update(dt);
    this.ctx.camera.update(this.players.filter((p) => p.alive), WORLD_W, WORLD_H, vw, vh, dt, 0.94, 1.08);
    if (this.players.filter((p) => p.alive).length <= 1 || this.timeRemaining <= 0) {
      this.ctx.audio.playVictory();
      this.result = buildResult(this.ctx, this.players, 'HP', 'Wins the Snowball Brawl!', true, true);
    }
  }

  public render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    ctx.fillStyle = '#0EA5E9';
    ctx.fillRect(0, 0, vw, vh);
    ctx.save();
    this.ctx.camera.applyTransform(ctx, WORLD_W, WORLD_H, vw, vh);

    // Alpine snowfield
    drawBlock25D(ctx, CX - 385, CY - 230, 770, 460, 22, '#F0F9FF', '#BAE6FD', '#0369A1', 26);

    // Slippery frozen center pond
    ctx.fillStyle = '#7DD3FC';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(CX, CY, 96, 66, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Destructible snow forts
    for (const f of this.forts) {
      if (f.hp <= 0) continue;
      drawBlock25D(ctx, f.x, f.y, f.w, f.h, 14 + f.hp * 3, '#FFFFFF', '#94A3B8', '#334155', 8);
      // Mini HP pips
      for (let k = 0; k < f.maxHp; k++) {
        ctx.fillStyle = k < f.hp ? '#38BDF8' : '#334155';
        ctx.fillRect(f.x + 12 + k * 16, f.y + f.h / 2 - 3, 12, 6);
      }
    }

    // Roaming Snow Yeti
    drawShadow(ctx, this.yeti.x, this.yeti.y + 18, 28, 16, 0.3);
    drawCylinder25D(ctx, this.yeti.x, this.yeti.y - 4, 24, 22, '#F8FAFC', '#CBD5E1', '#1E293B');
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(this.yeti.x - 8, this.yeti.y - 8, 4, 0, Math.PI * 2);
    ctx.arc(this.yeti.x + 8, this.yeti.y - 8, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1E293B';
    ctx.font = '900 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('YETI', this.yeti.x, this.yeti.y - 34);

    // Snowballs
    for (const b of this.balls) {
      drawShadow(ctx, b.x, b.y + 8, b.r, b.r * 0.6, 0.25);
      ctx.fillStyle = b.color;
      ctx.strokeStyle = '#0369A1';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    for (const p of [...this.players].sort((a, b) => a.y - b.y)) {
      drawPartyPlayer(ctx, this.ctx, p, this.time, { showHpBar: true });
    }

    this.ctx.particles.render(ctx);
    ctx.restore();
  }

  public getHudSnapshot(): ArcadeHudSnapshot {
    return buildHud(this.ctx, this.players, this.timeRemaining, this.bannerTimer > 0 ? this.banner : null, 'HP', true);
  }
  public isRoundOver(): RoundResult | null { return this.result; }
  public dispose(): void { this.ctx.particles.clear(); }
}

// ---------------------------------------------------------------------------
// 2. LASER FLOOR — Sweeping Security Gates with Gaps + Hackable Keycards
// ---------------------------------------------------------------------------
interface LaserGate { axis: 'h' | 'v'; pos: number; vel: number; gapCenter: number; gapSize: number; }
interface Terminal { x: number; y: number; active: boolean; respawn: number; }

export class LaserFloorGame implements ArcadeGameInstance {
  public readonly worldWidth = WORLD_W;
  public readonly worldHeight = WORLD_H;
  private players: BasePlayer[];
  private gates: LaserGate[] = [];
  private terminals: Terminal[] = [
    { x: CX - 245, y: CY, active: true, respawn: 0 },
    { x: CX + 245, y: CY, active: true, respawn: 0 },
    { x: CX, y: CY - 150, active: true, respawn: 0 },
  ];
  private turretAngle = 0;
  private gateSpawn = 1.6;
  private time = 0;
  private timeRemaining = 48;
  private banner = 'SLIP THROUGH LASER GAPS · HACK KEYCARDS!';
  private bannerTimer = 2.6;
  private result: RoundResult | null = null;

  constructor(private ctx: GameContext) {
    this.players = createCornerPlayers(ctx, 210, 125);
    ctx.camera.reset(CX, CY, 1);
    ctx.particles.clear();
  }

  public update(dt: number, inputs: PlayerInputState[], vw: number, vh: number): void {
    if (this.result) return;
    this.time += dt;
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.bannerTimer > 0) this.bannerTimer -= dt;

    const fever = this.timeRemaining < 15;
    this.turretAngle += dt * (fever ? 1.1 : 0.65);

    this.gateSpawn -= dt;
    if (this.gateSpawn <= 0 && this.gates.length < 3) {
      const horiz = Math.random() < 0.5;
      const dir = Math.random() < 0.5 ? 1 : -1;
      this.gates.push({
        axis: horiz ? 'h' : 'v',
        pos: horiz ? (dir > 0 ? CY - 210 : CY + 210) : (dir > 0 ? CX - 365 : CX + 365),
        vel: dir * (fever ? 215 : 155),
        gapCenter: horiz ? CX + (Math.random() - 0.5) * 380 : CY + (Math.random() - 0.5) * 200,
        gapSize: fever ? 96 : 118,
      });
      this.gateSpawn = fever ? 1.5 : 2.3;
      this.ctx.audio.playLaser();
    }

    for (let i = this.gates.length - 1; i >= 0; i--) {
      const g = this.gates[i];
      g.pos += g.vel * dt;
      if ((g.axis === 'h' && (g.pos < CY - 225 || g.pos > CY + 225)) || (g.axis === 'v' && (g.pos < CX - 385 || g.pos > CX + 385))) {
        this.gates.splice(i, 1);
      }
    }

    for (const term of this.terminals) {
      if (!term.active) {
        term.respawn -= dt;
        if (term.respawn <= 0) term.active = true;
      }
    }

    for (const p of this.players) {
      if (!p.alive) continue;
      stepPlayerMovement(
        p, inputs[p.index], dt, 1020, 0.22, 680, 410,
        () => this.ctx.audio.playDash(),
        () => this.ctx.audio.playJump(),
      );
      clampRect(p, CX - 355, CX + 355, CY - 195, CY + 195, 0.5);

      // Hack green keycard terminals
      for (const term of this.terminals) {
        if (term.active && Math.hypot(p.x - term.x, p.y - term.y) < 34) {
          term.active = false;
          term.respawn = 5.5;
          p.score += 3;
          p.shielded = true;
          this.ctx.audio.playCoin();
          this.ctx.particles.burst(term.x, term.y, '#22C55E', 14, 180, 5);
          this.ctx.particles.popText(term.x, term.y - 26, '+3 SHIELD', '#4ADE80');
        }
      }

      // Check sweeping laser gates
      for (const g of this.gates) {
        if (p.z > 24 || p.hitFlash > 0) continue;
        const hitLine = g.axis === 'h' ? Math.abs(p.y - g.pos) < 16 : Math.abs(p.x - g.pos) < 16;
        const inGap = g.axis === 'h'
          ? Math.abs(p.x - g.gapCenter) < g.gapSize * 0.5
          : Math.abs(p.y - g.gapCenter) < g.gapSize * 0.5;
        if (hitLine && !inGap) {
          if (p.shielded) {
            p.shielded = false;
            p.hitFlash = 0.7;
            this.ctx.audio.playPowerup();
          } else {
            p.hp -= 18;
            p.hitFlash = 0.75;
            this.ctx.audio.playHit();
            this.ctx.camera.addShake(9, this.ctx.arcadeSettings.screenShake);
            this.ctx.particles.burst(p.x, p.y, '#EF4444', 16, 230, 5);
          }
        }
      }

      if (p.hp <= 0) {
        p.hp = 0;
        p.alive = false;
        p.eliminatedAt = this.time;
        this.ctx.audio.playEliminate();
      }
    }

    this.ctx.particles.update(dt);
    this.ctx.camera.update(this.players.filter((p) => p.alive), WORLD_W, WORLD_H, vw, vh, dt, 0.94, 1.08);
    if (this.players.filter((p) => p.alive).length <= 1 || this.timeRemaining <= 0) {
      this.ctx.audio.playVictory();
      this.result = buildResult(this.ctx, this.players, 'PTS', 'Cracked the Vault!', true, true);
    }
  }

  public render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    ctx.fillStyle = '#020617';
    ctx.fillRect(0, 0, vw, vh);
    ctx.save();
    this.ctx.camera.applyTransform(ctx, WORLD_W, WORLD_H, vw, vh);

    drawBlock25D(ctx, CX - 380, CY - 220, 760, 440, 20, '#0F172A', '#1E293B', '#38BDF8', 22);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(CX - 365, CY - 205, 730, 410, 16);
    ctx.clip();
    fillPatternRect(ctx, 'cyber', CX - 365, CY - 205, 730, 410);
    ctx.restore();

    // Rotating vault diamond core (decorative)
    ctx.save();
    ctx.translate(CX, CY);
    ctx.rotate(this.turretAngle);
    ctx.strokeStyle = 'rgba(56,189,248,0.35)';
    ctx.lineWidth = 4;
    ctx.strokeRect(-32, -32, 64, 64);
    ctx.restore();

    // Hackable terminals
    for (const term of this.terminals) {
      drawCylinder25D(ctx, term.x, term.y, 20, 12, term.active ? '#22C55E' : '#334155', '#0F172A', '#111111');
      if (term.active) {
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '900 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('KEY', term.x, term.y);
      }
    }

    // Sweeping laser gates with crisp safe gap openings (zero shadowBlur lag)
    for (const g of this.gates) {
      const drawLaser = (color: string, width: number) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        if (g.axis === 'h') {
          const leftEnd = Math.max(CX - 365, g.gapCenter - g.gapSize / 2);
          const rightStart = Math.min(CX + 365, g.gapCenter + g.gapSize / 2);
          ctx.moveTo(CX - 365, g.pos);
          ctx.lineTo(leftEnd, g.pos);
          ctx.moveTo(rightStart, g.pos);
          ctx.lineTo(CX + 365, g.pos);
        } else {
          const topEnd = Math.max(CY - 205, g.gapCenter - g.gapSize / 2);
          const botStart = Math.min(CY + 205, g.gapCenter + g.gapSize / 2);
          ctx.moveTo(g.pos, CY - 205);
          ctx.lineTo(g.pos, topEnd);
          ctx.moveTo(g.pos, botStart);
          ctx.lineTo(g.pos, CY + 205);
        }
        ctx.stroke();
      };
      ctx.lineCap = 'round';
      drawLaser('rgba(239, 68, 68, 0.32)', 18);
      drawLaser('#EF4444', 8);
      drawLaser('#FCA5A5', 3);
    }

    for (const p of [...this.players].sort((a, b) => a.y - b.y)) {
      drawPartyPlayer(ctx, this.ctx, p, this.time, { showHpBar: true });
    }

    this.ctx.particles.render(ctx);
    ctx.restore();
  }

  public getHudSnapshot(): ArcadeHudSnapshot {
    return buildHud(this.ctx, this.players, this.timeRemaining, this.bannerTimer > 0 ? this.banner : null, 'HP', true);
  }
  public isRoundOver(): RoundResult | null { return this.result; }
  public dispose(): void { this.ctx.particles.clear(); }
}

// ---------------------------------------------------------------------------
// 3. TORNADO ESCAPE — Suction Twister + Flying Hay Bales + Safe Cellar Hatches
// ---------------------------------------------------------------------------
interface Debris { x: number; y: number; vx: number; vy: number; rot: number; kind: 'hay' | 'plank'; }
interface Hatch { x: number; y: number; open: boolean; timer: number; }

export class TornadoEscapeGame implements ArcadeGameInstance {
  public readonly worldWidth = WORLD_W;
  public readonly worldHeight = WORLD_H;
  private players: BasePlayer[];
  private twister = { x: CX, y: CY, tx: CX + 140, ty: CY - 60 };
  private debris: Debris[] = [];
  private debrisTimer = 0.85;
  private hatches: Hatch[] = [
    { x: CX - 220, y: CY - 115, open: true, timer: 6 },
    { x: CX + 220, y: CY + 115, open: false, timer: 4 },
  ];
  private time = 0;
  private timeRemaining = 48;
  private banner = 'STAND IN OPEN CELLARS · OUTRUN THE TWISTER!';
  private bannerTimer = 2.6;
  private result: RoundResult | null = null;

  constructor(private ctx: GameContext) {
    this.players = createCornerPlayers(ctx, 240, 120);
    ctx.camera.reset(CX, CY, 1);
    ctx.particles.clear();
  }

  public update(dt: number, inputs: PlayerInputState[], vw: number, vh: number): void {
    if (this.result) return;
    this.time += dt;
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.bannerTimer > 0) this.bannerTimer -= dt;

    // Wandering twister
    const dxT = this.twister.tx - this.twister.x;
    const dyT = this.twister.ty - this.twister.y;
    const dT = Math.hypot(dxT, dyT);
    if (dT < 25) {
      this.twister.tx = CX + (Math.random() - 0.5) * 440;
      this.twister.ty = CY + (Math.random() - 0.5) * 260;
    } else {
      const spd = this.timeRemaining < 15 ? 165 : 112;
      this.twister.x += (dxT / dT) * spd * dt;
      this.twister.y += (dyT / dT) * spd * dt;
    }

    // Fling flying hay bales & barn planks
    this.debrisTimer -= dt;
    if (this.debrisTimer <= 0 && this.debris.length < 7) {
      const ang = Math.random() * Math.PI * 2;
      this.debris.push({
        x: this.twister.x,
        y: this.twister.y,
        vx: Math.cos(ang) * 290,
        vy: Math.sin(ang) * 290,
        rot: Math.random() * 6,
        kind: Math.random() < 0.55 ? 'hay' : 'plank',
      });
      this.debrisTimer = this.timeRemaining < 15 ? 0.65 : 1.05;
    }
    this.debris = this.debris.filter((d) => {
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.rot += dt * 7;
      return Math.abs(d.x - CX) < 420 && Math.abs(d.y - CY) < 260;
    });

    // Storm cellar hatch rotation
    for (const h of this.hatches) {
      h.timer -= dt;
      if (h.timer <= 0) {
        h.open = !h.open;
        h.timer = h.open ? 5.2 : 4.2;
      }
    }

    for (const p of this.players) {
      if (!p.alive) continue;
      stepPlayerMovement(
        p, inputs[p.index], dt, 1020, 0.24, 660, 410,
        () => this.ctx.audio.playDash(),
        () => this.ctx.audio.playJump(),
      );
      clampRect(p, CX - 360, CX + 360, CY - 205, CY + 205, 0.5);

      const inSafeCellar = this.hatches.some((h) => h.open && Math.hypot(p.x - h.x, p.y - h.y) < 38);
      if (inSafeCellar) {
        p.score += dt * 1.4;
      } else {
        // Twister suction pull!
        const dx = this.twister.x - p.x;
        const dy = this.twister.y - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 235 && dist > 1) {
          const pull = (1 - dist / 235) * 420;
          p.vx += (dx / dist) * pull * dt * 2.2;
          p.vy += (dy / dist) * pull * dt * 2.2;
        }
        if (dist < 38 && p.hitFlash <= 0) {
          p.hp -= 20;
          p.hitFlash = 0.7;
          p.vx = -dx * 9;
          p.vy = -dy * 9;
          this.ctx.audio.playHit();
          this.ctx.camera.addShake(11, this.ctx.arcadeSettings.screenShake);
        }

        // Debris collisions
        for (const deb of this.debris) {
          if (p.z < 24 && Math.hypot(p.x - deb.x, p.y - deb.y) < 28 && p.hitFlash <= 0) {
            p.hp -= 12;
            p.hitFlash = 0.6;
            p.vx += deb.vx * 0.9;
            p.vy += deb.vy * 0.9;
            this.ctx.audio.playWoodTap();
          }
        }
      }

      if (p.hp <= 0) {
        p.hp = 0;
        p.alive = false;
        p.eliminatedAt = this.time;
        this.ctx.audio.playEliminate();
      }
    }

    this.ctx.particles.update(dt);
    this.ctx.camera.update(this.players.filter((p) => p.alive), WORLD_W, WORLD_H, vw, vh, dt, 0.94, 1.08);
    if (this.players.filter((p) => p.alive).length <= 1 || this.timeRemaining <= 0) {
      this.ctx.audio.playVictory();
      this.result = buildResult(this.ctx, this.players, 'HP', 'Survived the Twister!', true, true);
    }
  }

  public render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    ctx.fillStyle = '#3F6212';
    ctx.fillRect(0, 0, vw, vh);
    ctx.save();
    this.ctx.camera.applyTransform(ctx, WORLD_W, WORLD_H, vw, vh);

    drawBlock25D(ctx, CX - 380, CY - 220, 760, 440, 22, '#65A30D', '#3F6212', '#1A2E05', 26);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(CX - 365, CY - 205, 730, 410, 20);
    ctx.clip();
    fillPatternRect(ctx, 'grass', CX - 365, CY - 205, 730, 410);
    ctx.restore();

    // Safe storm cellar hatches
    for (const h of this.hatches) {
      drawBlock25D(ctx, h.x - 36, h.y - 28, 72, 56, 8, h.open ? '#1E293B' : '#92400E', '#0F172A', '#111111', 10);
      ctx.fillStyle = h.open ? '#4ADE80' : '#FCA5A5';
      ctx.font = '900 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(h.open ? 'SAFE CELLAR' : 'LOCKED', h.x, h.y + 4);
    }

    // Flying debris
    for (const d of this.debris) {
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.rot);
      if (d.kind === 'hay') {
        ctx.fillStyle = '#FACC15';
        ctx.strokeStyle = '#713F12';
        ctx.lineWidth = 3;
        ctx.fillRect(-16, -11, 32, 22);
        ctx.strokeRect(-16, -11, 32, 22);
      } else {
        ctx.fillStyle = '#B45309';
        ctx.strokeStyle = '#451A03';
        ctx.lineWidth = 3;
        ctx.fillRect(-20, -6, 40, 12);
        ctx.strokeRect(-20, -6, 40, 12);
      }
      ctx.restore();
    }

    // Swirling Twister funnel
    ctx.save();
    for (let i = 0; i < 6; i++) {
      const r = 18 + i * 16;
      const ox = Math.sin(this.time * 12 + i) * (i * 3);
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(226,232,240,0.68)' : 'rgba(148,163,184,0.52)';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.ellipse(this.twister.x + ox, this.twister.y - i * 14, r, r * 0.45, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    for (const p of [...this.players].sort((a, b) => a.y - b.y)) {
      drawPartyPlayer(ctx, this.ctx, p, this.time, { showHpBar: true });
    }

    this.ctx.particles.render(ctx);
    ctx.restore();
  }

  public getHudSnapshot(): ArcadeHudSnapshot {
    return buildHud(this.ctx, this.players, this.timeRemaining, this.bannerTimer > 0 ? this.banner : null, 'HP', true);
  }
  public isRoundOver(): RoundResult | null { return this.result; }
  public dispose(): void { this.ctx.particles.clear(); }
}

// ---------------------------------------------------------------------------
// 4. ASTEROID FIELD — Zero-G Splitting Asteroids + Oxygen Canisters
// ---------------------------------------------------------------------------
interface Rock { x: number; y: number; vx: number; vy: number; r: number; rot: number; size: 2 | 1; }
interface O2Can { x: number; y: number; }

export class AsteroidFieldGame implements ArcadeGameInstance {
  public readonly worldWidth = WORLD_W;
  public readonly worldHeight = WORLD_H;
  private players: BasePlayer[];
  private rocks: Rock[] = [];
  private o2: O2Can[] = [{ x: CX, y: CY - 120 }];
  private time = 0;
  private timeRemaining = 48;
  private rockTimer = 2.0;
  private banner = 'ZERO-G · DASH TO SPLIT BIG ASTEROIDS!';
  private bannerTimer = 2.6;
  private result: RoundResult | null = null;

  constructor(private ctx: GameContext) {
    this.players = createCornerPlayers(ctx, 210, 120);
    this.spawnRock(2);
    this.spawnRock(2);
    ctx.camera.reset(CX, CY, 1);
    ctx.particles.clear();
  }

  private spawnRock(size: 2 | 1, x?: number, y?: number): void {
    const ang = Math.random() * Math.PI * 2;
    this.rocks.push({
      x: x ?? (Math.random() < 0.5 ? CX - 340 : CX + 340),
      y: y ?? CY + (Math.random() - 0.5) * 320,
      vx: Math.cos(ang) * (size === 2 ? 125 : 210),
      vy: Math.sin(ang) * (size === 2 ? 125 : 210),
      r: size === 2 ? 32 : 17,
      rot: Math.random() * 6,
      size,
    });
  }

  public update(dt: number, inputs: PlayerInputState[], vw: number, vh: number): void {
    if (this.result) return;
    this.time += dt;
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.bannerTimer > 0) this.bannerTimer -= dt;

    this.rockTimer -= dt;
    if (this.rockTimer <= 0 && this.rocks.length < 7) {
      this.spawnRock(2);
      this.rockTimer = this.timeRemaining < 15 ? 2.4 : 3.8;
    }

    // Update drifting rocks
    for (const r of this.rocks) {
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.rot += dt * (r.size === 2 ? 1.1 : 2.6);
      if (r.x < CX - 360 || r.x > CX + 360) r.vx *= -1;
      if (r.y < CY - 205 || r.y > CY + 205) r.vy *= -1;
    }

    for (const p of this.players) {
      if (!p.alive) continue;
      // Floaty low-gravity momentum!
      stepPlayerMovement(
        p, inputs[p.index], dt, 780, 0.44, 650, 440,
        () => {
          this.ctx.audio.playDash();
          this.ctx.particles.ring(p.x, p.y, '#38BDF8', 48);
        },
        () => this.ctx.audio.playJump(),
      );
      clampEllipse(p, CX, CY, 355, 205, 0.65);

      // Collect O2 canisters (+20 HP & +2 PTS)
      for (let oi = this.o2.length - 1; oi >= 0; oi--) {
        const c = this.o2[oi];
        if (Math.hypot(p.x - c.x, p.y - c.y) < 34) {
          this.o2.splice(oi, 1);
          p.hp = Math.min(100, p.hp + 20);
          p.score += 2;
          this.ctx.audio.playCoin();
          this.ctx.particles.popText(p.x, p.y - 30, '+O2!', '#38BDF8');
          this.o2.push({
            x: CX + (Math.random() - 0.5) * 440,
            y: CY + (Math.random() - 0.5) * 240,
          });
        }
      }

      // Asteroid collision or Dash-split!
      for (let ri = this.rocks.length - 1; ri >= 0; ri--) {
        const r = this.rocks[ri];
        const d = Math.hypot(p.x - r.x, p.y - r.y);
        if (d < r.r + 20) {
          if (p.dashTimer > 0) {
            this.rocks.splice(ri, 1);
            p.score += 2;
            this.ctx.audio.playExplosion();
            this.ctx.particles.burst(r.x, r.y, '#94A3B8', 16, 230, 5);
            if (r.size === 2) {
              this.spawnRock(1, r.x - 16, r.y);
              this.spawnRock(1, r.x + 16, r.y);
            }
          } else if (p.hitFlash <= 0 && p.z < 24) {
            p.hp -= r.size === 2 ? 18 : 11;
            p.hitFlash = 0.65;
            const ang = Math.atan2(p.y - r.y, p.x - r.x);
            p.vx = Math.cos(ang) * 420;
            p.vy = Math.sin(ang) * 420;
            this.ctx.audio.playHit();
            this.ctx.camera.addShake(9, this.ctx.arcadeSettings.screenShake);
          }
        }
      }

      if (p.hp <= 0) {
        p.hp = 0;
        p.alive = false;
        p.eliminatedAt = this.time;
        this.ctx.audio.playEliminate();
      }
    }

    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        if (this.players[i].alive && this.players[j].alive) {
          resolvePlayerBump(this.players[i], this.players[j], 48, 340, 1.5);
        }
      }
    }

    this.ctx.particles.update(dt);
    this.ctx.camera.update(this.players.filter((p) => p.alive), WORLD_W, WORLD_H, vw, vh, dt, 0.94, 1.08);
    if (this.players.filter((p) => p.alive).length <= 1 || this.timeRemaining <= 0) {
      this.ctx.audio.playVictory();
      this.result = buildResult(this.ctx, this.players, 'HP', 'Conquered Deep Space!', true, true);
    }
  }

  public render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    ctx.fillStyle = '#090D16';
    ctx.fillRect(0, 0, vw, vh);
    ctx.save();
    this.ctx.camera.applyTransform(ctx, WORLD_W, WORLD_H, vw, vh);

    // Starfield
    ctx.fillStyle = '#FFFFFF';
    for (let i = 0; i < 48; i++) {
      const sx = ((i * 197) % WORLD_W);
      const sy = ((i * 131) % WORLD_H);
      ctx.globalAlpha = 0.3 + 0.5 * Math.sin(this.time * 2 + i);
      ctx.beginPath();
      ctx.arc(sx, sy, (i % 3) + 1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Space station oval ring
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.ellipse(CX, CY, 370, 218, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // O2 Canisters
    for (const c of this.o2) {
      drawCylinder25D(ctx, c.x, c.y, 16, 12, '#38BDF8', '#0284C7', '#E0F2FE');
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('O2', c.x, c.y);
    }

    // Splitting asteroids
    for (const r of this.rocks) {
      ctx.save();
      ctx.translate(r.x, r.y);
      ctx.rotate(r.rot);
      ctx.fillStyle = '#64748B';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let k = 0; k < 7; k++) {
        const a = (k * Math.PI * 2) / 7;
        const rad = r.r * (k % 2 === 0 ? 1 : 0.8);
        if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    for (const p of [...this.players].sort((a, b) => a.y - b.y)) {
      drawPartyPlayer(ctx, this.ctx, p, this.time, { showHpBar: true });
    }

    this.ctx.particles.render(ctx);
    ctx.restore();
  }

  public getHudSnapshot(): ArcadeHudSnapshot {
    return buildHud(this.ctx, this.players, this.timeRemaining, this.bannerTimer > 0 ? this.banner : null, 'HP', true);
  }
  public isRoundOver(): RoundResult | null { return this.result; }
  public dispose(): void { this.ctx.particles.clear(); }
}

// ---------------------------------------------------------------------------
// 5. GOLD TRAIN — 3-Track Canyon Railroad + Multi-Car Express + Gold Bullion
// ---------------------------------------------------------------------------
interface Train { lane: number; x: number; dir: 1 | -1; warn: number; speed: number; }
interface Bullion { x: number; y: number; value: number; }

export class GoldTrainGame implements ArcadeGameInstance {
  public readonly worldWidth = WORLD_W;
  public readonly worldHeight = WORLD_H;
  private players: BasePlayer[];
  private readonly trackYs = [CY - 115, CY, CY + 115];
  private trains: Train[] = [];
  private trainTimer = 2.0;
  private gold: Bullion[] = [
    { x: CX - 120, y: CY - 115, value: 2 },
    { x: CX + 120, y: CY + 115, value: 2 },
  ];
  private time = 0;
  private timeRemaining = 48;
  private banner = 'DODGE EXPRESS TRAINS · GRAB TRACK GOLD!';
  private bannerTimer = 2.6;
  private result: RoundResult | null = null;

  constructor(private ctx: GameContext) {
    this.players = createCornerPlayers(ctx, 215, 165);
    ctx.camera.reset(CX, CY, 1);
    ctx.particles.clear();
  }

  public update(dt: number, inputs: PlayerInputState[], vw: number, vh: number): void {
    if (this.result) return;
    this.time += dt;
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.bannerTimer > 0) this.bannerTimer -= dt;

    this.trainTimer -= dt;
    if (this.trainTimer <= 0 && this.trains.length < 2) {
      const lane = Math.floor(Math.random() * 3);
      const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
      this.trains.push({
        lane,
        x: dir > 0 ? CX - 560 : CX + 560,
        dir,
        warn: 1.35,
        speed: this.timeRemaining < 16 ? 690 : 540,
      });
      this.trainTimer = this.timeRemaining < 16 ? 1.8 : 2.8;
      this.ctx.audio.playKnifeThunk();
    }

    for (let i = this.trains.length - 1; i >= 0; i--) {
      const t = this.trains[i];
      if (t.warn > 0) {
        t.warn -= dt;
        continue;
      }
      t.x += t.dir * t.speed * dt;
      // Drop gold bullion occasionally behind the caboose!
      if (Math.random() < dt * 0.8 && this.gold.length < 6 && Math.abs(t.x - CX) < 280) {
        this.gold.push({ x: t.x - t.dir * 120, y: this.trackYs[t.lane], value: 2 });
      }
      if (t.x < CX - 650 || t.x > CX + 650) this.trains.splice(i, 1);
    }

    for (const p of this.players) {
      if (!p.alive) continue;
      stepPlayerMovement(
        p, inputs[p.index], dt, 1020, 0.22, 660, 410,
        () => this.ctx.audio.playDash(),
        () => this.ctx.audio.playJump(),
      );
      clampRect(p, CX - 360, CX + 360, CY - 205, CY + 205, 0.5);

      for (let gi = this.gold.length - 1; gi >= 0; gi--) {
        const g = this.gold[gi];
        if (Math.hypot(p.x - g.x, p.y - g.y) < 34) {
          this.gold.splice(gi, 1);
          p.score += g.value;
          this.ctx.audio.playCoin();
          this.ctx.particles.burst(g.x, g.y, '#FACC15', 14, 180, 5);
          this.ctx.particles.popText(g.x, g.y - 24, `+${g.value}`, '#FACC15');
        }
      }

      // Hit by train locomotive / cars
      for (const t of this.trains) {
        if (t.warn > 0 || p.hitFlash > 0) continue;
        const ty = this.trackYs[t.lane];
        if (Math.abs(p.y - ty) < 30 && Math.abs(p.x - t.x) < 130) {
          p.hp -= 26;
          p.hitFlash = 0.85;
          p.vy = p.y < ty ? -420 : 420;
          this.ctx.audio.playExplosion();
          this.ctx.camera.addShake(14, this.ctx.arcadeSettings.screenShake);
          this.ctx.particles.burst(p.x, p.y, '#FACC15', 18, 250, 5);
        }
      }

      if (p.hp <= 0) {
        p.hp = 0;
        p.alive = false;
        p.eliminatedAt = this.time;
        this.ctx.audio.playEliminate();
      }
    }

    if (this.gold.length < 2) {
      this.gold.push({
        x: CX + (Math.random() - 0.5) * 460,
        y: this.trackYs[Math.floor(Math.random() * 3)],
        value: 2,
      });
    }

    this.ctx.particles.update(dt);
    this.ctx.camera.update(this.players.filter((p) => p.alive), WORLD_W, WORLD_H, vw, vh, dt, 0.94, 1.08);
    if (this.players.filter((p) => p.alive).length <= 1 || this.timeRemaining <= 0) {
      this.ctx.audio.playVictory();
      this.result = buildResult(this.ctx, this.players, 'GOLD', 'Robbed the Gold Express!', true, false);
    }
  }

  public render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    ctx.fillStyle = '#92400E';
    ctx.fillRect(0, 0, vw, vh);
    ctx.save();
    this.ctx.camera.applyTransform(ctx, WORLD_W, WORLD_H, vw, vh);

    fillPatternRect(ctx, 'sand', -80, -80, WORLD_W + 160, WORLD_H + 160);

    // 3 railroad tracks
    for (const ty of this.trackYs) {
      ctx.fillStyle = '#78350F';
      for (let x = CX - 420; x < CX + 420; x += 28) {
        ctx.fillRect(x, ty - 26, 10, 52);
      }
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(CX - 440, ty - 18);
      ctx.lineTo(CX + 440, ty - 18);
      ctx.moveTo(CX - 440, ty + 18);
      ctx.lineTo(CX + 440, ty + 18);
      ctx.stroke();
    }

    // Track warnings
    for (const t of this.trains) {
      if (t.warn > 0) {
        const ty = this.trackYs[t.lane];
        ctx.save();
        ctx.fillStyle = Math.floor(this.time * 12) % 2 === 0 ? 'rgba(239,68,68,0.34)' : 'rgba(250,204,21,0.22)';
        ctx.fillRect(CX - 440, ty - 28, 880, 56);
        ctx.fillStyle = '#FEF08A';
        ctx.font = '900 20px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(t.dir > 0 ? '▶ TRAIN ▶' : '◀ TRAIN ◀', CX, ty + 7);
        ctx.restore();
      }
    }

    // Gold bullion pickups
    for (const g of this.gold) {
      const bob = Math.sin(this.time * 5 + g.x) * 3;
      drawBlock25D(ctx, g.x - 14, g.y - 10 + bob, 28, 16, 6, '#FACC15', '#CA8A04', '#451A03', 4);
    }

    // Multi-car express trains (Engine + Coal + Gold Caboose)
    for (const t of this.trains) {
      if (t.warn > 0) continue;
      const ty = this.trackYs[t.lane];
      drawBlock25D(ctx, t.x - 125, ty - 24, 76, 48, 16, '#FACC15', '#A16207', '#111111', 6);
      drawBlock25D(ctx, t.x - 42, ty - 24, 76, 48, 14, '#334155', '#0F172A', '#111111', 6);
      drawBlock25D(ctx, t.x + 41, ty - 24, 84, 48, 18, '#DC2626', '#7F1D1D', '#111111', 8);
    }

    for (const p of [...this.players].sort((a, b) => a.y - b.y)) {
      drawPartyPlayer(ctx, this.ctx, p, this.time, { showHpBar: true });
    }

    this.ctx.particles.render(ctx);
    ctx.restore();
  }

  public getHudSnapshot(): ArcadeHudSnapshot {
    return buildHud(this.ctx, this.players, this.timeRemaining, this.bannerTimer > 0 ? this.banner : null, 'GOLD');
  }
  public isRoundOver(): RoundResult | null { return this.result; }
  public dispose(): void { this.ctx.particles.clear(); }
}
