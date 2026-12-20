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
  drawStar,
  resolvePlayerBump,
  stepPlayerMovement,
  WORLD_H,
  WORLD_W,
} from './partyHelpers';

// ---------------------------------------------------------------------------
// 1. DONUT DASH — Counter Conveyor Belts + Own Order Windows + Rolling Pin
// ---------------------------------------------------------------------------
interface DonutItem { x: number; y: number; belt: 0 | 1; color: string; value: number; }

export class DonutDashGame implements ArcadeGameInstance {
  public readonly worldWidth = WORLD_W;
  public readonly worldHeight = WORLD_H;
  private players: BasePlayer[];
  private carrying: (string | null)[];
  private carryVal: number[];
  private donuts: DonutItem[] = [];
  private spawnTimer = 0.5;
  private pinX = CX - 260;
  private pinDir = 1;
  private time = 0;
  private timeRemaining = 48;
  private readonly windows = [
    { x: CX - 290, y: CY + 170 }, // P1 BL
    { x: CX + 290, y: CY + 170 }, // P2 BR
    { x: CX + 290, y: CY - 170 }, // P3 TR
    { x: CX - 290, y: CY - 170 }, // P4 TL
  ];
  private banner = 'DELIVER DONUTS TO YOUR COLOR WINDOW!';
  private bannerTimer = 2.6;
  private result: RoundResult | null = null;

  constructor(private ctx: GameContext) {
    this.players = createCornerPlayers(ctx, 210, 120);
    this.carrying = this.players.map(() => null);
    this.carryVal = this.players.map(() => 0);
    ctx.camera.reset(CX, CY, 1);
    ctx.particles.clear();
  }

  public update(dt: number, inputs: PlayerInputState[], vw: number, vh: number): void {
    if (this.result) return;
    this.time += dt;
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.bannerTimer > 0) this.bannerTimer -= dt;

    // Rolling pin sweeper patrolling center
    this.pinX += this.pinDir * (this.timeRemaining < 15 ? 250 : 180) * dt;
    if (this.pinX > CX + 250) this.pinDir = -1;
    if (this.pinX < CX - 250) this.pinDir = 1;

