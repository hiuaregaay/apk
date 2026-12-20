import React, { useEffect, useRef, useState } from 'react';
import { TwoPlayerGameProps } from '../../TwoPlayerProps';
import { PhoneJoystick } from '../../components/PhoneJoystick';
import { SplitPhoneFrame } from '../../components/SplitPhoneFrame';

const getCanvasCoords = (canvas: HTMLCanvasElement, clientX: number, clientY: number, W: number, H: number) => {
  const r = canvas.getBoundingClientRect();
  return {
    x: ((clientX - r.left) / Math.max(1, r.width)) * W,
    y: ((clientY - r.top) / Math.max(1, r.height)) * H,
  };
};

/* ============================================================
   1. INK FORTRESS (shadow_draw_2p)
   Draw temporary ink shields on your half to deflect the orb!
   ============================================================ */
export const InkFortress2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const modeRef = useRef(mode);
  const audioRef = useRef(audio);
  const onScoreRef = useRef(onScoreChange);
  const onGameOverRef = useRef(onGameOver);
  modeRef.current = mode;
  audioRef.current = audio;
  onScoreRef.current = onScoreChange;
  onGameOverRef.current = onGameOver;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 440;
    const H = 680;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    type Seg = { x1: number; y1: number; x2: number; y2: number; p: 1 | 2; life: number };
    const segs: Seg[] = [];
    const ink = { p1: 100, p2: 100 };
    const activeDraw = new Map<number, { p: 1 | 2; x: number; y: number }>();

    const ball = { x: W / 2, y: H / 2, vx: 170, vy: 280, r: 13 };
    let s1 = 0;
    let s2 = 0;
    let done = false;
    let cpuTimer = 0.5;
    let trail: { x: number; y: number }[] = [];

    const resetBall = (dirY: number) => {
      ball.x = W / 2;
      ball.y = H / 2;
      const ang = (Math.random() - 0.5) * 0.9;
      const spd = 330;
      ball.vx = Math.sin(ang) * spd;
      ball.vy = Math.cos(ang) * spd * dirY;
      trail = [];
    };
    resetBall(Math.random() < 0.5 ? 1 : -1);
    onScoreRef.current(0, 0, 'Draw Ink Walls to Deflect!');

    const onDown = (e: PointerEvent) => {
      if (done) return;
      e.preventDefault();
      audioRef.current.unlock();
      const pt = getCanvasCoords(canvas, e.clientX, e.clientY, W, H);
      const p: 1 | 2 = pt.y < H / 2 ? 2 : 1;
      if (p === 2 && modeRef.current === 'vs_cpu') return;
      canvas.setPointerCapture(e.pointerId);
      activeDraw.set(e.pointerId, { p, x: pt.x, y: pt.y });
    };

    const onMove = (e: PointerEvent) => {
      const d = activeDraw.get(e.pointerId);
      if (!d || done) return;
      e.preventDefault();
      const pt = getCanvasCoords(canvas, e.clientX, e.clientY, W, H);
      const clampedY = d.p === 2 ? Math.min(H / 2 - 8, Math.max(46, pt.y)) : Math.max(H / 2 + 8, Math.min(H - 46, pt.y));
      const clampedX = Math.max(18, Math.min(W - 18, pt.x));
      const dist = Math.hypot(clampedX - d.x, clampedY - d.y);
      const key = d.p === 1 ? 'p1' : 'p2';
      if (dist > 10 && ink[key] > 2) {
        segs.push({ x1: d.x, y1: d.y, x2: clampedX, y2: clampedY, p: d.p, life: 2.3 });
        ink[key] = Math.max(0, ink[key] - dist * 0.24);
        d.x = clampedX;
        d.y = clampedY;
      }
    };

    const onUp = (e: PointerEvent) => {
      activeDraw.delete(e.pointerId);
    };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);

    let last = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.035, (now - last) / 1000);
      last = now;

      if (!done) {
        ink.p1 = Math.min(100, ink.p1 + dt * 28);
        ink.p2 = Math.min(100, ink.p2 + dt * 28);

        if (modeRef.current === 'vs_cpu') {
          cpuTimer -= dt;
          if (cpuTimer <= 0 && ball.vy < 0 && ball.y < H * 0.56 && ink.p2 > 18) {
            const predX = Math.max(55, Math.min(W - 55, ball.x + ball.vx * 0.16));
            const sy = Math.max(78, Math.min(H / 2 - 42, ball.y - 48));
            const tilt = (ball.x < W / 2 ? 0.22 : -0.22);
            segs.push({ x1: predX - 42, y1: sy - tilt * 42, x2: predX + 42, y2: sy + tilt * 42, p: 2, life: 1.4 });
            ink.p2 = Math.max(0, ink.p2 - 22);
            cpuTimer = 0.42;
          }
        }

        // Move ball in 2 substeps for solid barrier bounces
        for (let sub = 0; sub < 2; sub++) {
          const sdt = dt * 0.5;
          ball.x += ball.vx * sdt;
          ball.y += ball.vy * sdt;

          if (ball.x < ball.r + 10) { ball.x = ball.r + 10; ball.vx = Math.abs(ball.vx); audioRef.current.playBounce(); }
          if (ball.x > W - ball.r - 10) { ball.x = W - ball.r - 10; ball.vx = -Math.abs(ball.vx); audioRef.current.playBounce(); }

          for (let i = segs.length - 1; i >= 0; i--) {
            const s = segs[i];
            const dx = s.x2 - s.x1;
            const dy = s.y2 - s.y1;
            const lenSq = dx * dx + dy * dy;
            if (lenSq < 1) continue;
            const t = Math.max(0, Math.min(1, ((ball.x - s.x1) * dx + (ball.y - s.y1) * dy) / lenSq));
            const cx = s.x1 + dx * t;
            const cy = s.y1 + dy * t;
            const dist = Math.hypot(ball.x - cx, ball.y - cy);
            if (dist < ball.r + 5) {
              const nx = dist > 0.01 ? (ball.x - cx) / dist : 0;
              const ny = dist > 0.01 ? (ball.y - cy) / dist : 1;
              const dot = ball.vx * nx + ball.vy * ny;
              if (dot < 0) {
                ball.vx -= 2 * dot * nx;
                ball.vy -= 2 * dot * ny;
                const spd = Math.min(540, Math.hypot(ball.vx, ball.vy) * 1.07);
                const cur = Math.hypot(ball.vx, ball.vy) || 1;
                ball.vx = (ball.vx / cur) * spd;
                ball.vy = (ball.vy / cur) * spd;
                ball.x = cx + nx * (ball.r + 7);
                ball.y = cy + ny * (ball.r + 7);
                s.life -= 0.7;
                audioRef.current.playPaddleHit();
              }
            }
          }
        }

        trail.push({ x: ball.x, y: ball.y });
        if (trail.length > 14) trail.shift();

        for (let i = segs.length - 1; i >= 0; i--) {
          segs[i].life -= dt;
          if (segs[i].life <= 0) segs.splice(i, 1);
        }

        if (ball.y < 14) {
          s1 += 1;
          audioRef.current.playScore();
          onScoreRef.current(s1, s2, 'Blue Goal!');
          segs.length = 0;
          if (s1 >= 5) { done = true; onGameOverRef.current(1, 'Blue Shattered the Core!', s1, s2); }
          else resetBall(1);
        } else if (ball.y > H - 14) {
          s2 += 1;
          audioRef.current.playScore();
          onScoreRef.current(s1, s2, 'Red Goal!');
          segs.length = 0;
          if (s2 >= 5) { done = true; onGameOverRef.current(2, 'Red Shattered the Core!', s1, s2); }
          else resetBall(-1);
        }
      }

      // Draw
      ctx.fillStyle = '#0B1324';
      ctx.fillRect(0, 0, W, H);

      // Subtle arena zones
      ctx.fillStyle = 'rgba(255,59,48,0.08)';
      ctx.fillRect(10, 10, W - 20, H / 2 - 10);
      ctx.fillStyle = 'rgba(41,182,246,0.08)';
      ctx.fillRect(10, H / 2, W - 20, H / 2 - 10);

      // Center line
      ctx.setLineDash([10, 10]);
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(12, H / 2); ctx.lineTo(W - 12, H / 2); ctx.stroke();
      ctx.setLineDash([]);

      // Side borders & Goals
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, W - 8, H - 8);
      ctx.fillStyle = '#FF3B30';
      ctx.fillRect(14, 2, W - 28, 12);
      ctx.fillStyle = '#29B6F6';
      ctx.fillRect(14, H - 14, W - 28, 12);

      // Ink bars
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(18, H / 2 - 16, 110, 8);
      ctx.fillStyle = '#FF3B30';
      ctx.fillRect(18, H / 2 - 16, 1.1 * ink.p2, 8);

      ctx.fillStyle = '#1E293B';
      ctx.fillRect(W - 128, H / 2 + 8, 110, 8);
      ctx.fillStyle = '#29B6F6';
      ctx.fillRect(W - 128, H / 2 + 8, 1.1 * ink.p1, 8);

      // Labels
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.font = 'bold 11px system-ui';
      ctx.textAlign = 'center';
      ctx.save();
      ctx.translate(W / 2, 34);
      if (flipTopPlayer && modeRef.current === 'local_2p') ctx.rotate(Math.PI);
      ctx.fillText(modeRef.current === 'vs_cpu' ? 'CPU ZONE' : 'DRAW HERE (RED)', 0, 0);
      ctx.restore();
      ctx.fillText('DRAW HERE (BLUE)', W / 2, H - 24);
      ctx.restore();

      // Ink segments
      for (const s of segs) {
        ctx.globalAlpha = Math.max(0.2, Math.min(1, s.life / 1.0));
        ctx.strokeStyle = s.p === 1 ? '#38BDF8' : '#FB7185';
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Trail & Plasma Orb
      for (let i = 0; i < trail.length; i++) {
        ctx.fillStyle = `rgba(250,204,21,${(i + 1) / (trail.length * 2.5)})`;
        ctx.beginPath();
        ctx.arc(trail[i].x, trail[i].y, ball.r * ((i + 1) / trail.length), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#FACC15';
      ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3; ctx.stroke();

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
    };
  }, [roundKey, flipTopPlayer]);

  return (
    <div className="w-full h-full flex items-center justify-center p-1">
      <canvas
        ref={canvasRef}
        className="h-full max-w-full aspect-[440/680] rounded-3xl border-[4px] border-zinc-950 shadow-[0_8px_0_#111] touch-none"
      />
    </div>
  );
};

