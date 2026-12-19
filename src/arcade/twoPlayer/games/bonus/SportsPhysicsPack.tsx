import React, { useEffect, useRef, useState } from 'react';
import { TwoPlayerGameProps } from '../../TwoPlayerProps';

const INK = '#111111';
const BLUE = '#29B6F6';
const BLUE_DK = '#0284C7';
const RED = '#FF3B30';
const RED_DK = '#B91C1C';
const YELLOW = '#FFC107';
const GREEN = '#22C55E';

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
  r: number;
}

function addSparks(sparks: Spark[], x: number, y: number, color: string, count = 10, speed = 190) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.35 + Math.random() * 0.75);
    sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, color, life: 0.35 + Math.random() * 0.25, r: 3 + Math.random() * 4 });
  }
}

function tickAndDrawSparks(ctx: CanvasRenderingContext2D, sparks: Spark[], dt: number) {
  for (let i = sparks.length - 1; i >= 0; i--) {
    const p = sparks[i];
    p.life -= dt;
    if (p.life <= 0) {
      sparks.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.92;
    p.vy *= 0.92;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 2.4));
    ctx.fillStyle = p.color;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

// ==================== 11. HOCKEY FLICK 2P ====================
export const HockeyFlick2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [turnText, setTurnText] = useState('P1 FLICK A BLUE DISC');
  const WIN = 3;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const W = 480;
    const H = 680;
    const GOAL_W = 156;
    const R = 21;
    const BR = 13;

    type Disc = { x: number; y: number; vx: number; vy: number; team: 1 | 2 };
    let discs: Disc[] = [];
    let ball = { x: W / 2, y: H / 2, vx: 0, vy: 0 };
    let sparks: Spark[] = [];
    let scores = { p1: 0, p2: 0 };
    let turn: 1 | 2 = 1;
    let nextTurnAfterStop: 1 | 2 = 1;
    let moving = false;
    let settledWait = 0;
    let drag: { idx: number; cx: number; cy: number; pid: number } | null = null;
    let shake = 0;
    let flashMsg = '';
    let flashTimer = 0;
    let finished = false;
    let raf = 0;
    let last = performance.now();

    const resetFormation = () => {
      discs = [
        { x: W / 2, y: H - 96, vx: 0, vy: 0, team: 1 },
        { x: W * 0.28, y: H - 188, vx: 0, vy: 0, team: 1 },
        { x: W * 0.72, y: H - 188, vx: 0, vy: 0, team: 1 },
        { x: W / 2, y: 96, vx: 0, vy: 0, team: 2 },
        { x: W * 0.28, y: 188, vx: 0, vy: 0, team: 2 },
        { x: W * 0.72, y: 188, vx: 0, vy: 0, team: 2 },
      ];
      ball = { x: W / 2, y: H / 2, vx: 0, vy: 0 };
      moving = false;
      settledWait = 0;
      drag = null;
    };

    resetFormation();
    onScoreChange(0, 0, `First to ${WIN} Goals`);
    setTurnText('P1 FLICK A BLUE DISC');

    const getPos = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return { x: ((e.clientX - rect.left) / rect.width) * W, y: ((e.clientY - rect.top) / rect.height) * H };
    };

    const onDown = (e: PointerEvent) => {
      if (finished || moving || (turn === 2 && mode === 'vs_cpu')) return;
      const pt = getPos(e);
      let best = -1;
      let bestD = 58;
      discs.forEach((d, i) => {
        if (d.team !== turn) return;
        const dist = Math.hypot(d.x - pt.x, d.y - pt.y);
        if (dist < bestD) {
          bestD = dist;
          best = i;
        }
      });
      if (best >= 0) {
        drag = { idx: best, cx: pt.x, cy: pt.y, pid: e.pointerId };
        canvas.setPointerCapture?.(e.pointerId);
      }
    };

    const onMove = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.pid) return;
      const pt = getPos(e);
      drag.cx = pt.x;
      drag.cy = pt.y;
    };

    const launchDisc = (idx: number, dx: number, dy: number) => {
      const mag = Math.hypot(dx, dy);
      if (mag < 14) return false;
      const pwr = Math.min(840, mag * 6.8);
      discs[idx].vx = (dx / mag) * pwr;
      discs[idx].vy = (dy / mag) * pwr;
      moving = true;
      settledWait = 0.25;
      audio.playPaddleHit();
      return true;
    };

    const onUp = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.pid) return;
      const d = discs[drag.idx];
      const dx = d.x - drag.cx;
      const dy = d.y - drag.cy;
      const idx = drag.idx;
      drag = null;
      if (launchDisc(idx, dx, dy)) {
        nextTurnAfterStop = turn === 1 ? 2 : 1;
        setTurnText('SHOT IN PLAY...');
      }
    };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);

    const resolveCircle = (a: { x: number; y: number; vx: number; vy: number }, ra: number, ma: number, b: { x: number; y: number; vx: number; vy: number }, rb: number, mb: number, e = 0.88) => {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist >= ra + rb || dist < 0.001) return false;
      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = ra + rb - dist;
      const total = ma + mb;
      a.x -= nx * overlap * (mb / total);
      a.y -= ny * overlap * (mb / total);
      b.x += nx * overlap * (ma / total);
      b.y += ny * overlap * (ma / total);
      const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (vn > 0) return false;
      const j = (-(1 + e) * vn) / (1 / ma + 1 / mb);
      a.vx -= (j * nx) / ma;
      a.vy -= (j * ny) / ma;
      b.vx += (j * nx) / mb;
      b.vy += (j * ny) / mb;
      return true;
    };

    const scoreGoal = (scorer: 1 | 2) => {
      if (scorer === 1) scores.p1++;
      else scores.p2++;
      shake = 12;
      flashMsg = scorer === 1 ? 'BLUE GOAL!' : 'RED GOAL!';
      flashTimer = 1.25;
      addSparks(sparks, ball.x, ball.y, scorer === 1 ? BLUE : RED, 24, 280);
      audio.playGoal();
      onScoreChange(scores.p1, scores.p2, `First to ${WIN} Goals`);
      if (scores.p1 >= WIN || scores.p2 >= WIN) {
        finished = true;
        audio.playVictory();
        onGameOver(scores.p1 >= WIN ? 1 : 2, scores.p1 >= WIN ? 'P1 Wins Hockey Flick!' : mode === 'vs_cpu' ? 'CPU Wins Hockey Flick!' : 'P2 Wins Hockey Flick!', scores.p1, scores.p2);
        return;
      }
      resetFormation();
      turn = scorer === 1 ? 2 : 1;
      nextTurnAfterStop = turn;
      setTurnText(turn === 1 ? 'P1 FLICK A BLUE DISC' : mode === 'vs_cpu' ? 'CPU AIMING...' : 'P2 FLICK A RED DISC');
    };

    let cpuDelay = 0.65;
    const loop = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      if (flashTimer > 0) flashTimer -= dt;
      if (shake > 0) shake *= 0.86;

      if (!finished && !moving && turn === 2 && mode === 'vs_cpu') {
        cpuDelay -= dt;
        if (cpuDelay <= 0) {
          cpuDelay = 0.72;
          let bestIdx = 3;
          let bestScore = Infinity;
          for (let i = 3; i < 6; i++) {
            const d = discs[i];
            const score = Math.hypot(d.x - ball.x, d.y - ball.y) + (d.y > ball.y ? 140 : 0);
            if (score < bestScore) { bestScore = score; bestIdx = i; }
          }
          const shooter = discs[bestIdx];
          launchDisc(bestIdx, (ball.x - shooter.x) * 1.6, (ball.y - 8 - shooter.y) * 1.6);
          nextTurnAfterStop = 1;
          setTurnText('SHOT IN PLAY...');
        }
      }

      if (moving && !finished) {
        const sub = 2;
        const sdt = dt / sub;
        for (let s = 0; s < sub; s++) {
          let anySpeed = Math.hypot(ball.vx, ball.vy);
          for (const d of discs) {
            d.x += d.vx * sdt;
            d.y += d.vy * sdt;
            d.vx *= Math.pow(0.18, sdt);
            d.vy *= Math.pow(0.18, sdt);
            if (d.x < R + 18) { d.x = R + 18; d.vx = Math.abs(d.vx) * 0.76; }
            if (d.x > W - R - 18) { d.x = W - R - 18; d.vx = -Math.abs(d.vx) * 0.76; }
            if (d.y < R + 24) { d.y = R + 24; d.vy = Math.abs(d.vy) * 0.76; }
            if (d.y > H - R - 24) { d.y = H - R - 24; d.vy = -Math.abs(d.vy) * 0.76; }
            anySpeed = Math.max(anySpeed, Math.hypot(d.vx, d.vy));
          }
          ball.x += ball.vx * sdt;
          ball.y += ball.vy * sdt;
          ball.vx *= Math.pow(0.28, sdt);
          ball.vy *= Math.pow(0.28, sdt);

          const inGoalX = ball.x > W / 2 - GOAL_W / 2 && ball.x < W / 2 + GOAL_W / 2;
          if (ball.x < BR + 18) { ball.x = BR + 18; ball.vx = Math.abs(ball.vx) * 0.88; }
          if (ball.x > W - BR - 18) { ball.x = W - BR - 18; ball.vx = -Math.abs(ball.vx) * 0.88; }
          if (ball.y < BR + 24) {
            if (inGoalX) { scoreGoal(1); break; }
            ball.y = BR + 24; ball.vy = Math.abs(ball.vy) * 0.88;
          }
          if (ball.y > H - BR - 24) {
            if (inGoalX) { scoreGoal(2); break; }
            ball.y = H - BR - 24; ball.vy = -Math.abs(ball.vy) * 0.88;
          }

          for (let i = 0; i < discs.length; i++) {
            for (let j = i + 1; j < discs.length; j++) {
              if (resolveCircle(discs[i], R, 2.2, discs[j], R, 2.2, 0.86)) {
                addSparks(sparks, (discs[i].x + discs[j].x) / 2, (discs[i].y + discs[j].y) / 2, YELLOW, 4, 120);
                audio.playHockeyClack();
              }
            }
            if (resolveCircle(discs[i], R, 2.6, ball, BR, 1.0, 0.96)) {
              addSparks(sparks, ball.x, ball.y, '#FFFFFF', 6, 140);
              audio.playPaddleHit();
            }
          }
          settledWait -= sdt;
          if (settledWait <= 0 && anySpeed < 22) {
            moving = false;
            discs.forEach((d) => { d.vx = 0; d.vy = 0; });
            ball.vx = 0; ball.vy = 0;
            turn = nextTurnAfterStop;
            setTurnText(turn === 1 ? 'P1 FLICK A BLUE DISC' : mode === 'vs_cpu' ? 'CPU AIMING...' : 'P2 FLICK A RED DISC');
          }
        }
      }

      // Render Rink
      ctx.save();
      if (shake > 0.4) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, W, H);
      const iceGrad = ctx.createLinearGradient(0, 0, 0, H);
      iceGrad.addColorStop(0, '#E0F2FE');
      iceGrad.addColorStop(0.5, '#F8FAFC');
      iceGrad.addColorStop(1, '#DBEAFE');
      ctx.fillStyle = iceGrad;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.roundRect(14, 20, W - 28, H - 40, 26);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(239,68,68,0.45)';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(20, H / 2); ctx.lineTo(W - 20, H / 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(W / 2, H / 2, 62, 0, Math.PI * 2); ctx.stroke();

      // Goals with mesh lines
      const drawGoal = (y: number, col: string) => {
        ctx.fillStyle = col;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(W / 2 - GOAL_W / 2, y, GOAL_W, 24, 8);
        ctx.fill(); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 2;
        for (let gx = W / 2 - GOAL_W / 2 + 18; gx < W / 2 + GOAL_W / 2; gx += 18) {
          ctx.beginPath(); ctx.moveTo(gx, y + 3); ctx.lineTo(gx, y + 21); ctx.stroke();
        }
      };
      drawGoal(4, '#EF4444');
      drawGoal(H - 28, '#0284C7');

      if (drag) {
        const d = discs[drag.idx];
        const dx = d.x - drag.cx;
        const dy = d.y - drag.cy;
        const len = Math.min(140, Math.hypot(dx, dy));
        if (len > 10) {
          const ang = Math.atan2(dy, dx);
          ctx.strokeStyle = turn === 1 ? BLUE : RED;
          ctx.lineWidth = 7;
          ctx.lineCap = 'round';
          ctx.setLineDash([9, 8]);
          ctx.beginPath();
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x + Math.cos(ang) * len, d.y + Math.sin(ang) * len);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      for (const d of discs) {
        const active = !moving && d.team === turn;
        if (active) {
          ctx.strokeStyle = YELLOW;
          ctx.lineWidth = 4.5;
          ctx.beginPath(); ctx.arc(d.x, d.y, R + 6 + Math.sin(now * 0.008) * 2, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath(); ctx.arc(d.x + 2, d.y + 4, R, 0, Math.PI * 2); ctx.fill();
        const g = ctx.createRadialGradient(d.x - 6, d.y - 6, 2, d.x, d.y, R);
        if (d.team === 1) { g.addColorStop(0, '#7DD3FC'); g.addColorStop(0.55, BLUE); g.addColorStop(1, BLUE_DK); }
        else { g.addColorStop(0, '#FCA5A5'); g.addColorStop(0.55, RED); g.addColorStop(1, RED_DK); }
        ctx.fillStyle = g;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(d.x, d.y, R, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.globalAlpha = 0.6;
        ctx.beginPath(); ctx.ellipse(d.x - 6, d.y - 7, 6, 3.5, -0.5, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }

      // Puck
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.arc(ball.x + 2, ball.y + 3, BR, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1E293B'; ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(ball.x, ball.y, BR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = YELLOW; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(ball.x, ball.y, BR - 5, 0, Math.PI * 2); ctx.stroke();

      tickAndDrawSparks(ctx, sparks, dt);

      if (flashTimer > 0) {
        ctx.font = '900 44px Fredoka, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = INK;
        ctx.fillText(flashMsg, W / 2 + 3, H / 2 + 4);
        ctx.fillStyle = YELLOW;
        ctx.fillText(flashMsg, W / 2, H / 2);
      }
      ctx.restore();
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
    };
  }, [roundKey, mode, audio, onScoreChange, onGameOver]);

  return (
    <div className="w-full h-full flex flex-col items-center justify-center p-2 gap-1.5">
      <span className="px-4 py-1 rounded-xl bg-amber-300 text-zinc-950 font-display font-bold text-xs border-[2.5px] border-zinc-950 shadow-[0_3px_0_#111]">
        {turnText} · PULL BACK & RELEASE
      </span>
      <canvas ref={canvasRef} width={480} height={680} className="max-h-[80vh] max-w-full rounded-3xl touch-none border-4 border-zinc-950 shadow-[0_8px_0_#111]" />
    </div>
  );
};

// ==================== 12. VOLLEYBALL 2P ====================
export const Volleyball2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const WIN = 5;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const W = 720;
    const H = 480;
    const GROUND = H - 72;
    const NET_X = W / 2;
    const NET_H = 118;
    const PR = 32;
    const BR = 20;

    let p1 = { x: W * 0.24, y: GROUND, vx: 0, vy: 0, targetX: W * 0.24 };
    let p2 = { x: W * 0.76, y: GROUND, vx: 0, vy: 0, targetX: W * 0.76 };
    let ball = { x: W * 0.26, y: 145, vx: 0, vy: 0 };
    let servePause = 0.85;
    let scores = { p1: 0, p2: 0 };
    let sparks: Spark[] = [];
    let shake = 0;
    let banner = 'READY...';
    let bannerTimer = 0.85;
    let finished = false;
    let raf = 0;
    let last = performance.now();
    const pointers = new Map<number, 1 | 2>();

    const serve = (side: 1 | 2) => {
      p1.x = W * 0.24; p1.y = GROUND; p1.vy = 0; p1.targetX = p1.x;
      p2.x = W * 0.76; p2.y = GROUND; p2.vy = 0; p2.targetX = p2.x;
      ball = { x: side === 1 ? W * 0.26 : W * 0.74, y: 140, vx: side === 1 ? 35 : -35, vy: 0 };
      servePause = 0.85;
    };
    onScoreChange(0, 0, `First to ${WIN} Points`);

    const toGame = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
    };

    const onDown = (e: PointerEvent) => {
      const pt = toGame(e);
      const side: 1 | 2 = pt.x < NET_X ? 1 : 2;
      if (side === 2 && mode === 'vs_cpu') return;
      pointers.set(e.pointerId, side);
      const pl = side === 1 ? p1 : p2;
      pl.targetX = pt.x;
      if (pl.y >= GROUND - 2) {
        pl.vy = -530;
        audio.playJump();
      }
      canvas.setPointerCapture?.(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      const side = pointers.get(e.pointerId);
      if (!side) return;
      const pt = toGame(e);
      if (side === 1) p1.targetX = Math.max(PR + 16, Math.min(NET_X - PR - 14, pt.x));
      else p2.targetX = Math.max(NET_X + PR + 14, Math.min(W - PR - 16, pt.x));
    };
    const onUp = (e: PointerEvent) => pointers.delete(e.pointerId);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);

    const loop = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      if (bannerTimer > 0) bannerTimer -= dt;
      if (shake > 0) shake *= 0.85;

      if (!finished) {
        if (mode === 'vs_cpu') {
          if (ball.x > NET_X - 40) {
            p2.targetX = Math.max(NET_X + PR + 16, Math.min(W - PR - 16, ball.x + 12));
            if (Math.abs(ball.x - p2.x) < 62 && ball.y > GROUND - 150 && ball.y < GROUND - 20 && ball.vy > -60 && p2.y >= GROUND - 2) {
              p2.vy = -515;
            }
          } else {
            p2.targetX = W * 0.74;
          }
        }
        [p1, p2].forEach((pl, i) => {
          const dx = pl.targetX - pl.x;
          pl.vx = Math.max(-540, Math.min(540, dx * 9.5));
          pl.x += pl.vx * dt;
          pl.x = i === 0 ? Math.max(PR + 14, Math.min(NET_X - PR - 12, pl.x)) : Math.max(NET_X + PR + 12, Math.min(W - PR - 14, pl.x));
          pl.vy += 1280 * dt;
          pl.y += pl.vy * dt;
          if (pl.y > GROUND) { pl.y = GROUND; pl.vy = 0; }
        });

        if (servePause > 0) {
          servePause -= dt;
        } else {
          ball.vy += 640 * dt;
          ball.x += ball.vx * dt;
          ball.y += ball.vy * dt;
        }
        if (ball.x < BR + 8) { ball.x = BR + 8; ball.vx = Math.abs(ball.vx) * 0.92 + 12; }
        if (ball.x > W - BR - 8) { ball.x = W - BR - 8; ball.vx = -Math.abs(ball.vx) * 0.92 - 12; }
        if (ball.y < BR + 8) { ball.y = BR + 8; ball.vy = Math.abs(ball.vy) * 0.7; }

        if (Math.abs(ball.x - NET_X) < BR + 9 && ball.y > GROUND - NET_H) {
          if (ball.y < GROUND - NET_H + 14 && ball.vy > 0) {
            ball.y = GROUND - NET_H - BR;
            ball.vy = -Math.abs(ball.vy) * 0.78;
          } else {
            ball.vx = ball.x < NET_X ? -Math.abs(ball.vx) * 0.85 : Math.abs(ball.vx) * 0.85;
            ball.x = ball.x < NET_X ? NET_X - BR - 9 : NET_X + BR + 9;
          }
          audio.playPaddleHit();
        }

        for (const pl of [p1, p2]) {
          const dx = ball.x - pl.x;
          const dy = ball.y - (pl.y - 4);
          const d = Math.hypot(dx, dy);
          if (d < PR + BR && d > 0.1) {
            const nx = dx / d;
            const ny = Math.min(-0.38, dy / d);
            const nlen = Math.hypot(nx, ny);
            const unx = nx / nlen;
            const uny = ny / nlen;
            ball.x = pl.x + unx * (PR + BR + 2);
            ball.y = pl.y - 4 + uny * (PR + BR + 2);
            ball.vx = unx * 430 + pl.vx * 0.32;
            ball.vy = uny * 520;
            addSparks(sparks, ball.x, ball.y, YELLOW, 7, 150);
            audio.playPaddleHit();
          }
        }

        if (ball.y > GROUND - BR) {
          const scorer: 1 | 2 = ball.x < NET_X ? 2 : 1;
          if (scorer === 1) scores.p1++; else scores.p2++;
          shake = 10;
          banner = scorer === 1 ? 'P1 POINT!' : mode === 'vs_cpu' ? 'CPU POINT!' : 'P2 POINT!';
          bannerTimer = 0.95;
          addSparks(sparks, ball.x, GROUND, scorer === 1 ? BLUE : RED, 18, 240);
          audio.playGoal();
          onScoreChange(scores.p1, scores.p2, `First to ${WIN} Points`);
          if (scores.p1 >= WIN || scores.p2 >= WIN) {
            finished = true;
            audio.playVictory();
            onGameOver(scores.p1 >= WIN ? 1 : 2, scores.p1 >= WIN ? 'P1 Wins Volleyball!' : mode === 'vs_cpu' ? 'CPU Wins Volleyball!' : 'P2 Wins Volleyball!', scores.p1, scores.p2);
          } else {
            serve(scorer);
          }
        }
      }

      // Render Beach Court
      ctx.save();
      if (shake > 0.4) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      const sky = ctx.createLinearGradient(0, 0, 0, GROUND);
      sky.addColorStop(0, '#0284C7');
      sky.addColorStop(0.65, '#38BDF8');
      sky.addColorStop(1, '#BAE6FD');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, GROUND);

      // Sun & ocean band
      ctx.fillStyle = '#FEF08A'; ctx.strokeStyle = INK; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(W * 0.5, 86, 38, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#0EA5E9';
      ctx.fillRect(0, GROUND - 26, W, 26);

      // Sand
      ctx.fillStyle = '#FCD34D'; ctx.fillRect(0, GROUND, W, H - GROUND);
      ctx.fillStyle = '#F59E0B'; ctx.fillRect(0, GROUND + 18, W, H - GROUND - 18);
      ctx.strokeStyle = INK; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(0, GROUND); ctx.lineTo(W, GROUND); ctx.stroke();

      // Ball ground shadow
      const shS = Math.max(0.35, 1 - (GROUND - ball.y) / 360);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath(); ctx.ellipse(ball.x, GROUND + 6, 22 * shS, 6 * shS, 0, 0, Math.PI * 2); ctx.fill();

      // Net
      ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = INK; ctx.lineWidth = 4.5;
      ctx.fillRect(NET_X - 7, GROUND - NET_H, 14, NET_H);
      ctx.strokeRect(NET_X - 7, GROUND - NET_H, 14, NET_H);
      ctx.fillStyle = YELLOW;
      ctx.beginPath(); ctx.arc(NET_X, GROUND - NET_H, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      const drawSlime = (pl: { x: number; y: number }, col: string, dk: string, dir: number) => {
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.beginPath(); ctx.ellipse(pl.x, GROUND + 5, PR * 0.9, 8, 0, 0, Math.PI * 2); ctx.fill();
        const g = ctx.createRadialGradient(pl.x - 10, pl.y - 20, 4, pl.x, pl.y, PR + 6);
        g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.25, col); g.addColorStop(1, dk);
        ctx.fillStyle = g; ctx.strokeStyle = INK; ctx.lineWidth = 4.5;
        ctx.beginPath(); ctx.arc(pl.x, pl.y, PR, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(pl.x + dir * 13, pl.y - 14, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = INK;
        ctx.beginPath(); ctx.arc(pl.x + dir * 15, pl.y - 14, 3.2, 0, Math.PI * 2); ctx.fill();
      };
      drawSlime(p1, BLUE, BLUE_DK, 1);
      drawSlime(p2, RED, RED_DK, -1);

      ctx.save();
      ctx.translate(ball.x, ball.y);
      ctx.rotate(ball.x * 0.03);
      ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = INK; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, BR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#F59E0B'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(0, 0, BR - 4, 0, Math.PI * 0.65); ctx.stroke();
      ctx.strokeStyle = BLUE;
      ctx.beginPath(); ctx.arc(0, 0, BR - 4, Math.PI, Math.PI * 1.65); ctx.stroke();
      ctx.restore();

      tickAndDrawSparks(ctx, sparks, dt);
      if (bannerTimer > 0) {
        ctx.font = '900 44px Fredoka, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = INK; ctx.fillText(banner, W / 2 + 3, 180 + 3);
        ctx.fillStyle = YELLOW; ctx.fillText(banner, W / 2, 180);
      }
      ctx.restore();
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
    };
  }, [roundKey, mode, audio, onScoreChange, onGameOver]);

  return (
    <div className="w-full h-full flex flex-col items-center justify-center p-2 gap-1.5">
      <span className="px-4 py-1 rounded-xl bg-sky-300 text-zinc-950 font-display font-bold text-xs border-[2.5px] border-zinc-950 shadow-[0_3px_0_#111]">
        TAP YOUR HALF TO JUMP & DRAG TO SPIKE!
      </span>
      <canvas ref={canvasRef} width={720} height={480} className="max-h-[78vh] max-w-full rounded-3xl touch-none border-4 border-zinc-950 shadow-[0_8px_0_#111]" />
    </div>
  );
};

