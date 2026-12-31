import React, { useEffect, useRef, useState } from 'react';
import { TwoPlayerGameProps } from '../../TwoPlayerProps';

const P1_COL = '#007AFF';
const P1_LT = '#7DD3FC';
const P2_COL = '#FF3B30';
const P2_LT = '#FCA5A5';

function useCanvasLoop(
  canvasRef: React.RefObject<HTMLCanvasElement | null>,
  roundKey: number,
  step: (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    dt: number,
    elapsed: number,
  ) => void,
) {
  const stepRef = useRef(step);
  stepRef.current = step;
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let disposed = false;
    let raf = 0;
    let last = performance.now();
    let elapsed = 0;
    const resize = () => {
      const parent = canvas.parentElement;
      const w = Math.max(240, parent?.clientWidth ?? 400);
      const h = Math.max(300, parent?.clientHeight ?? 600);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);
    const loop = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.04, Math.max(0.001, (now - last) / 1000));
      last = now;
      elapsed += dt;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      stepRef.current(ctx, w, h, dt, elapsed);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [canvasRef, roundKey]);
}

/* ============================================================================
 * 1. GRAVITY SLING (magnet_orbit_2p)
 * Drag-to-sling pucks around a live central black hole with curved trajectory preview!
 * ============================================================================ */
