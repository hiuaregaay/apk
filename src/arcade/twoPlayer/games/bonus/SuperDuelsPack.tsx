import React, { useEffect, useRef } from 'react';
import { TwoPlayerGameProps } from '../../TwoPlayerProps';
import { SplitPhoneFrame } from '../../components/SplitPhoneFrame';
import { PhoneJoystick } from '../../components/PhoneJoystick';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/* ============================================================
   1. LASER RICOCHET (laser_maze_2p) — VERTICAL PORTRAIT TOP-VIEW
   P2 Red cannon at TOP, P1 Blue cannon at BOTTOM.
   Tap any of the 4 glowing center mirrors to rotate 90°!
   ============================================================ */
export const LaserRicochet2P: React.FC<TwoPlayerGameProps> = ({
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

  const p1Move = useRef(0);
  const p2Move = useRef(0);
  const fireQueue = useRef({ p1: false, p2: false });
  const keysRef = useRef<Set<string>>(new Set());
  const rotateIdxRef = useRef<((idx: number) => void) | null>(null);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      keysRef.current.add(k);
      if (k === 'f' || k === ' ') fireQueue.current.p1 = true;
      if (k === 'k' || k === 'enter') fireQueue.current.p2 = true;
    };
    const up = (e: KeyboardEvent) => keysRef.current.delete(e.key.toLowerCase());
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      keysRef.current.clear();
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 520;
    const H = 740;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const WIN = 5;
    let p1X = W / 2;
    let p2X = W / 2;
    let p1Cd = 0;
    let p2Cd = 0;
    let s1 = 0;
    let s2 = 0;
    let ended = false;
    let shake = 0;
    let cpuTimer = 0.5;
    let cpuTargetX = W / 2;

    const mirrors = [
      { x: 150, y: 265, slash: 1 as 1 | -1, pulse: 0 },
      { x: 370, y: 265, slash: -1 as 1 | -1, pulse: 0 },
      { x: 150, y: 475, slash: -1 as 1 | -1, pulse: 0 },
      { x: 370, y: 475, slash: 1 as 1 | -1, pulse: 0 },
    ];
    const centerBlock = { x: W / 2 - 44, y: H / 2 - 22, w: 88, h: 44 };
    const beams: { pts: { x: number; y: number }[]; color: string; life: number }[] = [];
    const sparks: { x: number; y: number; vx: number; vy: number; life: number; color: string }[] = [];

    onScoreRef.current(0, 0, `First to ${WIN} Hits · Tap Mirrors!`);

    rotateIdxRef.current = (idx: number) => {
      if (ended || !mirrors[idx]) return;
      mirrors[idx].slash = mirrors[idx].slash === 1 ? -1 : 1;
      mirrors[idx].pulse = 1;
      audioRef.current.playWoodTap();
    };

    const traceLaser = (owner: 1 | 2, startX: number) => {
      let x = startX;
      let y = owner === 1 ? H - 62 : 62;
      let vx = 0;
      let vy = owner === 1 ? -1 : 1;
      const pts = [{ x, y }];
      let hit: 1 | 2 | null = null;
      let lastMirror = -1;

      for (let b = 0; b < 7; b++) {
        let bounced = false;
        for (let step = 0; step < 300; step++) {
          x += vx * 5;
          y += vy * 5;

          if (x <= 18) { x = 18; vx = Math.abs(vx); pts.push({ x, y }); bounced = true; lastMirror = -1; break; }
          if (x >= W - 18) { x = W - 18; vx = -Math.abs(vx); pts.push({ x, y }); bounced = true; lastMirror = -1; break; }

          if (x > centerBlock.x && x < centerBlock.x + centerBlock.w && y > centerBlock.y && y < centerBlock.y + centerBlock.h) {
            pts.push({ x, y }); return { pts, hit: null };
          }

          for (let i = 0; i < mirrors.length; i++) {
            if (i === lastMirror) continue;
            const m = mirrors[i];
            if (Math.abs(x - m.x) < 18 && Math.abs(y - m.y) < 18) {
              x = m.x; y = m.y; pts.push({ x, y });
              if (m.slash === 1) { const nvx = -vy; vy = -vx; vx = nvx; }
              else { const nvx = vy; vy = vx; vx = nvx; }
              lastMirror = i; bounced = true; break;
            }
          }
          if (bounced) break;

          if (y <= 54) {
            pts.push({ x, y: 40 });
            if (Math.abs(x - p2X) <= 38) hit = 2;
            return { pts, hit };
          }
          if (y >= H - 54) {
            pts.push({ x, y: H - 40 });
            if (Math.abs(x - p1X) <= 38) hit = 1;
            return { pts, hit };
          }
        }
        if (!bounced) break;
      }
      pts.push({ x, y });
      return { pts, hit };
    };

    const fire = (owner: 1 | 2) => {
      if (ended) return;
      const res = traceLaser(owner, owner === 1 ? p1X : p2X);
      beams.push({ pts: res.pts, color: owner === 1 ? '#38BDF8' : '#FB7185', life: 0.36 });
      audioRef.current.playLaser();
      if (res.hit && res.hit !== owner) {
        const hx = res.hit === 1 ? p1X : p2X;
        const hy = res.hit === 1 ? H - 40 : 40;
        shake = 10;
        for (let i = 0; i < 18; i++) {
          const a = Math.random() * Math.PI * 2;
          const spd = 90 + Math.random() * 220;
          sparks.push({ x: hx, y: hy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, life: 0.5, color: '#FFC107' });
        }
        if (owner === 1) s1++; else s2++;
        audioRef.current.playExplosion();
        onScoreRef.current(s1, s2, `First to ${WIN} · ${owner === 1 ? 'Blue' : modeRef.current === 'vs_cpu' ? 'CPU' : 'Red'} Hit!`);
        if (s1 >= WIN || s2 >= WIN) {
          ended = true; audioRef.current.playVictory();
          const w: 1 | 2 = s1 >= WIN ? 1 : 2;
          setTimeout(() => onGameOverRef.current(w, `${w === 1 ? 'Blue P1' : modeRef.current === 'vs_cpu' ? 'CPU' : 'Red P2'} zapped the core!`, s1, s2), 550);
        }
      }
    };

    let raf = 0;
    let last = performance.now();
    const tick = (ts: number) => {
      const dt = Math.min(0.032, (ts - last) / 1000);
      last = ts;
      const keys = keysRef.current;

      if (!ended) {
        const d1 = p1Move.current !== 0 ? p1Move.current : (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0);
        p1X = clamp(p1X + d1 * 290 * dt, 58, W - 58);

        if (modeRef.current === 'local_2p') {
          const d2 = p2Move.current !== 0 ? p2Move.current : (keys.has('arrowright') ? 1 : 0) - (keys.has('arrowleft') ? 1 : 0);
          p2X = clamp(p2X + d2 * 290 * dt, 58, W - 58);
        } else {
          cpuTimer -= dt;
          if (cpuTimer <= 0) {
            cpuTimer = 0.45 + Math.random() * 0.5;
            cpuTargetX = clamp(Math.random() < 0.5 ? mirrors[Math.floor(Math.random() * 2)].x : p1X + (Math.random() - 0.5) * 60, 64, W - 64);
            if (Math.random() < 0.3) {
              const mi = Math.floor(Math.random() * mirrors.length);
              mirrors[mi].slash = mirrors[mi].slash === 1 ? -1 : 1;
              mirrors[mi].pulse = 1;
            }
          }
          const diff = cpuTargetX - p2X;
          p2X = clamp(p2X + Math.sign(diff) * Math.min(Math.abs(diff), 210 * dt), 58, W - 58);
          if (p2Cd <= 0 && traceLaser(2, p2X).hit === 1) { fire(2); p2Cd = 0.9; }
          else if (p2Cd <= 0 && Math.random() < 0.015) { fire(2); p2Cd = 1.1; }
        }

        if (p1Cd > 0) p1Cd -= dt;
        if (p2Cd > 0) p2Cd -= dt;
        if (fireQueue.current.p1) { fireQueue.current.p1 = false; if (p1Cd <= 0) { fire(1); p1Cd = 0.52; } }
        if (fireQueue.current.p2) { fireQueue.current.p2 = false; if (modeRef.current === 'local_2p' && p2Cd <= 0) { fire(2); p2Cd = 0.52; } }
      }

      for (const m of mirrors) m.pulse = Math.max(0, m.pulse - dt * 3);
      for (let i = beams.length - 1; i >= 0; i--) { beams[i].life -= dt; if (beams[i].life <= 0) beams.splice(i, 1); }
      for (let i = sparks.length - 1; i >= 0; i--) { sparks[i].x += sparks[i].vx * dt; sparks[i].y += sparks[i].vy * dt; sparks[i].life -= dt; if (sparks[i].life <= 0) sparks.splice(i, 1); }
      if (shake > 0) shake *= Math.pow(0.01, dt);

      ctx.save();
      if (shake > 0.3) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      ctx.fillStyle = '#0B1120'; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(56,189,248,0.12)'; ctx.lineWidth = 1.5;
      for (let gx = 40; gx < W; gx += 40) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
      for (let gy = 40; gy < H; gy += 40) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }
      ctx.strokeStyle = '#334155'; ctx.lineWidth = 10; ctx.strokeRect(5, 5, W - 10, H - 10);

      // Center block
      ctx.fillStyle = '#1E293B'; ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(centerBlock.x, centerBlock.y, centerBlock.w, centerBlock.h, 10); ctx.fill(); ctx.stroke();

      // Dashed previews
      for (const [owner, sx, col] of [[1, p1X, 'rgba(56,189,248,0.28)'], [2, p2X, 'rgba(251,113,133,0.28)']] as const) {
        const res = traceLaser(owner, sx);
        ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.setLineDash([7, 7]);
        ctx.beginPath(); res.pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y))); ctx.stroke();
        ctx.setLineDash([]);
      }

      // Mirrors
      for (const m of mirrors) {
        ctx.save(); ctx.translate(m.x, m.y);
        const s = 1 + m.pulse * 0.25; ctx.scale(s, s);
        ctx.fillStyle = 'rgba(250,204,21,0.14)'; ctx.strokeStyle = 'rgba(250,204,21,0.55)'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(0, 0, 29, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.rotate(m.slash === 1 ? -Math.PI / 4 : Math.PI / 4);
        ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 9; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(24, 0); ctx.stroke();
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3; ctx.stroke();
        ctx.restore();
      }

      // Beams
      for (const b of beams) {
        const alpha = b.life / 0.36;
        ctx.save(); ctx.globalAlpha = alpha;
        ctx.strokeStyle = b.color; ctx.lineWidth = 14 * alpha + 4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath(); b.pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y))); ctx.stroke();
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 4; ctx.stroke();
        ctx.restore();
      }

      const drawCore = (x: number, y: number, color: string, label: string, dirY: 1 | -1, cd: number) => {
        ctx.save(); ctx.translate(x, y);
        ctx.fillStyle = color; ctx.strokeStyle = '#FFF'; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.roundRect(-34, -20, 68, 40, 14); ctx.fill(); ctx.stroke();
        ctx.fillStyle = cd > 0 ? '#64748B' : '#FACC15';
        ctx.fillRect(-8, dirY === 1 ? 16 : -28, 16, 12);
        ctx.fillStyle = '#0F172A'; ctx.font = '900 16px Fredoka, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(label, 0, 6);
        ctx.restore();
      };
      drawCore(p2X, 40, '#FF3B30', modeRef.current === 'vs_cpu' ? 'AI' : 'P2', 1, p2Cd);
      drawCore(p1X, H - 40, '#29B6F6', 'P1', -1, p1Cd);

      for (const s of sparks) {
        ctx.globalAlpha = Math.max(0, s.life * 2);
        ctx.fillStyle = s.color; ctx.beginPath(); ctx.arc(s.x, s.y, 4.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [roundKey]);

  const handleTap = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 520;
    const y = ((e.clientY - rect.top) / rect.height) * 740;
    [[150, 265], [370, 265], [150, 475], [370, 475]].forEach(([mx, my], idx) => {
      if (Math.hypot(x - mx, y - my) < 58) rotateIdxRef.current?.(idx);
    });
  };

  // Flip left/right sign for P2 when rotated 180°
  const p2Dir = flipTopPlayer ? -1 : 1;

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU CORE · TAP MIRRORS!"
      topControls={
        <>
          <div className="flex items-center gap-2">
            <button type="button" onPointerDown={() => (p2Move.current = -1 * p2Dir)} onPointerUp={() => (p2Move.current = 0)} onPointerLeave={() => (p2Move.current = 0)} onPointerCancel={() => (p2Move.current = 0)} className="w-14 h-12 rounded-xl bg-slate-700 text-white font-bold text-lg border-2 border-zinc-950 shadow-[0_3px_0_#111] active:translate-y-0.5 cursor-pointer">◀</button>
            <button type="button" onPointerDown={() => (p2Move.current = 1 * p2Dir)} onPointerUp={() => (p2Move.current = 0)} onPointerLeave={() => (p2Move.current = 0)} onPointerCancel={() => (p2Move.current = 0)} className="w-14 h-12 rounded-xl bg-slate-700 text-white font-bold text-lg border-2 border-zinc-950 shadow-[0_3px_0_#111] active:translate-y-0.5 cursor-pointer">▶</button>
          </div>
          <button type="button" onPointerDown={() => (fireQueue.current.p2 = true)} className="px-7 h-12 rounded-xl bg-[#FF3B30] text-white font-display font-bold text-base border-[3px] border-zinc-950 shadow-[0_3px_0_#111] active:translate-y-0.5 cursor-pointer">FIRE</button>
        </>
      }
      bottomControls={
        <>
          <div className="flex items-center gap-2">
            <button type="button" onPointerDown={() => (p1Move.current = -1)} onPointerUp={() => (p1Move.current = 0)} onPointerLeave={() => (p1Move.current = 0)} onPointerCancel={() => (p1Move.current = 0)} className="w-14 h-12 rounded-xl bg-slate-700 text-white font-bold text-lg border-2 border-zinc-950 shadow-[0_3px_0_#111] active:translate-y-0.5 cursor-pointer">◀</button>
            <button type="button" onPointerDown={() => (p1Move.current = 1)} onPointerUp={() => (p1Move.current = 0)} onPointerLeave={() => (p1Move.current = 0)} onPointerCancel={() => (p1Move.current = 0)} className="w-14 h-12 rounded-xl bg-slate-700 text-white font-bold text-lg border-2 border-zinc-950 shadow-[0_3px_0_#111] active:translate-y-0.5 cursor-pointer">▶</button>
          </div>
          <button type="button" onPointerDown={() => (fireQueue.current.p1 = true)} className="px-7 h-12 rounded-xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-base border-[3px] border-zinc-950 shadow-[0_3px_0_#111] active:translate-y-0.5 cursor-pointer">FIRE</button>
        </>
      }
      centerContent={
        <canvas
          ref={canvasRef}
          onPointerDown={handleTap}
          className="h-full max-w-full aspect-[520/740] object-contain rounded-2xl border-[3px] border-zinc-950 shadow-[0_6px_0_#111] bg-[#0B1120] cursor-pointer"
        />
      }
    />
  );
};

