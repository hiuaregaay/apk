import {
  drawBlock25D,
  drawCharacter25D,
  drawCylinder25D,
  drawSoftShadow,
  fillPatternRect,
} from '../engine/canvas25d';
import { ArcadeGameInstance, GameContext } from '../engine/gameInterface';
import { ArcadeHudSnapshot, PlayerInputState, RoundResult } from '../types';

interface HeistPlayer {
  index: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  vaultX: number;
  vaultY: number;
  carrying: number;
  banked: number;
  stealCooldown: number;
  stealTimer: number;
  shieldCooldown: number;
  shieldTimer: number;
  stunTimer: number;
}

interface CrystalNode {
  x: number;
  y: number;
  value: number;
  color: string;
  bobOffset: number;
}

interface CrystalTrap {
  owner: number;
  x: number;
  y: number;
  r: number;
  life: number;
}

interface BoostPad {
  x: number;
  y: number;
  r: number;
}

export class CrystalHeistGame implements ArcadeGameInstance {
  public readonly worldWidth = 920;
  public readonly worldHeight = 580;

  private ctx: GameContext;
  private players: HeistPlayer[] = [];
  private crystals: CrystalNode[] = [];
  private traps: CrystalTrap[] = [];
  private pads: BoostPad[] = [];
  private pillars: { x: number; y: number; r: number }[] = [];

  private spawnTimer = 1.0;
  private timeElapsed = 0;
  private timeRemaining: number;
  private bannerText: string | null = 'BANK CRYSTALS IN YOUR VAULT!';
  private bannerTimer = 1.8;
  private result: RoundResult | null = null;

  constructor(ctx: GameContext) {
    this.ctx = ctx;
    this.timeRemaining = ctx.match.roundDuration;
    this.initArena();
    this.initPlayers();
    for (let i = 0; i < 8; i++) this.spawnCrystal(i === 0);
  }

  private initArena(): void {
    const cx = this.worldWidth / 2;
    const cy = this.worldHeight / 2;
    if (this.ctx.match.arenaIndex === 1) {
      this.pillars = [
        { x: cx - 150, y: cy, r: 28 },
        { x: cx + 150, y: cy, r: 28 },
      ];
    } else if (this.ctx.match.arenaIndex === 2) {
      this.pads = [
        { x: cx, y: cy - 170, r: 26 },
        { x: cx, y: cy + 170, r: 26 },
        { x: cx - 220, y: cy, r: 26 },
        { x: cx + 220, y: cy, r: 26 },
      ];
    }
  }

  private initPlayers(): void {
    const corners: [number, number][] = [
      [115, 475],
      [805, 475],
      [805, 105],
      [115, 105],
    ];
    this.players = this.ctx.profiles.map((p, i) => {
      const [vx, vy] = corners[i];
      return {
        index: p.index,
        x: vx,
        y: vy,
        vx: 0,
        vy: 0,
        facingX: vx < 460 ? 1 : -1,
        facingY: vy < 290 ? 1 : -1,
        vaultX: vx,
        vaultY: vy,
        carrying: 0,
        banked: 0,
        stealCooldown: 0,
        stealTimer: 0,
        shieldCooldown: 0,
        shieldTimer: 0,
        stunTimer: 0,
      };
    });
  }

  private spawnCrystal(goldCore = false): void {
    const cx = this.worldWidth / 2;
    const cy = this.worldHeight / 2;
    const ang = Math.random() * Math.PI * 2;
    const dist = goldCore ? Math.random() * 45 : 35 + Math.random() * 145;
    const x = cx + Math.cos(ang) * dist;
    const y = cy + Math.sin(ang) * dist * 0.72;
    const roll = Math.random();
    const isGold = goldCore || (this.ctx.match.arenaIndex === 2 && roll > 0.72);
    const isEmerald = !isGold && roll > 0.62;
    this.crystals.push({
      x,
      y,
      value: isGold ? 4 : isEmerald ? 2 : 1,
      color: isGold ? '#fbbf24' : isEmerald ? '#34d399' : '#22d3ee',
      bobOffset: Math.random() * Math.PI * 2,
    });
  }

