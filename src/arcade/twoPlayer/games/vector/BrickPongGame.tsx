import React, { useEffect, useRef } from 'react';
import { TwoPlayerGameProps } from '../../TwoPlayerProps';

const INK = '#151A20';
const WIN_GOALS = 5;

interface Brick {
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  vx: number;
  color: string;
}

interface BallObj {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  trail: { x: number; y: number }[];
}

/**
 * BRICK PONG — Dark #232A32 charcoal vertical pong court with moving pink & steel
 * center bricks and multi-ball bonus bursts on wave clears!
 */
export const BrickPongGame: React.FC<TwoPlayerGameProps> = ({
  mode,
  difficulty = 'normal',
  paused = false,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const inputRef = useRef<{
    p1TargetX: number | null;
    p2TargetX: number | null;
    p1Key: number;
    p2Key: number;
  }>({ p1TargetX: null, p2TargetX: null, p1Key: 0, p2Key: 0 });
  const activePtrs = useRef<Map<number, 1 | 2>>(new Map());
  const pausedRef = useRef(Boolean(paused));
  pausedRef.current = Boolean(paused);

  const cbRef = useRef({ onScoreChange, onGameOver, audio, mode, difficulty });
  cbRef.current = { onScoreChange, onGameOver, audio, mode, difficulty };

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (pausedRef.current) return;
      if (e.code === 'KeyA') inputRef.current.p1Key = -1;
      if (e.code === 'KeyD') inputRef.current.p1Key = 1;
      if (e.code === 'ArrowLeft') inputRef.current.p2Key = -1;
      if (e.code === 'ArrowRight') inputRef.current.p2Key = 1;
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'KeyA' || e.code === 'KeyD') inputRef.current.p1Key = 0;
      if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') inputRef.current.p2Key = 0;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let W = Math.max(300, wrap.clientWidth);
    let H = Math.max(360, wrap.clientHeight);
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      W = Math.max(300, wrap.clientWidth);
      H = Math.max(360, wrap.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const pW = Math.min(130, Math.max(88, W * 0.25));
    const pH = 22;
    let p1X = W * 0.5;
    let p2X = W * 0.5;
    let p1Bounce = 0;
    let p2Bounce = 0;
    let s1 = 0;
    let s2 = 0;
    let ended = false;
    let disposed = false;
    let servePause = 0.7;

    let balls: BallObj[] = [];
    const sparks: { x: number; y: number; vx: number; vy: number; col: string; life: number }[] = [];
    let bricks: Brick[] = [];

    const spawnBricks = () => {
      bricks = [];
      const cols = 4;
      const bw = Math.min(72, (W - 76) / cols);
      const bh = 22;
      const rows = [
        { y: H * 0.42, vx: 70, hp: 1, col: '#EC4899' },
        { y: H * 0.5, vx: -54, hp: 2, col: '#94A3B8' },
        { y: H * 0.58, vx: 70, hp: 1, col: '#EC4899' },
      ];
      rows.forEach((r, ri) => {
        for (let i = 0; i < 3; i++) {
          bricks.push({
            x: 40 + i * (bw + 44) + ri * 14,
            y: r.y - bh * 0.5,
            w: bw,
            h: bh,
            hp: r.hp,
            maxHp: r.hp,
            vx: r.vx,
            color: r.col,
          });
        }
      });
    };

    const spawnBall = (towardPlayer: 1 | 2, xPos = W * 0.5, yPos?: number): BallObj => {
      const ang = (Math.random() - 0.5) * 0.9;
      const sp = 350;
      return {
        x: xPos,
        y: yPos ?? (towardPlayer === 1 ? H * 0.72 : H * 0.28),
        r: 12,
        vx: Math.sin(ang) * sp,
        vy: (towardPlayer === 1 ? 1 : -1) * Math.cos(ang) * sp,
        trail: [],
      };
    };

    const resetRound = (towardPlayer: 1 | 2) => {
      balls = [spawnBall(towardPlayer)];
      servePause = 0.65;
    };

    spawnBricks();
    resetRound(Math.random() < 0.5 ? 1 : 2);
    cbRef.current.onScoreChange(0, 0, `First to ${WIN_GOALS} Goals`);

    const burst = (x: number, y: number, col: string) => {
      for (let i = 0; i < 10; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 80 + Math.random() * 140;
        sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, col, life: 0.45 });
      }
    };

    let last = performance.now();
    let raf = 0;

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.032, Math.max(0.001, (now - last) / 1000));
      last = now;

      const p1Y = H - 46;
      const p2Y = 46;

      if (!pausedRef.current) {
        p1Bounce = Math.max(0, p1Bounce - dt * 5);
        p2Bounce = Math.max(0, p2Bounce - dt * 5);
        if (!ended) {
          if (inputRef.current.p1TargetX !== null) {
            p1X += (inputRef.current.p1TargetX - p1X) * Math.min(1, dt * 18);
          } else if (inputRef.current.p1Key !== 0) {
            p1X += inputRef.current.p1Key * 460 * dt;
          }
          p1X = Math.max(pW * 0.5 + 10, Math.min(W - pW * 0.5 - 10, p1X));

          const leadBall = balls[0];
          if (cbRef.current.mode === 'vs_cpu' && leadBall) {
            const targetBall =
              balls.reduce((best, b) => (b.vy < 0 && b.y < best.y ? b : best), leadBall) || leadBall;
            const maxSp =
              cbRef.current.difficulty === 'easy'
                ? 240
                : cbRef.current.difficulty === 'hard'
                  ? 510
                  : 360;
            const dx = targetBall.x - p2X;
            p2X += Math.sign(dx) * Math.min(Math.abs(dx), maxSp * dt);
          } else if (inputRef.current.p2TargetX !== null) {
            p2X += (inputRef.current.p2TargetX - p2X) * Math.min(1, dt * 18);
          } else if (inputRef.current.p2Key !== 0) {
            p2X += inputRef.current.p2Key * 460 * dt;
          }
          p2X = Math.max(pW * 0.5 + 10, Math.min(W - pW * 0.5 - 10, p2X));

          for (const b of bricks) {
            b.x += b.vx * dt;
            if (b.x < 12) { b.x = 12; b.vx = Math.abs(b.vx); }
            if (b.x + b.w > W - 12) { b.x = W - 12 - b.w; b.vx = -Math.abs(b.vx); }
          }

          if (servePause > 0) {
            servePause -= dt;
          } else {
            for (let bi = balls.length - 1; bi >= 0; bi--) {
              const ball = balls[bi];
              ball.x += ball.vx * dt;
              ball.y += ball.vy * dt;
              ball.trail.push({ x: ball.x, y: ball.y });
              if (ball.trail.length > 12) ball.trail.shift();

              if (ball.x - ball.r < 8) { ball.x = 8 + ball.r; ball.vx = Math.abs(ball.vx); cbRef.current.audio.playWoodTap(); }
              if (ball.x + ball.r > W - 8) { ball.x = W - 8 - ball.r; ball.vx = -Math.abs(ball.vx); cbRef.current.audio.playWoodTap(); }

              if (
                ball.vy > 0 &&
                ball.y + ball.r >= p1Y - pH * 0.5 &&
                ball.y - ball.r <= p1Y + pH * 0.5 &&
                ball.x >= p1X - pW * 0.5 - 6 &&
                ball.x <= p1X + pW * 0.5 + 6
              ) {
                const offset = (ball.x - p1X) / (pW * 0.5);
                const sp = Math.min(640, Math.hypot(ball.vx, ball.vy) * 1.04);
                ball.vx = offset * sp * 0.72;
                ball.vy = -Math.sqrt(Math.max(120 * 120, sp * sp - ball.vx * ball.vx));
                ball.y = p1Y - pH * 0.5 - ball.r - 1;
                p1Bounce = 1;
                cbRef.current.audio.playBounce();
              }

              if (
                ball.vy < 0 &&
                ball.y - ball.r <= p2Y + pH * 0.5 &&
                ball.y + ball.r >= p2Y - pH * 0.5 &&
                ball.x >= p2X - pW * 0.5 - 6 &&
                ball.x <= p2X + pW * 0.5 + 6
              ) {
                const offset = (ball.x - p2X) / (pW * 0.5);
                const sp = Math.min(640, Math.hypot(ball.vx, ball.vy) * 1.04);
                ball.vx = offset * sp * 0.72;
                ball.vy = Math.sqrt(Math.max(120 * 120, sp * sp - ball.vx * ball.vx));
                ball.y = p2Y + pH * 0.5 + ball.r + 1;
                p2Bounce = 1;
                cbRef.current.audio.playBounce();
              }

              for (let i = bricks.length - 1; i >= 0; i--) {
                const b = bricks[i];
                const cx = Math.max(b.x, Math.min(ball.x, b.x + b.w));
                const cy = Math.max(b.y, Math.min(ball.y, b.y + b.h));
                const dx = ball.x - cx;
                const dy = ball.y - cy;
                if (dx * dx + dy * dy < ball.r * ball.r) {
                  if (Math.abs(dx) > Math.abs(dy)) ball.vx = -ball.vx;
                  else ball.vy = -ball.vy;
                  ball.vx *= 1.03;
                  ball.vy *= 1.03;
                  b.hp -= 1;
                  if (b.hp <= 0) {
                    burst(b.x + b.w * 0.5, b.y + b.h * 0.5, b.color);
                    bricks.splice(i, 1);
                    cbRef.current.audio.playCoin();
                  } else {
                    cbRef.current.audio.playWoodTap();
                  }
                  break;
                }
              }

              if (bricks.length === 0) {
                spawnBricks();
                if (balls.length < 2) {
                  balls.push(spawnBall(Math.random() < 0.5 ? 1 : 2, W * 0.5, H * 0.5));
                }
              }

              if (ball.y < -ball.r) {
                s1 += 1;
                balls.splice(bi, 1);
                cbRef.current.audio.playGoal();
                cbRef.current.onScoreChange(s1, s2, `First to ${WIN_GOALS} Goals`);
                if (s1 >= WIN_GOALS) {
                  ended = true;
                  cbRef.current.audio.playVictory();
                  setTimeout(() => {
                    if (!disposed) cbRef.current.onGameOver(1, 'BLUE WINS BRICK PONG!', s1, s2);
                  }, 450);
                  break;
                } else if (balls.length === 0) {
                  resetRound(2);
                }
              } else if (ball.y > H + ball.r) {
                s2 += 1;
                balls.splice(bi, 1);
                cbRef.current.audio.playGoal();
                cbRef.current.onScoreChange(s1, s2, `First to ${WIN_GOALS} Goals`);
                if (s2 >= WIN_GOALS) {
                  ended = true;
                  cbRef.current.audio.playVictory();
                  setTimeout(() => {
                    if (!disposed) {
                      cbRef.current.onGameOver(
                        2,
                        cbRef.current.mode === 'vs_cpu' ? 'BOT WINS BRICK PONG!' : 'RED WINS BRICK PONG!',
                        s1,
                        s2,
                      );
                    }
                  }, 450);
                  break;
                } else if (balls.length === 0) {
                  resetRound(1);
                }
              }
            }
          }
        }

        for (let i = sparks.length - 1; i >= 0; i--) {
          const sp = sparks[i];
          sp.life -= dt;
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          if (sp.life <= 0) sparks.splice(i, 1);
        }
      }

      // --- RENDER DARK CHARCOAL COURT ---
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#232A32';
      ctx.fillRect(0, 0, W, H);

      // Subtle dark-slate center glow
      const glow = ctx.createRadialGradient(W * 0.5, H * 0.5, 20, W * 0.5, H * 0.5, Math.max(W, H) * 0.55);
      glow.addColorStop(0, 'rgba(56, 189, 248, 0.08)');
      glow.addColorStop(1, 'rgba(35, 42, 50, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);

      // Crisp dashed center divider
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.moveTo(0, H * 0.5);
      ctx.lineTo(W, H * 0.5);
      ctx.stroke();
      ctx.setLineDash([]);

      // Moving pink & steel bricks
      for (const b of bricks) {
        ctx.fillStyle = b.hp === 1 && b.maxHp === 2 ? '#CBD5E1' : b.color;
        ctx.strokeStyle = '#0F1419';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(b.x, b.y, b.w, b.h, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.38)';
        ctx.beginPath();
        ctx.roundRect(b.x + 6, b.y + 4, b.w - 12, 5, 2.5);
        ctx.fill();
      }

      const drawPaddle = (x: number, y: number, color: string, bounce: number, dir: 1 | -1) => {
        ctx.save();
        ctx.translate(x, y + bounce * dir * 5);
        ctx.scale(1 + bounce * 0.12, 1 - bounce * 0.18);
        ctx.fillStyle = color;
        ctx.strokeStyle = '#0F1419';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.roundRect(-pW * 0.5, -pH * 0.5, pW, pH, 11);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.roundRect(-pW * 0.36, -pH * 0.28, pW * 0.72, 6, 3);
        ctx.fill();
        ctx.restore();
      };
      drawPaddle(p2X, p2Y, '#F25041', p2Bounce, -1);
      drawPaddle(p1X, p1Y, '#1DA1E8', p1Bounce, 1);

      for (const ball of balls) {
        for (let i = 0; i < ball.trail.length; i++) {
          const t = ball.trail[i];
          const frac = i / ball.trail.length;
          ctx.fillStyle = `rgba(255, 225, 53, ${(frac * 0.48).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(t.x, t.y, ball.r * frac * 0.9, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#0F1419';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      for (const sp of sparks) {
        ctx.globalAlpha = Math.max(0, sp.life * 2.2);
        ctx.fillStyle = sp.col;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      ctx.fillStyle = INK;
      ctx.fillRect(0, 0, 8, H);
      ctx.fillRect(W - 8, 0, 8, H);

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [roundKey]);

  const handlePtrDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pausedRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const isTop = e.clientY - rect.top < rect.height * 0.5;
    if (isTop && mode === 'local_2p') {
      activePtrs.current.set(e.pointerId, 2);
      inputRef.current.p2TargetX = x;
    } else {
      activePtrs.current.set(e.pointerId, 1);
      inputRef.current.p1TargetX = x;
    }
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePtrMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pausedRef.current) return;
    const who = activePtrs.current.get(e.pointerId);
    if (!who) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    if (who === 1) inputRef.current.p1TargetX = x;
    else inputRef.current.p2TargetX = x;
  };

  const handlePtrUp = (e: React.PointerEvent<HTMLDivElement>) => {
    activePtrs.current.delete(e.pointerId);
  };

  return (
    <div
      ref={wrapRef}
      onPointerDown={handlePtrDown}
      onPointerMove={handlePtrMove}
      onPointerUp={handlePtrUp}
      onPointerCancel={handlePtrUp}
      className="relative w-full h-full overflow-hidden select-none touch-none bg-[#232A32] cursor-ew-resize"
    >
      <canvas ref={canvasRef} className="block w-full h-full" />
      <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 text-[10px] font-display font-bold tracking-wider uppercase text-white/55">
        {mode === 'local_2p' ? 'Drag Bottom (Blue) · Drag Top (Red)' : 'Drag Left / Right to Move Paddle'}
      </div>
    </div>
  );
};
