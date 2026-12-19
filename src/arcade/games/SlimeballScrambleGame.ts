import {
  drawBlock25D,
  drawCharacter25D,
  drawCylinder25D,
  drawSoftShadow,
  fillPatternRect,
  PatternTheme,
} from '../engine/canvas25d';
import { ArcadeGameInstance, GameContext } from '../engine/gameInterface';
import { ArcadeHudSnapshot, PlayerInputState, RoundResult } from '../types';

interface SlimePlayer {
  index: number;
  team: number; // 0 = left/blue, 1 = right/rose
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  kickCooldown: number;
  kickAnim: number;
  dashCooldown: number;
  dashTimer: number;
  goals: number;
  touches: number;
}

interface GoalZone {
  id: number; // player index in FFA or team index in 2v2/2P
  side: 'left' | 'right' | 'top' | 'bottom';
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  label: string;
}

interface BumperPost {
  x: number;
  y: number;
  r: number;
  pulse: number;
}

export class SlimeballScrambleGame implements ArcadeGameInstance {
  public readonly worldWidth = 920;
  public readonly worldHeight = 580;

  private ctx: GameContext;
  private players: SlimePlayer[] = [];
  private goals: GoalZone[] = [];
  private bumpers: BumperPost[] = [];
  private teamScores: [number, number] = [0, 0];
  private isTeamPitch = false;

  private ball = {
    x: 460,
    y: 290,
    vx: 0,
    vy: 0,
    r: 18,
    spin: 0,
    lastTouch: -1,
    trail: [] as { x: number; y: number }[],
  };

  private readonly field = { x: 64, y: 46, w: 792, h: 488 };
  private timeElapsed = 0;
  private timeRemaining: number;
  private kickoffFreeze = 0.8;
  private bannerText: string | null = 'SLIMEBALL SCRAMBLE!';
  private bannerTimer = 1.6;
  private result: RoundResult | null = null;

  constructor(ctx: GameContext) {
    this.ctx = ctx;
    this.timeRemaining = ctx.match.roundDuration;
    this.isTeamPitch = Boolean(ctx.match.teamMode) || ctx.profiles.length === 2;
    this.initArena();
    this.initPlayers();
    this.resetBall();
  }

  private initArena(): void {
    const f = this.field;
    const cx = f.x + f.w / 2;
    const cy = f.y + f.h / 2;

    if (this.isTeamPitch) {
      this.goals = [
        {
          id: 0,
          side: 'left',
          x: f.x - 24,
          y: cy - 82,
          w: 28,
          h: 164,
          color: '#38BDF8',
          label: 'BLUE GOAL',
        },
        {
          id: 1,
          side: 'right',
          x: f.x + f.w - 4,
          y: cy - 82,
          w: 28,
          h: 164,
          color: '#FB7185',
          label: 'ROSE GOAL',
        },
      ];
    } else {
      const pCols = this.ctx.profiles.map((p) => p.color);
      this.goals = [
        {
          id: 0,
          side: 'left',
          x: f.x - 24,
          y: cy - 68,
          w: 28,
          h: 136,
          color: pCols[0].hex,
          label: pCols[0].label,
        },
        {
          id: 1,
          side: 'bottom',
          x: cx - 78,
          y: f.y + f.h - 4,
          w: 156,
          h: 26,
          color: pCols[1].hex,
          label: pCols[1].label,
        },
        {
          id: 2,
          side: 'right',
          x: f.x + f.w - 4,
          y: cy - 68,
          w: 28,
          h: 136,
          color: pCols[2].hex,
          label: pCols[2].label,
        },
      ];
      if (pCols[3]) {
        this.goals.push({
          id: 3,
          side: 'top',
          x: cx - 78,
          y: f.y - 22,
          w: 156,
          h: 26,
          color: pCols[3].hex,
          label: pCols[3].label,
        });
      }
    }

    if (this.ctx.match.arenaIndex === 1) {
      this.bumpers = [
        { x: cx - 150, y: cy - 105, r: 22, pulse: 0 },
        { x: cx + 150, y: cy - 105, r: 22, pulse: 0 },
        { x: cx - 150, y: cy + 105, r: 22, pulse: 0 },
        { x: cx + 150, y: cy + 105, r: 22, pulse: 0 },
      ];
    }
  }

