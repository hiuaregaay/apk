import React, { useEffect, useRef, useState } from 'react';
import { TwoPlayerGameProps } from '../../TwoPlayerProps';

const INK = '#232A32';

interface CorridorGap {
  x: number;
  w: number;
  side: 'floor' | 'ceil';
}

interface CorridorCrate {
  x: number;
  side: 'floor' | 'ceil';
  size: number;
}

interface RunnerState {
  x: number;
  y: number;
  vy: number;
  gravDir: 1 | -1;
  grounded: boolean;
  alive: boolean;
  squash: number;
  bob: number;
  color: string;
  band: string;
  label: string;
  botCooldown: number;
  trail: { x: number; y: number }[];
}

/**
 * FLIP DASH — Dual-gravity cosmic corridor runner over a ringed planet backdrop.
 * Two bold-ink headband ninjas sprint automatically across floating stone corridors.
 * One tap anywhere on your half (or corner FLIP button) flips gravity!
 */
export const FlipDashGame: React.FC<TwoPlayerGameProps> = ({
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
  const flipQueueRef = useRef<{ p1: boolean; p2: boolean }>({ p1: false, p2: false });
  const [p1Down, setP1Down] = useState(false);
  const [p2Down, setP2Down] = useState(false);
  const pausedRef = useRef(Boolean(paused));
  pausedRef.current = Boolean(paused);

  const cbRef = useRef({ onScoreChange, onGameOver, audio, mode, difficulty });
  cbRef.current = { onScoreChange, onGameOver, audio, mode, difficulty };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || pausedRef.current) return;
      if (e.code === 'Space' || e.code === 'KeyW' || e.code === 'KeyS') {
        e.preventDefault();
        flipQueueRef.current.p1 = true;
      }
      if (e.code === 'ArrowUp' || e.code === 'ArrowDown') {
        e.preventDefault();
        flipQueueRef.current.p2 = true;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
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

    const getCorridor = () => {
      const topY = Math.round(H * 0.22);
      const botY = Math.round(H * 0.76);
      return { topY, botY, runnerR: 18 };
    };

    const { topY: initTop, botY: initBot, runnerR: R } = getCorridor();
    const baseSpawnX = Math.max(96, W * 0.28);

    const makeRunner = (isP1: boolean): RunnerState => ({
      x: isP1 ? baseSpawnX + 18 : baseSpawnX - 24,
      y: isP1 ? initBot - R : initTop + R,
      vy: 0,
      gravDir: isP1 ? 1 : -1,
      grounded: true,
      alive: true,
      squash: 1,
      bob: isP1 ? 0 : 1.7,
      color: '#232A32',
      band: isP1 ? '#1DA1E8' : '#F25041',
      label: isP1 ? 'BLUE' : cbRef.current.mode === 'vs_cpu' ? 'BOT' : 'RED',
      botCooldown: 0,
      trail: [],
    });

    let p1 = makeRunner(true);
    let p2 = makeRunner(false);
    let scoreP1 = 0;
    let scoreP2 = 0;
    let speed = 250;
    let elapsed = 0;
    let nextHazardX = W + 90;
    let ended = false;
    let disposed = false;
    let roundReset = 0;
    let bannerText = '';

    const gaps: CorridorGap[] = [];
    const crates: CorridorCrate[] = [];
    const stars = Array.from({ length: 42 }, (_, i) => ({
      x: ((i * 97) % 100) / 100,
      y: ((i * 53) % 100) / 100,
      s: 1.5 + (i % 3) * 1.1,
      tw: i * 0.7,
    }));
    const puffs: { x: number; y: number; vx: number; vy: number; r: number; life: number; col: string }[] = [];

    const spawnPuff = (x: number, y: number, col: string, count = 6) => {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 50 + Math.random() * 110;
        puffs.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 4 + Math.random() * 4, life: 0.4, col });
      }
    };

    const spawnHazard = (startX: number) => {
      const side: 'floor' | 'ceil' = Math.random() < 0.5 ? 'floor' : 'ceil';
      const isGap = Math.random() < 0.48;
      if (isGap) {
        const gw = 95 + Math.random() * 58;
        gaps.push({ x: startX, w: gw, side });
        if (Math.random() < 0.25) {
          crates.push({ x: startX + gw + 155, side: side === 'floor' ? 'ceil' : 'floor', size: 32 });
          nextHazardX = startX + gw + 310;
        } else {
          nextHazardX = startX + gw + 175 + Math.random() * 75;
        }
      } else {
        const size = 34 + Math.random() * 10;
        crates.push({ x: startX, side, size });
        nextHazardX = startX + 190 + Math.random() * 90;
      }
    };

    const resetRound = () => {
      const c = getCorridor();
      p1 = makeRunner(true);
      p2 = makeRunner(false);
      p1.y = c.botY - c.runnerR;
      p2.y = c.topY + c.runnerR;
      gaps.length = 0;
      crates.length = 0;
      speed = 250;
      nextHazardX = W + 90;
      bannerText = '';
    };

    const flipRunner = (r: RunnerState) => {
      if (!r.alive) return;
      r.gravDir = r.gravDir === 1 ? -1 : 1;
      r.vy = r.gravDir * -210;
      r.grounded = false;
      r.squash = 1.32;
      spawnPuff(r.x, r.y, r.band, 5);
      cbRef.current.audio.playDash();
    };

    const checkBotFlip = (r: RunnerState, dt: number) => {
      if (!r.alive) return;
      r.botCooldown -= dt;
      if (r.botCooldown > 0) return;

      const diff = cbRef.current.difficulty;
      const lookAhead = diff === 'easy' ? 70 : diff === 'hard' ? 145 : 108;
      const mySide: 'floor' | 'ceil' = r.gravDir === 1 ? 'floor' : 'ceil';

      const dangerGap = gaps.some((g) => g.side === mySide && g.x > r.x - 10 && g.x < r.x + lookAhead);
      const dangerCrate = crates.some((c) => c.side === mySide && c.x > r.x && c.x < r.x + lookAhead);
      const mistake = diff === 'easy' ? 0.16 : diff === 'hard' ? 0.01 : 0.05;

      if ((dangerGap || dangerCrate) && Math.random() > mistake) {
        flipRunner(r);
        r.botCooldown = diff === 'hard' ? 0.22 : 0.32;
      }
    };

    const isOverGap = (x: number, side: 'floor' | 'ceil') =>
      gaps.some((g) => g.side === side && x > g.x + 8 && x < g.x + g.w - 8);

    cbRef.current.onScoreChange(0, 0, 'First to 3 Wins');

    let last = performance.now();
    let raf = 0;

    const drawNinja = (r: RunnerState) => {
      if (!r.alive) return;
      for (let i = 0; i < r.trail.length; i++) {
        const tp = r.trail[i];
        const frac = (i + 1) / r.trail.length;
        ctx.fillStyle = r.band;
        ctx.globalAlpha = frac * 0.28;
        ctx.beginPath();
        ctx.arc(tp.x - (r.trail.length - i) * 3.5, tp.y, R * 0.45 * frac, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      ctx.save();
      ctx.translate(r.x, r.y);
      ctx.scale(1, r.gravDir);
      const runBob = r.grounded ? Math.sin(r.bob * 16) * 2.5 : 0;
      ctx.translate(0, runBob);
      ctx.scale(1 / Math.sqrt(r.squash), r.squash);

      ctx.strokeStyle = INK;
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-10, -4);
      ctx.quadraticCurveTo(-24, -10 + Math.sin(elapsed * 20) * 5, -34, -2 + Math.cos(elapsed * 18) * 5);
      ctx.stroke();

      ctx.strokeStyle = r.band;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(-10, -4);
      ctx.quadraticCurveTo(-24, -10 + Math.sin(elapsed * 20) * 5, -34, -2 + Math.cos(elapsed * 18) * 5);
      ctx.stroke();

      const stride = r.grounded ? Math.sin(r.bob * 18) * 7 : 4;
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(-4 + stride, R - 2, 7, 4.5, 0, 0, Math.PI * 2);
      ctx.ellipse(4 - stride, R - 2, 7, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#2A333E';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, R, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = r.band;
      ctx.beginPath();
      ctx.roundRect(-R + 1, -9, R * 2 - 2, 9, 4);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(5, -2, 5.5, 6, 0, 0, Math.PI * 2);
      ctx.ellipse(12, -2, 4.5, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(7, -2, 2.3, 0, Math.PI * 2);
      ctx.arc(13, -2, 2.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFE135';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-6, -R + 1);
      ctx.lineTo(-2, -R - 7);
      ctx.lineTo(2, -R - 1);
      ctx.lineTo(6, -R - 7);
      ctx.lineTo(9, -R + 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    };

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.035, Math.max(0.001, (now - last) / 1000));
      last = now;

      const { topY, botY, runnerR } = getCorridor();

      if (!pausedRef.current) {
        elapsed += dt;

        if (!ended) {
          if (roundReset > 0) {
            roundReset -= dt;
            if (roundReset <= 0) resetRound();
          } else {
            speed = Math.min(430, speed + dt * 11);
            nextHazardX -= speed * dt;
            if (nextHazardX <= W + 20) spawnHazard(W + 35);

            for (let i = gaps.length - 1; i >= 0; i--) {
              gaps[i].x -= speed * dt;
              if (gaps[i].x + gaps[i].w < -60) gaps.splice(i, 1);
            }
            for (let i = crates.length - 1; i >= 0; i--) {
              crates[i].x -= speed * dt;
              if (crates[i].x + crates[i].size < -60) crates.splice(i, 1);
            }

            if (flipQueueRef.current.p1) {
              flipQueueRef.current.p1 = false;
              flipRunner(p1);
            }
            if (cbRef.current.mode === 'vs_cpu') {
              checkBotFlip(p2, dt);
            } else if (flipQueueRef.current.p2) {
              flipQueueRef.current.p2 = false;
              flipRunner(p2);
            }

            const stepRunner = (r: RunnerState) => {
              if (!r.alive) return;
              r.bob += dt;
              r.squash += (1 - r.squash) * Math.min(1, dt * 12);
              r.vy += r.gravDir * 1680 * dt;
              r.y += r.vy * dt;
              r.trail.push({ x: r.x, y: r.y });
              if (r.trail.length > 9) r.trail.shift();

              if (r.gravDir === 1 && r.y >= botY - runnerR) {
                if (!isOverGap(r.x, 'floor') && r.y <= botY - runnerR + 28) {
                  if (!r.grounded) {
                    r.squash = 0.78;
                    spawnPuff(r.x, botY - 4, '#E2E8F0', 4);
                  }
                  r.y = botY - runnerR;
                  r.vy = 0;
                  r.grounded = true;
                }
              }
              if (r.gravDir === -1 && r.y <= topY + runnerR) {
                if (!isOverGap(r.x, 'ceil') && r.y >= topY + runnerR - 28) {
                  if (!r.grounded) {
                    r.squash = 0.78;
                    spawnPuff(r.x, topY + 4, '#E2E8F0', 4);
                  }
                  r.y = topY + runnerR;
                  r.vy = 0;
                  r.grounded = true;
                }
              }

              let hitCrate = false;
              for (const c of crates) {
                const cy = c.side === 'floor' ? botY - c.size : topY;
                const cx = c.x;
                if (
                  r.x + runnerR - 5 > cx &&
                  r.x - runnerR + 5 < cx + c.size &&
                  r.y + runnerR - 5 > cy &&
                  r.y - runnerR + 5 < cy + c.size
                ) {
                  r.x = cx - runnerR + 2;
                  hitCrate = true;
                }
              }
              const homeX = r === p1 ? Math.max(96, W * 0.28) + 18 : Math.max(96, W * 0.28) - 24;
              if (!hitCrate && r.x < homeX) {
                r.x = Math.min(homeX, r.x + 56 * dt);
              }

              if (r.x < -runnerR || r.y < -runnerR * 2 || r.y > H + runnerR * 2) {
                r.alive = false;
                spawnPuff(Math.max(20, r.x), Math.max(20, Math.min(H - 20, r.y)), r.band, 16);
                cbRef.current.audio.playEliminate();
              }
            };

            stepRunner(p1);
            stepRunner(p2);

            if (!p1.alive || !p2.alive) {
              if (!p1.alive && p2.alive) {
                scoreP2 += 1;
                bannerText = cbRef.current.mode === 'vs_cpu' ? 'BOT SCORES!' : 'RED SCORES!';
              } else if (!p2.alive && p1.alive) {
                scoreP1 += 1;
                bannerText = 'BLUE SCORES!';
              } else {
                bannerText = 'DOUBLE FALL!';
              }
              cbRef.current.onScoreChange(scoreP1, scoreP2, 'First to 3 Wins');

              if (scoreP1 >= 3 || scoreP2 >= 3) {
                ended = true;
                const winner: 1 | 2 | 'draw' = scoreP1 > scoreP2 ? 1 : scoreP2 > scoreP1 ? 2 : 'draw';
                cbRef.current.audio.playVictory();
                setTimeout(() => {
                  if (disposed) return;
                  cbRef.current.onGameOver(
                    winner,
                    winner === 1
                      ? 'BLUE WINS FLIP DASH!'
                      : winner === 2
                        ? cbRef.current.mode === 'vs_cpu'
                          ? 'BOT WINS FLIP DASH!'
                          : 'RED WINS FLIP DASH!'
                        : 'COSMIC TIE!',
                    scoreP1,
                    scoreP2,
                  );
                }, 500);
              } else {
                roundReset = 1.1;
              }
            }
          }
        }

        for (let i = puffs.length - 1; i >= 0; i--) {
          const pt = puffs[i];
          pt.life -= dt;
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          if (pt.life <= 0) puffs.splice(i, 1);
        }
      }

      // --- RENDER ---
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#0F1B2E');
      bg.addColorStop(0.5, '#1D3557');
      bg.addColorStop(1, '#26547C');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      for (const st of stars) {
        const alpha = 0.4 + 0.5 * Math.sin(elapsed * 2.8 + st.tw);
        ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(st.x * W, st.y * H, st.s, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.save();
      ctx.translate(W * 0.72, H * 0.5);
      ctx.rotate(-0.22);
      ctx.strokeStyle = 'rgba(137, 225, 245, 0.35)';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.ellipse(0, 0, 125, 26, 0, Math.PI, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#38BDF8';
      ctx.strokeStyle = '#232A32';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 62, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0EA5E9';
      ctx.beginPath();
      ctx.arc(14, 14, 48, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(137, 225, 245, 0.7)';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.ellipse(0, 0, 125, 26, 0, 0, Math.PI);
      ctx.stroke();
      ctx.restore();

      const drawSlab = (side: 'floor' | 'ceil') => {
        const sideGaps = gaps
          .filter((g) => g.side === side)
          .sort((a, b) => a.x - b.x);
        const y0 = side === 'ceil' ? 0 : botY;
        const h = side === 'ceil' ? topY : H - botY;
        const grassY = side === 'ceil' ? topY - 12 : botY;

        let cursor = -20;
        const segments: [number, number][] = [];
        for (const g of sideGaps) {
          if (g.x > cursor) segments.push([cursor, g.x]);
          cursor = Math.max(cursor, g.x + g.w);
        }
        if (cursor < W + 20) segments.push([cursor, W + 20]);

        for (const [sx, ex] of segments) {
          const sw = ex - sx;
          if (sw <= 0) continue;
          ctx.fillStyle = '#9E6239';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 4;
          ctx.fillRect(sx, y0, sw, h);
          ctx.strokeRect(sx, y0, sw, h);

          ctx.fillStyle = '#6BD458';
          ctx.fillRect(sx, grassY, sw, 12);
          ctx.strokeRect(sx, grassY, sw, 12);
        }
      };

      drawSlab('ceil');
      drawSlab('floor');

      for (const c of crates) {
        const cy = c.side === 'floor' ? botY - c.size : topY;
        ctx.fillStyle = '#F5B422';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(c.x, cy, c.size, c.size, 6);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#9E6239';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(c.x + 6, cy + 6);
        ctx.lineTo(c.x + c.size - 6, cy + c.size - 6);
        ctx.moveTo(c.x + c.size - 6, cy + 6);
        ctx.lineTo(c.x + 6, cy + c.size - 6);
        ctx.stroke();
      }

      drawNinja(p2);
      drawNinja(p1);

      for (const pt of puffs) {
        ctx.globalAlpha = Math.max(0, pt.life * 2.5);
        ctx.fillStyle = pt.col;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (bannerText) {
        ctx.font = '700 32px "Fredoka", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 8;
        ctx.strokeText(bannerText, W * 0.5, H * 0.48);
        ctx.fillStyle = '#FFE135';
        ctx.fillText(bannerText, W * 0.5, H * 0.48);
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

  const handleZoneDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pausedRef.current) return;
    if (e.target instanceof HTMLElement && e.target.closest('button')) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
    if (mode === 'local_2p' && ny < 0.5) {
      flipQueueRef.current.p2 = true;
      setP2Down(true);
    } else {
      flipQueueRef.current.p1 = true;
      setP1Down(true);
    }
  };

  const handleZoneUp = () => {
    setP1Down(false);
    setP2Down(false);
  };

  return (
    <div
      ref={wrapRef}
      onPointerDown={handleZoneDown}
      onPointerUp={handleZoneUp}
      onPointerCancel={handleZoneUp}
      className="relative w-full h-full overflow-hidden select-none touch-none bg-[#58B6F0]"
    >
      <canvas ref={canvasRef} className="block w-full h-full" />

      <button
        type="button"
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (pausedRef.current) return;
          setP1Down(true);
          flipQueueRef.current.p1 = true;
        }}
        onPointerUp={() => setP1Down(false)}
        onPointerCancel={() => setP1Down(false)}
        onPointerLeave={() => setP1Down(false)}
        className={`absolute bottom-3 left-3 sm:bottom-5 sm:left-5 w-24 h-24 rounded-full bg-[#1DA1E8]/92 border-[4.5px] border-[#232A32] shadow-[0_5px_0_#232A32] font-display font-bold text-base text-white cursor-pointer z-20 ${
          p1Down ? 'translate-y-1 brightness-110' : ''
        }`}
      >
        FLIP
      </button>

      {mode === 'local_2p' && (
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (pausedRef.current) return;
            setP2Down(true);
            flipQueueRef.current.p2 = true;
          }}
          onPointerUp={() => setP2Down(false)}
          onPointerCancel={() => setP2Down(false)}
          onPointerLeave={() => setP2Down(false)}
          className={`absolute top-3 right-3 sm:top-5 sm:right-5 w-24 h-24 rounded-full bg-[#F25041]/92 border-[4.5px] border-[#232A32] shadow-[0_5px_0_#232A32] font-display font-bold text-base text-white cursor-pointer z-20 ${
            flipTopPlayer ? 'rotate-180 ' : ''
          }${p2Down ? 'translate-y-1 brightness-110' : ''}`}
        >
          FLIP
        </button>
      )}
    </div>
  );
};
