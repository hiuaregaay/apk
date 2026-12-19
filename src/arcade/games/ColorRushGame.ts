import {
  drawBlock25D,
  drawCharacter25D,
  drawCylinder25D,
} from '../engine/canvas25d';
import { ArcadeGameInstance, GameContext } from '../engine/gameInterface';
import { ArcadeHudSnapshot, PlayerInputState, RoundResult } from '../types';

interface Painter {
  index: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  surgeCooldown: number;
  surgeTimer: number;
  splashCooldown: number;
  stunTimer: number;
  boostTimer: number;
  rollerTimer: number;
}

interface Sweeper {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

export class ColorRushGame implements ArcadeGameInstance {
  private readonly cols = 20;
  private readonly rows = 13;
  private readonly tileSize = 44;
  public readonly worldWidth = 20 * 44;
  public readonly worldHeight = 13 * 44;

  private ctx: GameContext;
  private owners: number[][] = [];
  private bounce: number[][] = [];
  private players: Painter[] = [];
  private sweepers: Sweeper[] = [];
  private barrels: { gx: number; gy: number; respawn: number }[] = [];
  private boostPads: { gx: number; gy: number; cd: number }[] = [];
  private bonusZone = { gx: 8, gy: 5, w: 4, h: 3, timer: 11 };

  private scores = [0, 0, 0, 0];
  private pcts = [0, 0, 0, 0];
  private timeElapsed = 0;
  private timeRemaining: number;
  private result: RoundResult | null = null;
  private bannerText: string | null = 'PAINT & CLAIM THE 2X ZONE!';
  private bannerTimer = 1.8;

  constructor(ctx: GameContext) {
    this.ctx = ctx;
    this.timeRemaining = ctx.match.roundDuration;
    this.initBoard();
    this.spawnPlayers();
    this.recompute();
  }

  private initBoard(): void {
    for (let y = 0; y < this.rows; y++) {
      this.owners[y] = [];
      this.bounce[y] = [];
      for (let x = 0; x < this.cols; x++) {
        const isPillar =
          this.ctx.match.arenaIndex === 1 && (x === 5 || x === 14) && (y === 3 || y === 9);
        this.owners[y][x] = isPillar ? -2 : -1;
        this.bounce[y][x] = 0;
      }
    }

    if (this.ctx.match.arenaIndex >= 1) {
      this.sweepers.push({ x: this.worldWidth * 0.5, y: 120, vx: 135, vy: 85, r: 18 });
      if (this.ctx.match.difficulty !== 'chill') {
        this.sweepers.push({ x: this.worldWidth * 0.5, y: this.worldHeight - 120, vx: -125, vy: -95, r: 18 });
      }
    }

    if (this.ctx.match.arenaIndex === 2) {
      this.boostPads = [
        { gx: 5, gy: 3, cd: 0 },
        { gx: 14, gy: 3, cd: 0 },
        { gx: 5, gy: 9, cd: 0 },
        { gx: 14, gy: 9, cd: 0 },
      ];
    }

    this.barrels = [
      { gx: 9, gy: 2, respawn: 0 },
      { gx: 10, gy: 10, respawn: 0 },
      { gx: 4, gy: 6, respawn: 0 },
      { gx: 15, gy: 6, respawn: 0 },
    ];
  }

  private spawnPlayers(): void {
    const spawns: [number, number][] = [
      [2, 10],
      [17, 10],
      [17, 2],
      [2, 2],
    ];
    this.players = this.ctx.profiles.map((p, idx) => {
      const [gx, gy] = spawns[idx];
      this.paintCircle(gx, gy, 1, p.index);
      return {
        index: p.index,
        x: (gx + 0.5) * this.tileSize,
        y: (gy + 0.5) * this.tileSize,
        vx: 0,
        vy: 0,
        facingX: idx % 2 === 0 ? 1 : -1,
        facingY: 0,
        surgeCooldown: 0,
        surgeTimer: 0,
        splashCooldown: 0,
        stunTimer: 0,
        boostTimer: 0,
        rollerTimer: 0,
      };
    });
  }

  private paintTile(gx: number, gy: number, owner: number): void {
    const ix = Math.floor(gx);
    const iy = Math.floor(gy);
    if (ix < 0 || iy < 0 || ix >= this.cols || iy >= this.rows) return;
    if (this.owners[iy][ix] === -2 || this.owners[iy][ix] === owner) return;
    this.owners[iy][ix] = owner;
    this.bounce[iy][ix] = 1;
  }

