import { drawBlock25D, drawCylinder25D, fillPatternRect } from '../../engine/canvas25d';
import { ArcadeGameInstance, GameContext } from '../../engine/gameInterface';
import { ArcadeHudSnapshot, PlayerInputState, RoundResult } from '../../types';
import {
  BasePlayer,
  buildHud,
  buildResult,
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
// 1. CARPET RACE — Numbered Sequential Sky Hoops + Wind Streams + Pendulums
// ---------------------------------------------------------------------------
export class CarpetRaceGame implements ArcadeGameInstance {
  public readonly worldWidth = WORLD_W;
  public readonly worldHeight = WORLD_H;
  private players: BasePlayer[];
  private nextGate: number[];
  private readonly gates = [
    { x: CX, y: CY - 145 },
    { x: CX + 255, y: CY - 60 },
    { x: CX + 210, y: CY + 135 },
    { x: CX - 210, y: CY + 135 },
    { x: CX - 255, y: CY - 60 },
  ];
  private time = 0;
  private timeRemaining = 50;
  private banner = 'FLY THROUGH NUMBERED HOOPS IN ORDER (1→5)!';
  private bannerTimer = 2.6;
  private result: RoundResult | null = null;

  constructor(private ctx: GameContext) {
    this.players = createCornerPlayers(ctx, 180, 100);
    this.nextGate = this.players.map(() => 0);
    ctx.camera.reset(CX, CY, 1);
    ctx.particles.clear();
  }

  public update(dt: number, inputs: PlayerInputState[], vw: number, vh: number): void {
    if (this.result) return;
    this.time += dt;
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.bannerTimer > 0) this.bannerTimer -= dt;

    const pendX = CX + Math.sin(this.time * 2.1) * 140;

    for (const p of this.players) {
      stepPlayerMovement(
        p, inputs[p.index], dt, 1060, 0.25, 690, 360,
        () => this.ctx.audio.playDash(),
        () => this.ctx.audio.playJump(),
      );
      clampRect(p, CX - 365, CX + 365, CY - 215, CY + 215, 0.55);

      // Center tailwind stream pushes clockwise around the sky bazaar!
      const dx = p.x - CX;
      const dy = p.y - CY;
      if (Math.hypot(dx, dy) > 130 && Math.hypot(dx, dy) < 280) {
        p.vx += (-dy * 0.42) * dt;
        p.vy += (dx * 0.42) * dt;
      }

      // Check swaying brass pendulum bump
      if (Math.hypot(p.x - pendX, p.y - CY) < 34 && p.hitFlash <= 0) {
        p.vy += p.y < CY ? -360 : 360;
        p.hitFlash = 0.55;
        this.ctx.audio.playHockeyClack();
      }

      // Sequential checkpoint hoop scoring
      const gi = this.nextGate[p.index];
      const g = this.gates[gi];
      if (Math.hypot(p.x - g.x, p.y - g.y) < 46) {
        this.nextGate[p.index] = (gi + 1) % this.gates.length;
        const lapBonus = this.nextGate[p.index] === 0 ? 3 : 1;
        p.score += lapBonus;
        this.ctx.audio.playCoin();
        this.ctx.particles.burst(g.x, g.y, this.ctx.profiles[p.index].color.hex, 12, 180, 5);
        this.ctx.particles.popText(g.x, g.y - 24, lapBonus === 3 ? 'LAP +3!' : '+1', '#FACC15');
      }
    }

    this.ctx.particles.update(dt);
    this.ctx.camera.update(this.players, WORLD_W, WORLD_H, vw, vh, dt, 0.94, 1.08);
    if (this.timeRemaining <= 0) {
      this.ctx.audio.playVictory();
      this.result = buildResult(this.ctx, this.players, 'GATE', 'Soared Above the Bazaar!', false);
    }
  }

  public render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    const sky = ctx.createLinearGradient(0, 0, 0, vh);
    sky.addColorStop(0, '#4C1D95');
    sky.addColorStop(0.6, '#EC4899');
    sky.addColorStop(1, '#FDBA74');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, vw, vh);
    ctx.save();
    this.ctx.camera.applyTransform(ctx, WORLD_W, WORLD_H, vw, vh);

    // Floating bazaar clouds
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(((i * 210 + this.time * 18) % 1200) - 80, 120 + (i % 3) * 180, 62, 0, Math.PI * 2);
      ctx.fill();
    }

    // Checkpoints hoops (1..5)
    this.gates.forEach((g, idx) => {
      const targetOf = this.players.filter((p) => this.nextGate[p.index] === idx);
      ctx.strokeStyle = targetOf.length > 0 ? '#FACC15' : 'rgba(255,255,255,0.45)';
      ctx.lineWidth = targetOf.length > 0 ? 8 : 5;
      ctx.beginPath();
      ctx.arc(g.x, g.y, 40, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(idx + 1), g.x, g.y);
    });

    // Center swaying brass pendulum
    const pendX = CX + Math.sin(this.time * 2.1) * 140;
    drawCylinder25D(ctx, pendX, CY, 26, 12, '#FACC15', '#A16207', '#111111');

    // Magic carpets underneath each player
    for (const p of [...this.players].sort((a, b) => a.y - b.y)) {
      const col = this.ctx.profiles[p.index].color.hex;
      const ang = Math.atan2(p.fy, p.fx);
      drawPartyPlayer(ctx, this.ctx, p, this.time, {
        underlay: () => {
          ctx.save();
          ctx.translate(p.x, p.y - p.z + 10);
          ctx.rotate(ang);
          drawShadow(ctx, 0, 18, 28, 16, 0.24);
          ctx.fillStyle = col;
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.roundRect(-28, -17, 56, 34, 6);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        },
      });
    }

    this.ctx.particles.render(ctx);
    ctx.restore();
  }

  public getHudSnapshot(): ArcadeHudSnapshot {
    return buildHud(this.ctx, this.players, this.timeRemaining, this.bannerTimer > 0 ? this.banner : null, 'GATE');
  }
  public isRoundOver(): RoundResult | null { return this.result; }
  public dispose(): void { this.ctx.particles.clear(); }
}

