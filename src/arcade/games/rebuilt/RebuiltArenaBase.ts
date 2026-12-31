import { ArcadeGameInstance, GameContext } from '../../engine/gameInterface';
import { drawTopDownStickman, StickmanDrawOptions } from '../../engine/stickman25d';
import {
  ArcadeHudSnapshot,
  CharacterId,
  PlayerInputState,
  RoundResult,
  RoundScoreEntry,
} from '../../types';

export interface RebuiltActor {
  index: number;
  label: string;
  hex: string;
  darkHex: string;
  lightHex: string;
  characterId: CharacterId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  z: number;
  vz: number;
  r: number;
  hp: number;
  score: number;
  alive: boolean;
  facing: number;
  walkPhase: number;
  cd1: number;
  cd2: number;
  actionTimer: number;
  hurtTimer: number;
  stun: number;
  invuln: number;
  dustAccum: number;
  statusTag?: string;
}

export interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  col: string;
  life: number;
  maxLife: number;
  kind?: 'dot' | 'ring' | 'dust';
}

export interface PopText {
  x: number;
  y: number;
  vy: number;
  text: string;
  col: string;
  life: number;
  maxLife: number;
}

export abstract class RebuiltArenaBase implements ArcadeGameInstance {
  public readonly worldWidth = 1000;
  public readonly worldHeight = 620;
  protected ctx: GameContext;
  protected actors: RebuiltActor[] = [];
  protected sparks: Spark[] = [];
  protected popTexts: PopText[] = [];
  protected timeRemaining: number;
  protected elapsed = 0;
  protected bannerText: string | null = null;
  protected bannerTimer = 0;
  protected shake = 0;
  protected finished: RoundResult | null = null;
  protected bgColor = '#DCE8F3';

  constructor(ctx: GameContext) {
    this.ctx = ctx;
    this.timeRemaining = ctx.match.roundDuration;
    this.initActors();
  }

  protected initActors(): void {
    const cx = this.worldWidth / 2;
    const cy = this.worldHeight / 2;
    const count = this.ctx.profiles.length;
    const seatAngles = [Math.PI * 0.75, Math.PI * 0.25, -Math.PI * 0.25, -Math.PI * 0.75];
    this.actors = this.ctx.profiles.map((p, i) => {
      const ang = seatAngles[i % seatAngles.length];
      void count;
      return {
        index: p.index,
        label: p.color.label,
        hex: p.color.hex,
        darkHex: p.color.darkHex,
        lightHex: p.color.lightHex,
        characterId: p.characterId,
        x: cx + Math.cos(ang) * 165,
        y: cy + Math.sin(ang) * 115,
        vx: 0,
        vy: 0,
        z: 0,
        vz: 0,
        r: 19,
        hp: 100,
        score: 0,
        alive: true,
        facing: ang + Math.PI,
        walkPhase: i * 1.4,
        cd1: 0,
        cd2: 0,
        actionTimer: 0,
        hurtTimer: 0,
        stun: 0,
        invuln: 0,
        dustAccum: 0,
      };
    });
  }

  protected setBanner(text: string, duration = 1.6): void {
    this.bannerText = text;
    this.bannerTimer = duration;
  }

  protected popText(x: number, y: number, text: string, col = '#FEF08A', life = 0.72): void {
    this.popTexts.push({
      x,
      y,
      vy: -56,
      text,
      col,
      life,
      maxLife: life,
    });
  }