/* ============================================================
   2. ORBIT DUEL (gravity_sling_2p)
   Newtonian planet gravity slingshot torpedo duel!
   ============================================================ */
export const OrbitDuel2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const modeRef = useRef(mode);
  const audioRef = useRef(audio);
  const onScoreRef = useRef(onScoreChange);
  const onGameOverRef = useRef(onGameOver);
  modeRef.current = mode;
  audioRef.current = audio;
  onScoreRef.current = onScoreChange;
  onGameOverRef.current = onGameOver;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 440;
    const H = 680;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const planets = [
      { x: 165, y: 295, r: 34, m: 240000, col: '#8B5CF6' },
      { x: 295, y: 400, r: 28, m: 185000, col: '#14B8A6' },
      { x: 220, y: 175, r: 19, m: 110000, col: '#F59E0B' },
    ];
    const ships = {
      1: { x: 220, y: 605, r: 22 },
      2: { x: 220, y: 78, r: 22 },
    };
    let turn: 1 | 2 = 1;
    let s1 = 0;
    let s2 = 0;
    let done = false;
    let drag: { x: number; y: number } | null = null;
    let shot: { x: number; y: number; vx: number; vy: number; owner: 1 | 2; age: number; trail: { x: number; y: number }[] } | null = null;
    let cpuDelay = 0.7;

    onScoreRef.current(0, 0, 'Blue: Pull & Curve Shot!');

    const accelAt = (px: number, py: number) => {
      let ax = 0;
      let ay = 0;
      for (const pl of planets) {
        const dx = pl.x - px;
        const dy = pl.y - py;
        const dSq = Math.max(400, dx * dx + dy * dy);
        const d = Math.sqrt(dSq);
        const f = pl.m / dSq;
        ax += (dx / d) * f;
        ay += (dy / d) * f;
      }
      return { ax, ay };
    };

    const fire = (owner: 1 | 2, vx: number, vy: number) => {
      const sh = ships[owner];
      shot = { x: sh.x, y: sh.y, vx, vy, owner, age: 0, trail: [] };
      audioRef.current.playShoot();
    };

    const onDown = (e: PointerEvent) => {
      if (done || shot) return;
      if (turn === 2 && modeRef.current === 'vs_cpu') return;
      e.preventDefault();
      audioRef.current.unlock();
      const pt = getCanvasCoords(canvas, e.clientX, e.clientY, W, H);
      canvas.setPointerCapture(e.pointerId);
      drag = pt;
    };

    const onMove = (e: PointerEvent) => {
      if (!drag) return;
      e.preventDefault();
      drag = getCanvasCoords(canvas, e.clientX, e.clientY, W, H);
    };

    const onUp = () => {
      if (!drag || shot || done) { drag = null; return; }
      const sh = ships[turn];
      const dx = sh.x - drag.x;
      const dy = sh.y - drag.y;
      const len = Math.min(180, Math.hypot(dx, dy));
      if (len > 16) {
        const mag = len * 2.55;
        fire(turn, (dx / Math.hypot(dx, dy)) * mag, (dy / Math.hypot(dx, dy)) * mag);
      }
      drag = null;
    };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);

    let last = performance.now();
    let raf = 0;

    const randomizePlanets = () => {
      planets[0].x = 120 + Math.random() * 80;
      planets[0].y = 260 + Math.random() * 80;
      planets[1].x = 250 + Math.random() * 90;
      planets[1].y = 350 + Math.random() * 90;
      planets[2].x = 140 + Math.random() * 160;
      planets[2].y = 165 + Math.random() * 55;
    };

    const tick = (now: number) => {
      const dt = Math.min(0.03, (now - last) / 1000);
      last = now;

      if (!done) {
        if (!shot && turn === 2 && modeRef.current === 'vs_cpu') {
          cpuDelay -= dt;
          if (cpuDelay <= 0) {
            const ang = (Math.random() < 0.5 ? -1 : 1) * (0.45 + Math.random() * 0.45);
            const spd = 270 + Math.random() * 110;
            fire(2, Math.sin(ang) * spd, Math.cos(ang) * spd);
            cpuDelay = 0.7;
          }
        }

        if (shot) {
          for (let sub = 0; sub < 4; sub++) {
            const sdt = dt * 0.25;
            const { ax, ay } = accelAt(shot.x, shot.y);
            shot.vx += ax * sdt;
            shot.vy += ay * sdt;
            shot.x += shot.vx * sdt;
            shot.y += shot.vy * sdt;
            shot.age += sdt;

            const foe: 1 | 2 = shot.owner === 1 ? 2 : 1;
            const foeShip = ships[foe];
            if (shot.age > 0.25 && Math.hypot(shot.x - foeShip.x, shot.y - foeShip.y) < foeShip.r + 7) {
              if (shot.owner === 1) s1++; else s2++;
              audioRef.current.playExplosion();
              shot = null;
              randomizePlanets();
              if (s1 >= 3 || s2 >= 3) {
                done = true;
                onScoreRef.current(s1, s2, 'Direct Orbit Hit!');
                onGameOverRef.current(s1 >= 3 ? 1 : 2, `${s1 >= 3 ? 'Blue' : 'Red'} Mastered Gravity!`, s1, s2);
              } else {
                turn = foe;
                onScoreRef.current(s1, s2, `${turn === 1 ? 'Blue' : 'Red'} Turn: Aim!`);
              }
              break;
            }
            const hitPlanet = planets.some((pl) => Math.hypot(shot!.x - pl.x, shot!.y - pl.y) < pl.r + 5);
            if (hitPlanet || shot.x < -30 || shot.x > W + 30 || shot.y < -30 || shot.y > H + 30 || shot.age > 4.2) {
              audioRef.current.playBounce();
              shot = null;
              turn = turn === 1 ? 2 : 1;
              onScoreRef.current(s1, s2, `${turn === 1 ? 'Blue' : 'Red'} Turn: Aim!`);
              break;
            }
          }
          if (shot) {
            shot.trail.push({ x: shot.x, y: shot.y });
            if (shot.trail.length > 36) shot.trail.shift();
          }
        }
      }

      // Draw space backdrop
      ctx.fillStyle = '#090B1A';
      ctx.fillRect(0, 0, W, H);

      // Stars
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      for (let i = 0; i < 42; i++) {
        const sx = (i * 97) % W;
        const sy = (i * 173 + 29) % H;
        ctx.fillRect(sx, sy, i % 3 === 0 ? 2 : 1.5, i % 3 === 0 ? 2 : 1.5);
      }

      // Gravity rings
      for (const pl of planets) {
        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(pl.x, pl.y, pl.r + 48, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = pl.col;
        ctx.beginPath(); ctx.arc(pl.x, pl.y, pl.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.beginPath(); ctx.arc(pl.x - pl.r * 0.3, pl.y - pl.r * 0.3, pl.r * 0.42, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#0F172A'; ctx.lineWidth = 3; ctx.stroke();
      }

      // Preview curve while dragging
      if (drag && !shot && !done) {
        const sh = ships[turn];
        const dx = sh.x - drag.x;
        const dy = sh.y - drag.y;
        const d = Math.hypot(dx, dy);
        if (d > 12) {
          const mag = Math.min(180, d) * 2.55;
          let px = sh.x;
          let py = sh.y;
          let pvx = (dx / d) * mag;
          let pvy = (dy / d) * mag;
          ctx.fillStyle = turn === 1 ? '#38BDF8' : '#FB7185';
          for (let step = 0; step < 30; step++) {
            const { ax, ay } = accelAt(px, py);
            pvx += ax * 0.032;
            pvy += ay * 0.032;
            px += pvx * 0.032;
            py += pvy * 0.032;
            ctx.globalAlpha = 1 - step / 34;
            ctx.beginPath(); ctx.arc(px, py, 3.2, 0, Math.PI * 2); ctx.fill();
          }
          ctx.globalAlpha = 1;
        }
      }

      // Ships
      ([1, 2] as const).forEach((p) => {
        const sh = ships[p];
        const active = turn === p && !shot && !done;
        if (active) {
          ctx.strokeStyle = p === 1 ? '#38BDF8' : '#FF3B30';
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(sh.x, sh.y, sh.r + 10 + Math.sin(now / 150) * 3, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.fillStyle = p === 1 ? '#29B6F6' : '#FF3B30';
        ctx.beginPath(); ctx.arc(sh.x, sh.y, sh.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = '#0F172A';
        ctx.beginPath(); ctx.arc(sh.x, sh.y + (p === 1 ? -6 : 6), 6, 0, Math.PI * 2); ctx.fill();
      });

      // Shot trail & orb
      if (shot) {
        ctx.strokeStyle = shot.owner === 1 ? '#38BDF8' : '#FB7185';
        ctx.lineWidth = 4;
        ctx.beginPath();
        shot.trail.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y);
        });
        ctx.stroke();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath(); ctx.arc(shot.x, shot.y, 7, 0, Math.PI * 2); ctx.fill();
      }

      // Turn prompt
      ctx.save();
      ctx.font = 'bold 12px system-ui';
      ctx.textAlign = 'center';
      ctx.fillStyle = turn === 1 ? '#7DD3FC' : '#FCA5A5';
      const labelY = turn === 2 ? 32 : H - 22;
      ctx.translate(W / 2, labelY);
      if (turn === 2 && flipTopPlayer && modeRef.current === 'local_2p') ctx.rotate(Math.PI);
      ctx.fillText(turn === 1 ? 'BLUE: DRAG & RELEASE SHOT' : modeRef.current === 'vs_cpu' ? 'CPU CALCULATING...' : 'RED: DRAG & RELEASE SHOT', 0, 0);
      ctx.restore();

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
    };
  }, [roundKey, flipTopPlayer]);

  return (
    <div className="w-full h-full flex items-center justify-center p-1">
      <canvas
        ref={canvasRef}
        className="h-full max-w-full aspect-[440/680] rounded-3xl border-[4px] border-zinc-950 shadow-[0_8px_0_#111] touch-none"
      />
    </div>
  );
};