// ---------------------------------------------------------------------------
// 2. PINBALL BRAWL — Animated Flippers + Mushroom Bumpers + Multiball Fever
// ---------------------------------------------------------------------------
interface Pinball { x: number; y: number; vx: number; vy: number; r: number; gold: boolean; }

export class PinballBrawlGame implements ArcadeGameInstance {
  public readonly worldWidth = WORLD_W;
  public readonly worldHeight = WORLD_H;
  private players: BasePlayer[];
  private balls: Pinball[] = [{ x: CX, y: CY - 120, vx: 260, vy: 220, r: 22, gold: false }];
  private readonly bumpers = [
    { x: CX - 130, y: CY - 60, r: 28 },
    { x: CX + 130, y: CY - 60, r: 28 },
    { x: CX, y: CY + 10, r: 30 },
    { x: CX - 180, y: CY + 95, r: 24 },
    { x: CX + 180, y: CY + 95, r: 24 },
  ];
  private bumperPop = [0, 0, 0, 0, 0];
  private flipperAngle = 0;
  private time = 0;
  private timeRemaining = 48;
  private banner = 'DODGE PINBALLS · HIT BUMPERS FOR +2!';
  private bannerTimer = 2.6;
  private result: RoundResult | null = null;

  constructor(private ctx: GameContext) {
    this.players = createCornerPlayers(ctx, 250, 120);
    ctx.camera.reset(CX, CY, 1);
    ctx.particles.clear();
  }

  public update(dt: number, inputs: PlayerInputState[], vw: number, vh: number): void {
    if (this.result) return;
    this.time += dt;
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.bannerTimer > 0) this.bannerTimer -= dt;
    this.flipperAngle = Math.sin(this.time * 4.5) * 0.42;
    this.bumperPop = this.bumperPop.map((v) => Math.max(0, v - dt * 5));

    // Fever Time MULTIBALL!
    if (this.timeRemaining < 18 && this.balls.length < 2) {
      this.balls.push({ x: CX, y: CY - 140, vx: -290, vy: 250, r: 22, gold: true });
      this.banner = 'MULTIBALL FEVER!';
      this.bannerTimer = 2.0;
      this.ctx.audio.playCupFanfare();
    }

