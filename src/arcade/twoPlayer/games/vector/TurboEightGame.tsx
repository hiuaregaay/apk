import React, { useEffect, useRef, useState } from 'react';
import { TwoPlayerGameProps } from '../../TwoPlayerProps';

const INK = '#232A32';
const TARGET_LAPS = 3;

interface SlotCar {
  t: number; // parametric angle 0..2PI
  speed: number;
  laps: number;
  spunTimer: number;
  overheat: number;
  driftYaw: number;
  lapFlash: number;
  color: string;
  hi: string;
  laneOffset: number;
  smoke: { x: number; y: number; r: number; life: number }[];
  skids: { x: number; y: number; ang: number; life: number }[];
}

function figure8Point(t: number, cx: number, cy: number, rx: number, ry: number, laneOff: number) {
  const x = cx + Math.sin(t) * rx;
  const y = cy + Math.sin(t * 2) * ry * 0.56;
  const dx = Math.cos(t) * rx;
  const dy = Math.cos(t * 2) * ry * 1.12;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;
  const curv = Math.abs(Math.cos(t));
  return {
    x: x + nx * laneOff,
    y: y + ny * laneOff,
    ang: Math.atan2(dy, dx),
    curv: Math.abs(Math.sin(t)) > 0.72 ? 1.0 : curv * 0.45,
  };
}

