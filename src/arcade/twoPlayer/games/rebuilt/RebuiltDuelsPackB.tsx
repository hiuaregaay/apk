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
 * 5. TIPPING ICEBERG (tipping_berg_2p)
 * Real angular-torque seesaw! Shift position & drop iron anchors to dunk your rival!
 * ============================================================================ */
export const TippingBerg2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sRef = useRef({
    tilt: 0,
    tiltVel: 0,
    p1X: -0.45,
    p2X: 0.45,
    p1Move: 0,
    p2Move: 0,
    weights: [] as { x: number; side: 1 | 2; life: number }[],
    p1Score: 0,
    p2Score: 0,
    ended: false,
    resetT: 0,
    botCd: 0.8,
    p1Cd: 0,
    p2Cd: 0,
  });

  useEffect(() => {
    sRef.current = {
      tilt: 0,
      tiltVel: 0,
      p1X: -0.45,
      p2X: 0.45,
      p1Move: 0,
      p2Move: 0,
      weights: [],
      p1Score: 0,
      p2Score: 0,
      ended: false,
      resetT: 0,
      botCd: 0.8,
      p1Cd: 0,
      p2Cd: 0,
    };
    onScoreChange(0, 0, 'First to 3 Dunks');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundKey, mode]);

  const dropWeight = (who: 1 | 2) => {
    const s = sRef.current;
    if (s.ended || s.resetT > 0) return;
    if (who === 1 && s.p1Cd > 0) return;
    if (who === 2 && s.p2Cd > 0) return;
    if (who === 1) s.p1Cd = 1.6;
    else s.p2Cd = 1.6;
    // Drop heavy anchor on rival's side to maximize tipping torque
    const x = who === 1 ? s.p2X * 0.95 + 0.15 : s.p1X * 0.95 - 0.15;
    s.weights.push({ x: Math.max(-0.92, Math.min(0.92, x)), side: who, life: 4.5 });
    audio.playUiClick();
  };

  useCanvasLoop(canvasRef, roundKey, (ctx, w, h, dt, elapsed) => {
    const s = sRef.current;
    s.p1Cd = Math.max(0, s.p1Cd - dt);
    s.p2Cd = Math.max(0, s.p2Cd - dt);

    if (s.resetT > 0) {
      s.resetT -= dt;
      if (s.resetT <= 0) {
        s.tilt = 0;
        s.tiltVel = 0;
        s.p1X = -0.45;
        s.p2X = 0.45;
        s.weights = [];
      }
    } else if (!s.ended) {
      if (mode === 'vs_cpu') {
        // CPU balances when tipping dangerously, drops weights offensively
        s.p2Move = s.tilt > 0.18 ? -1 : s.p2X < 0.2 ? 0.8 : -0.3;
        s.botCd -= dt;
        if (s.botCd <= 0 && s.p2Cd <= 0) {
          dropWeight(2);
          s.botCd = 1.4 + Math.random() * 0.7;
        }
      }

      s.p1X = Math.max(-0.96, Math.min(0.96, s.p1X + s.p1Move * dt * 1.15));
      s.p2X = Math.max(-0.96, Math.min(0.96, s.p2X + s.p2Move * dt * 1.15));

      let torque = s.p1X * 0.9 + s.p2X * 0.9;
      for (let i = s.weights.length - 1; i >= 0; i--) {
        const wt = s.weights[i];
        wt.life -= dt;
        torque += wt.x * 1.45;
        if (wt.life <= 0) s.weights.splice(i, 1);
      }
      // Buoyancy restoring torque
      torque -= s.tilt * 2.15;
      s.tiltVel += torque * dt * 1.35;
      s.tiltVel *= Math.pow(0.28, dt);
      s.tilt += s.tiltVel * dt;

      // Players slide when tilted steeply
      s.p1X += Math.sin(s.tilt) * dt * 0.95;
      s.p2X += Math.sin(s.tilt) * dt * 0.95;

      // Check dunk
      if (Math.abs(s.p1X) > 1.04 || Math.abs(s.p2X) > 1.04 || Math.abs(s.tilt) > 0.56) {
        const p1Fell = s.p1X < -1.04 || (s.tilt < -0.56 && s.p1X <= s.p2X);
        const scorer: 1 | 2 = p1Fell ? 2 : 1;
        if (scorer === 1) s.p1Score += 1;
        else s.p2Score += 1;
        audio.playCoin();
        onScoreChange(s.p1Score, s.p2Score, 'First to 3 Dunks');
        if (s.p1Score >= 3 || s.p2Score >= 3) {
          s.ended = true;
          onGameOver(
            s.p1Score >= 3 ? 1 : 2,
            s.p1Score >= 3 ? 'P1 Tipped the Glacier!' : 'P2 Tipped the Glacier!',
            s.p1Score,
            s.p2Score,
          );
        } else {
          s.resetT = 1.05;
        }
      }
    }

    // Background Arctic Sky & Ocean
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#0C4A6E');
    sky.addColorStop(0.56, '#38BDF8');
    sky.addColorStop(0.57, '#0369A1');
    sky.addColorStop(1, '#082F49');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.56;
    const halfLen = Math.min(w * 0.43, 210);

    // Draw Iceberg Slab
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(s.tilt);
    ctx.fillStyle = '#E0F2FE';
    ctx.strokeStyle = '#090D14';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-halfLen, -14);
    ctx.lineTo(halfLen, -14);
    ctx.lineTo(halfLen * 0.85, 34);
    ctx.lineTo(0, 68);
    ctx.lineTo(-halfLen * 0.85, 34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Dropped iron anchors
    s.weights.forEach((wt) => {
      const wx = wt.x * halfLen;
      ctx.fillStyle = wt.side === 1 ? '#0369A1' : '#991B1B';
      ctx.strokeStyle = '#090D14';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(wx - 13, -38, 26, 24, 5);
      ctx.fill();
      ctx.stroke();
    });

    // Players
    const drawRig = (nx: number, col: string, label: string) => {
      const px = nx * halfLen;
      ctx.fillStyle = col;
      ctx.strokeStyle = '#090D14';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(px, -36, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = '800 11px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(label, px, -32);
    };
    drawRig(s.p1X, P1_COL, 'P1');
    drawRig(s.p2X, P2_COL, mode === 'vs_cpu' ? 'AI' : 'P2');
    ctx.restore();

    // Animated waves foreground
    ctx.fillStyle = 'rgba(14,165,233,0.45)';
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 24) {
      ctx.lineTo(x, cy + 28 + Math.sin(x * 0.04 + elapsed * 3.2) * 7);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Tilt gauge positioned cleanly below iceberg keel
    ctx.strokeStyle = '#090D14';
    ctx.lineWidth = 3.5;
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 13px ui-monospace, monospace';
    ctx.textAlign = 'center';
    const tiltTxt = `TILT ${Math.round((s.tilt * 180) / Math.PI)}° / ±32°`;
    ctx.strokeText(tiltTxt, cx, Math.min(h - 68, cy + 84));
    ctx.fillText(tiltTxt, cx, Math.min(h - 68, cy + 84));
  });

  return (
    <div className="w-full h-full relative rounded-2xl overflow-hidden border-[3px] border-[#090D14] select-none touch-none">
      <canvas ref={canvasRef} className="block w-full h-full" />
      {mode === 'local_2p' && (
        <div
          className={`absolute top-2.5 inset-x-0 flex justify-center gap-2 px-3 ${
            flipTopPlayer ? 'rotate-180' : ''
          }`}
        >
          <button
            onPointerDown={() => (sRef.current.p2Move = flipTopPlayer ? 1 : -1)}
            onPointerUp={() => (sRef.current.p2Move = 0)}
            onPointerLeave={() => (sRef.current.p2Move = 0)}
            onPointerCancel={() => (sRef.current.p2Move = 0)}
            className="px-4 py-2 rounded-xl bg-[#FF3B30] text-white font-bold border-2 border-zinc-950 shadow-[0_3px_0_#090D14] cursor-pointer"
          >
            ◀ P2
          </button>
          <button
            onPointerDown={() => dropWeight(2)}
            className="px-4 py-2 rounded-xl bg-amber-400 text-zinc-950 font-black border-2 border-zinc-950 shadow-[0_3px_0_#090D14] cursor-pointer"
          >
            ANCHOR
          </button>
          <button
            onPointerDown={() => (sRef.current.p2Move = flipTopPlayer ? -1 : 1)}
            onPointerUp={() => (sRef.current.p2Move = 0)}
            onPointerLeave={() => (sRef.current.p2Move = 0)}
            onPointerCancel={() => (sRef.current.p2Move = 0)}
            className="px-4 py-2 rounded-xl bg-[#FF3B30] text-white font-bold border-2 border-zinc-950 shadow-[0_3px_0_#090D14] cursor-pointer"
          >
            P2 ▶
          </button>
        </div>
      )}
      <div className="absolute bottom-3 inset-x-0 flex justify-center gap-2 px-3">
        <button
          onPointerDown={() => (sRef.current.p1Move = -1)}
          onPointerUp={() => (sRef.current.p1Move = 0)}
          onPointerLeave={() => (sRef.current.p1Move = 0)}
          onPointerCancel={() => (sRef.current.p1Move = 0)}
          className="px-5 py-2.5 rounded-xl bg-[#007AFF] text-white font-bold border-2 border-zinc-950 shadow-[0_3px_0_#090D14] cursor-pointer"
        >
          ◀ P1
        </button>
        <button
          onPointerDown={() => dropWeight(1)}
          className="px-5 py-2.5 rounded-xl bg-amber-400 text-zinc-950 font-black border-2 border-zinc-950 shadow-[0_3px_0_#090D14] cursor-pointer"
        >
          ANCHOR
        </button>
        <button
          onPointerDown={() => (sRef.current.p1Move = 1)}
          onPointerUp={() => (sRef.current.p1Move = 0)}
          onPointerLeave={() => (sRef.current.p1Move = 0)}
          onPointerCancel={() => (sRef.current.p1Move = 0)}
          className="px-5 py-2.5 rounded-xl bg-[#007AFF] text-white font-bold border-2 border-zinc-950 shadow-[0_3px_0_#090D14] cursor-pointer"
        >
          P1 ▶
        </button>
      </div>
    </div>
  );
};