/* ============================================================
   3. SAND TUNNELS (sand_dig_2p)
   Carve destructible sand so golden gems roll into your hopper!
   ============================================================ */
export const SandTunnels2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const modeRef = useRef(mode);
  const audioRef = useRef(audio);
  const onScoreRef = useRef(onScoreChange);
  const onGameOverRef = useRef(onGameOver);
  modeRef.current = mode;
  audioRef.current = audio;
  onScoreRef.current = onScoreChange;
  onGameOverRef.current = onGameOver;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 440;
    const H = 680;
    const COLS = 44;
    const ROWS = 68;
    const CELL = 10;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 0 = dug/open, 1 = sand, 2 = solid wall
    const grid = new Uint8Array(COLS * ROWS);
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (x === 0 || x === COLS - 1 || x === COLS / 2 - 1 || x === COLS / 2) grid[y * COLS + x] = 2;
        else if (y > 6 && y < ROWS - 7) grid[y * COLS + x] = 1;
      }
    }

    type Gem = { x: number; y: number; vx: number; vy: number; kind: 'gem' | 'bomb'; lane: 1 | 2 };
    const gems: Gem[] = [];
    const spawnGems = (lane: 1 | 2) => {
      const baseCol = lane === 1 ? 3 : COLS / 2 + 2;
      for (let i = 0; i < 10; i++) {
        gems.push({
          x: (baseCol + Math.random() * 15) * CELL,
          y: (1.8 + Math.random() * 3.5) * CELL,
          vx: 0,
          vy: 0,
          kind: i === 4 ? 'bomb' : 'gem',
          lane,
        });
      }
    };
    spawnGems(1);
    spawnGems(2);

    const carveAt = (px: number, py: number, rad = 22) => {
      const gx0 = Math.max(0, Math.floor((px - rad) / CELL));
      const gx1 = Math.min(COLS - 1, Math.floor((px + rad) / CELL));
      const gy0 = Math.max(0, Math.floor((py - rad) / CELL));
      const gy1 = Math.min(ROWS - 1, Math.floor((py + rad) / CELL));
      for (let y = gy0; y <= gy1; y++) {
        for (let x = gx0; x <= gx1; x++) {
          if (grid[y * COLS + x] === 1 && Math.hypot(x * CELL + 5 - px, y * CELL + 5 - py) < rad) {
            grid[y * COLS + x] = 0;
          }
        }
      }
    };

    let s1 = 0;
    let s2 = 0;
    let done = false;
    let cpuY = 85;
    let cpuX = 330;
    const pointers = new Set<number>();

    const onDown = (e: PointerEvent) => {
      if (done) return;
      e.preventDefault();
      audioRef.current.unlock();
      pointers.add(e.pointerId);
      canvas.setPointerCapture(e.pointerId);
      const pt = getCanvasCoords(canvas, e.clientX, e.clientY, W, H);
      if (pt.x > W / 2 && modeRef.current === 'vs_cpu') return;
      carveAt(pt.x, pt.y);
    };
    const onMove = (e: PointerEvent) => {
      if (!pointers.has(e.pointerId) || done) return;
      e.preventDefault();
      const pt = getCanvasCoords(canvas, e.clientX, e.clientY, W, H);
      if (pt.x > W / 2 && modeRef.current === 'vs_cpu') return;
      carveAt(pt.x, pt.y);
    };
    const onUp = (e: PointerEvent) => pointers.delete(e.pointerId);

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);

    onScoreRef.current(0, 0, 'Dig Left=Blue, Right=Red!');

    let last = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;

      if (!done) {
        if (modeRef.current === 'vs_cpu') {
          cpuY += dt * 78;
          cpuX = 330 + Math.sin(cpuY * 0.04) * 58;
          carveAt(cpuX, cpuY, 22);
          if (cpuY > H - 90) cpuY = 85;
        }

        for (let i = gems.length - 1; i >= 0; i--) {
          const g = gems[i];
          g.vy += 320 * dt;
          const nx = g.x + g.vx * dt;
          const ny = g.y + g.vy * dt;
          const gx = Math.max(0, Math.min(COLS - 1, Math.floor(nx / CELL)));
          const gy = Math.max(0, Math.min(ROWS - 1, Math.floor((ny + 8) / CELL)));
          if (grid[gy * COLS + gx] !== 0) {
            g.vy *= 0.2;
            const leftOpen = gx > 1 && grid[gy * COLS + gx - 1] === 0;
            const rightOpen = gx < COLS - 2 && grid[gy * COLS + gx + 1] === 0;
            if (leftOpen) g.vx -= 140 * dt;
            else if (rightOpen) g.vx += 140 * dt;
            else g.vx *= 0.6;
          } else {
            g.x = nx;
            g.y = ny;
          }
          const minX = g.lane === 1 ? 18 : W / 2 + 18;
          const maxX = g.lane === 1 ? W / 2 - 18 : W - 18;
          g.x = Math.max(minX, Math.min(maxX, g.x));

          if (g.y > H - 46) {
            if (g.kind === 'gem') {
              if (g.lane === 1) s1++; else s2++;
              audioRef.current.playCoin();
            } else {
              if (g.lane === 1) s1 = Math.max(0, s1 - 1); else s2 = Math.max(0, s2 - 1);
              audioRef.current.playHit();
            }
            gems.splice(i, 1);
            onScoreRef.current(s1, s2, 'First to 8 Gems!');
            if (s1 >= 8 || s2 >= 8) {
              done = true;
              onGameOverRef.current(s1 >= 8 ? 1 : 2, `${s1 >= 8 ? 'Blue' : 'Red'} Dug to Victory!`, s1, s2);
            }
          }
        }
        // Respawn extra gems if lane runs low
        ([1, 2] as const).forEach((lane) => {
          if (gems.filter((g) => g.lane === lane && g.kind === 'gem').length < 4 && !done) {
            const baseCol = lane === 1 ? 3 : COLS / 2 + 2;
            gems.push({ x: (baseCol + Math.random() * 15) * CELL, y: 24, vx: 0, vy: 0, kind: 'gem', lane });
          }
        });
      }

      // Render cave
      ctx.fillStyle = '#1E1B4B';
      ctx.fillRect(0, 0, W, H);

      for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
          const v = grid[y * COLS + x];
          if (v === 1) {
            ctx.fillStyle = (x + y) % 2 === 0 ? '#EAB308' : '#CA8A04';
            ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
          } else if (v === 2) {
            ctx.fillStyle = '#334155';
            ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
          }
        }
      }

      // Hoppers
      ctx.fillStyle = '#0284C7';
      ctx.fillRect(10, H - 52, W / 2 - 20, 46);
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(W / 2 + 10, H - 52, W / 2 - 20, 46);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 14px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(`BLUE ${s1}/8`, W * 0.25, H - 24);
      ctx.save();
      ctx.translate(W * 0.75, H - 24);
      if (flipTopPlayer && modeRef.current === 'local_2p') ctx.rotate(Math.PI);
      ctx.fillText(`${modeRef.current === 'vs_cpu' ? 'CPU' : 'RED'} ${s2}/8`, 0, 0);
      ctx.restore();

      // Gems & bombs
      for (const g of gems) {
        if (g.kind === 'gem') {
          ctx.fillStyle = '#38BDF8';
          ctx.beginPath();
          ctx.moveTo(g.x, g.y - 9); ctx.lineTo(g.x + 8, g.y); ctx.lineTo(g.x, g.y + 9); ctx.lineTo(g.x - 8, g.y);
          ctx.closePath(); ctx.fill();
          ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2; ctx.stroke();
        } else {
          ctx.fillStyle = '#18181B';
          ctx.beginPath(); ctx.arc(g.x, g.y, 9, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#EF4444'; ctx.lineWidth = 2.5; ctx.stroke();
        }
      }

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
    };
  }, [roundKey, flipTopPlayer]);

  return (
    <div className="w-full h-full flex items-center justify-center p-1">
      <canvas
        ref={canvasRef}
        className="h-full max-w-full aspect-[440/680] rounded-3xl border-[4px] border-zinc-950 shadow-[0_8px_0_#111] touch-none"
      />
    </div>
  );
};