  public update(dt: number, inputs: PlayerInputState[], viewportW: number, viewportH: number): void {
    this.timeElapsed += dt;
    if (this.result) {
      this.ctx.particles.update(dt);
      this.ctx.camera.update([], this.worldWidth, this.worldHeight, viewportW, viewportH, dt, 0.94, 1.05);
      return;
    }

    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.crystals.length < 13) {
      this.spawnTimer = 1.6;
      this.spawnCrystal(Math.random() > 0.84);
    }

    for (let i = this.traps.length - 1; i >= 0; i--) {
      this.traps[i].life -= dt;
      if (this.traps[i].life <= 0) this.traps.splice(i, 1);
    }

    const r = 18;
    for (const p of this.players) {
      p.stealCooldown = Math.max(0, p.stealCooldown - dt);
      p.stealTimer = Math.max(0, p.stealTimer - dt);
      p.shieldCooldown = Math.max(0, p.shieldCooldown - dt);
      p.shieldTimer = Math.max(0, p.shieldTimer - dt);
      p.stunTimer = Math.max(0, p.stunTimer - dt);

      const inp = inputs[p.index];
      if (p.stunTimer <= 0) {
        if (Math.hypot(inp.moveX, inp.moveY) > 0.1) {
          const len = Math.hypot(inp.moveX, inp.moveY);
          p.facingX = inp.moveX / len;
          p.facingY = inp.moveY / len;
        }
        // Weight penalty when carrying many crystals
        const weightFactor = Math.max(0.7, 1 - p.carrying * 0.03);
        const onPad = this.pads.some((pad) => Math.hypot(p.x - pad.x, p.y - pad.y) < pad.r + 12);
        const spd = 255 * weightFactor * (p.stealTimer > 0 ? 2.0 : 1) * (onPad ? 1.35 : 1);

        p.vx += (inp.moveX * spd - p.vx) * Math.min(1, dt * 13);
        p.vy += (inp.moveY * spd - p.vy) * Math.min(1, dt * 13);

        const nearGemTarget = this.players.some(
          (o) =>
            o.index !== p.index &&
            ((o.carrying > 0 && Math.hypot(o.x - p.x, o.y - p.y) < 76) ||
              (o.banked > 0 && Math.hypot(o.vaultX - p.x, o.vaultY - p.y) < 68)),
        );
        const autoSteal = nearGemTarget && Math.hypot(inp.moveX, inp.moveY) > 0.25;

        if ((inp.action1Pressed || inp.action1Held || autoSteal) && p.stealCooldown <= 0) {
          p.stealCooldown = 1.05;
          p.stealTimer = 0.22;
          p.vx = p.facingX * 540;
          p.vy = p.facingY * 540;
          this.ctx.audio.playDash();
          this.ctx.particles.burst(p.x, p.y, this.ctx.profiles[p.index].color.hex, 8, 150, 4);

          // Check direct vault raid
          for (const o of this.players) {
            if (o.index === p.index) continue;
            if (Math.hypot(p.x - o.vaultX, p.y - o.vaultY) < 68 && o.banked > 0) {
              const stolen = Math.min(2, o.banked);
              o.banked -= stolen;
              p.carrying += stolen;
              this.ctx.audio.playCoin();
              this.ctx.particles.popText(o.vaultX, o.vaultY - 20, `RAIDED -${stolen}!`, '#fb7185');
            }
          }
        }

        const chasedWithLoot =
          p.carrying >= 2 &&
          this.players.some((o) => o.index !== p.index && Math.hypot(o.x - p.x, o.y - p.y) < 92);

        if ((inp.action2Pressed || inp.action2Held || chasedWithLoot) && p.shieldCooldown <= 0) {
          p.shieldCooldown = 3.6;
          p.shieldTimer = 2.0;
          this.traps.push({
            owner: p.index,
            x: p.x - p.facingX * 22,
            y: p.y - p.facingY * 22,
            r: 20,
            life: 6.5,
          });
          this.ctx.audio.playPowerup();
          this.ctx.particles.ring(p.x, p.y, '#38bdf8', 46);
        }
      } else {
        p.vx *= 0.88;
        p.vy *= 0.88;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.x = Math.max(52, Math.min(this.worldWidth - 52, p.x));
      p.y = Math.max(44, Math.min(this.worldHeight - 44, p.y));

      for (const pil of this.pillars) {
        const dx = p.x - pil.x;
        const dy = p.y - pil.y;
        const d = Math.hypot(dx, dy);
        if (d < r + pil.r && d > 0.01) {
          p.x = pil.x + (dx / d) * (r + pil.r);
          p.y = pil.y + (dy / d) * (r + pil.r);
        }
      }

      // Collect crystals
      for (let i = this.crystals.length - 1; i >= 0; i--) {
        const c = this.crystals[i];
        if (Math.hypot(p.x - c.x, p.y - c.y) < r + 16) {
          p.carrying += c.value;
          this.ctx.audio.playCoin();
          this.ctx.particles.popText(c.x, c.y - 12, `+${c.value}`, c.color);
          this.ctx.particles.burst(c.x, c.y, c.color, 7, 130, 4);
          this.crystals.splice(i, 1);
        }
      }

      // Bank crystals in own Home Vault
      if (p.carrying > 0 && Math.hypot(p.x - p.vaultX, p.y - p.vaultY) < 48) {
        p.banked += p.carrying;
        this.ctx.audio.playPowerup();
        this.ctx.particles.ring(p.vaultX, p.vaultY, this.ctx.profiles[p.index].color.hex, 66);
        this.ctx.particles.popText(p.vaultX, p.vaultY - 22, `BANKED +${p.carrying}!`, '#4ade80');
        p.carrying = 0;
      }

      // Traps
      for (let i = this.traps.length - 1; i >= 0; i--) {
        const t = this.traps[i];
        if (t.owner === p.index) continue;
        if (Math.hypot(p.x - t.x, p.y - t.y) < r + t.r) {
          this.traps.splice(i, 1);
          if (p.shieldTimer <= 0) {
            p.stunTimer = 0.75;
            this.dropCarried(p, 2);
            this.ctx.audio.playHit();
            this.ctx.particles.popText(p.x, p.y - 20, 'SNARED!', '#a855f7');
          }
        }
      }
    }

    // Steal tackles between players
    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i];
        const b = this.players[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d < r * 2 && d > 0.01) {
          const nx = dx / d;
          const ny = dy / d;
          const push = (r * 2 - d) * 0.5;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;

          if (a.stealTimer > 0 && b.stealTimer <= 0 && b.shieldTimer <= 0) {
            b.vx = nx * 420;
            b.vy = ny * 420;
            b.stunTimer = 0.35;
            this.dropCarried(b, 2);
            this.ctx.audio.playHit();
          } else if (b.stealTimer > 0 && a.stealTimer <= 0 && a.shieldTimer <= 0) {
            a.vx = -nx * 420;
            a.vy = -ny * 420;
            a.stunTimer = 0.35;
            this.dropCarried(a, 2);
            this.ctx.audio.playHit();
          }
        }
      }
    }

    this.ctx.particles.update(dt);
    this.ctx.camera.update([], this.worldWidth, this.worldHeight, viewportW, viewportH, dt, 0.94, 1.05);

    if (this.timeRemaining <= 0) {
      this.finishRound();
    }
  }

  private dropCarried(p: HeistPlayer, maxDrop: number): void {
    const count = Math.min(maxDrop, p.carrying);
    if (count <= 0) return;
    p.carrying -= count;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      this.crystals.push({
        x: Math.max(80, Math.min(this.worldWidth - 80, p.x + Math.cos(a) * 48)),
        y: Math.max(70, Math.min(this.worldHeight - 70, p.y + Math.sin(a) * 48)),
        value: 1,
        color: '#22d3ee',
        bobOffset: Math.random() * Math.PI * 2,
      });
    }
    this.ctx.particles.popText(p.x, p.y - 22, `DROPPED ${count}!`, '#f87171');
  }

  public render(ctx: CanvasRenderingContext2D, viewportW: number, viewportH: number): void {
    ctx.fillStyle = '#0c1222';
    ctx.fillRect(0, 0, viewportW, viewportH);

    ctx.save();
    this.ctx.camera.applyTransform(ctx, this.worldWidth, this.worldHeight, viewportW, viewportH);

    drawBlock25D(ctx, 26, 20, this.worldWidth - 52, this.worldHeight - 40, 14, '#1e293b', '#0f172a', '#020617', 20);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(36, 28, this.worldWidth - 72, this.worldHeight - 56, 12);
    ctx.clip();
    fillPatternRect(ctx, 'cavern', 36, 28, this.worldWidth - 72, this.worldHeight - 56);
    ctx.restore();

    // Boost pads
    for (const pad of this.pads) {
      ctx.save();
      ctx.fillStyle = 'rgba(34, 211, 238, 0.28)';
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(pad.x, pad.y, pad.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Player Vaults
    for (const p of this.players) {
      const col = this.ctx.profiles[p.index].color;
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.strokeStyle = col.hex;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(p.vaultX - 42, p.vaultY - 36, 84, 72, 16);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = col.hex;
      ctx.font = '800 11px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${col.label} VAULT`, p.vaultX, p.vaultY - 14);
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 18px "Fredoka", sans-serif';
      ctx.fillText(`💎 ${p.banked}`, p.vaultX, p.vaultY + 12);
      ctx.restore();
    }

    // Pillars
    for (const pil of this.pillars) {
      drawCylinder25D(ctx, pil.x, pil.y, pil.r, 16, '#475569', '#1e293b');
    }

    // Traps
    for (const t of this.traps) {
      ctx.save();
      ctx.strokeStyle = '#c084fc';
      ctx.fillStyle = 'rgba(168, 85, 247, 0.26)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Crystals
    for (const c of this.crystals) {
      const bob = Math.sin(this.timeElapsed * 5 + c.bobOffset) * 3.5;
      drawSoftShadow(ctx, c.x, c.y + 10, 11, 6, 0.3);
      ctx.save();
      ctx.translate(c.x, c.y + bob);
      ctx.fillStyle = c.color;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, -13);
      ctx.lineTo(10, 0);
      ctx.lineTo(0, 13);
      ctx.lineTo(-10, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Players sorted by Y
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
        dashing: p.stealTimer > 0,
        shielded: p.shieldTimer > 0,
        stunned: p.stunTimer > 0,
        carryLabel: p.carrying > 0 ? `💎 x${p.carrying}` : undefined,
        carryColor: '#22d3ee',
        scale: 1.05,
      });
    }

    this.ctx.particles.render(ctx);
    ctx.restore();
  }

  private finishRound(): void {
    const sorted = [...this.players].sort((a, b) => b.banked - a.banked || b.carrying - a.carrying);
    const best = sorted[0].banked;
    const winners = this.players.filter((p) => p.banked === best).map((p) => p.index);
    const reason =
      winners.length === 1
        ? `${this.ctx.profiles[winners[0]].color.label} Banked ${best} Gems!`
        : `Vault Tie at ${best} Gems!`;
    this.result = {
      winnerIndices: winners,
      reason,
      entries: sorted.map((p, idx) => ({
        playerIndex: p.index,
        roundScore: p.banked * 100 + p.carrying * 10,
        alive: true,
        placement: idx + 1,
        statText: `${p.banked} Banked · ${p.carrying} Held`,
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
        alive: true,
        hp: 100,
        score: p.banked,
        roundWins: this.ctx.roundWins[p.index] ?? 0,
        statusTag: p.carrying > 0 ? `${p.banked} (+${p.carrying})` : `${p.banked} Gems`,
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
