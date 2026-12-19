import {
  drawBlock25D,
  drawCharacter25D,
  drawCylinder25D,
  fillPatternRect,
} from '../engine/canvas25d';
import { ArcadeGameInstance, GameContext } from '../engine/gameInterface';
import { ArcadeHudSnapshot, PlayerInputState, RoundResult } from '../types';

type CellType = 0 | 1 | 2 | 3; // 0=empty, 1=pillar, 2=crate, 3=sudden_death
type PowerKind = 'bomb' | 'range' | 'speed' | 'kick' | 'shield' | 'pierce' | 'frost';
type BombEffect = 'normal' | 'pierce' | 'frost';

interface Bomber {
  index: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  alive: boolean;
  maxBombs: number;
  activeBombs: number;
  range: number;
  speedBonus: number;
  canKick: boolean;
  hasShield: boolean;
  nextEffect: BombEffect;
  placeCooldown: number;
  frostSlowTimer: number;
  kills: number;
}

interface Bomb {
  ownerIdx: number;
  gx: number;
  gy: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fuse: number;
  range: number;
  effect: BombEffect;
  kickerIdx: number;
  kickGrace: number;
}

interface Flame {
  gx: number;
  gy: number;
  timer: number;
  isFrost: boolean;
}

interface CrateDebris {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

export class BombPanicGame implements ArcadeGameInstance {
  private readonly cols = 15;
  private readonly rows = 11;
  private readonly tileSize = 52;
  public readonly worldWidth = 15 * 52;
  public readonly worldHeight = 11 * 52;

  private ctx: GameContext;
  private grid: CellType[][] = [];
  private frostZones: number[][] = [];
  private powerups: { gx: number; gy: number; kind: PowerKind }[] = [];
  private players: Bomber[] = [];
  private bombs: Bomb[] = [];
  private flames: Flame[] = [];
  private debris: CrateDebris[] = [];

  private suddenDeathTimer = 46;
  private sdStep = 0;
  private sdTick = 0;
  private timeElapsed = 0;
  private timeRemaining: number;
  private result: RoundResult | null = null;
  private bannerText: string | null = 'BLAST CRATES & SURVIVE!';
  private bannerTimer = 1.8;

  constructor(ctx: GameContext) {
    this.ctx = ctx;
    this.timeRemaining = ctx.match.roundDuration;
    this.suddenDeathTimer = Math.max(20, ctx.match.roundDuration * 0.65);
    this.buildGrid();
    this.spawnPlayers();
  }

  private buildGrid(): void {
    const aIdx = this.ctx.match.arenaIndex;
    const isSpawnCorner = (gx: number, gy: number) =>
      (gx <= 2 && gy <= 2) ||
      (gx >= this.cols - 3 && gy <= 2) ||
      (gx <= 2 && gy >= this.rows - 3) ||
      (gx >= this.cols - 3 && gy >= this.rows - 3);

    for (let y = 0; y < this.rows; y++) {
      this.grid[y] = [];
      this.frostZones[y] = [];
      for (let x = 0; x < this.cols; x++) {
        this.frostZones[y][x] = aIdx === 1 && (x + y) % 5 === 0 ? 999 : 0;
        const border = x === 0 || y === 0 || x === this.cols - 1 || y === this.rows - 1;
        const checkerPillar = x % 2 === 0 && y % 2 === 0;
        if (border || (checkerPillar && (aIdx !== 2 || Math.abs(x - 7) > 2))) {
          this.grid[y][x] = 1;
        } else if (!isSpawnCorner(x, y) && Math.random() < (aIdx === 2 ? 0.45 : 0.62)) {
          this.grid[y][x] = 2;
        } else {
          this.grid[y][x] = 0;
        }
      }
    }
  }