// ==================== 13. CARROM 2P (Baseline Slide + Keep Turn on Score!) ====================
export const Carrom2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [status, setStatus] = useState('P1 SLIDE & FLICK STRIKER');
  const [slideX, setSlideX] = useState(50);
  const slideRef = useRef(0.5);
  const movingRef = useRef(false);
  const turnRef = useRef<1 | 2>(1);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const S = 520;
    const PAD = 34;
    const POCKET_R = 27;
    const pockets = [
      { x: PAD + 14, y: PAD + 14 },
      { x: S - PAD - 14, y: PAD + 14 },
      { x: PAD + 14, y: S - PAD - 14 },
      { x: S - PAD - 14, y: S - PAD - 14 },
    ];
    type Coin = { x: number; y: number; vx: number; vy: number; r: number; kind: 'p1' | 'p2' | 'queen' | 'striker'; active: boolean };
    const coins: Coin[] = [
      { x: S / 2, y: S / 2, vx: 0, vy: 0, r: 14, kind: 'queen', active: true },
      { x: S / 2 - 30, y: S / 2, vx: 0, vy: 0, r: 13, kind: 'p1', active: true },
      { x: S / 2 + 30, y: S / 2, vx: 0, vy: 0, r: 13, kind: 'p2', active: true },
      { x: S / 2, y: S / 2 - 30, vx: 0, vy: 0, r: 13, kind: 'p1', active: true },
      { x: S / 2, y: S / 2 + 30, vx: 0, vy: 0, r: 13, kind: 'p2', active: true },
      { x: S / 2 - 22, y: S / 2 - 22, vx: 0, vy: 0, r: 13, kind: 'p2', active: true },
      { x: S / 2 + 22, y: S / 2 + 22, vx: 0, vy: 0, r: 13, kind: 'p1', active: true },
      { x: S / 2 + 22, y: S / 2 - 22, vx: 0, vy: 0, r: 13, kind: 'p1', active: true },
      { x: S / 2 - 22, y: S / 2 + 22, vx: 0, vy: 0, r: 13, kind: 'p2', active: true },
    ];
    const striker: Coin = { x: S / 2, y: S - 96, vx: 0, vy: 0, r: 18, kind: 'striker', active: true };
    coins.push(striker);

    let scores = { p1: 0, p2: 0 };
    let turn: 1 | 2 = 1;
    let pocketedThisTurn = false;
    let fouledThisTurn = false;
    let moving = false;
    let wait = 0;
    let drag: { cx: number; cy: number; pid: number } | null = null;
    let sparks: Spark[] = [];
    let finished = false;
    let raf = 0;
    let last = performance.now();

    turnRef.current = 1;
    movingRef.current = false;
    slideRef.current = 0.5;
    setSlideX(50);

    const resetStriker = () => {
      striker.active = true;
      striker.vx = 0; striker.vy = 0;
      striker.x = 120 + slideRef.current * (S - 240);
      striker.y = turn === 1 ? S - 96 : 96;
    };
    onScoreChange(0, 0, 'Pocket Coins & Queen (+3)');

    const toPos = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * S, y: ((e.clientY - r.top) / r.height) * S };
    };
    const onDown = (e: PointerEvent) => {
      if (finished || moving || (turn === 2 && mode === 'vs_cpu')) return;
      const pt = toPos(e);
      if (Math.hypot(pt.x - striker.x, pt.y - striker.y) < 62) {
        drag = { cx: pt.x, cy: pt.y, pid: e.pointerId };
        canvas.setPointerCapture?.(e.pointerId);
      }
    };
    const onMove = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.pid) return;
      const pt = toPos(e);
      drag.cx = pt.x; drag.cy = pt.y;
    };
    const fire = (dx: number, dy: number) => {
      const m = Math.hypot(dx, dy);
      if (m < 14) return false;
      const pwr = Math.min(880, m * 7.2);
      striker.vx = (dx / m) * pwr;
      striker.vy = (dy / m) * pwr;
      moving = true;
      movingRef.current = true;
      pocketedThisTurn = false;
      fouledThisTurn = false;
      wait = 0.22;
      audio.playPaddleHit();
      return true;
    };
    const onUp = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.pid) return;
      const dx = striker.x - drag.cx;
      const dy = striker.y - drag.cy;
      drag = null;
      fire(dx, dy);
    };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);

    let cpuT = 0.7;
    const loop = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;

      if (!moving && !drag && !finished) {
        striker.x = 120 + slideRef.current * (S - 240);
      }

      if (!finished && !moving && turn === 2 && mode === 'vs_cpu') {
        cpuT -= dt;
        if (cpuT <= 0) {
          cpuT = 0.75;
          const target = coins.find((c) => c.active && c.kind !== 'striker') ?? coins[0];
          slideRef.current = 0.3 + Math.random() * 0.4;
          striker.x = 120 + slideRef.current * (S - 240);
          fire((target.x - striker.x) * 2.2, (target.y - striker.y) * 2.2);
        }
      }

      if (moving && !finished) {
        let maxSpd = 0;
        for (const c of coins) {
          if (!c.active) continue;
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          c.vx *= Math.pow(0.16, dt);
          c.vy *= Math.pow(0.16, dt);
          if (c.x < PAD + c.r) { c.x = PAD + c.r; c.vx = Math.abs(c.vx) * 0.8; }
          if (c.x > S - PAD - c.r) { c.x = S - PAD - c.r; c.vx = -Math.abs(c.vx) * 0.8; }
          if (c.y < PAD + c.r) { c.y = PAD + c.r; c.vy = Math.abs(c.vy) * 0.8; }
          if (c.y > S - PAD - c.r) { c.y = S - PAD - c.r; c.vy = -Math.abs(c.vy) * 0.8; }
          for (const pk of pockets) {
            if (Math.hypot(c.x - pk.x, c.y - pk.y) < POCKET_R) {
              c.active = false;
              addSparks(sparks, pk.x, pk.y, YELLOW, 14, 180);
              if (c.kind === 'striker') {
                fouledThisTurn = true;
                audio.playHit();
              } else {
                pocketedThisTurn = true;
                audio.playCoin();
                if (c.kind === 'queen') { if (turn === 1) scores.p1 += 3; else scores.p2 += 3; }
                else { if (turn === 1) scores.p1 += 1; else scores.p2 += 1; }
                onScoreChange(scores.p1, scores.p2, 'Pocket! Bonus Turn!');
              }
            }
          }
          maxSpd = Math.max(maxSpd, Math.hypot(c.vx, c.vy));
        }

        for (let i = 0; i < coins.length; i++) {
          for (let j = i + 1; j < coins.length; j++) {
            const a = coins[i]; const b = coins[j];
            if (!a.active || !b.active) continue;
            const dx = b.x - a.x; const dy = b.y - a.y;
            const d = Math.hypot(dx, dy);
            if (d < a.r + b.r && d > 0.01) {
              const nx = dx / d; const ny = dy / d;
              const ov = a.r + b.r - d;
              a.x -= nx * ov * 0.5; a.y -= ny * ov * 0.5;
              b.x += nx * ov * 0.5; b.y += ny * ov * 0.5;
              const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
              if (vn < 0) {
                const imp = -1.85 * vn * 0.5;
                a.vx -= imp * nx; a.vy -= imp * ny;
                b.vx += imp * nx; b.vy += imp * ny;
                addSparks(sparks, (a.x + b.x) / 2, (a.y + b.y) / 2, '#FFFFFF', 4, 100);
                audio.playWoodTap();
              }
            }
          }
        }

        wait -= dt;
        if (wait <= 0 && maxSpd < 18) {
          moving = false;
          movingRef.current = false;
          const remaining = coins.filter((c) => c.active && c.kind !== 'striker');
          if (remaining.length === 0) {
            finished = true;
            audio.playVictory();
            const w = scores.p1 > scores.p2 ? 1 : scores.p2 > scores.p1 ? 2 : 'draw';
            onGameOver(w, w === 1 ? 'P1 Wins Carrom!' : w === 2 ? (mode === 'vs_cpu' ? 'CPU Wins Carrom!' : 'P2 Wins Carrom!') : 'Carrom Draw!', scores.p1, scores.p2);
          } else {
            if (!pocketedThisTurn || fouledThisTurn) {
              turn = turn === 1 ? 2 : 1;
              turnRef.current = turn;
            }
            setStatus(
              fouledThisTurn
                ? 'SCRATCH! TURN SWAPPED'
                : pocketedThisTurn
                ? `${turn === 1 ? 'P1' : mode === 'vs_cpu' ? 'CPU' : 'P2'} BONUS TURN!`
                : turn === 1
                ? 'P1 SLIDE & FLICK STRIKER'
                : mode === 'vs_cpu'
                ? 'CPU AIMING...'
                : 'P2 SLIDE & FLICK STRIKER',
            );
            slideRef.current = 0.5;
            setSlideX(50);
            resetStriker();
          }
        }
      }

      // Draw Wooden Carrom Board
      ctx.fillStyle = '#78350F'; ctx.fillRect(0, 0, S, S);
      ctx.fillStyle = '#FDE68A'; ctx.strokeStyle = INK; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.roundRect(PAD, PAD, S - PAD * 2, S - PAD * 2, 22); ctx.fill(); ctx.stroke();

      // Baselines
      ctx.strokeStyle = '#92400E'; ctx.lineWidth = 3;
      ctx.strokeRect(110, 82, S - 220, 28);
      ctx.strokeRect(110, S - 110, S - 220, 28);
      ctx.strokeStyle = '#DC2626'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(S / 2, S / 2, 54, 0, Math.PI * 2); ctx.stroke();

      for (const pk of pockets) {
        ctx.fillStyle = '#111111'; ctx.strokeStyle = '#92400E'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(pk.x, pk.y, POCKET_R, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }

      if (drag) {
        ctx.strokeStyle = turn === 1 ? BLUE : RED;
        ctx.lineWidth = 6; ctx.setLineDash([7, 7]);
        ctx.beginPath(); ctx.moveTo(striker.x, striker.y);
        ctx.lineTo(striker.x + (striker.x - drag.cx) * 1.18, striker.y + (striker.y - drag.cy) * 1.18);
        ctx.stroke(); ctx.setLineDash([]);
      }

      for (const c of coins) {
        if (!c.active) continue;
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath(); ctx.arc(c.x + 2, c.y + 3, c.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = c.kind === 'queen' ? '#EC4899' : c.kind === 'p1' ? BLUE : c.kind === 'p2' ? RED : '#FFFFFF';
        ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = c.kind === 'striker' ? (turn === 1 ? BLUE : RED) : '#FFFFFF';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(c.x, c.y, c.r * 0.55, 0, Math.PI * 2); ctx.stroke();
      }
      tickAndDrawSparks(ctx, sparks, dt);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
    };
  }, [roundKey, mode, audio, onScoreChange, onGameOver]);

  return (
    <div className="w-full h-full flex flex-col items-center justify-center p-2 gap-1.5">
      <span className="px-4 py-1 rounded-xl bg-amber-300 text-zinc-950 font-display font-bold text-xs border-[2.5px] border-zinc-950 shadow-[0_3px_0_#111]">
        {status}
      </span>
      <canvas ref={canvasRef} width={520} height={520} className="max-h-[70vh] max-w-full rounded-3xl touch-none border-4 border-zinc-950 shadow-[0_8px_0_#111]" />
      <div className="w-full max-w-xs flex items-center gap-2 bg-amber-950/80 px-3 py-1.5 rounded-2xl border-2 border-zinc-950">
        <span className="text-[11px] font-mono font-bold text-amber-300 shrink-0">AIM X</span>
        <input
          type="range"
          min={0}
          max={100}
          value={slideX}
          onChange={(e) => {
            if (movingRef.current || (mode === 'vs_cpu' && turnRef.current === 2)) return;
            const v = Number(e.target.value);
            setSlideX(v);
            slideRef.current = v / 100;
          }}
          className="w-full accent-amber-400 cursor-pointer"
        />
      </div>
    </div>
  );
};