  protected triggerImpact(opts: {
    heavy?: boolean;
    x?: number;
    y?: number;
    col?: string;
    label?: string;
    hitStop?: number;
    shake?: number;
  }): void {
    const heavy = Boolean(opts.heavy);
    const shakeVal = opts.shake ?? (heavy ? 0.8 : 0.4);
    this.shake = Math.max(this.shake, shakeVal);
    this.ctx.camera.addShake(heavy ? 18 : 10, this.ctx.arcadeSettings.screenShake);
    this.ctx.camera.triggerHitStop(opts.hitStop ?? (heavy ? 0.055 : 0.026));
    if (opts.x !== undefined && opts.y !== undefined) {
      const col = opts.col ?? '#FEF08A';
      this.emitRing(opts.x, opts.y, col, heavy ? 20 : 12);
      if (opts.label) {
        this.popText(opts.x, opts.y - 24, opts.label, col);
      }
    }
  }

  protected resolveActorCollisions(
    baseRestitution = 150,
    opts?: { dashMult?: number; stunOnDash?: number; playClashAudio?: boolean },
  ): void {
    const dashMult = opts?.dashMult ?? 2.1;
    const stunOnDash = opts?.stunOnDash ?? 0.22;
    const playAudio = opts?.playClashAudio !== false;

    for (let i = 0; i < this.actors.length; i++) {
      const a = this.actors[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < this.actors.length; j++) {
        const b = this.actors[j];
        if (!b.alive) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const minD = a.r + b.r;
        if (d > 0.01 && d < minD) {
          const nx = dx / d;
          const ny = dy / d;
          const ov = (minD - d) * 0.5;
          a.x -= nx * ov;
          a.y -= ny * ov;
          b.x += nx * ov;
          b.y += ny * ov;

          const speedA = Math.hypot(a.vx, a.vy);
          const speedB = Math.hypot(b.vx, b.vy);
          const dashA = a.actionTimer > 0 || speedA > 285;
          const dashB = b.actionTimer > 0 || speedB > 285;

          const pushToB = baseRestitution * (dashA ? dashMult : 0.9) + speedA * 0.35;
          const pushToA = baseRestitution * (dashB ? dashMult : 0.9) + speedB * 0.35;
          a.vx -= nx * pushToA;
          a.vy -= ny * pushToA;
          b.vx += nx * pushToB;
          b.vy += ny * pushToB;

          const mx = (a.x + b.x) * 0.5;
          const my = (a.y + b.y) * 0.5;
          if (dashA && !dashB) {
            b.stun = Math.max(b.stun, stunOnDash);
            b.hurtTimer = Math.max(b.hurtTimer, 0.16);
          } else if (dashB && !dashA) {
            a.stun = Math.max(a.stun, stunOnDash);
            a.hurtTimer = Math.max(a.hurtTimer, 0.16);
          }

          if (dashA || dashB || speedA + speedB > 300) {
            this.burst(mx, my, '#FEF08A', 8, 180);
            this.emitRing(mx, my, '#FFFFFF', 10);
            this.shake = Math.max(this.shake, dashA || dashB ? 0.36 : 0.18);
            if (dashA || dashB) {
              this.ctx.camera.triggerHitStop(0.026);
              if (playAudio) this.ctx.audio.playHeavyClash(1.05);
            } else if (playAudio) {
              this.ctx.audio.playHeavyClash(0.65);
            }
          }
        }
      }
    }
  }

