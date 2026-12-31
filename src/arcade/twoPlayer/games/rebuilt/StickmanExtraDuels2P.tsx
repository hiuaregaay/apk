import React, { useEffect, useRef, useState } from 'react';
import {
  bounceCircleAABB,
  drawExtrudedBlock,
  drawTennisBall,
  drawTopDownStickman,
  getSurfaceGrainPattern,
  raycastWalls,
  resolveCircleAABB,
} from '../../../engine/stickman25d';
import { fitFullBleedCanvas } from './duelViewport';
import { DuelProps } from './StickmanDuels2P';

const W = 720;
const H = 960;

/** Single crisp translucent glass ring joystick (matches ArcadeTouchPads!) */
const DuelGlassPad: React.FC<{
  colorHex: string;
  label?: string;
  flipped?: boolean;
  positionClass: string;
  onVector: (vx: number, vy: number) => void;
}> = ({ colorHex, label, flipped = false, positionClass, onVector }) => {
  const knobRef = useRef<HTMLDivElement>(null);
  const touchId = useRef<number | null>(null);
  const origin = useRef({ x: 0, y: 0 });
  const [active, setActive] = useState(false);
  const maxR = 30;

  const setMove = (clientX: number, clientY: number) => {
    let dx = clientX - origin.current.x;
    let dy = clientY - origin.current.y;
    const d = Math.hypot(dx, dy);
    if (d > maxR) {
      dx = (dx / d) * maxR;
      dy = (dy / d) * maxR;
    }
    if (knobRef.current) {
      const kx = flipped ? -dx : dx;
      const ky = flipped ? -dy : dy;
      knobRef.current.style.transform = `translate3d(${kx}px, ${ky}px, 0)`;
    }
    onVector(dx / maxR, dy / maxR);
  };

  const reset = () => {
    touchId.current = null;
    setActive(false);
    if (knobRef.current) knobRef.current.style.transform = 'translate3d(0px, 0px, 0)';
    onVector(0, 0);
  };

  return (
    <div
      className={`absolute ${positionClass} z-20 flex flex-col items-center gap-1 pointer-events-none select-none ${
        flipped ? 'rotate-180' : ''
      }`}
    >
      <div
        className="relative w-[92px] h-[92px] sm:w-[104px] sm:h-[104px] rounded-full border-[2px] flex items-center justify-center pointer-events-auto touch-none cursor-grab active:cursor-grabbing"
        style={{
          borderColor: active ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.52)',
          backgroundColor: active ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.03)',
        }}
        onPointerDown={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
          touchId.current = e.pointerId;
          const rect = e.currentTarget.getBoundingClientRect();
          origin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
          setActive(true);
          setMove(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (touchId.current !== e.pointerId) return;
          setMove(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (touchId.current === e.pointerId) reset();
        }}
        onPointerCancel={reset}
      >
        <div
          ref={knobRef}
          className="w-[38px] h-[38px] rounded-full border-2 border-white/95 shadow-md pointer-events-none relative"
          style={{
            background: `radial-gradient(circle at 32% 28%, #FFFFFFAA, ${colorHex}EE)`,
          }}
        >
          <span className="block absolute top-1 left-1.5 w-[36%] h-[26%] rounded-full bg-white/55 rotate-[-22deg]" />
        </div>
        {label && (
          <span className="absolute -top-4 left-1/2 -translate-x-1/2 text-[9.5px] font-display font-bold text-white/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
            {label}
          </span>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// 1. RACKET CLASH (Full-bleed Roland Garros clay tennis stadium 2.5D top-down!)
// ============================================================================
export const RacketClashDuel: React.FC<DuelProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  paused = false,
  onScoreChange,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pausedRef = useRef(Boolean(paused));
  pausedRef.current = Boolean(paused);
  const inputRef = useRef({ p1x: 0, p1y: 0, p1Act: false, p2x: 0, p2y: 0, p2Act: false });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const target = 5;
    let finished = false;
    let elapsed = 0;

    const keys = new Set<string>();
    const onDown = (e: KeyboardEvent) => {
      if (pausedRef.current) return;
      keys.add(e.code);
      if (e.code === 'Space' || e.code === 'KeyE') inputRef.current.p1Act = true;
      if (e.code === 'Enter' || e.code === 'Slash') inputRef.current.p2Act = true;
    };
    const onUp = (e: KeyboardEvent) => keys.delete(e.code);
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);

    const cx = 86;
    const cy = 76;
    const cw = 548;
    const ch = 808;

    const p1 = { x: W / 2, y: cy + ch - 110, vx: 0, vy: 0, score: 0, swing: 0, cd: 0, walk: 0, facing: -Math.PI / 2 };
    const p2 = { x: W / 2, y: cy + 110, vx: 0, vy: 0, score: 0, swing: 0, cd: 0, walk: 0, facing: Math.PI / 2 };
    const ball = { x: W / 2, y: H / 2, z: 24, vx: 0, vy: 280, vz: 140, spin: 0, serveDelay: 0.7 };
    const trail: { x: number; y: number; z: number }[] = [];

    const resetPoint = (toward: 1 | 2) => {
      ball.x = W / 2;
      ball.y = H / 2;
      ball.z = 26;
      ball.vx = (Math.random() - 0.5) * 140;
      ball.vy = toward === 1 ? 260 : -260;
      ball.vz = 150;
      ball.serveDelay = 0.65;
      trail.length = 0;
    };

    onScoreChange(0, 0, 'First to 5');

    let raf = 0;
    let last = performance.now();

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      if (pausedRef.current) {
        inputRef.current.p1Act = false;
        inputRef.current.p2Act = false;
      }
      if (!pausedRef.current) elapsed += dt;

      if (!finished && !pausedRef.current) {
        let p1mx = inputRef.current.p1x;
        let p1my = inputRef.current.p1y;
        if (keys.has('KeyA')) p1mx -= 1;
        if (keys.has('KeyD')) p1mx += 1;
        if (keys.has('KeyW')) p1my -= 1;
        if (keys.has('KeyS')) p1my += 1;

        let p2mx = inputRef.current.p2x;
        let p2my = inputRef.current.p2y;
        if (mode === 'vs_cpu') {
          const aimX = ball.x + ball.vx * 0.14;
          p2mx = Math.max(-1, Math.min(1, (aimX - p2.x) / 60));
          p2my = Math.max(-1, Math.min(1, (cy + 125 - p2.y) / 60));
          if (Math.hypot(ball.x - p2.x, ball.y - p2.y) < 76 && p2.cd <= 0 && ball.vy < 0) {
            inputRef.current.p2Act = true;
          }
        } else {
          if (keys.has('ArrowLeft')) p2mx -= 1;
          if (keys.has('ArrowRight')) p2mx += 1;
          if (keys.has('ArrowUp')) p2my -= 1;
          if (keys.has('ArrowDown')) p2my += 1;
        }

        const stepPlayer = (p: typeof p1, mx: number, my: number, isBottom: boolean) => {
          const spd = 315;
          p.vx += (Math.max(-1, Math.min(1, mx)) * spd - p.vx) * Math.min(1, dt * 13);
          p.vy += (Math.max(-1, Math.min(1, my)) * spd - p.vy) * Math.min(1, dt * 13);
          p.x = Math.max(cx + 26, Math.min(cx + cw - 26, p.x + p.vx * dt));
          const minY = isBottom ? H / 2 + 34 : cy + 28;
          const maxY = isBottom ? cy + ch - 28 : H / 2 - 34;
          p.y = Math.max(minY, Math.min(maxY, p.y + p.vy * dt));
          p.walk += Math.hypot(p.vx, p.vy) * dt * 0.085;
          p.swing = Math.max(0, p.swing - dt);
          p.cd = Math.max(0, p.cd - dt);
        };

        stepPlayer(p1, p1mx, p1my, true);
        stepPlayer(p2, p2mx, p2my, false);

        const trySwing = (p: typeof p1, isBottom: boolean) => {
          if (p.cd > 0) return;
          p.cd = 0.28;
          p.swing = 0.24;
          const dist = Math.hypot(ball.x - p.x, ball.y - p.y);
          if (dist < 78 && ball.serveDelay <= 0) {
            const aimX = (ball.x - p.x) * 4.5 + p.vx * 0.55;
            ball.vx = Math.max(-320, Math.min(320, aimX));
            ball.vy = isBottom ? -515 - Math.random() * 65 : 515 + Math.random() * 65;
            ball.vz = 178;
            audio.playBounce();
          }
        };

        if (ball.serveDelay <= 0) {
          if (Math.hypot(ball.x - p1.x, ball.y - p1.y) < 78 && ball.vy > 0 && p1.cd <= 0) {
            trySwing(p1, true);
          }
          if (Math.hypot(ball.x - p2.x, ball.y - p2.y) < 78 && ball.vy < 0 && p2.cd <= 0) {
            trySwing(p2, false);
          }
        }
        if (inputRef.current.p1Act) {
          trySwing(p1, true);
          inputRef.current.p1Act = false;
        }
        if (inputRef.current.p2Act) {
          trySwing(p2, false);
          inputRef.current.p2Act = false;
        }

        if (ball.serveDelay > 0) {
          ball.serveDelay -= dt;
        } else {
          trail.push({ x: ball.x, y: ball.y, z: ball.z });
          if (trail.length > 9) trail.shift();

          ball.x += ball.vx * dt;
          ball.y += ball.vy * dt;
          ball.vz -= 460 * dt;
          ball.z += ball.vz * dt;
          ball.spin += (Math.hypot(ball.vx, ball.vy) / 50) * dt;
          if (ball.z < 0) {
            ball.z = 0;
            ball.vz = Math.abs(ball.vz) * 0.62;
          }

          if (ball.x < cx + 14) {
            ball.x = cx + 14;
            ball.vx = Math.abs(ball.vx) * 0.92;
          } else if (ball.x > cx + cw - 14) {
            ball.x = cx + cw - 14;
            ball.vx = -Math.abs(ball.vx) * 0.92;
          }

          [
            { p: p1, bottom: true },
            { p: p2, bottom: false },
          ].forEach(({ p, bottom }) => {
            const d = Math.hypot(ball.x - p.x, ball.y - p.y);
            if (d < 46 && ((bottom && ball.vy > 0) || (!bottom && ball.vy < 0))) {
              ball.vx = (ball.x - p.x) * 4.1 + p.vx * 0.45;
              ball.vy = bottom ? -420 : 420;
              ball.vz = 160;
              p.swing = 0.2;
              audio.playBounce();
            }
          });

          if (ball.y < cy - 12) {
            p1.score += 1;
            audio.playGoal();
            onScoreChange(p1.score, p2.score, 'P1 Point!');
            if (p1.score >= target) {
              finished = true;
              onGameOver(1, 'Blue Wins the Set!', p1.score, p2.score);
            } else {
              resetPoint(2);
            }
          } else if (ball.y > cy + ch + 12) {
            p2.score += 1;
            audio.playGoal();
            onScoreChange(p1.score, p2.score, mode === 'vs_cpu' ? 'CPU Point!' : 'P2 Point!');
            if (p2.score >= target) {
              finished = true;
              onGameOver(2, mode === 'vs_cpu' ? 'CPU Wins the Set!' : 'Red Wins the Set!', p1.score, p2.score);
            } else {
              resetPoint(1);
            }
          }
        }
      }

      // ---- Full-bleed Championship Clay Stadium Render ----
      const endFit = fitFullBleedCanvas(canvas, ctx, W, H);

      // Outer lush emerald stadium apron bleeding seamlessly edge-to-edge (ZERO dark-green bars!)
      const bg = ctx.createRadialGradient(W / 2, H / 2, 220, W / 2, H / 2, 960);
      bg.addColorStop(0, '#1D7C46');
      bg.addColorStop(0.55, '#145831');
      bg.addColorStop(1, '#083019');
      ctx.fillStyle = bg;
      ctx.fillRect(-700, -600, 2120, 2160);

      // Subtle mowed stripes on emerald outer apron
      ctx.fillStyle = 'rgba(255,255,255,0.032)';
      for (let y = -500; y < 1500; y += 96) {
        ctx.fillRect(-700, y, 2120, 48);
      }

      // Side stadium sponsor ad boards
      const drawBoard = (x: number, y: number, col: string) => {
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(x + 5, y + 6, 26, 220);
        ctx.fillStyle = col;
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 2;
        ctx.fillRect(x, y, 26, 220);
        ctx.strokeRect(x, y, 26, 220);
        ctx.save();
        ctx.translate(x + 13, y + 110);
        ctx.rotate(-Math.PI / 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '900 12px "Fredoka", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('CLASHPOP OPEN', 0, 0);
        ctx.restore();
      };
      drawBoard(cx - 50, cy + 80, '#B91C1C');
      drawBoard(cx - 50, cy + ch - 300, '#1D4ED8');
      drawBoard(cx + cw + 24, cy + 80, '#B91C1C');
      drawBoard(cx + cw + 24, cy + ch - 300, '#1D4ED8');

      // Elevated umpire chair beside net
      drawExtrudedBlock(ctx, cx - 54, H / 2 - 22, 34, 44, 18, '#F8FAFC', '#94A3B8', '#475569');

      // Terracotta clay court drop shadow & smooth multi-tone surface (ZERO dot static!)
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.fillRect(cx - 4, cy + 8, cw + 14, ch + 10);

      const clayGrad = ctx.createLinearGradient(cx, cy, cx + cw, cy + ch);
      clayGrad.addColorStop(0, '#D46B43');
      clayGrad.addColorStop(0.5, '#C45932');
      clayGrad.addColorStop(1, '#AE4A28');
      ctx.fillStyle = clayGrad;
      ctx.fillRect(cx, cy, cw, ch);

      // Smooth painterly clay washes & faint baseline rally scuffs
      const clayWash = getSurfaceGrainPattern(ctx, 'stone');
      if (clayWash) {
        ctx.fillStyle = clayWash;
        ctx.fillRect(cx, cy, cw, ch);
      }
      ctx.fillStyle = 'rgba(255,224,196,0.08)';
      ctx.beginPath();
      ctx.ellipse(W / 2, cy + 95, 160, 42, 0, 0, Math.PI * 2);
      ctx.ellipse(W / 2, cy + ch - 95, 160, 42, 0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle white-trim court rim
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 6;
      ctx.strokeRect(cx, cy, cw, ch);

      // Crisp chalk tennis lines (doubles alleys, singles court, service boxes)
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = 4.5;
      ctx.strokeRect(cx + 22, cy + 26, cw - 44, ch - 52);
      ctx.strokeRect(cx + 70, cy + 26, cw - 140, ch - 52);
      ctx.beginPath();
      ctx.moveTo(cx + 70, cy + 215);
      ctx.lineTo(cx + cw - 70, cy + 215);
      ctx.moveTo(cx + 70, cy + ch - 215);
      ctx.lineTo(cx + cw - 70, cy + ch - 215);
      ctx.moveTo(W / 2, cy + 215);
      ctx.lineTo(W / 2, cy + ch - 215);
      ctx.moveTo(W / 2, cy + 26);
      ctx.lineTo(W / 2, cy + 40);
      ctx.moveTo(W / 2, cy + ch - 40);
      ctx.lineTo(W / 2, cy + ch - 26);
      ctx.stroke();

      // ---- Tensioned 3D Woven Mesh Tennis Net with Steel Crank Posts ----
      const netY = H / 2;
      // Soft slanted shadow onto clay
      ctx.fillStyle = 'rgba(30,12,4,0.3)';
      ctx.fillRect(cx - 10, netY + 12, cw + 20, 14);

      // Translucent mesh weave strip
      ctx.fillStyle = 'rgba(15,23,42,0.42)';
      ctx.fillRect(cx - 8, netY - 12, cw + 16, 24);
      ctx.strokeStyle = 'rgba(241,245,249,0.58)';
      ctx.lineWidth = 1.2;
      for (let x = cx - 4; x < cx + cw + 8; x += 12) {
        ctx.beginPath();
        ctx.moveTo(x, netY - 11);
        ctx.lineTo(x, netY + 11);
        ctx.stroke();
      }
      for (let y = netY - 6; y <= netY + 6; y += 6) {
        ctx.beginPath();
        ctx.moveTo(cx - 8, y);
        ctx.lineTo(cx + cw + 8, y);
        ctx.stroke();
      }
      // Crisp bright white top vinyl net tape
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.5;
      ctx.fillRect(cx - 10, netY - 6, cw + 20, 10);
      ctx.strokeRect(cx - 10, netY - 6, cw + 20, 10);

      // Steel net posts left & right
      [cx - 12, cx + cw + 12].forEach((px) => {
        ctx.fillStyle = '#475569';
        ctx.strokeStyle = '#232A32';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(px, netY, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#94A3B8';
        ctx.beginPath();
        ctx.arc(px - 2, netY - 2, 4, 0, Math.PI * 2);
        ctx.fill();
      });

      // Motion trail behind spinning tennis ball
      trail.forEach((tr, idx) => {
        const a = (idx + 1) / trail.length;
        ctx.fillStyle = `rgba(217,249,157,${a * 0.34})`;
        ctx.beginPath();
        ctx.arc(tr.x, tr.y - tr.z, 11 * a, 0, Math.PI * 2);
        ctx.fill();
      });

      // Detailed strung tennis rackets
      const drawRacket = (x: number, y: number, ang: number, col: string) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(ang);
        // Grip handle
        ctx.strokeStyle = '#232A32';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(8, 0);
        ctx.lineTo(24, 0);
        ctx.stroke();
        ctx.strokeStyle = col;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.lineTo(22, 0);
        ctx.stroke();
        // Throat V-frame
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(22, 0);
        ctx.lineTo(31, -8);
        ctx.moveTo(22, 0);
        ctx.lineTo(31, 8);
        ctx.stroke();
        // Strung oval head
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.strokeStyle = col;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.ellipse(44, 0, 16, 11.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // White strings crosshatch
        ctx.strokeStyle = 'rgba(255,255,255,0.72)';
        ctx.lineWidth = 1;
        for (let sx = 34; sx <= 54; sx += 5) {
          ctx.beginPath();
          ctx.moveTo(sx, -9);
          ctx.lineTo(sx, 9);
          ctx.stroke();
        }
        [-5, 0, 5].forEach((sy) => {
          ctx.beginPath();
          ctx.moveTo(30, sy);
          ctx.lineTo(58, sy);
          ctx.stroke();
        });
        ctx.restore();
      };

      drawRacket(p2.x + 20, p2.y + 8, Math.PI / 2 - p2.swing * 2.4, '#EF4444');
      drawTopDownStickman(ctx, {
        x: p2.x,
        y: p2.y,
        r: 23,
        facing: Math.PI / 2,
        speed: Math.hypot(p2.vx, p2.vy),
        walkPhase: p2.walk,
        hex: '#FF3B30',
        darkHex: '#B91C1C',
        lightHex: '#FCA5A5',
        actionTimer: p2.swing,
        elapsed,
      });

      drawTennisBall(ctx, ball.x, ball.y, ball.z, 12.5, ball.spin);

      drawRacket(p1.x - 20, p1.y - 8, -Math.PI / 2 + p1.swing * 2.4, '#3B82F6');
      drawTopDownStickman(ctx, {
        x: p1.x,
        y: p1.y,
        r: 23,
        facing: -Math.PI / 2,
        speed: Math.hypot(p1.vx, p1.vy),
        walkPhase: p1.walk,
        hex: '#007AFF',
        darkHex: '#0051B3',
        lightHex: '#93C5FD',
        actionTimer: p1.swing,
        elapsed,
      });

      endFit();
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [mode, roundKey, audio, onScoreChange, onGameOver]);

  return (
    <div className="relative w-full h-full bg-[#145831] overflow-hidden select-none">
      <canvas ref={canvasRef} className="block w-full h-full touch-none" />
      <DuelGlassPad
        colorHex="#007AFF"
        label="P1"
        positionClass="bottom-3 left-3 sm:bottom-5 sm:left-5"
        onVector={(vx, vy) => {
          inputRef.current.p1x = vx;
          inputRef.current.p1y = vy;
        }}
      />
      {mode === 'local_2p' && (
        <DuelGlassPad
          colorHex="#FF3B30"
          label="P2"
          flipped={flipTopPlayer}
          positionClass="top-3 right-3 sm:top-5 sm:right-5"
          onVector={(vx, vy) => {
            inputRef.current.p2x = vx;
            inputRef.current.p2y = vy;
          }}
        />
      )}
    </div>
  );
};

// ============================================================================
// 2. BOW ARENA (Full-bleed bamboo dojo courtyard archery duel!)
// ============================================================================
export const ArcheryDuel2P: React.FC<DuelProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  paused = false,
  onScoreChange,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pausedRef = useRef(Boolean(paused));
  pausedRef.current = Boolean(paused);
  const inputRef = useRef({ p1x: 0, p1y: 0, p1Act: false, p2x: 0, p2y: 0, p2Act: false });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const target = 5;
    let finished = false;
    let elapsed = 0;

    const keys = new Set<string>();
    const onDown = (e: KeyboardEvent) => {
      if (pausedRef.current) return;
      keys.add(e.code);
      if (e.code === 'Space' || e.code === 'KeyE') inputRef.current.p1Act = true;
      if (e.code === 'Enter' || e.code === 'Slash') inputRef.current.p2Act = true;
    };
    const onUp = (e: KeyboardEvent) => keys.delete(e.code);
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);

    const ax = 82;
    const ay = 86;
    const aw = 556;
    const ah = 788;
    const arenaBounds = { x: ax, y: ay, w: aw, h: ah };
    const arrowR = 5;

    const pillars = [
      { x: 185, y: 315, w: 96, h: 42 },
      { x: 439, y: 315, w: 96, h: 42 },
      { x: 185, y: 605, w: 96, h: 42 },
      { x: 439, y: 605, w: 96, h: 42 },
    ];

    const arrows: { x: number; y: number; vx: number; vy: number; owner: 1 | 2; bounces: number }[] = [];
    const sparks: { x: number; y: number; vx: number; vy: number; r: number; col: string; life: number; maxLife: number }[] = [];
    const emitSparks = (x: number, y: number, col: string, count = 6, spd = 150) => {
      for (let k = 0; k < count; k++) {
        const a = Math.random() * Math.PI * 2;
        const sp = spd * (0.35 + Math.random() * 0.75);
        const life = 0.22 + Math.random() * 0.16;
        sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 2.5 + Math.random() * 3, col, life, maxLife: life });
      }
    };

    const p1 = { x: W / 2, y: ay + ah - 95, vx: 0, vy: 0, facing: -Math.PI / 2, score: 0, cd: 0, walk: 0, hurt: 0 };
    const p2 = { x: W / 2, y: ay + 95, vx: 0, vy: 0, facing: Math.PI / 2, score: 0, cd: 0, walk: 0, hurt: 0 };

    onScoreChange(0, 0, 'First to 5 Hits');

    let raf = 0;
    let last = performance.now();

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      if (pausedRef.current) {
        inputRef.current.p1Act = false;
        inputRef.current.p2Act = false;
      } else {
        elapsed += dt;

        for (let i = sparks.length - 1; i >= 0; i--) {
          const sp = sparks[i];
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          sp.vx *= Math.pow(0.16, dt);
          sp.vy *= Math.pow(0.16, dt);
          sp.life -= dt;
          if (sp.life <= 0) sparks.splice(i, 1);
        }
      }

      if (!finished && !pausedRef.current) {
        let p1mx = inputRef.current.p1x;
        let p1my = inputRef.current.p1y;
        if (keys.has('KeyA')) p1mx -= 1;
        if (keys.has('KeyD')) p1mx += 1;
        if (keys.has('KeyW')) p1my -= 1;
        if (keys.has('KeyS')) p1my += 1;

        let p2mx = inputRef.current.p2x;
        let p2my = inputRef.current.p2y;
        if (mode === 'vs_cpu') {
          p2mx = Math.sin(elapsed * 1.9) * 0.85;
          p2my = Math.cos(elapsed * 1.3) * 0.3;
          p2.facing = Math.atan2(p1.y - p2.y, p1.x - p2.x);
          if (p2.cd <= 0 && Math.random() < dt * 2.2) inputRef.current.p2Act = true;
        } else {
          if (keys.has('ArrowLeft')) p2mx -= 1;
          if (keys.has('ArrowRight')) p2mx += 1;
          if (keys.has('ArrowUp')) p2my -= 1;
          if (keys.has('ArrowDown')) p2my += 1;
        }

        const moveFighter = (p: typeof p1, mx: number, my: number) => {
          const spd = 250;
          const r = 22;
          p.vx += (Math.max(-1, Math.min(1, mx)) * spd - p.vx) * Math.min(1, dt * 11);
          p.vy += (Math.max(-1, Math.min(1, my)) * spd - p.vy) * Math.min(1, dt * 11);
          p.x = Math.max(ax + r, Math.min(ax + aw - r, p.x + p.vx * dt));
          p.y = Math.max(ay + r, Math.min(ay + ah - r, p.y + p.vy * dt));
          for (const pl of pillars) {
            const res = resolveCircleAABB(p.x, p.y, r, pl);
            if (res.hit) {
              p.x = res.x;
              p.y = res.y;
            }
          }
          if (Math.hypot(mx, my) > 0.2 && !(mode === 'vs_cpu' && p === p2)) {
            p.facing = Math.atan2(my, mx);
          }
          p.walk += Math.hypot(p.vx, p.vy) * dt * 0.08;
          p.cd = Math.max(0, p.cd - dt);
          p.hurt = Math.max(0, p.hurt - dt);
        };

        moveFighter(p1, p1mx, p1my);
        moveFighter(p2, p2mx, p2my);

        const shoot = (p: typeof p1, owner: 1 | 2) => {
          if (p.cd > 0) return;
          p.cd = 0.5;
          const fx = Math.cos(p.facing);
          const fy = Math.sin(p.facing);
          const ray = raycastWalls(p.x, p.y, fx, fy, 26, pillars, arenaBounds);
          if (ray.blocked && ray.dist < 25) {
            const hx = p.x + fx * Math.max(6, ray.dist - 2);
            const hy = p.y + fy * Math.max(6, ray.dist - 2);
            emitSparks(hx, hy, '#D9F99D', 5, 110);
            audio.playWoodTap();
            return;
          }
          arrows.push({
            x: p.x + fx * 22,
            y: p.y + fy * 22,
            vx: fx * 620,
            vy: fy * 620,
            owner,
            bounces: 1,
          });
          audio.playUiClick();
        };

        if (p1.cd <= 0) {
          shoot(p1, 1);
          p1.cd = 0.65;
          inputRef.current.p1Act = false;
        }
        if (p2.cd <= 0) {
          shoot(p2, 2);
          p2.cd = 0.65;
          inputRef.current.p2Act = false;
        }

        const subSteps = 4;
        const subDt = dt / subSteps;
        for (let i = arrows.length - 1; i >= 0; i--) {
          const ar = arrows[i];
          let remove = false;
          for (let step = 0; step < subSteps; step++) {
            ar.x += ar.vx * subDt;
            ar.y += ar.vy * subDt;

            if (ar.x - arrowR < ax) {
              if (ar.bounces > 0) {
                ar.x = ax + arrowR;
                ar.vx = Math.abs(ar.vx);
                ar.bounces--;
                emitSparks(ax + 3, ar.y, '#FDE68A', 4, 120);
              } else {
                emitSparks(ax + 3, ar.y, '#FDE68A', 5, 120);
                remove = true;
                break;
              }
            } else if (ar.x + arrowR > ax + aw) {
              if (ar.bounces > 0) {
                ar.x = ax + aw - arrowR;
                ar.vx = -Math.abs(ar.vx);
                ar.bounces--;
                emitSparks(ax + aw - 3, ar.y, '#FDE68A', 4, 120);
              } else {
                emitSparks(ax + aw - 3, ar.y, '#FDE68A', 5, 120);
                remove = true;
                break;
              }
            }
            if (ar.y - arrowR < ay) {
              if (ar.bounces > 0) {
                ar.y = ay + arrowR;
                ar.vy = Math.abs(ar.vy);
                ar.bounces--;
                emitSparks(ar.x, ay + 3, '#FDE68A', 4, 120);
              } else {
                emitSparks(ar.x, ay + 3, '#FDE68A', 5, 120);
                remove = true;
                break;
              }
            } else if (ar.y + arrowR > ay + ah) {
              if (ar.bounces > 0) {
                ar.y = ay + ah - arrowR;
                ar.vy = -Math.abs(ar.vy);
                ar.bounces--;
                emitSparks(ar.x, ay + ah - 3, '#FDE68A', 4, 120);
              } else {
                emitSparks(ar.x, ay + ah - 3, '#FDE68A', 5, 120);
                remove = true;
                break;
              }
            }

            let hitPillar = false;
            for (const pl of pillars) {
              const hit = bounceCircleAABB(ar.x, ar.y, ar.vx, ar.vy, arrowR, pl);
              if (hit.hit) {
                emitSparks(hit.hitX, hit.hitY, '#D9F99D', 6, 130);
                audio.playWoodTap();
                hitPillar = true;
                break;
              }
            }
            if (hitPillar) {
              remove = true;
              break;
            }

            const targetP = ar.owner === 1 ? p2 : p1;
            const shooter = ar.owner === 1 ? p1 : p2;
            if (Math.hypot(ar.x - targetP.x, ar.y - targetP.y) < 24 && targetP.hurt <= 0) {
              targetP.hurt = 0.7;
              shooter.score += 1;
              remove = true;
              emitSparks(targetP.x, targetP.y, ar.owner === 1 ? '#38BDF8' : '#FF3B30', 12, 200);
              audio.playHit();
              onScoreChange(p1.score, p2.score, ar.owner === 1 ? 'Bullseye P1!' : 'Bullseye P2!');
              if (shooter.score >= target) {
                finished = true;
                onGameOver(
                  ar.owner,
                  ar.owner === 1 ? 'Blue Archer Wins!' : mode === 'vs_cpu' ? 'CPU Archer Wins!' : 'Red Archer Wins!',
                  p1.score,
                  p2.score,
                );
              }
              break;
            }
          }
          if (remove) arrows.splice(i, 1);
        }
      }

      // ---- Full-bleed Sunlit Bamboo Dojo Render ----
      const endFit = fitFullBleedCanvas(canvas, ctx, W, H);

      const bg = ctx.createRadialGradient(W / 2, H / 2, 160, W / 2, H / 2, 920);
      bg.addColorStop(0, '#4D7C0F');
      bg.addColorStop(0.55, '#2F4D09');
      bg.addColorStop(1, '#152504');
      ctx.fillStyle = bg;
      ctx.fillRect(-700, -600, 2120, 2160);

      // Veranda wooden frame & smooth warm sand courtyard
      drawExtrudedBlock(ctx, ax - 14, ay - 14, aw + 28, ah + 28, 22, '#9A5B22', '#5C3412', '#3B1E08', '#FDE68A');
      const sandGrad = ctx.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, 480);
      sandGrad.addColorStop(0, '#EDE2C5');
      sandGrad.addColorStop(1, '#CBB585');
      ctx.fillStyle = sandGrad;
      ctx.fillRect(ax, ay, aw, ah);

      // Smooth painterly stone wash (ZERO dot static!)
      const wash = getSurfaceGrainPattern(ctx, 'stone');
      if (wash) {
        ctx.fillStyle = wash;
        ctx.fillRect(ax, ay, aw, ah);
      }

      // Zen raked concentric dojo target emblem
      [112, 80, 48, 20].forEach((rr, idx) => {
        ctx.strokeStyle = idx === 3 ? 'rgba(220,38,38,0.42)' : 'rgba(120,53,15,0.22)';
        ctx.lineWidth = idx === 0 ? 5 : 3;
        ctx.beginPath();
        ctx.arc(W / 2, H / 2, rr, 0, Math.PI * 2);
        ctx.stroke();
      });

      // Extruded bamboo cover walls with segmented stalks
      pillars.forEach((pl) => {
        drawExtrudedBlock(ctx, pl.x, pl.y, pl.w, pl.h, 20, '#65A30D', '#3F6212', '#1A2E05', '#D9F99D');
        const ty = pl.y - 20 * 0.42;
        ctx.strokeStyle = 'rgba(26,46,5,0.45)';
        ctx.lineWidth = 2;
        for (let bx = pl.x + 24; bx < pl.x + pl.w - 8; bx += 24) {
          ctx.beginPath();
          ctx.moveTo(bx, ty + 2);
          ctx.lineTo(bx, ty + pl.h - 2);
          ctx.stroke();
        }
      });

      // Curved bow prop & stickman archers
      const drawBow = (x: number, y: number, ang: number) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(ang);
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(6, 0, 18, -1.05, 1.05);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(248,250,252,0.82)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(6 + Math.cos(-1.05) * 18, Math.sin(-1.05) * 18);
        ctx.lineTo(6 + Math.cos(1.05) * 18, Math.sin(1.05) * 18);
        ctx.stroke();
        ctx.restore();
      };

      // Arrows & impact sparks clipped cleanly inside courtyard veranda!
      ctx.save();
      ctx.beginPath();
      ctx.rect(ax, ay, aw, ah);
      ctx.clip();

      arrows.forEach((ar) => {
        const ang = Math.atan2(ar.vy, ar.vx);
        ctx.save();
        ctx.translate(ar.x, ar.y);
        ctx.rotate(ang);
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(-18, 0);
        ctx.lineTo(12, 0);
        ctx.stroke();
        ctx.fillStyle = ar.owner === 1 ? '#38BDF8' : '#FF3B30';
        ctx.beginPath();
        ctx.moveTo(-18, 0);
        ctx.lineTo(-24, -5.5);
        ctx.lineTo(-12, 0);
        ctx.lineTo(-24, 5.5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#F1F5F9';
        ctx.beginPath();
        ctx.moveTo(16, 0);
        ctx.lineTo(8, -4.5);
        ctx.lineTo(8, 4.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });

      sparks.forEach((sp) => {
        ctx.globalAlpha = Math.max(0, sp.life / sp.maxLife);
        ctx.fillStyle = sp.col;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      });

      ctx.restore();

      // Re-draw bamboo pillars on top of arrow shafts/sparks so nothing visually bleeds through cover!
      pillars.forEach((pl) => {
        drawExtrudedBlock(ctx, pl.x, pl.y, pl.w, pl.h, 20, '#65A30D', '#3F6212', '#1A2E05', '#D9F99D');
        const ty = pl.y - 20 * 0.42;
        ctx.strokeStyle = 'rgba(26,46,5,0.45)';
        ctx.lineWidth = 2;
        for (let bx = pl.x + 24; bx < pl.x + pl.w - 8; bx += 24) {
          ctx.beginPath();
          ctx.moveTo(bx, ty + 2);
          ctx.lineTo(bx, ty + pl.h - 2);
          ctx.stroke();
        }
      });

      drawBow(p2.x, p2.y, p2.facing);
      drawTopDownStickman(ctx, {
        x: p2.x,
        y: p2.y,
        r: 22,
        facing: p2.facing,
        speed: Math.hypot(p2.vx, p2.vy),
        walkPhase: p2.walk,
        hex: '#FF3B30',
        darkHex: '#B91C1C',
        lightHex: '#FCA5A5',
        hurtTimer: p2.hurt,
        elapsed,
      });

      drawBow(p1.x, p1.y, p1.facing);
      drawTopDownStickman(ctx, {
        x: p1.x,
        y: p1.y,
        r: 22,
        facing: p1.facing,
        speed: Math.hypot(p1.vx, p1.vy),
        walkPhase: p1.walk,
        hex: '#007AFF',
        darkHex: '#0051B3',
        lightHex: '#93C5FD',
        hurtTimer: p1.hurt,
        elapsed,
      });

      endFit();
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [mode, roundKey, audio, onScoreChange, onGameOver]);

  return (
    <div className="relative w-full h-full bg-[#2F4D09] overflow-hidden select-none">
      <canvas ref={canvasRef} className="block w-full h-full touch-none" />
      <DuelGlassPad
        colorHex="#007AFF"
        label="P1"
        positionClass="bottom-3 left-3 sm:bottom-5 sm:left-5"
        onVector={(vx, vy) => {
          inputRef.current.p1x = vx;
          inputRef.current.p1y = vy;
        }}
      />
      {mode === 'local_2p' && (
        <DuelGlassPad
          colorHex="#FF3B30"
          label="P2"
          flipped={flipTopPlayer}
          positionClass="top-3 right-3 sm:top-5 sm:right-5"
          onVector={(vx, vy) => {
            inputRef.current.p2x = vx;
            inputRef.current.p2y = vy;
          }}
        />
      )}
    </div>
  );
};