function isOnOverpassBridge(t: number): boolean {
  const nt = ((t % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  return Math.abs(nt - Math.PI) < 0.34;
}

/**
 * TURBO EIGHT — Overhead figure-8 slot-car racer with red/white apex curbs,
 * 3D-layered center overpass bridge deck, exhaust flame warnings, and spinouts!
 */
export const TurboEightGame: React.FC<TwoPlayerGameProps> = ({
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
  const gasRef = useRef({ p1: false, p2: false });
  const touchMapRef = useRef<Map<number, 1 | 2>>(new Map());
  const [p1Held, setP1Held] = useState(false);
  const [p2Held, setP2Held] = useState(false);
  const pausedRef = useRef(Boolean(paused));
  pausedRef.current = Boolean(paused);

  const cbRef = useRef({ onScoreChange, onGameOver, audio, mode, difficulty });
  cbRef.current = { onScoreChange, onGameOver, audio, mode, difficulty };

  const syncTouchGas = () => {
    let p1 = false;
    let p2 = false;
    touchMapRef.current.forEach((p) => {
      if (p === 1) p1 = true;
      else p2 = true;
    });
    gasRef.current = { p1, p2 };
    setP1Held(p1);
    setP2Held(p2);
  };

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (pausedRef.current) return;
      if (e.code === 'KeyW' || e.code === 'Space') { e.preventDefault(); gasRef.current.p1 = true; setP1Held(true); }
      if (e.code === 'ArrowUp') { e.preventDefault(); gasRef.current.p2 = true; setP2Held(true); }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === 'KeyW' || e.code === 'Space') { gasRef.current.p1 = false; setP1Held(false); }
      if (e.code === 'ArrowUp') { gasRef.current.p2 = false; setP2Held(false); }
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

    const c1: SlotCar = {
      t: 0, speed: 0, laps: 0, spunTimer: 0, overheat: 0, driftYaw: 0, lapFlash: 0,
      color: '#1DA1E8', hi: '#7DD3FC', laneOffset: -18, smoke: [], skids: [],
    };
    const c2: SlotCar = {
      t: 0, speed: 0, laps: 0, spunTimer: 0, overheat: 0, driftYaw: 0, lapFlash: 0,
      color: '#F25041', hi: '#FCA5A5', laneOffset: 18, smoke: [], skids: [],
    };

    let ended = false;
    let disposed = false;
    let banner = '';
    let bannerTimer = 0;

    cbRef.current.onScoreChange(0, 0, `First to ${TARGET_LAPS} Laps`);

    const stepCar = (car: SlotCar, gas: boolean, dt: number, isP1: boolean) => {
      const cx = W * 0.5;
      const cy = H * 0.48;
      const rx = Math.min(W * 0.41, 340);
      const ry = Math.min(H * 0.54, 340);
      const pos = figure8Point(car.t, cx, cy, rx, ry, car.laneOffset);

      if (car.spunTimer > 0) {
        car.spunTimer -= dt;
        car.speed *= Math.pow(0.05, dt);
        car.overheat = Math.max(0, car.overheat - dt * 1.6);
      } else {
        if (gas) car.speed = Math.min(2.6, car.speed + 2.55 * dt);
        else car.speed = Math.max(0, car.speed - 2.15 * dt);

        if (pos.curv > 0.88 && car.speed > 1.85) {
          car.overheat += dt * (car.speed - 1.55) * 1.5;
          if (Math.random() < 0.35) {
            car.smoke.push({ x: pos.x, y: pos.y, r: 5 + Math.random() * 6, life: 0.45 });
          }
          if (car.overheat >= 1.0) {
            car.spunTimer = 0.85;
            car.speed = 0.25;
            car.overheat = 0;
            cbRef.current.audio.playBounce();
            for (let i = 0; i < 10; i++) {
              car.smoke.push({
                x: pos.x + (Math.random() - 0.5) * 20,
                y: pos.y + (Math.random() - 0.5) * 20,
                r: 8 + Math.random() * 8,
                life: 0.65,
              });
            }
          }
        } else {
          car.overheat = Math.max(0, car.overheat - dt * 1.9);
        }
      }

      if (car.lapFlash > 0) car.lapFlash = Math.max(0, car.lapFlash - dt * 2.2);
      const targetYaw = pos.curv > 0.65 && car.speed > 1.35 ? Math.sin(car.t * 2) * 0.24 * (car.speed / 2.6) : 0;
      car.driftYaw += (targetYaw - car.driftYaw) * Math.min(1, dt * 10);

      if (pos.curv > 0.78 && car.speed > 1.55) {
        car.skids.push({ x: pos.x, y: pos.y, ang: pos.ang + car.driftYaw, life: 0.75 });
        if (car.skids.length > 26) car.skids.shift();
      }

      const prevT = car.t;
      car.t = (car.t + car.speed * dt) % (Math.PI * 2);
      if (car.t < prevT && !ended) {
        car.laps += 1;
        car.lapFlash = 1;
        cbRef.current.audio.playCoin();
        cbRef.current.onScoreChange(c1.laps, c2.laps, `First to ${TARGET_LAPS} Laps`);
        if (car.laps === TARGET_LAPS - 1) {
          banner = `${isP1 ? 'BLUE' : 'RED'} FINAL LAP!`;
          bannerTimer = 1.4;
        }
        if (car.laps >= TARGET_LAPS) {
          ended = true;
          cbRef.current.audio.playVictory();
          setTimeout(() => {
            if (disposed) return;
            cbRef.current.onGameOver(
              isP1 ? 1 : 2,
              isP1 ? 'BLUE WINS TURBO EIGHT!' : cbRef.current.mode === 'vs_cpu' ? 'BOT WINS TURBO EIGHT!' : 'RED WINS TURBO EIGHT!',
              c1.laps,
              c2.laps,
            );
          }, 550);
        }
      }

      for (let i = car.smoke.length - 1; i >= 0; i--) {
        car.smoke[i].life -= dt;
        car.smoke[i].r += 18 * dt;
        if (car.smoke[i].life <= 0) car.smoke.splice(i, 1);
      }
      for (let i = car.skids.length - 1; i >= 0; i--) {
        car.skids[i].life -= dt;
        if (car.skids[i].life <= 0) car.skids.splice(i, 1);
      }
    };

    const drawCar = (car: SlotCar, cx: number, cy: number, rx: number, ry: number, scale = 1) => {
      const p = figure8Point(car.t, cx, cy, rx, ry, car.laneOffset);
      for (const sk of car.skids) {
        ctx.save();
        ctx.translate(sk.x, sk.y);
        ctx.rotate(sk.ang);
        ctx.fillStyle = `rgba(18, 22, 28, ${(sk.life * 0.45).toFixed(2)})`;
        ctx.fillRect(-10, -11, 14, 4);
        ctx.fillRect(-10, 7, 14, 4);
        ctx.restore();
      }
      for (const s of car.smoke) {
        ctx.globalAlpha = Math.max(0, s.life * 1.4);
        ctx.fillStyle = '#E2E8F0';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      if (car.lapFlash > 0) {
        ctx.save();
        ctx.strokeStyle = `rgba(255, 225, 53, ${car.lapFlash.toFixed(2)})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 26 + (1 - car.lapFlash) * 28, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(scale, scale);
      ctx.rotate(p.ang + car.driftYaw + (car.spunTimer > 0 ? Math.sin(car.spunTimer * 24) * 1.1 : 0));

      if (car.overheat > 0.25 && car.spunTimer <= 0) {
        const flicker = Math.sin(performance.now() * 0.045) * 5;
        ctx.fillStyle = '#F97316';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-22, -6);
        ctx.lineTo(-34 - car.overheat * 18 + flicker, 0);
        ctx.lineTo(-22, 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFE135';
        ctx.beginPath();
        ctx.moveTo(-22, -3);
        ctx.lineTo(-29 - car.overheat * 10 + flicker * 0.5, 0);
        ctx.lineTo(-22, 3);
        ctx.closePath();
        ctx.fill();
      }

      ctx.fillStyle = '#18181B';
      [[-12, -14], [10, -14], [-12, 8], [10, 8]].forEach(([tx, ty]) => {
        ctx.fillRect(tx, ty, 10, 6);
      });

      ctx.fillStyle = car.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(-22, -12, 44, 24, 9);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = car.hi;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-4, -8, 16, 16, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#2F3742';
      ctx.fillRect(-23, -11, 5, 22);

      ctx.restore();
    };

    const drawOverpassBridge = (cx: number, cy: number, rx: number, ry: number) => {
      const drawSegment = (tStart: number, tEnd: number, width: number, color: string, lineCap: CanvasLineCap = 'butt') => {
        ctx.save();
        ctx.beginPath();
        const steps = 24;
        for (let i = 0; i <= steps; i++) {
          const t = tStart + (i / steps) * (tEnd - tStart);
          const pt = figure8Point(t, cx, cy, rx, ry, 0);
          if (i === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.lineCap = lineCap;
        ctx.lineJoin = 'round';
        ctx.stroke();
        ctx.restore();
      };

      const t0 = Math.PI - 0.34;
      const t1 = Math.PI + 0.34;

      // Drop shadow under bridge over lower track
      drawSegment(t0, t1, 102, 'rgba(12, 16, 20, 0.55)', 'round');
      // Bridge side rails / dark ink outline
      drawSegment(t0, t1, 92, '#151A20');
      drawSegment(t0, t1, 84, '#64748B');
      drawSegment(t0, t1, 74, '#475569');

      // Re-draw slot grooves on top of bridge deck
      ctx.save();
      for (const off of [-18, 18]) {
        ctx.beginPath();
        for (let i = 0; i <= 24; i++) {
          const t = t0 + (i / 24) * (t1 - t0);
          const pt = figure8Point(t, cx, cy, rx, ry, off);
          if (i === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.strokeStyle = '#1E242B';
        ctx.lineWidth = 4;
        ctx.stroke();
      }
      ctx.restore();
    };

    let last = performance.now();
    let raf = 0;

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.035, Math.max(0.001, (now - last) / 1000));
      last = now;

      const cx = W * 0.5;
      const cy = H * 0.48;
      const rx = Math.min(W * 0.41, 340);
      const ry = Math.min(H * 0.54, 340);

      if (!pausedRef.current) {
        if (bannerTimer > 0) bannerTimer -= dt;

        let botGas = gasRef.current.p2;
        if (cbRef.current.mode === 'vs_cpu') {
          const pos = figure8Point(c2.t, cx, cy, rx, ry, c2.laneOffset);
          const cap = cbRef.current.difficulty === 'easy' ? 1.5 : cbRef.current.difficulty === 'hard' ? 2.45 : 2.0;
          botGas = pos.curv > 0.88 ? c2.speed < 1.65 && c2.overheat < 0.55 : c2.speed < cap;
        }

        if (!ended) {
          stepCar(c1, gasRef.current.p1, dt, true);
          stepCar(c2, botGas, dt, false);
        }
      }

      // --- RENDER ---
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#232B33';
      ctx.fillRect(0, 0, W, H);

      const strokeTrack = (width: number, color: string, dash: number[] = []) => {
        ctx.save();
        ctx.beginPath();
        for (let i = 0; i <= 140; i++) {
          const t = (i / 140) * Math.PI * 2;
          const pt = figure8Point(t, cx, cy, rx, ry, 0);
          if (i === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.closePath();
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.lineJoin = 'round';
        ctx.setLineDash(dash);
        ctx.stroke();
        ctx.restore();
      };

      strokeTrack(86, '#FFFFFF');
      strokeTrack(86, '#F25041', [18, 18]);
      strokeTrack(92, '#151A20');
      strokeTrack(76, '#3A444F');

      ctx.save();
      for (const off of [-18, 18]) {
        ctx.beginPath();
        for (let i = 0; i <= 140; i++) {
          const pt = figure8Point((i / 140) * Math.PI * 2, cx, cy, rx, ry, off);
          if (i === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.closePath();
        ctx.strokeStyle = '#1E242B';
        ctx.lineWidth = 4;
        ctx.stroke();
      }
      ctx.restore();

      const startPt = figure8Point(0, cx, cy, rx, ry, 0);
      ctx.save();
      ctx.translate(startPt.x, startPt.y);
      ctx.rotate(startPt.ang);
      for (let row = -3; row < 3; row++) {
        for (let col = 0; col < 2; col++) {
          ctx.fillStyle = (row + col) % 2 === 0 ? '#FFFFFF' : '#18181B';
          ctx.fillRect(-10 + col * 10, row * 12, 10, 12);
        }
      }
      ctx.restore();

      // Draw lower-pass cars BEFORE the raised overpass deck
      if (!isOnOverpassBridge(c1.t)) drawCar(c1, cx, cy, rx, ry, 1);
      if (!isOnOverpassBridge(c2.t)) drawCar(c2, cx, cy, rx, ry, 1);

      // Draw raised 3D-layered center overpass bridge deck
      drawOverpassBridge(cx, cy, rx, ry);

      // Draw bridge-pass cars ON TOP of the raised overpass deck
      if (isOnOverpassBridge(c1.t)) drawCar(c1, cx, cy, rx, ry, 1.08);
      if (isOnOverpassBridge(c2.t)) drawCar(c2, cx, cy, rx, ry, 1.08);

      ctx.font = '700 18px "Fredoka", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#1DA1E8';
      ctx.fillText(`BLUE ${c1.laps}/${TARGET_LAPS}`, 18, 30);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#F25041';
      ctx.fillText(`RED ${c2.laps}/${TARGET_LAPS}`, W - 18, 30);

      if (bannerTimer > 0 && banner) {
        ctx.font = '700 32px "Fredoka", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 8;
        ctx.strokeText(banner, W * 0.5, 68);
        ctx.fillStyle = '#FFE135';
        ctx.fillText(banner, W * 0.5, 68);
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

  const setTouchGas = (pointerId: number, player: 1 | 2, down: boolean) => {
    if (pausedRef.current && down) return;
    if (down) touchMapRef.current.set(pointerId, player);
    else touchMapRef.current.delete(pointerId);
    syncTouchGas();
  };

  const handleZoneDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pausedRef.current) return;
    if (e.target instanceof HTMLElement && e.target.closest('button')) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
    const player: 1 | 2 = mode === 'local_2p' && ny < 0.5 ? 2 : 1;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setTouchGas(e.pointerId, player, true);
  };

  const handleZoneUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!touchMapRef.current.has(e.pointerId)) return;
    setTouchGas(e.pointerId, 1, false);
  };

  return (
    <div
      ref={wrapRef}
      onPointerDown={handleZoneDown}
      onPointerUp={handleZoneUp}
      onPointerCancel={handleZoneUp}
      className="relative w-full h-full overflow-hidden select-none touch-none bg-[#232B33]"
    >
      <canvas ref={canvasRef} className="block w-full h-full" />

      {/* Bottom Left Blue GAS Button */}
      <button
        type="button"
        onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); e.currentTarget.setPointerCapture?.(e.pointerId); setTouchGas(e.pointerId, 1, true); }}
        onPointerUp={(e) => setTouchGas(e.pointerId, 1, false)}
        onPointerCancel={(e) => setTouchGas(e.pointerId, 1, false)}
        className={`absolute bottom-3 left-3 sm:bottom-5 sm:left-5 w-24 h-24 rounded-full bg-[#1DA1E8]/90 border-[4.5px] border-[#151A20] shadow-[0_5px_0_#151A20] font-display font-bold text-xl text-white cursor-pointer z-20 ${
          p1Held ? 'translate-y-1 brightness-110' : ''
        }`}
      >
        GAS
      </button>

      {/* Top Right Red GAS Button */}
      {mode === 'local_2p' && (
        <button
          type="button"
          onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); e.currentTarget.setPointerCapture?.(e.pointerId); setTouchGas(e.pointerId, 2, true); }}
          onPointerUp={(e) => setTouchGas(e.pointerId, 2, false)}
          onPointerCancel={(e) => setTouchGas(e.pointerId, 2, false)}
          className={`absolute top-3 right-3 sm:top-5 sm:right-5 w-24 h-24 rounded-full bg-[#F25041]/90 border-[4.5px] border-[#151A20] shadow-[0_5px_0_#151A20] font-display font-bold text-xl text-white cursor-pointer z-20 ${
            flipTopPlayer ? 'rotate-180 ' : ''
          }${p2Held ? 'translate-y-1 brightness-110' : ''}`}
        >
          GAS
        </button>
      )}
    </div>
  );
};