  private spawnPlayers(): void {
    const corners: [number, number][] = [
      [1, this.rows - 2],
      [this.cols - 2, this.rows - 2],
      [this.cols - 2, 1],
      [1, 1],
    ];
    this.players = this.ctx.profiles.map((p, idx) => {
      const [gx, gy] = corners[idx];
      return {
        index: p.index,
        x: (gx + 0.5) * this.tileSize,
        y: (gy + 0.5) * this.tileSize,
        vx: 0,
        vy: 0,
        facingX: idx % 2 === 0 ? 1 : -1,
        facingY: 0,
        alive: true,
        maxBombs: 1,
        activeBombs: 0,
        range: 2,
        speedBonus: 0,
        canKick: true,
        hasShield: false,
        nextEffect: 'normal',
        placeCooldown: 0,
        frostSlowTimer: 0,
        kills: 0,
      };
    });
  }

  private placeBomb(p: Bomber): void {
    const gx = Math.floor(p.x / this.tileSize);
    const gy = Math.floor(p.y / this.tileSize);
    if (this.grid[gy]?.[gx] !== 0) return;
    if (this.bombs.some((b) => b.gx === gx && b.gy === gy)) return;
    if (p.activeBombs >= p.maxBombs) return;

    p.activeBombs++;
    p.placeCooldown = 0.25;
    const effect = p.nextEffect;
    if (effect !== 'normal') p.nextEffect = 'normal';

    this.bombs.push({
      ownerIdx: p.index,
      gx,
      gy,
      x: (gx + 0.5) * this.tileSize,
      y: (gy + 0.5) * this.tileSize,
      vx: 0,
      vy: 0,
      fuse: 2.1,
      range: p.range,
      effect,
      kickerIdx: -1,
      kickGrace: 0,
    });
    this.ctx.audio.playBombPlace();
  }

  private detonateBomb(bomb: Bomb): void {
    const idx = this.bombs.indexOf(bomb);
    if (idx !== -1) this.bombs.splice(idx, 1);
    const owner = this.players.find((p) => p.index === bomb.ownerIdx);
    if (owner) owner.activeBombs = Math.max(0, owner.activeBombs - 1);

    this.ctx.audio.playExplosion();
    this.ctx.camera.addShake(10, this.ctx.arcadeSettings.screenShake);

    const isFrost = bomb.effect === 'frost';
    const isPierce = bomb.effect === 'pierce';
    const spawnFlame = (gx: number, gy: number) => {
      this.flames.push({ gx, gy, timer: 0.45, isFrost });
      if (isFrost && this.frostZones[gy]?.[gx] !== undefined) {
        this.frostZones[gy][gx] = Math.max(this.frostZones[gy][gx], 5.5);
      }
    };

    const bgx = Math.floor(bomb.x / this.tileSize);
    const bgy = Math.floor(bomb.y / this.tileSize);
    spawnFlame(bgx, bgy);
    this.ctx.particles.burst(bomb.x, bomb.y, isFrost ? '#38bdf8' : '#fb923c', 16, 200, 5);

    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    for (const [dx, dy] of dirs) {
      for (let step = 1; step <= bomb.range; step++) {
        const cx = bgx + dx * step;
        const cy = bgy + dy * step;
        const cell = this.grid[cy]?.[cx];
        if (cell === undefined || cell === 1 || cell === 3) break;
        spawnFlame(cx, cy);

        // Chain detonate adjacent bombs!
        const chain = this.bombs.find((b) => Math.floor(b.x / this.tileSize) === cx && Math.floor(b.y / this.tileSize) === cy);
        if (chain) {
          chain.fuse = Math.min(chain.fuse, 0.04);
        }

        if (cell === 2) {
          this.grid[cy][cx] = 0;
          const wx = (cx + 0.5) * this.tileSize;
          const wy = (cy + 0.5) * this.tileSize;
          for (let d = 0; d < 4; d++) {
            const ang = (d / 4) * Math.PI * 2 + Math.random() * 0.5;
            this.debris.push({ x: wx, y: wy, vx: Math.cos(ang) * 140, vy: Math.sin(ang) * 140, life: 0.45 });
          }
          if (Math.random() < 0.42) {
            const kinds: PowerKind[] = ['bomb', 'range', 'speed', 'shield', 'pierce', 'frost', 'kick'];
            this.powerups.push({ gx: cx, gy: cy, kind: kinds[Math.floor(Math.random() * kinds.length)] });
          }
          if (!isPierce) break;
        }
      }
    }
  }