  protected burst(x: number, y: number, col: string, count = 12, speed = 220): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.8);
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        r: 3 + Math.random() * 4.5,
        col,
        life: 0.32 + Math.random() * 0.26,
        maxLife: 0.58,
        kind: 'dot',
      });
    }
  }

  protected emitRing(x: number, y: number, col: string, startR = 14): void {
    this.sparks.push({
      x,
      y,
      vx: 0,
      vy: 0,
      r: startR,
      col,
      life: 0.35,
      maxLife: 0.35,
      kind: 'ring',
    });
  }

  protected emitDust(x: number, y: number, col = 'rgba(255,255,255,0.48)'): void {
    this.sparks.push({
      x: x + (Math.random() - 0.5) * 10,
      y: y + (Math.random() - 0.5) * 6,
      vx: (Math.random() - 0.5) * 32,
      vy: (Math.random() - 0.5) * 24,
      r: 4 + Math.random() * 5,
      col,
      life: 0.36,
      maxLife: 0.36,
      kind: 'dust',
    });
  }

  protected stepActorMotion(a: RebuiltActor, dt: number, dustColor?: string): void {
    const spd = Math.hypot(a.vx, a.vy);
    if (spd > 18) {
      a.walkPhase += dt * (4 + spd * 0.055);
      // Smooth facing turn toward velocity
      const target = Math.atan2(a.vy, a.vx);
      let diff = target - a.facing;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      a.facing += diff * Math.min(1, dt * 14);
      if (dustColor && a.z <= 1) {
        a.dustAccum += dt * spd;
        if (a.dustAccum > 38) {
          a.dustAccum = 0;
          this.emitDust(a.x - Math.cos(a.facing) * 10, a.y - Math.sin(a.facing) * 10, dustColor);
        }
      }
    }
  }

  protected stepSparks(dt: number): void {
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= dt;
      if (s.kind === 'ring') {
        s.r += dt * 190;
      } else {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= Math.pow(0.18, dt);
        s.vy *= Math.pow(0.18, dt);
        if (s.kind === 'dust') s.r += dt * 14;
      }
      if (s.life <= 0) this.sparks.splice(i, 1);
    }
    for (let i = this.popTexts.length - 1; i >= 0; i--) {
      const p = this.popTexts[i];
      p.life -= dt;
      p.y += p.vy * dt;
      p.vy *= Math.pow(0.25, dt);
      if (p.life <= 0) this.popTexts.splice(i, 1);
    }
  }

  protected drawSparks(ctx: CanvasRenderingContext2D): void {
    this.sparks.forEach((s) => {
      const alpha = Math.max(0, s.life / s.maxLife);
      ctx.globalAlpha = s.kind === 'dust' ? alpha * 0.55 : alpha;
      if (s.kind === 'ring') {
        ctx.strokeStyle = s.col;
        ctx.lineWidth = Math.max(1.5, alpha * 7);
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = s.col;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    if (this.popTexts.length > 0) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 18px "Fredoka", sans-serif';
      this.popTexts.forEach((p) => {
        const alpha = Math.max(0, Math.min(1, (p.life / p.maxLife) * 1.4));
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = '#111827';
        ctx.lineWidth = 5;
        ctx.strokeText(p.text, p.x, p.y);
        ctx.fillStyle = p.col;
        ctx.fillText(p.text, p.x, p.y);
      });
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  protected drawActor(
    ctx: CanvasRenderingContext2D,
    a: RebuiltActor,
    extra: Partial<StickmanDrawOptions> = {},
  ): void {
    if (!a.alive) return;
    drawTopDownStickman(ctx, {
      x: a.x,
      y: a.y,
      z: a.z,
      r: a.r,
      facing: a.facing,
      speed: Math.hypot(a.vx, a.vy),
      walkPhase: a.walkPhase,
      hex: a.hex,
      darkHex: a.darkHex,
      lightHex: a.lightHex,
      characterId: a.characterId,
      label: a.label,
      actionTimer: a.actionTimer,
      hurtTimer: a.hurtTimer,
      invuln: a.invuln,
      stunTimer: a.stun,
      elapsed: this.elapsed,
      ...extra,
    });
  }

  /**
   * Scales world seamlessly onto the full-bleed viewport with generous edge bleed
   * so lush backgrounds (grass, molten lava, temple floor, snowy ice) fill 100% of the screen
   * right beneath the transparent floating joysticks!
   */
  protected beginRenderFit(
    ctx: CanvasRenderingContext2D,
    vw: number,
    vh: number,
    bleedBg = '#DCE8F3',
  ): () => void {
    // Tighter inner framing eliminates dead margins so arenas look BIG & bold on phones!
    const fitW = vw < vh ? 780 : 920;
    const fitH = vw < vh ? 520 : 580;
    const scale = Math.min(vw / fitW, vh / fitH);
    const ox = (vw - this.worldWidth * scale) / 2;
    const oy = (vh - this.worldHeight * scale) / 2;
    ctx.save();
    ctx.fillStyle = bleedBg;
    ctx.fillRect(0, 0, vw, vh);
    const shakeOn = this.ctx.arcadeSettings.screenShake;
    const totalShake = shakeOn ? Math.max(this.shake * 16, this.ctx.camera.shakeAmount * 0.75) : 0;
    const sx = totalShake > 0.2 ? (Math.random() - 0.5) * totalShake : 0;
    const sy = totalShake > 0.2 ? (Math.random() - 0.5) * totalShake : 0;
    ctx.translate(ox + sx, oy + sy);
    ctx.scale(scale, scale);
    return () => ctx.restore();
  }

  protected buildScoreResult(reason: string, unit: string): RoundResult {
    const sorted = [...this.actors].sort((a, b) => {
      if (a.alive !== b.alive) return a.alive ? -1 : 1;
      if (b.score !== a.score) return b.score - a.score;
      return b.hp - a.hp;
    });
    const top = sorted[0];
    const winners = sorted
      .filter((a) => a.alive === top.alive && a.score === top.score && Math.round(a.hp) === Math.round(top.hp))
      .map((a) => a.index);
    const entries: RoundScoreEntry[] = sorted.map((a, idx) => ({
      playerIndex: a.index,
      roundScore: Math.round(a.score),
      alive: a.alive,
      placement: idx + 1,
      statText: `${Math.round(a.score)} ${unit}`,
    }));
    return {
      winnerIndices: winners.length > 0 ? winners : [top.index],
      reason,
      entries,
    };
  }

  protected checkStandardEnd(unit: string): void {
    if (this.finished) return;
    const alive = this.actors.filter((a) => a.alive);
    if (this.actors.length > 1 && alive.length <= 1) {
      const winner = alive[0];
      if (winner) winner.score += 5;
      this.finished = this.buildScoreResult(
        winner ? `${winner.label} Outlasted Everyone!` : 'Total Wipeout!',
        unit,
      );
      return;
    }
    if (this.timeRemaining <= 0) {
      this.finished = this.buildScoreResult('Time Up!', unit);
    }
  }

  protected tickTimers(dt: number): void {
    this.elapsed += dt;
    if (!this.finished) this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    this.shake = Math.max(0, this.shake - dt * 3.5);
    this.ctx.camera.decayShake(dt);
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }
    this.actors.forEach((a) => {
      a.cd1 = Math.max(0, a.cd1 - dt);
      a.cd2 = Math.max(0, a.cd2 - dt);
      a.actionTimer = Math.max(0, a.actionTimer - dt);
      a.hurtTimer = Math.max(0, a.hurtTimer - dt);
      a.stun = Math.max(0, a.stun - dt);
      a.invuln = Math.max(0, a.invuln - dt);
    });
    this.stepSparks(dt);
  }

  public abstract update(dt: number, inputs: PlayerInputState[], vw: number, vh: number): void;
  public abstract render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void;

  public getHudSnapshot(): ArcadeHudSnapshot {
    return {
      timeRemaining: this.timeRemaining,
      roundNumber: this.ctx.roundNumber,
      totalRoundsToWin: this.ctx.match.roundsToWin,
      bannerText: this.bannerText,
      players: this.actors.map((a) => ({
        index: a.index,
        label: a.label,
        hex: a.hex,
        alive: a.alive,
        hp: Math.round(a.hp),
        score: Math.round(a.score),
        roundWins: this.ctx.roundWins[a.index] ?? 0,
        statusTag: a.statusTag,
      })),
    };
  }

  public isRoundOver(): RoundResult | null {
    return this.finished;
  }

  public dispose(): void {
    this.sparks = [];
    this.popTexts = [];
  }
}
