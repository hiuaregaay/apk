import React, { useEffect, useRef } from 'react';
import { TwoPlayerGameProps } from '../TwoPlayerProps';

type Dir = 0 | 1 | 2 | 3; // 0: Up, 1: Right, 2: Down, 3: Left
const DIRS: [number, number][] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

interface PopParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  col: string;
  size: number;
  life: number;
  maxLife: number;
}

export const SnakesDuel2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  paused = false,
  onScoreChange,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const turnRef = useRef<(player: 1 | 2, delta: -1 | 1) => void>(() => {});
  const pausedRef = useRef(Boolean(paused));
  pausedRef.current = Boolean(paused);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const COLS = 22;
    const ROWS = 24;
    const CELL = 20;
    const W = COLS * CELL;
    const H = ROWS * CELL;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    const WIN_ROUNDS = 3;
    let s1 = 0;
    let s2 = 0;
    let resetTimer = 0.5;
    let shake = 0;
    let finished = false;
    const particles: PopParticle[] = [];

    const spawnBurst = (gx: number, gy: number, cols: string[], count = 12) => {
      const cx = (gx + 0.5) * CELL;
      const cy = (gy + 0.5) * CELL;
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 65 + Math.random() * 145;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          col: cols[i % cols.length],
          size: 3.5 + Math.random() * 4,
          life: 0.35 + Math.random() * 0.2,
          maxLife: 0.55,
        });
      }
    };

    let snake1 = {
      body: [
        { x: 5, y: ROWS - 4 },
        { x: 5, y: ROWS - 3 },
        { x: 5, y: ROWS - 2 },
      ],
      dir: 0 as Dir,
      nextDir: 0 as Dir,
      grow: 0,
    };

    let snake2 = {
      body: [
        { x: COLS - 6, y: 3 },
        { x: COLS - 6, y: 2 },
        { x: COLS - 6, y: 1 },
      ],
      dir: 2 as Dir,
      nextDir: 2 as Dir,
      grow: 0,
    };

    let apple = { x: Math.floor(COLS / 2), y: Math.floor(ROWS / 2) };

    onScoreChange(0, 0, 'First to 3');

    const spawnApple = () => {
      for (let t = 0; t < 40; t++) {
        const ax = 1 + Math.floor(Math.random() * (COLS - 2));
        const ay = 1 + Math.floor(Math.random() * (ROWS - 2));
        const hit1 = snake1.body.some((p) => p.x === ax && p.y === ay);
        const hit2 = snake2.body.some((p) => p.x === ax && p.y === ay);
        if (!hit1 && !hit2) {
          apple = { x: ax, y: ay };
          return;
        }
      }
    };

    const resetRound = () => {
      snake1 = {
        body: [
          { x: 5, y: ROWS - 4 },
          { x: 5, y: ROWS - 3 },
          { x: 5, y: ROWS - 2 },
        ],
        dir: 0,
        nextDir: 0,
        grow: 0,
      };
      snake2 = {
        body: [
          { x: COLS - 6, y: 3 },
          { x: COLS - 6, y: 2 },
          { x: COLS - 6, y: 1 },
        ],
        dir: 2,
        nextDir: 2,
        grow: 0,
      };
      spawnApple();
      resetTimer = 0.55;
    };

    const doTurn = (player: 1 | 2, delta: -1 | 1) => {
      if (pausedRef.current) return;
      const s = player === 1 ? snake1 : snake2;
      s.nextDir = (((s.dir + delta) % 4 + 4) % 4) as Dir;
      audio.playUiClick();
    };
    turnRef.current = doTurn;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'KeyA') doTurn(1, -1);
      if (e.code === 'KeyD') doTurn(1, 1);
      if (mode === 'local_2p') {
        if (e.code === 'ArrowLeft') doTurn(2, -1);
        if (e.code === 'ArrowRight') doTurn(2, 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    const isSafe = (nx: number, ny: number) => {
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) return false;
      if (snake1.body.some((p) => p.x === nx && p.y === ny)) return false;
      if (snake2.body.some((p) => p.x === nx && p.y === ny)) return false;
      return true;
    };

    let last = performance.now();
    let stepAccum = 0;
    let raf = 0;

    // Helper: draw tubular glossy comic snake with dorsal stripes, big expressive eyes & flicking forked tongue
    const drawSnake = (
      body: { x: number; y: number }[],
      dir: Dir,
      mainCol: string,
      stripeCol: string,
      bellyCol: string,
      now: number,
    ) => {
      if (body.length === 0) return;

      const pts = body.map((s) => ({ x: (s.x + 0.5) * CELL, y: (s.y + 0.5) * CELL }));

      // Ground contact shadow
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(2, 44, 34, 0.35)';
      ctx.lineWidth = CELL * 0.92;
      ctx.beginPath();
      for (let i = pts.length - 1; i >= 0; i--) {
        if (i === pts.length - 1) ctx.moveTo(pts[i].x + 2, pts[i].y + 4);
        else ctx.lineTo(pts[i].x + 2, pts[i].y + 4);
      }
      ctx.stroke();

      // Thick outer ink outline around entire connected snake body
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = CELL * 0.96;
      ctx.beginPath();
      for (let i = pts.length - 1; i >= 0; i--) {
        if (i === pts.length - 1) ctx.moveTo(pts[i].x, pts[i].y);
        else ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.stroke();

      // Main body tube fill
      ctx.strokeStyle = mainCol;
      ctx.lineWidth = CELL * 0.72;
      ctx.beginPath();
      for (let i = pts.length - 1; i >= 0; i--) {
        if (i === pts.length - 1) ctx.moveTo(pts[i].x, pts[i].y);
        else ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.stroke();

      // Dorsal glossy scale highlight line
      ctx.strokeStyle = bellyCol;
      ctx.lineWidth = CELL * 0.28;
      ctx.beginPath();
      for (let i = pts.length - 1; i >= 0; i--) {
        if (i === pts.length - 1) ctx.moveTo(pts[i].x, pts[i].y);
        else ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.stroke();

      // Alternating dorsal scale chevrons/spots
      for (let i = 1; i < pts.length; i++) {
        ctx.fillStyle = i % 2 === 0 ? stripeCol : bellyCol;
        ctx.beginPath();
        ctx.arc(pts[i].x, pts[i].y, i === pts.length - 1 ? 3 : 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Expressive Comic Head oriented along travel direction
      const head = pts[0];
      const angleMap: Record<Dir, number> = {
        0: -Math.PI / 2,
        1: 0,
        2: Math.PI / 2,
        3: Math.PI,
      };
      ctx.save();
      ctx.translate(head.x, head.y);
      ctx.rotate(angleMap[dir]);

      // Flicking forked red tongue
      const flick = Math.sin(now * 0.012) > 0.25 ? 1 : 0;
      if (flick) {
        const ext = 10 + Math.sin(now * 0.04) * 3;
        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(9, 0);
        ctx.lineTo(ext + 5, 0);
        ctx.moveTo(ext + 5, 0);
        ctx.lineTo(ext + 9, -3.5);
        ctx.moveTo(ext + 5, 0);
        ctx.lineTo(ext + 9, 3.5);
        ctx.stroke();
      }

      // Chunky rounded snout head
      ctx.fillStyle = mainCol;
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.ellipse(2, 0, 12.2, 10.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glossy forehead highlight
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.ellipse(0, -4, 5.5, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Big expressive comic eyes with pupils looking forward
      for (const ey of [-5.2, 5.2]) {
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(3.5, ey, 4.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#111111';
        ctx.beginPath();
        ctx.arc(5, ey, 2.1, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(5.8, ey - 1, 0.9, 0, Math.PI * 2);
        ctx.fill();
      }

      // Little nostrils
      ctx.fillStyle = '#111111';
      ctx.beginPath();
      ctx.arc(10.5, -2.5, 1.1, 0, Math.PI * 2);
      ctx.arc(10.5, 2.5, 1.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.004, (now - last) / 1000));
      last = now;
      shake = Math.max(0, shake - dt * 4);

      if (!finished && !pausedRef.current) {
        if (resetTimer > 0) {
          resetTimer -= dt;
        } else {
          stepAccum += dt;
          if (stepAccum >= 0.125) {
            stepAccum -= 0.125;

            if (mode === 'vs_cpu') {
              const candidates: Dir[] = [
                snake2.dir,
                (((snake2.dir + 1) % 4) as Dir),
                (((snake2.dir + 3) % 4) as Dir),
              ];
              let bestDir = snake2.dir;
              let bestScore = -9999;
              for (const d of candidates) {
                const [vx, vy] = DIRS[d];
                const nx = snake2.body[0].x + vx;
                const ny = snake2.body[0].y + vy;
                if (!isSafe(nx, ny)) continue;
                const dist = Math.abs(nx - apple.x) + Math.abs(ny - apple.y);
                const sc = 100 - dist + (d === snake2.dir ? 0.5 : 0);
                if (sc > bestScore) {
                  bestScore = sc;
                  bestDir = d;
                }
              }
              snake2.nextDir = bestDir;
            }

            snake1.dir = snake1.nextDir;
            snake2.dir = snake2.nextDir;

            const h1 = {
              x: snake1.body[0].x + DIRS[snake1.dir][0],
              y: snake1.body[0].y + DIRS[snake1.dir][1],
            };
            const h2 = {
              x: snake2.body[0].x + DIRS[snake2.dir][0],
              y: snake2.body[0].y + DIRS[snake2.dir][1],
            };

            const headOn = h1.x === h2.x && h1.y === h2.y;
            const dead1 = headOn || !isSafe(h1.x, h1.y);
            const dead2 = headOn || !isSafe(h2.x, h2.y);

            if (dead1 || dead2) {
              shake = 0.7;
              if (dead1) spawnBurst(snake1.body[0].x, snake1.body[0].y, ['#38BDF8', '#FFFFFF', '#FACC15'], 16);
              if (dead2) spawnBurst(snake2.body[0].x, snake2.body[0].y, ['#FB7185', '#FFFFFF', '#FACC15'], 16);
              if (dead2 && !dead1) {
                s1 += 1;
                audio.playGoal();
              } else if (dead1 && !dead2) {
                s2 += 1;
                audio.playEliminate();
              } else {
                audio.playHit();
              }
              onScoreChange(s1, s2, 'First to 3');
              if (s1 >= WIN_ROUNDS) {
                finished = true;
                onGameOver(1, 'Blue Wins Snakes Duel!', s1, s2);
              } else if (s2 >= WIN_ROUNDS) {
                finished = true;
                onGameOver(2, mode === 'vs_cpu' ? 'CPU Wins Snakes Duel!' : 'Red Wins Snakes Duel!', s1, s2);
              } else {
                resetRound();
              }
            } else {
              snake1.body.unshift(h1);
              if (h1.x === apple.x && h1.y === apple.y) {
                snake1.grow += 2;
                spawnBurst(apple.x, apple.y, ['#FACC15', '#EF4444', '#4ADE80'], 14);
                audio.playCoin();
                spawnApple();
              }
              if (snake1.grow > 0) snake1.grow--;
              else snake1.body.pop();

              snake2.body.unshift(h2);
              if (h2.x === apple.x && h2.y === apple.y) {
                snake2.grow += 2;
                spawnBurst(apple.x, apple.y, ['#FACC15', '#EF4444', '#4ADE80'], 14);
                audio.playCoin();
                spawnApple();
              }
              if (snake2.grow > 0) snake2.grow--;
              else snake2.body.pop();
            }
          }
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.91;
        p.vy *= 0.91;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }

      // ==================== RENDER LUSH CHECKERED LAWN ====================
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const sx = shake > 0 ? (Math.random() - 0.5) * shake * 8 : 0;
      const sy = shake > 0 ? (Math.random() - 0.5) * shake * 8 : 0;
      ctx.save();
      ctx.translate(sx, sy);

      for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
          ctx.fillStyle = (x + y) % 2 === 0 ? '#4ADE80' : '#22C55E';
          ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
        }
      }

      // Subtle sunny vignette around edges
      const vig = ctx.createRadialGradient(W / 2, H / 2, 100, W / 2, H / 2, H * 0.65);
      vig.addColorStop(0, 'rgba(255,255,220,0.14)');
      vig.addColorStop(1, 'rgba(20,83,45,0.32)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);

      // Glossy plump red-gold apple with stem, green leaf & pulse
      const ax = (apple.x + 0.5) * CELL;
      const ay = (apple.y + 0.5) * CELL;
      const pulse = 1 + Math.sin(now * 0.008) * 0.08;
      ctx.save();
      ctx.translate(ax, ay);
      ctx.scale(pulse, pulse);

      ctx.fillStyle = 'rgba(20,83,45,0.35)';
      ctx.beginPath();
      ctx.ellipse(1, 5, 9, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Stem
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.quadraticCurveTo(2, -12, 4, -13);
      ctx.stroke();

      // Leaf
      ctx.fillStyle = '#15803D';
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(-4, -9.5, 4.5, 2.5, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Apple sphere
      const ag = ctx.createRadialGradient(-3, -3, 1, 0, 0, 9.5);
      ag.addColorStop(0, '#FCA5A5');
      ag.addColorStop(0.45, '#EF4444');
      ag.addColorStop(1, '#991B1B');
      ctx.fillStyle = ag;
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, 8.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glossy shine
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      ctx.beginPath();
      ctx.ellipse(-3, -3, 2.8, 1.6, -0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Connected glossy comic snakes
      drawSnake(snake2.body, snake2.dir, '#EF4444', '#B91C1C', '#FCA5A5', now);
      drawSnake(snake1.body, snake1.dir, '#0EA5E9', '#0369A1', '#7DD3FC', now);

      // Eat/Crash burst particles
      for (const p of particles) {
        const a = Math.max(0, p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = p.col;
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * a, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mode, roundKey, audio, onScoreChange, onGameOver]);

  return (
    <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-2">
      {mode === 'local_2p' && (
        <div
          className={`w-full max-w-[400px] grid grid-cols-2 gap-2.5 ${
            flipTopPlayer ? 'rotate-180' : ''
          }`}
        >
          <button
            onPointerDown={() => turnRef.current(2, -1)}
            className="py-3 rounded-2xl bg-rose-500 text-white border-2 border-zinc-950 shadow-[0_4px_0_#111111] font-display font-bold text-base active:translate-y-0.5 cursor-pointer"
          >
            ↺ TURN LEFT
          </button>
          <button
            onPointerDown={() => turnRef.current(2, 1)}
            className="py-3 rounded-2xl bg-rose-500 text-white border-2 border-zinc-950 shadow-[0_4px_0_#111111] font-display font-bold text-base active:translate-y-0.5 cursor-pointer"
          >
            TURN RIGHT ↻
          </button>
        </div>
      )}

      <div className="flex-1 min-h-0 aspect-[440/480] max-w-full rounded-3xl border-[4px] border-zinc-950 shadow-[0_7px_0_#111111] overflow-hidden bg-green-600">
        <canvas ref={canvasRef} className="w-full h-full block" />
      </div>

      <div className="w-full max-w-[400px] grid grid-cols-2 gap-2.5">
        <button
          onPointerDown={() => turnRef.current(1, -1)}
          className="py-3 rounded-2xl bg-sky-400 text-zinc-950 border-2 border-zinc-950 shadow-[0_4px_0_#111111] font-display font-bold text-base active:translate-y-0.5 cursor-pointer"
        >
          ↺ TURN LEFT
        </button>
        <button
          onPointerDown={() => turnRef.current(1, 1)}
          className="py-3 rounded-2xl bg-sky-400 text-zinc-950 border-2 border-zinc-950 shadow-[0_4px_0_#111111] font-display font-bold text-base active:translate-y-0.5 cursor-pointer"
        >
          TURN RIGHT ↻
        </button>
      </div>
    </div>
  );
};