/* ============================================================
   4. TETHER CUT (rope_cut_2p)
   Take turns cutting ONE rope so prizes drop into your basket!
   ============================================================ */
export const TetherCut2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const modeRef = useRef(mode);
  const audioRef = useRef(audio);
  const onScoreRef = useRef(onScoreChange);
  const onGameOverRef = useRef(onGameOver);
  modeRef.current = mode;
  audioRef.current = audio;
  onScoreRef.current = onScoreChange;
  onGameOverRef.current = onGameOver;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 440;
    const H = 680;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    type Obj = { x: number; y: number; vx: number; vy: number; kind: 'star' | 'bomb'; alive: boolean };
    type Rope = { ax: number; ay: number; objIdx: number; len: number; cut: boolean };
    let objs: Obj[] = [];
    let ropes: Rope[] = [];
    let turn: 1 | 2 = 1;
    let s1 = 0;
    let s2 = 0;
    let done = false;
    let cpuTimer = 0.7;

    const spawnCluster = () => {
      objs = [
        { x: 140, y: 240, vx: 0, vy: 0, kind: 'star', alive: true },
        { x: 220, y: 290, vx: 0, vy: 0, kind: 'star', alive: true },
        { x: 300, y: 240, vx: 0, vy: 0, kind: 'bomb', alive: true },
      ];
      ropes = [
        { ax: 80, ay: 100, objIdx: 0, len: 155, cut: false },
        { ax: 220, ay: 90, objIdx: 0, len: 170, cut: false },
        { ax: 130, ay: 120, objIdx: 1, len: 195, cut: false },
        { ax: 310, ay: 120, objIdx: 1, len: 195, cut: false },
        { ax: 220, ay: 90, objIdx: 2, len: 175, cut: false },
        { ax: 360, ay: 100, objIdx: 2, len: 155, cut: false },
      ];
    };
    spawnCluster();
    onScoreRef.current(0, 0, 'Blue: Cut ONE Rope!');

    const cutRope = (idx: number) => {
      if (ropes[idx].cut) return;
      ropes[idx].cut = true;
      audioRef.current.playDash();
      turn = turn === 1 ? 2 : 1;
      onScoreRef.current(s1, s2, `${turn === 1 ? 'Blue' : 'Red'} Turn: Slice a Rope!`);
    };

    const onDown = (e: PointerEvent) => {
      if (done || (turn === 2 && modeRef.current === 'vs_cpu')) return;
      e.preventDefault();
      audioRef.current.unlock();
      const pt = getCanvasCoords(canvas, e.clientX, e.clientY, W, H);
      let best = -1;
      let bestD = 32;
      ropes.forEach((r, idx) => {
        if (r.cut) return;
        const o = objs[r.objIdx];
        if (!o.alive) return;
        const dx = o.x - r.ax;
        const dy = o.y - r.ay;
        const lsq = dx * dx + dy * dy || 1;
        const t = Math.max(0, Math.min(1, ((pt.x - r.ax) * dx + (pt.y - r.ay) * dy) / lsq));
        const d = Math.hypot(pt.x - (r.ax + dx * t), pt.y - (r.ay + dy * t));
        if (d < bestD) { bestD = d; best = idx; }
      });
      if (best >= 0) cutRope(best);
    };
    canvas.addEventListener('pointerdown', onDown);

    let last = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.03, (now - last) / 1000);
      last = now;

      if (!done) {
        if (turn === 2 && modeRef.current === 'vs_cpu') {
          cpuTimer -= dt;
          if (cpuTimer <= 0) {
            const avail = ropes.map((r, i) => (!r.cut && objs[r.objIdx].alive ? i : -1)).filter((i) => i >= 0);
            if (avail.length) cutRope(avail[Math.floor(Math.random() * avail.length)]);
            cpuTimer = 0.85;
          }
        }

        // Physics
        for (const o of objs) {
          if (!o.alive) continue;
          o.vy += 420 * dt;
          o.x += o.vx * dt;
          o.y += o.vy * dt;
          o.vx *= Math.pow(0.88, dt * 60 * 0.1);
        }
        for (let iter = 0; iter < 3; iter++) {
          for (const r of ropes) {
            if (r.cut) continue;
            const o = objs[r.objIdx];
            if (!o.alive) continue;
            const dx = o.x - r.ax;
            const dy = o.y - r.ay;
            const d = Math.hypot(dx, dy) || 1;
            if (d > r.len) {
              const nx = dx / d;
              const ny = dy / d;
              o.x = r.ax + nx * r.len;
              o.y = r.ay + ny * r.len;
              const dot = o.vx * nx + o.vy * ny;
              if (dot > 0) {
                o.vx -= dot * nx * 1.1;
                o.vy -= dot * ny * 1.1;
              }
            }
          }
        }

        for (const o of objs) {
          if (!o.alive) continue;
          if (o.y > H - 72) {
            o.alive = false;
            const caughtBy: 1 | 2 = o.x < W / 2 ? 1 : 2;
            if (o.kind === 'star') {
              if (caughtBy === 1) s1++; else s2++;
              audioRef.current.playCoin();
            } else {
              if (caughtBy === 1) s2++; else s1++;
              audioRef.current.playExplosion();
            }
            onScoreRef.current(s1, s2, 'First to 5 Stars!');
            if (s1 >= 5 || s2 >= 5) {
              done = true;
              onGameOverRef.current(s1 >= 5 ? 1 : 2, `${s1 >= 5 ? 'Blue' : 'Red'} Caught the Prize!`, s1, s2);
            }
          }
        }

        if (!done && objs.every((o) => !o.alive)) spawnCluster();
      }

      // Draw
      ctx.fillStyle = '#064E3B';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 2;
      for (let gx = 40; gx < W; gx += 40) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }

      // Baskets
      ctx.fillStyle = '#0284C7';
      ctx.fillRect(10, H - 72, W / 2 - 16, 62);
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(W / 2 + 6, H - 72, W / 2 - 16, 62);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 14px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(`BLUE BASKET (${s1}/5)`, W * 0.25, H - 36);
      ctx.save();
      ctx.translate(W * 0.75, H - 36);
      if (flipTopPlayer && modeRef.current === 'local_2p') ctx.rotate(Math.PI);
      ctx.fillText(`${modeRef.current === 'vs_cpu' ? 'CPU' : 'RED'} BASKET (${s2}/5)`, 0, 0);
      ctx.restore();

      // Ropes
      for (const r of ropes) {
        if (r.cut) continue;
        const o = objs[r.objIdx];
        if (!o.alive) continue;
        ctx.strokeStyle = '#FDE68A';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(r.ax, r.ay); ctx.lineTo(o.x, o.y); ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath(); ctx.arc(r.ax, r.ay, 8, 0, Math.PI * 2); ctx.fill();
      }

      // Objects
      for (const o of objs) {
        if (!o.alive) continue;
        if (o.kind === 'star') {
          ctx.fillStyle = '#FACC15';
          ctx.beginPath();
          for (let i = 0; i < 10; i++) {
            const rad = i % 2 === 0 ? 22 : 10;
            const a = (i * Math.PI) / 5 - Math.PI / 2;
            const px = o.x + Math.cos(a) * rad;
            const py = o.y + Math.sin(a) * rad;
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath(); ctx.fill();
          ctx.strokeStyle = '#18181B'; ctx.lineWidth = 3; ctx.stroke();
        } else {
          ctx.fillStyle = '#18181B';
          ctx.beginPath(); ctx.arc(o.x, o.y, 19, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#EF4444'; ctx.lineWidth = 3; ctx.stroke();
          ctx.fillStyle = '#FACC15';
          ctx.beginPath(); ctx.arc(o.x, o.y - 20, 5, 0, Math.PI * 2); ctx.fill();
        }
      }

      ctx.save();
      ctx.font = 'bold 13px system-ui';
      ctx.fillStyle = turn === 1 ? '#7DD3FC' : '#FCA5A5';
      ctx.textAlign = 'center';
      ctx.translate(W / 2, turn === 2 ? 36 : 64);
      if (turn === 2 && flipTopPlayer && modeRef.current === 'local_2p') ctx.rotate(Math.PI);
      ctx.fillText(turn === 1 ? 'BLUE TURN: TAP A ROPE TO CUT' : 'RED TURN: TAP A ROPE TO CUT', 0, 0);
      ctx.restore();

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
    };
  }, [roundKey, flipTopPlayer]);

  return (
    <div className="w-full h-full flex items-center justify-center p-1">
      <canvas
        ref={canvasRef}
        className="h-full max-w-full aspect-[440/680] rounded-3xl border-[4px] border-zinc-950 shadow-[0_8px_0_#111] touch-none"
      />
    </div>
  );
};