    // Update pinballs
    for (const b of this.balls) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < CX - 340 + b.r) { b.x = CX - 340 + b.r; b.vx = Math.abs(b.vx); this.ctx.audio.playPinCrash(); }
      if (b.x > CX + 340 - b.r) { b.x = CX + 340 - b.r; b.vx = -Math.abs(b.vx); this.ctx.audio.playPinCrash(); }
      if (b.y < CY - 195 + b.r) { b.y = CY - 195 + b.r; b.vy = Math.abs(b.vy); this.ctx.audio.playPinCrash(); }
      if (b.y > CY + 195 - b.r) { b.y = CY + 195 - b.r; b.vy = -Math.abs(b.vy); this.ctx.audio.playPinCrash(); }

      this.bumpers.forEach((bp, idx) => {
        const dx = b.x - bp.x;
        const dy = b.y - bp.y;
        const d = Math.hypot(dx, dy);
        if (d < bp.r + b.r && d > 0.01) {
          const nx = dx / d;
          const ny = dy / d;
          const spd = Math.max(360, Math.hypot(b.vx, b.vy));
          b.vx = nx * spd;
          b.vy = ny * spd;
          b.x = bp.x + nx * (bp.r + b.r + 2);
          b.y = bp.y + ny * (bp.r + b.r + 2);
          this.bumperPop[idx] = 1;
          this.ctx.audio.playPinCrash();
          this.ctx.particles.burst(bp.x, bp.y, '#FACC15', 10, 180, 4);
        }
      });
    }

    for (const p of this.players) {
      if (!p.alive) continue;
      stepPlayerMovement(
        p, inputs[p.index], dt, 1020, 0.22, 660, 410,
        () => this.ctx.audio.playDash(),
        () => this.ctx.audio.playJump(),
      );
      clampRect(p, CX - 335, CX + 335, CY - 190, CY + 190, 0.55);

      // Bumpers launch players AND award +2 on Dash hit!
      this.bumpers.forEach((bp, idx) => {
        const dx = p.x - bp.x;
        const dy = p.y - bp.y;
        const d = Math.hypot(dx, dy);
        if (d < bp.r + 20 && d > 0.01) {
          const nx = dx / d;
          const ny = dy / d;
          p.vx = nx * 490;
          p.vy = ny * 490;
          this.bumperPop[idx] = 1;
          p.score += p.dashTimer > 0 ? 2 : 1;
          this.ctx.audio.playCoin();
        }
      });

      // Pinball knockback
      for (const b of this.balls) {
        const d = Math.hypot(p.x - b.x, p.y - b.y);
        if (d < b.r + 20 && p.hitFlash <= 0 && p.z < 24) {
          p.hp -= 16;
          p.hitFlash = 0.65;
          const ang = Math.atan2(p.y - b.y, p.x - b.x);
          p.vx = Math.cos(ang) * 480;
          p.vy = Math.sin(ang) * 480;
          this.ctx.audio.playHit();
          this.ctx.camera.addShake(9, this.ctx.arcadeSettings.screenShake);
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
      this.result = buildResult(this.ctx, this.players, 'PTS', 'TILTED the Arcade Table!', false);
    }
  }

  public render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    ctx.fillStyle = '#1E1B4B';
    ctx.fillRect(0, 0, vw, vh);
    ctx.save();
    this.ctx.camera.applyTransform(ctx, WORLD_W, WORLD_H, vw, vh);

    drawBlock25D(ctx, CX - 360, CY - 215, 720, 430, 22, '#312E81', '#1E1B4B', '#F472B6', 24);
    fillPatternRect(ctx, 'cyber', CX - 345, CY - 200, 690, 400);

    // Animated bottom flippers
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(CX + side * 125, CY + 175);
      ctx.rotate(side * this.flipperAngle);
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(side === -1 ? 0 : -92, -12, 92, 24, 12);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Mushroom bumpers
    this.bumpers.forEach((bp, idx) => {
      const pop = 1 + this.bumperPop[idx] * 0.22;
      drawCylinder25D(ctx, bp.x, bp.y, bp.r * pop, 14, this.bumperPop[idx] > 0.2 ? '#FEF08A' : '#EC4899', '#9D174D', '#FFFFFF');
    });

    // Pinballs
    for (const b of this.balls) {
      drawShadow(ctx, b.x, b.y + 10, b.r, b.r * 0.6, 0.35);
      const grad = ctx.createRadialGradient(b.x - 6, b.y - 6, 3, b.x, b.y, b.r);
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(1, b.gold ? '#CA8A04' : '#64748B');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#0F172A';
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
    return buildHud(this.ctx, this.players, this.timeRemaining, this.bannerTimer > 0 ? this.banner : null, 'PTS');
  }
  public isRoundOver(): RoundResult | null { return this.result; }
  public dispose(): void { this.ctx.particles.clear(); }
}