  public update(dt: number, inputs: PlayerInputState[], viewportW: number, viewportH: number): void {
    this.timeElapsed += dt;
    if (this.result) {
      this.ctx.particles.update(dt);
      this.ctx.camera.update([], this.worldWidth, this.worldHeight, viewportW, viewportH, dt, 0.95, 1.05);
      return;
    }

    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }

    // Sudden Death spiral
    if (this.suddenDeathTimer > 0) {
      this.suddenDeathTimer -= dt;
      if (this.suddenDeathTimer <= 0) {
        this.bannerText = 'SUDDEN DEATH WALLS CLOSING!';
        this.bannerTimer = 2.0;
      }
    } else {
      this.sdTick += dt;
      if (this.sdTick >= 0.42 && this.sdStep < 45) {
        this.sdTick = 0;
        const ring = Math.min(3, Math.floor(this.sdStep / 18) + 1);
        const rx = ring + Math.floor(Math.random() * (this.cols - ring * 2));
        const ry = ring + Math.floor(Math.random() * (this.rows - ring * 2));
        if (this.grid[ry]?.[rx] !== undefined && this.grid[ry][rx] !== 1) {
          this.grid[ry][rx] = 3;
        }
        this.sdStep++;
      }
    }

    // Decay frost zones
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        if (this.frostZones[y][x] > 0 && this.frostZones[y][x] < 900) {
          this.frostZones[y][x] = Math.max(0, this.frostZones[y][x] - dt);
        }
      }
    }

    // Update bombs & kicks
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const b = this.bombs[i];
      b.fuse -= dt;
      b.kickGrace = Math.max(0, b.kickGrace - dt);
      if (b.vx !== 0 || b.vy !== 0) {
        const nx = b.x + b.vx * dt;
        const ny = b.y + b.vy * dt;
        const cgx = Math.floor(nx / this.tileSize);
        const cgy = Math.floor(ny / this.tileSize);
        const hitPlayer = this.players.some(
          (pl) => pl.alive && !(pl.index === b.kickerIdx && b.kickGrace > 0) && Math.hypot(pl.x - nx, pl.y - ny) < 28,
        );
        if (this.grid[cgy]?.[cgx] !== 0 || hitPlayer) {
          b.vx = 0;
          b.vy = 0;
          b.gx = Math.floor(b.x / this.tileSize);
          b.gy = Math.floor(b.y / this.tileSize);
          b.x = (b.gx + 0.5) * this.tileSize;
          b.y = (b.gy + 0.5) * this.tileSize;
        } else {
          b.x = nx;
          b.y = ny;
          b.gx = cgx;
          b.gy = cgy;
        }
      }
      if (b.fuse <= 0) this.detonateBomb(b);
    }

    for (let i = this.flames.length - 1; i >= 0; i--) {
      this.flames[i].timer -= dt;
      if (this.flames[i].timer <= 0) this.flames.splice(i, 1);
    }

    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.life -= dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.life <= 0) this.debris.splice(i, 1);
    }

    const r = 16;
    for (const p of this.players) {
      if (!p.alive) continue;
      p.placeCooldown = Math.max(0, p.placeCooldown - dt);
      p.frostSlowTimer = Math.max(0, p.frostSlowTimer - dt);

      const inp = inputs[p.index];
      if (Math.hypot(inp.moveX, inp.moveY) > 0.1) {
        const len = Math.hypot(inp.moveX, inp.moveY);
        p.facingX = inp.moveX / len;
        p.facingY = inp.moveY / len;
      }

      const pgx = Math.floor(p.x / this.tileSize);
      const pgy = Math.floor(p.y / this.tileSize);
      const onFrost = (this.frostZones[pgy]?.[pgx] ?? 0) > 0;
      const spd = (195 + p.speedBonus * 26) * (onFrost ? 0.72 : 1);

      p.vx = inp.moveX * spd;
      p.vy = inp.moveY * spd;

      const aheadGx = Math.floor((p.x + p.facingX * 30) / this.tileSize);
      const aheadGy = Math.floor((p.y + p.facingY * 30) / this.tileSize);
      const pushingCrate =
        Math.hypot(inp.moveX, inp.moveY) > 0.45 && this.grid[aheadGy]?.[aheadGx] === 2;
      const nearRival = this.players.some(
        (o) => o.index !== p.index && o.alive && Math.hypot(o.x - p.x, o.y - p.y) < 76,
      );
      const safeToDrop = !this.bombs.some((b) => Math.hypot(b.x - p.x, b.y - p.y) < 88);

      if (
        (inp.action1Pressed || ((pushingCrate || nearRival) && safeToDrop)) &&
        p.placeCooldown <= 0
      ) {
        this.placeBomb(p);
        p.placeCooldown = inp.action1Pressed ? 0.25 : 0.75;
      }

      // Auto-kick bomb when moving into it
      const wantKick = inp.action2Pressed || Math.hypot(inp.moveX, inp.moveY) > 0.35;
      if (wantKick && p.canKick) {
        for (const b of this.bombs) {
          if (b.vx === 0 && b.vy === 0 && Math.hypot(b.x - p.x, b.y - p.y) < 38) {
            if (Math.abs(p.facingX) > Math.abs(p.facingY)) {
              b.vx = Math.sign(p.facingX) * 320;
              b.vy = 0;
            } else {
              b.vx = 0;
              b.vy = Math.sign(p.facingY) * 320;
            }
            b.kickerIdx = p.index;
            b.kickGrace = 0.22;
            this.ctx.audio.playDash();
          }
        }
      }

      // Axis-separated smooth sliding collision
      const canStand = (wx: number, wy: number) => {
        for (const ox of [-r * 0.7, r * 0.7]) {
          for (const oy of [-r * 0.7, r * 0.7]) {
            const cgx = Math.floor((wx + ox) / this.tileSize);
            const cgy = Math.floor((wy + oy) / this.tileSize);
            if (this.grid[cgy]?.[cgx] !== 0) return false;
          }
        }
        return true;
      };

      if (canStand(p.x + p.vx * dt, p.y)) p.x += p.vx * dt;
      if (canStand(p.x, p.y + p.vy * dt)) p.y += p.vy * dt;

      // Pick up power-ups
      for (let i = this.powerups.length - 1; i >= 0; i--) {
        const pu = this.powerups[i];
        if (Math.floor(p.x / this.tileSize) === pu.gx && Math.floor(p.y / this.tileSize) === pu.gy) {
          this.ctx.audio.playPowerup();
          if (pu.kind === 'bomb') p.maxBombs = Math.min(5, p.maxBombs + 1);
          else if (pu.kind === 'range') p.range = Math.min(6, p.range + 1);
          else if (pu.kind === 'speed') p.speedBonus = Math.min(4, p.speedBonus + 1);
          else if (pu.kind === 'shield') p.hasShield = true;
          else if (pu.kind === 'pierce') p.nextEffect = 'pierce';
          else if (pu.kind === 'frost') p.nextEffect = 'frost';
          else p.canKick = true;
          this.ctx.particles.popText(p.x, p.y - 18, `+${pu.kind.toUpperCase()}`, '#fde047');
          this.powerups.splice(i, 1);
        }
      }

      // Check flame & sudden death crush
      const curGx = Math.floor(p.x / this.tileSize);
      const curGy = Math.floor(p.y / this.tileSize);
      const hitFlame = this.flames.find((fl) => fl.gx === curGx && fl.gy === curGy);
      const crushed = this.grid[curGy]?.[curGx] === 3;

      if (hitFlame || crushed) {
        if (p.hasShield && !crushed) {
          p.hasShield = false;
          this.ctx.audio.playHit();
          this.ctx.particles.popText(p.x, p.y - 18, 'SHIELD SAVED!', '#38bdf8');
          this.flames = this.flames.filter((fl) => !(fl.gx === curGx && fl.gy === curGy));
        } else {
          p.alive = false;
          this.ctx.audio.playEliminate();
          this.ctx.particles.burst(p.x, p.y, this.ctx.profiles[p.index].color.hex, 22, 220, 5);
          this.ctx.particles.popText(p.x, p.y - 14, 'BOOM!', '#ef4444');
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
      0.95,
      1.1,
    );

    if (alive.length <= 1 || this.timeRemaining <= 0) {
      this.finishRound();
    }
  }

  public render(ctx: CanvasRenderingContext2D, viewportW: number, viewportH: number): void {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, viewportW, viewportH);

    ctx.save();
    this.ctx.camera.applyTransform(ctx, this.worldWidth, this.worldHeight, viewportW, viewportH);

    // Base Arena Floor
    fillPatternRect(ctx, this.ctx.match.arenaIndex === 1 ? 'ice' : 'stone', 0, 0, this.worldWidth, this.worldHeight);

    // Frost patches
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        if (this.frostZones[y][x] > 0) {
          ctx.fillStyle = 'rgba(125, 211, 252, 0.45)';
          ctx.fillRect(x * this.tileSize + 2, y * this.tileSize + 2, this.tileSize - 4, this.tileSize - 4);
        }
      }
    }

    // Power-ups
    for (const pu of this.powerups) {
      const px = (pu.gx + 0.5) * this.tileSize;
      const py = (pu.gy + 0.5) * this.tileSize + Math.sin(this.timeElapsed * 5 + pu.gx) * 3;
      const col =
        pu.kind === 'frost'
          ? '#38bdf8'
          : pu.kind === 'pierce'
          ? '#a855f7'
          : pu.kind === 'shield'
          ? '#22d3ee'
          : '#fbbf24';
      drawBlock25D(ctx, px - 13, py - 13, 26, 26, 5, col, '#1e293b', '#020617', 7);
      ctx.fillStyle = '#020617';
      ctx.font = '800 12px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pu.kind[0].toUpperCase(), px, py);
    }

    // Grid rows (Walls, Crates, Bombs, Players sorted by Y)
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        const cell = this.grid[y][x];
        const wx = x * this.tileSize;
        const wy = y * this.tileSize;
        if (cell === 1) {
          drawBlock25D(ctx, wx + 2, wy - 6, this.tileSize - 4, this.tileSize - 4, 12, '#64748b', '#334155', '#0f172a', 7);
        } else if (cell === 2) {
          drawBlock25D(ctx, wx + 3, wy - 3, this.tileSize - 6, this.tileSize - 6, 9, '#d97706', '#92400e', '#451a03', 6);
          ctx.strokeStyle = 'rgba(254, 243, 199, 0.35)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(wx + 8, wy + 2);
          ctx.lineTo(wx + this.tileSize - 8, wy + this.tileSize - 14);
          ctx.stroke();
        } else if (cell === 3) {
          drawBlock25D(ctx, wx + 2, wy - 6, this.tileSize - 4, this.tileSize - 4, 12, '#e11d48', '#881337', '#020617', 6);
        }
      }

      // Draw bombs on this row
      for (const b of this.bombs) {
        if (Math.floor(b.y / this.tileSize) !== y) continue;
        const pulse = 1 + Math.sin((2.2 - b.fuse) * 16) * 0.14;
        const col = b.effect === 'frost' ? '#38bdf8' : b.effect === 'pierce' ? '#a855f7' : '#1e293b';
        drawCylinder25D(ctx, b.x, b.y, 16 * pulse, 8, col, '#020617');
        ctx.fillStyle = b.fuse < 0.6 ? '#ef4444' : '#fde047';
        ctx.beginPath();
        ctx.arc(b.x + 5, b.y - 11, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw players on this row
      for (const p of this.players) {
        if (!p.alive || Math.floor(p.y / this.tileSize) !== y) continue;
        const prof = this.ctx.profiles[p.index];
        drawCharacter25D(ctx, {
          x: p.x,
          y: p.y,
          vx: p.vx,
          vy: p.vy,
          facingX: p.facingX,
          facingY: p.facingY,
          time: this.timeElapsed,
          characterId: prof.characterId,
          color: prof.color,
          alive: p.alive,
          shielded: p.hasShield,
          carryLabel: p.nextEffect !== 'normal' ? p.nextEffect.toUpperCase() : undefined,
          carryColor: p.nextEffect === 'frost' ? '#38bdf8' : '#c084fc',
        });
      }
    }

    // Flames
    for (const fl of this.flames) {
      const wx = fl.gx * this.tileSize;
      const wy = fl.gy * this.tileSize;
      ctx.save();
      ctx.globalAlpha = Math.min(1, fl.timer * 2.5);
      ctx.fillStyle = fl.isFrost ? '#0ea5e9' : '#f97316';
      ctx.beginPath();
      ctx.roundRect(wx + 4, wy + 4, this.tileSize - 8, this.tileSize - 8, 10);
      ctx.fill();
      ctx.fillStyle = fl.isFrost ? '#e0f2fe' : '#fef08a';
      ctx.beginPath();
      ctx.roundRect(wx + 12, wy + 12, this.tileSize - 24, this.tileSize - 24, 6);
      ctx.fill();
      ctx.restore();
    }

    // Crate Debris
    for (const d of this.debris) {
      ctx.fillStyle = '#b45309';
      ctx.fillRect(d.x - 4, d.y - 4, 8, 8);
    }

    this.ctx.particles.render(ctx);
    ctx.restore();
  }

  private finishRound(): void {
    const alive = this.players.filter((p) => p.alive);
    const winners = alive.length > 0 ? alive.map((p) => p.index) : this.players.map((p) => p.index);
    const sorted = [...this.players].sort((a, b) => (a.alive === b.alive ? 0 : a.alive ? -1 : 1));
    this.result = {
      winnerIndices: winners,
      reason:
        alive.length === 1
          ? `${this.ctx.profiles[alive[0].index].color.label} Survived the Blast!`
          : 'Blast Draw!',
      entries: sorted.map((p, idx) => ({
        playerIndex: p.index,
        roundScore: p.alive ? 100 : 0,
        alive: p.alive,
        placement: idx + 1,
        statText: p.alive ? `Survived · ${p.maxBombs} Bombs` : 'Eliminated',
      })),
    };
  }

  public getHudSnapshot(): ArcadeHudSnapshot {
    return {
      timeRemaining: this.timeRemaining,
      roundNumber: this.ctx.roundNumber,
      totalRoundsToWin: this.ctx.match.roundsToWin,
      bannerText: this.bannerText,
      players: this.players.map((p) => ({
        index: p.index,
        label: this.ctx.profiles[p.index].color.label,
        hex: this.ctx.profiles[p.index].color.hex,
        alive: p.alive,
        hp: p.alive ? 100 : 0,
        score: p.alive ? 1 : 0,
        roundWins: this.ctx.roundWins[p.index] ?? 0,
        statusTag: p.alive ? `B${p.maxBombs}·R${p.range}` : 'OUT',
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
