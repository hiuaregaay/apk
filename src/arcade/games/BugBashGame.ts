import {
  drawBlock25D,
  drawCharacter25D,
  drawCylinder25D,
  drawSoftShadow,
  fillPatternRect,
} from '../engine/canvas25d';
import { ArcadeGameInstance, GameContext } from '../engine/gameInterface';
import { ArcadeHudSnapshot, PlayerInputState, RoundResult } from '../types';

interface BugHero {
  index: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  hp: number;
  alive: boolean;
  slashCooldown: number;
  slashAnim: number;
  flutterCooldown: number;
  flutterTimer: number;
  bigSlashTimer: number;
  speedTimer: number;
  shieldTimer: number;
  hitFlash: number;
  kills: number;
}

interface EnemyBug {
  kind: 'ant' | 'mosquito' | 'beetle';
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  r: number;
  speed: number;
  hitFlash: number;
}

interface NectarDrop {
  x: number;
  y: number;
  kind: 'big' | 'speed' | 'shield';
  bob: number;
}

interface AcornHazard {
  x: number;
  y: number;
  warn: number;
  flash: number;
}

export class BugBashGame implements ArcadeGameInstance {
  public readonly worldWidth = 920;
  public readonly worldHeight = 580;

  private ctx: GameContext;
  private heroes: BugHero[] = [];
  private enemies: EnemyBug[] = [];
  private drops: NectarDrop[] = [];
  private acorns: AcornHazard[] = [];
  private muds: { x: number; y: number; r: number }[] = [];
  private mushrooms: { x: number; y: number; r: number; pulse: number }[] = [];

  private wave = 1;
  private spawnTimer = 0.7;
  private acornTimer = 4.2;
  private teamKills = 0;
  private timeElapsed = 0;
  private timeRemaining: number;
  private bannerText: string | null = 'WAVE 1 — DEFEND THE MEADOW!';
  private bannerTimer = 1.8;
  private result: RoundResult | null = null;

  constructor(ctx: GameContext) {
    this.ctx = ctx;
    this.timeRemaining = ctx.match.roundDuration;
    this.initArena();
    this.initHeroes();
  }

  private initArena(): void {
    const cx = this.worldWidth / 2;
    const cy = this.worldHeight / 2;
    if (this.ctx.match.arenaIndex === 0 || this.ctx.match.arenaIndex === 2) {
      this.mushrooms = [
        { x: cx - 180, y: cy - 95, r: 24, pulse: 0 },
        { x: cx + 180, y: cy + 95, r: 24, pulse: 0 },
      ];
    }
    if (this.ctx.match.arenaIndex === 1) {
      this.muds = [
        { x: cx - 140, y: cy, r: 46 },
        { x: cx + 140, y: cy, r: 46 },
      ];
    }
  }

  private initHeroes(): void {
    const cx = this.worldWidth / 2;
    const cy = this.worldHeight / 2;
    const spawns: [number, number][] = [
      [cx - 80, cy + 60],
      [cx + 80, cy + 60],
      [cx + 80, cy - 60],
      [cx - 80, cy - 60],
    ];
    this.heroes = this.ctx.profiles.map((p, i) => ({
      index: p.index,
      x: spawns[i][0],
      y: spawns[i][1],
      vx: 0,
      vy: 0,
      facingX: i % 2 === 0 ? -1 : 1,
      facingY: 0,
      hp: 100,
      alive: true,
      slashCooldown: 0,
      slashAnim: 0,
      flutterCooldown: 0,
      flutterTimer: 0,
      bigSlashTimer: 0,
      speedTimer: 0,
      shieldTimer: 0,
      hitFlash: 0,
      kills: 0,
    }));
  }

  private spawnEnemy(): void {
    const edge = Math.floor(Math.random() * 4);
    let x = 60;
    let y = 60;
    if (edge === 0) {
      x = 50 + Math.random() * (this.worldWidth - 100);
      y = 32;
    } else if (edge === 1) {
      x = 50 + Math.random() * (this.worldWidth - 100);
      y = this.worldHeight - 32;
    } else if (edge === 2) {
      x = 32;
      y = 50 + Math.random() * (this.worldHeight - 100);
    } else {
      x = this.worldWidth - 32;
      y = 50 + Math.random() * (this.worldHeight - 100);
    }

    const roll = Math.random();
    const kind: EnemyBug['kind'] =
      this.wave >= 3 && roll > 0.72 ? 'beetle' : this.wave >= 2 && roll > 0.42 ? 'mosquito' : 'ant';
    const diffMult =
      this.ctx.match.difficulty === 'mayhem' ? 1.3 : this.ctx.match.difficulty === 'chill' ? 0.78 : 1;

    this.enemies.push({
      kind,
      x,
      y,
      vx: 0,
      vy: 0,
      hp: kind === 'beetle' ? 3 : 1,
      maxHp: kind === 'beetle' ? 3 : 1,
      r: kind === 'beetle' ? 20 : kind === 'mosquito' ? 13 : 15,
      speed: (kind === 'mosquito' ? 155 : kind === 'beetle' ? 88 : 112) * diffMult,
      hitFlash: 0,
    });
  }