export const GravitySling2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<{
    p1: number;
    p2: number;
    ended: boolean;
    turn: 1 | 2;
    pucks: { x: number; y: number; vx: number; vy: number; owner: 1 | 2; life: number; trail: [number, number][] }[];
    rings: { angle: number; radius: number; alive: boolean }[];
    drag: { owner: 1 | 2; sx: number; sy: number; cx: number; cy: number; pid: number } | null;
    shieldPhase: number;
    botTimer: number;
    flash: string | null;
    flashT: number;
  }>({
    p1: 0,
    p2: 0,
    ended: false,
    turn: 1,
    pucks: [],
    rings: [],
    drag: null,
    shieldPhase: 0,
    botTimer: 0.9,
    flash: null,
    flashT: 0,
  });

  useEffect(() => {
    stateRef.current = {
      p1: 0,
      p2: 0,
      ended: false,
      turn: 1,
      pucks: [],
      rings: [
        { angle: 0.4, radius: 0.25, alive: true },
        { angle: 2.5, radius: 0.25, alive: true },
        { angle: 4.5, radius: 0.25, alive: true },
      ],
      drag: null,
      shieldPhase: 0,
      botTimer: 0.85,
      flash: 'SLING AROUND THE CORE',
      flashT: 1.4,
    };
    onScoreChange(0, 0, 'First to 5 Goals');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundKey, mode]);

  const scoreGoal = (scorer: 1 | 2, msg: string) => {
    const s = stateRef.current;
    if (s.ended) return;
    if (scorer === 1) s.p1 += 1;
    else s.p2 += 1;
    audio.playGoal?.() ?? audio.playPowerup();
    s.flash = msg;
    s.flashT = 1.05;
    onScoreChange(s.p1, s.p2, `First to 5 Goals`);
    if (s.p1 >= 5 || s.p2 >= 5) {
      s.ended = true;
      onGameOver(
        s.p1 >= 5 ? 1 : 2,
        s.p1 >= 5 ? 'P1 Mastered Gravity!' : 'P2 Mastered Gravity!',
        s.p1,
        s.p2,
      );
    }
  };

  useCanvasLoop(canvasRef, roundKey, (ctx, w, h, dt, elapsed) => {
    const s = stateRef.current;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const wellR = Math.min(w, h) * 0.085;
    const G = Math.min(w, h) * Math.min(w, h) * 0.72;
    const goalW = Math.min(w * 0.34, 150);

    s.shieldPhase += dt * 1.45;
    if (s.flashT > 0) s.flashT = Math.max(0, s.flashT - dt);

    // CPU Bot launches curved shot
    if (mode === 'vs_cpu' && !s.ended) {
      s.botTimer -= dt;
      if (s.botTimer <= 0 && s.pucks.filter((p) => p.owner === 2).length < 2) {
        s.botTimer = 1.25 + Math.random() * 0.55;
        const side = Math.random() < 0.5 ? -1 : 1;
        const sx = cx + side * w * 0.22;
        const sy = h * 0.14;
        const ang = Math.PI * 0.5 - side * (0.36 + Math.random() * 0.2);
        const spd = Math.min(w, h) * (0.72 + Math.random() * 0.18);
        s.pucks.push({
          x: sx,
          y: sy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          owner: 2,
          life: 4.5,
          trail: [],
        });
        audio.playDash?.() ?? audio.playUiClick();
      }
    }

    // Shield positions
    const p2ShieldX = cx + Math.sin(s.shieldPhase) * (goalW * 0.56);
    const p1ShieldX = cx + Math.sin(-s.shieldPhase * 1.07 + 1.2) * (goalW * 0.56);
    const shieldHalf = 22;

    // Physics step
    for (let i = s.pucks.length - 1; i >= 0; i--) {
      const p = s.pucks[i];
      p.life -= dt;
      const dx = cx - p.x;
      const dy = cy - p.y;
      const d2 = Math.max(wellR * wellR * 0.9, dx * dx + dy * dy);
      const d = Math.sqrt(d2);
      const acc = G / d2;
      p.vx += (dx / d) * acc * dt;
      p.vy += (dy / d) * acc * dt;
      const maxV = Math.min(w, h) * 1.28;
      const sp = Math.hypot(p.vx, p.vy);
      if (sp > maxV) {
        p.vx = (p.vx / sp) * maxV;
        p.vy = (p.vy / sp) * maxV;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.trail.push([p.x, p.y]);
      if (p.trail.length > 18) p.trail.shift();

      // Side walls
      if (p.x < 14) {
        p.x = 14;
        p.vx = Math.abs(p.vx) * 0.92;
        audio.playHit?.();
      } else if (p.x > w - 14) {
        p.x = w - 14;
        p.vx = -Math.abs(p.vx) * 0.92;
        audio.playHit?.();
      }

      // Rings boost
      s.rings.forEach((rg) => {
        if (!rg.alive) return;
        const rx = cx + Math.cos(rg.angle + elapsed * 0.65) * Math.min(w, h) * rg.radius;
        const ry = cy + Math.sin(rg.angle + elapsed * 0.65) * Math.min(w, h) * rg.radius;
        if (Math.hypot(p.x - rx, p.y - ry) < 22) {
          rg.alive = false;
          p.vx *= 1.18;
          p.vy *= 1.18;
          audio.playCoin();
          setTimeout(() => {
            rg.alive = true;
          }, 4200);
        }
      });

      // Orbiting shields
      if (Math.abs(p.y - 44) < 15 && Math.abs(p.x - p2ShieldX) < shieldHalf + 8 && p.vy < 0) {
        p.vy = Math.abs(p.vy) * 0.95;
        audio.playUiClick();
      }
      if (Math.abs(p.y - (h - 44)) < 15 && Math.abs(p.x - p1ShieldX) < shieldHalf + 8 && p.vy > 0) {
        p.vy = -Math.abs(p.vy) * 0.95;
        audio.playUiClick();
      }

      // Goals!
      if (p.y < 18 && Math.abs(p.x - cx) < goalW * 0.5) {
        s.pucks.splice(i, 1);
        scoreGoal(1, 'ORBIT STRIKE! +1');
        continue;
      }
      if (p.y > h - 18 && Math.abs(p.x - cx) < goalW * 0.5) {
        s.pucks.splice(i, 1);
        scoreGoal(2, 'GRAVITY GOAL! +1');
        continue;
      }

      // Bounce off top/bottom non-goal rails
      if (p.y < 16) {
        p.y = 16;
        p.vy = Math.abs(p.vy) * 0.85;
      } else if (p.y > h - 16) {
        p.y = h - 16;
        p.vy = -Math.abs(p.vy) * 0.85;
      }

      // Black hole swallow
      if (d < wellR * 0.88 || p.life <= 0) {
        s.pucks.splice(i, 1);
      }
    }

    // Background deep starfield
    const bg = ctx.createRadialGradient(cx, cy, wellR * 0.5, cx, cy, Math.max(w, h) * 0.72);
    bg.addColorStop(0, '#1E1B4B');
    bg.addColorStop(0.35, '#0B1222');
    bg.addColorStop(1, '#05080F');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Orbital contour rings
    ctx.strokeStyle = 'rgba(56,189,248,0.12)';
    ctx.lineWidth = 1.5;
    for (let r = 1; r <= 4; r++) {
      ctx.beginPath();
      ctx.arc(cx, cy, wellR + r * Math.min(w, h) * 0.085, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Midline divider
    ctx.setLineDash([8, 10]);
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.moveTo(14, cy);
    ctx.lineTo(w - 14, cy);
    ctx.stroke();
    ctx.setLineDash([]);

    // Goal gates
    ctx.fillStyle = P2_COL;
    ctx.fillRect(cx - goalW / 2, 0, goalW, 14);
    ctx.fillStyle = P1_COL;
    ctx.fillRect(cx - goalW / 2, h - 14, goalW, 14);

    // Shields
    ctx.fillStyle = P2_LT;
    ctx.strokeStyle = '#0B1120';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(p2ShieldX - shieldHalf, 36, shieldHalf * 2, 12, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = P1_LT;
    ctx.beginPath();
    ctx.roundRect(p1ShieldX - shieldHalf, h - 48, shieldHalf * 2, 12, 6);
    ctx.fill();
    ctx.stroke();

    // Energy rings
    s.rings.forEach((rg) => {
      if (!rg.alive) return;
      const rx = cx + Math.cos(rg.angle + elapsed * 0.65) * Math.min(w, h) * rg.radius;
      const ry = cy + Math.sin(rg.angle + elapsed * 0.65) * Math.min(w, h) * rg.radius;
      ctx.beginPath();
      ctx.arc(rx, ry, 13, 0, Math.PI * 2);
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 4;
      ctx.stroke();
    });

    // Black hole accretion disk
    const bhGlow = ctx.createRadialGradient(cx, cy, wellR * 0.5, cx, cy, wellR * 2.1);
    bhGlow.addColorStop(0, 'rgba(56,189,248,0.85)');
    bhGlow.addColorStop(0.5, 'rgba(139,92,246,0.35)');
    bhGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = bhGlow;
    ctx.beginPath();
    ctx.arc(cx, cy, wellR * 2.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.arc(cx, cy, wellR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7DD3FC';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Drag gravity preview arc
    if (s.drag) {
      const d = s.drag;
      let px = d.sx;
      let py = d.sy;
      let pvx = (d.sx - d.cx) * 4.1;
      let pvy = (d.sy - d.cy) * 4.1;
      const maxV = Math.min(w, h) * 1.25;
      const sp = Math.hypot(pvx, pvy);
      if (sp > maxV) {
        pvx = (pvx / sp) * maxV;
        pvy = (pvy / sp) * maxV;
      }
      ctx.fillStyle = d.owner === 1 ? P1_LT : P2_LT;
      for (let k = 0; k < 18; k++) {
        const dx = cx - px;
        const dy = cy - py;
        const dist2 = Math.max(wellR * wellR, dx * dx + dy * dy);
        const dist = Math.sqrt(dist2);
        pvx += (dx / dist) * (G / dist2) * 0.045;
        pvy += (dy / dist) * (G / dist2) * 0.045;
        px += pvx * 0.045;
        py += pvy * 0.045;
        ctx.globalAlpha = 1 - k / 20;
        ctx.beginPath();
        ctx.arc(px, py, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(d.sx, d.sy, 12, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Active pucks
    s.pucks.forEach((p) => {
      if (p.trail.length > 1) {
        ctx.beginPath();
        p.trail.forEach(([tx, ty], idx) => (idx === 0 ? ctx.moveTo(tx, ty) : ctx.lineTo(tx, ty)));
        ctx.strokeStyle = p.owner === 1 ? 'rgba(56,189,248,0.55)' : 'rgba(252,165,165,0.55)';
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(p.x, p.y, 11, 0, Math.PI * 2);
      ctx.fillStyle = p.owner === 1 ? P1_COL : P2_COL;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
    });

    // Subtle zone labels
    ctx.font = '700 11px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillText('DRAG & RELEASE TO SLING', cx, h - 64);
    if (mode === 'local_2p') {
      ctx.fillText('DRAG & RELEASE TO SLING', cx, 72);
    }

    if (s.flashT > 0 && s.flash) {
      ctx.fillStyle = 'rgba(250,204,21,0.95)';
      ctx.font = '900 18px system-ui, sans-serif';
      ctx.fillText(s.flash, cx, cy + wellR + 30);
    }
  });

  const handleDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (s.ended || s.drag) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const owner: 1 | 2 = y > rect.height * 0.5 ? 1 : 2;
    if (owner === 2 && mode === 'vs_cpu') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    s.drag = { owner, sx: x, sy: y, cx: x, cy: y, pid: e.pointerId };
  };

  const handleMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (!s.drag || s.drag.pid !== e.pointerId) return;
    const rect = e.currentTarget.getBoundingClientRect();
    s.drag.cx = e.clientX - rect.left;
    s.drag.cy = e.clientY - rect.top;
  };

  const handleUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (!s.drag || s.drag.pid !== e.pointerId) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const d = s.drag;
    s.drag = null;
    const vx = (d.sx - d.cx) * 4.1;
    const vy = (d.sy - d.cy) * 4.1;
    if (Math.hypot(vx, vy) < 60) return;
    const maxV = Math.min(rect.width, rect.height) * 1.25;
    const sp = Math.hypot(vx, vy);
    s.pucks.push({
      x: d.sx,
      y: d.sy,
      vx: sp > maxV ? (vx / sp) * maxV : vx,
      vy: sp > maxV ? (vy / sp) * maxV : vy,
      owner: d.owner,
      life: 4.5,
      trail: [],
    });
    if (s.pucks.length > 6) s.pucks.shift();
    audio.playUiClick();
  };

  return (
    <div className="w-full h-full relative rounded-2xl overflow-hidden border-[3px] border-[#090D14] bg-[#05080F] touch-none">
      <canvas
        ref={canvasRef}
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={handleUp}
        className="block w-full h-full cursor-crosshair"
      />
    </div>
  );
};

/* ============================================================================
 * 2. ANVIL FORGE (anvil_forge_2p)
 * Blacksmith hammer timing clash — temper your blade in 3 strikes, then CLASH!
 * ============================================================================ */
export const AnvilForge2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const [phase, setPhase] = useState<'strike' | 'clash'>('strike');
  const [p1Wins, setP1Wins] = useState(0);
  const [p2Wins, setP2Wins] = useState(0);
  const [p1Temp, setP1Temp] = useState(0);
  const [p2Temp, setP2Temp] = useState(0);
  const [p1Strikes, setP1Strikes] = useState(0);
  const [p2Strikes, setP2Strikes] = useState(0);
  const [p1Cursor, setP1Cursor] = useState(0);
  const [p2Cursor, setP2Cursor] = useState(0);
  const [banner, setBanner] = useState('TEMPER YOUR BLADE!');

  const refs = useRef({
    c1: 0,
    c2: 0,
    d1: 1,
    d2: -1,
    s1: 0,
    s2: 0,
    t1: 0,
    t2: 0,
    w1: 0,
    w2: 0,
    phase: 'strike' as 'strike' | 'clash',
    ended: false,
    clashT: 0,
    botCd: 0.7,
    target1: 0.5,
    target2: 0.5,
  });

  useEffect(() => {
    refs.current = {
      c1: 0.1,
      c2: 0.9,
      d1: 1,
      d2: -1,
      s1: 0,
      s2: 0,
      t1: 0,
      t2: 0,
      w1: 0,
      w2: 0,
      phase: 'strike',
      ended: false,
      clashT: 0,
      botCd: 0.65,
      target1: 0.35 + Math.random() * 0.3,
      target2: 0.35 + Math.random() * 0.3,
    };
    setPhase('strike');
    setP1Wins(0);
    setP2Wins(0);
    setP1Temp(0);
    setP2Temp(0);
    setP1Strikes(0);
    setP2Strikes(0);
    setBanner('TAP INSIDE GOLD ZONE!');
    onScoreChange(0, 0, 'Break 3 Blades');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundKey, mode]);

  const strike = (who: 1 | 2) => {
    const r = refs.current;
    if (r.ended || r.phase !== 'strike') return;
    if (who === 1 && r.s1 >= 3) return;
    if (who === 2 && r.s2 >= 3) return;

    const cursor = who === 1 ? r.c1 : r.c2;
    const target = who === 1 ? r.target1 : r.target2;
    const err = Math.abs(cursor - target);
    const pts = err < 0.08 ? 4 : err < 0.16 ? 2 : 1;
    if (pts === 4) audio.playPowerup();
    else audio.playHit?.() ?? audio.playUiClick();

    if (who === 1) {
      r.s1 += 1;
      r.t1 += pts;
      r.target1 = 0.25 + Math.random() * 0.5;
      setP1Strikes(r.s1);
      setP1Temp(r.t1);
    } else {
      r.s2 += 1;
      r.t2 += pts;
      r.target2 = 0.25 + Math.random() * 0.5;
      setP2Strikes(r.s2);
      setP2Temp(r.t2);
    }

    if (r.s1 >= 3 && r.s2 >= 3) {
      r.phase = 'clash';
      r.clashT = 1.35;
      setPhase('clash');
      if (r.t1 > r.t2) {
        r.w1 += 1;
        setP1Wins(r.w1);
        setBanner(`CLASH! P1 ${r.t1} vs ${r.t2} — P2 CRACKED!`);
      } else if (r.t2 > r.t1) {
        r.w2 += 1;
        setP2Wins(r.w2);
        setBanner(`CLASH! P2 ${r.t2} vs ${r.t1} — P1 CRACKED!`);
      } else {
        setBanner(`EVEN CLASH! ${r.t1} – ${r.t2}`);
      }
      audio.playCoin();
      onScoreChange(r.w1, r.w2, 'Break 3 Blades');
      if (r.w1 >= 3 || r.w2 >= 3) {
        r.ended = true;
        setTimeout(() => {
          onGameOver(
            r.w1 >= 3 ? 1 : 2,
            r.w1 >= 3 ? 'P1 Forged the Master Blade!' : 'P2 Forged the Master Blade!',
            r.w1,
            r.w2,
          );
        }, 700);
      }
    }
  };

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const r = refs.current;
      if (!r.ended) {
        if (r.phase === 'strike') {
          const spd = 1.25 + (r.w1 + r.w2) * 0.14;
          r.c1 += r.d1 * dt * spd;
          if (r.c1 >= 1) {
            r.c1 = 1;
            r.d1 = -1;
          } else if (r.c1 <= 0) {
            r.c1 = 0;
            r.d1 = 1;
          }
          r.c2 += r.d2 * dt * spd;
          if (r.c2 >= 1) {
            r.c2 = 1;
            r.d2 = -1;
          } else if (r.c2 <= 0) {
            r.c2 = 0;
            r.d2 = 1;
          }
          setP1Cursor(r.c1);
          setP2Cursor(r.c2);

          if (mode === 'vs_cpu' && r.s2 < 3) {
            r.botCd -= dt;
            if (r.botCd <= 0 && Math.abs(r.c2 - r.target2) < 0.095) {
              strike(2);
              r.botCd = 0.48 + Math.random() * 0.25;
            }
          }
        } else {
          r.clashT -= dt;
          if (r.clashT <= 0) {
            r.phase = 'strike';
            r.s1 = 0;
            r.s2 = 0;
            r.t1 = 0;
            r.t2 = 0;
            r.target1 = 0.25 + Math.random() * 0.5;
            r.target2 = 0.25 + Math.random() * 0.5;
            setPhase('strike');
            setP1Strikes(0);
            setP2Strikes(0);
            setP1Temp(0);
            setP2Temp(0);
            setBanner('NEW BLADE — HAMMER NOW!');
          }
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundKey, mode]);

  const ForgeStation = ({
    who,
    wins,
    temp,
    strikes,
    cursor,
    target,
    flipped,
  }: {
    who: 1 | 2;
    wins: number;
    temp: number;
    strikes: number;
    cursor: number;
    target: number;
    flipped?: boolean;
  }) => {
    const color = who === 1 ? P1_COL : P2_COL;
    return (
      <div
        className={`flex-1 flex flex-col items-center justify-center gap-3 p-4 ${flipped ? 'rotate-180' : ''}`}
      >
        <div className="flex items-center justify-between w-full max-w-sm">
          <span className="font-display font-black text-base" style={{ color }}>
            {who === 1 ? 'P1 SMITH' : mode === 'vs_cpu' ? 'CPU SMITH' : 'P2 SMITH'}
          </span>
          <span className="font-mono text-xs text-amber-300 font-bold">
            TEMPER {temp} · {wins}/3
          </span>
        </div>

        {/* Blade Visual */}
        <div className="w-full max-w-sm h-10 flex items-center justify-center">
          <div className="w-12 h-5 rounded-l-lg bg-amber-900 border-2 border-amber-300" />
          <div className="w-4 h-9 bg-amber-400 border-2 border-zinc-950 rounded-sm" />
          <div
            className="h-6 rounded-r-full border-2 border-zinc-950 transition-all duration-200"
            style={{
              width: `${Math.min(180, 65 + temp * 9)}px`,
              background: temp >= 8 ? 'linear-gradient(90deg, #FDE047, #F97316)' : temp >= 4 ? 'linear-gradient(90deg, #FB923C, #CBD5E1)' : '#94A3B8',
            }}
          />
        </div>

        {/* Gauge */}
        <div className="relative w-full max-w-sm h-9 rounded-xl bg-[#0F172A] border-[3px] border-zinc-950 overflow-hidden">
          <div
            className="absolute top-0 bottom-0 bg-amber-400/35 border-x-2 border-amber-300"
            style={{ left: `${(target - 0.14) * 100}%`, width: '28%' }}
          />
          <div
            className="absolute top-0 bottom-0 bg-amber-400"
            style={{ left: `${(target - 0.05) * 100}%`, width: '10%' }}
          />
          <div
            className="absolute top-0 bottom-0 w-2 rounded-full bg-white shadow-[0_0_12px_#fff]"
            style={{ left: `calc(${cursor * 100}% - 4px)` }}
          />
        </div>

        <button
          disabled={(who === 2 && mode === 'vs_cpu') || phase !== 'strike' || strikes >= 3}
          onPointerDown={() => strike(who)}
          className="w-full max-w-sm py-4 rounded-2xl border-[3px] border-zinc-950 shadow-[0_5px_0_#090D14] font-display font-black text-xl tracking-wide text-white active:translate-y-1 cursor-pointer disabled:opacity-45"
          style={{ backgroundColor: color }}
        >
          {strikes >= 3 ? 'READY TO CLASH!' : `HAMMER! (${strikes}/3)`}
        </button>
      </div>
    );
  };

  return (
    <div className="w-full h-full flex flex-col rounded-2xl overflow-hidden border-[3px] border-[#090D14] bg-gradient-to-b from-[#2B1209] via-[#1C0F0A] to-[#2B1209] text-white">
      <ForgeStation
        who={2}
        wins={p2Wins}
        temp={p2Temp}
        strikes={p2Strikes}
        cursor={p2Cursor}
        target={refs.current.target2}
        flipped={mode === 'local_2p' && flipTopPlayer}
      />
      <div className="py-2 px-4 bg-[#090D14] border-y-2 border-amber-500/60 text-center font-display font-black text-sm sm:text-base text-amber-300 tracking-wider">
        {banner}
      </div>
      <ForgeStation
        who={1}
        wins={p1Wins}
        temp={p1Temp}
        strikes={p1Strikes}
        cursor={p1Cursor}
        target={refs.current.target1}
      />
    </div>
  );
};

/* ============================================================================
 * 3. GLASS BRIDGE (glass_bridge_2p)
 * Bluff-trap & simultaneous leap across 6 glowing glass rows!
 * ============================================================================ */
export const GlassBridge2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const ROWS = 6;
  const [p1Row, setP1Row] = useState(0);
  const [p2Row, setP2Row] = useState(0);
  const [phase, setPhase] = useState<'trap' | 'jump' | 'reveal'>('trap');
  const [p1Trap, setP1Trap] = useState<0 | 1 | null>(null);
  const [p2Trap, setP2Trap] = useState<0 | 1 | null>(null);
  const [p1Pick, setP1Pick] = useState<0 | 1 | null>(null);
  const [p2Pick, setP2Pick] = useState<0 | 1 | null>(null);
  const [msg, setMsg] = useState('PLANT A TRAP ON RIVAL’S NEXT ROW!');
  const endedRef = useRef(false);

  useEffect(() => {
    endedRef.current = false;
    setP1Row(0);
    setP2Row(0);
    setPhase('trap');
    setP1Trap(null);
    setP2Trap(null);
    setP1Pick(null);
    setP2Pick(null);
    setMsg('SECRETLY ARM LEFT OR RIGHT TRAP!');
    onScoreChange(0, 0, 'Cross 6 Rows');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundKey, mode]);

  useEffect(() => {
    if (mode !== 'vs_cpu' || endedRef.current) return;
    const t = setTimeout(() => {
      if (phase === 'trap' && p2Trap === null) {
        setP2Trap(Math.random() < 0.5 ? 0 : 1);
      } else if (phase === 'jump' && p2Pick === null) {
        setP2Pick(Math.random() < 0.5 ? 0 : 1);
      }
    }, 450);
    return () => clearTimeout(t);
  }, [phase, p2Trap, p2Pick, mode]);

  useEffect(() => {
    if (phase === 'trap' && p1Trap !== null && p2Trap !== null) {
      audio.playUiClick();
      setPhase('jump');
      setMsg('NOW JUMP! PICK A SAFE PANE!');
    }
  }, [phase, p1Trap, p2Trap, audio]);

  useEffect(() => {
    if (phase !== 'jump' || p1Pick === null || p2Pick === null || endedRef.current) return;
    setPhase('reveal');
    const p1Fell = p1Pick === p2Trap;
    const p2Fell = p2Pick === p1Trap;
    const next1 = p1Fell ? Math.max(0, p1Row - 1) : p1Row + 1;
    const next2 = p2Fell ? Math.max(0, p2Row - 1) : p2Row + 1;

    if (p1Fell || p2Fell) audio.playHit?.() ?? audio.playUiClick();
    else audio.playCoin();

    setMsg(
      p1Fell && p2Fell
        ? 'BOTH SHATTERED! STEP BACK!'
        : p1Fell
          ? 'P1 HIT THE TRAP! P2 ADVANCES!'
          : p2Fell
            ? 'P2 HIT THE TRAP! P1 ADVANCES!'
            : 'BOTH SAFE! +1 ROW!',
    );

    const timer = setTimeout(() => {
      setP1Row(next1);
      setP2Row(next2);
      onScoreChange(next1, next2, 'Cross 6 Rows');
      if (next1 >= ROWS || next2 >= ROWS) {
        endedRef.current = true;
        onGameOver(
          next1 > next2 ? 1 : next2 > next1 ? 2 : 'draw',
          next1 > next2
            ? 'P1 Crossed the Bridge!'
            : next2 > next1
              ? 'P2 Crossed the Bridge!'
              : 'Photo Finish Draw!',
          next1,
          next2,
        );
      } else {
        setP1Trap(null);
        setP2Trap(null);
        setP1Pick(null);
        setP2Pick(null);
        setPhase('trap');
        setMsg('PLANT YOUR NEXT TRAP!');
      }
    }, 950);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, p1Pick, p2Pick]);

  const Controls = ({ who, flipped }: { who: 1 | 2; flipped?: boolean }) => {
    const color = who === 1 ? P1_COL : P2_COL;
    const chosen = phase === 'trap' ? (who === 1 ? p1Trap : p2Trap) : who === 1 ? p1Pick : p2Pick;
    const disabled = (who === 2 && mode === 'vs_cpu') || phase === 'reveal' || chosen !== null;
    const handle = (side: 0 | 1) => {
      if (disabled) return;
      audio.playUiClick();
      if (phase === 'trap') {
        who === 1 ? setP1Trap(side) : setP2Trap(side);
      } else {
        who === 1 ? setP1Pick(side) : setP2Pick(side);
      }
    };
    return (
      <div className={`px-4 py-3 flex items-center justify-center gap-3 ${flipped ? 'rotate-180' : ''}`}>
        {([0, 1] as const).map((side) => (
          <button
            key={side}
            disabled={disabled}
            onPointerDown={() => handle(side)}
            className="flex-1 max-w-[150px] py-3.5 rounded-2xl border-[3px] border-zinc-950 font-display font-black text-sm shadow-[0_4px_0_#090D14] active:translate-y-0.5 cursor-pointer disabled:opacity-50"
            style={{ backgroundColor: chosen === side ? '#FACC15' : color, color: chosen === side ? '#090D14' : '#fff' }}
          >
            {phase === 'trap'
              ? `TRAP ${side === 0 ? 'LEFT' : 'RIGHT'}`
              : `JUMP ${side === 0 ? 'LEFT' : 'RIGHT'}`}
          </button>
        ))}
      </div>
    );
  };

  return (
    <div className="w-full h-full flex flex-col justify-between rounded-2xl overflow-hidden border-[3px] border-[#090D14] bg-gradient-to-b from-[#062133] via-[#0B334D] to-[#062133] text-white">
      <Controls who={2} flipped={mode === 'local_2p' && flipTopPlayer} />

      <div className="flex-1 px-4 flex flex-col items-center justify-center gap-2">
        <div className="text-xs font-mono font-bold text-cyan-300 tracking-wider uppercase text-center">
          {msg}
        </div>
        <div className="w-full max-w-md flex flex-col-reverse gap-1.5">
          {Array.from({ length: ROWS }, (_, r) => (
            <div key={r} className="grid grid-cols-2 gap-2.5 h-9">
              {/* P1 lane vs P2 lane progress visualization */}
              <div
                className={`rounded-xl border-2 flex items-center justify-center font-mono text-xs font-bold transition-all ${
                  p1Row > r
                    ? 'bg-sky-500/80 border-white text-white'
                    : p1Row === r
                      ? 'bg-sky-400/25 border-sky-300 text-sky-200 animate-pulse'
                      : 'bg-cyan-950/60 border-cyan-500/35 text-cyan-500'
                }`}
              >
                {p1Row === r ? 'P1 HERE' : `P1 · ${r + 1}`}
              </div>
              <div
                className={`rounded-xl border-2 flex items-center justify-center font-mono text-xs font-bold transition-all ${
                  p2Row > r
                    ? 'bg-rose-500/80 border-white text-white'
                    : p2Row === r
                      ? 'bg-rose-400/25 border-rose-300 text-rose-200 animate-pulse'
                      : 'bg-cyan-950/60 border-cyan-500/35 text-cyan-500'
                }`}
              >
                {p2Row === r ? 'P2 HERE' : `P2 · ${r + 1}`}
              </div>
            </div>
          ))}
        </div>
      </div>

      <Controls who={1} />
    </div>
  );
};

/* ============================================================================
 * 4. WRECKING CRANE (wreck_pendulum_2p)
 * Hold to wind magnetic torque on a swinging iron crane ball, release to smash crates!
 * ============================================================================ */
export const WreckingCrane2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sRef = useRef({
    a1: -0.9,
    a2: 0.9,
    av1: 1.9,
    av2: -1.9,
    holding1: false,
    holding2: false,
    balls: [] as { x: number; y: number; vx: number; vy: number; owner: 1 | 2 }[],
    p1Hp: [2, 2, 2],
    p2Hp: [2, 2, 2],
    ended: false,
    botT: 0.85,
  });

  useEffect(() => {
    sRef.current = {
      a1: -0.8,
      a2: 0.8,
      av1: 2.1,
      av2: -2.1,
      holding1: false,
      holding2: false,
      balls: [],
      p1Hp: [2, 2, 2],
      p2Hp: [2, 2, 2],
      ended: false,
      botT: 0.8,
    };
    onScoreChange(0, 0, 'Smash 3 Crates');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundKey, mode]);

  const fireCrane = (who: 1 | 2, w: number, h: number) => {
    const s = sRef.current;
    if (s.ended || s.balls.filter((b) => b.owner === who).length >= 2) return;
    const pivotX = who === 1 ? w * 0.5 : w * 0.5;
    const pivotY = who === 1 ? h * 0.72 : h * 0.28;
    const arm = Math.min(w, h) * 0.16;
    const ang = who === 1 ? s.a1 : s.a2;
    const bx = pivotX + Math.sin(ang) * arm;
    const by = pivotY + (who === 1 ? -Math.cos(ang) : Math.cos(ang)) * arm;
    const spd = Math.min(w, h) * 0.95;
    s.balls.push({
      x: bx,
      y: by,
      vx: Math.sin(ang) * spd * 0.92,
      vy: (who === 1 ? -1 : 1) * Math.max(0.45, Math.abs(Math.cos(ang))) * spd,
      owner: who,
    });
    audio.playUiClick();
  };

  useCanvasLoop(canvasRef, roundKey, (ctx, w, h, dt) => {
    const s = sRef.current;
    const arm = Math.min(w, h) * 0.16;

    // Pendulum swing physics
    const k1 = s.holding1 ? 2.4 : 1.0;
    const k2 = s.holding2 ? 2.4 : 1.0;
    s.av1 += (-Math.sin(s.a1) * 5.2 * k1) * dt;
    s.av2 += (-Math.sin(s.a2) * 5.2 * k2) * dt;
    s.a1 += s.av1 * dt;
    s.a2 += s.av2 * dt;
    if (Math.abs(s.a1) > 1.15) {
      s.a1 = Math.sign(s.a1) * 1.15;
      s.av1 *= -0.95;
    }
    if (Math.abs(s.a2) > 1.15) {
      s.a2 = Math.sign(s.a2) * 1.15;
      s.av2 *= -0.95;
    }

    if (mode === 'vs_cpu' && !s.ended) {
      s.botT -= dt;
      if (s.botT <= 0 && Math.abs(s.a2) < 0.72) {
        s.botT = 1.0 + Math.random() * 0.55;
        fireCrane(2, w, h);
      }
    }

    const crateW = Math.min(68, w * 0.19);
    const crateXs = [w * 0.24, w * 0.5, w * 0.76];

    for (let i = s.balls.length - 1; i >= 0; i--) {
      const b = s.balls[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < 16 || b.x > w - 16) b.vx *= -1;
      if (b.y < -30 || b.y > h + 30) {
        s.balls.splice(i, 1);
        continue;
      }

      if (b.owner === 1 && b.y < 66) {
        for (let c = 0; c < 3; c++) {
          if (s.p2Hp[c] > 0 && Math.abs(b.x - crateXs[c]) < crateW * 0.62) {
            s.p2Hp[c] -= 1;
            s.balls.splice(i, 1);
            audio.playCoin();
            break;
          }
        }
      } else if (b.owner === 2 && b.y > h - 66) {
        for (let c = 0; c < 3; c++) {
          if (s.p1Hp[c] > 0 && Math.abs(b.x - crateXs[c]) < crateW * 0.62) {
            s.p1Hp[c] -= 1;
            s.balls.splice(i, 1);
            audio.playCoin();
            break;
          }
        }
      }

      const p1Score = s.p2Hp.filter((hp) => hp <= 0).length;
      const p2Score = s.p1Hp.filter((hp) => hp <= 0).length;
      onScoreChange(p1Score, p2Score, 'Smash 3 Crates');
      if (!s.ended && (p1Score >= 3 || p2Score >= 3)) {
        s.ended = true;
        onGameOver(
          p1Score >= 3 ? 1 : 2,
          p1Score >= 3 ? 'P1 Demolished the Dock!' : 'P2 Demolished the Dock!',
          p1Score,
          p2Score,
        );
      }
    }

    // Background harbor sky
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, h * 0.48, w, h * 0.04);

    // Draw crates
    crateXs.forEach((cx, idx) => {
      if (s.p2Hp[idx] > 0) {
        ctx.fillStyle = s.p2Hp[idx] === 2 ? '#F59E0B' : '#DC2626';
        ctx.strokeStyle = '#090D14';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(cx - crateW / 2, 18, crateW, 38, 8);
        ctx.fill();
        ctx.stroke();
      }
      if (s.p1Hp[idx] > 0) {
        ctx.fillStyle = s.p1Hp[idx] === 2 ? '#F59E0B' : '#0284C7';
        ctx.strokeStyle = '#090D14';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(cx - crateW / 2, h - 56, crateW, 38, 8);
        ctx.fill();
        ctx.stroke();
      }
    });

    // Cranes
    const drawCrane = (who: 1 | 2) => {
      const px = w * 0.5;
      const py = who === 1 ? h * 0.72 : h * 0.28;
      const ang = who === 1 ? s.a1 : s.a2;
      const bx = px + Math.sin(ang) * arm;
      const by = py + (who === 1 ? -Math.cos(ang) : Math.cos(ang)) * arm;
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(px, py, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = who === 1 ? P1_COL : P2_COL;
      ctx.strokeStyle = '#090D14';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(bx, by, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    };
    drawCrane(2);
    drawCrane(1);

    // Flying iron balls
    s.balls.forEach((b) => {
      ctx.fillStyle = b.owner === 1 ? P1_LT : P2_LT;
      ctx.strokeStyle = '#090D14';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  });

  return (
    <div className="w-full h-full relative rounded-2xl overflow-hidden border-[3px] border-[#090D14] bg-[#1E293B] select-none touch-none">
      <canvas ref={canvasRef} className="block w-full h-full" />
      {mode === 'local_2p' && (
        <button
          onPointerDown={() => {
            sRef.current.holding2 = true;
          }}
          onPointerUp={(e) => {
            if (!sRef.current.holding2) return;
            sRef.current.holding2 = false;
            const rect = e.currentTarget.parentElement!.getBoundingClientRect();
            fireCrane(2, rect.width, rect.height);
          }}
          onPointerLeave={() => {
            sRef.current.holding2 = false;
          }}
          onPointerCancel={() => {
            sRef.current.holding2 = false;
          }}
          className={`absolute top-3 left-1/2 -translate-x-1/2 px-6 py-2 rounded-xl bg-[#FF3B30] text-white font-display font-black text-sm border-[3px] border-zinc-950 shadow-[0_4px_0_#090D14] active:translate-y-0.5 cursor-pointer ${
            flipTopPlayer ? 'rotate-180' : ''
          }`}
        >
          HOLD &amp; RELEASE P2
        </button>
      )}
      <button
        onPointerDown={() => {
          sRef.current.holding1 = true;
        }}
        onPointerUp={(e) => {
          if (!sRef.current.holding1) return;
          sRef.current.holding1 = false;
          const rect = e.currentTarget.parentElement!.getBoundingClientRect();
          fireCrane(1, rect.width, rect.height);
        }}
        onPointerLeave={() => {
          sRef.current.holding1 = false;
        }}
        onPointerCancel={() => {
          sRef.current.holding1 = false;
        }}
        className="absolute bottom-3 left-1/2 -translate-x-1/2 px-6 py-2 rounded-xl bg-[#007AFF] text-white font-display font-black text-sm border-[3px] border-zinc-950 shadow-[0_4px_0_#090D14] active:translate-y-0.5 cursor-pointer"
      >
        HOLD &amp; RELEASE P1
      </button>
    </div>
  );
};