/* ============================================================
   2. GRAVITY FLIP (gravity_duel_2p) — PORTRAIT TOP/BOTTOM SPLIT
   ============================================================ */
export const GravityFlip2P: React.FC<TwoPlayerGameProps> = ({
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

  const flipQueue = useRef({ p1: false, p2: false });

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', ' '].includes(k)) e.preventDefault();
      if (k === 'w' || k === 'f' || k === ' ') flipQueue.current.p1 = true;
      if (k === 'arrowup' || k === 'k' || k === 'enter') flipQueue.current.p2 = true;
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 540;
    const H = 640;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const WIN = 3;
    const laneH = 266;
    const lane2Top = 20; // P2 Red on top!
    const lane1Top = H - 20 - laneH; // P1 Blue on bottom!
    const runnerX = 110;
    const rSize = 30;

    let s1 = 0; let s2 = 0; let speed = 290; let spawnTimer = 0.85;
    let roundPause = 0; let ended = false; let banner = ''; let scroll = 0;

    interface Runner { y: number; vy: number; grav: 1 | -1; trail: { x: number; y: number }[]; alive: boolean; }
    interface Obs { x: number; w: number; h: number; side: 'top' | 'bot'; kind: 'spike' | 'saw'; }
    const mk = (top: number): Runner => ({ y: top + laneH - rSize - 6, vy: 0, grav: 1, trail: [], alive: true });
    let r1 = mk(lane1Top);
    let r2 = mk(lane2Top);
    let obs: Obs[] = [];

    const resetRound = () => { r1 = mk(lane1Top); r2 = mk(lane2Top); obs = []; speed = 290; spawnTimer = 0.9; banner = ''; };
    onScoreRef.current(0, 0, `First to ${WIN} Rounds · Tap FLIP!`);

    let raf = 0;
    let last = performance.now();
    const tick = (ts: number) => {
      const dt = Math.min(0.032, (ts - last) / 1000);
      last = ts;

      if (!ended) {
        if (roundPause > 0) {
          roundPause -= dt;
          if (roundPause <= 0) resetRound();
        } else {
          speed = Math.min(580, speed + dt * 15);
          scroll += speed * dt;
          spawnTimer -= dt;
          if (spawnTimer <= 0) {
            const side: 'top' | 'bot' = Math.random() < 0.5 ? 'top' : 'bot';
            const kind = Math.random() < 0.45 ? 'saw' : 'spike';
            obs.push({ x: W + 30, w: kind === 'saw' ? 46 : 50, h: kind === 'saw' ? 88 : 96, side, kind });
            spawnTimer = Math.max(0.62, 1.35 - (speed - 290) * 0.0022) + Math.random() * 0.25;
          }

          if (flipQueue.current.p1) { flipQueue.current.p1 = false; r1.grav = r1.grav === 1 ? -1 : 1; r1.vy = r1.grav * 220; audioRef.current.playGravityFlip(); }
          if (modeRef.current === 'local_2p') {
            if (flipQueue.current.p2) { flipQueue.current.p2 = false; r2.grav = r2.grav === 1 ? -1 : 1; r2.vy = r2.grav * 220; audioRef.current.playGravityFlip(); }
          } else {
            const ahead = obs.find((o) => o.x + o.w > runnerX - 6 && o.x < runnerX + 165);
            if (ahead) {
              const needTop = ahead.side === 'bot';
              if ((needTop && r2.grav === 1) || (!needTop && r2.grav === -1)) { r2.grav = needTop ? -1 : 1; r2.vy = r2.grav * 220; }
            }
          }

          for (const [r, top] of [[r1, lane1Top], [r2, lane2Top]] as const) {
            r.vy += r.grav * 2400 * dt;
            r.y = clamp(r.y + r.vy * dt, top + 6, top + laneH - rSize - 6);
            if (r.y === top + 6 || r.y === top + laneH - rSize - 6) r.vy = 0;
            r.trail.push({ x: runnerX + rSize / 2, y: r.y + rSize / 2 });
            if (r.trail.length > 9) r.trail.shift();
          }

          for (let i = obs.length - 1; i >= 0; i--) {
            const o = obs[i]; o.x -= speed * dt;
            if (o.x + o.w < -40) { obs.splice(i, 1); continue; }
            for (const [r, top] of [[r1, lane1Top], [r2, lane2Top]] as const) {
              const oy = o.side === 'top' ? top + 4 : top + laneH - o.h - 4;
              if (runnerX + rSize - 5 > o.x + 5 && runnerX + 5 < o.x + o.w - 5 && r.y + rSize - 5 > oy + 5 && r.y + 5 < oy + o.h - 5) {
                r.alive = false;
              }
            }
          }

          if (!r1.alive || !r2.alive) {
            audioRef.current.playExplosion();
            if (!r1.alive && !r2.alive) banner = 'DOUBLE CRASH!';
            else if (!r1.alive) { s2++; banner = `${modeRef.current === 'vs_cpu' ? 'CPU' : 'RED P2'} WINS!`; }
            else { s1++; banner = 'BLUE P1 WINS!'; }
            onScoreRef.current(s1, s2, `First to ${WIN} · ${banner}`);
            if (s1 >= WIN || s2 >= WIN) {
              ended = true; audioRef.current.playVictory();
              const w: 1 | 2 = s1 >= WIN ? 1 : 2;
              setTimeout(() => onGameOverRef.current(w, `${w === 1 ? 'Blue P1' : modeRef.current === 'vs_cpu' ? 'CPU' : 'Red P2'} defied gravity!`, s1, s2), 600);
            } else roundPause = 1.2;
          }
        }
      }

      ctx.fillStyle = '#090F1D'; ctx.fillRect(0, 0, W, H);
      const drawLane = (top: number, r: Runner, col: string, lbl: string) => {
        ctx.fillStyle = '#111827'; ctx.strokeStyle = col; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.roundRect(12, top, W - 24, laneH, 14); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        const off = scroll % 80;
        for (let sx = -off; sx < W; sx += 80) { ctx.fillRect(sx, top + 6, 36, 5); ctx.fillRect(sx, top + laneH - 11, 36, 5); }
        for (const o of obs) {
          const oy = o.side === 'top' ? top + 4 : top + laneH - o.h - 4;
          if (o.kind === 'saw') {
            ctx.fillStyle = '#F97316'; ctx.strokeStyle = '#FFF'; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(o.x + o.w / 2, oy + o.h / 2, o.w / 2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          } else {
            ctx.fillStyle = '#EF4444'; ctx.strokeStyle = '#111'; ctx.lineWidth = 3;
            ctx.beginPath();
            if (o.side === 'bot') { ctx.moveTo(o.x, oy + o.h); ctx.lineTo(o.x + o.w / 2, oy); ctx.lineTo(o.x + o.w, oy + o.h); }
            else { ctx.moveTo(o.x, oy); ctx.lineTo(o.x + o.w / 2, oy + o.h); ctx.lineTo(o.x + o.w, oy); }
            ctx.closePath(); ctx.fill(); ctx.stroke();
          }
        }
        ctx.fillStyle = r.alive ? col : '#64748B'; ctx.strokeStyle = '#FFF'; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.roundRect(runnerX, r.y, rSize, rSize, 8); ctx.fill(); ctx.stroke();
        ctx.fillStyle = col; ctx.font = '900 16px Fredoka, sans-serif'; ctx.textAlign = 'left'; ctx.fillText(lbl, 28, top + 28);
      };
      drawLane(lane2Top, r2, '#FF3B30', modeRef.current === 'vs_cpu' ? 'CPU RED' : 'P2 RED');
      drawLane(lane1Top, r1, '#29B6F6', 'P1 BLUE');

      ctx.fillStyle = '#FACC15'; ctx.font = '900 15px monospace'; ctx.textAlign = 'center';
      ctx.fillText(`SPEED ${Math.round(speed)}`, W / 2, H / 2 + 5);
      if (banner) {
        ctx.font = '900 36px Fredoka, sans-serif'; ctx.strokeStyle = '#111'; ctx.lineWidth = 8;
        ctx.strokeText(banner, W / 2, H / 2 + 12); ctx.fillStyle = '#FFC107'; ctx.fillText(banner, W / 2, H / 2 + 12);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [roundKey]);

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU GRAVITY LANE"
      topControls={
        <button type="button" onPointerDown={() => (flipQueue.current.p2 = true)} className="w-full py-3.5 rounded-xl bg-[#FF3B30] hover:bg-rose-400 text-white font-display font-bold text-xl border-[3px] border-zinc-950 shadow-[0_4px_0_#111] active:translate-y-0.5 cursor-pointer touch-none">
          ▲▼ P2 FLIP GRAVITY
        </button>
      }
      bottomControls={
        <button type="button" onPointerDown={() => (flipQueue.current.p1 = true)} className="w-full py-3.5 rounded-xl bg-[#29B6F6] hover:bg-sky-300 text-zinc-950 font-display font-bold text-xl border-[3px] border-zinc-950 shadow-[0_4px_0_#111] active:translate-y-0.5 cursor-pointer touch-none">
          ▲▼ P1 FLIP GRAVITY
        </button>
      }
      centerContent={
        <canvas ref={canvasRef} className="h-full max-w-full aspect-[540/640] object-contain rounded-2xl border-[3px] border-zinc-950 shadow-[0_6px_0_#111] bg-[#090F1D]" />
      }
    />
  );
};

/* ============================================================
   3. ROCKET CARS (rocket_soccer_2p) — GTA 1 TOP-DOWN VERTICAL SOCCER!
   P2 Red defends TOP goal, P1 Blue defends BOTTOM goal.
   Full 360° Joystick + BOOST button!
   ============================================================ */
export const RocketCars2P: React.FC<TwoPlayerGameProps> = ({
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

  const p1Joy = useRef({ dx: 0, dy: 0 });
  const p2Joy = useRef({ dx: 0, dy: 0 });
  const p1Boost = useRef(false);
  const p2Boost = useRef(false);
  const keysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      keysRef.current.add(k);
    };
    const up = (e: KeyboardEvent) => keysRef.current.delete(e.key.toLowerCase());
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); keysRef.current.clear(); };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 500;
    const H = 740;
    const GOAL_HALF = 96;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const WIN = 5;
    let s1 = 0; let s2 = 0; let pause = 0; let ended = false; let shake = 0; let banner = '';
    const car1 = { x: W / 2, y: H - 150, vx: 0, vy: 0, ang: -Math.PI / 2, fuel: 100 };
    const car2 = { x: W / 2, y: 150, vx: 0, vy: 0, ang: Math.PI / 2, fuel: 100 };
    const ball = { x: W / 2, y: H / 2, vx: 0, vy: 0, r: 24 };
    const sparks: { x: number; y: number; vx: number; vy: number; life: number; color: string }[] = [];

    const reset = () => {
      car1.x = W / 2; car1.y = H - 150; car1.vx = 0; car1.vy = 0; car1.ang = -Math.PI / 2; car1.fuel = 100;
      car2.x = W / 2; car2.y = 150; car2.vx = 0; car2.vy = 0; car2.ang = Math.PI / 2; car2.fuel = 100;
      ball.x = W / 2; ball.y = H / 2; ball.vx = 0; ball.vy = 0; banner = '';
    };
    onScoreRef.current(0, 0, `First to ${WIN} Goals · Top-Down!`);

    let raf = 0;
    let last = performance.now();
    const tick = (ts: number) => {
      const dt = Math.min(0.032, (ts - last) / 1000);
      last = ts;
      const keys = keysRef.current;

      if (!ended) {
        if (pause > 0) { pause -= dt; if (pause <= 0) reset(); }
        else {
          let x1 = p1Joy.current.dx; let y1 = p1Joy.current.dy;
          if (x1 === 0 && y1 === 0) { x1 = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0); y1 = (keys.has('s') ? 1 : 0) - (keys.has('w') ? 1 : 0); }
          const b1 = p1Boost.current || keys.has('f') || keys.has(' ');

          let x2 = p2Joy.current.dx; let y2 = p2Joy.current.dy; let b2 = p2Boost.current || keys.has('k');
          if (modeRef.current === 'vs_cpu') {
            x2 = (ball.x - car2.x) * 0.015;
            y2 = (ball.y - 34 - car2.y) * 0.015;
            const l = Math.hypot(x2, y2); if (l > 1) { x2 /= l; y2 /= l; }
            b2 = Math.hypot(ball.x - car2.x, ball.y - car2.y) > 90 && ball.y > car2.y;
          } else if (x2 === 0 && y2 === 0) {
            x2 = (keys.has('arrowright') ? 1 : 0) - (keys.has('arrowleft') ? 1 : 0);
            y2 = (keys.has('arrowdown') ? 1 : 0) - (keys.has('arrowup') ? 1 : 0);
          }

          const stepCar = (c: typeof car1, ix: number, iy: number, boost: boolean, col: string) => {
            const mag = Math.hypot(ix, iy);
            if (mag > 0.1) c.ang = Math.atan2(iy, ix);
            const boosting = boost && c.fuel > 0;
            const accel = boosting ? 1150 : 680;
            if (boosting) {
              c.fuel = Math.max(0, c.fuel - 55 * dt);
              c.vx += Math.cos(c.ang) * accel * dt;
              c.vy += Math.sin(c.ang) * accel * dt;
              sparks.push({ x: c.x - Math.cos(c.ang) * 28, y: c.y - Math.sin(c.ang) * 28, vx: -Math.cos(c.ang) * 180, vy: -Math.sin(c.ang) * 180, life: 0.25, color: '#FFC107' });
            } else {
              c.fuel = Math.min(100, c.fuel + 24 * dt);
              c.vx += ix * accel * dt;
              c.vy += iy * accel * dt;
            }
            c.vx *= Math.pow(0.16, dt); c.vy *= Math.pow(0.16, dt);
            c.x = clamp(c.x + c.vx * dt, 34, W - 34);
            c.y = clamp(c.y + c.vy * dt, 38, H - 38);

            // Ball strike
            const dx = ball.x - c.x; const dy = ball.y - c.y; const d = Math.hypot(dx, dy);
            if (d < ball.r + 28 && d > 0.1) {
              const nx = dx / d; const ny = dy / d;
              ball.x = c.x + nx * (ball.r + 28); ball.y = c.y + ny * (ball.r + 28);
              const kick = boosting ? 540 : 340;
              ball.vx = nx * kick + c.vx * 0.5;
              ball.vy = ny * kick + c.vy * 0.5;
              shake = Math.max(shake, boosting ? 9 : 4);
              audioRef.current.playPaddleHit();
              for (let i = 0; i < 6; i++) sparks.push({ x: ball.x, y: ball.y, vx: (Math.random() - 0.5) * 180, vy: (Math.random() - 0.5) * 180, life: 0.28, color: col });
            }
          };

          stepCar(car1, x1, y1, b1, '#29B6F6');
          stepCar(car2, x2, y2, b2, '#FF3B30');

          ball.x += ball.vx * dt; ball.y += ball.vy * dt;
          ball.vx *= Math.pow(0.45, dt); ball.vy *= Math.pow(0.45, dt);

          if (ball.x < ball.r + 12) { ball.x = ball.r + 12; ball.vx = Math.abs(ball.vx) * 0.88; audioRef.current.playWoodTap(); }
          if (ball.x > W - ball.r - 12) { ball.x = W - ball.r - 12; ball.vx = -Math.abs(ball.vx) * 0.88; audioRef.current.playWoodTap(); }

          const inGoalX = Math.abs(ball.x - W / 2) < GOAL_HALF;
          if (ball.y < ball.r + 12) {
            if (inGoalX) {
              s1++; banner = 'BLUE P1 GOAL!'; shake = 16; audioRef.current.playGoal(); audioRef.current.playExplosion();
              onScoreRef.current(s1, s2, `First to ${WIN} · ${banner}`);
              for (let i = 0; i < 24; i++) sparks.push({ x: ball.x, y: 20, vx: (Math.random() - 0.5) * 320, vy: 80 + Math.random() * 240, life: 0.65, color: '#29B6F6' });
              if (s1 >= WIN) { ended = true; audioRef.current.playVictory(); setTimeout(() => onGameOverRef.current(1, banner, s1, s2), 650); } else pause = 1.15;
            } else { ball.y = ball.r + 12; ball.vy = Math.abs(ball.vy) * 0.88; }
          }
          if (ball.y > H - ball.r - 12) {
            if (inGoalX) {
              s2++; banner = `${modeRef.current === 'vs_cpu' ? 'CPU' : 'RED P2'} GOAL!`; shake = 16; audioRef.current.playGoal(); audioRef.current.playExplosion();
              onScoreRef.current(s1, s2, `First to ${WIN} · ${banner}`);
              for (let i = 0; i < 24; i++) sparks.push({ x: ball.x, y: H - 20, vx: (Math.random() - 0.5) * 320, vy: -80 - Math.random() * 240, life: 0.65, color: '#FF3B30' });
              if (s2 >= WIN) { ended = true; audioRef.current.playVictory(); setTimeout(() => onGameOverRef.current(2, banner, s1, s2), 650); } else pause = 1.15;
            } else { ball.y = H - ball.r - 12; ball.vy = -Math.abs(ball.vy) * 0.88; }
          }
        }
      }

      for (let i = sparks.length - 1; i >= 0; i--) { sparks[i].x += sparks[i].vx * dt; sparks[i].y += sparks[i].vy * dt; sparks[i].life -= dt; if (sparks[i].life <= 0) sparks.splice(i, 1); }
      if (shake > 0) shake *= Math.pow(0.01, dt);

      ctx.save();
      if (shake > 0.3) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      ctx.fillStyle = '#15803D'; ctx.fillRect(0, 0, W, H);
      for (let y = 0; y < H; y += 74) { if ((y / 74) % 2 === 0) { ctx.fillStyle = '#166534'; ctx.fillRect(0, y, W, 74); } }
      ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 4;
      ctx.strokeRect(12, 12, W - 24, H - 24);
      ctx.beginPath(); ctx.moveTo(12, H / 2); ctx.lineTo(W - 12, H / 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(W / 2, H / 2, 62, 0, Math.PI * 2); ctx.stroke();

      // Goals
      ctx.fillStyle = 'rgba(255,59,48,0.35)'; ctx.fillRect(W / 2 - GOAL_HALF, 0, GOAL_HALF * 2, 22);
      ctx.fillStyle = 'rgba(41,182,246,0.35)'; ctx.fillRect(W / 2 - GOAL_HALF, H - 22, GOAL_HALF * 2, 22);

      const drawTopCar = (c: typeof car1, col: string) => {
        ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.ang);
        ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.beginPath(); ctx.roundRect(-24, -14, 52, 34, 9); ctx.fill();
        ctx.fillStyle = col; ctx.strokeStyle = '#111'; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.roundRect(-26, -17, 52, 34, 9); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#E0F2FE'; ctx.fillRect(-6, -12, 16, 24);
        ctx.fillStyle = '#FACC15'; ctx.fillRect(21, -12, 5, 7); ctx.fillRect(21, 5, 5, 7);
        ctx.restore();
      };
      drawTopCar(car2, '#FF3B30');
      drawTopCar(car1, '#29B6F6');

      // Ball
      ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.beginPath(); ctx.arc(ball.x + 4, ball.y + 6, ball.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#111'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(ball.x, ball.y, 8, 0, Math.PI * 2); ctx.fill();

      for (const s of sparks) { ctx.globalAlpha = Math.max(0, s.life * 2); ctx.fillStyle = s.color; ctx.beginPath(); ctx.arc(s.x, s.y, 5, 0, Math.PI * 2); ctx.fill(); }
      ctx.globalAlpha = 1;

      if (banner) {
        ctx.font = '900 38px Fredoka, sans-serif'; ctx.textAlign = 'center'; ctx.strokeStyle = '#111'; ctx.lineWidth = 8;
        ctx.strokeText(banner, W / 2, H / 2); ctx.fillStyle = '#FFC107'; ctx.fillText(banner, W / 2, H / 2);
      }
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [roundKey]);

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU ROCKET CAR"
      topControls={
        <>
          <PhoneJoystick color="#FF3B30" label="P2 Drive" invertForFlip={flipTopPlayer} onChange={(dx, dy) => (p2Joy.current = { dx, dy })} />
          <button type="button" onPointerDown={() => (p2Boost.current = true)} onPointerUp={() => (p2Boost.current = false)} onPointerLeave={() => (p2Boost.current = false)} onPointerCancel={() => (p2Boost.current = false)} className="px-7 py-4 rounded-xl bg-[#FFC107] text-zinc-950 font-display font-bold text-base border-[3px] border-zinc-950 shadow-[0_4px_0_#111] active:translate-y-0.5 cursor-pointer touch-none">BOOST!</button>
        </>
      }
      bottomControls={
        <>
          <PhoneJoystick color="#29B6F6" label="P1 Drive" onChange={(dx, dy) => (p1Joy.current = { dx, dy })} />
          <button type="button" onPointerDown={() => (p1Boost.current = true)} onPointerUp={() => (p1Boost.current = false)} onPointerLeave={() => (p1Boost.current = false)} onPointerCancel={() => (p1Boost.current = false)} className="px-7 py-4 rounded-xl bg-[#FFC107] text-zinc-950 font-display font-bold text-base border-[3px] border-zinc-950 shadow-[0_4px_0_#111] active:translate-y-0.5 cursor-pointer touch-none">BOOST!</button>
        </>
      }
      centerContent={
        <canvas ref={canvasRef} className="h-full max-w-full aspect-[500/740] object-contain rounded-2xl border-[3px] border-zinc-950 shadow-[0_6px_0_#111] bg-[#15803D]" />
      }
    />
  );
};

