import React, { useEffect, useRef } from 'react';
import { TwoPlayerGameProps } from '../TwoPlayerProps';

interface Burst {
  x: number;
  y: number;
  vx: number;
  vy: number;
  col: string;
  size: number;
  life: number;
  maxLife: number;
}

export const PenaltyKicks2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer = false,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 440;
    const H = 640;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    const GOAL_W = 248;
    const GOAL_LEFT = (W - GOAL_W) / 2;
    const GOAL_RIGHT = (W + GOAL_W) / 2;
    const KEEPER_R = 26;
    const BALL_R = 17;

    let kickNum = 1; // 1..10 (5 shots each, sudden death after 10 if tied)
    let p1Goals = 0;
    let p2Goals = 0;
    const p1Hist: ('goal' | 'save')[] = [];
    const p2Hist: ('goal' | 'save')[] = [];

    let striker: 1 | 2 = 1;
    let keeperX = W / 2;
    let prevKeeperX = W / 2;
    let keeperTilt = 0;
    let keeperPid = -1;
    let aimPid = -1;
    let aimDrag: { x: number; y: number } | null = null;

    let ball = { x: W / 2, y: H - 155, vx: 0, vy: 0, spin: 0, rot: 0, kicked: false };
    const trail: { x: number; y: number }[] = [];
    const bursts: Burst[] = [];
    let netRipple = 0;
    let shake = 0;
    let flashCol = '';
    let flashAlpha = 0;
    let banner = 'BLUE DRAG BALL TO SHOOT!';
    let pauseTimer = 0;
    let cpuShootTimer = 0.9;
    let finished = false;
    const keys = new Set<string>();

    const spawnBurst = (x: number, y: number, colors: string[], count = 16, spd = 220) => {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = spd * (0.35 + Math.random() * 0.85);
        bursts.push({
          x,
          y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s,
          col: colors[i % colors.length],
          size: 4 + Math.random() * 5,
          life: 0.4 + Math.random() * 0.25,
          maxLife: 0.65,
        });
      }
    };

    const setupKick = () => {
      striker = kickNum % 2 === 1 ? 1 : 2;
      keeperX = W / 2;
      prevKeeperX = W / 2;
      keeperTilt = 0;
      keeperPid = -1;
      aimPid = -1;
      aimDrag = null;
      trail.length = 0;
      ball = {
        x: W / 2,
        y: striker === 1 ? H - 158 : 158,
        vx: 0,
        vy: 0,
        spin: 0,
        rot: 0,
        kicked: false,
      };
      pauseTimer = 0;
      cpuShootTimer = 0.85;
      banner =
        striker === 1
          ? 'BLUE FLICKS · RED SLIDES KEEPER!'
          : mode === 'vs_cpu'
          ? 'CPU SHOOTING · SLIDE TO SAVE!'
          : 'RED FLICKS · BLUE SLIDES KEEPER!';
      onScoreChange(p1Goals, p2Goals, `Kick ${Math.ceil(kickNum / 2)}/5`);
    };

    setupKick();

    const toBoard = (cx: number, cy: number) => {
      const r = canvas.getBoundingClientRect();
      return {
        x: ((cx - r.left) / r.width) * W,
        y: ((cy - r.top) / r.height) * H,
      };
    };

    const clampKeeper = (x: number) => {
      keeperX = Math.max(GOAL_LEFT + KEEPER_R, Math.min(GOAL_RIGHT - KEEPER_R, x));
    };

    const fireBall = (dx: number, dy: number) => {
      if (ball.kicked || pauseTimer > 0 || finished) return;
      const dist = Math.hypot(dx, dy);
      if (dist < 16) return;
      const targetDirY = striker === 1 ? -1 : 1;
      let nx = dx / dist;
      let ny = dy / dist;
      if (ny * targetDirY < 0.25) {
        ny = targetDirY * 0.55;
        const l = Math.hypot(nx, ny);
        nx /= l;
        ny /= l;
      }
      const pwr = Math.min(1, dist / 145);
      const spd = 520 + pwr * 420;
      ball.vx = nx * spd;
      ball.vy = ny * spd;
      ball.spin = nx * 160;
      ball.kicked = true;
      spawnBurst(ball.x, ball.y + (striker === 1 ? 10 : -10), ['#FFFFFF', '#FEF08A'], 8, 120);
      audio.playSlap();
    };

    const onPointerDown = (e: PointerEvent) => {
      if (finished || pauseTimer > 0) return;
      canvas.setPointerCapture(e.pointerId);
      const pt = toBoard(e.clientX, e.clientY);

      const keeperSideTop = striker === 1;
      const inKeeperZone = keeperSideTop ? pt.y < H * 0.44 : pt.y > H * 0.56;

      if (inKeeperZone && !(mode === 'vs_cpu' && striker === 1)) {
        keeperPid = e.pointerId;
        clampKeeper(pt.x);
        return;
      }

      if (!ball.kicked && !(mode === 'vs_cpu' && striker === 2)) {
        aimPid = e.pointerId;
        aimDrag = pt;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const pt = toBoard(e.clientX, e.clientY);
      if (e.pointerId === keeperPid) {
        clampKeeper(pt.x);
      } else if (e.pointerId === aimPid) {
        aimDrag = pt;
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerId === keeperPid) keeperPid = -1;
      if (e.pointerId === aimPid) {
        if (aimDrag && !ball.kicked) {
          const pullDx = ball.x - aimDrag.x;
          const pullDy = ball.y - aimDrag.y;
          const targetDir = striker === 1 ? -1 : 1;
          if (pullDy * targetDir > 14) {
            fireBall(pullDx, pullDy);
          } else {
            fireBall(aimDrag.x - ball.x, aimDrag.y - ball.y);
          }
        }
        aimPid = -1;
        aimDrag = null;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => keys.add(e.code);
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const resolveKick = (scored: boolean, msg: string) => {
      pauseTimer = 1.15;
      banner = msg;
      shake = scored ? 0.8 : 0.45;
      if (scored) {
        netRipple = 1;
        flashCol = striker === 1 ? 'rgba(56,189,248,0.28)' : 'rgba(251,113,133,0.28)';
        flashAlpha = 1;
        spawnBurst(ball.x, ball.y, ['#FACC15', '#FFFFFF', striker === 1 ? '#38BDF8' : '#FB7185'], 22, 260);
        if (striker === 1) {
          p1Goals += 1;
          p1Hist.push('goal');
        } else {
          p2Goals += 1;
          p2Hist.push('goal');
        }
        audio.playGoal();
      } else {
        flashCol = 'rgba(254,240,138,0.22)';
        flashAlpha = 0.8;
        spawnBurst(ball.x, ball.y, ['#FFFFFF', '#FDE047'], 12, 180);
        if (striker === 1) p1Hist.push('save');
        else p2Hist.push('save');
        audio.playSlap();
      }
      onScoreChange(p1Goals, p2Goals, `Kick ${Math.ceil(kickNum / 2)}/5`);
    };

    // Helper: draw authentic comic pentagon soccer ball with rotation
    const drawSoccerBall = (x: number, y: number, r: number, rot: number) => {
      // Soft radial contact shadow
      const shg = ctx.createRadialGradient(x + 2, y + 6, 2, x + 2, y + 6, r + 4);
      shg.addColorStop(0, 'rgba(0,0,0,0.42)');
      shg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = shg;
      ctx.beginPath();
      ctx.ellipse(x + 2, y + 7, r + 3, r * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);

      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.save();
      ctx.clip();

      // Spherical white shading
      const bg = ctx.createRadialGradient(-r * 0.3, -r * 0.35, 1, 0, 0, r * 1.15);
      bg.addColorStop(0, '#FFFFFF');
      bg.addColorStop(0.65, '#F1F5F9');
      bg.addColorStop(1, '#94A3B8');
      ctx.fillStyle = bg;
      ctx.fillRect(-r, -r, r * 2, r * 2);

      // Pentagon center panel
      const drawPent = (px: number, py: number, pr: number, aOff: number) => {
        ctx.fillStyle = '#18181B';
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
          const a = aOff + (i * Math.PI * 2) / 5;
          const vx = px + Math.cos(a) * pr;
          const vy = py + Math.sin(a) * pr;
          if (i === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.fill();
      };

      drawPent(0, 0, r * 0.38, -Math.PI / 2);

      // Radiating seam lines & outer black pentagons
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.34, Math.sin(a) * r * 0.34);
        ctx.lineTo(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78);
        ctx.stroke();
        drawPent(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92, r * 0.32, a);
      }

      // Glossy highlight dot
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.32, -r * 0.34, r * 0.28, r * 0.16, -0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Thick comic ink ring
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    };

    // Helper: draw expressive comic top-down goalkeeper with jersey, head, hair & detailed gloves
    const drawKeeper = (kx: number, ky: number, facingDown: boolean, teamCol: string, darkCol: string, tilt: number) => {
      ctx.save();
      ctx.translate(kx, ky);
      ctx.rotate(tilt);

      // Contact shadow
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      ctx.ellipse(0, 9, KEEPER_R + 10, 13, 0, 0, Math.PI * 2);
      ctx.fill();

      const gloveY = facingDown ? 8 : -8;
      // Outstretched arms
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-KEEPER_R - 3, gloveY);
      ctx.lineTo(KEEPER_R + 3, gloveY);
      ctx.stroke();

      ctx.strokeStyle = teamCol;
      ctx.lineWidth = 8.5;
      ctx.beginPath();
      ctx.moveTo(-KEEPER_R - 3, gloveY);
      ctx.lineTo(KEEPER_R + 3, gloveY);
      ctx.stroke();

      // Jersey torso
      const jg = ctx.createLinearGradient(0, -14, 0, 14);
      jg.addColorStop(0, teamCol);
      jg.addColorStop(1, darkCol);
      ctx.fillStyle = jg;
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.roundRect(-19, -12, 38, 24, 10);
      ctx.fill();
      ctx.stroke();

      // White chest stripe & jersey number "1"
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.font = '800 10px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('1', 0, facingDown ? -3 : 4);

      // Detailed Goalkeeper Gloves (yellow padded palms with grip ribs)
      for (const side of [-1, 1]) {
        const gx = side * (KEEPER_R + 5);
        ctx.fillStyle = '#FACC15';
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(gx, gloveY, 10.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // White wrist cuff
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(gx - side * 7 - 2, gloveY - 4, 4, 8);
        // Glove thumb nub
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.arc(gx - side * 3, gloveY + (facingDown ? 6 : -6), 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Head + expressive cap/hair
      const headY = facingDown ? -1 : 1;
      ctx.fillStyle = '#FDBA74';
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, headY, 12.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Hair / headband
      ctx.fillStyle = facingDown ? '#3F2A1D' : '#1E293B';
      ctx.beginPath();
      if (facingDown) {
        ctx.arc(0, headY - 2, 12, Math.PI, Math.PI * 2, false);
      } else {
        ctx.arc(0, headY + 2, 12, 0, Math.PI, false);
      }
      ctx.closePath();
      ctx.fill();

      // Eyes peering toward field
      const eyeY = facingDown ? headY + 4 : headY - 4;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-4.2, eyeY, 2.8, 0, Math.PI * 2);
      ctx.arc(4.2, eyeY, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#111111';
      ctx.beginPath();
      ctx.arc(-4.2, eyeY + (facingDown ? 0.8 : -0.8), 1.4, 0, Math.PI * 2);
      ctx.arc(4.2, eyeY + (facingDown ? 0.8 : -0.8), 1.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    let last = performance.now();
    let raf = 0;

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.032, Math.max(0.004, (now - last) / 1000));
      last = now;

      shake = Math.max(0, shake - dt * 3.8);
      netRipple = Math.max(0, netRipple - dt * 2.5);
      flashAlpha = Math.max(0, flashAlpha - dt * 2.8);

      const ks = 440 * dt;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) clampKeeper(keeperX - ks);
      if (keys.has('KeyD') || keys.has('ArrowRight')) clampKeeper(keeperX + ks);

      const kVel = (keeperX - prevKeeperX) / dt;
      prevKeeperX = keeperX;
      const targetTilt = Math.max(-0.34, Math.min(0.34, kVel * 0.00075));
      keeperTilt += (targetTilt - keeperTilt) * Math.min(1, dt * 14);

      if (!finished) {
        if (pauseTimer > 0) {
          pauseTimer -= dt;
          if (pauseTimer <= 0) {
            const doneReg = kickNum >= 10 && kickNum % 2 === 0;
            if (doneReg && p1Goals !== p2Goals) {
              finished = true;
              const winner: 1 | 2 = p1Goals > p2Goals ? 1 : 2;
              audio.playVictory();
              onGameOver(
                winner,
                winner === 1
                  ? `Blue Wins Shootout ${p1Goals}–${p2Goals}!`
                  : `${mode === 'vs_cpu' ? 'CPU' : 'Red'} Wins Shootout ${p2Goals}–${p1Goals}!`,
                p1Goals,
                p2Goals,
              );
            } else {
              kickNum += 1;
              setupKick();
            }
          }
        } else {
          if (mode === 'vs_cpu') {
            if (striker === 1) {
              const targetX = ball.kicked ? ball.x : W / 2 + Math.sin(now * 0.003) * 65;
              const maxMove = (ball.kicked ? 310 : 210) * dt;
              const diff = targetX - keeperX;
              clampKeeper(keeperX + Math.max(-maxMove, Math.min(maxMove, diff)));
            } else if (!ball.kicked) {
              cpuShootTimer -= dt;
              if (cpuShootTimer <= 0) {
                const targetGoalX = GOAL_LEFT + 32 + Math.random() * (GOAL_W - 64);
                fireBall(targetGoalX - ball.x, H - 40 - ball.y);
              }
            }
          }

          if (ball.kicked) {
            ball.vx += ball.spin * dt;
            ball.x += ball.vx * dt;
            ball.y += ball.vy * dt;
            ball.rot += Math.hypot(ball.vx, ball.vy) * dt * 0.025 * (ball.spin >= 0 ? 1 : -1);
            trail.push({ x: ball.x, y: ball.y });
            if (trail.length > 14) trail.shift();

            const goalLineY = striker === 1 ? 56 : H - 56;
            const keeperY = striker === 1 ? 76 : H - 76;

            if (Math.hypot(ball.x - keeperX, ball.y - keeperY) < KEEPER_R + BALL_R) {
              const nx = (ball.x - keeperX) / Math.max(1, Math.hypot(ball.x - keeperX, ball.y - keeperY));
              ball.vx = nx * 280;
              ball.vy = striker === 1 ? 260 : -260;
              resolveKick(false, 'GREAT SAVE!!');
            } else if (striker === 1 ? ball.y <= goalLineY : ball.y >= goalLineY) {
              if (ball.x > GOAL_LEFT + BALL_R * 0.6 && ball.x < GOAL_RIGHT - BALL_R * 0.6) {
                resolveKick(true, 'GOAL!!');
              } else {
                resolveKick(false, 'OFF TARGET!');
              }
            } else if (ball.x < 10 || ball.x > W - 10 || ball.y < 10 || ball.y > H - 10) {
              resolveKick(false, 'WIDE!');
            }
          }
        }
      }

      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vx *= 0.93;
        b.vy *= 0.93;
        b.life -= dt;
        if (b.life <= 0) bursts.splice(i, 1);
      }

      // ==================== RENDER STADIUM PITCH ====================
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const sx = shake > 0 ? (Math.random() - 0.5) * shake * 10 : 0;
      const sy = shake > 0 ? (Math.random() - 0.5) * shake * 10 : 0;

      ctx.save();
      ctx.translate(sx, sy);

      // Mowed grass stripes
      for (let i = 0; i < 12; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#22C55E' : '#16A34A';
        ctx.fillRect(0, (i * H) / 12, W, H / 12 + 1);
      }

      // Stadium overhead radial sunlight glow + soft edge vignette
      const vig = ctx.createRadialGradient(W / 2, H / 2, 100, W / 2, H / 2, H * 0.64);
      vig.addColorStop(0, 'rgba(255,255,200,0.08)');
      vig.addColorStop(0.7, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(5,46,22,0.45)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);

      // Pitch boundary track trim
      ctx.strokeStyle = 'rgba(255,255,255,0.68)';
      ctx.lineWidth = 4;
      ctx.strokeRect(10, 52, W - 20, H - 104);

      // Center line & center circle
      ctx.strokeStyle = 'rgba(255,255,255,0.52)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(10, H / 2);
      ctx.lineTo(W - 10, H / 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, 56, 0, Math.PI * 2);
      ctx.stroke();

      // Penalty boxes, 6-yard boxes, penalty arcs & penalty spots
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 4;
      // Top box
      ctx.strokeRect(GOAL_LEFT - 44, 52, GOAL_W + 88, 128);
      ctx.strokeRect(GOAL_LEFT - 6, 52, GOAL_W + 12, 48);
      ctx.beginPath();
      ctx.arc(W / 2, 158, 52, 0.36, Math.PI - 0.36);
      ctx.stroke();
      // Bottom box
      ctx.strokeRect(GOAL_LEFT - 44, H - 180, GOAL_W + 88, 128);
      ctx.strokeRect(GOAL_LEFT - 6, H - 100, GOAL_W + 12, 48);
      ctx.beginPath();
      ctx.arc(W / 2, H - 158, 52, Math.PI + 0.36, Math.PI * 2 - 0.36);
      ctx.stroke();

      // Penalty spots
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(W / 2, 158, 5, 0, Math.PI * 2);
      ctx.arc(W / 2, H - 158, 5, 0, Math.PI * 2);
      ctx.fill();

      // Corner flags
      for (const [fx, fy, dx, dy] of [
        [10, 52, 1, 1],
        [W - 10, 52, -1, 1],
        [10, H - 52, 1, -1],
        [W - 10, H - 52, -1, -1],
      ]) {
        ctx.fillStyle = '#FACC15';
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx + dx * 16, fy + dy * 6);
        ctx.lineTo(fx, fy + dy * 14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // 3D-depth goals with diagonal diamond mesh netting
      const drawGoal = (isTop: boolean) => {
        const y0 = isTop ? 14 : H - 56;
        const depth = 42;
        const ripple = netRipple * (isTop === (striker === 1) ? 7 : 0);

        // Shadow inside goal mouth
        const ng = ctx.createLinearGradient(0, y0, 0, y0 + depth);
        ng.addColorStop(0, isTop ? 'rgba(15,23,42,0.58)' : 'rgba(15,23,42,0.22)');
        ng.addColorStop(1, isTop ? 'rgba(15,23,42,0.22)' : 'rgba(15,23,42,0.58)');
        ctx.fillStyle = ng;
        ctx.fillRect(GOAL_LEFT, y0, GOAL_W, depth);

        // Diagonal cross-hatched mesh net
        ctx.save();
        ctx.beginPath();
        ctx.rect(GOAL_LEFT, y0, GOAL_W, depth);
        ctx.clip();
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 1.4;
        for (let gx = GOAL_LEFT - depth; gx < GOAL_RIGHT + depth; gx += 13) {
          const wob = ripple * Math.sin(now * 0.04 + gx * 0.1);
          ctx.beginPath();
          ctx.moveTo(gx, y0 + wob);
          ctx.lineTo(gx + depth, y0 + depth + wob);
          ctx.moveTo(gx + depth, y0 + wob);
          ctx.lineTo(gx, y0 + depth + wob);
          ctx.stroke();
        }
        ctx.restore();

        // Thick 3D goal posts & crossbar with ink outline
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 11;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(GOAL_LEFT, isTop ? y0 + depth : y0);
        ctx.lineTo(GOAL_LEFT, isTop ? y0 : y0 + depth);
        ctx.lineTo(GOAL_RIGHT, isTop ? y0 : y0 + depth);
        ctx.lineTo(GOAL_RIGHT, isTop ? y0 + depth : y0);
        ctx.stroke();

        ctx.strokeStyle = '#F8FAFC';
        ctx.lineWidth = 5.5;
        ctx.stroke();

        // Post end caps (front face)
        for (const px of [GOAL_LEFT, GOAL_RIGHT]) {
          ctx.fillStyle = '#FFFFFF';
          ctx.strokeStyle = '#111111';
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.arc(px, isTop ? y0 + depth : y0, 6.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      };
      drawGoal(true);
      drawGoal(false);

      // Active Illustrated Goalkeeper
      const keeperY = striker === 1 ? 78 : H - 78;
      drawKeeper(
        keeperX,
        keeperY,
        striker === 1,
        striker === 1 ? '#EF4444' : '#0EA5E9',
        striker === 1 ? '#991B1B' : '#0369A1',
        keeperTilt,
      );

      // Bold comic aim arrow when striker drags
      if (aimDrag && !ball.kicked) {
        const pullDx = ball.x - aimDrag.x;
        const pullDy = ball.y - aimDrag.y;
        const targetDir = striker === 1 ? -1 : 1;
        const dx = pullDy * targetDir > 14 ? pullDx : aimDrag.x - ball.x;
        const dy = pullDy * targetDir > 14 ? pullDy : aimDrag.y - ball.y;
        const d = Math.hypot(dx, dy);
        if (d > 14) {
          const len = Math.min(185, d * 1.45);
          const nx = dx / d;
          const ny = dy / d;
          const ex = ball.x + nx * len;
          const ey = ball.y + ny * len;

          ctx.strokeStyle = '#111111';
          ctx.lineWidth = 12;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(ball.x, ball.y);
          ctx.lineTo(ex, ey);
          ctx.stroke();

          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(ball.x, ball.y);
          ctx.lineTo(ex, ey);
          ctx.stroke();

          // Arrowhead
          const ang = Math.atan2(ny, nx);
          ctx.save();
          ctx.translate(ex, ey);
          ctx.rotate(ang);
          ctx.fillStyle = '#FACC15';
          ctx.strokeStyle = '#111111';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(12, 0);
          ctx.lineTo(-8, -10);
          ctx.lineTo(-4, 0);
          ctx.lineTo(-8, 10);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      // Glowing ball motion trail
      for (let i = 0; i < trail.length; i++) {
        const pt = trail[i];
        const rRatio = (i + 1) / trail.length;
        ctx.fillStyle = striker === 1 ? `rgba(56,189,248,${rRatio * 0.48})` : `rgba(251,113,133,${rRatio * 0.48})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, BALL_R * rRatio * 0.9, 0, Math.PI * 2);
        ctx.fill();
      }

      // Spinning pentagon soccer ball
      drawSoccerBall(ball.x, ball.y, BALL_R, ball.rot);

      // Burst confetti/sparks
      for (const b of bursts) {
        const a = Math.max(0, b.life / b.maxLife);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = b.col;
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.size * a, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Goal/Save Screen Flash
      if (flashAlpha > 0) {
        ctx.fillStyle = flashCol;
        ctx.globalAlpha = flashAlpha;
        ctx.fillRect(0, 0, W, H);
        ctx.globalAlpha = 1;
      }

      ctx.restore(); // end shake

      // Center Status Callout Pill (thick ink comic card, rotated for top striker)
      ctx.save();
      if (mode === 'local_2p' && flipTopPlayer && striker === 2) {
        ctx.translate(W / 2, H / 2 - 1);
        ctx.rotate(Math.PI);
        ctx.translate(-W / 2, -(H / 2 - 1));
      }
      const isHighlight = pauseTimer > 0;
      ctx.fillStyle = '#232A32';
      ctx.beginPath();
      ctx.roundRect(W / 2 - 150, H / 2 - 17, 300, 38, 13);
      ctx.fill();

      ctx.fillStyle = isHighlight ? '#F5B422' : '#FFFFFF';
      ctx.strokeStyle = '#232A32';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.roundRect(W / 2 - 150, H / 2 - 20, 300, 36, 13);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#232A32';
      ctx.font = '800 13px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(banner, W / 2, H / 2 - 1.5);
      ctx.restore();

      // Shootout pips along left sideline
      for (let i = 0; i < 5; i++) {
        const h1 = p1Hist[i];
        ctx.fillStyle = h1 === 'goal' ? '#1DA1E8' : h1 === 'save' ? '#94A3B8' : 'rgba(255,255,255,0.75)';
        ctx.strokeStyle = '#232A32';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(24, H / 2 + 36 + i * 19, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        const h2 = p2Hist[i];
        ctx.fillStyle = h2 === 'goal' ? '#F25041' : h2 === 'save' ? '#94A3B8' : 'rgba(255,255,255,0.75)';
        ctx.beginPath();
        ctx.arc(24, H / 2 - 36 - i * 19, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [mode, flipTopPlayer, roundKey, audio, onScoreChange, onGameOver]);

  return (
    <div className="w-full h-full flex items-center justify-center p-2">
      <div className="relative h-full max-h-full aspect-[440/640] max-w-full rounded-3xl border-[4px] border-zinc-950 shadow-[0_7px_0_#111111] overflow-hidden bg-emerald-600">
        <canvas ref={canvasRef} className="w-full h-full block touch-none cursor-crosshair" />
      </div>
    </div>
  );
};
