import { GameContext } from '../../engine/gameInterface';
import { drawExtrudedBlock, getSurfaceGrainPattern } from '../../engine/stickman25d';
import { PlayerInputState } from '../../types';
import { RebuiltArenaBase } from './RebuiltArenaBase';

// ============================================================================
// 11. QUICK DRAW (NO-JOYSTICK! 1-finger Western standoff reaction arena!)
// ============================================================================
export class QuickDrawGame extends RebuiltArenaBase {
  private phase: 'wait' | 'draw' | 'resolved' = 'wait';
  private phaseTimer = 2.2;
  private duelRound = 1;
  private winnerThisDuel = -1;
  private shotTracers: { x1: number; y1: number; x2: number; y2: number; col: string; life: number }[] = [];
  private tumbleX = -80;

  constructor(ctx: GameContext) {
    super(ctx);
    this.setupStandoff();
  }

  private setupStandoff(): void {
    const cx = 500;
    const cy = 310;
    const n = this.actors.length;
    const spots =
      n === 2
        ? [
            { x: 250, y: cy, f: 0 },
            { x: 750, y: cy, f: Math.PI },
          ]
        : [
            { x: 280, y: 415, f: Math.atan2(cy - 415, cx - 280) },
            { x: 720, y: 415, f: Math.atan2(cy - 415, cx - 720) },
            { x: 720, y: 205, f: Math.atan2(cy - 205, cx - 720) },
            { x: 280, y: 205, f: Math.atan2(cy - 205, cx - 280) },
          ];
    this.actors.forEach((a, i) => {
      const s = spots[i % spots.length];
      a.x = s.x;
      a.y = s.y;
      a.vx = 0;
      a.vy = 0;
      a.z = 0;
      a.vz = 0;
      a.facing = s.f;
      a.stun = 0;
      a.hurtTimer = 0;
      a.statusTag = 'READY';
    });
    this.phase = 'wait';
    this.phaseTimer = 1.6 + Math.random() * 2.8;
    this.winnerThisDuel = -1;
    this.setBanner(`STANDOFF #${this.duelRound} · WAIT...`, 1.4);
  }