  public update(dt: number, inputs: PlayerInputState[], viewportW: number, viewportH: number): void {
    this.timeElapsed += dt;
    if (this.result) {
      this.ctx.particles.update(dt);
      this.ctx.camera.update([], this.worldWidth, this.worldHeight, viewportW, viewportH, dt, 0.94, 1.04);
      return;
    }

    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }

    const newWave = 1 + Math.floor(this.timeElapsed / 16);
    if (newWave > this.wave) {
      this.wave = newWave;
      this.bannerText = `WAVE ${this.wave}!`;
      this.bannerTimer = 1.6;
      this.ctx.audio.playPowerup();
    }

    const diffRate =
      this.ctx.match.difficulty === 'mayhem' ? 0.65 : this.ctx.match.difficulty === 'chill' ? 1.25 : 0.9;
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.enemies.length < 18) {
      this.spawnTimer = Math.max(0.32, (1.25 - this.wave * 0.12) * diffRate);
      this.spawnEnemy();
    }

    // Falling acorns (Arena 1 & 2)
    if (this.ctx.match.arenaIndex >= 1) {
      this.acornTimer -= dt;
      if (this.acornTimer <= 0) {
        this.acornTimer = 3.8;
        this.acorns.push({
          x: 110 + Math.random() * (this.worldWidth - 220),
          y: 90 + Math.random() * (this.worldHeight - 180),
          warn: 1.0,
          flash: 0,
        });
      }
    }

    for (let i = this.acorns.length - 1; i >= 0; i--) {
      const a = this.acorns[i];
      if (a.warn > 0) {
        a.warn -= dt;
        if (a.warn <= 0) {
          a.flash = 0.28;
          this.ctx.audio.playHit();
          this.ctx.particles.burst(a.x, a.y, '#92400e', 12, 180, 5);
          for (const h of this.heroes) {
            if (h.alive && h.flutterTimer <= 0 && Math.hypot(h.x - a.x, h.y - a.y) < 42) {
              this.damageHero(h, 20);
            }
          }
        }
      } else {
        a.flash -= dt;
        if (a.flash <= 0) this.acorns.splice(i, 1);
      }
    }

    for (const m of this.mushrooms) m.pulse = Math.max(0, m.pulse - dt * 5);

    const r = 18;
    for (const h of this.heroes) {
      if (!h.alive) continue;
      h.slashCooldown = Math.max(0, h.slashCooldown - dt);
      h.slashAnim = Math.max(0, h.slashAnim - dt);
      h.flutterCooldown = Math.max(0, h.flutterCooldown - dt);
      h.flutterTimer = Math.max(0, h.flutterTimer - dt);
      h.bigSlashTimer = Math.max(0, h.bigSlashTimer - dt);
      h.speedTimer = Math.max(0, h.speedTimer - dt);
      h.shieldTimer = Math.max(0, h.shieldTimer - dt);
      h.hitFlash = Math.max(0, h.hitFlash - dt);

      const inp = inputs[h.index];
      if (Math.hypot(inp.moveX, inp.moveY) > 0.1) {
        const len = Math.hypot(inp.moveX, inp.moveY);
        h.facingX = inp.moveX / len;
        h.facingY = inp.moveY / len;
      }

      const inMud = h.flutterTimer <= 0 && this.muds.some((m) => Math.hypot(h.x - m.x, h.y - m.y) < m.r);
      const spd = 250 * (h.speedTimer > 0 ? 1.32 : 1) * (h.flutterTimer > 0 ? 1.95 : 1) * (inMud ? 0.55 : 1);
      h.vx += (inp.moveX * spd - h.vx) * Math.min(1, dt * 13);
      h.vy += (inp.moveY * spd - h.vy) * Math.min(1, dt * 13);
      h.x = Math.max(46, Math.min(this.worldWidth - 46, h.x + h.vx * dt));
      h.y = Math.max(40, Math.min(this.worldHeight - 40, h.y + h.vy * dt));

      // Mushroom bounce
      for (const m of this.mushrooms) {
        const dx = h.x - m.x;
        const dy = h.y - m.y;
        const d = Math.hypot(dx, dy);
        if (d < r + m.r && d > 0.01) {
          h.vx = (dx / d) * 440;
          h.vy = (dy / d) * 440;
          m.pulse = 1;
          this.ctx.audio.playJump();
        }
      }

      // Co-op revive fallen allies by touching
      if (this.ctx.match.coopMode) {
        for (const ally of this.heroes) {
          if (!ally.alive && Math.hypot(h.x - ally.x, h.y - ally.y) < 42) {
            ally.alive = true;
            ally.hp = 50;
            this.ctx.audio.playPowerup();
            this.ctx.particles.popText(ally.x, ally.y - 20, 'REVIVED!', '#4ade80');
          }
        }
      }

      // Auto-Slash attack with one joystick
      const nearBug = this.enemies.find((e) => Math.hypot(e.x - h.x, e.y - h.y) < (h.bigSlashTimer > 0 ? 98 : 76));
      const wantSlash = inp.action1Pressed || inp.action1Held || Boolean(nearBug);

      if (wantSlash && h.slashCooldown <= 0) {
        h.slashCooldown = 0.36;
        h.slashAnim = 0.18;
        this.ctx.audio.playDash();
        const reach = h.bigSlashTimer > 0 ? 98 : 76;
        for (let i = this.enemies.length - 1; i >= 0; i--) {
          const e = this.enemies[i];
          if (Math.hypot(e.x - h.x, e.y - h.y) < reach + e.r) {
            e.hp -= 1;
            e.hitFlash = 0.12;
            const ang = Math.atan2(e.y - h.y, e.x - h.x);
            e.vx = Math.cos(ang) * 260;
            e.vy = Math.sin(ang) * 260;
            if (e.hp <= 0) {
              this.killEnemy(i, h);
            } else {
              this.ctx.audio.playHit();
            }
          }
        }
      }

      const dangerAcorn = this.acorns.some((a) => a.warn > 0 && a.warn < 0.25 && Math.hypot(h.x - a.x, h.y - a.y) < 44);
      if ((inp.action2Pressed || inp.action2Held || dangerAcorn) && h.flutterCooldown <= 0) {
        h.flutterCooldown = 1.4;
        h.flutterTimer = 0.24;
        h.vx = h.facingX * 520;
        h.vy = h.facingY * 520;
        this.ctx.audio.playJump();
        this.ctx.particles.burst(h.x, h.y, '#a3e635', 7, 130, 4);
      }

      // Nectar pickup
      for (let i = this.drops.length - 1; i >= 0; i--) {
        const d = this.drops[i];
        if (Math.hypot(h.x - d.x, h.y - d.y) < r + 16) {
          this.ctx.audio.playPowerup();
          if (d.kind === 'big') {
            h.bigSlashTimer = 6;
            this.ctx.particles.popText(h.x, h.y - 20, 'GIANT BLADE!', '#fde047');
          } else if (d.kind === 'speed') {
            h.speedTimer = 6;
            this.ctx.particles.popText(h.x, h.y - 20, 'SPEED WINGS!', '#38bdf8');
          } else {
            h.shieldTimer = 6;
            this.ctx.particles.popText(h.x, h.y - 20, 'LEAF SHIELD!', '#4ade80');
          }
          this.drops.splice(i, 1);
        }
      }
    }

    // Update enemies
    const aliveHeroes = this.heroes.filter((h) => h.alive);
    for (const e of this.enemies) {
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      let target: BugHero | null = null;
      let minDist = Infinity;
      for (const h of aliveHeroes) {
        const d = Math.hypot(h.x - e.x, h.y - e.y);
        if (d < minDist) {
          minDist = d;
          target = h;
        }
      }
      if (target && minDist > 0.01) {
        const tx = ((target.x - e.x) / minDist) * e.speed;
        const ty = ((target.y - e.y) / minDist) * e.speed;
        e.vx += (tx - e.vx) * Math.min(1, dt * 6);
        e.vy += (ty - e.vy) * Math.min(1, dt * 6);
      }
      e.x += e.vx * dt;
      e.y += e.vy * dt;

      for (const h of aliveHeroes) {
        if (h.flutterTimer <= 0 && h.hitFlash <= 0 && Math.hypot(h.x - e.x, h.y - e.y) < r + e.r) {
          this.damageHero(h, e.kind === 'beetle' ? 22 : 14);
          const ang = Math.atan2(h.y - e.y, h.x - e.x);
          h.vx = Math.cos(ang) * 260;
          h.vy = Math.sin(ang) * 260;
        }
      }
    }

    this.ctx.particles.update(dt);
    this.ctx.camera.update([], this.worldWidth, this.worldHeight, viewportW, viewportH, dt, 0.94, 1.04);

    if (aliveHeroes.length === 0 || this.timeRemaining <= 0) {
      this.finishRound(aliveHeroes.length > 0);
    }
  }

  private killEnemy(idx: number, killer: BugHero): void {
    const e = this.enemies[idx];
    this.enemies.splice(idx, 1);
    killer.kills += e.kind === 'beetle' ? 3 : 1;
    this.teamKills += 1;
    this.ctx.audio.playCoin();
    this.ctx.particles.burst(e.x, e.y, '#a3e635', 10, 170, 4);
    this.ctx.particles.popText(e.x, e.y - 12, e.kind === 'beetle' ? '+3' : '+1', '#fde047');

    if (Math.random() < 0.22 && this.drops.length < 4) {
      const kinds: NectarDrop['kind'][] = ['big', 'speed', 'shield'];
      this.drops.push({
        x: e.x,
        y: e.y,
        kind: kinds[Math.floor(Math.random() * kinds.length)],
        bob: Math.random() * Math.PI * 2,
      });
    }
  }

  private damageHero(h: BugHero, dmg: number): void {
    if (h.shieldTimer > 0) {
      h.shieldTimer = 0;
      this.ctx.audio.playHit();
      this.ctx.particles.popText(h.x, h.y - 18, 'BLOCKED!', '#4ade80');
      return;
    }
    h.hp = Math.max(0, h.hp - dmg);
    h.hitFlash = 0.25;
    this.ctx.audio.playHit();
    this.ctx.camera.addShake(6, this.ctx.arcadeSettings.screenShake);
    if (h.hp <= 0) {
      h.alive = false;
      this.ctx.audio.playEliminate();
      this.ctx.particles.burst(h.x, h.y, this.ctx.profiles[h.index].color.hex, 20, 210, 5);
      this.ctx.particles.popText(h.x, h.y - 16, this.ctx.match.coopMode ? 'DOWN! TOUCH TO REVIVE' : 'OUT!', '#f87171');
    }
  }

  public render(ctx: CanvasRenderingContext2D, viewportW: number, viewportH: number): void {
    ctx.fillStyle = '#142612';
    ctx.fillRect(0, 0, viewportW, viewportH);

    ctx.save();
    this.ctx.camera.applyTransform(ctx, this.worldWidth, this.worldHeight, viewportW, viewportH);

    drawBlock25D(ctx, 26, 20, this.worldWidth - 52, this.worldHeight - 40, 14, '#3c8d40', '#166534', '#052e16', 20);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(36, 28, this.worldWidth - 72, this.worldHeight - 56, 12);
    ctx.clip();
    fillPatternRect(ctx, 'grass', 36, 28, this.worldWidth - 72, this.worldHeight - 56);
    ctx.restore();

    // Mud puddles
    for (const m of this.muds) {
      ctx.fillStyle = 'rgba(120, 53, 15, 0.7)';
      ctx.beginPath();
      ctx.ellipse(m.x, m.y, m.r, m.r * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Mushrooms
    for (const m of this.mushrooms) {
      const sc = 1 + m.pulse * 0.25;
      drawCylinder25D(ctx, m.x, m.y, m.r * sc, 10, '#fb7185', '#be123c');
    }

    // Acorn shadows
    for (const a of this.acorns) {
      ctx.save();
      ctx.strokeStyle = a.warn > 0 ? '#fde047' : '#ef4444';
      ctx.fillStyle = a.warn > 0 ? 'rgba(250, 204, 21, 0.22)' : 'rgba(146, 64, 14, 0.75)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(a.x, a.y, 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Nectar drops
    for (const d of this.drops) {
      const py = d.y + Math.sin(this.timeElapsed * 5 + d.bob) * 3.5;
      const col = d.kind === 'big' ? '#fde047' : d.kind === 'speed' ? '#38bdf8' : '#4ade80';
      drawCylinder25D(ctx, d.x, py, 12, 6, col, '#0f172a');
    }

    // Enemy bugs
    for (const e of this.enemies) {
      drawSoftShadow(ctx, e.x, e.y + e.r * 0.65, e.r, e.r * 0.55, 0.32);
      ctx.save();
      ctx.translate(e.x, e.y);
      const col =
        e.hitFlash > 0
          ? '#ffffff'
          : e.kind === 'beetle'
          ? '#7c3aed'
          : e.kind === 'mosquito'
          ? '#06b6d4'
          : '#ef4444';
      ctx.fillStyle = col;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, e.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(-4, -3, 2.8, 0, Math.PI * 2);
      ctx.arc(4, -3, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Heroes
    const sorted = [...this.heroes].sort((a, b) => a.y - b.y);
    for (const h of sorted) {
      if (!h.alive) {
        if (this.ctx.match.coopMode) {
          ctx.save();
          ctx.strokeStyle = '#4ade80';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(h.x, h.y, 24, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.font = '800 10px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('REVIVE', h.x, h.y + 4);
          ctx.restore();
        }
        continue;
      }

      if (h.slashAnim > 0) {
        ctx.save();
        ctx.strokeStyle = h.bigSlashTimer > 0 ? '#fde047' : '#ffffff';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.bigSlashTimer > 0 ? 84 : 60, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      const prof = this.ctx.profiles[h.index];
      drawCharacter25D(ctx, {
        x: h.x,
        y: h.y,
        vx: h.vx,
        vy: h.vy,
        facingX: h.facingX,
        facingY: h.facingY,
        time: this.timeElapsed,
        characterId: prof.characterId,
        color: prof.color,
        alive: h.alive,
        dashing: h.flutterTimer > 0,
        shielded: h.shieldTimer > 0,
        hitFlash: h.hitFlash > 0,
        hpRatio: h.hp / 100,
        showHpBar: true,
        bugStyle: true,
        scale: 1.05,
      });
    }

    this.ctx.particles.render(ctx);
    ctx.restore();
  }

  private finishRound(survived: boolean): void {
    const sorted = [...this.heroes].sort((a, b) => b.kills - a.kills || b.hp - a.hp);
    if (this.ctx.match.coopMode) {
      this.result = {
        winnerIndices: survived ? this.heroes.map((h) => h.index) : [],
        isCoopWin: survived,
        reason: survived
          ? `Garden Defended! ${this.teamKills} Pests Bashed!`
          : `Swarmed on Wave ${this.wave}!`,
        entries: sorted.map((h, idx) => ({
          playerIndex: h.index,
          roundScore: h.kills * 20 + (h.alive ? 100 : 0),
          alive: h.alive,
          placement: idx + 1,
          statText: `${h.kills} Bug KOs · ${Math.round(h.hp)} HP`,
        })),
      };
      return;
    }

    const best = sorted[0].kills;
    const winners = this.heroes.filter((h) => h.kills === best).map((h) => h.index);
    this.result = {
      winnerIndices: winners,
      reason:
        winners.length === 1
          ? `${this.ctx.profiles[winners[0]].color.label} Leads with ${best} Bug KOs!`
          : `Bug Bash Tie at ${best}!`,
      entries: sorted.map((h, idx) => ({
        playerIndex: h.index,
        roundScore: h.kills * 50 + (h.alive ? 50 : 0),
        alive: h.alive,
        placement: idx + 1,
        statText: `${h.kills} Bug KOs · ${h.alive ? `${Math.round(h.hp)} HP` : 'KO'}`,
      })),
    };
  }

  public getHudSnapshot(): ArcadeHudSnapshot {
    return {
      timeRemaining: this.timeRemaining,
      roundNumber: this.ctx.roundNumber,
      totalRoundsToWin: this.ctx.match.roundsToWin,
      bannerText: this.bannerText,
      waveLabel: `Wave ${this.wave}`,
      players: this.heroes.map((h) => ({
        index: h.index,
        label: this.ctx.profiles[h.index].color.label,
        hex: this.ctx.profiles[h.index].color.hex,
        alive: h.alive,
        hp: h.hp,
        score: h.kills,
        roundWins: this.ctx.roundWins[h.index] ?? 0,
        statusTag: h.alive ? `${h.kills} KO` : 'DOWN',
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