  private initPlayers(): void {
    const cx = this.worldWidth / 2;
    const cy = this.worldHeight / 2;
    const spawns: [number, number][] = [
      [cx - 210, cy + 85],
      [cx + 210, cy + 85],
      [cx + 210, cy - 85],
      [cx - 210, cy - 85],
    ];

    this.players = this.ctx.profiles.map((p, i) => {
      const [sx, sy] = spawns[i];
      const ang = Math.atan2(cy - sy, cx - sx);
      return {
        index: p.index,
        team: i === 0 || i === 3 ? 0 : 1,
        x: sx,
        y: sy,
        vx: 0,
        vy: 0,
        facingX: Math.cos(ang),
        facingY: Math.sin(ang),
        kickCooldown: 0,
        kickAnim: 0,
        dashCooldown: 0,
        dashTimer: 0,
        goals: 0,
        touches: 0,
      };
    });
  }

  private resetBall(): void {
    const cx = this.worldWidth / 2;
    const cy = this.worldHeight / 2;
    this.ball.x = cx;
    this.ball.y = cy;
    this.ball.vx = (Math.random() - 0.5) * 90;
    this.ball.vy = (Math.random() - 0.5) * 90;
    this.ball.lastTouch = -1;
    this.ball.trail = [];
    this.kickoffFreeze = 0.85;

    const spawns: [number, number][] = [
      [cx - 210, cy + 85],
      [cx + 210, cy + 85],
      [cx + 210, cy - 85],
      [cx - 210, cy - 85],
    ];
    for (let i = 0; i < this.players.length; i++) {
      this.players[i].x = spawns[i][0];
      this.players[i].y = spawns[i][1];
      this.players[i].vx = 0;
      this.players[i].vy = 0;
    }
  }

  public update(dt: number, inputs: PlayerInputState[], viewportW: number, viewportH: number): void {
    this.timeElapsed += dt;
    if (this.result) {
      this.ctx.particles.update(dt);
      this.ctx.camera.update([], this.worldWidth, this.worldHeight, viewportW, viewportH, dt, 0.92, 1.05);
      return;
    }

    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }

    for (const b of this.bumpers) b.pulse = Math.max(0, b.pulse - dt * 5);

    if (this.kickoffFreeze > 0) {
      this.kickoffFreeze -= dt;
      this.ctx.particles.update(dt);
      this.ctx.camera.update([], this.worldWidth, this.worldHeight, viewportW, viewportH, dt, 0.94, 1.04);
      if (this.timeRemaining <= 0) this.finishRound();
      return;
    }

    const isIce = this.ctx.match.arenaIndex === 2;
    const accelLerp = isIce ? Math.min(1, dt * 4.5) : Math.min(1, dt * 13);
    const pr = 20;

