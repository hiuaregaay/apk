import React, { useEffect, useRef, useState } from 'react';
import { TwoPlayerGameProps } from '../../TwoPlayerProps';

const INK = '#232A32';
const WIN_SCORE = 5;

interface CarState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  va: number;
  wheelSpin: number;
  squash: number;
  grounded: boolean;
  jumpCd: number;
  score: number;
  color: string;
  hi: string;
  dir: 1 | -1;
}

interface ImpactMark {
  x: number;
  y: number;
  life: number;
}

const ARENA_THEMES = [
  { sky: '#B699CE', city: '#9E7BB8', rim: '#7C5A98', wave: '#1DA1E8' },
  { sky: '#F8D49B', city: '#E5B472', rim: '#B87C44', wave: '#0EA5E9' },
  { sky: '#8FE0F7', city: '#64C2DD', rim: '#3A94B0', wave: '#0284C7' },
  { sky: '#FCA5A5', city: '#DC7272', rim: '#A34A4A', wave: '#2563EB' },
  { sky: '#A7F3D0', city: '#5EC496', rim: '#378B67', wave: '#0EA5E9' },
];

function getFloorY(arenaIdx: number, x: number, W: number, H: number): number {
  const nx = (x - W * 0.5) / (W * 0.5); // -1..1
  const base = H * 0.72;
  switch (arenaIdx % 5) {
    case 0: // Bowl half-pipe
      return base - Math.pow(nx, 2) * H * 0.22;
    case 1: // Double mogul hills
      return base - Math.sin(nx * Math.PI * 1.5) * H * 0.08 - Math.pow(nx, 4) * H * 0.2;
    case 2: // Center peak jump ramp
      return base - Math.exp(-nx * nx * 6) * H * 0.14 - Math.pow(nx, 2) * H * 0.12;
    case 3: // Raised side ledges
      return base - (Math.abs(nx) > 0.55 ? H * 0.16 : 0) + Math.pow(Math.abs(nx), 2) * H * 0.03;
    default: // Shallow rolling wave
      return base - Math.cos(nx * Math.PI * 2) * H * 0.06 - Math.pow(nx, 2) * H * 0.14;
  }
}

function getFloorSlope(arenaIdx: number, x: number, W: number, H: number): number {
  const eps = 4;
  return (getFloorY(arenaIdx, x + eps, W, H) - getFloorY(arenaIdx, x - eps, W, H)) / (eps * 2);
}

/**
 * BUMPER FLIP — Side-view physics car clash inside bold-ink cutout sunset skyline arenas
 * over an animated wave pit. Bonk your rival's helmet or flip them into the drink!
 */
