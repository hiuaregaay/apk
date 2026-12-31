import React, { useEffect, useRef, useState } from 'react';
import { TwoPlayerGameProps } from '../../TwoPlayerProps';

const INK = '#232A32';
const MAX_ARROWS = 3;

interface ArrowShot {
  player: 1 | 2;
  hitX: number; // relative to target center (-1..1)
  hitY: number;
  points: number;
  age: number;
}

interface BurstStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  color: string;
}

/**
 * WIND BOW — Turn-based bold-ink archery range with wind vane, smooth relative
 * drag-to-aim curved bow, glowing turn border, white-fletched arrows, and
 * close-up circular target score reveal!
 */
export const WindBowGame: React.FC<TwoPlayerGameProps> = ({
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
  const [phase, setPhase] = useState<'aim' | 'flying' | 'zoom' | 'done'>('aim');
  const [wind, setWind] = useState(() => Number(((Math.random() - 0.5) * 4.4).toFixed(1)));
  const [scores, setScores] = useState({ p1: 0, p2: 0 });
  const [arrowsUsed, setArrowsUsed] = useState({ p1: 0, p2: 0 });
  const [lastShotText, setLastShotText] = useState('');
  const [dragHint, setDragHint] = useState(false);

  const isRotated = mode === 'local_2p' && flipTopPlayer && turn === 2;
  const isRotatedRef = useRef(isRotated);
  isRotatedRef.current = isRotated;

  const pausedRef = useRef(Boolean(paused));
  pausedRef.current = Boolean(paused);

  const dragRef = useRef({
    pointerId: -1,
    startX: 0,
    startY: 0,
    startAimX: 0,
    startAimY: 0,
    maxDist: 0,
  });

  const stateRef = useRef({
    turn: 1 as 1 | 2,
    phase: 'aim' as 'aim' | 'flying' | 'zoom' | 'done',
    wind: 0,
    p1Score: 0,
    p2Score: 0,
    p1Arrows: 0,
    p2Arrows: 0,
    aimX: 0,
    aimY: 0,
    dragging: false,
    pullRatio: 0,
    flyT: 0,
    shotStartX: 0,
    shotStartY: 0,
    lastHitX: 0,
    lastHitY: 0,
    zoomTimer: 0,
    smoothZoom: 1,
    focusX: 0,
    focusY: 0,
    shots: [] as ArrowShot[],
    stars: [] as BurstStar[],
    botWait: 0.9,
  });

  const cbRef = useRef({ onScoreChange, onGameOver, audio, mode, difficulty });
  cbRef.current = { onScoreChange, onGameOver, audio, mode, difficulty };

  useEffect(() => {
    const w0 = Number(((Math.random() - 0.5) * 4.2).toFixed(1));
    stateRef.current = {
      turn: 1,
      phase: 'aim',
      wind: w0,
      p1Score: 0,
      p2Score: 0,
      p1Arrows: 0,
      p2Arrows: 0,
      aimX: 0,
      aimY: 0,
      dragging: false,
      pullRatio: 0,
      flyT: 0,
      shotStartX: 0,
      shotStartY: 0,
      lastHitX: 0,
      lastHitY: 0,
      zoomTimer: 0,
      smoothZoom: 1,
      focusX: 0,
      focusY: 0,
      shots: [],
      stars: [],
      botWait: 0.9,
    };
    dragRef.current.pointerId = -1;
    setTurn(1);
    setPhase('aim');
    setWind(w0);
    setScores({ p1: 0, p2: 0 });
    setArrowsUsed({ p1: 0, p2: 0 });
    setLastShotText('');
    setDragHint(false);
    cbRef.current.onScoreChange(0, 0, 'Arrow 1 / 3 · Drag to Aim');
  }, [roundKey]);

  const fireArrow = () => {
    const st = stateRef.current;
    if (st.phase !== 'aim') return;
    st.phase = 'flying';
    st.flyT = 0;
    st.pullRatio = 0;
    st.shotStartX = st.aimX;
    st.shotStartY = st.aimY;
    // Wind drifts the arrow horizontally on impact
    const drift = st.wind * 0.14;
    st.lastHitX = st.aimX + drift + (Math.random() - 0.5) * 0.06;
    st.lastHitY = st.aimY + (Math.random() - 0.5) * 0.06;
    setPhase('flying');
    setDragHint(false);
    cbRef.current.audio.playDash();
  };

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

    let last = performance.now();
    let elapsed = 0;
    let raf = 0;

    const windWisps = Array.from({ length: 10 }, (_, i) => ({
      x: (i / 10) * W,
      y: H * (0.2 + (i % 5) * 0.14),
      len: 28 + (i % 3) * 18,
      speedMul: 0.75 + (i % 4) * 0.2,
      alpha: 0.22 + (i % 3) * 0.1,
    }));

    const spawnBullseyeStars = (cx: number, cy: number) => {
      const st = stateRef.current;
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + Math.random() * 0.25;
        const sp = 85 + Math.random() * 145;
        st.stars.push({
          x: cx,
          y: cy,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 30,
          size: 7 + Math.random() * 6,
          life: 0.75 + Math.random() * 0.35,
          color: i % 2 === 0 ? '#FFE135' : '#FFF8C5',
        });
      }
    };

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
        elapsed += dt;

        // Wind wisps drift horizontally based on current wind speed & direction
        for (const w of windWisps) {
          const driftSpd = (Math.abs(st.wind) < 0.15 ? 14 : st.wind * 42) * w.speedMul;
          w.x += driftSpd * dt;
          if (w.x > W + 60) w.x = -w.len - 20;
          if (w.x < -w.len - 60) w.x = W + 20;
        }

        for (const sh of st.shots) {
          sh.age += dt;
        }

        // Bot Turn Logic
        if (st.phase === 'aim' && cbRef.current.mode === 'vs_cpu' && st.turn === 2) {
          const diff = cbRef.current.difficulty;
          const spread = diff === 'easy' ? 0.55 : diff === 'hard' ? 0.09 : 0.28;
          const targetAimX = -st.wind * 0.14 + (Math.random() - 0.5) * spread * 0.2;
          const targetAimY = (Math.random() - 0.5) * spread * 0.2;
          st.aimX += (targetAimX - st.aimX) * Math.min(1, dt * 4);
          st.aimY += (targetAimY - st.aimY) * Math.min(1, dt * 4);
          st.botWait -= dt;
          if (st.botWait <= 0) {
            st.aimX += (Math.random() - 0.5) * spread;
            st.aimY += (Math.random() - 0.5) * spread;
            fireArrow();
          }
        }

        if (st.phase === 'flying') {
          st.flyT += dt * 2.2;
          if (st.flyT >= 1) {
            const dist = Math.hypot(st.lastHitX, st.lastHitY);
            const pts =
              dist < 0.2 ? 10 : dist < 0.42 ? 8 : dist < 0.65 ? 5 : dist < 0.92 ? 2 : 0;
            st.shots.push({ player: st.turn, hitX: st.lastHitX, hitY: st.lastHitY, points: pts, age: 0 });
            if (st.turn === 1) {
              st.p1Score += pts;
              st.p1Arrows += 1;
            } else {
              st.p2Score += pts;
              st.p2Arrows += 1;
            }
            setScores({ p1: st.p1Score, p2: st.p2Score });
            setArrowsUsed({ p1: st.p1Arrows, p2: st.p2Arrows });
            setLastShotText(pts === 10 ? 'BULLSEYE +10!' : pts > 0 ? `+${pts} PTS!` : 'MISS!');
            cbRef.current.onScoreChange(
              st.p1Score,
              st.p2Score,
              `Arrows: ${Math.min(MAX_ARROWS, st.turn === 1 ? st.p1Arrows : st.p2Arrows)}/${MAX_ARROWS}`,
            );
            if (pts >= 8) {
              const tRZoom = Math.min(W, H) * 0.16 * 1.85;
              const focusOffX = -st.lastHitX * tRZoom * 0.45;
              const focusOffY = -st.lastHitY * tRZoom * 0.45;
              spawnBullseyeStars(W * 0.5 + focusOffX + st.lastHitX * tRZoom, H * 0.42 + focusOffY + st.lastHitY * tRZoom);
              cbRef.current.audio.playGoal();
            } else if (pts > 0) {
              cbRef.current.audio.playCoin();
            } else {
              cbRef.current.audio.playEliminate();
            }

            st.phase = 'zoom';
            st.zoomTimer = 1.45;
            setPhase('zoom');
          }
        } else if (st.phase === 'zoom') {
          st.zoomTimer -= dt;
          if (st.zoomTimer <= 0) {
            if (st.p1Arrows >= MAX_ARROWS && st.p2Arrows >= MAX_ARROWS) {
              st.phase = 'done';
              setPhase('done');
              const w: 1 | 2 | 'draw' =
                st.p1Score > st.p2Score ? 1 : st.p2Score > st.p1Score ? 2 : 'draw';
              cbRef.current.audio.playVictory();
              cbRef.current.onGameOver(
                w,
                w === 1
                  ? 'BLUE WINS WIND BOW!'
                  : w === 2
                    ? cbRef.current.mode === 'vs_cpu'
                      ? 'BOT WINS WIND BOW!'
                      : 'RED WINS WIND BOW!'
                    : 'ARCHERY TIE!',
                st.p1Score,
                st.p2Score,
              );
            } else {
              st.turn = st.turn === 1 ? 2 : 1;
              const nw = Number(((Math.random() - 0.5) * 4.6).toFixed(1));
              st.wind = nw;
              st.aimX = 0;
              st.aimY = 0;
              st.botWait = 0.85;
              st.phase = 'aim';
              setTurn(st.turn);
              setWind(nw);
              setLastShotText('');
              setDragHint(false);
              setPhase('aim');
            }
          }
        }

        for (let i = st.stars.length - 1; i >= 0; i--) {
          const s = st.stars[i];
          s.life -= dt;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.vy += 180 * dt;
          if (s.life <= 0) st.stars.splice(i, 1);
        }

        const wantZoom = st.phase === 'zoom' ? 1.85 : 1.0;
        const baseR = Math.min(W, H) * 0.16 * 1.85;
        const wantFocusX = st.phase === 'zoom' ? -st.lastHitX * baseR * 0.45 : 0;
        const wantFocusY = st.phase === 'zoom' ? -st.lastHitY * baseR * 0.45 : 0;
        const easeK = Math.min(1, dt * 10);
        st.smoothZoom += (wantZoom - st.smoothZoom) * easeK;
        st.focusX += (wantFocusX - st.focusX) * easeK;
        st.focusY += (wantFocusY - st.focusY) * easeK;
      }

      // --- RENDER ---
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // Sky
      ctx.fillStyle = '#89E1F5';
      ctx.fillRect(0, 0, W, H);
      // Distant mountains
      ctx.fillStyle = '#6BC4DC';
      ctx.beginPath();
      ctx.moveTo(0, H * 0.52);
      ctx.lineTo(W * 0.22, H * 0.28);
      ctx.lineTo(W * 0.48, H * 0.45);
      ctx.lineTo(W * 0.78, H * 0.24);
      ctx.lineTo(W, H * 0.48);
      ctx.lineTo(W, H * 0.6);
      ctx.lineTo(0, H * 0.6);
      ctx.closePath();
      ctx.fill();

      // Blocky flat forest trees
      ctx.fillStyle = '#4AA63B';
      for (let i = 0; i < 6; i++) {
        const tx = (i < 3 ? 0.04 + i * 0.08 : 0.72 + (i - 3) * 0.09) * W;
        const th = 70 + (i % 2) * 35;
        ctx.beginPath();
        ctx.roundRect(tx - 24, H * 0.48 - th, 48, th + 24, 16);
        ctx.fill();
      }

      // Perspective green lawn
      ctx.fillStyle = '#58B847';
      ctx.fillRect(0, H * 0.48, W, H * 0.52);
      ctx.fillStyle = '#4BA33C';
      ctx.beginPath();
      ctx.moveTo(0, H * 0.48);
      ctx.lineTo(W * 0.34, H * 0.48);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(W, H * 0.48);
      ctx.lineTo(W * 0.66, H * 0.48);
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();

      // Animated wind streak wisps across sky & lawn
      ctx.save();
      ctx.lineCap = 'round';
      for (const w of windWisps) {
        ctx.strokeStyle = `rgba(255, 255, 255, ${w.alpha})`;
        ctx.lineWidth = 2.5;
        const waveY = Math.sin(elapsed * 4 + w.y * 0.05) * 3;
        ctx.beginPath();
        ctx.moveTo(w.x, w.y);
        ctx.quadraticCurveTo(w.x + w.len * 0.5, w.y + waveY, w.x + w.len, w.y);
        ctx.stroke();
      }
      ctx.restore();

      // Center lane line
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(W * 0.5, H * 0.48);
      ctx.lineTo(W * 0.5, H);
      ctx.stroke();

      // Target board (smoothly eased camera zoom & focus toward hit point!)
      const tR = Math.min(W, H) * 0.16 * st.smoothZoom;
      const tX = W * 0.5 + st.focusX;
      const tY = H * 0.42 + st.focusY;

      // Wooden frame legs
      ctx.fillStyle = '#9E6239';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.5;
      ctx.fillRect(tX - tR * 0.65, tY + tR * 0.72, tR * 0.2, tR * 0.7);
      ctx.strokeRect(tX - tR * 0.65, tY + tR * 0.72, tR * 0.2, tR * 0.7);
      ctx.fillRect(tX + tR * 0.45, tY + tR * 0.72, tR * 0.2, tR * 0.7);
      ctx.strokeRect(tX + tR * 0.45, tY + tR * 0.72, tR * 0.2, tR * 0.7);

      // Backing frame
      ctx.fillStyle = '#B5754A';
      ctx.beginPath();
      ctx.roundRect(tX - tR * 1.18, tY - tR * 1.18, tR * 2.36, tR * 2.36, 16);
      ctx.fill();
      ctx.stroke();

      // Concentric rings
      const rings: [number, string][] = [
        [0.95, '#FFFFFF'],
        [0.72, '#1DA1E8'],
        [0.48, '#F25041'],
        [0.24, '#FFE135'],
      ];
      for (const [f, col] of rings) {
        ctx.fillStyle = col;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(tX, tY, tR * f, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Previous landed arrows with quiver wobble & white fletching
      for (const sh of st.shots) {
        const ax = tX + sh.hitX * tR;
        const ay = tY + sh.hitY * tR;
        const quiver = sh.age < 0.7 ? Math.sin(sh.age * 34) * Math.exp(-sh.age * 6) * 4.5 : 0;
        const tailX = ax + 15 + quiver;
        const tailY = ay + 15 - quiver * 0.45;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 6.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(tailX, tailY);
        ctx.stroke();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(ax + (tailX - ax) * 0.65, ay + (tailY - ay) * 0.65);
        ctx.lineTo(tailX + 1, tailY + 1);
        ctx.stroke();
        ctx.fillStyle = sh.player === 1 ? '#1DA1E8' : '#F25041';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(ax, ay, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Active flying arrow animation with white fletching feathers
      if (st.phase === 'flying') {
        const p = Math.min(1, st.flyT);
        const curX = W * 0.5 + (tX + st.lastHitX * tR - W * 0.5) * p;
        const curY =
          H * 0.88 + (tY + st.lastHitY * tR - H * 0.88) * p - Math.sin(p * Math.PI) * 90;
        const tailLen = 48 * (1 - p * 0.55);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 8.5 * (1 - p * 0.42);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(curX, curY);
        ctx.lineTo(curX, curY + tailLen);
        ctx.stroke();

        // White fletching tail
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 5 * (1 - p * 0.4);
        ctx.beginPath();
        ctx.moveTo(curX - 4 * (1 - p * 0.4), curY + tailLen + 3);
        ctx.lineTo(curX, curY + tailLen * 0.65);
        ctx.lineTo(curX + 4 * (1 - p * 0.4), curY + tailLen + 3);
        ctx.stroke();
      }

      // Bullseye star bursts
      for (const s of st.stars) {
        ctx.globalAlpha = Math.max(0, Math.min(1, s.life * 1.6));
        drawStar(s.x, s.y, s.size, s.color);
      }
      ctx.globalAlpha = 1;

      // Aim Reticle & Bow (when aiming)
      if (st.phase === 'aim') {
        const rx = tX + st.aimX * tR;
        const ry = tY + st.aimY * tR;
        const retCol = st.turn === 1 ? '#1DA1E8' : '#F25041';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(rx, ry, 20, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = retCol;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(rx, ry, 20, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = retCol;
        ctx.beginPath();
        ctx.arc(rx, ry, 4.5, 0, Math.PI * 2);
        ctx.fill();

        // Curved bow at bottom + flexing limbs, live bowstring & nocked arrow
        const bowX = W * 0.5;
        const bowY = H * 0.88;
        const flex = st.dragging ? st.pullRatio * 0.08 : 0;
        const bowRad = 88 - st.pullRatio * 5;
        const aLeft = Math.PI * (1.15 + flex);
        const aRight = Math.PI * (1.85 - flex);
        const leftTipX = bowX + Math.cos(aLeft) * bowRad;
        const leftTipY = bowY + 34 + Math.sin(aLeft) * bowRad;
        const rightTipX = bowX + Math.cos(aRight) * bowRad;
        const rightTipY = bowY + 34 + Math.sin(aRight) * bowRad;
        const pullScale = st.dragging ? 8 + st.pullRatio * 22 : 6;
        const aimDirX = Math.max(-0.55, Math.min(0.55, st.aimX * 0.35));
        const nockX = bowX - aimDirX * 26;
        const nockY = (leftTipY + rightTipY) * 0.5 + pullScale;

        // Bowstring
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(leftTipX, leftTipY);
        ctx.lineTo(nockX, nockY);
        ctx.lineTo(rightTipX, rightTipY);
        ctx.stroke();

        // Nocked arrow pointing toward reticle
        const angToAim = Math.atan2(ry - nockY, rx - nockX);
        const arrowLen = 58;
        const tipX = nockX + Math.cos(angToAim) * arrowLen;
        const tipY = nockY + Math.sin(angToAim) * arrowLen;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.moveTo(nockX, nockY);
        ctx.lineTo(tipX, tipY);
        ctx.stroke();
        ctx.strokeStyle = '#F5B422';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(nockX, nockY);
        ctx.lineTo(tipX, tipY);
        ctx.stroke();

        // Curved flexing bow limbs
        ctx.strokeStyle = '#7C4D30';
        ctx.lineWidth = 11;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(bowX, bowY + 34, bowRad, aLeft, aRight);
        ctx.stroke();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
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

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = stateRef.current;
    if (pausedRef.current || st.phase !== 'aim' || (mode === 'vs_cpu' && st.turn === 2)) return;
    st.dragging = true;
    st.pullRatio = 0.25;
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startAimX: st.aimX,
      startAimY: st.aimY,
      maxDist: 0,
    };
    setDragHint(false);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = stateRef.current;
    if (pausedRef.current || !st.dragging || st.phase !== 'aim') return;
    if (dragRef.current.pointerId !== -1 && e.pointerId !== dragRef.current.pointerId) return;
    const wrap = wrapRef.current;
    const span = Math.max(180, Math.min(wrap?.clientWidth || 360, wrap?.clientHeight || 480));
    const rawDx = e.clientX - dragRef.current.startX;
    const rawDy = e.clientY - dragRef.current.startY;
    dragRef.current.maxDist = Math.max(dragRef.current.maxDist, Math.hypot(rawDx, rawDy));
    const dx = (isRotatedRef.current ? -rawDx : rawDx) / span;
    const dy = (isRotatedRef.current ? -rawDy : rawDy) / span;
    st.aimX = Math.max(-1.05, Math.min(1.05, dragRef.current.startAimX + dx * 2.4));
    st.aimY = Math.max(-1.05, Math.min(1.05, dragRef.current.startAimY + dy * 2.4));
    st.pullRatio = Math.min(1, 0.25 + dragRef.current.maxDist / 95);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = stateRef.current;
    if (!st.dragging) return;
    if (dragRef.current.pointerId !== -1 && e.pointerId !== dragRef.current.pointerId) return;
    st.dragging = false;
    st.pullRatio = 0;
    const dist = dragRef.current.maxDist;
    dragRef.current.pointerId = -1;
    if (pausedRef.current) return;
    if (dist < 10) {
      setDragHint(true);
      return;
    }
    fireArrow();
  };

  const borderCol = turn === 1 ? '#1DA1E8' : '#F25041';
  const activeArrowsLeft = Math.max(
    0,
    MAX_ARROWS - (turn === 1 ? arrowsUsed.p1 : arrowsUsed.p2),
  );

  return (
    <div
      className="relative w-full h-full overflow-hidden select-none touch-none"
      style={{ boxShadow: `inset 0 0 0 10px ${borderCol}` }}
    >
      <div
        ref={wrapRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`relative w-full h-full cursor-crosshair transition-transform duration-300 ease-in-out ${
          isRotated ? 'rotate-180' : 'rotate-0'
        }`}
      >
        <canvas ref={canvasRef} className="block w-full h-full" />

        {/* Wind Vane Indicator Badge (always upright for active archer!) */}
        <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full bg-white border-[3px] border-[#232A32] shadow-[0_3px_0_#232A32] font-display font-bold text-sm text-[#232A32] flex items-center gap-2 whitespace-nowrap">
          <span>WIND</span>
          <span className="text-[#1DA1E8]">
            {wind >= 0 ? '→' : '←'} {Math.abs(wind).toFixed(1)}
          </span>
        </div>

        {/* Remaining Arrows Quiver HUD */}
        <div className="pointer-events-none absolute top-3 right-3 px-3 py-1 rounded-2xl bg-white/95 border-[3px] border-[#232A32] shadow-[0_3px_0_#232A32] flex items-center gap-1.5">
          {Array.from({ length: MAX_ARROWS }).map((_, idx) => {
            const active = idx < activeArrowsLeft;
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

        {/* Turn Pill Dome */}
        {phase === 'aim' && (
          <div className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2">
            <div
              key={`${turn}-${dragHint}`}
              className="animate-turn-dome px-5 sm:px-6 py-2 rounded-t-3xl border-[4px] border-b-0 border-[#232A32] font-display font-bold text-white text-xs sm:text-sm tracking-wide uppercase whitespace-nowrap"
              style={{ backgroundColor: borderCol }}
            >
              {dragHint
                ? 'SLIDE FINGER TO AIM, THEN RELEASE!'
                : turn === 1
                  ? 'BLUE TURN · DRAG & RELEASE'
                  : mode === 'vs_cpu'
                    ? 'BOT AIMING...'
                    : 'RED TURN · DRAG & RELEASE'}
            </div>
          </div>
        )}

        {/* Zoom Shot Result Pop */}
        {phase === 'zoom' && lastShotText && (
          <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 translate-y-16 sm:translate-y-24 ink-title-lg text-3xl sm:text-4xl animate-stamp-pop whitespace-nowrap">
            {lastShotText}
          </div>
        )}
      </div>
      <span className="sr-only">
        {scores.p1}-{scores.p2}
      </span>
    </div>
  );
};
