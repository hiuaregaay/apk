import React, { useEffect, useRef, useState } from 'react';
import { TwoPlayerGameProps } from '../../TwoPlayerProps';
import { SplitPhoneFrame } from '../../components/SplitPhoneFrame';
import { PhoneJoystick } from '../../components/PhoneJoystick';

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
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [turn, setTurnState] = useState<1 | 2>(1);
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
    setTurnState(1);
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
      setTurnState(turn);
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
            setTurnState(turn);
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
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel={turn === 2 ? 'CPU AIMING...' : 'CPU WAITING'}
      topControls={
        <div className={`w-full text-center px-3 py-1.5 rounded-xl border-2 border-zinc-950 font-display font-bold text-xs ${turn === 2 ? 'bg-[#FF3B30] text-white' : 'bg-slate-800 text-slate-400'}`}>
          {turn === 2 ? 'RED TURN · PULL BACK & RELEASE' : 'WAIT FOR BLUE...'}
        </div>
      }
      bottomControls={
        <div className={`w-full text-center px-3 py-1.5 rounded-xl border-2 border-zinc-950 font-display font-bold text-xs ${turn === 1 ? 'bg-[#29B6F6] text-zinc-950' : 'bg-slate-800 text-slate-400'}`}>
          {turn === 1 ? `BLUE TURN · ${turnText}` : 'WAIT FOR RED...'}
        </div>
      }
      centerContent={
        <div className="w-full h-full flex items-center justify-center">
          <canvas ref={canvasRef} width={480} height={680} className="max-h-full max-w-full aspect-[480/680] rounded-2xl touch-none border-[3px] border-zinc-950 shadow-[0_6px_0_#111]" />
        </div>
      }
    />
  );
};