/* ============================================================
   5. POLARITY CLASH (magnet_maze_2p)
   Flip N/S polarity to attract or blast magnetic steel orbs!
   ============================================================ */
export const PolarityClash2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const joy1 = useRef({ x: 0, y: 0 });
  const joy2 = useRef({ x: 0, y: 0 });
  const [pole1, setPole1] = useState<'N' | 'S'>('N');
  const [pole2, setPole2] = useState<'N' | 'S'>('S');
  const poleRef = useRef<{ p1: 'N' | 'S'; p2: 'N' | 'S' }>({ p1: 'N', p2: 'S' });
  const modeRef = useRef(mode);
  const audioRef = useRef(audio);
  const onScoreRef = useRef(onScoreChange);
  const onGameOverRef = useRef(onGameOver);
  modeRef.current = mode;
  audioRef.current = audio;
  onScoreRef.current = onScoreChange;
  onGameOverRef.current = onGameOver;

  const flipPole = (p: 1 | 2) => {
    audioRef.current.unlock();
    audioRef.current.playUiClick();
    if (p === 1) {
      const next = poleRef.current.p1 === 'N' ? 'S' : 'N';
      poleRef.current.p1 = next;
      setPole1(next);
    } else {
      const next = poleRef.current.p2 === 'N' ? 'S' : 'N';
      poleRef.current.p2 = next;
      setPole2(next);
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 440;
    const H = 560;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const p1 = { x: W / 2, y: H - 105, vx: 0, vy: 0, r: 22 };
    const p2 = { x: W / 2, y: 105, vx: 0, vy: 0, r: 22 };
    const orb = { x: W / 2, y: H / 2, vx: 0, vy: 0, r: 16 };
    let s1 = 0;
    let s2 = 0;
    let done = false;
    onScoreRef.current(0, 0, 'Flip N/S Pole to Pull or Blast!');

    let last = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;

      if (!done) {
        p1.vx += joy1.current.x * 900 * dt;
        p1.vy += joy1.current.y * 900 * dt;

        if (modeRef.current === 'vs_cpu') {
          const dx = orb.x - p2.x;
          const dy = orb.y - p2.y;
          const d = Math.hypot(dx, dy) || 1;
          p2.vx += (dx / d) * 650 * dt;
          p2.vy += (dy / d) * 650 * dt;
          poleRef.current.p2 = orb.y > p2.y ? 'N' : 'S';
        } else {
          // Raw screen coordinates from PhoneJoystick
          p2.vx += joy2.current.x * 900 * dt;
          p2.vy += joy2.current.y * 900 * dt;
        }

        // Magnetic repulsion/attraction between pucks
        const mdx = p2.x - p1.x;
        const mdy = p2.y - p1.y;
        const md = Math.max(48, Math.hypot(mdx, mdy));
        if (md < 180) {
          const same = poleRef.current.p1 === poleRef.current.p2 ? 1 : -1;
          const f = (same * 9500000) / (md * md * md);
          p1.vx -= mdx * f * dt; p1.vy -= mdy * f * dt;
          p2.vx += mdx * f * dt; p2.vy += mdy * f * dt;
        }

        // Each puck pulls orb (N pulls toward self, S blasts orb away!)
        ([ [p1, poleRef.current.p1], [p2, poleRef.current.p2] ] as const).forEach(([pl, pole]) => {
          const odx = orb.x - pl.x;
          const ody = orb.y - pl.y;
          const od = Math.max(38, Math.hypot(odx, ody));
          if (od < 165) {
            const sign = pole === 'N' ? -1 : 1; // N = attract, S = repel blast
            const f = (sign * 34000) / (od * od);
            orb.vx += (odx / od) * f * dt;
            orb.vy += (ody / od) * f * dt;
          }
        });

        [p1, p2, orb].forEach((b) => {
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          const damp = Math.pow(0.18, dt);
          b.vx *= damp; b.vy *= damp;
          if (b.x < b.r + 12) { b.x = b.r + 12; b.vx = Math.abs(b.vx) * 0.8; }
          if (b.x > W - b.r - 12) { b.x = W - b.r - 12; b.vx = -Math.abs(b.vx) * 0.8; }
        });
        p1.y = Math.max(H / 2 + 24, Math.min(H - 36, p1.y));
        p2.y = Math.max(36, Math.min(H / 2 - 24, p2.y));

        if (orb.y < 22) {
          s1++; audioRef.current.playScore(); orb.x = W / 2; orb.y = H / 2; orb.vx = 0; orb.vy = 0;
          onScoreRef.current(s1, s2, 'Blue Magnetic Goal!');
          if (s1 >= 5) { done = true; onGameOverRef.current(1, 'Blue Won Polarity Clash!', s1, s2); }
        } else if (orb.y > H - 22) {
          s2++; audioRef.current.playScore(); orb.x = W / 2; orb.y = H / 2; orb.vx = 0; orb.vy = 0;
          onScoreRef.current(s1, s2, 'Red Magnetic Goal!');
          if (s2 >= 5) { done = true; onGameOverRef.current(2, 'Red Won Polarity Clash!', s1, s2); }
        }
      }

      // Draw
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(255,255,255,0.1)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(12, H / 2); ctx.lineTo(W - 12, H / 2); ctx.stroke();

      // Goal zones
      ctx.fillStyle = '#FF3B30';
      ctx.fillRect(110, 4, W - 220, 14);
      ctx.fillStyle = '#29B6F6';
      ctx.fillRect(110, H - 18, W - 220, 14);

      // Draw magnetic field rings & pucks
      ([ [p1, poleRef.current.p1, '#29B6F6'], [p2, poleRef.current.p2, '#FF3B30'] ] as const).forEach(([pl, pole, col]) => {
        ctx.strokeStyle = pole === 'N' ? 'rgba(56,189,248,0.35)' : 'rgba(251,113,133,0.45)';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(pl.x, pl.y, 44 + ((now * 0.06) % 24), 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(pl.x, pl.y, pl.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 16px system-ui';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(pole === 'N' ? 'PULL' : 'PUSH', pl.x, pl.y);
      });

      // Steel orb
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath(); ctx.arc(orb.x, orb.y, orb.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#0F172A'; ctx.lineWidth = 3; ctx.stroke();

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(raf);
  }, [roundKey]);

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU MAGNET BOT"
      topControls={
        <>
          <PhoneJoystick colorHex="#FF3B30" label="MOVE" flipped={flipTopPlayer} onChange={(x, y) => { joy2.current = { x, y }; }} />
          <button type="button" onPointerDown={(e) => { e.preventDefault(); flipPole(2); }} className={`px-6 py-4 rounded-2xl border-[3px] border-zinc-950 font-display font-bold text-sm shadow-[0_4px_0_#111] cursor-pointer ${pole2 === 'N' ? 'bg-sky-400 text-zinc-950' : 'bg-rose-500 text-white'}`}>
            {pole2 === 'N' ? 'PULL (N)' : 'PUSH (S)'}
          </button>
        </>
      }
      bottomControls={
        <>
          <PhoneJoystick colorHex="#29B6F6" label="MOVE" onChange={(x, y) => { joy1.current = { x, y }; }} />
          <button type="button" onPointerDown={(e) => { e.preventDefault(); flipPole(1); }} className={`px-6 py-4 rounded-2xl border-[3px] border-zinc-950 font-display font-bold text-sm shadow-[0_4px_0_#111] cursor-pointer ${pole1 === 'N' ? 'bg-sky-400 text-zinc-950' : 'bg-rose-500 text-white'}`}>
            {pole1 === 'N' ? 'PULL (N)' : 'PUSH (S)'}
          </button>
        </>
      }
      centerContent={
        <canvas ref={canvasRef} className="h-full max-w-full aspect-[440/560] rounded-3xl border-[4px] border-zinc-950 shadow-[0_6px_0_#111] touch-none" />
      }
    />
  );
};