/* ============================================================================
 * 6. PINBALL CLASH (flipper_clash_2p)
 * Dual-sided retro arcade cabinet with real hinged left/right flippers & pop bumpers!
 * ============================================================================ */
export const PinballClash2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sRef = useRef({
    bx: 0.5,
    by: 0.5,
    vx: 0.34,
    vy: 0.42,
    p1L: false,
    p1R: false,
    p2L: false,
    p2R: false,
    p1Score: 0,
    p2Score: 0,
    charge: 0,
    ended: false,
    bumpFlash: [0, 0, 0],
  });

  useEffect(() => {
    sRef.current = {
      bx: 0.5,
      by: 0.5,
      vx: (Math.random() < 0.5 ? -1 : 1) * 0.28,
      vy: 0.38,
      p1L: false,
      p1R: false,
      p2L: false,
      p2R: false,
      p1Score: 0,
      p2Score: 0,
      charge: 0,
      ended: false,
      bumpFlash: [0, 0, 0],
    };
    onScoreChange(0, 0, 'First to 5 Goals');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundKey, mode]);

  useCanvasLoop(canvasRef, roundKey, (ctx, w, h, dt) => {
    const s = sRef.current;
    const bumpers = [
      { x: 0.5, y: 0.4, r: 0.065 },
      { x: 0.3, y: 0.52, r: 0.055 },
      { x: 0.7, y: 0.52, r: 0.055 },
    ];

    if (!s.ended) {
      if (mode === 'vs_cpu') {
        s.p2L = s.by < 0.28 && s.bx < 0.52;
        s.p2R = s.by < 0.28 && s.bx >= 0.48;
      }

      // Light center gravity nudges ball away from stall
      if (Math.abs(s.vy) < 0.14) s.vy += (s.by < 0.5 ? -1 : 1) * dt * 0.5;
      s.bx += s.vx * dt;
      s.by += s.vy * dt;

      if (s.bx < 0.05) {
        s.bx = 0.05;
        s.vx = Math.abs(s.vx) * 0.96;
        audio.playUiClick();
      } else if (s.bx > 0.95) {
        s.bx = 0.95;
        s.vx = -Math.abs(s.vx) * 0.96;
        audio.playUiClick();
      }

      // Bumper hits
      bumpers.forEach((bmp, i) => {
        s.bumpFlash[i] = Math.max(0, s.bumpFlash[i] - dt * 4);
        const dx = (s.bx - bmp.x) * w;
        const dy = (s.by - bmp.y) * h;
        const dist = Math.hypot(dx, dy);
        const minR = bmp.r * Math.min(w, h) + 12;
        if (dist < minR && dist > 0.001) {
          const nx = dx / dist;
          const ny = dy / dist;
          const spd = Math.min(0.95, Math.hypot(s.vx, s.vy) * 1.12);
          s.vx = nx * spd;
          s.vy = ny * spd;
          s.bx = bmp.x + (nx * minR) / w;
          s.by = bmp.y + (ny * minR) / h;
          s.bumpFlash[i] = 1;
          s.charge = Math.min(1, s.charge + 0.35);
          audio.playCoin();
        }
      });

      // Flippers collision boxes (simplified angled bats)
      const hitFlipper = (fx: number, fy: number, active: boolean, dirY: number, side: -1 | 1) => {
        if (Math.abs(s.by - fy) < 0.048 && Math.abs(s.bx - fx) < 0.19) {
          const power = active ? 0.85 : 0.48;
          s.vy = dirY * power;
          s.vx = (s.bx - fx) * 2.2 - side * (active ? 0.25 : 0.05);
          s.charge = Math.max(0, s.charge - 0.1);
          audio.playPowerup();
        }
      };
      hitFlipper(0.28, 0.84, s.p1L, -1, -1);
      hitFlipper(0.72, 0.84, s.p1R, -1, 1);
      hitFlipper(0.28, 0.16, s.p2L, 1, -1);
      hitFlipper(0.72, 0.16, s.p2R, 1, 1);

      // Goals
      if (s.by < 0.03) {
        s.p1Score += 1;
        s.bx = 0.5;
        s.by = 0.5;
        s.vy = 0.38;
        s.vx = (Math.random() < 0.5 ? -1 : 1) * 0.28;
        audio.playPowerup();
        onScoreChange(s.p1Score, s.p2Score, 'First to 5 Goals');
      } else if (s.by > 0.97) {
        s.p2Score += 1;
        s.bx = 0.5;
        s.by = 0.5;
        s.vy = -0.38;
        s.vx = (Math.random() < 0.5 ? -1 : 1) * 0.28;
        audio.playPowerup();
        onScoreChange(s.p1Score, s.p2Score, 'First to 5 Goals');
      }

      if (s.p1Score >= 5 || s.p2Score >= 5) {
        s.ended = true;
        onGameOver(
          s.p1Score >= 5 ? 1 : 2,
          s.p1Score >= 5 ? 'P1 Tilt Champion!' : 'P2 Tilt Champion!',
          s.p1Score,
          s.p2Score,
        );
      }
    }

    // Cabinet BG
    ctx.fillStyle = '#140B24';
    ctx.fillRect(0, 0, w, h);

    // Side rails
    ctx.fillStyle = '#EC4899';
    ctx.fillRect(0, 0, 8, h);
    ctx.fillRect(w - 8, 0, 8, h);

    // Drains
    ctx.fillStyle = P2_COL;
    ctx.fillRect(w * 0.25, 0, w * 0.5, 10);
    ctx.fillStyle = P1_COL;
    ctx.fillRect(w * 0.25, h - 10, w * 0.5, 10);

    // Bumpers
    bumpers.forEach((bmp, i) => {
      const rx = bmp.x * w;
      const ry = bmp.y * h;
      const r = bmp.r * Math.min(w, h);
      ctx.beginPath();
      ctx.arc(rx, ry, r + s.bumpFlash[i] * 8, 0, Math.PI * 2);
      ctx.fillStyle = s.bumpFlash[i] > 0.2 ? '#FDE047' : '#A855F7';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
    });

    // Hinged flippers
    const drawFlipper = (x: number, y: number, ang: number, col: string) => {
      ctx.save();
      ctx.translate(x * w, y * h);
      ctx.rotate(ang);
      ctx.fillStyle = col;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-6, -8, Math.min(82, w * 0.21), 16, 8);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };
    drawFlipper(0.14, 0.84, s.p1L ? -0.45 : 0.32, P1_LT);
    drawFlipper(0.86, 0.84, s.p1R ? Math.PI + 0.45 : Math.PI - 0.32, P1_LT);
    drawFlipper(0.14, 0.16, s.p2L ? 0.45 : -0.32, P2_LT);
    drawFlipper(0.86, 0.16, s.p2R ? Math.PI - 0.45 : Math.PI + 0.32, P2_LT);

    // Steel ball
    const ballR = 11;
    ctx.beginPath();
    ctx.arc(s.bx * w, s.by * h, ballR, 0, Math.PI * 2);
    ctx.fillStyle = s.charge > 0.5 ? '#FDE047' : '#E2E8F0';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#090D14';
    ctx.stroke();
  });

  return (
    <div className="w-full h-full relative rounded-2xl overflow-hidden border-[3px] border-[#090D14] select-none touch-none">
      <canvas ref={canvasRef} className="block w-full h-full" />
      {mode === 'local_2p' && (
        <div
          className={`absolute top-3 inset-x-3 flex justify-between pointer-events-auto ${
            flipTopPlayer ? 'rotate-180' : ''
          }`}
        >
          <button
            onPointerDown={() => {
              if (flipTopPlayer) sRef.current.p2R = true;
              else sRef.current.p2L = true;
            }}
            onPointerUp={() => {
              if (flipTopPlayer) sRef.current.p2R = false;
              else sRef.current.p2L = false;
            }}
            onPointerLeave={() => {
              if (flipTopPlayer) sRef.current.p2R = false;
              else sRef.current.p2L = false;
            }}
            onPointerCancel={() => {
              if (flipTopPlayer) sRef.current.p2R = false;
              else sRef.current.p2L = false;
            }}
            className="w-24 h-12 rounded-xl bg-[#FF3B30]/90 text-white font-black border-2 border-white cursor-pointer"
          >
            L FLIP
          </button>
          <button
            onPointerDown={() => {
              if (flipTopPlayer) sRef.current.p2L = true;
              else sRef.current.p2R = true;
            }}
            onPointerUp={() => {
              if (flipTopPlayer) sRef.current.p2L = false;
              else sRef.current.p2R = false;
            }}
            onPointerLeave={() => {
              if (flipTopPlayer) sRef.current.p2L = false;
              else sRef.current.p2R = false;
            }}
            onPointerCancel={() => {
              if (flipTopPlayer) sRef.current.p2L = false;
              else sRef.current.p2R = false;
            }}
            className="w-24 h-12 rounded-xl bg-[#FF3B30]/90 text-white font-black border-2 border-white cursor-pointer"
          >
            R FLIP
          </button>
        </div>
      )}
      <div className="absolute bottom-3 inset-x-3 flex justify-between pointer-events-auto">
        <button
          onPointerDown={() => (sRef.current.p1L = true)}
          onPointerUp={() => (sRef.current.p1L = false)}
          onPointerLeave={() => (sRef.current.p1L = false)}
          onPointerCancel={() => (sRef.current.p1L = false)}
          className="w-28 h-14 rounded-xl bg-[#007AFF]/90 text-white font-black border-2 border-white cursor-pointer"
        >
          L FLIP
        </button>
        <button
          onPointerDown={() => (sRef.current.p1R = true)}
          onPointerUp={() => (sRef.current.p1R = false)}
          onPointerLeave={() => (sRef.current.p1R = false)}
          onPointerCancel={() => (sRef.current.p1R = false)}
          className="w-28 h-14 rounded-xl bg-[#007AFF]/90 text-white font-black border-2 border-white cursor-pointer"
        >
          R FLIP
        </button>
      </div>
    </div>
  );
};