// ==================== 12. VOLLEYBALL 2P (Vertical Portrait Top/Bottom Beach Court!) ====================
export const Volleyball2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const p1Joy = useRef({ dx: 0, dy: 0 });
  const p2Joy = useRef({ dx: 0, dy: 0 });
  const p1SpikeRef = useRef(false);
  const p2SpikeRef = useRef(false);
  const WIN = 5;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const W = 480;
    const H = 680;
    const NET_Y = H / 2;
    const PR = 30;
    const BR = 18;

    let p1 = { x: W / 2, y: H - 115, vx: 0, vy: 0, cd: 0, swing: 0 };
    let p2 = { x: W / 2, y: 115, vx: 0, vy: 0, cd: 0, swing: 0 };
    let ball = { x: W / 2, y: H * 0.72, z: 95, vx: 0, vy: 0, vz: 0 };
    let servePause = 0.8;
    let scores = { p1: 0, p2: 0 };
    let sparks: Spark[] = [];
    let shake = 0;
    let banner = 'SERVE!';
    let bannerTimer = 0.8;
    let finished = false;
    let raf = 0;
    let last = performance.now();
    const pointers = new Map<number, { side: 1 | 2; x: number; y: number }>();

    const serve = (side: 1 | 2) => {
      p1.x = W / 2; p1.y = H - 120; p1.vx = 0; p1.vy = 0;
      p2.x = W / 2; p2.y = 120; p2.vx = 0; p2.vy = 0;
      ball = {
        x: W / 2 + (Math.random() - 0.5) * 60,
        y: side === 1 ? H - 185 : 185,
        z: 110,
        vx: (Math.random() - 0.5) * 55,
        vy: side === 1 ? -190 : 190,
        vz: 240,
      };
      servePause = 0.65;
    };
    onScoreChange(0, 0, `First to ${WIN} Points`);

    const toGame = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
    };
    const onDown = (e: PointerEvent) => {
      const pt = toGame(e);
      const side: 1 | 2 = pt.y >= NET_Y ? 1 : 2;
      if (side === 2 && mode === 'vs_cpu') return;
      pointers.set(e.pointerId, { side, x: pt.x, y: pt.y });
      canvas.setPointerCapture?.(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      const info = pointers.get(e.pointerId);
      if (!info) return;
      const pt = toGame(e);
      info.x = pt.x; info.y = pt.y;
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
        // Movement: Joystick OR direct touch drag in player's half
        const movePl = (pl: typeof p1, joy: { dx: number; dy: number }, side: 1 | 2) => {
          if (pl.cd > 0) pl.cd -= dt;
          if (pl.swing > 0) pl.swing -= dt;
          let tx: number | null = null;
          let ty: number | null = null;
          for (const info of pointers.values()) {
            if (info.side === side) { tx = info.x; ty = info.y; break; }
          }
          if (Math.hypot(joy.dx, joy.dy) > 0.08) {
            pl.vx = joy.dx * 360;
            pl.vy = joy.dy * 340;
          } else if (tx !== null && ty !== null) {
            pl.vx = Math.max(-440, Math.min(440, (tx - pl.x) * 10));
            pl.vy = Math.max(-440, Math.min(440, (ty - pl.y) * 10));
          } else if (side === 2 && mode === 'vs_cpu') {
            const targetX = ball.y < NET_Y + 60 ? ball.x : W / 2;
            const targetY = ball.y < NET_Y + 40 ? Math.max(60, Math.min(NET_Y - PR - 14, ball.y - 10)) : 120;
            pl.vx = Math.max(-290, Math.min(290, (targetX - pl.x) * 6.5));
            pl.vy = Math.max(-260, Math.min(260, (targetY - pl.y) * 6.5));
            if (Math.hypot(ball.x - pl.x, ball.y - pl.y) < 76 && ball.z < 120 && pl.cd <= 0) {
              p2SpikeRef.current = true;
            }
          } else {
            pl.vx *= 0.8;
            pl.vy *= 0.8;
          }
          pl.x = Math.max(PR + 16, Math.min(W - PR - 16, pl.x + pl.vx * dt));
          if (side === 1) pl.y = Math.max(NET_Y + PR + 14, Math.min(H - PR - 22, pl.y + pl.vy * dt));
          else pl.y = Math.max(PR + 22, Math.min(NET_Y - PR - 14, pl.y + pl.vy * dt));
        };
        movePl(p1, p1Joy.current, 1);
        movePl(p2, p2Joy.current, 2);

        if (p1SpikeRef.current && p1.cd <= 0) { p1.swing = 0.2; p1.cd = 0.35; p1SpikeRef.current = false; }
        if (p2SpikeRef.current && p2.cd <= 0) { p2.swing = 0.2; p2.cd = 0.35; p2SpikeRef.current = false; }

        if (servePause > 0) servePause -= dt;
        else {
          ball.vz -= 430 * dt;
          ball.x += ball.vx * dt;
          ball.y += ball.vy * dt;
          ball.z += ball.vz * dt;
        }
        if (ball.x < BR + 16) { ball.x = BR + 16; ball.vx = Math.abs(ball.vx) * 0.88; }
        if (ball.x > W - BR - 16) { ball.x = W - BR - 16; ball.vx = -Math.abs(ball.vx) * 0.88; }
        if (ball.y < BR + 16) { ball.y = BR + 16; ball.vy = Math.abs(ball.vy) * 0.72; }
        if (ball.y > H - BR - 16) { ball.y = H - BR - 16; ball.vy = -Math.abs(ball.vy) * 0.72; }

        // Check net collision if ball too low
        if (Math.abs(ball.y - NET_Y) < 12 && ball.z < 52) {
          ball.vy = ball.y < NET_Y ? -Math.abs(ball.vy) * 0.72 : Math.abs(ball.vy) * 0.72;
          ball.y = ball.y < NET_Y ? NET_Y - 13 : NET_Y + 13;
          audio.playWoodTap();
        }

        // Player volley / spike hit
        for (const [pl, side] of [[p1, 1], [p2, 2]] as const) {
          const hitR = pl.swing > 0 ? PR + BR + 26 : PR + BR + 8;
          const d = Math.hypot(ball.x - pl.x, ball.y - pl.y);
          if (d < hitR && ball.z < 125 && ((side === 1 && ball.vy > -180) || (side === 2 && ball.vy < 180))) {
            const isSpike = pl.swing > 0;
            const dir = side === 1 ? -1 : 1;
            const steerX = (ball.x - pl.x) * 4.5 + pl.vx * 0.36;
            ball.vx = Math.max(-280, Math.min(280, steerX));
            ball.vy = dir * (isSpike ? 390 : 265);
            ball.vz = isSpike ? 175 : 275;
            addSparks(sparks, ball.x, ball.y, isSpike ? YELLOW : '#FFFFFF', isSpike ? 14 : 7, 200);
            audio.playPaddleHit();
            if (isSpike) { shake = 7; banner = 'SPIKE!'; bannerTimer = 0.45; }
          }
        }

        // Ground bounce scores point!
        if (ball.z <= 0) {
          const scorer: 1 | 2 = ball.y < NET_Y ? 1 : 2;
          if (scorer === 1) scores.p1++; else scores.p2++;
          shake = 9;
          banner = scorer === 1 ? 'BLUE POINT!' : mode === 'vs_cpu' ? 'CPU POINT!' : 'RED POINT!';
          bannerTimer = 0.9;
          addSparks(sparks, ball.x, ball.y, scorer === 1 ? BLUE : RED, 18, 240);
          audio.playGoal();
          onScoreChange(scores.p1, scores.p2, `First to ${WIN} Points`);
          if (scores.p1 >= WIN || scores.p2 >= WIN) {
            finished = true;
            audio.playVictory();
            onGameOver(
              scores.p1 >= WIN ? 1 : 2,
              scores.p1 >= WIN ? 'Blue Wins Volleyball!' : mode === 'vs_cpu' ? 'CPU Wins Volleyball!' : 'Red Wins Volleyball!',
              scores.p1,
              scores.p2,
            );
          } else serve(scorer);
        }
      }

      // Render top-down beach volleyball court
      ctx.save();
      if (shake > 0.4) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      ctx.fillStyle = '#0284C7'; ctx.fillRect(0, 0, W, H);
      // Warm sand court
      ctx.fillStyle = '#FCD34D';
      ctx.strokeStyle = INK; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.roundRect(14, 14, W - 28, H - 28, 22); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(245, 158, 11, 0.28)';
      ctx.fillRect(16, 16, W - 32, NET_Y - 16);
      // Boundary lines
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 5;
      ctx.strokeRect(26, 26, W - 52, H - 52);

      // Center Net
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(18, NET_Y + 4, W - 36, 10);
      ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = INK; ctx.lineWidth = 4;
      ctx.fillRect(12, NET_Y - 5, W - 24, 10);
      ctx.strokeRect(12, NET_Y - 5, W - 24, 10);
      for (let nx = 26; nx < W - 26; nx += 24) {
        ctx.strokeStyle = '#1E293B'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(nx, NET_Y - 5); ctx.lineTo(nx, NET_Y + 5); ctx.stroke();
      }

      const drawPlayer = (pl: typeof p1, col: string, dk: string, lookY: number) => {
        if (pl.swing > 0) {
          ctx.strokeStyle = YELLOW; ctx.lineWidth = 6;
          ctx.beginPath(); ctx.arc(pl.x, pl.y, PR + 14, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath(); ctx.arc(pl.x + 2, pl.y + 5, PR, 0, Math.PI * 2); ctx.fill();
        const g = ctx.createRadialGradient(pl.x - 8, pl.y - 8, 3, pl.x, pl.y, PR);
        g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.26, col); g.addColorStop(1, dk);
        ctx.fillStyle = g; ctx.strokeStyle = INK; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(pl.x, pl.y, PR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(pl.x - 8, pl.y + lookY * 7, 6, 0, Math.PI * 2); ctx.arc(pl.x + 8, pl.y + lookY * 7, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = INK;
        ctx.beginPath(); ctx.arc(pl.x - 8, pl.y + lookY * 9, 2.8, 0, Math.PI * 2); ctx.arc(pl.x + 8, pl.y + lookY * 9, 2.8, 0, Math.PI * 2); ctx.fill();
      };
      drawPlayer(p1, BLUE, BLUE_DK, -1);
      drawPlayer(p2, RED, RED_DK, 1);

      // Ball landing shadow + height-scaled volleyball
      const hScale = 1 + Math.max(0, ball.z) / 220;
      const shS = Math.max(0.4, 1 - ball.z / 290);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.ellipse(ball.x, ball.y + 4, BR * shS, BR * 0.72 * shS, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(ball.x, ball.y, BR + 6, 0, Math.PI * 2); ctx.stroke();

      ctx.save();
      ctx.translate(ball.x, ball.y - ball.z * 0.34);
      ctx.scale(hScale, hScale);
      ctx.rotate(now * 0.004);
      ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(0, 0, BR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#F59E0B'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, BR - 4, 0, Math.PI * 0.65); ctx.stroke();
      ctx.strokeStyle = BLUE;
      ctx.beginPath(); ctx.arc(0, 0, BR - 4, Math.PI, Math.PI * 1.65); ctx.stroke();
      ctx.restore();

      tickAndDrawSparks(ctx, sparks, dt);
      if (bannerTimer > 0) {
        ctx.font = '900 40px Fredoka, sans-serif'; ctx.textAlign = 'center';
        ctx.fillStyle = INK; ctx.fillText(banner, W / 2 + 3, NET_Y + 4);
        ctx.fillStyle = YELLOW; ctx.fillText(banner, W / 2, NET_Y + 1);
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
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU OPPONENT · BEACH VOLLEY"
      topControls={
        <>
          <PhoneJoystick color="#FF3B30" label="P2 Move" invertForFlip={flipTopPlayer} onChange={(dx, dy) => { p2Joy.current = { dx, dy }; }} />
          <button
            type="button"
            onPointerDown={(e) => { e.preventDefault(); p2SpikeRef.current = true; }}
            className="min-w-[96px] py-3.5 px-5 rounded-xl bg-[#FF3B30] text-white border-[3px] border-zinc-950 font-display font-bold text-sm shadow-[0_4px_0_#111] active:translate-y-0.5 touch-none cursor-pointer"
          >
            SPIKE!
          </button>
        </>
      }
      bottomControls={
        <>
          <PhoneJoystick color="#29B6F6" label="P1 Move" onChange={(dx, dy) => { p1Joy.current = { dx, dy }; }} />
          <button
            type="button"
            onPointerDown={(e) => { e.preventDefault(); p1SpikeRef.current = true; }}
            className="min-w-[96px] py-3.5 px-5 rounded-xl bg-[#29B6F6] text-zinc-950 border-[3px] border-zinc-950 font-display font-bold text-sm shadow-[0_4px_0_#111] active:translate-y-0.5 touch-none cursor-pointer"
          >
            SPIKE!
          </button>
        </>
      }
      centerContent={
        <div className="w-full h-full flex items-center justify-center">
          <canvas ref={canvasRef} width={480} height={680} className="max-h-full max-w-full aspect-[480/680] rounded-2xl touch-none border-[3px] border-zinc-950 shadow-[0_6px_0_#111]" />
        </div>
      }
    />
  );
};

// ==================== 13. CARROM 2P (Baseline Slide + Keep Turn on Score!) ====================
export const Carrom2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [status, setStatus] = useState('P1 SLIDE & FLICK STRIKER');
  const [turnUi, setTurnUi] = useState<1 | 2>(1);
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
    setTurnUi(1);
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
              setTurnUi(turn);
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

  const renderSlider = (who: 1 | 2) => (
    <div className={`w-full flex items-center gap-2 px-3 py-1.5 rounded-xl border-2 border-zinc-950 ${turnUi === who ? (who === 1 ? 'bg-sky-900/90' : 'bg-rose-900/90') : 'bg-slate-800/80 opacity-60'}`}>
      <span className="text-[10px] font-mono font-bold text-amber-300 shrink-0">
        {who === 1 ? 'P1 AIM' : 'P2 AIM'}
      </span>
      <input
        type="range"
        min={0}
        max={100}
        value={slideX}
        disabled={turnUi !== who}
        onChange={(e) => {
          if (movingRef.current || turnRef.current !== who || (mode === 'vs_cpu' && who === 2)) return;
          const v = Number(e.target.value);
          setSlideX(v);
          slideRef.current = v / 100;
        }}
        className="w-full accent-amber-400 cursor-pointer"
      />
    </div>
  );

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel={turnUi === 2 ? 'CPU AIMING...' : status}
      topControls={renderSlider(2)}
      bottomControls={renderSlider(1)}
      centerContent={
        <div className="w-full h-full flex flex-col items-center justify-center gap-1">
          <span className="px-3 py-0.5 rounded-lg bg-amber-300 text-zinc-950 font-display font-bold text-[11px] border-2 border-zinc-950">
            {status}
          </span>
          <canvas ref={canvasRef} width={520} height={520} className="max-h-[90%] max-w-full aspect-square rounded-2xl touch-none border-[3px] border-zinc-950 shadow-[0_6px_0_#111]" />
        </div>
      }
    />
  );
};

// ==================== 14. ARCHERY 2P (Vertical Portrait Gallery — Top/Bottom Split Controls!) ====================
export const Archery2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fireRef = useRef<(who: 1 | 2) => void>(() => {});
  const [status, setStatus] = useState('P1: TAP TO LOOSE ARROW!');
  const [turnUi, setTurnUi] = useState<1 | 2>(1);
  const SHOTS = 5;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const W = 480;
    const H = 660;
    const TARGET_Y = 128;
    const TARGET_R = 76;

    let aimX = W / 2;
    let aimDir = 1;
    let targetX = W / 2;
    let turn: 1 | 2 = 1;
    let shots = { p1: 0, p2: 0 };
    let scores = { p1: 0, p2: 0 };
    let flying: { x: number; y: number; vy: number; who: 1 | 2 } | null = null;
    const stuck: { dx: number; who: 1 | 2; pts: number }[] = [];
    let sparks: Spark[] = [];
    let popText: { text: string; color: string; life: number } | null = null;
    let finished = false;
    let raf = 0;
    let last = performance.now();
    let cpuWait = 0.7;

    onScoreChange(0, 0, `${SHOTS} Arrows Each`);
    setTurnUi(1);
    setStatus('P1: FIRE!');

    const loose = (who: 1 | 2) => {
      if (finished || flying || turn !== who) return;
      audio.playDash();
      flying = { x: aimX, y: H - 108, vy: -860, who };
    };
    fireRef.current = loose;

    const onDown = () => {
      if (turn === 1 || (turn === 2 && mode === 'local_2p')) loose(turn);
    };
    canvas.addEventListener('pointerdown', onDown);

    const loop = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      targetX = W / 2 + Math.sin(now * 0.0022) * 126;
      if (popText) { popText.life -= dt; if (popText.life <= 0) popText = null; }

      if (!flying && !finished) {
        aimX += aimDir * dt * 290;
        if (aimX > W - 62) { aimX = W - 62; aimDir = -1; }
        if (aimX < 62) { aimX = 62; aimDir = 1; }
        if (mode === 'vs_cpu' && turn === 2) {
          cpuWait -= dt;
          if (cpuWait <= 0 && Math.abs(aimX - targetX) < 38) {
            cpuWait = 0.7;
            loose(2);
          }
        }
      }

      if (flying) {
        flying.y += flying.vy * dt;
        if (flying.y <= TARGET_Y + 12) {
          const dx = flying.x - targetX;
          const dist = Math.abs(dx);
          const pts = dist < 15 ? 10 : dist < 34 ? 7 : dist < 56 ? 4 : dist < TARGET_R ? 2 : 0;
          if (pts > 0) {
            stuck.push({ dx, who: flying.who, pts });
            addSparks(sparks, flying.x, TARGET_Y, pts === 10 ? YELLOW : '#FFFFFF', pts === 10 ? 20 : 10, 220);
            audio.playDartStick(pts === 10);
          } else {
            audio.playWoodTap();
          }
          popText = {
            text: pts === 10 ? 'BULLSEYE! +10' : pts >= 7 ? `GREAT! +${pts}` : pts > 0 ? `+${pts}` : 'MISS!',
            color: pts === 10 ? YELLOW : pts > 0 ? GREEN : RED,
            life: 0.95,
          };
          if (flying.who === 1) { scores.p1 += pts; shots.p1++; }
          else { scores.p2 += pts; shots.p2++; }
          onScoreChange(scores.p1, scores.p2, `${SHOTS} Arrows Each`);
          flying = null;

          if (shots.p1 >= SHOTS && shots.p2 >= SHOTS) {
            finished = true;
            audio.playVictory();
            const w = scores.p1 > scores.p2 ? 1 : scores.p2 > scores.p1 ? 2 : 'draw';
            onGameOver(w, w === 1 ? 'Blue Wins Archery!' : w === 2 ? (mode === 'vs_cpu' ? 'CPU Wins Archery!' : 'Red Wins Archery!') : 'Archery Draw!', scores.p1, scores.p2);
          } else {
            turn = turn === 1 ? 2 : 1;
            setTurnUi(turn);
            setStatus(turn === 1 ? `P1 ARROW ${shots.p1 + 1}/${SHOTS}` : mode === 'vs_cpu' ? 'CPU AIMING...' : `P2 ARROW ${shots.p2 + 1}/${SHOTS}`);
          }
        }
      }

      // Render Vertical Archery Range
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#0284C7'); bg.addColorStop(0.28, '#38BDF8'); bg.addColorStop(0.32, '#22C55E'); bg.addColorStop(1, '#16A34A');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

      // Distance lane stripes
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      for (let ly = 210; ly < H - 80; ly += 80) ctx.fillRect(0, ly, W, 38);

      // Target rail
      ctx.strokeStyle = '#78350F'; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(28, TARGET_Y); ctx.lineTo(W - 28, TARGET_Y); ctx.stroke();

      // Target Rings (front-facing vertical target!)
      const rings: [number, string][] = [[TARGET_R, '#FFFFFF'], [56, '#38BDF8'], [36, '#EF4444'], [16, '#FACC15']];
      for (const [rr, col] of rings) {
        ctx.fillStyle = col; ctx.strokeStyle = INK; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(targetX, TARGET_Y, rr, 24, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }

      // Stuck arrows
      for (const s of stuck) {
        const ax = targetX + s.dx;
        const ay = TARGET_Y + 8;
        ctx.strokeStyle = '#78350F'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax, ay + 48); ctx.stroke();
        ctx.fillStyle = s.who === 1 ? BLUE : RED;
        ctx.beginPath(); ctx.moveTo(ax, ay + 48); ctx.lineTo(ax - 7, ay + 62); ctx.lineTo(ax + 7, ay + 62); ctx.closePath(); ctx.fill();
      }

      // Aim line + Bow at bottom
      ctx.save(); ctx.translate(aimX, H - 72);
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 3; ctx.setLineDash([8, 8]);
      ctx.beginPath(); ctx.moveTo(0, -40); ctx.lineTo(0, -(H - TARGET_Y - 102)); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = '#78350F'; ctx.lineWidth = 9;
      ctx.beginPath(); ctx.arc(0, 16, 52, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(-48, 4); ctx.lineTo(48, 4); ctx.stroke();
      ctx.fillStyle = turn === 1 ? BLUE : RED; ctx.strokeStyle = INK; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(-14, -22, 28, 36, 8); ctx.fill(); ctx.stroke();
      ctx.restore();

      if (flying) {
        ctx.strokeStyle = '#78350F'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(flying.x, flying.y); ctx.lineTo(flying.x, flying.y + 52); ctx.stroke();
        ctx.fillStyle = flying.who === 1 ? BLUE : RED;
        ctx.beginPath(); ctx.moveTo(flying.x, flying.y + 52); ctx.lineTo(flying.x - 8, flying.y + 68); ctx.lineTo(flying.x + 8, flying.y + 68); ctx.closePath(); ctx.fill();
      }

      tickAndDrawSparks(ctx, sparks, dt);
      if (popText) {
        ctx.font = '900 40px Fredoka, sans-serif'; ctx.textAlign = 'center';
        ctx.fillStyle = INK; ctx.fillText(popText.text, W / 2 + 3, H * 0.45 + 3);
        ctx.fillStyle = popText.color; ctx.fillText(popText.text, W / 2, H * 0.45);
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
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel={turnUi === 2 ? 'CPU AIMING...' : status}
      topControls={
        <button
          type="button"
          disabled={turnUi !== 2}
          onPointerDown={(e) => { e.preventDefault(); fireRef.current(2); }}
          className={`w-full py-3 rounded-xl font-display font-bold text-base border-[3px] border-zinc-950 shadow-[0_4px_0_#111] touch-none cursor-pointer ${turnUi === 2 ? 'bg-[#FF3B30] text-white active:translate-y-0.5' : 'bg-slate-700 text-slate-400 opacity-50'}`}
        >
          {turnUi === 2 ? `RED SHOOT! (${status})` : 'WAIT FOR BLUE...'}
        </button>
      }
      bottomControls={
        <button
          type="button"
          disabled={turnUi !== 1}
          onPointerDown={(e) => { e.preventDefault(); fireRef.current(1); }}
          className={`w-full py-3 rounded-xl font-display font-bold text-base border-[3px] border-zinc-950 shadow-[0_4px_0_#111] touch-none cursor-pointer ${turnUi === 1 ? 'bg-[#29B6F6] text-zinc-950 active:translate-y-0.5' : 'bg-slate-700 text-slate-400 opacity-50'}`}
        >
          {turnUi === 1 ? `BLUE SHOOT! (${status})` : 'WAIT FOR RED...'}
        </button>
      }
      centerContent={
        <div className="w-full h-full flex items-center justify-center">
          <canvas ref={canvasRef} width={480} height={660} className="max-h-full max-w-full aspect-[480/660] rounded-2xl touch-none border-[3px] border-zinc-950 shadow-[0_6px_0_#111] cursor-crosshair" />
        </div>
      }
    />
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