  private paintCircle(cx: number, cy: number, radTiles: number, owner: number): void {
    const icx = Math.floor(cx);
    const icy = Math.floor(cy);
    const maxR = Math.ceil(radTiles);
    for (let dy = -maxR; dy <= maxR; dy++) {
      for (let dx = -maxR; dx <= maxR; dx++) {
        if (dx * dx + dy * dy <= radTiles * radTiles + 0.5) {
          this.paintTile(icx + dx, icy + dy, owner);
        }
      }
    }
  }

  public update(dt: number, inputs: PlayerInputState[], viewportW: number, viewportH: number): void {
    this.timeElapsed += dt;
    if (this.result) {
      this.ctx.particles.update(dt);
      this.ctx.camera.update([], this.worldWidth, this.worldHeight, viewportW, viewportH, dt, 0.95, 1.08);
      return;
    }

    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }

    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        if (this.bounce[y][x] > 0) this.bounce[y][x] = Math.max(0, this.bounce[y][x] - dt * 5.5);
      }
    }

    this.bonusZone.timer -= dt;
    if (this.bonusZone.timer <= 0) {
      this.bonusZone.timer = 11;
      this.bonusZone.gx = 2 + Math.floor(Math.random() * (this.cols - 7));
      this.bonusZone.gy = 2 + Math.floor(Math.random() * (this.rows - 6));
      this.bannerText = '2X GOLD ZONE SHIFTED!';
      this.bannerTimer = 1.6;
    }

    for (const bar of this.barrels) bar.respawn = Math.max(0, bar.respawn - dt);
    for (const pad of this.boostPads) pad.cd = Math.max(0, pad.cd - dt);

    for (const sw of this.sweepers) {
      sw.x += sw.vx * dt;
      sw.y += sw.vy * dt;
      if (sw.x < 34 || sw.x > this.worldWidth - 34) sw.vx *= -1;
      if (sw.y < 34 || sw.y > this.worldHeight - 34) sw.vy *= -1;
      this.paintTile(Math.floor(sw.x / this.tileSize), Math.floor(sw.y / this.tileSize), -1);
    }

    const r = 17;
    for (const p of this.players) {
      p.surgeCooldown = Math.max(0, p.surgeCooldown - dt);
      p.surgeTimer = Math.max(0, p.surgeTimer - dt);
      p.splashCooldown = Math.max(0, p.splashCooldown - dt);
      p.stunTimer = Math.max(0, p.stunTimer - dt);
      p.boostTimer = Math.max(0, p.boostTimer - dt);
      p.rollerTimer = Math.max(0, p.rollerTimer - dt);

      const inp = inputs[p.index];
      if (p.stunTimer <= 0) {
        if (Math.hypot(inp.moveX, inp.moveY) > 0.1) {
          const len = Math.hypot(inp.moveX, inp.moveY);
          p.facingX = inp.moveX / len;
          p.facingY = inp.moveY / len;
        }
        const spd = (p.boostTimer > 0 ? 340 : 255) * (p.surgeTimer > 0 ? 2.1 : 1);
        p.vx += (inp.moveX * spd - p.vx) * Math.min(1, dt * 14);
        p.vy += (inp.moveY * spd - p.vy) * Math.min(1, dt * 14);

        const pgxNow = Math.floor(p.x / this.tileSize);
        const pgyNow = Math.floor(p.y / this.tileSize);
        const curOwner = this.owners[pgyNow]?.[pgxNow];
        const autoSurge =
          Math.hypot(inp.moveX, inp.moveY) > 0.88 && curOwner !== undefined && curOwner !== p.index;

        if ((inp.action1Pressed || inp.action1Held || autoSurge) && p.surgeCooldown <= 0) {
          p.surgeCooldown = 2.1;
          p.surgeTimer = 0.25;
          p.vx = p.facingX * 560;
          p.vy = p.facingY * 560;
          this.ctx.audio.playDash();
          this.ctx.particles.burst(p.x, p.y, this.ctx.profiles[p.index].color.hex, 10, 170, 5);
        }

        let unownedNearby = 0;
        if (p.splashCooldown <= 0) {
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              const o = this.owners[pgyNow + dy]?.[pgxNow + dx];
              if (o !== undefined && o !== -2 && o !== p.index) unownedNearby++;
            }
          }
        }
        const autoSplash = unownedNearby >= 5 && Math.hypot(inp.moveX, inp.moveY) > 0.25;

        if ((inp.action2Pressed || inp.action2Held || autoSplash) && p.splashCooldown <= 0) {
          p.splashCooldown = 2.6;
          this.paintCircle(pgxNow, pgyNow, 1.55, p.index);
          const col = this.ctx.profiles[p.index].color.hex;
          this.ctx.audio.playPaintSplash();
          this.ctx.particles.ring(p.x, p.y, col, 88);
          this.ctx.particles.burst(p.x, p.y, col, 16, 220, 5);
          for (const other of this.players) {
            if (other.index === p.index) continue;
            const dx = other.x - p.x;
            const dy = other.y - p.y;
            const d = Math.hypot(dx, dy);
            if (d < 85 && d > 0.01) {
              other.vx = (dx / d) * 380;
              other.vy = (dy / d) * 380;
              other.stunTimer = 0.35;
            }
          }
        }
      } else {
        p.vx *= 0.88;
        p.vy *= 0.88;
      }

      const nx = Math.max(r, Math.min(this.worldWidth - r, p.x + p.vx * dt));
      const ny = Math.max(r, Math.min(this.worldHeight - r, p.y + p.vy * dt));
      if (this.owners[Math.floor(ny / this.tileSize)]?.[Math.floor(nx / this.tileSize)] !== -2) {
        p.x = nx;
        p.y = ny;
      }

      const pgx = Math.floor(p.x / this.tileSize);
      const pgy = Math.floor(p.y / this.tileSize);
      if (p.surgeTimer > 0 || p.rollerTimer > 0) {
        this.paintCircle(pgx, pgy, 1.1, p.index);
      } else {
        this.paintTile(pgx, pgy, p.index);
      }

      for (const pad of this.boostPads) {
        if (pad.cd <= 0 && pgx === pad.gx && pgy === pad.gy) {
          pad.cd = 1.6;
          p.boostTimer = 2.8;
          this.paintCircle(pad.gx, pad.gy, 1.5, p.index);
          this.ctx.audio.playPowerup();
          this.ctx.particles.popText(p.x, p.y - 18, 'BOOST!', '#22d3ee');
        }
      }

      for (const bar of this.barrels) {
        if (bar.respawn <= 0 && pgx === bar.gx && pgy === bar.gy) {
          bar.respawn = 8.5;
          this.paintCircle(bar.gx, bar.gy, 2.3, p.index);
          p.rollerTimer = 4.0;
          this.ctx.audio.playPaintSplash();
          this.ctx.particles.burst(p.x, p.y, this.ctx.profiles[p.index].color.hex, 20, 240, 5);
          this.ctx.particles.popText(p.x, p.y - 18, 'GIANT ROLLER!', '#fde047');
        }
      }

      for (const sw of this.sweepers) {
        if (Math.hypot(p.x - sw.x, p.y - sw.y) < r + sw.r) {
          const dx = p.x - sw.x;
          const dy = p.y - sw.y;
          const d = Math.max(1, Math.hypot(dx, dy));
          p.vx = (dx / d) * 340;
          p.vy = (dy / d) * 340;
          p.stunTimer = 0.25;
          this.ctx.audio.playHit();
        }
      }
    }

    this.recompute();
    this.ctx.particles.update(dt);
    this.ctx.camera.update(
      this.players.map((p) => ({ x: p.x, y: p.y })),
      this.worldWidth,
      this.worldHeight,
      viewportW,
      viewportH,
      dt,
      0.95,
      1.12,
    );

    if (this.timeRemaining <= 0) this.finishRound();
  }

  public render(ctx: CanvasRenderingContext2D, viewportW: number, viewportH: number): void {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, viewportW, viewportH);

    ctx.save();
    this.ctx.camera.applyTransform(ctx, this.worldWidth, this.worldHeight, viewportW, viewportH);

    // Outer Stage Plinth
    drawBlock25D(ctx, -10, -10, this.worldWidth + 20, this.worldHeight + 20, 14, '#1e293b', '#0b1120', '#38bdf8', 14);

    // Raised 2.5D Tiles
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        const owner = this.owners[y][x];
        const wx = x * this.tileSize;
        const wy = y * this.tileSize;
        if (owner === -2) {
          drawBlock25D(ctx, wx + 2, wy - 6, this.tileSize - 4, this.tileSize - 4, 12, '#64748b', '#334155', '#0f172a', 7);
          continue;
        }
        const pop = Math.sin(this.bounce[y][x] * Math.PI) * 7;
        if (owner >= 0) {
          const pc = this.ctx.profiles[owner]?.color;
          drawBlock25D(
            ctx,
            wx + 2,
            wy + 2 - pop,
            this.tileSize - 4,
            this.tileSize - 4,
            4 + pop * 0.5,
            pc?.hex ?? '#fff',
            pc?.darkHex ?? '#334155',
            'rgba(15,23,42,0.28)',
            6,
          );
        } else {
          ctx.fillStyle = (x + y) % 2 === 0 ? '#e2e8f0' : '#cbd5e1';
          ctx.beginPath();
          ctx.roundRect(wx + 2, wy + 2, this.tileSize - 4, this.tileSize - 4, 5);
          ctx.fill();
        }
      }
    }

    // 2X Gold Bonus Zone
    const bx = this.bonusZone.gx * this.tileSize;
    const by = this.bonusZone.gy * this.tileSize;
    const bw = this.bonusZone.w * this.tileSize;
    const bh = this.bonusZone.h * this.tileSize;
    ctx.save();
    ctx.fillStyle = 'rgba(250, 204, 21, 0.16)';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 13px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('2X GOLD ZONE', bx + bw / 2, by + 16);
    ctx.restore();

    // Boost Pads
    for (const pad of this.boostPads) {
      const px = (pad.gx + 0.5) * this.tileSize;
      const py = (pad.gy + 0.5) * this.tileSize;
      drawCylinder25D(ctx, px, py, 16, 4, '#06b6d4', '#0e7490');
      ctx.fillStyle = '#ecfeff';
      ctx.font = '800 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⚡', px, py);
    }

    // Ink Barrels
    for (const bar of this.barrels) {
      if (bar.respawn > 0) continue;
      const px = (bar.gx + 0.5) * this.tileSize;
      const py = (bar.gy + 0.5) * this.tileSize + Math.sin(this.timeElapsed * 4 + bar.gx) * 3;
      drawCylinder25D(ctx, px, py, 15, 10, '#ec4899', '#9d174d');
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sweeper Bots
    for (const sw of this.sweepers) {
      ctx.save();
      ctx.translate(sw.x, sw.y);
      ctx.rotate(this.timeElapsed * 8);
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 6;
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(-Math.cos(a) * 24, -Math.sin(a) * 24);
        ctx.lineTo(Math.cos(a) * 24, Math.sin(a) * 24);
        ctx.stroke();
      }
      ctx.restore();
      drawCylinder25D(ctx, sw.x, sw.y, sw.r, 8, '#f8fafc', '#64748b');
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(sw.x, sw.y - 2, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Players
    const sorted = [...this.players].sort((a, b) => a.y - b.y);
    for (const p of sorted) {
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
        alive: true,
        dashing: p.surgeTimer > 0 || p.boostTimer > 0,
        stunned: p.stunTimer > 0,
        carryLabel: p.rollerTimer > 0 ? '3x3 ROLLER' : undefined,
        carryColor: '#fde047',
        scale: 1.08,
      });
    }

    this.ctx.particles.render(ctx);
    ctx.restore();
  }

  private recompute(): void {
    const counts = [0, 0, 0, 0];
    let total = 0;
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        const o = this.owners[y][x];
        if (o === -2) continue;
        const inBonus =
          x >= this.bonusZone.gx &&
          x < this.bonusZone.gx + this.bonusZone.w &&
          y >= this.bonusZone.gy &&
          y < this.bonusZone.gy + this.bonusZone.h;
        const w = inBonus ? 2 : 1;
        total += w;
        if (o >= 0 && o < 4) counts[o] += w;
      }
    }
    this.scores = counts;
    this.pcts = counts.map((c) => Math.round((c / Math.max(1, total)) * 100));
  }

  private finishRound(): void {
    const active = this.players.map((p) => ({ index: p.index, score: this.scores[p.index], pct: this.pcts[p.index] }));
    const best = Math.max(...active.map((s) => s.score));
    const winners = active.filter((s) => s.score === best).map((s) => s.index);
    const sorted = [...active].sort((a, b) => b.score - a.score);
    this.result = {
      winnerIndices: winners,
      reason: winners.length === 1 ? `${this.ctx.profiles[winners[0]].color.label} Owns the Canvas (${sorted[0].pct}%)!` : 'Tie Canvas!',
      entries: sorted.map((s, idx) => ({
        playerIndex: s.index,
        roundScore: s.score,
        alive: true,
        placement: idx + 1,
        statText: `${s.pct}% Territory (${s.score} pts)`,
      })),
    };
  }

  public getHudSnapshot(): ArcadeHudSnapshot {
    return {
      timeRemaining: this.timeRemaining,
      roundNumber: this.ctx.roundNumber,
      totalRoundsToWin: this.ctx.match.roundsToWin,
      bannerText: this.bannerText,
      territoryPcts: this.players.map((p) => this.pcts[p.index]),
      players: this.players.map((p) => ({
        index: p.index,
        label: this.ctx.profiles[p.index].color.label,
        hex: this.ctx.profiles[p.index].color.hex,
        alive: true,
        hp: 100,
        score: this.pcts[p.index],
        roundWins: this.ctx.roundWins[p.index] ?? 0,
        statusTag: `${this.pcts[p.index]}%`,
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
