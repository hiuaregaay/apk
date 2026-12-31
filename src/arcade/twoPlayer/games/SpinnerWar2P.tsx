import React, { useEffect, useRef } from 'react';
import { TwoPlayerGameProps } from '../TwoPlayerProps';

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  col: string;
  size: number;
}

export const SpinnerWar2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  audio,
  roundKey,
  paused = false,
  onScoreChange,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pausedRef = useRef(Boolean(paused));
  pausedRef.current = Boolean(paused);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 440;
    const H = 600;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    const CX = W / 2;
    const CY = H / 2;
    const ARENA_R = 192;
    const TOP_R = 27;
    const WIN_ROUNDS = 3;

    const tops = [
      {
        x: CX,
        y: CY + 100,
        vx: 0,
        vy: 0,
        angle: 0,
        spinRate: 14,
        col: '#0EA5E9',
        light: '#7DD3FC',
        dark: '#0369A1',
        pid: -1,
        dragStart: null as { x: number; y: number } | null,
        dragNow: null as { x: number; y: number } | null,
      },
      {
        x: CX,
        y: CY - 100,
        vx: 0,
        vy: 0,
        angle: 0,
        spinRate: 14,
        col: '#EF4444',
        light: '#FCA5A5',
        dark: '#991B1B',
        pid: -1,
        dragStart: null as { x: number; y: number } | null,
        dragNow: null as { x: number; y: number } | null,
      },
    ];

    const sparks: Spark[] = [];
    let clashStar: { x: number; y: number; life: number } | null = null;
    let shake = 0;
    let s1 = 0;
    let s2 = 0;
    let resetTimer = 0;
    let cpuTimer = 0.8;
    let finished = false;

    onScoreChange(0, 0, 'First to 3');

    const resetPositions = () => {
      tops[0].x = CX;
      tops[0].y = CY + 96;
      tops[0].vx = 0;
      tops[0].vy = 0;
      tops[0].spinRate = 14;
      tops[1].x = CX;
      tops[1].y = CY - 96;
      tops[1].vx = 0;
      tops[1].vy = 0;
      tops[1].spinRate = 14;
    };

    const toBoard = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / rect.width) * W,
        y: ((clientY - rect.top) / rect.height) * H,
      };
    };

    const launchTop = (t: (typeof tops)[0], dx: number, dy: number) => {
      const len = Math.hypot(dx, dy);
      if (len < 12) return;
      const pwr = Math.min(1, len / 120);
      const spd = 240 + pwr * 520;
      t.vx += (dx / len) * spd;
      t.vy += (dy / len) * spd;
      t.spinRate = Math.min(30, t.spinRate + 10);
      audio.playDash();
    };

    const onPointerDown = (e: PointerEvent) => {
      if (pausedRef.current || finished || resetTimer > 0) return;
      canvas.setPointerCapture(e.pointerId);
      const pt = toBoard(e.clientX, e.clientY);
      const idx = pt.y >= CY ? 0 : 1;
      if (idx === 1 && mode === 'vs_cpu') return;
      tops[idx].pid = e.pointerId;
      tops[idx].dragStart = pt;
      tops[idx].dragNow = pt;
    };

    const onPointerMove = (e: PointerEvent) => {
      const pt = toBoard(e.clientX, e.clientY);
      for (const t of tops) {
        if (t.pid === e.pointerId) t.dragNow = pt;
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      for (const t of tops) {
        if (t.pid === e.pointerId) {
          if (t.dragStart && t.dragNow) {
            launchTop(t, t.dragStart.x - t.dragNow.x, t.dragStart.y - t.dragNow.y);
          }
          t.pid = -1;
          t.dragStart = null;
          t.dragNow = null;
        }
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);

    let last = performance.now();
    let raf = 0;

    // Helper: draw detailed multi-layered metallic battle spinning top
    const drawTop = (t: (typeof tops)[0]) => {
      ctx.save();
      ctx.translate(t.x, t.y);

      // Soft contact shadow
      const sg = ctx.createRadialGradient(2, 7, 4, 2, 7, TOP_R + 7);
      sg.addColorStop(0, 'rgba(15,23,42,0.45)');
      sg.addColorStop(1, 'rgba(15,23,42,0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(2, 7, TOP_R + 7, 0, Math.PI * 2);
      ctx.fill();

      // Speed motion-blur glow ring when spinning hard
      const fastRatio = Math.min(1, Math.max(0, (t.spinRate - 13) / 14));
      if (fastRatio > 0.05) {
        ctx.strokeStyle = t.light;
        ctx.globalAlpha = fastRatio * 0.55;
        ctx.lineWidth = 4 + fastRatio * 3;
        ctx.setLineDash([12, 10]);
        ctx.beginPath();
        ctx.arc(0, 0, TOP_R + 6, t.angle * 1.4, t.angle * 1.4 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }

      ctx.rotate(t.angle);

      // Layer 1: Sawtooth metallic steel fusion blade ring
      const teeth = 12;
      const steel = ctx.createRadialGradient(-6, -6, 6, 0, 0, TOP_R + 2);
      steel.addColorStop(0, '#F8FAFC');
      steel.addColorStop(0.55, '#CBD5E1');
      steel.addColorStop(1, '#475569');
      ctx.fillStyle = steel;
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < teeth * 2; i++) {
        const a = (i * Math.PI) / teeth;
        const r = i % 2 === 0 ? TOP_R + 2 : TOP_R - 4.5;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Layer 2: Glossy team-colored energy ring with 3 curved blade fins
      const eg = ctx.createRadialGradient(-4, -5, 2, 0, 0, TOP_R - 5);
      eg.addColorStop(0, t.light);
      eg.addColorStop(0.55, t.col);
      eg.addColorStop(1, t.dark);
      ctx.fillStyle = eg;
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, TOP_R - 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 3 crisp rotating lightning/arrow fins
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 1.8;
      for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI * 2) / 3);
        ctx.beginPath();
        ctx.moveTo(8, -4);
        ctx.lineTo(TOP_R - 7, 0);
        ctx.lineTo(10, 5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Layer 3: Center chrome spin bolt cap
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Hexagonal bolt inner detail
      ctx.fillStyle = t.dark;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const px = Math.cos(a) * 5;
        const py = Math.sin(a) * 5;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();

      // Specular gleam
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      ctx.beginPath();
      ctx.ellipse(-3, -3.5, 3.2, 1.8, -0.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.032, Math.max(0.004, (now - last) / 1000));
      last = now;
      shake = Math.max(0, shake - dt * 4);
      if (clashStar) {
        clashStar.life -= dt;
        if (clashStar.life <= 0) clashStar = null;
      }

      if (!finished && !pausedRef.current) {
        if (resetTimer > 0) {
          resetTimer -= dt;
          if (resetTimer <= 0) resetPositions();
        } else {
          if (mode === 'vs_cpu') {
            cpuTimer -= dt;
            if (cpuTimer <= 0) {
              cpuTimer = 0.85 + Math.random() * 0.45;
              const dx = tops[0].x - tops[1].x + (Math.random() - 0.5) * 30;
              const dy = tops[0].y - tops[1].y + (Math.random() - 0.5) * 30;
              launchTop(tops[1], dx * 1.4, dy * 1.4);
            }
          }

          for (const t of tops) {
            const dxC = CX - t.x;
            const dyC = CY - t.y;
            t.vx += dxC * 0.45 * dt;
            t.vy += dyC * 0.45 * dt;
            t.x += t.vx * dt;
            t.y += t.vy * dt;
            t.vx *= Math.pow(0.975, dt * 60);
            t.vy *= Math.pow(0.975, dt * 60);
            t.spinRate = Math.max(8, t.spinRate - dt * 2.5);
            t.angle += t.spinRate * dt;
          }

          const a = tops[0];
          const b = tops[1];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d = Math.hypot(dx, dy);
          if (d < TOP_R * 2 && d > 0.001) {
            const nx = dx / d;
            const ny = dy / d;
            const overlap = TOP_R * 2 - d;
            a.x -= nx * overlap * 0.5;
            a.y -= ny * overlap * 0.5;
            b.x += nx * overlap * 0.5;
            b.y += ny * overlap * 0.5;

            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const sep = rvx * nx + rvy * ny;
            if (sep < 0) {
              const imp = -sep * 1.15 + 140;
              a.vx -= nx * imp * 0.85;
              a.vy -= ny * imp * 0.85;
              b.vx += nx * imp * 0.85;
              b.vy += ny * imp * 0.85;
              audio.playHit();
              const mx = (a.x + b.x) / 2;
              const my = (a.y + b.y) / 2;
              clashStar = { x: mx, y: my, life: 0.22 };
              shake = Math.min(1, shake + 0.55);
              for (let k = 0; k < 16; k++) {
                const ang = Math.random() * Math.PI * 2;
                const spd = 120 + Math.random() * 240;
                sparks.push({
                  x: mx,
                  y: my,
                  vx: Math.cos(ang) * spd,
                  vy: Math.sin(ang) * spd,
                  life: 0.32 + Math.random() * 0.14,
                  maxLife: 0.46,
                  col: k % 2 === 0 ? '#FACC15' : '#FFFFFF',
                  size: 3.5 + Math.random() * 4,
                });
              }
            }
          }

          const d1 = Math.hypot(tops[0].x - CX, tops[0].y - CY);
          const d2 = Math.hypot(tops[1].x - CX, tops[1].y - CY);
          if (d1 > ARENA_R + 6) {
            s2 += 1;
            shake = 0.8;
            audio.playEliminate();
            onScoreChange(s1, s2, 'First to 3');
            if (s2 >= WIN_ROUNDS) {
              finished = true;
              onGameOver(2, mode === 'vs_cpu' ? 'CPU Rules the Spinner Dish!' : 'Red Rules the Spinner Dish!', s1, s2);
            } else {
              resetTimer = 0.85;
            }
          } else if (d2 > ARENA_R + 6) {
            s1 += 1;
            shake = 0.8;
            audio.playGoal();
            onScoreChange(s1, s2, 'First to 3');
            if (s1 >= WIN_ROUNDS) {
              finished = true;
              onGameOver(1, 'Blue Rules the Spinner Dish!', s1, s2);
            } else {
              resetTimer = 0.85;
            }
          }
        }
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vx *= 0.92;
        sp.vy *= 0.92;
        sp.life -= dt;
        if (sp.life <= 0) sparks.splice(i, 1);
      }

      // ==================== RENDER SCULPTED 3D STADIUM BOWL ====================
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const sx = shake > 0 ? (Math.random() - 0.5) * shake * 9 : 0;
      const sy = shake > 0 ? (Math.random() - 0.5) * shake * 9 : 0;
      ctx.save();
      ctx.translate(sx, sy);

      // Warm radial arcade table mat background
      const bg = ctx.createRadialGradient(CX, CY, 50, CX, CY, H * 0.65);
      bg.addColorStop(0, '#FED7AA');
      bg.addColorStop(0.55, '#FDBA74');
      bg.addColorStop(1, '#EA580C');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Outer bowl heavy shadow
      ctx.fillStyle = 'rgba(67, 20, 7, 0.42)';
      ctx.beginPath();
      ctx.arc(CX, CY + 11, ARENA_R + 18, 0, Math.PI * 2);
      ctx.fill();

      // Thick glossy outer stadium rim housing
      const rimGrad = ctx.createLinearGradient(0, CY - ARENA_R - 18, 0, CY + ARENA_R + 18);
      rimGrad.addColorStop(0, '#FDBA74');
      rimGrad.addColorStop(0.35, '#F97316');
      rimGrad.addColorStop(1, '#9A3412');
      ctx.fillStyle = rimGrad;
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(CX, CY, ARENA_R + 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Team side colored bumper arcs on rim
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(CX, CY, ARENA_R + 8, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.strokeStyle = '#0EA5E9';
      ctx.beginPath();
      ctx.arc(CX, CY, ARENA_R + 8, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();

      // Danger stripe ring around knockout lip
      ctx.save();
      ctx.beginPath();
      ctx.arc(CX, CY, ARENA_R + 3, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = '#111111';
      ctx.fillRect(CX - ARENA_R - 5, CY - ARENA_R - 5, (ARENA_R + 5) * 2, (ARENA_R + 5) * 2);
      ctx.restore();

      // Concave smooth 3D dish interior with realistic rim falloff shading
      const dishGrad = ctx.createRadialGradient(CX - 28, CY - 34, 15, CX, CY, ARENA_R);
      dishGrad.addColorStop(0, '#FFFFFF');
      dishGrad.addColorStop(0.42, '#FFF7ED');
      dishGrad.addColorStop(0.82, '#FED7AA');
      dishGrad.addColorStop(1, '#C2410C');
      ctx.fillStyle = dishGrad;
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(CX, CY, ARENA_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Concentric battle rings & radial stadium ridges
      ctx.strokeStyle = 'rgba(234, 88, 12, 0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(CX, CY, ARENA_R * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(CX, CY, ARENA_R * 0.42, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(234, 88, 12, 0.18)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(CX - ARENA_R + 8, CY);
      ctx.lineTo(CX + ARENA_R - 8, CY);
      ctx.moveTo(CX, CY - ARENA_R + 8);
      ctx.lineTo(CX, CY + ARENA_R - 8);
      ctx.stroke();

      // Center battle emblem star
      ctx.fillStyle = 'rgba(249, 115, 22, 0.25)';
      ctx.beginPath();
      ctx.arc(CX, CY, 24, 0, Math.PI * 2);
      ctx.fill();

      // Glossy top plastic bowl reflection arc
      ctx.strokeStyle = 'rgba(255,255,255,0.68)';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(CX, CY, ARENA_R - 14, Math.PI * 1.15, Math.PI * 1.48);
      ctx.stroke();

      // Slingshot aim arrows with bold ink border & arrowhead
      for (const t of tops) {
        if (t.dragStart && t.dragNow) {
          const dx = t.dragStart.x - t.dragNow.x;
          const dy = t.dragStart.y - t.dragNow.y;
          const len = Math.hypot(dx, dy);
          if (len > 10) {
            const pwr = Math.min(135, len);
            const nx = dx / len;
            const ny = dy / len;
            const ex = t.x + nx * pwr;
            const ey = t.y + ny * pwr;
            ctx.strokeStyle = '#111111';
            ctx.lineWidth = 11;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(t.x, t.y);
            ctx.lineTo(ex, ey);
            ctx.stroke();

            ctx.strokeStyle = t.col;
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.moveTo(t.x, t.y);
            ctx.lineTo(ex, ey);
            ctx.stroke();

            const ang = Math.atan2(ny, nx);
            ctx.save();
            ctx.translate(ex, ey);
            ctx.rotate(ang);
            ctx.fillStyle = '#FACC15';
            ctx.strokeStyle = '#111111';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.moveTo(11, 0);
            ctx.lineTo(-7, -8);
            ctx.lineTo(-3, 0);
            ctx.lineTo(-7, 8);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      // Draw multi-layered Battle Tops
      for (const t of tops) {
        drawTop(t);
      }

      // Comic clash starburst pop!
      if (clashStar) {
        ctx.save();
        ctx.translate(clashStar.x, clashStar.y);
        const sc = 0.7 + (0.22 - clashStar.life) * 3.5;
        ctx.scale(sc, sc);
        ctx.fillStyle = '#FACC15';
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const r = i % 2 === 0 ? 30 : 12;
          const a = (i * Math.PI) / 5;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Fiery spark streaks
      for (const sp of sparks) {
        const a = Math.max(0, sp.life / sp.maxLife);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = sp.col;
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size * a, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore(); // end shake

      // Clean bottom hint badge
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 3.5;
      ctx.font = '800 11.5px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeText('DRAG & RELEASE ON YOUR SIDE TO LAUNCH!', CX, H - 18);
      ctx.fillText('DRAG & RELEASE ON YOUR SIDE TO LAUNCH!', CX, H - 18);

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
    };
  }, [mode, roundKey, audio, onScoreChange, onGameOver]);

  return (
    <div className="w-full h-full flex items-center justify-center p-2">
      <div className="relative h-full max-h-full aspect-[440/600] max-w-full rounded-3xl border-[4px] border-zinc-950 shadow-[0_7px_0_#111111] overflow-hidden bg-orange-400">
        <canvas ref={canvasRef} className="w-full h-full block touch-none cursor-grab active:cursor-grabbing" />
      </div>
    </div>
  );
};