// ---------------------------------------------------------------------------
// 3. SHEEP HERD — Physics Sheep Flee Into Your Color Barn Pen (+3!)
// ---------------------------------------------------------------------------
interface Sheep { x: number; y: number; vx: number; vy: number; golden: boolean; }

export class SheepHerdGame implements ArcadeGameInstance {
  public readonly worldWidth = WORLD_W;
  public readonly worldHeight = WORLD_H;
  private players: BasePlayer[];
  private sheep: Sheep[] = [];
  private readonly pens = [
    { x: CX - 295, y: CY + 145 }, // P1 BL
    { x: CX + 295, y: CY + 145 }, // P2 BR
    { x: CX + 295, y: CY - 145 }, // P3 TR
    { x: CX - 295, y: CY - 145 }, // P4 TL
  ];
  private time = 0;
  private timeRemaining = 48;
  private banner = 'HERD FLUFFY SHEEP INTO YOUR COLOR PEN!';
  private bannerTimer = 2.6;
  private result: RoundResult | null = null;

  constructor(private ctx: GameContext) {
    this.players = createCornerPlayers(ctx, 210, 100);
    for (let i = 0; i < 6; i++) this.spawnSheep(i === 0);
    ctx.camera.reset(CX, CY, 1);
    ctx.particles.clear();
  }

  private spawnSheep(golden: boolean): void {
    this.sheep.push({
      x: CX + (Math.random() - 0.5) * 260,
      y: CY + (Math.random() - 0.5) * 160,
      vx: 0,
      vy: 0,
      golden,
    });
  }

  public update(dt: number, inputs: PlayerInputState[], vw: number, vh: number): void {
    if (this.result) return;
    this.time += dt;
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.bannerTimer > 0) this.bannerTimer -= dt;

    for (const p of this.players) {
      stepPlayerMovement(
        p, inputs[p.index], dt, 1020, 0.22, 680, 390,
        () => {
          this.ctx.audio.playDash();
          // Bark pushes nearby sheep farther!
          for (const s of this.sheep) {
            const dx = s.x - p.x;
            const dy = s.y - p.y;
            const d = Math.hypot(dx, dy);
            if (d < 130 && d > 0.01) {
              s.vx += (dx / d) * 380;
              s.vy += (dy / d) * 380;
            }
          }
        },
        () => this.ctx.audio.playJump(),
      );
      clampRect(p, CX - 355, CX + 355, CY - 205, CY + 205, 0.5);
    }