    for (const p of this.players) {
      p.kickCooldown = Math.max(0, p.kickCooldown - dt);
      p.kickAnim = Math.max(0, p.kickAnim - dt);
      p.dashCooldown = Math.max(0, p.dashCooldown - dt);
      p.dashTimer = Math.max(0, p.dashTimer - dt);

      const inp = inputs[p.index];
      if (Math.hypot(inp.moveX, inp.moveY) > 0.1) {
        const len = Math.hypot(inp.moveX, inp.moveY);
        p.facingX = inp.moveX / len;
        p.facingY = inp.moveY / len;
      }

      const topSpeed = (isIce ? 295 : 265) * (p.dashTimer > 0 ? 2.0 : 1);
      p.vx += (inp.moveX * topSpeed - p.vx) * accelLerp;
      p.vy += (inp.moveY * topSpeed - p.vy) * accelLerp;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Clamp to field
      p.x = Math.max(this.field.x + pr, Math.min(this.field.x + this.field.w - pr, p.x));
      p.y = Math.max(this.field.y + pr, Math.min(this.field.y + this.field.h - pr, p.y));

      // Bumper push
      for (const b of this.bumpers) {
        const dx = p.x - b.x;
        const dy = p.y - b.y;
        const d = Math.hypot(dx, dy);
        if (d < pr + b.r && d > 0.01) {
          p.x = b.x + (dx / d) * (pr + b.r);
          p.y = b.y + (dy / d) * (pr + b.r);
          p.vx = (dx / d) * 380;
          p.vy = (dy / d) * 380;
          b.pulse = 1;
        }
      }

      // Smart Auto-Kick with one joystick
      const dbx = this.ball.x - p.x;
      const dby = this.ball.y - p.y;
      const distBall = Math.hypot(dbx, dby);
      const wantKick =
        inp.action1Pressed ||
        inp.action1Held ||
        distBall < pr + this.ball.r + 18;

      if (wantKick && p.kickCooldown <= 0) {
        p.kickCooldown = 0.36;
        p.kickAnim = 0.18;
        if (distBall < pr + this.ball.r + 28 && distBall > 0.01) {
          let nx = dbx / distBall;
          let ny = dby / distBall;
          if (this.isTeamPitch) {
            const targetGoalX = p.team === 0 ? this.field.x + this.field.w : this.field.x;
            const targetGoalY = this.worldHeight / 2;
            const gdx = targetGoalX - this.ball.x;
            const gdy = targetGoalY - this.ball.y;
            const gd = Math.max(1, Math.hypot(gdx, gdy));
            if (nx * (gdx / gd) > 0.15) {
              nx = nx * 0.65 + (gdx / gd) * 0.35;
              ny = ny * 0.65 + (gdy / gd) * 0.35;
              const nlen = Math.max(1, Math.hypot(nx, ny));
              nx /= nlen;
              ny /= nlen;
            }
          }
          const power = 650;
          this.ball.vx = nx * power + p.vx * 0.4;
          this.ball.vy = ny * power + p.vy * 0.4;
          this.ball.lastTouch = p.index;
          p.touches += 1;
          this.ctx.audio.playHit();
          this.ctx.particles.ring(this.ball.x, this.ball.y, '#fde047', 42);
          this.ctx.particles.burst(this.ball.x, this.ball.y, '#ffffff', 8, 170, 4);
        } else {
          this.ctx.audio.playDash();
        }
      }

      // Auto-Dash burst when full stick tilt toward ball or rival
      const fullTiltTowardBall =
        Math.hypot(inp.moveX, inp.moveY) > 0.9 && distBall > 65 && distBall < 150 &&
        (inp.moveX * (dbx / Math.max(1, distBall)) + inp.moveY * (dby / Math.max(1, distBall))) > 0.85;
      if ((inp.action2Pressed || inp.action2Held || fullTiltTowardBall) && p.dashCooldown <= 0) {
        p.dashCooldown = 1.4;
        p.dashTimer = 0.2;
        p.vx = p.facingX * 560;
        p.vy = p.facingY * 560;
        this.ctx.audio.playDash();
        this.ctx.particles.burst(p.x, p.y, this.ctx.profiles[p.index].color.hex, 8, 140, 4);
      }

      // Slime-to-ball collision
      const bdx = this.ball.x - p.x;
      const bdy = this.ball.y - p.y;
      const bd = Math.hypot(bdx, bdy);
      if (bd < pr + this.ball.r && bd > 0.01) {
        const nx = bdx / bd;
        const ny = bdy / bd;
        const overlap = pr + this.ball.r - bd;
        this.ball.x += nx * overlap;
        this.ball.y += ny * overlap;
        const relVx = p.vx - this.ball.vx;
        const relVy = p.vy - this.ball.vy;
        const impact = Math.max(170, relVx * nx + relVy * ny + 140);
        this.ball.vx += nx * impact;
        this.ball.vy += ny * impact;
        this.ball.lastTouch = p.index;
        p.touches += 1;
        this.ctx.audio.playUiClick();
      }
    }