export const BumperFlipGame: React.FC<TwoPlayerGameProps> = ({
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
  const [p1Btn, setP1Btn] = useState<'l' | 'r' | null>(null);
  const [p2Btn, setP2Btn] = useState<'l' | 'r' | null>(null);
  const inputRef = useRef({ p1L: false, p1R: false, p2L: false, p2R: false });
  const touchMapRef = useRef<Map<number, { player: 1 | 2; side: 'l' | 'r' }>>(new Map());
  const pausedRef = useRef(Boolean(paused));
  pausedRef.current = Boolean(paused);

  const cbRef = useRef({ onScoreChange, onGameOver, audio, mode, difficulty });
  cbRef.current = { onScoreChange, onGameOver, audio, mode, difficulty };

  const syncInputFromTouches = () => {
    let p1L = false;
    let p1R = false;
    let p2L = false;
    let p2R = false;
    touchMapRef.current.forEach((v) => {
      if (v.player === 1) {
        if (v.side === 'l') p1L = true;
        else p1R = true;
      } else {
        if (v.side === 'l') p2L = true;
        else p2R = true;
      }
    });
    inputRef.current = { p1L, p1R, p2L, p2R };
    setP1Btn(p1L ? 'l' : p1R ? 'r' : null);
    setP2Btn(p2L ? 'l' : p2R ? 'r' : null);
  };

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (pausedRef.current) return;
      if (e.code === 'KeyA') { inputRef.current.p1L = true; setP1Btn('l'); }
      if (e.code === 'KeyD') { inputRef.current.p1R = true; setP1Btn('r'); }
      if (e.code === 'ArrowLeft') { e.preventDefault(); inputRef.current.p2L = true; setP2Btn('l'); }
      if (e.code === 'ArrowRight') { e.preventDefault(); inputRef.current.p2R = true; setP2Btn('r'); }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === 'KeyA') { inputRef.current.p1L = false; setP1Btn(null); }
      if (e.code === 'KeyD') { inputRef.current.p1R = false; setP1Btn(null); }
      if (e.code === 'ArrowLeft') { inputRef.current.p2L = false; setP2Btn(null); }
      if (e.code === 'ArrowRight') { inputRef.current.p2R = false; setP2Btn(null); }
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

    let arenaIdx = 0;
    let p1Score = 0;
    let p2Score = 0;
    let banner = '';
    let bannerTimer = 0;
    let pauseTimer = 0;
    let irisOpen = 0; // 0..1 smooth iris wipe on round start/reset
    let elapsed = 0;
    let ended = false;
    let disposed = false;

    const particles: { x: number; y: number; vx: number; vy: number; r: number; c: string; life: number }[] = [];
    const impacts: ImpactMark[] = [];

    const makeCar = (side: 1 | 2): CarState => ({
      x: side === 1 ? W * 0.24 : W * 0.76,
      y: getFloorY(arenaIdx, side === 1 ? W * 0.24 : W * 0.76, W, H) - 34,
      vx: 0,
      vy: 0,
      angle: 0,
      va: 0,
      wheelSpin: 0,
      squash: 1,
      grounded: false,
      jumpCd: 0,
      score: 0,
      color: side === 1 ? '#1DA1E8' : '#F25041',
      hi: side === 1 ? '#7DD3FC' : '#FCA5A5',
      dir: side === 1 ? 1 : -1,
    });

    let c1 = makeCar(1);
    let c2 = makeCar(2);

    const resetRound = (nextArena = true) => {
      if (nextArena) arenaIdx = (arenaIdx + 1) % ARENA_THEMES.length;
      c1 = makeCar(1);
      c2 = makeCar(2);
      pauseTimer = 0.55;
      irisOpen = 0.05;
    };

    const spawnSparks = (x: number, y: number, color: string, n = 16) => {
      impacts.push({ x, y, life: 0.45 });
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 90 + Math.random() * 240;
        particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 80,
          r: 4 + Math.random() * 5,
          c: i % 3 === 0 ? '#FFE135' : color,
          life: 0.45 + Math.random() * 0.25,
        });
      }
    };

    const awardPoint = (winner: 1 | 2, reason: string) => {
      if (pauseTimer > 0 || ended) return;
      if (winner === 1) p1Score += 1;
      else p2Score += 1;
      banner = reason;
      bannerTimer = 1.25;
      pauseTimer = 1.2;
      cbRef.current.audio.playGoal();
      cbRef.current.onScoreChange(p1Score, p2Score, `First to ${WIN_SCORE} Bonks`);

      if (p1Score >= WIN_SCORE || p2Score >= WIN_SCORE) {
        ended = true;
        cbRef.current.audio.playVictory();
        setTimeout(() => {
          if (disposed) return;
          cbRef.current.onGameOver(
            p1Score > p2Score ? 1 : 2,
            p1Score > p2Score
              ? 'BLUE WINS BUMPER FLIP!'
              : cbRef.current.mode === 'vs_cpu'
                ? 'BOT WINS BUMPER FLIP!'
                : 'RED WINS BUMPER FLIP!',
            p1Score,
            p2Score,
          );
        }, 700);
      } else {
        setTimeout(() => {
          if (!ended && !disposed) resetRound(true);
        }, 900);
      }
    };

    cbRef.current.onScoreChange(0, 0, `First to ${WIN_SCORE} Bonks`);

    const getHeadPos = (c: CarState) => ({
      x: c.x + Math.sin(c.angle) * 28,
      y: c.y - Math.cos(c.angle) * 28,
    });

    const stepCar = (c: CarState, left: boolean, right: boolean, dt: number) => {
      const accel = 760;
      if (left) {
        c.vx -= accel * dt;
        c.va -= 5.8 * dt;
        c.dir = -1;
      }
      if (right) {
        c.vx += accel * dt;
        c.va += 5.8 * dt;
        c.dir = 1;
      }

      if (c.jumpCd > 0) c.jumpCd -= dt;
      if (left && right && c.grounded && c.jumpCd <= 0) {
        c.vy = -440;
        c.grounded = false;
        c.jumpCd = 0.6;
        c.squash = 1.24;
        cbRef.current.audio.playJump();
      }

      c.vy += 980 * dt;
      c.vx *= Math.pow(0.28, dt);
      c.vx = Math.max(-440, Math.min(440, c.vx));
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.angle += c.va * dt;
      c.va *= Math.pow(0.18, dt);
      c.wheelSpin += (c.vx / 11) * dt;
      c.squash += (1 - c.squash) * Math.min(1, dt * 14);

      const margin = 28;
      if (c.x < margin) {
        c.x = margin;
        c.vx = Math.abs(c.vx) * 0.65;
        c.va += 1.4;
      }
      if (c.x > W - margin) {
        c.x = W - margin;
        c.vx = -Math.abs(c.vx) * 0.65;
        c.va -= 1.4;
      }

      const fy = getFloorY(arenaIdx, c.x, W, H);
      const slope = getFloorSlope(arenaIdx, c.x, W, H);
      const targetAngle = Math.atan(slope);
      const wheelBottom = 22;

      if (c.y + wheelBottom >= fy) {
        const wasAirborne = !c.grounded;
        c.y = fy - wheelBottom;
        if (c.vy > 210) {
          c.squash = 0.78;
          c.vy = -c.vy * 0.28;
        } else {
          if (wasAirborne && c.vy > 90) c.squash = 0.84;
          c.vy = 0;
        }
        c.grounded = true;
        const diff = ((targetAngle - c.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        if (Math.abs(diff) < 1.15) {
          c.va += diff * 12 * dt;
        }
      } else {
        c.grounded = false;
      }

      const head = getHeadPos(c);
      const headFloor = getFloorY(arenaIdx, head.x, W, H);
      if (head.y > headFloor - 8 && Math.abs(Math.cos(c.angle)) > 0.25 && Math.sin(Math.abs(c.angle)) > 0.7) {
        spawnSparks(head.x, head.y, '#FFE135', 16);
        awardPoint(c === c1 ? 2 : 1, c === c1 ? 'RED BONK!' : 'BLUE BONK!');
      }

      if ((left || right) && Math.random() < 0.42) {
        particles.push({
          x: c.x - Math.cos(c.angle) * c.dir * 32,
          y: c.y + 8,
          vx: -c.dir * (38 + Math.random() * 55),
          vy: -24 - Math.random() * 40,
          r: 4.5 + Math.random() * 5.5,
          c: Math.random() < 0.5 ? '#FFFFFF' : '#CBD5E1',
          life: 0.4,
        });
      }
    };

    const drawCar = (c: CarState) => {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.angle);
      const sx = 1 / Math.sqrt(Math.max(0.65, c.squash));
      ctx.scale(sx, c.squash);

      ctx.fillStyle = c.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(-4 * c.dir, -22, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(2 * c.dir, -24, 5, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = c.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(-36, 4);
      ctx.quadraticCurveTo(-30, -16, 0, -14);
      ctx.quadraticCurveTo(32, -14, 38, 4);
      ctx.lineTo(34, 14);
      ctx.lineTo(-34, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = c.hi;
      ctx.beginPath();
      ctx.ellipse(0, -6, 20, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      [-21, 21].forEach((wx) => {
        ctx.save();
        ctx.translate(wx, 14);
        ctx.rotate(c.wheelSpin);
        ctx.fillStyle = '#2F3742';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Wheel spokes for visible spin motion
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-7, 0); ctx.lineTo(7, 0);
        ctx.moveTo(0, -7); ctx.lineTo(0, 7);
        ctx.stroke();
        ctx.fillStyle = '#E2E8F0';
        ctx.beginPath();
        ctx.arc(0, 0, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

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
        if (bannerTimer > 0) bannerTimer -= dt;
        if (pauseTimer > 0) pauseTimer -= dt;
        if (irisOpen < 1) irisOpen = Math.min(1, irisOpen + dt * 2.4);

        if (!ended && pauseTimer <= 0) {
          const inp = inputRef.current;
          let b2L = inp.p2L;
          let b2R = inp.p2R;

          if (cbRef.current.mode === 'vs_cpu') {
            const diff = cbRef.current.difficulty;
            const react = diff === 'easy' ? 0.55 : diff === 'hard' ? 0.96 : 0.78;
            if (Math.sin(elapsed * 2.5) < react) {
              const dx = c1.x - c2.x;
              b2L = dx < -18;
              b2R = dx > 18;
              if (Math.abs(Math.sin(c2.angle)) > 0.65) {
                b2L = c2.angle > 0;
                b2R = c2.angle < 0;
              }
            } else {
              b2L = false;
              b2R = false;
            }
          }

          stepCar(c1, inp.p1L, inp.p1R, dt);
          stepCar(c2, b2L, b2R, dt);

          const dx = c2.x - c1.x;
          const dy = c2.y - c1.y;
          const d = Math.hypot(dx, dy);
          if (d < 62 && d > 0.01) {
            const nx = dx / d;
            const ny = dy / d;
            const push = (62 - d) * 0.52;
            c1.x -= nx * push; c1.y -= ny * push;
            c2.x += nx * push; c2.y += ny * push;
            const relVx = c2.vx - c1.vx;
            const relVy = c2.vy - c1.vy;
            const imp = (relVx * nx + relVy * ny) * 0.85;
            if (imp < 0) {
              c1.vx += nx * imp; c1.vy += ny * imp - 65;
              c2.vx -= nx * imp; c2.vy -= ny * imp - 65;
              c1.va += (c1.y < c2.y ? -2.2 : 2.2) * (Math.random() * 0.5 + 0.7);
              c2.va += (c2.y < c1.y ? -2.2 : 2.2) * (Math.random() * 0.5 + 0.7);
              cbRef.current.audio.playBounce();
              spawnSparks((c1.x + c2.x) * 0.5, (c1.y + c2.y) * 0.5, '#FFFFFF', 10);
            }
          }

          const h1 = getHeadPos(c1);
          const h2 = getHeadPos(c2);
          if (Math.hypot(h1.x - c2.x, h1.y - c2.y) < 34 && c2.y < c1.y - 6) {
            spawnSparks(h1.x, h1.y, '#F25041', 18);
            awardPoint(2, 'HEAD BONK!');
          } else if (Math.hypot(h2.x - c1.x, h2.y - c1.y) < 34 && c1.y < c2.y - 6) {
            spawnSparks(h2.x, h2.y, '#1DA1E8', 18);
            awardPoint(1, 'HEAD BONK!');
          }
        }

        for (let i = particles.length - 1; i >= 0; i--) {
          const pt = particles[i];
          pt.life -= dt;
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.vy += 420 * dt;
          if (pt.life <= 0) particles.splice(i, 1);
        }
        for (let i = impacts.length - 1; i >= 0; i--) {
          impacts[i].life -= dt;
          if (impacts[i].life <= 0) impacts.splice(i, 1);
        }
      }

      // --- RENDER ---
      const theme = ARENA_THEMES[arenaIdx % ARENA_THEMES.length];
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      ctx.fillStyle = theme.sky;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = theme.city;
      const bw = W / 10;
      for (let i = 0; i < 10; i++) {
        const bh = 60 + ((i * 53 + arenaIdx * 37) % 120);
        ctx.fillRect(i * bw, H * 0.72 - bh, bw + 1, bh + H * 0.35);
      }

      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 12) {
        ctx.lineTo(x, getFloorY(arenaIdx, x, W, H));
      }
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fillStyle = '#2A3139';
      ctx.fill();

      ctx.beginPath();
      for (let x = 0; x <= W; x += 12) {
        const fy = getFloorY(arenaIdx, x, W, H);
        if (x === 0) ctx.moveTo(x, fy);
        else ctx.lineTo(x, fy);
      }
      ctx.strokeStyle = theme.rim;
      ctx.lineWidth = 10;
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.stroke();

      const waveY = H - 34;
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 16) {
        ctx.lineTo(x, waveY + Math.sin(x * 0.03 + elapsed * 4) * 6);
      }
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fillStyle = theme.wave;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.stroke();

      drawCar(c1);
      drawCar(c2);

      // Impact X flashes
      for (const imp of impacts) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, imp.life * 2.2);
        ctx.translate(imp.x, imp.y);
        const s = 14 + (0.45 - imp.life) * 26;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-s, -s); ctx.lineTo(s, s);
        ctx.moveTo(s, -s); ctx.lineTo(-s, s);
        ctx.stroke();
        ctx.strokeStyle = '#FFE135';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.restore();
      }

      for (const pt of particles) {
        ctx.globalAlpha = Math.max(0, pt.life * 2);
        ctx.fillStyle = pt.c;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      if (bannerTimer > 0 && banner) {
        ctx.font = '700 32px "Fredoka", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 8;
        ctx.strokeText(banner, W * 0.5, H * 0.28);
        ctx.fillStyle = '#FFE135';
        ctx.fillText(banner, W * 0.5, H * 0.28);
      }

      // Bold stadium bezel frame
      ctx.strokeStyle = INK;
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, W - 10, H - 10);

      // Smooth iris open / close wipe between arenas (matches video Crash It transitions!)
      if (irisOpen < 0.99 || (pauseTimer > 0 && !ended && bannerTimer > 0 && bannerTimer < 0.35)) {
        const openFrac = irisOpen < 0.99 ? irisOpen : Math.max(0, bannerTimer / 0.35);
        const rad = Math.max(12, Math.hypot(W, H) * 0.65 * openFrac);
        ctx.save();
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.rect(0, 0, W, H);
        ctx.arc(W * 0.5, H * 0.5, rad, 0, Math.PI * 2, true);
        ctx.fill();
        ctx.restore();
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [roundKey]);

  const setButtonTouch = (pointerId: number, player: 1 | 2, side: 'l' | 'r', down: boolean) => {
    if (pausedRef.current && down) return;
    if (down) touchMapRef.current.set(pointerId, { player, side });
    else touchMapRef.current.delete(pointerId);
    syncInputFromTouches();
  };

  const handleZonePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pausedRef.current) return;
    if (e.target instanceof HTMLElement && e.target.closest('button')) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
    const isTop = mode === 'local_2p' && ny < 0.5;
    if (isTop) {
      const side: 'l' | 'r' = flipTopPlayer ? (nx >= 0.5 ? 'l' : 'r') : (nx < 0.5 ? 'l' : 'r');
      touchMapRef.current.set(e.pointerId, { player: 2, side });
    } else {
      const side: 'l' | 'r' = nx < 0.5 ? 'l' : 'r';
      touchMapRef.current.set(e.pointerId, { player: 1, side });
    }
    e.currentTarget.setPointerCapture?.(e.pointerId);
    syncInputFromTouches();
  };

  const handleZonePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!touchMapRef.current.has(e.pointerId)) return;
    touchMapRef.current.delete(e.pointerId);
    syncInputFromTouches();
  };

  return (
    <div
      ref={wrapRef}
      onPointerDown={handleZonePointerDown}
      onPointerUp={handleZonePointerUp}
      onPointerCancel={handleZonePointerUp}
      className="relative w-full h-full overflow-hidden select-none touch-none bg-[#232A32]"
    >
      <canvas ref={canvasRef} className="block w-full h-full" />

      {/* Bottom Left Blue Car Arrows */}
      <div className="absolute bottom-3 left-3 sm:bottom-5 sm:left-5 flex gap-2.5 z-20">
        <button
          type="button"
          onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); e.currentTarget.setPointerCapture?.(e.pointerId); setButtonTouch(e.pointerId, 1, 'l', true); }}
          onPointerUp={(e) => setButtonTouch(e.pointerId, 1, 'l', false)}
          onPointerCancel={(e) => setButtonTouch(e.pointerId, 1, 'l', false)}
          className={`w-16 h-16 sm:w-18 sm:h-18 rounded-2xl bg-[#1DA1E8]/85 border-[4px] border-[#232A32] shadow-[0_4px_0_#232A32] flex items-center justify-center font-display font-bold text-3xl text-white cursor-pointer ${
            p1Btn === 'l' ? 'translate-y-1 brightness-110' : ''
          }`}
          aria-label="Blue Left"
        >
          ◀
        </button>
        <button
          type="button"
          onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); e.currentTarget.setPointerCapture?.(e.pointerId); setButtonTouch(e.pointerId, 1, 'r', true); }}
          onPointerUp={(e) => setButtonTouch(e.pointerId, 1, 'r', false)}
          onPointerCancel={(e) => setButtonTouch(e.pointerId, 1, 'r', false)}
          className={`w-16 h-16 sm:w-18 sm:h-18 rounded-2xl bg-[#1DA1E8]/85 border-[4px] border-[#232A32] shadow-[0_4px_0_#232A32] flex items-center justify-center font-display font-bold text-3xl text-white cursor-pointer ${
            p1Btn === 'r' ? 'translate-y-1 brightness-110' : ''
          }`}
          aria-label="Blue Right"
        >
          ▶
        </button>
      </div>

      {/* Top Right Red Car Arrows (hidden in Bot mode) */}
      {mode === 'local_2p' && (
        <div
          className={`absolute top-3 right-3 sm:top-5 sm:right-5 flex gap-2.5 z-20 ${
            flipTopPlayer ? 'rotate-180' : ''
          }`}
        >
          <button
            type="button"
            onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); e.currentTarget.setPointerCapture?.(e.pointerId); setButtonTouch(e.pointerId, 2, 'l', true); }}
            onPointerUp={(e) => setButtonTouch(e.pointerId, 2, 'l', false)}
            onPointerCancel={(e) => setButtonTouch(e.pointerId, 2, 'l', false)}
            className={`w-16 h-16 sm:w-18 sm:h-18 rounded-2xl bg-[#F25041]/85 border-[4px] border-[#232A32] shadow-[0_4px_0_#232A32] flex items-center justify-center font-display font-bold text-3xl text-white cursor-pointer ${
              p2Btn === 'l' ? 'translate-y-1 brightness-110' : ''
            }`}
            aria-label="Red Left"
          >
            ◀
          </button>
          <button
            type="button"
            onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); e.currentTarget.setPointerCapture?.(e.pointerId); setButtonTouch(e.pointerId, 2, 'r', true); }}
            onPointerUp={(e) => setButtonTouch(e.pointerId, 2, 'r', false)}
            onPointerCancel={(e) => setButtonTouch(e.pointerId, 2, 'r', false)}
            className={`w-16 h-16 sm:w-18 sm:h-18 rounded-2xl bg-[#F25041]/85 border-[4px] border-[#232A32] shadow-[0_4px_0_#232A32] flex items-center justify-center font-display font-bold text-3xl text-white cursor-pointer ${
              p2Btn === 'r' ? 'translate-y-1 brightness-110' : ''
            }`}
            aria-label="Red Right"
          >
            ▶
          </button>
        </div>
      )}
    </div>
  );
};