// ==================== 14. ARCHERY 2P (Real Bow & Flying Arrows Gallery!) ====================
export const Archery2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [status, setStatus] = useState('P1: TAP TO LOOSE ARROW!');
  const SHOTS = 5;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const W = 720;
    const H = 420;
    const TARGET_X = W - 110;
    const TARGET_R = 72;

    let aimY = H / 2;
    let aimDir = 1;
    let targetY = H / 2;
    let turn: 1 | 2 = 1;
    let shots = { p1: 0, p2: 0 };
    let scores = { p1: 0, p2: 0 };
    let flying: { x: number; y: number; vx: number; vy: number; who: 1 | 2 } | null = null;
    const stuck: { dy: number; who: 1 | 2; pts: number }[] = [];
    let sparks: Spark[] = [];
    let popText: { text: string; color: string; life: number } | null = null;
    let finished = false;
    let raf = 0;
    let last = performance.now();
    let cpuWait = 0.7;

    onScoreChange(0, 0, `${SHOTS} Arrows Each`);
    setStatus('P1: TAP TO LOOSE ARROW!');

    const loose = (who: 1 | 2) => {
      if (finished || flying || turn !== who) return;
      audio.playDash();
      flying = { x: 112, y: aimY, vx: 860, vy: 0, who };
    };

    const onDown = () => {
      if (turn === 1 || (turn === 2 && mode === 'local_2p')) loose(turn);
    };
    canvas.addEventListener('pointerdown', onDown);

    const loop = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      targetY = H / 2 + Math.sin(now * 0.0021) * 95;
      if (popText) { popText.life -= dt; if (popText.life <= 0) popText = null; }

      if (!flying && !finished) {
        aimY += aimDir * dt * 270;
        if (aimY > H - 70) { aimY = H - 70; aimDir = -1; }
        if (aimY < 70) { aimY = 70; aimDir = 1; }
        if (mode === 'vs_cpu' && turn === 2) {
          cpuWait -= dt;
          if (cpuWait <= 0 && Math.abs(aimY - targetY) < 42) {
            cpuWait = 0.75;
            loose(2);
          }
        }
      }

      if (flying) {
        flying.x += flying.vx * dt;
        if (flying.x >= TARGET_X - 10) {
          const dy = flying.y - targetY;
          const dist = Math.abs(dy);
          const pts = dist < 14 ? 10 : dist < 32 ? 7 : dist < 54 ? 4 : dist < TARGET_R ? 2 : 0;
          if (pts > 0) {
            stuck.push({ dy, who: flying.who, pts });
            addSparks(sparks, TARGET_X, flying.y, pts === 10 ? YELLOW : '#FFFFFF', pts === 10 ? 20 : 10, 220);
            audio.playDartStick(pts === 10);
          } else {
            audio.playWoodTap();
          }
          popText = {
            text: pts === 10 ? 'BULLSEYE! +10' : pts >= 7 ? `GREAT! +${pts}` : pts > 0 ? `+${pts}` : 'MISS!',
            color: pts === 10 ? YELLOW : pts > 0 ? GREEN : RED,
            life: 1.0,
          };
          if (flying.who === 1) { scores.p1 += pts; shots.p1++; }
          else { scores.p2 += pts; shots.p2++; }
          onScoreChange(scores.p1, scores.p2, `${SHOTS} Arrows Each`);
          flying = null;

          if (shots.p1 >= SHOTS && shots.p2 >= SHOTS) {
            finished = true;
            audio.playVictory();
            const w = scores.p1 > scores.p2 ? 1 : scores.p2 > scores.p1 ? 2 : 'draw';
            onGameOver(w, w === 1 ? 'P1 Wins Archery!' : w === 2 ? (mode === 'vs_cpu' ? 'CPU Wins Archery!' : 'P2 Wins Archery!') : 'Archery Draw!', scores.p1, scores.p2);
          } else {
            turn = turn === 1 ? 2 : 1;
            setStatus(turn === 1 ? `P1 ARROW ${shots.p1 + 1}/${SHOTS}` : mode === 'vs_cpu' ? 'CPU AIMING...' : `P2 ARROW ${shots.p2 + 1}/${SHOTS}`);
          }
        }
      }

      // Render Meadow Range
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#0284C7'); sky.addColorStop(0.7, '#7DD3FC'); sky.addColorStop(1, '#22C55E');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#4ADE80'; ctx.fillRect(0, H - 56, W, 56);
      ctx.strokeStyle = INK; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, H - 56); ctx.lineTo(W, H - 56); ctx.stroke();

      // Target stand + rings
      ctx.fillStyle = '#78350F'; ctx.fillRect(TARGET_X - 8, targetY, 16, H - targetY);
      const rings: [number, string][] = [[TARGET_R, '#FFFFFF'], [54, '#38BDF8'], [34, '#EF4444'], [15, '#FACC15']];
      for (const [rr, col] of rings) {
        ctx.fillStyle = col; ctx.strokeStyle = INK; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(TARGET_X, targetY, 18, rr, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }

      // Stuck arrows
      for (const s of stuck) {
        const ax = TARGET_X - 10;
        const ay = targetY + s.dy;
        ctx.strokeStyle = '#78350F'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(ax - 52, ay); ctx.lineTo(ax, ay); ctx.stroke();
        ctx.fillStyle = s.who === 1 ? BLUE : RED;
        ctx.beginPath(); ctx.moveTo(ax - 54, ay); ctx.lineTo(ax - 68, ay - 7); ctx.lineTo(ax - 68, ay + 7); ctx.closePath(); ctx.fill();
      }

      // Bow + Dotted Aim Guide
      ctx.save(); ctx.translate(78, aimY);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 3; ctx.setLineDash([8, 8]);
      ctx.beginPath(); ctx.moveTo(34, 0); ctx.lineTo(TARGET_X - 96, 0); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = '#78350F'; ctx.lineWidth = 9;
      ctx.beginPath(); ctx.arc(-20, 0, 52, -Math.PI * 0.42, Math.PI * 0.42); ctx.stroke();
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(-6, -48); ctx.lineTo(-6, 48); ctx.stroke();
      ctx.fillStyle = turn === 1 ? BLUE : RED; ctx.strokeStyle = INK; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(-24, -12, 34, 24, 8); ctx.fill(); ctx.stroke();
      ctx.restore();

      // Flying arrow
      if (flying) {
        ctx.strokeStyle = '#78350F'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(flying.x - 54, flying.y); ctx.lineTo(flying.x, flying.y); ctx.stroke();
        ctx.fillStyle = flying.who === 1 ? BLUE : RED;
        ctx.beginPath(); ctx.moveTo(flying.x - 54, flying.y); ctx.lineTo(flying.x - 68, flying.y - 8); ctx.lineTo(flying.x - 68, flying.y + 8); ctx.closePath(); ctx.fill();
      }

      tickAndDrawSparks(ctx, sparks, dt);
      if (popText) {
        ctx.font = '900 42px Fredoka, sans-serif'; ctx.textAlign = 'center';
        ctx.fillStyle = INK; ctx.fillText(popText.text, W / 2 + 3, 76 + 3);
        ctx.fillStyle = popText.color; ctx.fillText(popText.text, W / 2, 76);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
    };
  }, [roundKey, mode, audio, onScoreChange, onGameOver]);

  return (
    <div className="w-full h-full flex flex-col items-center justify-center p-2 gap-1.5">
      <span className="px-4 py-1 rounded-xl bg-emerald-300 text-zinc-950 font-display font-bold text-xs border-[2.5px] border-zinc-950 shadow-[0_3px_0_#111]">
        {status} · TAP ANYWHERE TO SHOOT!
      </span>
      <canvas ref={canvasRef} width={720} height={420} className="max-h-[78vh] max-w-full rounded-3xl touch-none border-4 border-zinc-950 shadow-[0_8px_0_#111] cursor-crosshair" />
    </div>
  );
};