    // Conveyor donut spawning
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.donuts.length < 7) {
      const belt: 0 | 1 = Math.random() < 0.5 ? 0 : 1;
      const gold = Math.random() < 0.28;
      this.donuts.push({
        x: belt === 0 ? CX - 320 : CX + 320,
        y: belt === 0 ? CY - 66 : CY + 66,
        belt,
        color: gold ? '#FACC15' : Math.random() < 0.5 ? '#F472B6' : '#38BDF8',
        value: gold ? 4 : 2,
      });
      this.spawnTimer = 1.25;
    }

    for (let i = this.donuts.length - 1; i >= 0; i--) {
      const d = this.donuts[i];
      d.x += (d.belt === 0 ? 1 : -1) * 125 * dt;
      if (Math.abs(d.x - CX) > 350) this.donuts.splice(i, 1);
    }

    for (const p of this.players) {
      stepPlayerMovement(
        p, inputs[p.index], dt, 1020, 0.22, 660, 400,
        () => this.ctx.audio.playDash(),
        () => this.ctx.audio.playJump(),
      );
      clampRect(p, CX - 355, CX + 355, CY - 205, CY + 205, 0.5);

      // Conveyor belt push when standing on belts
      if (p.z < 8) {
        if (Math.abs(p.y - (CY - 66)) < 26) p.vx += 240 * dt;
        if (Math.abs(p.y - (CY + 66)) < 26) p.vx -= 240 * dt;
      }

      // Rolling pin knockback
      if (p.z < 20 && Math.abs(p.y - CY) < 22 && Math.abs(p.x - this.pinX) < 38 && p.hitFlash <= 0) {
        p.vy = p.y < CY ? -360 : 360;
        p.hitFlash = 0.6;
        p.stunTimer = 0.25;
        this.ctx.audio.playWoodTap();
        this.ctx.camera.addShake(6, this.ctx.arcadeSettings.screenShake);
      }

      // Pick up donut if empty-handed
      if (!this.carrying[p.index]) {
        for (let di = this.donuts.length - 1; di >= 0; di--) {
          const d = this.donuts[di];
          if (Math.hypot(p.x - d.x, p.y - d.y) < 32) {
            this.donuts.splice(di, 1);
            this.carrying[p.index] = d.color;
            this.carryVal[p.index] = d.value;
            this.ctx.audio.playPowerup();
            this.ctx.particles.burst(d.x, d.y, d.color, 10, 140, 4);
            break;
          }
        }
      } else {
        // Deliver to OWN color window!
        const w = this.windows[p.index];
        if (Math.hypot(p.x - w.x, p.y - w.y) < 52) {
          const pts = this.carryVal[p.index];
          p.score += pts;
          this.carrying[p.index] = null;
          this.carryVal[p.index] = 0;
          this.ctx.audio.playGoal();
          this.ctx.particles.burst(w.x, w.y, this.ctx.profiles[p.index].color.hex, 18, 220, 5);
          this.ctx.particles.popText(w.x, w.y - 30, `+${pts}`, '#FACC15');
        }
      }
    }

    // Dash steals rival's carried donut!
    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i];
        const b = this.players[j];
        if (resolvePlayerBump(a, b, 46, 330, 1.6)) {
          if (a.dashTimer > 0 && this.carrying[b.index] && !this.carrying[a.index]) {
            this.carrying[a.index] = this.carrying[b.index];
            this.carryVal[a.index] = this.carryVal[b.index];
            this.carrying[b.index] = null;
            this.carryVal[b.index] = 0;
            this.ctx.audio.playSlap();
            this.ctx.particles.popText(a.x, a.y - 34, 'STOLEN!', '#FACC15');
          } else if (b.dashTimer > 0 && this.carrying[a.index] && !this.carrying[b.index]) {
            this.carrying[b.index] = this.carrying[a.index];
            this.carryVal[b.index] = this.carryVal[a.index];
            this.carrying[a.index] = null;
            this.carryVal[a.index] = 0;
            this.ctx.audio.playSlap();
            this.ctx.particles.popText(b.x, b.y - 34, 'STOLEN!', '#FACC15');
          }
        }
      }
    }

    this.ctx.particles.update(dt);
    this.ctx.camera.update(this.players, WORLD_W, WORLD_H, vw, vh, dt, 0.94, 1.08);
    if (this.timeRemaining <= 0) {
      this.ctx.audio.playVictory();
      this.result = buildResult(this.ctx, this.players, 'PTS', 'Is the Master Baker!', false);
    }
  }

  public render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    ctx.fillStyle = '#FCE7F3';
    ctx.fillRect(0, 0, vw, vh);
    ctx.save();
    this.ctx.camera.applyTransform(ctx, WORLD_W, WORLD_H, vw, vh);

    drawBlock25D(ctx, CX - 380, CY - 220, 760, 440, 20, '#FFF1F2', '#FBCFE8', '#9D174D', 24);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(CX - 365, CY - 205, 730, 410, 18);
    ctx.clip();
    fillPatternRect(ctx, 'kitchen', CX - 365, CY - 205, 730, 410);
    ctx.restore();

    // 2 counter-moving conveyor belts
    for (const [idx, by] of [[0, CY - 66], [1, CY + 66]] as const) {
      drawBlock25D(ctx, CX - 340, by - 26, 680, 52, 8, '#334155', '#0F172A', '#111111', 8);
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 3;
      const offset = (this.time * (idx === 0 ? 125 : -125)) % 44;
      for (let x = CX - 320 + offset; x < CX + 320; x += 44) {
        ctx.beginPath();
        ctx.moveTo(x, by - 16);
        ctx.lineTo(x + (idx === 0 ? 10 : -10), by);
        ctx.lineTo(x, by + 16);
        ctx.stroke();
      }
    }

    // Color-coded player delivery windows
    for (let i = 0; i < this.players.length; i++) {
      const w = this.windows[i];
      const col = this.ctx.profiles[i].color.hex;
      drawCylinder25D(ctx, w.x, w.y, 38, 10, col, '#111111', '#111111');
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('DROP', w.x, w.y);
    }

    // Rolling pin hazard
    drawBlock25D(ctx, this.pinX - 38, CY - 16, 76, 32, 10, '#D97706', '#78350F', '#111111', 12);

    // Donuts on belts
    for (const d of this.donuts) {
      drawShadow(ctx, d.x, d.y + 8, 15, 9, 0.3);
      ctx.fillStyle = d.color;
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(d.x, d.y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.arc(d.x, d.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const p of [...this.players].sort((a, b) => a.y - b.y)) {
      const held = this.carrying[p.index];
      drawPartyPlayer(ctx, this.ctx, p, this.time, {
        chefHat: true,
        overlay: () => {
          if (held) {
            ctx.fillStyle = held;
            ctx.strokeStyle = '#78350F';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(p.x, p.y - p.z - 62, 11, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        },
      });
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
// 2. SUSHI CATCH — Kaiten Oval Belt + Dragon Rolls + Spicy Wasabi Bombs
// ---------------------------------------------------------------------------
interface SushiPlate { angle: number; kind: 'salmon' | 'tuna' | 'dragon' | 'wasabi'; }

export class SushiCatchGame implements ArcadeGameInstance {
  public readonly worldWidth = WORLD_W;
  public readonly worldHeight = WORLD_H;
  private players: BasePlayer[];
  private plates: SushiPlate[] = [];
  private time = 0;
  private timeRemaining = 46;
  private banner = 'EAT GOLDEN DRAGON (+4) · AVOID WASABI!';
  private bannerTimer = 2.6;
  private result: RoundResult | null = null;

  constructor(private ctx: GameContext) {
    this.players = createCornerPlayers(ctx, 210, 120);
    for (let i = 0; i < 10; i++) {
      this.plates.push({ angle: (i * Math.PI * 2) / 10, kind: this.randomKind() });
    }
    ctx.camera.reset(CX, CY, 1);
    ctx.particles.clear();
  }

  private randomKind(): SushiPlate['kind'] {
    const r = Math.random();
    if (r < 0.22) return 'wasabi';
    if (r < 0.38) return 'dragon';
    if (r < 0.68) return 'tuna';
    return 'salmon';
  }

  public update(dt: number, inputs: PlayerInputState[], vw: number, vh: number): void {
    if (this.result) return;
    this.time += dt;
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.bannerTimer > 0) this.bannerTimer -= dt;

    const beltSpeed = this.timeRemaining < 15 ? 1.15 : 0.72;
    for (const pl of this.plates) pl.angle += dt * beltSpeed;

    for (const p of this.players) {
      stepPlayerMovement(
        p, inputs[p.index], dt, 1020, 0.22, 660, 410,
        () => this.ctx.audio.playDash(),
        () => this.ctx.audio.playJump(),
      );
      clampRect(p, CX - 355, CX + 355, CY - 205, CY + 205, 0.5);

      for (const pl of this.plates) {
        const px = CX + Math.cos(pl.angle) * 235;
        const py = CY + Math.sin(pl.angle) * 128;
        if (Math.hypot(p.x - px, p.y - py) < 34) {
          if (pl.kind === 'wasabi') {
            p.stunTimer = 0.85;
            p.hitFlash = 0.7;
            p.score = Math.max(0, p.score - 1);
            this.ctx.audio.playHit();
            this.ctx.particles.burst(px, py, '#4ADE80', 14, 200, 5);
            this.ctx.particles.popText(p.x, p.y - 34, 'SPICY!', '#4ADE80');
          } else {
            const pts = pl.kind === 'dragon' ? 4 : pl.kind === 'tuna' ? 2 : 1;
            p.score += pts;
            this.ctx.audio.playCoin();
            this.ctx.particles.burst(px, py, pl.kind === 'dragon' ? '#FACC15' : '#FB7185', 14, 180, 5);
            this.ctx.particles.popText(p.x, p.y - 32, `+${pts}`, '#FACC15');
          }
          pl.kind = this.randomKind();
        }
      }
    }

    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        resolvePlayerBump(this.players[i], this.players[j], 46, 320, 1.5);
      }
    }

    this.ctx.particles.update(dt);
    this.ctx.camera.update(this.players, WORLD_W, WORLD_H, vw, vh, dt, 0.94, 1.08);
    if (this.timeRemaining <= 0) {
      this.ctx.audio.playVictory();
      this.result = buildResult(this.ctx, this.players, 'PTS', 'Is the Sushi Champion!', false);
    }
  }

  public render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    ctx.fillStyle = '#451A03';
    ctx.fillRect(0, 0, vw, vh);
    ctx.save();
    this.ctx.camera.applyTransform(ctx, WORLD_W, WORLD_H, vw, vh);

    drawBlock25D(ctx, CX - 380, CY - 220, 760, 440, 20, '#F5F5F4', '#D6D3D1', '#451A03', 24);
    fillPatternRect(ctx, 'wood', CX - 365, CY - 205, 730, 410);

    // Oval Kaiten sushi bar track
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 56;
    ctx.beginPath();
    ctx.ellipse(CX, CY, 235, 128, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Inner chef bar island
    drawCylinder25D(ctx, CX, CY, 118, 12, '#78350F', '#451A03', '#111111');
    ctx.fillStyle = '#FEF08A';
    ctx.font = '900 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('KAITEN BAR', CX, CY);

    // Sushi plates
    for (const pl of this.plates) {
      const px = CX + Math.cos(pl.angle) * 235;
      const py = CY + Math.sin(pl.angle) * 128;
      drawCylinder25D(ctx, px, py, 20, 5, '#FFFFFF', '#CBD5E1', '#0F172A');
      if (pl.kind === 'salmon') {
        ctx.fillStyle = '#FB923C';
        ctx.beginPath(); ctx.roundRect(px - 12, py - 8, 24, 14, 5); ctx.fill();
      } else if (pl.kind === 'tuna') {
        ctx.fillStyle = '#E11D48';
        ctx.beginPath(); ctx.roundRect(px - 12, py - 8, 24, 14, 5); ctx.fill();
      } else if (pl.kind === 'dragon') {
        ctx.fillStyle = '#FACC15';
        ctx.beginPath(); ctx.arc(px, py, 12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#111111';
        ctx.font = '900 10px sans-serif';
        ctx.fillText('+4', px, py);
      } else {
        ctx.fillStyle = '#22C55E';
        ctx.beginPath(); ctx.arc(px, py, 11, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#111111';
        ctx.font = '900 11px sans-serif';
        ctx.fillText('!', px, py);
      }
    }

    for (const p of [...this.players].sort((a, b) => a.y - b.y)) {
      drawPartyPlayer(ctx, this.ctx, p, this.time, { chefHat: true });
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
// 3. BUBBLE POP PARTY — Splitting Rainbow Mega Bubble + Pufferfish + Combos
// ---------------------------------------------------------------------------
interface Bubble { x: number; y: number; vx: number; vy: number; r: number; value: number; mega: boolean; color: string; }

export class BubblePopPartyGame implements ArcadeGameInstance {
  public readonly worldWidth = WORLD_W;
  public readonly worldHeight = WORLD_H;
  private players: BasePlayer[];
  private bubbles: Bubble[] = [];
  private puffer = { x: CX - 200, y: CY, vx: 145, vy: 110 };
  private spawnTimer = 0.8;
  private time = 0;
  private timeRemaining = 46;
  private banner = 'POP RAINBOW MEGA BUBBLES · DODGE PUFFERFISH!';
  private bannerTimer = 2.6;
  private result: RoundResult | null = null;

  constructor(private ctx: GameContext) {
    this.players = createCornerPlayers(ctx, 210, 120);
    this.spawnBubble(true);
    this.spawnBubble(false);
    this.spawnBubble(false);
    ctx.camera.reset(CX, CY, 1);
    ctx.particles.clear();
  }

  private spawnBubble(mega: boolean, x?: number, y?: number): void {
    const ang = Math.random() * Math.PI * 2;
    this.bubbles.push({
      x: x ?? CX + (Math.random() - 0.5) * 460,
      y: y ?? CY + (Math.random() - 0.5) * 260,
      vx: Math.cos(ang) * (mega ? 55 : 105),
      vy: Math.sin(ang) * (mega ? 55 : 105),
      r: mega ? 34 : 18,
      value: mega ? 3 : 1,
      mega,
      color: mega ? '#F472B6' : '#7DD3FC',
    });
  }

  public update(dt: number, inputs: PlayerInputState[], vw: number, vh: number): void {
    if (this.result) return;
    this.time += dt;
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.bannerTimer > 0) this.bannerTimer -= dt;

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.bubbles.length < 10) {
      this.spawnBubble(Math.random() < 0.25);
      this.spawnTimer = 1.45;
    }

    // Spiky pufferfish bounces around
    this.puffer.x += this.puffer.vx * dt;
    this.puffer.y += this.puffer.vy * dt;
    if (this.puffer.x < CX - 325 || this.puffer.x > CX + 325) this.puffer.vx *= -1;
    if (this.puffer.y < CY - 175 || this.puffer.y > CY + 175) this.puffer.vy *= -1;

    for (const b of this.bubbles) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < CX - 340 || b.x > CX + 340) b.vx *= -1;
      if (b.y < CY - 185 || b.y > CY + 185) b.vy *= -1;
    }

    for (const p of this.players) {
      stepPlayerMovement(
        p, inputs[p.index], dt, 1020, 0.24, 670, 410,
        () => this.ctx.audio.playDash(),
        () => this.ctx.audio.playJump(),
      );
      clampRect(p, CX - 355, CX + 355, CY - 205, CY + 205, 0.55);

      // Pufferfish stun
      if (Math.hypot(p.x - this.puffer.x, p.y - this.puffer.y) < 42 && p.hitFlash <= 0) {
        p.stunTimer = 0.65;
        p.hitFlash = 0.8;
        const ang = Math.atan2(p.y - this.puffer.y, p.x - this.puffer.x);
        p.vx = Math.cos(ang) * 420;
        p.vy = Math.sin(ang) * 420;
        this.ctx.audio.playHit();
        this.ctx.camera.addShake(7, this.ctx.arcadeSettings.screenShake);
      }

      // Pop bubbles!
      for (let bi = this.bubbles.length - 1; bi >= 0; bi--) {
        const b = this.bubbles[bi];
        if (Math.hypot(p.x - b.x, p.y - b.y) < b.r + 22) {
          this.bubbles.splice(bi, 1);
          p.combo += 1;
          p.comboTimer = 2.4;
          const pts = b.value + (p.combo >= 3 ? 1 : 0);
          p.score += pts;
          this.ctx.audio.playCoin();
          this.ctx.particles.burst(b.x, b.y, b.mega ? '#FDE047' : '#BAE6FD', 14, 190, 5);
          this.ctx.particles.popText(b.x, b.y - 20, `+${pts}`, b.mega ? '#FACC15' : '#FFFFFF');
          // Rainbow Mega Bubble splits into 4 mini bubbles!
          if (b.mega) {
            for (let k = 0; k < 4; k++) {
              this.spawnBubble(false, b.x + Math.cos(k * 1.57) * 26, b.y + Math.sin(k * 1.57) * 26);
            }
          }
        }
      }
    }

    this.ctx.particles.update(dt);
    this.ctx.camera.update(this.players, WORLD_W, WORLD_H, vw, vh, dt, 0.94, 1.08);
    if (this.timeRemaining <= 0) {
      this.ctx.audio.playVictory();
      this.result = buildResult(this.ctx, this.players, 'PTS', 'Popped Them All!', false);
    }
  }

  public render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    ctx.fillStyle = '#E0F2FE';
    ctx.fillRect(0, 0, vw, vh);
    ctx.save();
    this.ctx.camera.applyTransform(ctx, WORLD_W, WORLD_H, vw, vh);

    drawBlock25D(ctx, CX - 380, CY - 220, 760, 440, 20, '#BAE6FD', '#38BDF8', '#0284C7', 26);
    fillPatternRect(ctx, 'ice', CX - 365, CY - 205, 730, 410);

    // Pufferfish
    drawShadow(ctx, this.puffer.x, this.puffer.y + 12, 26, 16, 0.25);
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(this.puffer.x, this.puffer.y, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    for (let k = 0; k < 8; k++) {
      const a = k * 0.785 + this.time * 2;
      ctx.beginPath();
      ctx.moveTo(this.puffer.x + Math.cos(a) * 22, this.puffer.y + Math.sin(a) * 22);
      ctx.lineTo(this.puffer.x + Math.cos(a) * 32, this.puffer.y + Math.sin(a) * 32);
      ctx.stroke();
    }

    // Floating soap bubbles
    for (const b of this.bubbles) {
      ctx.save();
      ctx.fillStyle = b.mega ? 'rgba(244,114,182,0.5)' : 'rgba(255,255,255,0.45)';
      ctx.strokeStyle = b.mega ? '#FDE047' : '#FFFFFF';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(b.x - b.r * 0.32, b.y - b.r * 0.32, b.r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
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
// 4. FLAG FRENZY — Neutral Golden Banner + Drop/Bounce Physics + Hedge Walls
// ---------------------------------------------------------------------------
export class FlagFrenzyGame implements ArcadeGameInstance {
  public readonly worldWidth = WORLD_W;
  public readonly worldHeight = WORLD_H;
  private players: BasePlayer[];
  private flag = { x: CX, y: CY, vx: 0, vy: 0, carrier: -1, cooldown: 0 };
  private time = 0;
  private timeRemaining = 48;
  private banner = 'HOLD THE GOLDEN FLAG · RAM TO STEAL!';
  private bannerTimer = 2.6;
  private result: RoundResult | null = null;

  constructor(private ctx: GameContext) {
    this.players = createCornerPlayers(ctx, 240, 130);
    ctx.camera.reset(CX, CY, 1);
    ctx.particles.clear();
  }

  public update(dt: number, inputs: PlayerInputState[], vw: number, vh: number): void {
    if (this.result) return;
    this.time += dt;
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.bannerTimer > 0) this.bannerTimer -= dt;
    this.flag.cooldown = Math.max(0, this.flag.cooldown - dt);

    const wallOffset = Math.sin(this.time * 1.1) * 75;
    const walls = [
      { x: CX - 135, y: CY + wallOffset - 45, w: 26, h: 90 },
      { x: CX + 109, y: CY - wallOffset - 45, w: 26, h: 90 },
    ];

    for (const p of this.players) {
      const slow = this.flag.carrier === p.index ? 0.88 : 1;
      stepPlayerMovement(
        p, inputs[p.index], dt, 1020 * slow, 0.22, 660 * slow, 400,
        () => this.ctx.audio.playDash(),
        () => this.ctx.audio.playJump(),
      );
      clampRect(p, CX - 355, CX + 355, CY - 205, CY + 205, 0.55);

      for (const w of walls) {
        if (p.x > w.x - 20 && p.x < w.x + w.w + 20 && p.y > w.y - 16 && p.y < w.y + w.h + 16) {
          p.x = p.x < w.x + w.w / 2 ? w.x - 20 : w.x + w.w + 20;
        }
      }

      if (this.flag.carrier === -1 && this.flag.cooldown <= 0 && Math.hypot(p.x - this.flag.x, p.y - this.flag.y) < 34) {
        this.flag.carrier = p.index;
        this.ctx.audio.playPowerup();
        this.ctx.particles.burst(p.x, p.y, '#FACC15', 16, 200, 5);
        this.ctx.particles.popText(p.x, p.y - 34, 'GOT FLAG!', '#FACC15');
      }
    }

    if (this.flag.carrier >= 0) {
      const holder = this.players[this.flag.carrier];
      this.flag.x = holder.x;
      this.flag.y = holder.y - holder.z - 42;
      holder.score += dt * 3.0;
    } else {
      this.flag.x += this.flag.vx * dt;
      this.flag.y += this.flag.vy * dt;
      this.flag.vx *= Math.pow(0.25, dt);
      this.flag.vy *= Math.pow(0.25, dt);
      if (this.flag.x < CX - 330 || this.flag.x > CX + 330) this.flag.vx *= -0.7;
      if (this.flag.y < CY - 180 || this.flag.y > CY + 180) this.flag.vy *= -0.7;
    }

    // Ram carrier to knock the flag flying loose!
    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i];
        const b = this.players[j];
        if (resolvePlayerBump(a, b, 48, 360, 1.7)) {
          this.ctx.audio.playSlap();
          if (this.flag.carrier === a.index || this.flag.carrier === b.index) {
            const victim = this.flag.carrier === a.index ? a : b;
            const ang = Math.atan2(victim.vy, victim.vx);
            this.flag.carrier = -1;
            this.flag.cooldown = 0.7;
            this.flag.x = victim.x;
            this.flag.y = victim.y;
            this.flag.vx = -Math.cos(ang) * 280;
            this.flag.vy = -Math.sin(ang) * 280;
            this.ctx.particles.popText(victim.x, victim.y - 40, 'DROPPED!', '#EF4444');
          }
        }
      }
    }

    this.ctx.particles.update(dt);
    this.ctx.camera.update(this.players, WORLD_W, WORLD_H, vw, vh, dt, 0.94, 1.08);
    if (this.timeRemaining <= 0) {
      this.ctx.audio.playVictory();
      this.result = buildResult(this.ctx, this.players, 'PTS', 'Claimed the Banner!', false);
    }
  }

  public render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    ctx.fillStyle = '#14532D';
    ctx.fillRect(0, 0, vw, vh);
    ctx.save();
    this.ctx.camera.applyTransform(ctx, WORLD_W, WORLD_H, vw, vh);

    drawBlock25D(ctx, CX - 380, CY - 220, 760, 440, 20, '#22C55E', '#15803D', '#052E16', 24);
    fillPatternRect(ctx, 'grass', CX - 365, CY - 205, 730, 410);

    // Moving courtyard hedges
    const wallOffset = Math.sin(this.time * 1.1) * 75;
    drawBlock25D(ctx, CX - 135, CY + wallOffset - 45, 26, 90, 22, '#16A34A', '#14532D', '#052E16', 8);
    drawBlock25D(ctx, CX + 109, CY - wallOffset - 45, 26, 90, 22, '#16A34A', '#14532D', '#052E16', 8);

    for (const p of [...this.players].sort((a, b) => a.y - b.y)) {
      drawPartyPlayer(ctx, this.ctx, p, this.time, { crown: this.flag.carrier === p.index });
    }

    // Golden banner flag
    ctx.save();
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(this.flag.x, this.flag.y + 18);
    ctx.lineTo(this.flag.x, this.flag.y - 26);
    ctx.stroke();
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(this.flag.x, this.flag.y - 26);
    ctx.lineTo(this.flag.x + 28, this.flag.y - 16);
    ctx.lineTo(this.flag.x, this.flag.y - 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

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
// 5. STAR CHASER — Link 3 Star Shrines into a Constellation Triangle (+8!)
// ---------------------------------------------------------------------------
interface Shrine { x: number; y: number; owner: number; }
interface Comet { x: number; y: number; vx: number; vy: number; }

export class StarChaserGame implements ArcadeGameInstance {
  public readonly worldWidth = WORLD_W;
  public readonly worldHeight = WORLD_H;
  private players: BasePlayer[];
  private shrines: Shrine[] = [
    { x: CX, y: CY - 140, owner: -1 },
    { x: CX - 205, y: CY + 100, owner: -1 },
    { x: CX + 205, y: CY + 100, owner: -1 },
  ];
  private comets: Comet[] = [];
  private cometTimer = 1.6;
  private time = 0;
  private timeRemaining = 48;
  private banner = 'CLAIM ALL 3 STAR SHRINES FOR +8 CONSTELLATION!';
  private bannerTimer = 2.8;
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

    this.cometTimer -= dt;
    if (this.cometTimer <= 0 && this.comets.length < 3) {
      this.comets.push({ x: CX - 420, y: CY + (Math.random() - 0.5) * 320, vx: 380, vy: 80 });
      this.cometTimer = this.timeRemaining < 16 ? 1.2 : 2.1;
    }
    this.comets = this.comets.filter((c) => {
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      return c.x < CX + 460;
    });

    for (const p of this.players) {
      stepPlayerMovement(
        p, inputs[p.index], dt, 1020, 0.22, 660, 410,
        () => this.ctx.audio.playDash(),
        () => this.ctx.audio.playJump(),
      );
      clampRect(p, CX - 355, CX + 355, CY - 205, CY + 205, 0.55);

      for (const s of this.shrines) {
        if (Math.hypot(p.x - s.x, p.y - s.y) < 38 && s.owner !== p.index) {
          s.owner = p.index;
          p.score += 1;
          this.ctx.audio.playCoin();
          this.ctx.particles.burst(s.x, s.y, this.ctx.profiles[p.index].color.hex, 16, 200, 5);
          // Check full constellation triangle!
          if (this.shrines.every((sh) => sh.owner === p.index)) {
            p.score += 8;
            this.ctx.audio.playCupFanfare();
            this.ctx.camera.addShake(10, this.ctx.arcadeSettings.screenShake);
            this.ctx.particles.popText(CX, CY - 20, `${this.ctx.profiles[p.index].color.label} +8 CONSTELLATION!`, '#FACC15');
            for (const sh of this.shrines) sh.owner = -1;
          }
        }
      }

      for (const c of this.comets) {
        if (p.z < 22 && Math.hypot(p.x - c.x, p.y - c.y) < 28 && p.hitFlash <= 0) {
          p.stunTimer = 0.65;
          p.hitFlash = 0.7;
          p.vx = 360;
          this.ctx.audio.playHit();
        }
      }
    }

    this.ctx.particles.update(dt);
    this.ctx.camera.update(this.players, WORLD_W, WORLD_H, vw, vh, dt, 0.94, 1.08);
    if (this.timeRemaining <= 0) {
      this.ctx.audio.playVictory();
      this.result = buildResult(this.ctx, this.players, 'PTS', 'Lit Up the Night Sky!', false);
    }
  }

  public render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, vw, vh);
    ctx.save();
    this.ctx.camera.applyTransform(ctx, WORLD_W, WORLD_H, vw, vh);

    // Constellation laser links between owned shrines of same player (zero shadowBlur lag)
    for (let i = 0; i < this.shrines.length; i++) {
      for (let j = i + 1; j < this.shrines.length; j++) {
        const a = this.shrines[i];
        const b = this.shrines[j];
        if (a.owner >= 0 && a.owner === b.owner) {
          const hex = this.ctx.profiles[a.owner].color.hex;
          ctx.lineCap = 'round';
          ctx.globalAlpha = 0.28;
          ctx.strokeStyle = hex;
          ctx.lineWidth = 16;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();

          ctx.globalAlpha = 1;
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
    }

    // Star shrines
    for (const s of this.shrines) {
      const col = s.owner >= 0 ? this.ctx.profiles[s.owner].color.hex : '#FACC15';
      drawCylinder25D(ctx, s.x, s.y, 34, 12, '#1E293B', '#020617', col);
      drawStar(ctx, s.x, s.y - 6, 18, col);
    }

    // Streaking comets
    for (const c of this.comets) {
      ctx.strokeStyle = 'rgba(253,224,71,0.55)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(c.x - 50, c.y - 10);
      ctx.lineTo(c.x, c.y);
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(c.x, c.y, 12, 0, Math.PI * 2);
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