/* ============================================================
   4. BOMB VOLLEY (bomb_volley_2p) — TOP-DOWN VERTICAL COURT!
   P2 Red top half, P1 Blue bottom half, ticking fuse bomb!
   ============================================================ */
export const BombVolley2P: React.FC<TwoPlayerGameProps> = ({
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

  const p1Joy = useRef({ dx: 0, dy: 0 });
  const p2Joy = useRef({ dx: 0, dy: 0 });
  const hitQueue = useRef({ p1: false, p2: false });
  const keysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (k === 'f' || k === ' ') hitQueue.current.p1 = true;
      if (k === 'k' || k === 'enter') hitQueue.current.p2 = true;
      keysRef.current.add(k);
    };
    const up = (e: KeyboardEvent) => keysRef.current.delete(e.key.toLowerCase());
    window.addEventListener('keydown', down); window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); keysRef.current.clear(); };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 500; const H = 740; const NET_Y = H / 2;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const WIN = 5;
    let s1 = 0; let s2 = 0; let pause = 0; let ended = false; let fuse = 9; let fuseSpd = 1; let banner = ''; let shake = 0;
    const pl1 = { x: W / 2, y: H - 150, hitFlash: 0 };
    const pl2 = { x: W / 2, y: 150, hitFlash: 0 };
    const bomb = { x: W / 2, y: H - 220, h: 90, vx: 60, vy: -120, vh: 140, r: 24 };

    const reset = (serve: 1 | 2) => {
      pl1.x = W / 2; pl1.y = H - 150;
      pl2.x = W / 2; pl2.y = 150;
      bomb.x = W / 2; bomb.y = serve === 1 ? H - 220 : 220; bomb.h = 110;
      bomb.vx = (Math.random() - 0.5) * 140; bomb.vy = serve === 1 ? -190 : 190; bomb.vh = 140;
      fuse = 9; fuseSpd = 1; banner = '';
    };

    const explode = () => {
      const loser: 1 | 2 = bomb.y > NET_Y ? 1 : 2;
      const winner: 1 | 2 = loser === 1 ? 2 : 1;
      if (winner === 1) s1++; else s2++;
      shake = 18;
      banner = `BOOM! ${winner === 1 ? 'BLUE P1' : modeRef.current === 'vs_cpu' ? 'CPU' : 'RED P2'} +1`;
      audioRef.current.playExplosion();
      onScoreRef.current(s1, s2, `First to ${WIN} · ${banner}`);
      if (s1 >= WIN || s2 >= WIN) {
        ended = true; audioRef.current.playVictory();
        setTimeout(() => onGameOverRef.current(winner, banner, s1, s2), 650);
      } else pause = 1.15;
    };

    onScoreRef.current(0, 0, `First to ${WIN} · Spike the Bomb!`);

    let raf = 0; let last = performance.now();
    const tick = (ts: number) => {
      const dt = Math.min(0.032, (ts - last) / 1000); last = ts;
      const keys = keysRef.current;

      if (!ended) {
        if (pause > 0) { pause -= dt; if (pause <= 0) reset(bomb.y > NET_Y ? 1 : 2); }
        else {
          fuse -= dt * fuseSpd;
          if (fuse <= 0) explode();
          else {
            let x1 = p1Joy.current.dx; let y1 = p1Joy.current.dy;
            if (x1 === 0 && y1 === 0) { x1 = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0); y1 = (keys.has('s') ? 1 : 0) - (keys.has('w') ? 1 : 0); }
            pl1.x = clamp(pl1.x + x1 * 340 * dt, 38, W - 38);
            pl1.y = clamp(pl1.y + y1 * 340 * dt, NET_Y + 42, H - 38);

            let x2 = p2Joy.current.dx; let y2 = p2Joy.current.dy;
            if (modeRef.current === 'vs_cpu') {
              const tx = bomb.y < NET_Y ? bomb.x : W / 2;
              const ty = bomb.y < NET_Y ? bomb.y - 16 : 160;
              x2 = clamp((tx - pl2.x) * 0.04, -1, 1);
              y2 = clamp((ty - pl2.y) * 0.04, -1, 1);
              if (bomb.y < NET_Y && Math.hypot(bomb.x - pl2.x, bomb.y - pl2.y) < 76) hitQueue.current.p2 = true;
            } else if (x2 === 0 && y2 === 0) {
              x2 = (keys.has('arrowright') ? 1 : 0) - (keys.has('arrowleft') ? 1 : 0);
              y2 = (keys.has('arrowdown') ? 1 : 0) - (keys.has('arrowup') ? 1 : 0);
            }
            pl2.x = clamp(pl2.x + x2 * 340 * dt, 38, W - 38);
            pl2.y = clamp(pl2.y + y2 * 340 * dt, 38, NET_Y - 42);

            if (pl1.hitFlash > 0) pl1.hitFlash -= dt;
            if (pl2.hitFlash > 0) pl2.hitFlash -= dt;

            // Player hits / spikes bomb across net
            for (const [pl, owner, wantHit] of [[pl1, 1, hitQueue.current.p1], [pl2, 2, hitQueue.current.p2]] as const) {
              const d = Math.hypot(bomb.x - pl.x, bomb.y - pl.y);
              if (d < (wantHit ? 84 : 52) && bomb.h < 130) {
                pl.hitFlash = 0.2;
                bomb.vx = (bomb.x - pl.x) * 4.5 + (Math.random() - 0.5) * 90;
                bomb.vy = owner === 1 ? -(wantHit ? 430 : 320) : (wantHit ? 430 : 320);
                bomb.vh = wantHit ? 210 : 260;
                fuseSpd = Math.min(2.2, fuseSpd + 0.1);
                audioRef.current.playPaddleHit();
              }
            }
            hitQueue.current.p1 = false; hitQueue.current.p2 = false;

            // 2.5D bomb flight (x, y ground + h height)
            bomb.vh -= 520 * dt;
            bomb.h += bomb.vh * dt;
            bomb.x += bomb.vx * dt;
            bomb.y += bomb.vy * dt;

            if (bomb.x < bomb.r) { bomb.x = bomb.r; bomb.vx = Math.abs(bomb.vx) * 0.9; }
            if (bomb.x > W - bomb.r) { bomb.x = W - bomb.r; bomb.vx = -Math.abs(bomb.vx) * 0.9; }
            if (bomb.y < bomb.r) { bomb.y = bomb.r; bomb.vy = Math.abs(bomb.vy) * 0.85; }
            if (bomb.y > H - bomb.r) { bomb.y = H - bomb.r; bomb.vy = -Math.abs(bomb.vy) * 0.85; }
            if (bomb.h <= 0) { bomb.h = 0; explode(); }
          }
        }
      }
      if (shake > 0) shake *= Math.pow(0.01, dt);

      ctx.save();
      if (shake > 0.3) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      ctx.fillStyle = '#4C1D95'; ctx.fillRect(0, 0, W, NET_Y);
      ctx.fillStyle = '#1E3A8A'; ctx.fillRect(0, NET_Y, W, NET_Y);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 4; ctx.strokeRect(14, 14, W - 28, H - 28);

      // Center Net
      ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#111'; ctx.lineWidth = 3;
      ctx.fillRect(10, NET_Y - 8, W - 20, 16); ctx.strokeRect(10, NET_Y - 8, W - 20, 16);

      const drawPl = (pl: typeof pl1, col: string, lbl: string) => {
        ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.beginPath(); ctx.arc(pl.x + 3, pl.y + 5, 29, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = pl.hitFlash > 0 ? '#FEF08A' : col; ctx.strokeStyle = '#FFF'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(pl.x, pl.y, 28, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#0F172A'; ctx.font = '900 15px Fredoka, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(lbl, pl.x, pl.y + 5);
      };
      drawPl(pl2, '#FF3B30', modeRef.current === 'vs_cpu' ? 'AI' : 'P2');
      drawPl(pl1, '#29B6F6', 'P1');

      // Bomb shadow & scaled 2.5D bomb showing arc height
      const sScale = Math.max(0.45, 1 - bomb.h / 240);
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath(); ctx.ellipse(bomb.x, bomb.y, bomb.r * sScale, bomb.r * 0.7 * sScale, 0, 0, Math.PI * 2); ctx.fill();

      const scale = 1 + bomb.h / 180;
      const danger = fuse < 3;
      ctx.fillStyle = danger && Math.floor(fuse * 10) % 2 === 0 ? '#EF4444' : '#18181B';
      ctx.strokeStyle = '#FFF'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(bomb.x, bomb.y - bomb.h * 0.55, bomb.r * scale, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = danger ? '#FEF08A' : '#FFC107'; ctx.font = `900 ${Math.round(18 * scale)}px monospace`; ctx.textAlign = 'center';
      ctx.fillText(`${Math.max(0, Math.ceil(fuse))}`, bomb.x, bomb.y - bomb.h * 0.55 + 6);

      if (banner) {
        ctx.font = '900 36px Fredoka, sans-serif'; ctx.strokeStyle = '#111'; ctx.lineWidth = 8;
        ctx.strokeText(banner, W / 2, H / 2); ctx.fillStyle = '#FFC107'; ctx.fillText(banner, W / 2, H / 2);
      }
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [roundKey]);

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU VOLLEY BOT"
      topControls={
        <>
          <PhoneJoystick color="#FF3B30" label="P2 Move" invertForFlip={flipTopPlayer} onChange={(dx, dy) => (p2Joy.current = { dx, dy })} />
          <button type="button" onPointerDown={() => (hitQueue.current.p2 = true)} className="px-7 py-4 rounded-xl bg-[#FF3B30] text-white font-display font-bold text-base border-[3px] border-zinc-950 shadow-[0_4px_0_#111] active:translate-y-0.5 cursor-pointer touch-none">SPIKE!</button>
        </>
      }
      bottomControls={
        <>
          <PhoneJoystick color="#29B6F6" label="P1 Move" onChange={(dx, dy) => (p1Joy.current = { dx, dy })} />
          <button type="button" onPointerDown={() => (hitQueue.current.p1 = true)} className="px-7 py-4 rounded-xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-base border-[3px] border-zinc-950 shadow-[0_4px_0_#111] active:translate-y-0.5 cursor-pointer touch-none">SPIKE!</button>
        </>
      }
      centerContent={
        <canvas ref={canvasRef} className="h-full max-w-full aspect-[500/740] object-contain rounded-2xl border-[3px] border-zinc-950 shadow-[0_6px_0_#111] bg-[#1E3A8A]" />
      }
    />
  );
};