    for (let si = this.sheep.length - 1; si >= 0; si--) {
      const s = this.sheep[si];
      // Flee away from nearby players!
      for (const p of this.players) {
        const dx = s.x - p.x;
        const dy = s.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d < 120 && d > 0.01) {
          const push = (1 - d / 120) * 520;
          s.vx += (dx / d) * push * dt * 2.1;
          s.vy += (dy / d) * push * dt * 2.1;
        }
      }
      s.vx *= Math.pow(0.24, dt);
      s.vy *= Math.pow(0.24, dt);
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.x < CX - 340) { s.x = CX - 340; s.vx = Math.abs(s.vx); }
      if (s.x > CX + 340) { s.x = CX + 340; s.vx = -Math.abs(s.vx); }
      if (s.y < CY - 190) { s.y = CY - 190; s.vy = Math.abs(s.vy); }
      if (s.y > CY + 190) { s.y = CY + 190; s.vy = -Math.abs(s.vy); }

      // Score when sheep enters a player's barn pen!
      let scored = false;
      for (let pi = 0; pi < this.players.length; pi++) {
        const pen = this.pens[pi];
        if (Math.hypot(s.x - pen.x, s.y - pen.y) < 58) {
          const pts = s.golden ? 5 : 2;
          this.players[pi].score += pts;
          this.ctx.audio.playGoal();
          this.ctx.particles.burst(s.x, s.y, s.golden ? '#FACC15' : '#FFFFFF', 16, 200, 5);
          this.ctx.particles.popText(pen.x, pen.y - 26, `+${pts}`, '#FACC15');
          this.sheep.splice(si, 1);
          this.spawnSheep(Math.random() < 0.22);
          scored = true;
          break;
        }
      }
      if (scored) continue;
    }

    this.ctx.particles.update(dt);
    this.ctx.camera.update(this.players, WORLD_W, WORLD_H, vw, vh, dt, 0.94, 1.08);
    if (this.timeRemaining <= 0) {
      this.ctx.audio.playVictory();
      this.result = buildResult(this.ctx, this.players, 'PTS', 'Is the Top Shepherd!', false);
    }
  }

  public render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    ctx.fillStyle = '#15803D';
    ctx.fillRect(0, 0, vw, vh);
    ctx.save();
    this.ctx.camera.applyTransform(ctx, WORLD_W, WORLD_H, vw, vh);

    drawBlock25D(ctx, CX - 380, CY - 220, 760, 440, 20, '#4ADE80', '#16A34A', '#14532D', 24);
    fillPatternRect(ctx, 'grass', CX - 365, CY - 205, 730, 410);

    // 4 Corner color barn pens
    for (let i = 0; i < this.players.length; i++) {
      const pen = this.pens[i];
      const col = this.ctx.profiles[i].color.hex;
      ctx.save();
      ctx.fillStyle = `${col}55`;
      ctx.strokeStyle = col;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(pen.x, pen.y, 56, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PEN', pen.x, pen.y + 4);
      ctx.restore();
    }

    // Fluffy sheep
    for (const s of this.sheep) {
      drawShadow(ctx, s.x, s.y + 10, 18, 11, 0.28);
      ctx.fillStyle = s.golden ? '#FACC15' : '#FFFFFF';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(s.x - 6, s.y, 11, 0, Math.PI * 2);
      ctx.arc(s.x + 6, s.y, 11, 0, Math.PI * 2);
      ctx.arc(s.x, s.y - 6, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.arc(s.x + 9, s.y - 2, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const p of [...this.players].sort((a, b) => a.y - b.y)) {
      drawPartyPlayer(ctx, this.ctx, p, this.time);
    }

    this.ctx.particles.render(ctx);
    ctx.restore();
  }

  public getHudSnapshot(): ArcadeHudSnapshot {
    return buildHud(this.ctx, this.players, this.timeRemaining, this.bannerTimer > 0 ? this.banner : null, 'PTS');
  }
  public isRoundOver(): RoundResult | null { return this.result; }
  public dispose(): void { this.ctx.particles.clear(); }
}

// ---------------------------------------------------------------------------
// 4. PAINT BOMB — 16×10 Territory Turf Grid + Exploding Barrels + Cleaner Bot
// ---------------------------------------------------------------------------
interface Barrel { x: number; y: number; }

export class PaintBombGame implements ArcadeGameInstance {
  public readonly worldWidth = WORLD_W;
  public readonly worldHeight = WORLD_H;
  private players: BasePlayer[];
  private readonly cols = 16;
  private readonly rows = 10;
  private readonly tw = 44;
  private readonly th = 38;
  private grid: number[];
  private barrels: Barrel[] = [
    { x: CX - 130, y: CY },
    { x: CX + 130, y: CY },
  ];
  private cleaner = { x: CX, y: CY - 120, vx: 130, vy: 95 };
  private time = 0;
  private timeRemaining = 45;
  private banner = 'PAINT THE FLOOR · DASH BARRELS FOR 3×3 SPLASH!';
  private bannerTimer = 2.6;
  private result: RoundResult | null = null;

  constructor(private ctx: GameContext) {
    this.players = createCornerPlayers(ctx, 220, 115);
    this.grid = new Array(this.cols * this.rows).fill(-1);
    ctx.camera.reset(CX, CY, 1);
    ctx.particles.clear();
  }

  private ox(): number { return CX - (this.cols * this.tw) / 2; }
  private oy(): number { return CY - (this.rows * this.th) / 2; }

  private paintCell(c: number, r: number, owner: number): void {
    if (c < 0 || c >= this.cols || r < 0 || r >= this.rows) return;
    this.grid[r * this.cols + c] = owner;
  }

  public update(dt: number, inputs: PlayerInputState[], vw: number, vh: number): void {
    if (this.result) return;
    this.time += dt;
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.bannerTimer > 0) this.bannerTimer -= dt;

    // Roaming cleaning robot erases painted tiles!
    this.cleaner.x += this.cleaner.vx * dt;
    this.cleaner.y += this.cleaner.vy * dt;
    if (this.cleaner.x < this.ox() + 26 || this.cleaner.x > this.ox() + this.cols * this.tw - 26) this.cleaner.vx *= -1;
    if (this.cleaner.y < this.oy() + 26 || this.cleaner.y > this.oy() + this.rows * this.th - 26) this.cleaner.vy *= -1;
    const cc = Math.floor((this.cleaner.x - this.ox()) / this.tw);
    const cr = Math.floor((this.cleaner.y - this.oy()) / this.th);
    this.paintCell(cc, cr, -1);

    for (const p of this.players) {
      stepPlayerMovement(
        p, inputs[p.index], dt, 1020, 0.22, 690, 380,
        () => this.ctx.audio.playDash(),
        () => this.ctx.audio.playJump(),
      );
      clampRect(p, this.ox() + 18, this.ox() + this.cols * this.tw - 18, this.oy() + 18, this.oy() + this.rows * this.th - 18, 0.5);

      const c = Math.floor((p.x - this.ox()) / this.tw);
      const r = Math.floor((p.y - this.oy()) / this.th);
      this.paintCell(c, r, p.index);

      // Explode paint barrels for giant 3x3 splash!
      for (let bi = this.barrels.length - 1; bi >= 0; bi--) {
        const b = this.barrels[bi];
        if (Math.hypot(p.x - b.x, p.y - b.y) < 34) {
          this.barrels.splice(bi, 1);
          const bc = Math.floor((b.x - this.ox()) / this.tw);
          const br = Math.floor((b.y - this.oy()) / this.th);
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              this.paintCell(bc + dc, br + dr, p.index);
            }
          }
          this.ctx.audio.playPaintSplash();
          this.ctx.camera.addShake(8, this.ctx.arcadeSettings.screenShake);
          this.ctx.particles.burst(b.x, b.y, this.ctx.profiles[p.index].color.hex, 24, 260, 6);
          this.barrels.push({
            x: this.ox() + 60 + Math.random() * (this.cols * this.tw - 120),
            y: this.oy() + 50 + Math.random() * (this.rows * this.th - 100),
          });
        }
      }
    }

    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        resolvePlayerBump(this.players[i], this.players[j], 44, 300, 1.5);
      }
    }

    // Recompute live territory scores
    for (const p of this.players) p.score = 0;
    for (const cell of this.grid) {
      if (cell >= 0 && this.players[cell]) this.players[cell].score += 1;
    }

    this.ctx.particles.update(dt);
    this.ctx.camera.update(this.players, WORLD_W, WORLD_H, vw, vh, dt, 0.94, 1.08);
    if (this.timeRemaining <= 0) {
      this.ctx.audio.playVictory();
      this.result = buildResult(this.ctx, this.players, 'TILES', 'Painted the Factory!', false);
    }
  }

  public render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, vw, vh);
    ctx.save();
    this.ctx.camera.applyTransform(ctx, WORLD_W, WORLD_H, vw, vh);

    drawBlock25D(ctx, this.ox() - 12, this.oy() - 12, this.cols * this.tw + 24, this.rows * this.th + 24, 18, '#E2E8F0', '#94A3B8', '#111111', 16);
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const owner = this.grid[r * this.cols + c];
        ctx.fillStyle = owner >= 0 ? this.ctx.profiles[owner].color.hex : (r + c) % 2 === 0 ? '#FFFFFF' : '#F1F5F9';
        ctx.fillRect(this.ox() + c * this.tw, this.oy() + r * this.th, this.tw - 1, this.th - 1);
      }
    }

    // Paint barrels
    for (const b of this.barrels) {
      drawCylinder25D(ctx, b.x, b.y, 18, 16, '#FACC15', '#CA8A04', '#111111');
      ctx.fillStyle = '#111111';
      ctx.font = '900 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('SPL', b.x, b.y);
    }

    // Cleaning robot
    drawCylinder25D(ctx, this.cleaner.x, this.cleaner.y, 20, 8, '#E2E8F0', '#64748B', '#0F172A');
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(this.cleaner.x, this.cleaner.y - 2, 5, 0, Math.PI * 2);
    ctx.fill();

    for (const p of [...this.players].sort((a, b) => a.y - b.y)) {
      drawPartyPlayer(ctx, this.ctx, p, this.time);
    }

    this.ctx.particles.render(ctx);
    ctx.restore();
  }

  public getHudSnapshot(): ArcadeHudSnapshot {
    const total = this.cols * this.rows;
    const pcts = this.players.map((p) => Math.round((p.score / total) * 100));
    return buildHud(this.ctx, this.players, this.timeRemaining, this.bannerTimer > 0 ? this.banner : null, 'TILES', false, {
      territoryPcts: pcts,
    });
  }
  public isRoundOver(): RoundResult | null { return this.result; }
  public dispose(): void { this.ctx.particles.clear(); }
}