/* ============================================================================
 * 7. DEEP SONAR (deep_sonar_2p)
 * Blind abyssal sub duel — ping to reveal rival (and yourself!), fire homing torpedoes!
 * ============================================================================ */
export const DeepSonar2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sRef = useRef({
    p1: { x: 0.5, y: 0.8, vx: 0, vy: 0, reveal: 0, hits: 0, ang: -Math.PI / 2 },
    p2: { x: 0.5, y: 0.2, vx: 0, vy: 0, reveal: 0, hits: 0, ang: Math.PI / 2 },
    pings: [] as { x: number; y: number; r: number; owner: 1 | 2 }[],
    torps: [] as { x: number; y: number; vx: number; vy: number; owner: 1 | 2; life: number }[],
    ended: false,
    botT: 1.0,
  });

  useEffect(() => {
    sRef.current = {
      p1: { x: 0.5, y: 0.82, vx: 0, vy: 0, reveal: 1.2, hits: 0, ang: -Math.PI / 2 },
      p2: { x: 0.5, y: 0.18, vx: 0, vy: 0, reveal: 1.2, hits: 0, ang: Math.PI / 2 },
      pings: [],
      torps: [],
      ended: false,
      botT: 1.1,
    };
    onScoreChange(0, 0, '3 Torpedo Hits');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundKey, mode]);

  const sendPing = (who: 1 | 2) => {
    const s = sRef.current;
    const sub = who === 1 ? s.p1 : s.p2;
    s.pings.push({ x: sub.x, y: sub.y, r: 0.02, owner: who });
    sub.reveal = 1.4;
    // Also reveal rival briefly
    (who === 1 ? s.p2 : s.p1).reveal = 1.3;
    audio.playUiClick();
  };

  const fireTorp = (who: 1 | 2) => {
    const s = sRef.current;
    if (s.ended || s.torps.filter((t) => t.owner === who).length >= 2) return;
    const sub = who === 1 ? s.p1 : s.p2;
    const tgt = who === 1 ? s.p2 : s.p1;
    const ang = Math.atan2(tgt.y - sub.y, tgt.x - sub.x);
    sub.ang = ang;
    s.torps.push({
      x: sub.x,
      y: sub.y,
      vx: Math.cos(ang) * 0.56,
      vy: Math.sin(ang) * 0.56,
      owner: who,
      life: 2.6,
    });
    audio.playPowerup();
  };

  useCanvasLoop(canvasRef, roundKey, (ctx, w, h, dt) => {
    const s = sRef.current;
    s.p1.reveal = Math.max(0, s.p1.reveal - dt);
    s.p2.reveal = Math.max(0, s.p2.reveal - dt);

    // Gentle drift
    s.p1.x = Math.max(0.1, Math.min(0.9, s.p1.x + s.p1.vx * dt));
    s.p2.x = Math.max(0.1, Math.min(0.9, s.p2.x + s.p2.vx * dt));

    if (mode === 'vs_cpu' && !s.ended) {
      s.p2.vx = Math.sin(performance.now() * 0.0014) * 0.25;
      s.botT -= dt;
      if (s.botT <= 0) {
        if (Math.random() < 0.55) fireTorp(2);
        else sendPing(2);
        s.botT = 1.5 + Math.random() * 0.8;
      }
    }

    for (let i = s.pings.length - 1; i >= 0; i--) {
      s.pings[i].r += dt * 0.72;
      if (s.pings[i].r > 0.95) s.pings.splice(i, 1);
    }

    for (let i = s.torps.length - 1; i >= 0; i--) {
      const t = s.torps[i];
      t.life -= dt;
      t.x += t.vx * dt;
      t.y += t.vy * dt;
      const target = t.owner === 1 ? s.p2 : s.p1;
      if (Math.hypot((t.x - target.x) * w, (t.y - target.y) * h) < 24) {
        target.reveal = 1.6;
        if (t.owner === 1) s.p1.hits += 1;
        else s.p2.hits += 1;
        s.torps.splice(i, 1);
        audio.playCoin();
        onScoreChange(s.p1.hits, s.p2.hits, '3 Torpedo Hits');
        if (!s.ended && (s.p1.hits >= 3 || s.p2.hits >= 3)) {
          s.ended = true;
          onGameOver(
            s.p1.hits >= 3 ? 1 : 2,
            s.p1.hits >= 3 ? 'P1 Sank the Rival Sub!' : 'P2 Sank the Rival Sub!',
            s.p1.hits,
            s.p2.hits,
          );
        }
        continue;
      }
      if (t.life <= 0 || t.x < 0 || t.x > 1 || t.y < 0 || t.y > 1) s.torps.splice(i, 1);
    }

    // Abyssal radar background
    ctx.fillStyle = '#021C16';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(52,211,153,0.12)';
    ctx.lineWidth = 1;
    for (let g = 1; g < 6; g++) {
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, (Math.min(w, h) * g) / 6, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Sonar ping waves
    s.pings.forEach((p) => {
      ctx.strokeStyle = `rgba(52,211,153,${Math.max(0, 1 - p.r)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x * w, p.y * h, p.r * Math.max(w, h) * 0.7, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Submarines
    const drawSub = (sub: typeof s.p1, col: string, label: string) => {
      if (sub.reveal <= 0) return;
      ctx.save();
      ctx.globalAlpha = Math.min(1, sub.reveal);
      ctx.translate(sub.x * w, sub.y * h);
      ctx.fillStyle = col;
      ctx.strokeStyle = '#6EE7B7';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, 22, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = '800 10px ui-monospace';
      ctx.textAlign = 'center';
      ctx.fillText(label, 0, 4);
      ctx.restore();
    };
    drawSub(s.p1, P1_COL, 'P1');
    drawSub(s.p2, P2_COL, mode === 'vs_cpu' ? 'AI' : 'P2');

    // Torpedoes
    s.torps.forEach((t) => {
      ctx.fillStyle = t.owner === 1 ? '#7DD3FC' : '#FCA5A5';
      ctx.beginPath();
      ctx.arc(t.x * w, t.y * h, 6, 0, Math.PI * 2);
      ctx.fill();
    });
  });

  return (
    <div className="w-full h-full relative rounded-2xl overflow-hidden border-[3px] border-[#090D14] select-none touch-none">
      <canvas ref={canvasRef} className="block w-full h-full" />
      {mode === 'local_2p' && (
        <div
          className={`absolute top-3 inset-x-0 flex justify-center gap-2 ${
            flipTopPlayer ? 'rotate-180' : ''
          }`}
        >
          <button
            onPointerDown={() => (sRef.current.p2.vx = flipTopPlayer ? 0.35 : -0.35)}
            onPointerUp={() => (sRef.current.p2.vx = 0)}
            onPointerLeave={() => (sRef.current.p2.vx = 0)}
            onPointerCancel={() => (sRef.current.p2.vx = 0)}
            className="px-3 py-2 rounded-xl bg-[#FF3B30] text-white font-bold border-2 border-white cursor-pointer"
          >
            ◀
          </button>
          <button
            onPointerDown={() => sendPing(2)}
            className="px-4 py-2 rounded-xl bg-emerald-500 text-zinc-950 font-black border-2 border-white cursor-pointer"
          >
            PING
          </button>
          <button
            onPointerDown={() => fireTorp(2)}
            className="px-4 py-2 rounded-xl bg-amber-400 text-zinc-950 font-black border-2 border-white cursor-pointer"
          >
            TORP
          </button>
          <button
            onPointerDown={() => (sRef.current.p2.vx = flipTopPlayer ? -0.35 : 0.35)}
            onPointerUp={() => (sRef.current.p2.vx = 0)}
            onPointerLeave={() => (sRef.current.p2.vx = 0)}
            onPointerCancel={() => (sRef.current.p2.vx = 0)}
            className="px-3 py-2 rounded-xl bg-[#FF3B30] text-white font-bold border-2 border-white cursor-pointer"
          >
            ▶
          </button>
        </div>
      )}
      <div className="absolute bottom-3 inset-x-0 flex justify-center gap-2">
        <button
          onPointerDown={() => (sRef.current.p1.vx = -0.35)}
          onPointerUp={() => (sRef.current.p1.vx = 0)}
          onPointerLeave={() => (sRef.current.p1.vx = 0)}
          onPointerCancel={() => (sRef.current.p1.vx = 0)}
          className="px-4 py-2.5 rounded-xl bg-[#007AFF] text-white font-bold border-2 border-white cursor-pointer"
        >
          ◀
        </button>
        <button
          onPointerDown={() => sendPing(1)}
          className="px-5 py-2.5 rounded-xl bg-emerald-500 text-zinc-950 font-black border-2 border-white cursor-pointer"
        >
          PING
        </button>
        <button
          onPointerDown={() => fireTorp(1)}
          className="px-5 py-2.5 rounded-xl bg-amber-400 text-zinc-950 font-black border-2 border-white cursor-pointer"
        >
          TORP
        </button>
        <button
          onPointerDown={() => (sRef.current.p1.vx = 0.35)}
          onPointerUp={() => (sRef.current.p1.vx = 0)}
          onPointerLeave={() => (sRef.current.p1.vx = 0)}
          onPointerCancel={() => (sRef.current.p1.vx = 0)}
          className="px-4 py-2.5 rounded-xl bg-[#007AFF] text-white font-bold border-2 border-white cursor-pointer"
        >
          ▶
        </button>
      </div>
    </div>
  );
};

/* ============================================================================
 * 8. VAULT CRACK (vault_crack_2p)
 * Polished brass safe-dial lockpicking duel! Clear 3 pins per vault, crack 3 vaults!
 * ============================================================================ */
export const VaultCrack2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const [p1, setP1] = useState({ vaults: 0, pins: 0, angle: 0, target: 90, dir: 1 });
  const [p2, setP2] = useState({ vaults: 0, pins: 0, angle: 180, target: 260, dir: -1 });
  const stateRef = useRef({
    p1: { vaults: 0, pins: 0, angle: 0, target: 90, dir: 1, lockCd: 0 },
    p2: { vaults: 0, pins: 0, angle: 180, target: 260, dir: -1, lockCd: 0 },
    ended: false,
    botCd: 0.7,
  });

  useEffect(() => {
    stateRef.current = {
      p1: { vaults: 0, pins: 0, angle: 0, target: 60 + Math.random() * 240, dir: 1, lockCd: 0 },
      p2: { vaults: 0, pins: 0, angle: 180, target: 60 + Math.random() * 240, dir: -1, lockCd: 0 },
      ended: false,
      botCd: 0.85,
    };
    setP1({ ...stateRef.current.p1 });
    setP2({ ...stateRef.current.p2 });
    onScoreChange(0, 0, 'Crack 3 Vaults');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundKey, mode]);

  const tryLock = (who: 1 | 2) => {
    const s = stateRef.current;
    if (s.ended) return;
    const v = who === 1 ? s.p1 : s.p2;
    if (v.lockCd > 0) return;
    const rawDiff = Math.abs(v.angle - v.target) % 360;
    const diff = Math.min(rawDiff, 360 - rawDiff);
    if (diff < 22) {
      v.pins += 1;
      v.dir *= -1;
      v.target = (v.target + 95 + Math.random() * 140) % 360;
      audio.playUiClick();
      if (v.pins >= 3) {
        v.pins = 0;
        v.vaults += 1;
        audio.playCoin();
        onScoreChange(s.p1.vaults, s.p2.vaults, 'Crack 3 Vaults');
        if (v.vaults >= 3) {
          s.ended = true;
          onGameOver(
            who,
            who === 1 ? 'P1 Cracked All 3 Vaults!' : 'P2 Cracked All 3 Vaults!',
            s.p1.vaults,
            s.p2.vaults,
          );
        }
      }
    } else {
      v.lockCd = 0.45;
      v.pins = Math.max(0, v.pins - 1);
      audio.playPowerup();
    }
    who === 1 ? setP1({ ...v }) : setP2({ ...v });
  };

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = stateRef.current;
      if (!s.ended) {
        const sp1 = 155 + s.p1.pins * 38 + s.p1.vaults * 24;
        const sp2 = 155 + s.p2.pins * 38 + s.p2.vaults * 24;
        s.p1.angle = (s.p1.angle + s.p1.dir * sp1 * dt + 360) % 360;
        s.p2.angle = (s.p2.angle + s.p2.dir * sp2 * dt + 360) % 360;
        s.p1.lockCd = Math.max(0, s.p1.lockCd - dt);
        s.p2.lockCd = Math.max(0, s.p2.lockCd - dt);

        if (mode === 'vs_cpu') {
          s.botCd -= dt;
          const rawDiff = Math.abs(s.p2.angle - s.p2.target) % 360;
          const diff = Math.min(rawDiff, 360 - rawDiff);
          if (s.botCd <= 0 && diff < 16) {
            tryLock(2);
            s.botCd = 0.55 + Math.random() * 0.4;
          }
        }
        setP1({ ...s.p1 });
        setP2({ ...s.p2 });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundKey, mode]);

  const Dial = ({
    who,
    data,
    flipped,
  }: {
    who: 1 | 2;
    data: typeof p1;
    flipped?: boolean;
  }) => {
    const col = who === 1 ? P1_COL : P2_COL;
    return (
      <div className={`flex-1 flex flex-col items-center justify-center gap-3 p-4 ${flipped ? 'rotate-180' : ''}`}>
        <div className="flex items-center gap-3 font-mono text-xs font-bold">
          <span style={{ color: col }} className="text-sm">
            {who === 1 ? 'P1' : mode === 'vs_cpu' ? 'CPU' : 'P2'}
          </span>
          <span className="text-amber-300">VAULTS {data.vaults}/3</span>
          <span className="text-slate-300">PINS {data.pins}/3</span>
        </div>

        <svg viewBox="0 0 120 120" className="w-36 h-36 sm:w-44 sm:h-44">
          <circle cx="60" cy="60" r="52" fill="#292524" stroke="#F59E0B" strokeWidth="6" />
          <circle cx="60" cy="60" r="40" fill="#1C1917" stroke="#78716C" strokeWidth="2" />
          {/* Target gold notch */}
          <g transform={`rotate(${data.target} 60 60)`}>
            <rect x="52" y="4" width="16" height="16" rx="3" fill="#FACC15" stroke="#090D14" strokeWidth="2" />
          </g>
          {/* Spinning needle */}
          <g transform={`rotate(${data.angle} 60 60)`}>
            <line x1="60" y1="60" x2="60" y2="12" stroke={col} strokeWidth="6" strokeLinecap="round" />
          </g>
          <circle cx="60" cy="60" r="10" fill="#F59E0B" stroke="#090D14" strokeWidth="3" />
        </svg>

        <button
          disabled={who === 2 && mode === 'vs_cpu'}
          onPointerDown={() => tryLock(who)}
          className="px-8 py-3 rounded-2xl border-[3px] border-zinc-950 font-display font-black text-lg text-white shadow-[0_4px_0_#090D14] active:translate-y-0.5 cursor-pointer disabled:opacity-50"
          style={{ backgroundColor: col }}
        >
          LOCK PIN!
        </button>
      </div>
    );
  };

  return (
    <div className="w-full h-full flex flex-col rounded-2xl overflow-hidden border-[3px] border-[#090D14] bg-gradient-to-b from-[#1C1917] via-[#292524] to-[#1C1917] text-white">
      <Dial who={2} data={p2} flipped={mode === 'local_2p' && flipTopPlayer} />
      <div className="h-1 bg-amber-500/70" />
      <Dial who={1} data={p1} />
    </div>
  );
};
