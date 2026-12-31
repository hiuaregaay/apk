import React, { useEffect, useRef, useState } from 'react';
import { TwoPlayerGameProps } from '../../TwoPlayerProps';

const INK = '#232A32';
const WIN_HOLES = 3;

interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  owner: 1 | 2;
  active: boolean;
  spin: number;
  bounceSquash: number;
  trail: { x: number; y: number }[];
}

interface GoalStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  color: string;
}

/**
 * CHIP GOAL — Side-view rolling green hills football-golf duel!
 * Two strikers flank a raised central flag hole. Hold anywhere on your half
 * (or the KICK button) to charge power, release to chip!
 */
export const ChipGoalGame: React.FC<TwoPlayerGameProps> = ({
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
  const holdRef = useRef({ p1: false, p2: false });
  const touchMapRef = useRef<Map<number, 1 | 2>>(new Map());
  const [p1Down, setP1Down] = useState(false);
  const [p2Down, setP2Down] = useState(false);
  const pausedRef = useRef(Boolean(paused));
  pausedRef.current = Boolean(paused);

  const cbRef = useRef({ onScoreChange, onGameOver, audio, mode, difficulty });
  cbRef.current = { onScoreChange, onGameOver, audio, mode, difficulty };

  const syncHold = () => {
    let p1 = false;
    let p2 = false;
    touchMapRef.current.forEach((p) => {
      if (p === 1) p1 = true;
      else p2 = true;
    });
    holdRef.current = { p1, p2 };
    setP1Down(p1);
    setP2Down(p2);
  };

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (pausedRef.current) return;
      if (e.code === 'Space' || e.code === 'KeyW') { e.preventDefault(); holdRef.current.p1 = true; setP1Down(true); }
      if (e.code === 'ArrowUp') { e.preventDefault(); holdRef.current.p2 = true; setP2Down(true); }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'KeyW') { holdRef.current.p1 = false; setP1Down(false); }
      if (e.code === 'ArrowUp') { holdRef.current.p2 = false; setP2Down(false); }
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

    const getGroundY = (x: number) => {
      const base = H * 0.72;
      const distCenter = Math.abs(x - W * 0.5) / Math.max(1, W * 0.5);
      const hill = Math.exp(-Math.pow(distCenter * 3.1, 2)) * (H * 0.14);
      return base - hill;
    };

    const p1 = { score: 0, power: 0, prevHold: false, aimAngle: -0.78, dir: 1, cd: 0, kickAnim: 0 };
    const p2 = { score: 0, power: 0, prevHold: false, aimAngle: -0.78, dir: -1, cd: 0, kickAnim: 0 };
    const balls: Ball[] = [];
    const pops: { x: number; y: number; txt: string; col: string; life: number }[] = [];
    const stars: GoalStar[] = [];
    let ended = false;
    let disposed = false;
    let banner = '';
    let bannerTimer = 0;
    let goalPulse = 0;
    let botHold = false;
    let botTargetPower = 0.58;
    let botWait = 0.7;

    cbRef.current.onScoreChange(0, 0, `First to ${WIN_HOLES} Holes`);

    const spawnGoalStars = (gx: number, gy: number, col: string) => {
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + Math.random() * 0.25;
        const sp = 95 + Math.random() * 145;
        stars.push({
          x: gx,
          y: gy,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 55,
          size: 7 + Math.random() * 6,
          life: 0.75 + Math.random() * 0.35,
          color: i % 2 === 0 ? '#FFE135' : col,
        });
      }
    };

    const kickBall = (owner: 1 | 2, power: number, aimAngle: number) => {
      const isP1 = owner === 1;
      const sx = isP1 ? W * 0.13 + 18 : W * 0.87 - 18;
      const sy = getGroundY(sx) - 12;
      const distToHole = Math.abs(W * 0.5 - sx);
      const speed = (distToHole * 0.85 + 140) * (0.42 + power * 0.88);
      const vx = (isP1 ? 1 : -1) * Math.cos(aimAngle) * speed;
      const vy = Math.sin(aimAngle) * speed;
      balls.push({ x: sx, y: sy, vx, vy, owner, active: true, spin: 0, bounceSquash: 0, trail: [] });
      if (isP1) p1.kickAnim = 0.28;
      else p2.kickAnim = 0.28;
      cbRef.current.audio.playBounce();
    };

    const drawSoccerBall = (x: number, y: number, spin: number, owner: 1 | 2, squash = 0) => {
      ctx.save();
      ctx.translate(x, y);
      const sy = 1 - squash * 0.32;
      const sx = 1 + squash * 0.32;
      ctx.scale(sx, sy);
      ctx.rotate(spin);
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = owner === 1 ? '#1DA1E8' : '#F25041';
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const drawStriker = (x: number, isP1: boolean, kickAnim: number, chargePower: number) => {
      const gy = getGroundY(x);
      const col = isP1 ? '#1DA1E8' : '#F25041';
      ctx.save();
      ctx.translate(x, gy);
      ctx.scale(isP1 ? 1 : -1, 1);
      // Wind-up lean back while charging, snappy forward lean on kick
      const lean = kickAnim > 0 ? kickAnim * 0.45 : -chargePower * 0.22;
      ctx.rotate(lean);

      ctx.strokeStyle = INK;
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-4, -18);
      ctx.lineTo(-8, -3);
      ctx.moveTo(4, -18);
      ctx.lineTo(10 + kickAnim * 36, -3 - kickAnim * 26);
      ctx.stroke();

      ctx.fillStyle = col;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(-14, -44, 28, 28, 9);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FFE0C2';
      ctx.beginPath();
      ctx.arc(0, -56, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.roundRect(-13, -63, 26, 7, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(6, -54, 2.3, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const drawAimGauge = (x: number, isP1: boolean, st: typeof p1, holding: boolean) => {
      const gy = getGroundY(x);
      const dirX = isP1 ? 1 : -1;
      const ballX = x + dirX * 18;
      const ballY = getGroundY(ballX) - 12;

      ctx.save();
      if (holding && st.power > 0.05) {
        const distToHole = Math.abs(W * 0.5 - ballX);
        const speed = (distToHole * 0.85 + 140) * (0.42 + st.power * 0.88);
        const vx = dirX * Math.cos(st.aimAngle) * speed;
        const vy = Math.sin(st.aimAngle) * speed;
        ctx.fillStyle = '#FFE135';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        for (let step = 1; step <= 8; step++) {
          const t = step * 0.075;
          const px = ballX + vx * t;
          const py = ballY + vy * t + 0.5 * 680 * t * t;
          if (py > getGroundY(px) + 6) break;
          ctx.globalAlpha = Math.max(0.25, 1 - step * 0.09);
          ctx.beginPath();
          ctx.arc(px, py, 4.5 - step * 0.28, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      } else {
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 4;
        ctx.setLineDash([7, 6]);
        ctx.beginPath();
        ctx.moveTo(ballX, ballY);
        ctx.lineTo(
          ballX + dirX * Math.cos(st.aimAngle) * 58,
          ballY + Math.sin(st.aimAngle) * 58,
        );
        ctx.stroke();
      }
      ctx.restore();

      // Ready soccer ball seated cleanly at the base of the aim arrow
      if (st.cd <= 0.15) {
        drawSoccerBall(ballX, ballY, 0, isP1 ? 1 : 2);
      }

      if (holding) {
        const bw = 66;
        const bh = 12;
        const bx = x - bw * 0.5;
        const by = gy - 90;
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 6);
        ctx.fill();
        ctx.stroke();

        const pCol = st.power < 0.45 ? '#58B847' : st.power < 0.78 ? '#F5B422' : '#F25041';
        ctx.fillStyle = pCol;
        ctx.beginPath();
        ctx.roundRect(bx + 2, by + 2, Math.max(4, (bw - 4) * st.power), bh - 4, 4);
        ctx.fill();
      }
    };

    let last = performance.now();
    let elapsed = 0;
    let raf = 0;

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.035, Math.max(0.001, (now - last) / 1000));
      last = now;

      const holeX = W * 0.5;
      const holeY = getGroundY(holeX);

      if (!pausedRef.current) {
        elapsed += dt;

        if (bannerTimer > 0) {
          bannerTimer -= dt;
          if (bannerTimer <= 0) banner = '';
        }
        if (goalPulse > 0) goalPulse = Math.max(0, goalPulse - dt * 2.2);

        if (!ended) {
          const stepPlayer = (st: typeof p1, held: boolean, owner: 1 | 2) => {
            if (st.cd > 0) st.cd -= dt;
            if (st.kickAnim > 0) st.kickAnim = Math.max(0, st.kickAnim - dt * 1.4);

            if (!held) {
              st.aimAngle += st.dir * 0.72 * dt;
              if (st.aimAngle < -1.12) st.dir = 1;
              if (st.aimAngle > -0.58) st.dir = -1;
            }

            if (held && st.cd <= 0) {
              st.power = Math.min(1, st.power + dt * 1.15);
            } else {
              if (st.prevHold && st.cd <= 0 && st.power > 0.08) {
                kickBall(owner, st.power, st.aimAngle);
                st.cd = 0.65;
              }
              st.power = 0;
            }
            st.prevHold = held;
          };

          if (cbRef.current.mode === 'vs_cpu') {
            if (p2.cd <= 0) {
              if (!botHold) {
                botWait -= dt;
                if (botWait <= 0 && p2.aimAngle > -0.96 && p2.aimAngle < -0.72) {
                  botHold = true;
                  const spread =
                    cbRef.current.difficulty === 'easy'
                      ? 0.22
                      : cbRef.current.difficulty === 'hard'
                        ? 0.04
                        : 0.11;
                  botTargetPower = 0.58 + (Math.random() - 0.5) * spread;
                }
              } else if (p2.power >= botTargetPower) {
                botHold = false;
                botWait = 0.6 + Math.random() * 0.5;
              }
            } else {
              botHold = false;
            }
          }

          stepPlayer(p1, holdRef.current.p1, 1);
          stepPlayer(p2, cbRef.current.mode === 'vs_cpu' ? botHold : holdRef.current.p2, 2);

          for (let i = balls.length - 1; i >= 0; i--) {
            const b = balls[i];
            if (!b.active) continue;
            b.trail.push({ x: b.x, y: b.y });
            if (b.trail.length > 10) b.trail.shift();

            b.vy += 680 * dt;
            b.x += b.vx * dt;
            b.y += b.vy * dt;
            b.spin += b.vx * 0.03 * dt;
            if (b.bounceSquash > 0) b.bounceSquash = Math.max(0, b.bounceSquash - dt * 5.5);

            const gy = getGroundY(b.x);
            if (Math.abs(b.x - holeX) < 28 && b.y >= holeY - 12 && b.y <= holeY + 26 && b.vy > -120) {
              b.active = false;
              balls.splice(i, 1);
              if (b.owner === 1) p1.score += 1;
              else p2.score += 1;
              goalPulse = 1;
              spawnGoalStars(holeX, holeY - 38, b.owner === 1 ? '#1DA1E8' : '#F25041');
              pops.push({
                x: holeX,
                y: holeY - 36,
                txt: 'GOAL!',
                col: b.owner === 1 ? '#1DA1E8' : '#F25041',
                life: 1.0,
              });
              banner = b.owner === 1 ? 'BLUE SINKS IT!' : cbRef.current.mode === 'vs_cpu' ? 'BOT SINKS IT!' : 'RED SINKS IT!';
              bannerTimer = 1.1;
              cbRef.current.audio.playGoal();
              cbRef.current.onScoreChange(p1.score, p2.score, `First to ${WIN_HOLES} Holes`);

              if (p1.score >= WIN_HOLES || p2.score >= WIN_HOLES) {
                ended = true;
                const winner: 1 | 2 = p1.score >= WIN_HOLES ? 1 : 2;
                cbRef.current.audio.playVictory();
                setTimeout(() => {
                  if (disposed) return;
                  cbRef.current.onGameOver(
                    winner,
                    winner === 1
                      ? 'BLUE WINS CHIP GOAL!'
                      : cbRef.current.mode === 'vs_cpu'
                        ? 'BOT WINS CHIP GOAL!'
                        : 'RED WINS CHIP GOAL!',
                    p1.score,
                    p2.score,
                  );
                }, 500);
              }
              continue;
            }

            if (b.y > gy - 11) {
              b.y = gy - 11;
              if (Math.abs(b.vy) > 95) b.bounceSquash = Math.min(1, Math.abs(b.vy) / 360);
              b.vy = -Math.abs(b.vy) * 0.45;
              b.vx *= 0.8;
              if (Math.abs(b.vy) < 40 && Math.abs(b.vx) < 25) {
                b.active = false;
                balls.splice(i, 1);
              }
            }
            if (b.x < -30 || b.x > W + 30) {
              b.active = false;
              balls.splice(i, 1);
            }
          }
        }

        for (let i = pops.length - 1; i >= 0; i--) {
          pops[i].life -= dt;
          pops[i].y -= 50 * dt;
          if (pops[i].life <= 0) pops.splice(i, 1);
        }
        for (let i = stars.length - 1; i >= 0; i--) {
          const s = stars[i];
          s.life -= dt;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.vy += 200 * dt;
          if (s.life <= 0) stars.splice(i, 1);
        }
      }

      // --- RENDER ---
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#89E1F5';
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = '#FFE135';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(W * 0.5, H * 0.16, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      const cShift = Math.sin(elapsed * 0.2) * 18;
      [0.18, 0.78].forEach((cf, idx) => {
        const cx = W * cf + (idx === 0 ? cShift : -cShift);
        const cy = H * 0.2;
        ctx.beginPath();
        ctx.roundRect(cx - 46, cy - 14, 92, 28, 14);
        ctx.fill();
      });

      ctx.fillStyle = '#74C960';
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 18) {
        ctx.lineTo(x, H * 0.68 - Math.sin(x * 0.008) * 34);
      }
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#58B847';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-10, H + 10);
      for (let x = -10; x <= W + 10; x += 10) {
        ctx.lineTo(x, getGroundY(x));
      }
      ctx.lineTo(W + 10, H + 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#9E6239';
      ctx.beginPath();
      ctx.moveTo(-10, H + 10);
      for (let x = -10; x <= W + 10; x += 10) {
        ctx.lineTo(x, getGroundY(x) + 32);
      }
      ctx.lineTo(W + 10, H + 10);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#232A32';
      ctx.beginPath();
      ctx.ellipse(holeX, holeY + 2, 26, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(holeX, holeY + 2);
      ctx.lineTo(holeX, holeY - 82);
      ctx.stroke();

      const wave = Math.sin(elapsed * (6 + goalPulse * 14)) * (5 + goalPulse * 8);
      ctx.save();
      ctx.translate(holeX, holeY + 2);
      ctx.rotate(Math.sin(elapsed * 22) * goalPulse * 0.14);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -84);
      ctx.stroke();

      ctx.fillStyle = goalPulse > 0.1 ? '#FFE135' : '#FFFFFF';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(0, -84);
      ctx.lineTo(38, -70 + wave);
      ctx.lineTo(0, -56);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      drawAimGauge(W * 0.13, true, p1, holdRef.current.p1);
      drawAimGauge(W * 0.87, false, p2, cbRef.current.mode === 'vs_cpu' ? botHold : holdRef.current.p2);
      drawStriker(W * 0.13, true, p1.kickAnim, p1.power);
      drawStriker(W * 0.87, false, p2.kickAnim, p2.power);

      for (const b of balls) {
        for (let i = 0; i < b.trail.length; i++) {
          const t = b.trail[i];
          ctx.globalAlpha = (i / b.trail.length) * 0.35;
          ctx.fillStyle = b.owner === 1 ? '#1DA1E8' : '#F25041';
          ctx.beginPath();
          ctx.arc(t.x, t.y, 4 + (i / b.trail.length) * 6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        drawSoccerBall(b.x, b.y, b.spin, b.owner, b.bounceSquash);
      }

      for (const s of stars) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, s.life * 1.6));
        ctx.translate(s.x, s.y);
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const rad = i % 2 === 0 ? s.size : s.size * 0.45;
          const a = (i * Math.PI) / 5 - Math.PI / 2;
          if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
          else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        ctx.closePath();
        ctx.fillStyle = s.color;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      for (const p of pops) {
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.font = '700 32px "Fredoka", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 7;
        ctx.strokeText(p.txt, p.x, p.y);
        ctx.fillStyle = p.col;
        ctx.fillText(p.txt, p.x, p.y);
      }
      ctx.globalAlpha = 1;

      if (banner) {
        ctx.font = '700 28px "Fredoka", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 7;
        ctx.strokeText(banner, W * 0.5, H * 0.36);
        ctx.fillStyle = '#FFE135';
        ctx.fillText(banner, W * 0.5, H * 0.36);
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

  const setTouchKick = (pointerId: number, player: 1 | 2, down: boolean) => {
    if (pausedRef.current && down) return;
    if (down) touchMapRef.current.set(pointerId, player);
    else touchMapRef.current.delete(pointerId);
    syncHold();
  };

  const handleZoneDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pausedRef.current) return;
    if (e.target instanceof HTMLElement && e.target.closest('button')) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
    const player: 1 | 2 = mode === 'local_2p' && ny < 0.5 ? 2 : 1;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setTouchKick(e.pointerId, player, true);
  };

  const handleZoneUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!touchMapRef.current.has(e.pointerId)) return;
    setTouchKick(e.pointerId, 1, false);
  };

  return (
    <div
      ref={wrapRef}
      onPointerDown={handleZoneDown}
      onPointerUp={handleZoneUp}
      onPointerCancel={handleZoneUp}
      className="relative w-full h-full overflow-hidden select-none touch-none bg-[#89E1F5]"
    >
      <canvas ref={canvasRef} className="block w-full h-full" />

      <button
        type="button"
        onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); e.currentTarget.setPointerCapture?.(e.pointerId); setTouchKick(e.pointerId, 1, true); }}
        onPointerUp={(e) => setTouchKick(e.pointerId, 1, false)}
        onPointerCancel={(e) => setTouchKick(e.pointerId, 1, false)}
        className={`absolute bottom-3 left-3 sm:bottom-5 sm:left-5 w-24 h-24 rounded-full bg-[#1DA1E8]/92 border-[4.5px] border-[#232A32] shadow-[0_5px_0_#232A32] font-display font-bold text-base text-white cursor-pointer z-20 ${
          p1Down ? 'translate-y-1 brightness-110' : ''
        }`}
      >
        KICK
      </button>

      {mode === 'local_2p' && (
        <button
          type="button"
          onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); e.currentTarget.setPointerCapture?.(e.pointerId); setTouchKick(e.pointerId, 2, true); }}
          onPointerUp={(e) => setTouchKick(e.pointerId, 2, false)}
          onPointerCancel={(e) => setTouchKick(e.pointerId, 2, false)}
          className={`absolute top-3 right-3 sm:top-5 sm:right-5 w-24 h-24 rounded-full bg-[#F25041]/92 border-[4.5px] border-[#232A32] shadow-[0_5px_0_#232A32] font-display font-bold text-base text-white cursor-pointer z-20 ${
            flipTopPlayer ? 'rotate-180 ' : ''
          }${p2Down ? 'translate-y-1 brightness-110' : ''}`}
        >
          KICK
        </button>
      )}
    </div>
  );
};