// ==================== 15. BALLOON POP 2P (Glossy Canvas Pump Duel!) ====================
export const BalloonPop2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const TARGET = 3;
  const [p1Fill, setP1Fill] = useState(0);
  const [p2Fill, setP2Fill] = useState(0);
  const [wins, setWins] = useState({ p1: 0, p2: 0 });
  const [popMsg, setPopMsg] = useState<string | null>(null);
  const finishedRef = useRef(false);
  const p1Ref = useRef(0);
  const p2Ref = useRef(0);
  const wRef = useRef({ p1: 0, p2: 0 });

  useEffect(() => {
    p1Ref.current = 0; p2Ref.current = 0; wRef.current = { p1: 0, p2: 0 };
    finishedRef.current = false;
    setP1Fill(0); setP2Fill(0); setWins({ p1: 0, p2: 0 }); setPopMsg(null);
    onScoreChange(0, 0, `Pop ${TARGET} Balloons First`);
  }, [roundKey, onScoreChange]);

  const pop = (who: 1 | 2) => {
    audio.playExplosion();
    wRef.current = { p1: wRef.current.p1 + (who === 1 ? 1 : 0), p2: wRef.current.p2 + (who === 2 ? 1 : 0) };
    setWins({ ...wRef.current });
    setPopMsg(`💥 ${who === 1 ? 'BLUE' : mode === 'vs_cpu' ? 'CPU' : 'RED'} POP!`);
    window.setTimeout(() => setPopMsg(null), 700);
    onScoreChange(wRef.current.p1, wRef.current.p2, `Pop ${TARGET} Balloons First`);
    p1Ref.current = 0; p2Ref.current = 0;
    setP1Fill(0); setP2Fill(0);
    if (wRef.current.p1 >= TARGET || wRef.current.p2 >= TARGET) {
      finishedRef.current = true;
      audio.playVictory();
      onGameOver(who, who === 1 ? 'P1 Pops to Victory!' : mode === 'vs_cpu' ? 'CPU Pops First!' : 'P2 Pops to Victory!', wRef.current.p1, wRef.current.p2);
    }
  };

  const pump = (who: 1 | 2) => {
    if (finishedRef.current) return;
    audio.playUiClick();
    if (who === 1) {
      p1Ref.current = Math.min(100, p1Ref.current + 9);
      setP1Fill(p1Ref.current);
      if (p1Ref.current >= 100) pop(1);
    } else {
      p2Ref.current = Math.min(100, p2Ref.current + 9);
      setP2Fill(p2Ref.current);
      if (p2Ref.current >= 100) pop(2);
    }
  };

  useEffect(() => {
    if (mode !== 'vs_cpu') return;
    const id = window.setInterval(() => {
      if (!finishedRef.current) pump(2);
    }, 250);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, roundKey]);

  const renderZone = (who: 1 | 2, fill: number, score: number, flipped: boolean) => {
    const size = 62 + fill * 1.1;
    const tense = fill > 75;
    return (
      <button
        onPointerDown={() => { if (!(who === 2 && mode === 'vs_cpu')) pump(who); }}
        className={`flex-1 w-full rounded-3xl border-[4px] border-zinc-950 shadow-[0_7px_0_#111] flex flex-col items-center justify-center gap-2 relative overflow-hidden cursor-pointer active:scale-[0.985] ${
          who === 1 ? 'bg-gradient-to-b from-sky-300 to-sky-600' : 'bg-gradient-to-b from-rose-300 to-rose-600'
        } ${flipped ? 'rotate-180' : ''}`}
      >
        <div
          className={`rounded-full border-[4px] border-zinc-950 shadow-[0_6px_0_rgba(0,0,0,0.28)] flex items-center justify-center transition-all duration-75 relative ${tense ? 'animate-pulse' : ''}`}
          style={{
            width: `${size}px`,
            height: `${size * 1.12}px`,
            background: who === 1 ? `radial-gradient(circle at 30% 28%, #E0F2FE, ${BLUE} 55%, ${BLUE_DK})` : `radial-gradient(circle at 30% 28%, #FFE4E6, ${RED} 55%, ${RED_DK})`,
          }}
        >
          <span className="font-display font-black text-white text-xl drop-shadow">{Math.round(fill)}%</span>
          <div className="absolute top-[16%] left-[22%] w-[24%] h-[16%] rounded-full bg-white/65 -rotate-25" />
        </div>
        <div className="w-40 h-3 rounded-full bg-zinc-950/35 border-2 border-zinc-950 overflow-hidden">
          <div className="h-full bg-amber-300 transition-all duration-75" style={{ width: `${fill}%` }} />
        </div>
        <div className="font-display font-bold text-white text-xs tracking-wide drop-shadow">
          {who === 1 ? 'P1 BLUE' : mode === 'vs_cpu' ? 'CPU' : 'P2 RED'} · {score}/{TARGET} POPPED · TAP FAST!
        </div>
      </button>
    );
  };

  return (
    <div className="w-full h-full max-w-md flex flex-col gap-2.5 p-2 relative">
      {renderZone(2, p2Fill, wins.p2, flipTopPlayer && mode === 'local_2p')}
      {popMsg && (
        <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 z-10 text-center pointer-events-none">
          <span className="px-5 py-2 rounded-2xl bg-amber-300 text-zinc-950 font-display font-black text-2xl border-4 border-zinc-950 shadow-[0_5px_0_#111]">
            {popMsg}
          </span>
        </div>
      )}
      {renderZone(1, p1Fill, wins.p1, false)}
    </div>
  );
};