    // Slime-to-slime bounce
    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i];
        const b = this.players[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d < pr * 2 && d > 0.01) {
          const nx = dx / d;
          const ny = dy / d;
          const overlap = (pr * 2 - d) * 0.5;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;
          if (a.dashTimer > 0 && b.dashTimer <= 0) {
            b.vx += nx * 360;
            b.vy += ny * 360;
            this.ctx.audio.playHit();
          } else if (b.dashTimer > 0 && a.dashTimer <= 0) {
            a.vx -= nx * 360;
            a.vy -= ny * 360;
            this.ctx.audio.playHit();
          }
        }
      }
    }

    // Update Ball physics
    const ballDamp = isIce ? 0.992 : 0.984;
    this.ball.x += this.ball.vx * dt;
    this.ball.y += this.ball.vy * dt;
    this.ball.vx *= Math.pow(ballDamp, dt * 60);
    this.ball.vy *= Math.pow(ballDamp, dt * 60);
    this.ball.spin += (this.ball.vx * 0.02 + this.ball.vy * 0.02) * dt;

    if (Math.hypot(this.ball.vx, this.ball.vy) > 190) {
      this.ball.trail.push({ x: this.ball.x, y: this.ball.y });
      if (this.ball.trail.length > 8) this.ball.trail.shift();
    } else if (this.ball.trail.length > 0) {
      this.ball.trail.shift();
    }

    // Bumpers vs Ball
    for (const b of this.bumpers) {
      const dx = this.ball.x - b.x;
      const dy = this.ball.y - b.y;
      const d = Math.hypot(dx, dy);
      if (d < this.ball.r + b.r && d > 0.01) {
        const nx = dx / d;
        const ny = dy / d;
        this.ball.x = b.x + nx * (this.ball.r + b.r);
        this.ball.y = b.y + ny * (this.ball.r + b.r);
        const spd = Math.max(360, Math.hypot(this.ball.vx, this.ball.vy) * 1.15);
        this.ball.vx = nx * spd;
        this.ball.vy = ny * spd;
        b.pulse = 1;
        this.ctx.audio.playHit();
      }
    }

    // Check Goal Scoring before bouncing off goal wall
    let scoredGoal: GoalZone | null = null;
    for (const g of this.goals) {
      if (
        this.ball.x + this.ball.r * 0.35 >= g.x &&
        this.ball.x - this.ball.r * 0.35 <= g.x + g.w &&
        this.ball.y + this.ball.r * 0.35 >= g.y &&
        this.ball.y - this.ball.r * 0.35 <= g.y + g.h
      ) {
        scoredGoal = g;
        break;
      }
    }

    if (scoredGoal) {
      this.handleGoal(scoredGoal);
    } else {
      // Field wall rebounds
      const f = this.field;
      if (this.ball.x - this.ball.r < f.x) {
        this.ball.x = f.x + this.ball.r;
        this.ball.vx = Math.abs(this.ball.vx) * 0.9;
        this.ctx.audio.playUiClick();
      } else if (this.ball.x + this.ball.r > f.x + f.w) {
        this.ball.x = f.x + f.w - this.ball.r;
        this.ball.vx = -Math.abs(this.ball.vx) * 0.9;
        this.ctx.audio.playUiClick();
      }
      if (this.ball.y - this.ball.r < f.y) {
        this.ball.y = f.y + this.ball.r;
        this.ball.vy = Math.abs(this.ball.vy) * 0.9;
        this.ctx.audio.playUiClick();
      } else if (this.ball.y + this.ball.r > f.y + f.h) {
        this.ball.y = f.y + f.h - this.ball.r;
        this.ball.vy = -Math.abs(this.ball.vy) * 0.9;
        this.ctx.audio.playUiClick();
      }
    }

    this.ctx.particles.update(dt);
    this.ctx.camera.update([], this.worldWidth, this.worldHeight, viewportW, viewportH, dt, 0.94, 1.04);

    if (this.timeRemaining <= 0) {
      this.finishRound();
    }
  }

  private handleGoal(goal: GoalZone): void {
    this.ctx.audio.playGoal();
    this.ctx.camera.addShake(13, this.ctx.arcadeSettings.screenShake);
    this.ctx.particles.burst(this.ball.x, this.ball.y, '#fde047', 26, 280, 6, 'square');
    this.ctx.particles.ring(this.ball.x, this.ball.y, goal.color, 90);

    if (this.isTeamPitch) {
      // Ball went into left goal (id=0) => Team 1 scores; right goal (id=1) => Team 0 scores
      const scoringTeam = goal.id === 0 ? 1 : 0;
      this.teamScores[scoringTeam] += 1;
      const scorer =
        this.ball.lastTouch >= 0 && this.players[this.ball.lastTouch]?.team === scoringTeam
          ? this.players[this.ball.lastTouch]
          : this.players.find((p) => p.team === scoringTeam);
      if (scorer) scorer.goals += 1;

      this.bannerText = scoringTeam === 0 ? 'BLUE TEAM SCORES!' : 'ROSE TEAM SCORES!';
      this.bannerTimer = 1.6;
      this.ctx.particles.popText(this.worldWidth / 2, this.worldHeight / 2 - 40, 'GOAL!!', '#fde047');
    } else {
      // Free-for-all: scorer gets +1 goal; if self-goal, all other players get +1!
      const kicker = this.ball.lastTouch >= 0 ? this.players[this.ball.lastTouch] : null;
      if (kicker && kicker.index !== goal.id) {
        kicker.goals += 1;
        this.bannerText = `${this.ctx.profiles[kicker.index].color.label} SCORES!`;
      } else {
        for (const p of this.players) {
          if (p.index !== goal.id) p.goals += 1;
        }
        this.bannerText = `${goal.label} CONCEDED!`;
      }
      this.bannerTimer = 1.6;
      this.ctx.particles.popText(this.ball.x, this.ball.y - 20, 'GOAL!', '#fde047');
    }

    this.resetBall();
  }

  public render(ctx: CanvasRenderingContext2D, viewportW: number, viewportH: number): void {
    const aIdx = this.ctx.match.arenaIndex;
    ctx.fillStyle = aIdx === 2 ? '#082f49' : '#0b2218';
    ctx.fillRect(0, 0, viewportW, viewportH);

    ctx.save();
    this.ctx.camera.applyTransform(ctx, this.worldWidth, this.worldHeight, viewportW, viewportH);

    const f = this.field;
    const cx = f.x + f.w / 2;
    const cy = f.y + f.h / 2;

    // Stadium border 2.5D frame
    drawBlock25D(ctx, f.x - 18, f.y - 18, f.w + 36, f.h + 36, 16, '#1e293b', '#0f172a', '#020617', 20);

    // Pitch surface
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(f.x, f.y, f.w, f.h, 12);
    ctx.clip();
    const theme: PatternTheme = aIdx === 2 ? 'ice' : 'grass';
    fillPatternRect(ctx, theme, f.x, f.y, f.w, f.h);

    // Crisp pitch markings
    ctx.strokeStyle = aIdx === 2 ? 'rgba(2, 132, 199, 0.38)' : 'rgba(255, 255, 255, 0.48)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, f.y);
    ctx.lineTo(cx, f.y + f.h);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 68, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = aIdx === 2 ? '#0284c7' : '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Goals (net boxes)
    for (const g of this.goals) {
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.68)';
      ctx.strokeStyle = g.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(g.x, g.y, g.w, g.h, 8);
      ctx.fill();
      ctx.stroke();

      // Net stripes
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1.5;
      for (let nx = g.x + 8; nx < g.x + g.w; nx += 10) {
        ctx.beginPath();
        ctx.moveTo(nx, g.y);
        ctx.lineTo(nx, g.y + g.h);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Bumpers (Arena 1)
    for (const b of this.bumpers) {
      const sc = 1 + b.pulse * 0.24;
      drawCylinder25D(ctx, b.x, b.y, b.r * sc, 11, '#fde047', '#ca8a04');
    }

    // Ball motion trail
    for (let i = 0; i < this.ball.trail.length; i++) {
      const t = this.ball.trail[i];
      const alpha = ((i + 1) / this.ball.trail.length) * 0.35;
      ctx.fillStyle = `rgba(253, 224, 71, ${alpha})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y, this.ball.r * 0.72, 0, Math.PI * 2);
      ctx.fill();
    }

    // Depth-sort ball + slimes
    const drawItems: { y: number; draw: () => void }[] = [
      {
        y: this.ball.y,
        draw: () => {
          drawSoftShadow(ctx, this.ball.x, this.ball.y + 12, 18, 10, 0.35);
          ctx.save();
          ctx.translate(this.ball.x, this.ball.y);
          ctx.rotate(this.ball.spin);
          const grad = ctx.createRadialGradient(-5, -6, 2, 0, 0, this.ball.r);
          grad.addColorStop(0, '#fef9c3');
          grad.addColorStop(0.5, '#facc15');
          grad.addColorStop(1, '#ea580c');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(0, 0, this.ball.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 2.8;
          ctx.stroke();

          // Soccer pentagon mark
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        },
      },
    ];

    for (const p of this.players) {
      drawItems.push({
        y: p.y,
        draw: () => {
          if (p.kickAnim > 0) {
            ctx.save();
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.arc(p.x, p.y, 34, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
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
            dashing: p.dashTimer > 0,
            slimeStyle: true,
            carryLabel: this.isTeamPitch ? (p.team === 0 ? 'TEAM A' : 'TEAM B') : undefined,
            carryColor: p.team === 0 ? '#38BDF8' : '#FB7185',
            scale: 1.08,
          });
        },
      });
    }

    drawItems.sort((a, b) => a.y - b.y);
    for (const item of drawItems) item.draw();

    this.ctx.particles.render(ctx);
    ctx.restore();
  }

  private finishRound(): void {
    let winners: number[] = [];
    let reason = 'Full Time!';

    if (this.isTeamPitch) {
      if (this.teamScores[0] > this.teamScores[1]) {
        winners = this.players.filter((p) => p.team === 0).map((p) => p.index);
        reason =
          this.players.length === 2
            ? `${this.ctx.profiles[0].color.label} Wins ${this.teamScores[0]}–${this.teamScores[1]}!`
            : `Blue Team Wins ${this.teamScores[0]}–${this.teamScores[1]}!`;
      } else if (this.teamScores[1] > this.teamScores[0]) {
        winners = this.players.filter((p) => p.team === 1).map((p) => p.index);
        reason =
          this.players.length === 2
            ? `${this.ctx.profiles[1].color.label} Wins ${this.teamScores[1]}–${this.teamScores[0]}!`
            : `Rose Team Wins ${this.teamScores[1]}–${this.teamScores[0]}!`;
      } else {
        winners = this.players.map((p) => p.index);
        reason = `Draw Match (${this.teamScores[0]}–${this.teamScores[1]})!`;
      }
    } else {
      const top = Math.max(...this.players.map((p) => p.goals));
      winners = this.players.filter((p) => p.goals === top).map((p) => p.index);
      reason =
        winners.length === 1
          ? `${this.ctx.profiles[winners[0]].color.label} Wins with ${top} Goals!`
          : 'Slimeball Tie!';
    }

    const sorted = [...this.players].sort((a, b) => b.goals - a.goals || b.touches - a.touches);
    this.result = {
      winnerIndices: winners,
      reason,
      entries: sorted.map((p, idx) => ({
        playerIndex: p.index,
        roundScore: this.isTeamPitch ? this.teamScores[p.team] * 100 + p.goals * 20 : p.goals * 100 + p.touches,
        alive: true,
        placement: idx + 1,
        statText: `${p.goals} Goals · ${p.touches} Touches`,
      })),
    };
  }

  public getHudSnapshot(): ArcadeHudSnapshot {
    return {
      timeRemaining: this.timeRemaining,
      roundNumber: this.ctx.roundNumber,
      totalRoundsToWin: this.ctx.match.roundsToWin,
      bannerText: this.bannerText,
      teamScores: this.isTeamPitch ? [this.teamScores[0], this.teamScores[1]] : undefined,
      players: this.players.map((p) => ({
        index: p.index,
        label: this.ctx.profiles[p.index].color.label,
        hex: this.ctx.profiles[p.index].color.hex,
        alive: true,
        hp: 100,
        score: p.goals,
        roundWins: this.ctx.roundWins[p.index] ?? 0,
        statusTag: `${p.goals} G`,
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
