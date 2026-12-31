import React, { useEffect, useRef, useState } from 'react';
import { TwoPlayerGameProps } from '../../TwoPlayerProps';

const INK = '#232A32';
const MATCH_SECONDS = 30;

interface TargetItem {
  row: number; // 0 = high (small, +2), 1 = mid (med, +1), 2 = low (big, +1)
  x: number;
  y: number;
  r: number;
  vx: number;
  pts: number;
  alive: boolean;
  respawn: number;
  spawnPop: number;
}

interface HitStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  col: string;
  life: number;
}

/**
 * POP RANGE — Bright sky shooting gallery with framing forest trees, swaying ropes,
 * sliding targets, star hit bursts, and auto-sweeping red/blue crosshairs!
 */
export const PopRangeGame: React.FC<TwoPlayerGameProps> = ({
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
  const holdRef = useRef({ p1: false, p2: false });
  const touchMapRef = useRef<Map<number, 1 | 2>>(new Map());
  const [p1Down, setP1Down] = useState(false);
  const [p2Down, setP2Down] = useState(false);
  const pausedRef = useRef(Boolean(paused));
  pausedRef.current = Boolean(paused);

  const cbRef = useRef({ onScoreChange, onGameOver, audio, mode, difficulty });
  cbRef.current = { onScoreChange, onGameOver, audio, mode, difficulty };

  const syncHold = () => {
    let p1 = false;
    let p2 = false;
    touchMapRef.current.forEach((p) => {
      if (p === 1) p1 = true;
      else p2 = true;
    });
    holdRef.current = { p1, p2 };
    setP1Down(p1);
    setP2Down(p2);
  };

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (pausedRef.current) return;
      if (e.code === 'Space' || e.code === 'KeyW') { e.preventDefault(); holdRef.current.p1 = true; setP1Down(true); }
      if (e.code === 'ArrowUp') { e.preventDefault(); holdRef.current.p2 = true; setP2Down(true); }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'KeyW') { holdRef.current.p1 = false; setP1Down(false); }
      if (e.code === 'ArrowUp') { holdRef.current.p2 = false; setP2Down(false); }
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, []);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let W = Math.max(300, wrap.clientWidth);
    let H = Math.max(320, wrap.clientHeight);
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      W = Math.max(300, wrap.clientWidth);
      H = Math.max(320, wrap.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const targets: TargetItem[] = [
      { row: 0, x: W * 0.25, y: H * 0.26, r: 22, vx: 135, pts: 2, alive: true, respawn: 0, spawnPop: 1 },
      { row: 0, x: W * 0.72, y: H * 0.26, r: 22, vx: 135, pts: 2, alive: true, respawn: 0, spawnPop: 1 },
      { row: 1, x: W * 0.4, y: H * 0.46, r: 30, vx: -95, pts: 1, alive: true, respawn: 0, spawnPop: 1 },
      { row: 1, x: W * 0.85, y: H * 0.46, r: 30, vx: -95, pts: 1, alive: true, respawn: 0, spawnPop: 1 },
      { row: 2, x: W * 0.18, y: H * 0.66, r: 36, vx: 80, pts: 1, alive: true, respawn: 0, spawnPop: 1 },
      { row: 2, x: W * 0.62, y: H * 0.66, r: 36, vx: 80, pts: 1, alive: true, respawn: 0, spawnPop: 1 },
    ];

    const ropeSway = [0, 0, 0];
    const ropeVel = [0, 0, 0];
    const c1 = { x: W * 0.35, y: H * 0.78, dir: 1, prevHold: false, score: 0, flash: 0, recoil: 1, trail: [] as { x: number; y: number }[] };
    const c2 = { x: W * 0.65, y: H * 0.78, dir: -1, prevHold: false, score: 0, flash: 0, recoil: 1, trail: [] as { x: number; y: number }[] };
    const pops: { x: number; y: number; txt: string; col: string; life: number }[] = [];
    const stars: HitStar[] = [];
    let timeLeft = MATCH_SECONDS;
    let elapsed = 0;
    let ended = false;
    let disposed = false;
    let botHold = false;
    let botTimer = 0.5;

    cbRef.current.onScoreChange(0, 0, `${MATCH_SECONDS}s Shootout`);

    const spawnHitStars = (x: number, y: number, col: string) => {
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + Math.random() * 0.3;
        const sp = 75 + Math.random() * 130;
        stars.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 25,
          size: 6 + Math.random() * 5,
          col: i % 2 === 0 ? '#FFE135' : col,
          life: 0.45 + Math.random() * 0.2,
        });
      }
    };

    const shootAt = (c: typeof c1, isP1: boolean) => {
      c.flash = 0.2;
      c.recoil = 1.38;
      let hit = false;
      for (const t of targets) {
        if (t.alive && Math.hypot(c.x - t.x, c.y - t.y) <= t.r + 16) {
          t.alive = false;
          t.respawn = 1.1;
          ropeVel[t.row] += 220;
          c.score += t.pts;
          hit = true;
          const col = isP1 ? '#1DA1E8' : '#F25041';
          pops.push({ x: t.x, y: t.y, txt: `+${t.pts}`, col, life: 0.7 });
          spawnHitStars(t.x, t.y, col);
          cbRef.current.audio.playCoin();
          cbRef.current.onScoreChange(c1.score, c2.score, `${Math.ceil(timeLeft)}s left`);
          break;
        }
      }
      if (!hit) cbRef.current.audio.playWoodTap();
    };

    const drawTarget = (t: TargetItem) => {
      if (!t.alive) return;
      const pop = t.spawnPop < 1 ? Math.sin(t.spawnPop * Math.PI * 0.75) * 1.14 : 1;
      const s = Math.max(0.15, Math.min(1.12, pop));
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.scale(s, s);
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(-t.r, -t.r, t.r * 2, t.r * 2, 8);
      ctx.fill();
      ctx.stroke();

      const col = t.row === 0 ? '#1DA1E8' : '#F25041';
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(0, 0, t.r * 0.74, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 0, t.r * 0.48, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(0, 0, t.r * 0.24, 0, Math.PI * 2);
      ctx.fill();

      if (t.pts === 2) {
        ctx.font = '700 11px "Fredoka", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = INK;
        ctx.fillText('+2', 0, -t.r - 6);
      }
      ctx.restore();
    };

    const drawCrosshair = (c: typeof c1, color: string) => {
      for (let i = 0; i < c.trail.length; i++) {
        const pt = c.trail[i];
        ctx.save();
        ctx.globalAlpha = ((i + 1) / c.trail.length) * 0.25;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 4 + (i / c.trail.length) * 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.save();
      ctx.translate(c.x, c.y);
      const s = c.recoil;
      ctx.scale(s, s);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.moveTo(-30, 0); ctx.lineTo(30, 0);
      ctx.moveTo(0, -30); ctx.lineTo(0, 30);
      ctx.stroke();

      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.moveTo(-30, 0); ctx.lineTo(30, 0);
      ctx.moveTo(0, -30); ctx.lineTo(0, 30);
      ctx.stroke();
      ctx.restore();
    };

    const drawTree = (x: number, baseY: number, scale: number) => {
      ctx.save();
      ctx.translate(x, baseY);
      ctx.scale(scale, scale);
      ctx.fillStyle = '#8B5A3C';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.fillRect(-10, -56, 20, 62);
      ctx.strokeRect(-10, -56, 20, 62);

      ctx.fillStyle = '#48A63C';
      ctx.beginPath();
      ctx.arc(0, -76, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#5CC74E';
      ctx.beginPath();
      ctx.arc(-8, -86, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const drawStar = (x: number, y: number, r: number, col: string) => {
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
      ctx.fillStyle = col;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };

    let last = performance.now();
    let raf = 0;

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.035, Math.max(0.001, (now - last) / 1000));
      last = now;

      if (!pausedRef.current) {
        elapsed += dt;
        for (let r = 0; r < 3; r++) {
          ropeVel[r] += (-ropeSway[r] * 140 - ropeVel[r] * 10) * dt;
          ropeSway[r] += ropeVel[r] * dt;
        }
        if (!ended) {
          timeLeft -= dt;
          if (timeLeft <= 0) {
            timeLeft = 0;
            ended = true;
            cbRef.current.audio.playVictory();
            const winner: 1 | 2 | 'draw' =
              c1.score > c2.score ? 1 : c2.score > c1.score ? 2 : 'draw';
            setTimeout(() => {
              if (disposed) return;
              cbRef.current.onGameOver(
                winner,
                winner === 1
                  ? 'BLUE WINS POP RANGE!'
                  : winner === 2
                    ? cbRef.current.mode === 'vs_cpu'
                      ? 'BOT WINS POP RANGE!'
                      : 'RED WINS POP RANGE!'
                    : 'SHOOTOUT TIE!',
                c1.score,
                c2.score,
              );
            }, 450);
          }

          for (const t of targets) {
            const ropeDip =
              (ropeSway[t.row] + Math.sin(elapsed * 2.4 + t.row * 1.4) * 2.5) *
              Math.sin((Math.max(0, Math.min(W, t.x)) / Math.max(1, W)) * Math.PI);
            t.y = H * (t.row === 0 ? 0.26 : t.row === 1 ? 0.46 : 0.66) + ropeDip * 0.5;
            if (!t.alive) {
              t.respawn -= dt;
              if (t.respawn <= 0) {
                t.alive = true;
                t.spawnPop = 0;
              }
            } else if (t.spawnPop < 1) {
              t.spawnPop = Math.min(1, t.spawnPop + dt * 4.5);
            }
            t.x += t.vx * dt;
            if (t.vx > 0 && t.x > W + t.r + 20) t.x = -t.r - 20;
            if (t.vx < 0 && t.x < -t.r - 20) t.x = W + t.r + 20;
          }

          const stepCross = (c: typeof c1, held: boolean, isP1: boolean) => {
            if (c.flash > 0) c.flash -= dt;
            c.recoil += (1 - c.recoil) * Math.min(1, dt * 16);
            c.trail.push({ x: c.x, y: c.y });
            if (c.trail.length > 6) c.trail.shift();
            c.x += c.dir * 220 * dt;
            if (c.x < 40) c.dir = 1;
            if (c.x > W - 40) c.dir = -1;
            if (held) {
              c.y = Math.max(H * 0.2, c.y - 360 * dt);
            } else {
              if (c.prevHold) shootAt(c, isP1);
              c.y = Math.min(H * 0.78, c.y + 420 * dt);
            }
            c.prevHold = held;
          };

          if (cbRef.current.mode === 'vs_cpu') {
            const tol = cbRef.current.difficulty === 'easy' ? 48 : cbRef.current.difficulty === 'hard' ? 18 : 30;
            const aligned = targets.find((t) => t.alive && Math.abs(t.x - c2.x) < tol);
            if (aligned) {
              botHold = c2.y > aligned.y + 12;
            } else {
              botTimer -= dt;
              if (botTimer <= 0) {
                botHold = false;
                botTimer = 0.25;
              }
            }
          }

          stepCross(c1, holdRef.current.p1, true);
          stepCross(c2, cbRef.current.mode === 'vs_cpu' ? botHold : holdRef.current.p2, false);
        }

        for (let i = pops.length - 1; i >= 0; i--) {
          pops[i].life -= dt;
          pops[i].y -= 48 * dt;
          if (pops[i].life <= 0) pops.splice(i, 1);
        }
        for (let i = stars.length - 1; i >= 0; i--) {
          const s = stars[i];
          s.life -= dt;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.vy += 190 * dt;
          if (s.life <= 0) stars.splice(i, 1);
        }
      }

      // --- RENDER ---
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#89E1F5';
      ctx.fillRect(0, 0, W, H);

      // Framing trees left & right
      drawTree(22, H * 0.84, 1.05);
      drawTree(W - 22, H * 0.84, 1.05);

      // Canopy trees
      ctx.fillStyle = '#58B847';
      ctx.beginPath();
      ctx.roundRect(-20, -20, W * 0.48, 86, 40);
      ctx.roundRect(W * 0.62, -16, W * 0.44, 72, 34);
      ctx.fill();

      // Lower grass
      ctx.fillStyle = '#58B847';
      ctx.fillRect(0, H * 0.82, W, H * 0.18);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, H * 0.82);
      ctx.lineTo(W, H * 0.82);
      ctx.stroke();

      // 3 swaying & bouncing brown ropes
      [0.26, 0.46, 0.66].forEach((f, r) => {
        const y0 = H * f - 24;
        const dip = ropeSway[r] + Math.sin(elapsed * 2.4 + r * 1.4) * 2.5;
        ctx.strokeStyle = '#9E6239';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(0, y0);
        ctx.quadraticCurveTo(W * 0.5, y0 + dip, W, y0);
        ctx.stroke();
      });

      for (const t of targets) drawTarget(t);
      drawCrosshair(c1, '#1DA1E8');
      drawCrosshair(c2, '#F25041');

      for (const s of stars) {
        ctx.globalAlpha = Math.max(0, s.life * 2);
        drawStar(s.x, s.y, s.size, s.col);
      }
      ctx.globalAlpha = 1;

      ctx.font = '700 22px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 6;
      ctx.strokeText(`${Math.ceil(timeLeft)}s`, W * 0.5, 36);
      ctx.fillStyle = timeLeft <= 5 ? '#F25041' : '#FFFFFF';
      ctx.fillText(`${Math.ceil(timeLeft)}s`, W * 0.5, 36);

      for (const p of pops) {
        ctx.globalAlpha = Math.max(0, p.life * 1.6);
        ctx.font = '700 28px "Fredoka", sans-serif';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 6;
        ctx.strokeText(p.txt, p.x, p.y);
        ctx.fillStyle = p.col;
        ctx.fillText(p.txt, p.x, p.y);
      }
      ctx.globalAlpha = 1;

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [roundKey]);

  const setTouchAim = (pointerId: number, player: 1 | 2, down: boolean) => {
    if (pausedRef.current && down) return;
    if (down) touchMapRef.current.set(pointerId, player);
    else touchMapRef.current.delete(pointerId);
    syncHold();
  };

  const handleZoneDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pausedRef.current) return;
    if (e.target instanceof HTMLElement && e.target.closest('button')) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
    const player: 1 | 2 = mode === 'local_2p' && ny < 0.5 ? 2 : 1;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setTouchAim(e.pointerId, player, true);
  };

  const handleZoneUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!touchMapRef.current.has(e.pointerId)) return;
    setTouchAim(e.pointerId, 1, false);
  };

  return (
    <div
      ref={wrapRef}
      onPointerDown={handleZoneDown}
      onPointerUp={handleZoneUp}
      onPointerCancel={handleZoneUp}
      className="relative w-full h-full overflow-hidden select-none touch-none bg-[#89E1F5]"
    >
      <canvas ref={canvasRef} className="block w-full h-full" />

      <button
        type="button"
        onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); e.currentTarget.setPointerCapture?.(e.pointerId); setTouchAim(e.pointerId, 1, true); }}
        onPointerUp={(e) => setTouchAim(e.pointerId, 1, false)}
        onPointerCancel={(e) => setTouchAim(e.pointerId, 1, false)}
        className={`absolute bottom-3 left-3 sm:bottom-5 sm:left-5 w-24 h-24 rounded-full bg-[#1DA1E8]/90 border-[4.5px] border-[#232A32] shadow-[0_5px_0_#232A32] font-display font-bold text-base text-white cursor-pointer z-20 ${
          p1Down ? 'translate-y-1 brightness-110' : ''
        }`}
      >
        AIM
      </button>

      {mode === 'local_2p' && (
        <button
          type="button"
          onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); e.currentTarget.setPointerCapture?.(e.pointerId); setTouchAim(e.pointerId, 2, true); }}
          onPointerUp={(e) => setTouchAim(e.pointerId, 2, false)}
          onPointerCancel={(e) => setTouchAim(e.pointerId, 2, false)}
          className={`absolute top-3 right-3 sm:top-5 sm:right-5 w-24 h-24 rounded-full bg-[#F25041]/90 border-[4.5px] border-[#232A32] shadow-[0_5px_0_#232A32] font-display font-bold text-base text-white cursor-pointer z-20 ${
            flipTopPlayer ? 'rotate-180 ' : ''
          }${p2Down ? 'translate-y-1 brightness-110' : ''}`}
        >
          AIM
        </button>
      )}
    </div>
  );
};
