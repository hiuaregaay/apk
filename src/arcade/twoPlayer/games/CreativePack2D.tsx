import React, { useEffect, useRef, useState } from 'react';
import { TwoPlayerGameProps } from '../TwoPlayerProps';

// ─────────────────────────────────────────────────────────────────────────────
// 1. FRUIT SLICE 2D (Fruit Ninja Duel) — Simultaneous Split-Screen Dojo Slash
// ─────────────────────────────────────────────────────────────────────────────
export const FruitSlice2D: React.FC<TwoPlayerGameProps> = ({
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
  const slashRef = useRef<{ p1: { x: number; y: number }[]; p2: { x: number; y: number }[] }>({ p1: [], p2: [] });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 460;
    const H = 680;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    interface Fruit {
      x: number; y: number; vx: number; vy: number; r: number; rot: number; vr: number;
      kind: 'melon' | 'orange' | 'berry' | 'star' | 'bomb';
      side: 1 | 2; sliced: boolean;
    }
    interface Half { x: number; y: number; vx: number; vy: number; rot: number; vr: number; color: string; r: number; life: number }
    const fruits: Fruit[] = [];
    const halves: Half[] = [];
    const colors: Record<Fruit['kind'], string> = {
      melon: '#22C55E', orange: '#F97316', berry: '#EC4899', star: '#FACC15', bomb: '#1E293B',
    };
    const innerColors: Record<Fruit['kind'], string> = {
      melon: '#F43F5E', orange: '#FDBA74', berry: '#F9A8D4', star: '#FEF08A', bomb: '#EF4444',
    };

    const WIN = 20;
    let s1 = 0; let s2 = 0; let spawnT = 0.25; let cpuT = 0.4; let done = false;
    onScoreChange(0, 0, `First to ${WIN} Slices`);

    const sliceCheck = (who: 1 | 2, px: number, py: number) => {
      for (const f of fruits) {
        if (f.sliced || f.side !== who) continue;
        if (Math.hypot(px - f.x, py - f.y) < f.r + 18) {
          f.sliced = true;
          if (f.kind === 'bomb') {
            audio.playExplosion();
            if (who === 1) s1 = Math.max(0, s1 - 2); else s2 = Math.max(0, s2 - 2);
          } else {
            const pts = f.kind === 'star' ? 2 : 1;
            audio.playCoin();
            if (who === 1) s1 += pts; else s2 += pts;
            for (const dir of [-1, 1]) {
              halves.push({ x: f.x, y: f.y, vx: f.vx + dir * 110, vy: f.vy - 60, rot: f.rot, vr: dir * 5, color: innerColors[f.kind], r: f.r, life: 0.9 });
            }
          }
          onScoreChange(s1, s2, `First to ${WIN} Slices`);
          if (s1 >= WIN || s2 >= WIN) {
            done = true; audio.playVictory();
            onGameOver(s1 >= WIN ? 1 : 2, s1 >= WIN ? 'Blue Ninja Wins!' : mode === 'vs_cpu' ? 'CPU Ninja Wins!' : 'Red Ninja Wins!', s1, s2);
          }
        }
      }
    };

    let last = performance.now(); let raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      if (pausedRef.current) {
        slashRef.current.p1 = [];
        slashRef.current.p2 = [];
      }
      if (!done && !pausedRef.current) {
        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = 0.62;
          for (const side of [1, 2] as const) {
            const roll = Math.random();
            const kind: Fruit['kind'] = roll < 0.16 ? 'bomb' : roll < 0.28 ? 'star' : roll < 0.52 ? 'melon' : roll < 0.76 ? 'orange' : 'berry';
            const x = 60 + Math.random() * (W - 120);
            const y = side === 1 ? H + 20 : -20;
            const vy = side === 1 ? -(430 + Math.random() * 95) : 430 + Math.random() * 95;
            fruits.push({ x, y, vx: (W * 0.5 - x) * (0.28 + Math.random() * 0.35), vy, r: kind === 'melon' ? 28 : 22, rot: 0, vr: (Math.random() - 0.5) * 4, kind, side, sliced: false });
          }
        }

        if (mode === 'vs_cpu') {
          cpuT -= dt;
          if (cpuT <= 0) {
            cpuT = 0.46;
            const target = fruits.find((f) => !f.sliced && f.side === 2 && f.kind !== 'bomb' && f.y > 70 && f.y < H * 0.44);
            if (target) {
              sliceCheck(2, target.x, target.y);
              slashRef.current.p2.push({ x: target.x - 16, y: target.y - 12 }, { x: target.x + 16, y: target.y + 12 });
            }
          }
        }

        for (const f of fruits) {
          f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.vr * dt;
          f.vy += (f.side === 1 ? 560 : -560) * dt;
        }
        for (const pt of slashRef.current.p1) sliceCheck(1, pt.x, pt.y);
        if (mode === 'local_2p') for (const pt of slashRef.current.p2) sliceCheck(2, pt.x, pt.y);
        if (slashRef.current.p1.length > 6) slashRef.current.p1.splice(0, 1);
        if (slashRef.current.p2.length > 6) slashRef.current.p2.splice(0, 1);
        for (let i = fruits.length - 1; i >= 0; i--) {
          const f = fruits[i];
          if (f.sliced || f.y > H + 80 || f.y < -80) fruits.splice(i, 1);
        }
        for (let i = halves.length - 1; i >= 0; i--) {
          const h = halves[i]; h.life -= dt; h.x += h.vx * dt; h.y += h.vy * dt; h.vy += 420 * dt; h.rot += h.vr * dt;
          if (h.life <= 0) halves.splice(i, 1);
        }
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // Warm bamboo dojo wall
      ctx.fillStyle = '#5C3A21'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#472C19';
      for (let x = 0; x < W; x += 46) ctx.fillRect(x, 0, 4, H);
      ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(0, H / 2 - 2, W, 4);

      for (const h of halves) {
        ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(h.rot); ctx.globalAlpha = Math.max(0, h.life);
        ctx.fillStyle = h.color; ctx.strokeStyle = '#111111'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, h.r, 0, Math.PI); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      for (const f of fruits) {
        ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.rot);
        ctx.fillStyle = colors[f.kind]; ctx.strokeStyle = '#111111'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(0, 0, f.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = f.kind === 'bomb' ? '#EF4444' : '#FFFFFF';
        ctx.beginPath(); ctx.arc(-f.r * 0.25, -f.r * 0.25, f.r * 0.22, 0, Math.PI * 2); ctx.fill();
        if (f.kind === 'bomb') {
          ctx.fillStyle = '#FACC15'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('!', 0, 6);
        }
        ctx.restore();
      }
      for (const [pts, col] of [[slashRef.current.p1, '#38BDF8'], [slashRef.current.p2, '#FB7185']] as const) {
        if (pts.length < 2) continue;
        ctx.strokeStyle = col; ctx.lineWidth = 8; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.stroke();
      }
      ctx.fillStyle = '#F8FAFC'; ctx.font = 'bold 18px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`BLUE: ${s1}/${WIN}`, W / 2, H - 18);
      ctx.save(); ctx.translate(W / 2, 22); if (flipTopPlayer && mode === 'local_2p') ctx.rotate(Math.PI);
      ctx.fillText(`${mode === 'vs_cpu' ? 'CPU' : 'RED'}: ${s2}/${WIN}`, 0, 0); ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [mode, flipTopPlayer, audio, roundKey, onScoreChange, onGameOver]);

  const addPt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 460;
    const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 680;
    if (y >= 340) slashRef.current.p1.push({ x, y });
    else if (mode === 'local_2p') slashRef.current.p2.push({ x, y });
  };

  return (
    <div className="relative w-full h-full flex items-center justify-center bg-[#3A2213] select-none touch-none">
      <canvas
        ref={canvasRef}
        onPointerDown={(e) => { audio.unlock(); addPt(e); }}
        onPointerMove={(e) => { if (e.buttons > 0 || e.pointerType === 'touch') addPt(e); }}
        onPointerUp={() => { slashRef.current.p1 = []; slashRef.current.p2 = []; }}
        className="w-full h-full max-w-[460px] object-contain"
      />
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 2. DINO SPRINT 2D (Chrome Dino Duel) — Split-Screen Endless Cactus Race
// ─────────────────────────────────────────────────────────────────────────────
export const DinoSprint2D: React.FC<TwoPlayerGameProps> = ({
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
  const inputRef = useRef({ p1Jump: false, p1Duck: false, p2Jump: false, p2Duck: false });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 460; const H = 640;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    canvas.width = W * dpr; canvas.height = H * dpr;

    const mkLane = () => ({ y: 0, vy: 0, obs: [] as { x: number; w: number; h: number; fly: boolean }[], spawn: 0.7, dist: 0, dead: false });
    let l1 = mkLane(); let l2 = mkLane();
    let w1 = 0; let w2 = 0; let done = false; let pause = 0;
    onScoreChange(0, 0, 'Best of 3 Rounds');

    const stepLane = (ln: ReturnType<typeof mkLane>, jump: boolean, duck: boolean, dt: number, isCpu: boolean) => {
      if (ln.dead) return;
      const spd = 255 + Math.min(180, ln.dist * 0.45);
      ln.dist += spd * dt * 0.08;
      if (isCpu) {
        const soon = ln.obs.find((o) => o.x > 64 && o.x < 168);
        if (soon && !soon.fly && ln.y <= 0.1) jump = true;
        if (soon && soon.fly) duck = true;
      }
      if (jump && ln.y <= 0.1) { ln.vy = 470; audio.playBounce(); }
      ln.y += ln.vy * dt;
      if (ln.y > 0) ln.vy -= 1420 * dt;
      else { ln.y = 0; ln.vy = 0; }
      ln.spawn -= dt;
      if (ln.spawn <= 0) {
        const fly = ln.dist > 15 && Math.random() < 0.34;
        ln.obs.push({ x: W + 30, w: fly ? 34 : 22, h: fly ? 22 : 34 + (Math.random() < 0.4 ? 14 : 0), fly });
        ln.spawn = 0.85 + Math.random() * 0.85;
      }
      const pH = duck ? 22 : 42;
      for (const o of ln.obs) {
        o.x -= spd * dt;
        const oy = o.fly ? 34 : 0;
        const hitX = o.x < 94 && o.x + o.w > 64;
        const hitY = ln.y < oy + o.h - 4 && ln.y + pH > oy + 4;
        if (hitX && hitY) { ln.dead = true; audio.playHit(); }
      }
      ln.obs = ln.obs.filter((o) => o.x > -50);
    };

    const drawLane = (ln: ReturnType<typeof mkLane>, baseY: number, color: string, ducking: boolean, flipped: boolean, label: string) => {
      ctx.save();
      ctx.beginPath(); ctx.rect(0, baseY - 260, W, 300); ctx.clip();
      if (flipped) { ctx.translate(W / 2, baseY - 110); ctx.rotate(Math.PI); ctx.translate(-W / 2, -(baseY - 110)); }
      ctx.fillStyle = '#FEF3C7'; ctx.fillRect(0, baseY - 260, W, 300);
      ctx.fillStyle = '#92400E'; ctx.fillRect(0, baseY, W, 8);
      // Dino body
      const dh = ducking ? 22 : 42;
      const dw = ducking ? 42 : 30;
      ctx.fillStyle = ln.dead ? '#64748B' : color; ctx.strokeStyle = '#111111'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(64, baseY - ln.y - dh, dw, dh, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(64 + dw - 8, baseY - ln.y - dh + 9, 4, 0, Math.PI * 2); ctx.fill();
      for (const o of ln.obs) {
        ctx.fillStyle = o.fly ? '#7C3AED' : '#15803D';
        ctx.beginPath(); ctx.roundRect(o.x, baseY - (o.fly ? 34 : 0) - o.h, o.w, o.h, 6); ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = '#111111'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'left';
      ctx.fillText(`${label} · ${Math.floor(ln.dist)}m`, 14, baseY - 224);
      ctx.restore();
    };

    let last = performance.now(); let raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000); last = now;
      if (pausedRef.current) {
        inputRef.current.p1Jump = false;
        inputRef.current.p2Jump = false;
      }
      if (!done && !pausedRef.current) {
        if (pause > 0) {
          pause -= dt;
          if (pause <= 0) { l1 = mkLane(); l2 = mkLane(); }
        } else {
          stepLane(l1, inputRef.current.p1Jump, inputRef.current.p1Duck, dt, false);
          stepLane(l2, inputRef.current.p2Jump, inputRef.current.p2Duck, dt, mode === 'vs_cpu');
          inputRef.current.p1Jump = false; inputRef.current.p2Jump = false;
          if (l1.dead || l2.dead) {
            const win: 1 | 2 = l1.dead ? 2 : 1;
            if (win === 1) w1++; else w2++;
            onScoreChange(w1, w2, 'Best of 3 Rounds');
            if (w1 >= 2 || w2 >= 2) {
              done = true; audio.playVictory();
              onGameOver(win, win === 1 ? 'Blue Dino Wins!' : 'Red Dino Wins!', w1, w2);
            } else pause = 1.0;
          }
        }
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawLane(l2, 260, '#FF3B30', inputRef.current.p2Duck, flipTopPlayer && mode === 'local_2p', mode === 'vs_cpu' ? 'CPU' : 'RED');
      ctx.fillStyle = '#111111'; ctx.fillRect(0, 300, W, 40);
      drawLane(l1, 580, '#29B6F6', inputRef.current.p1Duck, false, 'BLUE');
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [mode, flipTopPlayer, audio, roundKey, onScoreChange, onGameOver]);

  const btnBar = (p: 1 | 2) => (
    <div className="flex gap-2 w-full max-w-md mx-auto">
      <button type="button" onPointerDown={(e) => { e.preventDefault(); audio.unlock(); if (p === 1) inputRef.current.p1Duck = true; else inputRef.current.p2Duck = true; }} onPointerUp={() => { if (p === 1) inputRef.current.p1Duck = false; else inputRef.current.p2Duck = false; }} onPointerLeave={() => { if (p === 1) inputRef.current.p1Duck = false; else inputRef.current.p2Duck = false; }} className="flex-1 py-2.5 rounded-xl bg-amber-300 text-zinc-950 font-display font-bold text-xs border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">▼ DUCK</button>
      <button type="button" onPointerDown={(e) => { e.preventDefault(); audio.unlock(); if (p === 1) inputRef.current.p1Jump = true; else inputRef.current.p2Jump = true; }} className={`flex-[2] py-2.5 rounded-xl font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer ${p === 2 ? 'bg-[#FF3B30] text-white' : 'bg-[#29B6F6] text-zinc-950'}`}>▲ JUMP</button>
    </div>
  );

  return (
    <div className="relative w-full h-full flex flex-col justify-between bg-[#17202B] p-2 gap-1.5 select-none touch-none">
      {mode === 'local_2p' && <div className={flipTopPlayer ? 'rotate-180' : ''}>{btnBar(2)}</div>}
      <canvas ref={canvasRef} className="w-full flex-1 min-h-0 max-w-[460px] mx-auto rounded-2xl border-[3px] border-zinc-950 object-contain bg-[#FEF3C7]" />
      {btnBar(1)}
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 3. BLOCK DROP 2D (Tetris Duel) — Twin Falling Tetromino Battle
// ─────────────────────────────────────────────────────────────────────────────
const SHAPES: number[][][] = [
  [[1, 1, 1, 1]],
  [[1, 1], [1, 1]],
  [[0, 1, 0], [1, 1, 1]],
  [[1, 1, 0], [0, 1, 1]],
  [[0, 1, 1], [1, 1, 0]],
  [[1, 0, 0], [1, 1, 1]],
  [[0, 0, 1], [1, 1, 1]],
];
const SHAPE_COLS = ['#38BDF8', '#FACC15', '#A855F7', '#EF4444', '#22C55E', '#3B82F6', '#F97316'];

function rotMat(m: number[][]): number[][] {
  return m[0].map((_, c) => m.map((r) => r[c]).reverse());
}

export const BlockDrop2D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  paused = false,
  onScoreChange,
  onGameOver,
}) => {
  const COLS = 8; const ROWS = 14;
  const pausedRef = useRef(Boolean(paused));
  pausedRef.current = Boolean(paused);
  const mkGrid = () => Array.from({ length: ROWS }, () => Array(COLS).fill(0));
  const mkPiece = () => {
    const idx = Math.floor(Math.random() * SHAPES.length);
    return { m: SHAPES[idx], c: idx + 1, x: 3, y: 0 };
  };
  const [tickUi, setTickUi] = useState(0);
  const stateRef = useRef({
    g1: mkGrid(), g2: mkGrid(), p1: mkPiece(), p2: mkPiece(), s1: 0, s2: 0, done: false,
  });

  const fits = (g: number[][], m: number[][], ox: number, oy: number) =>
    m.every((row, r) => row.every((v, c) => !v || (ox + c >= 0 && ox + c < COLS && oy + r < ROWS && (oy + r < 0 || !g[oy + r][ox + c]))));

  const lockAndClear = (who: 1 | 2) => {
    const st = stateRef.current;
    const g = who === 1 ? st.g1 : st.g2;
    const p = who === 1 ? st.p1 : st.p2;
    const oppG = who === 1 ? st.g2 : st.g1;
    p.m.forEach((row, r) => row.forEach((v, c) => { if (v && p.y + r >= 0 && p.y + r < ROWS) g[p.y + r][p.x + c] = p.c; }));
    let cleared = 0;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (g[r].every((v) => v > 0)) {
        g.splice(r, 1); g.unshift(Array(COLS).fill(0)); cleared++; r++;
      }
    }
    if (cleared > 0) {
      audio.playCoin();
      if (who === 1) st.s1 += cleared; else st.s2 += cleared;
      // Send a garbage row to rival!
      const hole = Math.floor(Math.random() * COLS);
      oppG.shift(); oppG.push(Array.from({ length: COLS }, (_, i) => (i === hole ? 0 : 8)));
      onScoreChange(st.s1, st.s2, 'First to 5 Lines!');
      if (st.s1 >= 5 || st.s2 >= 5) {
        st.done = true; audio.playVictory();
        onGameOver(who, who === 1 ? 'Blue Cleared 5 Lines!' : 'Red Cleared 5 Lines!', st.s1, st.s2);
      }
    }
    const np = mkPiece();
    if (!fits(g, np.m, np.x, np.y)) {
      st.done = true; audio.playExplosion();
      const win: 1 | 2 = who === 1 ? 2 : 1;
      onGameOver(win, win === 1 ? 'Red Topped Out!' : 'Blue Topped Out!', st.s1, st.s2);
    }
    if (who === 1) st.p1 = np; else st.p2 = np;
  };

  const act = (who: 1 | 2, k: 'l' | 'r' | 'rot' | 'drop') => {
    const st = stateRef.current; if (st.done || pausedRef.current) return;
    const g = who === 1 ? st.g1 : st.g2;
    const p = who === 1 ? st.p1 : st.p2;
    if (k === 'l' && fits(g, p.m, p.x - 1, p.y)) p.x--;
    if (k === 'r' && fits(g, p.m, p.x + 1, p.y)) p.x++;
    if (k === 'rot') { const rm = rotMat(p.m); if (fits(g, rm, p.x, p.y)) p.m = rm; }
    if (k === 'drop') { while (fits(g, p.m, p.x, p.y + 1)) p.y++; lockAndClear(who); }
    setTickUi((t) => t + 1);
  };

  useEffect(() => {
    stateRef.current = { g1: mkGrid(), g2: mkGrid(), p1: mkPiece(), p2: mkPiece(), s1: 0, s2: 0, done: false };
    onScoreChange(0, 0, 'First to 5 Lines');
    const id = window.setInterval(() => {
      const st = stateRef.current; if (st.done || pausedRef.current) return;
      for (const who of [1, 2] as const) {
        const g = who === 1 ? st.g1 : st.g2;
        const p = who === 1 ? st.p1 : st.p2;
        if (fits(g, p.m, p.x, p.y + 1)) p.y++;
        else lockAndClear(who);
      }
      if (mode === 'vs_cpu' && Math.random() < 0.65) {
        const mv = Math.random() < 0.35 ? 'l' : Math.random() < 0.7 ? 'r' : 'rot';
        act(2, mv);
      }
      setTickUi((t) => t + 1);
    }, 520);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundKey, mode]);

  void tickUi;
  const st = stateRef.current;

  const renderWell = (who: 1 | 2) => {
    const g = who === 1 ? st.g1 : st.g2;
    const p = who === 1 ? st.p1 : st.p2;
    const activeSet = new Set<string>();
    p.m.forEach((row, r) => row.forEach((v, c) => { if (v) activeSet.add(`${p.y + r},${p.x + c}`); }));
    return (
      <div className="flex-1 h-full flex flex-col items-center justify-center gap-1 min-w-0 min-h-0">
        <div className={`shrink-0 px-2.5 py-0.5 rounded-full border-2 border-[#232A32] text-[11px] font-display font-bold text-white shadow-[0_2px_0_#232A32] ${who === 1 ? 'bg-[#1DA1E8]' : 'bg-[#F25041]'}`}>
          {who === 1 ? `BLUE ${st.s1}/5` : `${mode === 'vs_cpu' ? 'CPU' : 'RED'} ${st.s2}/5`}
        </div>
        <div className="flex-1 min-h-0 max-h-[340px] aspect-[8/14] max-w-full bg-white border-[3.5px] border-[#232A32] rounded-2xl p-1 grid grid-cols-8 grid-rows-14 gap-[1.5px] shadow-[0_4px_0_#232A32]">
          {g.map((row, r) =>
            row.map((val, c) => {
              const col = activeSet.has(`${r},${c}`) ? SHAPE_COLS[p.c - 1] : val === 8 ? '#94A3B8' : val > 0 ? SHAPE_COLS[val - 1] : '#EAF2FA';
              return <div key={`${r}-${c}`} className="rounded-[3px] border border-[#232A32]/15" style={{ backgroundColor: col }} />;
            }),
          )}
        </div>
      </div>
    );
  };

  const ctrl = (who: 1 | 2) => (
    <div className="flex gap-1.5 w-full max-w-md mx-auto">
      {(['l', 'rot', 'drop', 'r'] as const).map((k) => (
        <button key={k} type="button" onPointerDown={(e) => { e.preventDefault(); audio.unlock(); act(who, k); }} className={`${k === 'drop' ? 'flex-[1.6] bg-[#F5B422]' : 'flex-1 bg-white'} py-2 rounded-xl text-[#232A32] font-display font-bold text-xs border-[3px] border-[#232A32] shadow-[0_3px_0_#232A32] active:translate-y-0.5 cursor-pointer`}>
          {k === 'l' ? '◀' : k === 'r' ? '▶' : k === 'rot' ? '↻' : 'DROP'}
        </button>
      ))}
    </div>
  );

  return (
    <div className="w-full h-full flex flex-col justify-between bg-[#DCE8F3] tabletop-dots p-2 gap-1.5 select-none touch-none">
      {mode === 'local_2p' && <div className={flipTopPlayer ? 'rotate-180' : ''}>{ctrl(2)}</div>}
      <div className="flex-1 min-h-0 flex items-center justify-center gap-3 w-full max-w-md mx-auto">
        {renderWell(1)}
        {renderWell(2)}
      </div>
      {ctrl(1)}
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 4. FLAPPY RACE 2D (Flappy Sky Duel) — Split-Screen Pipe Flying Race
// ─────────────────────────────────────────────────────────────────────────────
export const FlappyRace2D: React.FC<TwoPlayerGameProps> = ({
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
  const flapRef = useRef({ p1: false, p2: false });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 460; const H = 640;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    canvas.width = W * dpr; canvas.height = H * dpr;

    const mk = () => ({ y: 140, vy: 0, pipes: [] as { x: number; gapY: number; passed: boolean }[], spawn: 0.5, score: 0, dead: false });
    let b1 = mk(); let b2 = mk();
    let w1 = 0; let w2 = 0; let done = false; let pause = 0;
    onScoreChange(0, 0, 'First to 10 Pipes (Best of 3)');

    const step = (b: ReturnType<typeof mk>, flap: boolean, dt: number, isCpu: boolean) => {
      if (b.dead) return;
      if (isCpu) {
        const nextP = b.pipes.find((p) => p.x + 42 > 76);
        const goalY = nextP ? nextP.gapY : 135;
        if (b.y > goalY + 14 && b.vy > -40) flap = true;
      }
      if (flap) { b.vy = -245; audio.playUiClick(); }
      b.vy += 680 * dt; b.y += b.vy * dt;
      if (b.y < 14 || b.y > 276) { b.dead = true; audio.playHit(); }
      b.spawn -= dt;
      if (b.spawn <= 0) {
        b.pipes.push({ x: W + 30, gapY: 85 + Math.random() * 115, passed: false });
        b.spawn = 1.45;
      }
      for (const p of b.pipes) {
        p.x -= 175 * dt;
        if (!p.passed && p.x + 42 < 78) { p.passed = true; b.score++; audio.playCoin(); }
        if (p.x < 94 && p.x + 42 > 62 && Math.abs(b.y - p.gapY) > 48) { b.dead = true; audio.playHit(); }
      }
      b.pipes = b.pipes.filter((p) => p.x > -60);
    };

    const draw = (b: ReturnType<typeof mk>, topY: number, col: string, flipped: boolean, lbl: string) => {
      ctx.save();
      ctx.beginPath(); ctx.rect(0, topY, W, 300); ctx.clip();
      if (flipped) { ctx.translate(W / 2, topY + 150); ctx.rotate(Math.PI); ctx.translate(-W / 2, -(topY + 150)); }
      ctx.fillStyle = '#38BDF8'; ctx.fillRect(0, topY, W, 300);
      ctx.fillStyle = '#22C55E'; ctx.fillRect(0, topY + 284, W, 16);
      for (const p of b.pipes) {
        ctx.fillStyle = '#16A34A'; ctx.strokeStyle = '#111111'; ctx.lineWidth = 3;
        ctx.fillRect(p.x, topY, 42, Math.max(0, p.gapY - 52));
        ctx.strokeRect(p.x, topY, 42, Math.max(0, p.gapY - 52));
        const by = topY + p.gapY + 52;
        ctx.fillRect(p.x, by, 42, Math.max(0, topY + 284 - by));
        ctx.strokeRect(p.x, by, 42, Math.max(0, topY + 284 - by));
      }
      ctx.fillStyle = b.dead ? '#64748B' : col; ctx.strokeStyle = '#111111'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(78, topY + b.y, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(84, topY + b.y - 4, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#111111'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'left';
      ctx.fillText(`${lbl} · ${b.score}/10`, 14, topY + 22);
      ctx.restore();
    };

    let last = performance.now(); let raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000); last = now;
      if (pausedRef.current) {
        flapRef.current.p1 = false;
        flapRef.current.p2 = false;
      }
      if (!done && !pausedRef.current) {
        if (pause > 0) { pause -= dt; if (pause <= 0) { b1 = mk(); b2 = mk(); } }
        else {
          step(b1, flapRef.current.p1, dt, false);
          step(b2, flapRef.current.p2, dt, mode === 'vs_cpu');
          flapRef.current.p1 = false; flapRef.current.p2 = false;
          if (b1.dead || b2.dead || b1.score >= 10 || b2.score >= 10) {
            const win: 1 | 2 = b1.score >= 10 || b2.dead ? 1 : 2;
            if (win === 1) w1++; else w2++;
            onScoreChange(w1, w2, 'Best of 3');
            if (w1 >= 2 || w2 >= 2) {
              done = true; audio.playVictory();
              onGameOver(win, win === 1 ? 'Blue Bird Wins!' : 'Red Bird Wins!', w1, w2);
            } else pause = 1.0;
          }
        }
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(b2, 0, '#FF3B30', flipTopPlayer && mode === 'local_2p', mode === 'vs_cpu' ? 'CPU' : 'RED');
      ctx.fillStyle = '#111111'; ctx.fillRect(0, 300, W, 40);
      draw(b1, 340, '#29B6F6', false, 'BLUE');
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [mode, flipTopPlayer, audio, roundKey, onScoreChange, onGameOver]);

  return (
    <div className="relative w-full h-full flex flex-col justify-between bg-[#17202B] p-2 gap-1.5 select-none touch-none">
      {mode === 'local_2p' && (
        <button type="button" onPointerDown={(e) => { e.preventDefault(); audio.unlock(); flapRef.current.p2 = true; }} className={`w-full max-w-md mx-auto py-2.5 rounded-xl bg-[#FF3B30] text-white font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer ${flipTopPlayer ? 'rotate-180' : ''}`}>
          FLAP RED!
        </button>
      )}
      <canvas ref={canvasRef} onPointerDown={(e) => { audio.unlock(); const r = e.currentTarget.getBoundingClientRect(); if ((e.clientY - r.top) / Math.max(1, r.height) > 0.5) flapRef.current.p1 = true; else if (mode === 'local_2p') flapRef.current.p2 = true; }} className="w-full flex-1 min-h-0 max-w-[460px] mx-auto rounded-2xl border-[3px] border-zinc-950 object-contain" />
      <button type="button" onPointerDown={(e) => { e.preventDefault(); audio.unlock(); flapRef.current.p1 = true; }} className="w-full max-w-md mx-auto py-2.5 rounded-xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">
        FLAP BLUE!
      </button>
    </div>
  );
};