// ---------------------------------------------------------------------------
// 5. RHYTHM FLOOR — Pulsing 8×5 LED Equalizer Tiles Drop After Beat Warning!
// ---------------------------------------------------------------------------
interface DiscoTile { col: number; row: number; cx: number; cy: number; state: 'on' | 'warn' | 'off'; timer: number; color: string; }

export class RhythmFloorGame implements ArcadeGameInstance {
  public readonly worldWidth = WORLD_W;
  public readonly worldHeight = WORLD_H;
  private players: BasePlayer[];
  private tiles: DiscoTile[] = [];
  private readonly cols = 8;
  private readonly rows = 5;
  private readonly tw = 84;
  private readonly th = 68;
  private beatTimer = 2.6;
  private time = 0;
  private timeRemaining = 48;
  private banner = 'STAY OFF FLASHING RED TILES BEFORE THE DROP!';
  private bannerTimer = 2.6;
  private result: RoundResult | null = null;

  constructor(private ctx: GameContext) {
    this.players = createCornerPlayers(ctx, 210, 105);
    const colors = ['#A855F7', '#EC4899', '#38BDF8', '#22C55E', '#FACC15'];
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        this.tiles.push({
          col: c,
          row: r,
          cx: CX + (c - (this.cols - 1) / 2) * this.tw,
          cy: CY + (r - (this.rows - 1) / 2) * this.th,
          state: 'on',
          timer: 0,
          color: colors[(r + c) % colors.length],
        });
      }
    }
    ctx.camera.reset(CX, CY, 1);
    ctx.particles.clear();
  }

  private tileUnder(x: number, y: number): DiscoTile | undefined {
    return this.tiles.find((t) => t.state !== 'off' && Math.abs(x - t.cx) <= this.tw * 0.56 && Math.abs(y - t.cy) <= this.th * 0.58);
  }

  public update(dt: number, inputs: PlayerInputState[], vw: number, vh: number): void {
    if (this.result) return;
    this.time += dt;
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.bannerTimer > 0) this.bannerTimer -= dt;

    // Beat pulse drops random tiles after 2s warning!
    if (this.time > 2.4) {
      this.beatTimer -= dt;
      if (this.beatTimer <= 0) {
        const dropCount = this.timeRemaining < 18 ? 7 : 5;
        const onTiles = this.tiles.filter((t) => t.state === 'on');
        for (let i = 0; i < dropCount && onTiles.length > 10; i++) {
          const idx = Math.floor(Math.random() * onTiles.length);
          const t = onTiles.splice(idx, 1)[0];
          t.state = 'warn';
          t.timer = 1.85;
        }
        this.ctx.audio.playBombPlace();
        this.beatTimer = this.timeRemaining < 18 ? 2.1 : 3.0;
      }
    }

    for (const t of this.tiles) {
      if (t.state === 'warn') {
        t.timer -= dt;
        if (t.timer <= 0) {
          t.state = 'off';
          t.timer = 2.6; // respawns back after 2.6s!
          this.ctx.particles.burst(t.cx, t.cy, '#EF4444', 10, 150, 5);
        }
      } else if (t.state === 'off') {
        t.timer -= dt;
        if (t.timer <= 0) t.state = 'on';
      }
    }

    for (const p of this.players) {
      if (!p.alive) continue;
      stepPlayerMovement(
        p, inputs[p.index], dt, 1020, 0.22, 660, 440,
        () => this.ctx.audio.playDash(),
        () => this.ctx.audio.playJump(),
      );
      clampRect(p, CX - 330, CX + 330, CY - 165, CY + 165, 0.5);
      p.score += dt * 1.0;

      if (this.time > 1.8 && p.z < 4 && !this.tileUnder(p.x, p.y)) {
        p.alive = false;
        p.eliminatedAt = this.time;
        this.ctx.audio.playEliminate();
        this.ctx.camera.addShake(11, this.ctx.arcadeSettings.screenShake);
        this.ctx.particles.burst(p.x, p.y, '#EC4899', 22, 260, 6);
        this.ctx.particles.popText(p.x, p.y - 24, 'DROPPED!', '#F472B6');
      }
    }

    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        if (this.players[i].alive && this.players[j].alive) {
          resolvePlayerBump(this.players[i], this.players[j], 46, 360, 1.7);
        }
      }
    }

    this.ctx.particles.update(dt);
    this.ctx.camera.update(this.players.filter((p) => p.alive), WORLD_W, WORLD_H, vw, vh, dt, 0.94, 1.08);
    if (this.players.filter((p) => p.alive).length <= 1 || this.timeRemaining <= 0) {
      this.ctx.audio.playVictory();
      this.result = buildResult(this.ctx, this.players, 'PTS', 'Owns the Dance Floor!', true);
    }
  }

  public render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    ctx.fillStyle = '#09021A';
    ctx.fillRect(0, 0, vw, vh);
    ctx.save();
    this.ctx.camera.applyTransform(ctx, WORLD_W, WORLD_H, vw, vh);

    // Disco equalizer LED tiles
    for (const t of this.tiles) {
      if (t.state === 'off') continue;
      const blink = t.state === 'warn' && Math.floor(this.time * 14) % 2 === 0;
      const top = t.state === 'warn' ? (blink ? '#EF4444' : '#FCA5A5') : t.color;
      drawBlock25D(ctx, t.cx - this.tw / 2 + 2, t.cy - this.th / 2 + 2, this.tw - 4, this.th - 4, 12, top, '#1E1B4B', '#0F172A', 10);
      if (t.state === 'warn') {
        ctx.fillStyle = '#111111';
        ctx.font = '900 18px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('!', t.cx, t.cy);
      }
    }

    for (const p of [...this.players].sort((a, b) => a.y - b.y)) {
      drawPartyPlayer(ctx, this.ctx, p, this.time);
    }

    this.ctx.particles.render(ctx);
    ctx.restore();
  }

  public getHudSnapshot(): ArcadeHudSnapshot {
    return buildHud(this.ctx, this.players, this.timeRemaining, this.bannerTimer > 0 ? this.banner : null, 'PTS');
  }
  public isRoundOver(): RoundResult | null { return this.result; }
  public dispose(): void { this.ctx.particles.clear(); }
}