/* ============================================================
   5. SPLATTER TURF (paint_duel_2p) — VERTICAL PORTRAIT INK WAR!
   ============================================================ */
export const SplatterTurf2P: React.FC<TwoPlayerGameProps> = ({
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

  const p1Joy = useRef({ dx: 0, dy: 0 });
  const p2Joy = useRef({ dx: 0, dy: 0 });
  const dashQueue = useRef({ p1: false, p2: false });
  const keysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (k === 'f' || k === ' ') dashQueue.current.p1 = true;
      if (k === 'k' || k === 'enter') dashQueue.current.p2 = true;
      keysRef.current.add(k);
    };
    const up = (e: KeyboardEvent) => keysRef.current.delete(e.key.toLowerCase());
    window.addEventListener('keydown', down); window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); keysRef.current.clear(); };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const COLS = 10; const ROWS = 14; const TILE = 52;
    const W = COLS * TILE; const H = ROWS * TILE + 36; const topOff = 36;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const grid: number[] = new Array(COLS * ROWS).fill(0);
    const p1 = { x: W / 2, y: topOff + TILE * (ROWS - 1.5), dirX: 0, dirY: -1, dash: 0, cd: 0 };
    const p2 = { x: W / 2, y: topOff + TILE * 1.5, dirX: 0, dirY: 1, dash: 0, cd: 0 };
    const bombs: { c: number; r: number }[] = [];
    let bombTimer = 2.4; let timeLeft = 35; let ended = false; let uiTick = 0;

    const paint = (c: number, r: number, o: 1 | 2) => { if (c >= 0 && c < COLS && r >= 0 && r < ROWS) grid[r * COLS + c] = o; };
    const pcts = () => {
      let c1 = 0; let c2 = 0;
      for (const v of grid) { if (v === 1) c1++; else if (v === 2) c2++; }
      const t = COLS * ROWS;
      return { p1: Math.round((c1 / t) * 100), p2: Math.round((c2 / t) * 100) };
    };
    paint(4, ROWS - 2, 1); paint(5, ROWS - 2, 1);
    paint(4, 1, 2); paint(5, 1, 2);
    onScoreRef.current(2, 2, '35s · Most Ink Wins!');

    let raf = 0; let last = performance.now();
    const tick = (ts: number) => {
      const dt = Math.min(0.032, (ts - last) / 1000); last = ts;
      const keys = keysRef.current;

      if (!ended) {
        timeLeft = Math.max(0, timeLeft - dt);
        bombTimer -= dt;
        if (bombTimer <= 0 && bombs.length < 3) {
          bombs.push({ c: 1 + Math.floor(Math.random() * (COLS - 2)), r: 1 + Math.floor(Math.random() * (ROWS - 2)) });
          bombTimer = 3.0;
        }
        let x1 = p1Joy.current.dx; let y1 = p1Joy.current.dy;
        if (x1 === 0 && y1 === 0) { x1 = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0); y1 = (keys.has('s') ? 1 : 0) - (keys.has('w') ? 1 : 0); }

        let x2 = p2Joy.current.dx; let y2 = p2Joy.current.dy;
        if (modeRef.current === 'vs_cpu') {
          const t = bombs[0] ? { x: bombs[0].c * TILE + TILE / 2, y: topOff + bombs[0].r * TILE + TILE / 2 } : { x: (COLS / 2 + Math.sin(ts / 650) * 3.5) * TILE, y: topOff + (ROWS / 2 + Math.cos(ts / 500) * 4.5) * TILE };
          x2 = t.x - p2.x; y2 = t.y - p2.y;
          const m = Math.hypot(x2, y2); if (m > 1) { x2 /= m; y2 /= m; }
          if (p2.cd <= 0 && Math.random() < 0.015) dashQueue.current.p2 = true;
        } else if (x2 === 0 && y2 === 0) {
          x2 = (keys.has('arrowright') ? 1 : 0) - (keys.has('arrowleft') ? 1 : 0);
          y2 = (keys.has('arrowdown') ? 1 : 0) - (keys.has('arrowup') ? 1 : 0);
        }

        const step = (pl: typeof p1, dx: number, dy: number, owner: 1 | 2, want: boolean) => {
          if (pl.cd > 0) pl.cd -= dt; if (pl.dash > 0) pl.dash -= dt;
          if (Math.hypot(dx, dy) > 0.12) { const l = Math.hypot(dx, dy); pl.dirX = dx / l; pl.dirY = dy / l; }
          if (want && pl.cd <= 0) { pl.dash = 0.22; pl.cd = 1.4; audioRef.current.playPaintSplash(); }
          const spd = pl.dash > 0 ? 520 : 250;
          pl.x = clamp(pl.x + (pl.dash > 0 ? pl.dirX : dx) * spd * dt, 22, W - 22);
          pl.y = clamp(pl.y + (pl.dash > 0 ? pl.dirY : dy) * spd * dt, topOff + 22, H - 22);
          const c = Math.floor(pl.x / TILE); const r = Math.floor((pl.y - topOff) / TILE);
          paint(c, r, owner);
          if (pl.dash > 0) { paint(c + 1, r, owner); paint(c - 1, r, owner); }
          for (let i = bombs.length - 1; i >= 0; i--) {
            const b = bombs[i];
            if (Math.hypot(pl.x - (b.c * TILE + TILE / 2), pl.y - (topOff + b.r * TILE + TILE / 2)) < 36) {
              bombs.splice(i, 1);
              for (let dc = -1; dc <= 1; dc++) for (let dr = -1; dr <= 1; dr++) paint(b.c + dc, b.r + dr, owner);
              audioRef.current.playExplosion(); audioRef.current.playPaintSplash();
            }
          }
        };
        step(p1, x1, y1, 1, dashQueue.current.p1);
        step(p2, x2, y2, 2, dashQueue.current.p2);
        dashQueue.current.p1 = false; dashQueue.current.p2 = false;

        uiTick += dt;
        if (uiTick >= 0.25) { uiTick = 0; const p = pcts(); onScoreRef.current(p.p1, p.p2, `${Math.ceil(timeLeft)}s Left`); }
        if (timeLeft <= 0) {
          ended = true; const p = pcts(); audioRef.current.playVictory();
          const w: 1 | 2 | 'draw' = p.p1 > p.p2 ? 1 : p.p2 > p.p1 ? 2 : 'draw';
          onGameOverRef.current(w, w === 'draw' ? 'Exact Ink Tie!' : `${w === 1 ? 'Blue P1' : modeRef.current === 'vs_cpu' ? 'CPU' : 'Red P2'} owns ${Math.max(p.p1, p.p2)}%!`, p.p1, p.p2);
        }
      }

      const p = pcts();
      ctx.fillStyle = '#0F172A'; ctx.fillRect(0, 0, W, topOff);
      ctx.fillStyle = '#29B6F6'; ctx.fillRect(0, 0, (p.p1 / 100) * W, topOff);
      ctx.fillStyle = '#FF3B30'; ctx.fillRect(W - (p.p2 / 100) * W, 0, (p.p2 / 100) * W, topOff);
      ctx.fillStyle = '#FFF'; ctx.font = '900 18px Fredoka, sans-serif';
      ctx.textAlign = 'left'; ctx.fillText(`${p.p1}%`, 12, 24);
      ctx.textAlign = 'right'; ctx.fillText(`${p.p2}%`, W - 12, 24);
      ctx.textAlign = 'center'; ctx.fillStyle = timeLeft <= 7 ? '#FEF08A' : '#FFF'; ctx.fillText(`${Math.ceil(timeLeft)}s`, W / 2, 24);

      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        const v = grid[r * COLS + c];
        ctx.fillStyle = v === 1 ? '#29B6F6' : v === 2 ? '#FF3B30' : (r + c) % 2 === 0 ? '#1E293B' : '#253348';
        ctx.fillRect(c * TILE, topOff + r * TILE, TILE - 1, TILE - 1);
      }
      for (const b of bombs) {
        const bx = b.c * TILE + TILE / 2; const by = topOff + b.r * TILE + TILE / 2;
        ctx.fillStyle = '#FFC107'; ctx.strokeStyle = '#111'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(bx, by, 18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#111'; ctx.font = '900 13px monospace'; ctx.textAlign = 'center'; ctx.fillText('3×3', bx, by + 5);
      }
      for (const [pl, col, txt] of [[p1, '#0284C7', '1'], [p2, '#B91C1C', '2']] as const) {
        ctx.fillStyle = col; ctx.strokeStyle = '#FFF'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(pl.x, pl.y, 20, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#FFF'; ctx.font = '900 16px Fredoka, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(txt, pl.x, pl.y + 6);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [roundKey]);

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU INK PAINTER"
      topControls={
        <>
          <PhoneJoystick color="#FF3B30" label="P2 Move" invertForFlip={flipTopPlayer} onChange={(dx, dy) => (p2Joy.current = { dx, dy })} />
          <button type="button" onPointerDown={() => (dashQueue.current.p2 = true)} className="px-7 py-4 rounded-xl bg-[#FF3B30] text-white font-display font-bold text-base border-[3px] border-zinc-950 shadow-[0_4px_0_#111] active:translate-y-0.5 cursor-pointer touch-none">SPLASH</button>
        </>
      }
      bottomControls={
        <>
          <PhoneJoystick color="#29B6F6" label="P1 Move" onChange={(dx, dy) => (p1Joy.current = { dx, dy })} />
          <button type="button" onPointerDown={() => (dashQueue.current.p1 = true)} className="px-7 py-4 rounded-xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-base border-[3px] border-zinc-950 shadow-[0_4px_0_#111] active:translate-y-0.5 cursor-pointer touch-none">SPLASH</button>
        </>
      }
      centerContent={
        <canvas ref={canvasRef} className="h-full max-w-full aspect-[520/764] object-contain rounded-2xl border-[3px] border-zinc-950 shadow-[0_6px_0_#111] bg-[#0F172A]" />
      }
    />
  );
};
