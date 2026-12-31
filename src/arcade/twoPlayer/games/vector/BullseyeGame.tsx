import React, { useEffect, useRef, useState } from 'react';
import { TwoPlayerGameProps } from '../../TwoPlayerProps';

const INK = '#232A32';
const MAX_DARTS = 3;
const SECTORS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];

interface LandedDart {
  player: 1 | 2;
  nx: number;
  ny: number;
  label: string;
  age: number;
}

interface DartStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  color: string;
}

function scoreDart(nx: number, ny: number): { pts: number; label: string } {
  const dist = Math.hypot(nx, ny);
  if (dist <= 0.08) return { pts: 50, label: 'BULLSEYE +50!' };
  if (dist <= 0.16) return { pts: 25, label: 'BULL +25!' };
  if (dist > 0.96) return { pts: 0, label: 'MISS!' };

  let ang = Math.atan2(nx, -ny);
  if (ang < 0) ang += Math.PI * 2;
  const idx = Math.floor(((ang + Math.PI / 20) % (Math.PI * 2)) / (Math.PI / 10));
  const base = SECTORS[idx % 20] ?? 20;

  if (dist >= 0.52 && dist <= 0.62) return { pts: base * 3, label: `TRIPLE ${base}! +${base * 3}` };
  if (dist >= 0.86 && dist <= 0.96) return { pts: base * 2, label: `DOUBLE ${base}! +${base * 2}` };
  return { pts: base, label: `+${base}` };
}

/**
 * BULLSEYE — Turn-based bold-ink dartboard duel on a turn-tinted striped wooden wall.
 * 2-tap timing: lock horizontal sweep, lock vertical sweep, zoom-in impact pop!
 */