  public update(dt: number, inputs: PlayerInputState[]): void {
    this.tickTimers(dt);
    this.tumbleX += dt * 44;
    if (this.tumbleX > 1120) this.tumbleX = -120;

    for (let i = this.shotTracers.length - 1; i >= 0; i--) {
      this.shotTracers[i].life -= dt;
      if (this.shotTracers[i].life <= 0) this.shotTracers.splice(i, 1);
    }

    if (this.finished) return;

    this.phaseTimer -= dt;

    if (this.phase === 'wait') {
      // Early tap = false-start stun!
      this.actors.forEach((a) => {
        const inp = inputs[a.index];
        if (!inp || a.stun > 0) return;
        if (inp.action1Pressed) {
          a.stun = 1.6;
          a.hurtTimer = 0.5;
          a.statusTag = 'TOO EARLY!';
          this.burst(a.x, a.y, '#EF4444', 10, 160);
          this.ctx.audio.playHit();
          this.setBanner(`${a.label} FALSE START!`, 0.9);
        }
      });

      if (this.phaseTimer <= 0) {
        this.phase = 'draw';
        this.phaseTimer = 4.0;
        this.shake = Math.max(this.shake, 0.45);
        this.ctx.audio.playPowerup();
        this.emitRing(500, 310, '#FDE047', 26);
        this.setBanner('DRAW! TAP NOW!', 2.2);
        this.actors.forEach((a) => {
          if (a.stun <= 0) a.statusTag = 'DRAW!';
        });
      }
    } else if (this.phase === 'draw') {
      const winner = this.actors.find((a) => {
        if (a.stun > 0) return false;
        const inp = inputs[a.index];
        return !!inp?.action1Pressed;
      });
      if (winner) {
        winner.score += 1;
        winner.actionTimer = 0.4;
        winner.statusTag = 'FASTEST!';
        this.winnerThisDuel = winner.index;
        this.phase = 'resolved';
        this.phaseTimer = 1.55;
        this.ctx.audio.playImpactCrunch(true);
        this.ctx.audio.playGoal();
        this.burst(winner.x, winner.y, '#FDE047', 22, 260);
        this.triggerImpact({ heavy: true, x: winner.x, y: winner.y, col: '#FDE047', label: 'BANG!', hitStop: 0.065, shake: 0.8 });
        this.actors.forEach((other) => {
          if (other.index !== winner.index) {
            this.shotTracers.push({
              x1: winner.x,
              y1: winner.y,
              x2: other.x,
              y2: other.y,
              col: winner.hex,
              life: 0.45,
            });
            other.hurtTimer = 0.45;
            other.stun = 0.9;
            this.burst(other.x, other.y, '#FFFFFF', 10, 180);
          }
        });
        this.setBanner(`${winner.label} WINS THE DRAW!`, 1.4);
      } else if (this.phaseTimer <= 0) {
        this.phase = 'resolved';
        this.phaseTimer = 1.1;
        this.setBanner('NO SHOT! NEXT DRAW', 1.0);
      }
    } else if (this.phase === 'resolved') {
      if (this.phaseTimer <= 0) {
        const top = Math.max(...this.actors.map((a) => a.score));
        if (top >= 4 || this.timeRemaining <= 1) {
          this.finished = this.buildScoreResult(
            this.winnerThisDuel >= 0
              ? `${this.actors.find((a) => a.index === this.winnerThisDuel)?.label ?? 'Champion'} Fastest Draw!`
              : 'Showdown Complete!',
            'Wins',
          );
          return;
        }
        this.duelRound += 1;
        this.setupStandoff();
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    const end = this.beginRenderFit(ctx, vw, vh, '#92400E');

    // Sunlit desert canyon backdrop bleeding edge-to-edge
    const bg = ctx.createRadialGradient(500, 310, 90, 500, 310, 980);
    bg.addColorStop(0, '#FDE68A');
    bg.addColorStop(0.5, '#D97706');
    bg.addColorStop(1, '#6C2F0A');
    ctx.fillStyle = bg;
    ctx.fillRect(-500, -450, 2000, 1520);

    // Smooth painterly desert washes (ZERO speckled dot noise!)
    const stonePat = getSurfaceGrainPattern(ctx, 'stone');
    if (stonePat) {
      ctx.fillStyle = stonePat;
      ctx.fillRect(-400, -350, 1800, 1320);
    }

    // Western saloon wooden boardwalk porches (top & bottom) with plank seams
    drawExtrudedBlock(ctx, 70, 20, 860, 62, 18, '#B45309', '#78350F', '#451A03', '#FDE68A');
    drawExtrudedBlock(ctx, 70, 538, 860, 62, 18, '#B45309', '#78350F', '#451A03', '#FDE68A');
    ctx.strokeStyle = 'rgba(69,26,3,0.34)';
    ctx.lineWidth = 1.6;
    for (let px = 110; px < 910; px += 46) {
      ctx.beginPath();
      ctx.moveTo(px, 14);
      ctx.lineTo(px, 72);
      ctx.moveTo(px, 532);
      ctx.lineTo(px, 592);
      ctx.stroke();
    }

    // Wooden saloon barrels & potted desert cacti framing the standoff
    const drawBarrel = (bx: number, by: number) => {
      ctx.fillStyle = 'rgba(69,26,3,0.34)';
      ctx.beginPath();
      ctx.ellipse(bx + 5, by + 8, 19, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#92400E';
      ctx.strokeStyle = '#3B1A06';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(bx, by, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(bx, by, 15, 0, Math.PI * 2);
      ctx.stroke();
    };
    const drawCactus = (cx: number, cy: number) => {
      ctx.fillStyle = 'rgba(69,26,3,0.3)';
      ctx.beginPath();
      ctx.ellipse(cx + 5, cy + 7, 16, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#15803D';
      ctx.strokeStyle = '#052E16';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(cx, cy, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#4ADE80';
      ctx.beginPath();
      ctx.arc(cx - 3, cy - 3, 6, 0, Math.PI * 2);
      ctx.fill();
    };
    drawBarrel(128, 118);
    drawBarrel(872, 502);
    drawCactus(868, 118);
    drawCactus(132, 502);

    // Central brass standoff ring & bell signal
    ctx.strokeStyle = this.phase === 'draw' ? '#FDE047' : 'rgba(120,53,15,0.45)';
    ctx.lineWidth = this.phase === 'draw' ? 10 : 6;
    ctx.beginPath();
    ctx.arc(500, 310, 105, 0, Math.PI * 2);
    ctx.stroke();

    // Central indicator emblem (WAIT red clock vs DRAW blazing starburst)
    if (this.phase === 'draw') {
      const pulse = 1 + Math.sin(this.elapsed * 26) * 0.12;
      ctx.save();
      ctx.translate(500, 310);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#7C2D12';
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let i = 0; i < 12; i++) {
        const ang = (i * Math.PI) / 6;
        const r = i % 2 === 0 ? 70 : 42;
        if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
        else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#451A03';
      ctx.font = '900 28px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('DRAW!', 0, 2);
      ctx.restore();
    } else if (this.phase === 'wait') {
      ctx.fillStyle = 'rgba(69,26,3,0.72)';
      ctx.beginPath();
      ctx.arc(500, 310, 48, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = '#FDE68A';
      ctx.font = '900 18px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('WAIT...', 500, 312);
    }

    // Drifting tumbleweed
    ctx.save();
    ctx.translate(this.tumbleX, 310 + Math.sin(this.elapsed * 5) * 14);
    ctx.rotate(this.elapsed * 2.5);
    ctx.strokeStyle = 'rgba(120,53,15,0.48)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0.4, 5.2);
    ctx.stroke();
    ctx.restore();

    // Shot flash tracers
    this.shotTracers.forEach((tr) => {
      ctx.globalAlpha = Math.max(0, tr.life / 0.45);
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(tr.x1, tr.y1);
      ctx.lineTo(tr.x2, tr.y2);
      ctx.stroke();
      ctx.strokeStyle = tr.col;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.globalAlpha = 1;
    });

    this.drawSparks(ctx);
    this.actors.forEach((a) => {
      this.drawActor(ctx, a, { hasCrown: a.index === this.winnerThisDuel });
      if (a.stun > 0 && this.phase === 'wait') {
        ctx.font = '900 13px "Fredoka", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FCA5A5';
        ctx.strokeStyle = '#450A0A';
        ctx.lineWidth = 3.5;
        ctx.strokeText('FALSE START!', a.x, a.y - a.r - 20);
        ctx.fillText('FALSE START!', a.x, a.y - a.r - 20);
      }
    });

    end();
  }
}

// ============================================================================
// 12. EMBER RING (NO-JOYSTICK! 1-finger spinning jump-beam survival!)
// ============================================================================
export class JumpRopeRingGame extends RebuiltArenaBase {
  private beamAngle = 0;
  private beamSpeed = 1.65;
  private reverseTimer = 7.5;
  private readonly ringR = 175;
  private readonly cx = 500;
  private readonly cy = 310;

  constructor(ctx: GameContext) {
    super(ctx);
    const seatAngles = [Math.PI * 0.75, Math.PI * 0.25, -Math.PI * 0.25, -Math.PI * 0.75];
    this.actors.forEach((a, i) => {
      const ang = seatAngles[i % seatAngles.length];
      a.x = this.cx + Math.cos(ang) * this.ringR;
      a.y = this.cy + Math.sin(ang) * this.ringR;
      a.facing = ang + Math.PI;
    });
  }

  public update(dt: number, inputs: PlayerInputState[]): void {
    this.tickTimers(dt);
    if (this.finished) return;

    // Gradually accelerate & periodically reverse direction!
    const speedMag = Math.min(3.85, 1.65 + this.elapsed * 0.048);
    this.beamSpeed = this.beamSpeed >= 0 ? speedMag : -speedMag;
    this.reverseTimer -= dt;
    if (this.reverseTimer <= 0) {
      this.beamSpeed = -this.beamSpeed;
      this.reverseTimer = 6 + Math.random() * 4;
      this.setBanner('REVERSE!', 1.0);
      this.ctx.audio.playPowerup();
      this.emitRing(this.cx, this.cy, '#FDE047', 30);
    }

    this.beamAngle += this.beamSpeed * dt;

    this.actors.forEach((a) => {
      if (!a.alive) return;
      const inp = inputs[a.index];
      // Pure 1-finger jump on TAP!
      if (inp?.action1Pressed && a.z <= 1 && a.cd1 <= 0) {
        a.cd1 = 0.22;
        a.vz = 420;
        a.actionTimer = 0.22;
        this.emitDust(a.x, a.y, 'rgba(255,255,255,0.65)');
        this.ctx.audio.playJump();
      }

      a.vz -= 1150 * dt;
      a.z += a.vz * dt;
      if (a.z < 0) {
        a.z = 0;
        a.vz = 0;
      }

      // Check angular collision against the sweeping ember beam
      const pAng = Math.atan2(a.y - this.cy, a.x - this.cx);
      let diff = pAng - this.beamAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;

      if (Math.abs(diff) < 0.09 && a.z < 26) {
        a.alive = false;
        this.burst(a.x, a.y, '#FB923C', 24, 270);
        this.burst(a.x, a.y, '#FEF08A', 12, 200);
        this.triggerImpact({ heavy: true, x: a.x, y: a.y, col: '#FB923C', label: 'ZAP!', hitStop: 0.06, shake: 0.85 });
        this.ctx.audio.playImpactCrunch(true);
        this.ctx.audio.playEliminate();
        this.setBanner(`${a.label} CLIPPED!`, 0.9);
      } else {
        a.score += dt;
      }
    });

    this.checkStandardEnd('Sec');
  }

  public render(ctx: CanvasRenderingContext2D, vw: number, vh: number): void {
    const end = this.beginRenderFit(ctx, vw, vh, '#F59E0B');

    // Bright full-bleed sunlit canyon backdrop
    const bg = ctx.createRadialGradient(this.cx, this.cy, 120, this.cx, this.cy, 980);
    bg.addColorStop(0, '#FEF08A');
    bg.addColorStop(0.5, '#F59E0B');
    bg.addColorStop(1, '#EA580C');
    ctx.fillStyle = bg;
    ctx.fillRect(-500, -450, 2000, 1520);

    // Subtle warm sunbeams radiating around the floating stone ring
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 6;
    for (let i = 0; i < 6; i++) {
      const ang = (i * Math.PI) / 3 + 0.3;
      ctx.beginPath();
      ctx.moveTo(this.cx + Math.cos(ang) * 230, this.cy + Math.sin(ang) * 230);
      ctx.lineTo(this.cx + Math.cos(ang + 0.08) * 520, this.cy + Math.sin(ang + 0.08) * 520);
      ctx.stroke();
    }

    // Extruded stone ring platform shadow + side wall
    ctx.fillStyle = 'rgba(35,42,50,0.34)';
    ctx.beginPath();
    ctx.arc(this.cx, this.cy + 28, this.ringR + 62, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#94A3B8';
    ctx.strokeStyle = '#232A32';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(this.cx, this.cy + 16, this.ringR + 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Main circular carved stone deck
    const stoneGrad = ctx.createRadialGradient(this.cx, this.cy - 30, 40, this.cx, this.cy, this.ringR + 54);
    stoneGrad.addColorStop(0, '#64748B');
    stoneGrad.addColorStop(1, '#2D3A4E');
    ctx.fillStyle = stoneGrad;
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.arc(this.cx, this.cy, this.ringR + 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Carved radial rune stone segments on the deck
    ctx.strokeStyle = 'rgba(15,23,42,0.38)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI * 2) / 12;
      ctx.beginPath();
      ctx.moveTo(this.cx + Math.cos(a) * 44, this.cy + Math.sin(a) * 44);
      ctx.lineTo(this.cx + Math.cos(a) * (this.ringR + 52), this.cy + Math.sin(a) * (this.ringR + 52));
      ctx.stroke();
    }

    // Subtle track guide ring where stickmen stand
    ctx.strokeStyle = 'rgba(253,224,71,0.32)';
    ctx.setLineDash([12, 12]);
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(this.cx, this.cy, this.ringR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // 4 Flickering perimeter fire braziers around the rune arena
    for (let i = 0; i < 4; i++) {
      const ba = (i * Math.PI) / 2 + Math.PI / 4;
      const bx = this.cx + Math.cos(ba) * (this.ringR + 52);
      const by = this.cy + Math.sin(ba) * (this.ringR + 52);
      const flick = Math.sin(this.elapsed * 18 + i * 2) * 2.5;
      const fg = ctx.createRadialGradient(bx, by, 2, bx, by, 44 + flick);
      fg.addColorStop(0, 'rgba(254,240,138,0.52)');
      fg.addColorStop(0.5, 'rgba(249,115,22,0.2)');
      fg.addColorStop(1, 'rgba(249,115,22,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(bx, by, 44 + flick, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#475569';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bx, by, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.arc(bx, by - 1, 7 + flick * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(bx, by - 2, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw player pads under stickmen
    this.actors.forEach((a) => {
      if (!a.alive) return;
      ctx.fillStyle = `${a.hex}55`;
      ctx.strokeStyle = a.hex;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(a.x, a.y, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    // Sweeping glowing ember beam (cast shadow + white-hot core)
    const bx = this.cx + Math.cos(this.beamAngle) * (this.ringR + 46);
    const by = this.cy + Math.sin(this.beamAngle) * (this.ringR + 46);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(0,0,0,0.38)';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(this.cx, this.cy + 12);
    ctx.lineTo(bx, by + 12);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(249,115,22,0.65)';
    ctx.lineWidth = 26;
    ctx.beginPath();
    ctx.moveTo(this.cx, this.cy);
    ctx.lineTo(bx, by);
    ctx.stroke();

    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(this.cx, this.cy);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.restore();

    // Central brass hub turret
    ctx.fillStyle = '#B45309';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(this.cx, this.cy, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(this.cx, this.cy - 4, 15, 0, Math.PI * 2);
    ctx.fill();

    // Direction arrow on hub
    const dir = this.beamSpeed >= 0 ? 1 : -1;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(this.cx, this.cy, 24, this.beamAngle - dir * 0.6, this.beamAngle + dir * 0.4, dir < 0);
    ctx.stroke();

    this.drawSparks(ctx);
    this.actors.forEach((a) => this.drawActor(ctx, a));

    end();
  }
}