export const BullseyeGame: React.FC<TwoPlayerGameProps> = ({
  mode,
  difficulty = 'normal',
  flipTopPlayer = false,
  paused = false,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [turn, setTurn] = useState<1 | 2>(1);
  const [phase, setPhase] = useState<'aim_x' | 'aim_y' | 'zoom' | 'done'>('aim_x');
  const [dartsUsed, setDartsUsed] = useState({ p1: 0, p2: 0 });
  const [popText, setPopText] = useState('');
  const pausedRef = useRef(Boolean(paused));
  pausedRef.current = Boolean(paused);

  const stateRef = useRef({
    turn: 1 as 1 | 2,
    phase: 'aim_x' as 'aim_x' | 'aim_y' | 'zoom' | 'done',
    aimX: 0,
    aimY: 0,
    dir: 1,
    p1Score: 0,
    p2Score: 0,
    p1Darts: 0,
    p2Darts: 0,
    zoomTimer: 0,
    smoothZoom: 1,
    focusX: 0,
    focusY: 0,
    lastHitX: 0,
    lastHitY: 0,
    darts: [] as LandedDart[],
    stars: [] as DartStar[],
    botWait: 0.75,
  });

  const cbRef = useRef({ onScoreChange, onGameOver, audio, mode, difficulty });
  cbRef.current = { onScoreChange, onGameOver, audio, mode, difficulty };

  useEffect(() => {
    stateRef.current = {
      turn: 1,
      phase: 'aim_x',
      aimX: 0,
      aimY: 0,
      dir: 1,
      p1Score: 0,
      p2Score: 0,
      p1Darts: 0,
      p2Darts: 0,
      zoomTimer: 0,
      smoothZoom: 1,
      focusX: 0,
      focusY: 0,
      lastHitX: 0,
      lastHitY: 0,
      darts: [],
      stars: [],
      botWait: 0.7,
    };
    setTurn(1);
    setPhase('aim_x');
    setDartsUsed({ p1: 0, p2: 0 });
    setPopText('');
    cbRef.current.onScoreChange(0, 0, 'Dart 1 / 3 · Tap to Lock Aim');
  }, [roundKey]);

  const handleLockTap = () => {
    if (pausedRef.current) return;
    const st = stateRef.current;
    if (st.phase === 'aim_x') {
      st.phase = 'aim_y';
      st.dir = 1;
      setPhase('aim_y');
      cbRef.current.audio.playUiClick();
    } else if (st.phase === 'aim_y') {
      const res = scoreDart(st.aimX, st.aimY);
      st.darts.push({ player: st.turn, nx: st.aimX, ny: st.aimY, label: res.label, age: 0 });
      st.lastHitX = st.aimX;
      st.lastHitY = st.aimY;
      if (st.turn === 1) {
        st.p1Score += res.pts;
        st.p1Darts += 1;
      } else {
        st.p2Score += res.pts;
        st.p2Darts += 1;
      }
      setDartsUsed({ p1: st.p1Darts, p2: st.p2Darts });
      setPopText(res.label);
      cbRef.current.onScoreChange(
        st.p1Score,
        st.p2Score,
        `Darts: ${Math.max(st.p1Darts, st.p2Darts)}/${MAX_DARTS}`,
      );
      if (res.pts >= 30) {
        const wrap = wrapRef.current;
        const W = wrap ? Math.max(300, wrap.clientWidth) : 360;
        const H = wrap ? Math.max(340, wrap.clientHeight) : 480;
        const zoomR = Math.min(W, H) * 0.34 * 1.48;
        const fx = -st.aimX * zoomR * 0.32;
        const fy = -st.aimY * zoomR * 0.32;
        const sx = W * 0.5 + fx + st.aimX * zoomR;
        const sy = H * 0.45 + fy + st.aimY * zoomR;
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2 + Math.random() * 0.25;
          const sp = 80 + Math.random() * 140;
          st.stars.push({
            x: sx,
            y: sy,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp - 24,
            size: 7 + Math.random() * 5,
            life: 0.65 + Math.random() * 0.25,
            color: i % 2 === 0 ? '#FFE135' : '#FFF8C5',
          });
        }
      }
      if (res.pts >= 40) cbRef.current.audio.playGoal();
      else if (res.pts > 0) cbRef.current.audio.playCoin();
      else cbRef.current.audio.playEliminate();

      st.phase = 'zoom';
      st.zoomTimer = 1.4;
      setPhase('zoom');
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || pausedRef.current) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        if (cbRef.current.mode === 'vs_cpu' && stateRef.current.turn === 2) return;
        handleLockTap();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let W = Math.max(300, wrap.clientWidth);
    let H = Math.max(340, wrap.clientHeight);
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      W = Math.max(300, wrap.clientWidth);
      H = Math.max(340, wrap.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    let last = performance.now();
    let raf = 0;

    const drawStar = (x: number, y: number, r: number, color: string) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? r : r * 0.45;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.035, Math.max(0.001, (now - last) / 1000));
      last = now;
      const st = stateRef.current;

      if (!pausedRef.current) {
        for (const d of st.darts) {
          d.age += dt;
        }
        for (let i = st.stars.length - 1; i >= 0; i--) {
          const s = st.stars[i];
          s.life -= dt;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.vy += 180 * dt;
          if (s.life <= 0) st.stars.splice(i, 1);
        }
        const wantZoom = st.phase === 'zoom' ? 1.48 : 1;
        const zoomR = Math.min(W, H) * 0.34 * 1.48;
        const wantFx = st.phase === 'zoom' ? -st.lastHitX * zoomR * 0.32 : 0;
        const wantFy = st.phase === 'zoom' ? -st.lastHitY * zoomR * 0.32 : 0;
        const easeK = Math.min(1, dt * 10);
        st.smoothZoom += (wantZoom - st.smoothZoom) * easeK;
        st.focusX += (wantFx - st.focusX) * easeK;
        st.focusY += (wantFy - st.focusY) * easeK;

        const sweepSpeed = 1.38;
        if (st.phase === 'aim_x') {
          st.aimX += st.dir * sweepSpeed * dt;
          if (st.aimX > 0.92) { st.aimX = 0.92; st.dir = -1; }
          if (st.aimX < -0.92) { st.aimX = -0.92; st.dir = 1; }
          if (cbRef.current.mode === 'vs_cpu' && st.turn === 2) {
            const tol = cbRef.current.difficulty === 'easy' ? 0.36 : cbRef.current.difficulty === 'hard' ? 0.06 : 0.16;
            st.botWait -= dt;
            if (st.botWait <= 0 && Math.abs(st.aimX) < tol) {
              st.botWait = 0.55;
              handleLockTap();
            }
          }
        } else if (st.phase === 'aim_y') {
          st.aimY += st.dir * sweepSpeed * dt;
          if (st.aimY > 0.92) { st.aimY = 0.92; st.dir = -1; }
          if (st.aimY < -0.92) { st.aimY = -0.92; st.dir = 1; }
          if (cbRef.current.mode === 'vs_cpu' && st.turn === 2) {
            const tol = cbRef.current.difficulty === 'easy' ? 0.36 : cbRef.current.difficulty === 'hard' ? 0.06 : 0.16;
            st.botWait -= dt;
            if (st.botWait <= 0 && Math.abs(st.aimY) < tol) {
              handleLockTap();
            }
          }
        } else if (st.phase === 'zoom') {
          st.zoomTimer -= dt;
          if (st.zoomTimer <= 0) {
            if (st.p1Darts >= MAX_DARTS && st.p2Darts >= MAX_DARTS) {
              st.phase = 'done';
              setPhase('done');
              const w: 1 | 2 | 'draw' =
                st.p1Score > st.p2Score ? 1 : st.p2Score > st.p1Score ? 2 : 'draw';
              cbRef.current.audio.playVictory();
              cbRef.current.onGameOver(
                w,
                w === 1
                  ? 'BLUE WINS BULLSEYE!'
                  : w === 2
                    ? cbRef.current.mode === 'vs_cpu'
                      ? 'BOT WINS BULLSEYE!'
                      : 'RED WINS BULLSEYE!'
                    : 'DARTS TIE!',
                st.p1Score,
                st.p2Score,
              );
            } else {
              st.turn = st.turn === 1 ? 2 : 1;
              st.aimX = 0;
              st.aimY = 0;
              st.dir = 1;
              st.botWait = 0.65;
              st.phase = 'aim_x';
              setTurn(st.turn);
              setPopText('');
              setPhase('aim_x');
            }
          }
        }
      }

      // --- RENDER ---
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Striped wooden plank wall backdrop with subtle turn color tint
      const plankW = 54;
      for (let x = 0; x < W; x += plankW) {
        ctx.fillStyle = Math.floor(x / plankW) % 2 === 0 ? '#B57B52' : '#A46C45';
        ctx.fillRect(x, 0, plankW, H);
        ctx.fillStyle = 'rgba(35,42,50,0.16)';
        ctx.fillRect(x + plankW - 2, 0, 2, H);
      }
      ctx.fillStyle = st.turn === 1 ? 'rgba(29, 161, 232, 0.14)' : 'rgba(242, 80, 65, 0.14)';
      ctx.fillRect(0, 0, W, H);

      const cx = W * 0.5 + st.focusX;
      const cy = H * 0.45 + st.focusY;
      const R = Math.min(W, H) * 0.34 * st.smoothZoom;

      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.12, 0, Math.PI * 2);
      ctx.fill();

      for (let i = 0; i < 20; i++) {
        const a0 = -Math.PI * 0.5 - Math.PI / 20 + i * (Math.PI / 10);
        const a1 = a0 + Math.PI / 10;
        const even = i % 2 === 0;

        ctx.fillStyle = even ? '#232A32' : '#F6F1E2';
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, R * 0.96, a0, a1);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = even ? '#F25041' : '#58B847';
        ctx.beginPath();
        ctx.arc(cx, cy, R * 0.96, a0, a1);
        ctx.arc(cx, cy, R * 0.86, a1, a0, true);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = even ? '#F25041' : '#58B847';
        ctx.beginPath();
        ctx.arc(cx, cy, R * 0.62, a0, a1);
        ctx.arc(cx, cy, R * 0.52, a1, a0, true);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a0) * R * 0.96, cy + Math.sin(a0) * R * 0.96);
        ctx.stroke();

        if (st.phase !== 'zoom') {
          const mid = (a0 + a1) * 0.5;
          ctx.font = '700 12px "Fredoka", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText(String(SECTORS[i]), cx + Math.cos(mid) * R * 1.045, cy + Math.sin(mid) * R * 1.045);
        }
      }

      ctx.fillStyle = '#58B847';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#F25041';
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      for (const d of st.darts) {
        const dx = cx + d.nx * R;
        const dy = cy + d.ny * R;
        const col = d.player === 1 ? '#1DA1E8' : '#F25041';
        const quiver = d.age < 0.7 ? Math.sin(d.age * 34) * Math.exp(-d.age * 6) * 4.5 : 0;

        if (d.age < 0.35) {
          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - d.age / 0.35);
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(dx, dy, 8 + d.age * 64, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        ctx.strokeStyle = INK;
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(dx, dy);
        ctx.lineTo(dx + 14 + quiver, dy - 16 + quiver * 0.4);
        ctx.stroke();

        ctx.fillStyle = col;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(dx, dy, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      for (const s of st.stars) {
        ctx.globalAlpha = Math.max(0, Math.min(1, s.life * 1.8));
        drawStar(s.x, s.y, s.size, s.color);
      }
      ctx.globalAlpha = 1;

      if (st.phase === 'aim_x' || st.phase === 'aim_y') {
        const col = st.turn === 1 ? '#1DA1E8' : '#F25041';
        const tx = cx + st.aimX * R;
        const ty = st.phase === 'aim_y' ? cy + st.aimY * R : cy;

        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 4;
        ctx.setLineDash([8, 6]);
        if (st.phase === 'aim_x') {
          ctx.beginPath();
          ctx.moveTo(tx, cy - R * 1.15);
          ctx.lineTo(tx, cy + R * 1.15);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.moveTo(cx - R * 1.15, ty);
          ctx.lineTo(cx + R * 1.15, ty);
          ctx.stroke();
        }
        ctx.setLineDash([]);

        ctx.fillStyle = col;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(tx, ty, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [roundKey]);

  const borderCol = turn === 1 ? '#1DA1E8' : '#F25041';
  const isRotated = mode === 'local_2p' && flipTopPlayer && turn === 2;
  const dartsLeft = Math.max(0, MAX_DARTS - (turn === 1 ? dartsUsed.p1 : dartsUsed.p2));

  return (
    <div
      onPointerDown={() => {
        if (pausedRef.current || phase === 'zoom' || phase === 'done') return;
        if (mode === 'vs_cpu' && turn === 2) return;
        handleLockTap();
      }}
      className="relative w-full h-full overflow-hidden select-none touch-none cursor-pointer"
      style={{ boxShadow: `inset 0 0 0 10px ${borderCol}` }}
    >
      <div
        ref={wrapRef}
        className={`relative w-full h-full transition-transform duration-300 ease-in-out ${
          isRotated ? 'rotate-180' : 'rotate-0'
        }`}
      >
        <canvas ref={canvasRef} className="block w-full h-full" />

        {/* Remaining Darts HUD */}
        <div className="pointer-events-none absolute top-3 right-3 px-3 py-1.5 rounded-2xl bg-white/95 border-[3px] border-[#232A32] shadow-[0_3px_0_#232A32] flex items-center gap-1.5">
          {Array.from({ length: MAX_DARTS }).map((_, idx) => {
            const active = idx < dartsLeft;
            return (
              <span
                key={idx}
                className={`inline-block w-2.5 h-5 rounded-full border-2 border-[#232A32] ${
                  active
                    ? turn === 1
                      ? 'bg-[#1DA1E8]'
                      : 'bg-[#F25041]'
                    : 'bg-slate-200 opacity-45'
                }`}
              />
            );
          })}
        </div>

        {phase !== 'zoom' && phase !== 'done' && (
          <div className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2">
            <div
              key={`${turn}-${phase}`}
              className="animate-turn-dome px-6 py-2 rounded-t-3xl border-[4px] border-b-0 border-[#232A32] font-display font-bold text-white text-xs sm:text-sm uppercase tracking-wide whitespace-nowrap"
              style={{ backgroundColor: borderCol }}
            >
              {mode === 'vs_cpu' && turn === 2
                ? 'BOT THROWING...'
                : phase === 'aim_x'
                  ? `${turn === 1 ? 'BLUE' : 'RED'} · TAP FOR COLUMN`
                  : `${turn === 1 ? 'BLUE' : 'RED'} · TAP TO THROW!`}
            </div>
          </div>
        )}

        {phase === 'zoom' && popText && (
          <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 translate-y-16 sm:translate-y-24 ink-title-lg text-3xl sm:text-4xl animate-stamp-pop whitespace-nowrap">
            {popText}
          </div>
        )}
      </div>
    </div>
  );
};
