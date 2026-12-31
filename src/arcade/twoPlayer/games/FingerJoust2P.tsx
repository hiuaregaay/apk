import React, { useEffect, useRef } from 'react';
import { TwoPlayerGameProps } from '../TwoPlayerProps';

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export const FingerJoust2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  paused = false,
  onScoreChange,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strikeRef = useRef<(player: 1 | 2) => void>(() => {});
  const pausedRef = useRef(Boolean(paused));
  pausedRef.current = Boolean(paused);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 440;
    const H = 620;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    const WIN_BOUTS = 3;
    const LIMIT_OFFSET = 148;

    let offset = 0;
    let vel = 0;
    let p1Wins = 0;
    let p2Wins = 0;
    let p1Impulse = 0;
    let p2Impulse = 0;
    let shake = 0;
    let sparkFlash = 0;
    let boutPause = 0;
    let finished = false;
    let cpuTimer = 0;
    let flagT = 0;
    const sparks: Spark[] = [];

    onScoreChange(0, 0, 'First to 3 Bouts');

    const spawnBurst = (x: number, y: number, color: string, count = 8) => {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 90 + Math.random() * 200;
        sparks.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          life: 0.36 + Math.random() * 0.14,
          maxLife: 0.5,
          color: i % 3 === 0 ? '#FFFFFF' : color,
          size: 4 + Math.random() * 4,
        });
      }
    };

    const doJoust = (player: 1 | 2) => {
      if (pausedRef.current || finished || boutPause > 0) return;
      const midY = H / 2 - offset;
      if (player === 1) {
        vel += 145;
        p1Impulse = 1;
        spawnBurst(W / 2 - 22, midY - 6, '#FACC15', 6);
        spawnBurst(W / 2 - 22, midY + 86, '#FDE68A', 3); // dust puff behind hooves
      } else {
        vel -= 145;
        p2Impulse = 1;
        spawnBurst(W / 2 + 22, midY + 6, '#FACC15', 6);
        spawnBurst(W / 2 + 22, midY - 86, '#FDE68A', 3);
      }
      shake = 5.5;
      sparkFlash = 1;
      audio.playHit();
    };

    strikeRef.current = doJoust;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'Space' || e.code === 'KeyW' || e.code === 'KeyS') {
        e.preventDefault();
        doJoust(1);
      } else if (mode === 'local_2p' && (e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'Enter')) {
        e.preventDefault();
        doJoust(2);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    let last = performance.now();
    let raf = 0;

    // Helper: glossy 3D-shaded jousting knight with spiral striped lance, crest shield, cape & gleaming visor
    const drawKnight = (
      x: number,
      y: number,
      color: string,
      light: string,
      dark: string,
      pointingUp: boolean,
      pulse: number,
      now: number,
    ) => {
      ctx.save();
      ctx.translate(x, y);
      if (!pointingUp) ctx.rotate(Math.PI);

      const lunge = pulse * 14;
      ctx.translate(0, -lunge);

      // Soft contact shadow
      const shg = ctx.createRadialGradient(0, 12, 8, 0, 12, 42);
      shg.addColorStop(0, 'rgba(69, 26, 3, 0.42)');
      shg.addColorStop(1, 'rgba(69, 26, 3, 0)');
      ctx.fillStyle = shg;
      ctx.beginPath();
      ctx.ellipse(0, 12, 42, 24, 0, 0, Math.PI * 2);
      ctx.fill();

      // Billowing cape tail behind armor
      const capeWave = Math.sin(now * 0.012 + (pointingUp ? 0 : 2)) * 8;
      ctx.fillStyle = dark;
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-18, 22);
      ctx.quadraticCurveTo(-22 + capeWave, 46, -8 + capeWave * 1.2, 58);
      ctx.lineTo(14 + capeWave * 0.8, 52);
      ctx.lineTo(18, 22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Striped spiral fluted jousting lance
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-8, -18);
      ctx.lineTo(0, -88);
      ctx.lineTo(8, -18);
      ctx.closePath();
      ctx.save();
      ctx.clip();
      const lg = ctx.createLinearGradient(-8, 0, 8, 0);
      lg.addColorStop(0, '#94A3B8');
      lg.addColorStop(0.45, '#FFFFFF');
      lg.addColorStop(1, '#475569');
      ctx.fillStyle = lg;
      ctx.fillRect(-10, -90, 20, 74);

      // Diagonal team candy-stripes on lance
      ctx.fillStyle = color;
      for (let sy = -80; sy < -15; sy += 16) {
        ctx.beginPath();
        ctx.moveTo(-10, sy);
        ctx.lineTo(10, sy + 7);
        ctx.lineTo(10, sy + 13);
        ctx.lineTo(-10, sy + 6);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 3.2;
      ctx.stroke();
      ctx.restore();

      // Gold vamplate lance guard cone
      const gg = ctx.createLinearGradient(-14, -18, 14, -18);
      gg.addColorStop(0, '#B45309');
      gg.addColorStop(0.45, '#FEF08A');
      gg.addColorStop(1, '#D97706');
      ctx.fillStyle = gg;
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -18, 13.5, Math.PI, 0, true);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Off-hand kite crest shield
      ctx.save();
      ctx.translate(-26, -6);
      ctx.rotate(-0.18);
      ctx.fillStyle = dark;
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-11, -16, 22, 32, [6, 6, 12, 12]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-2.5, -12, 5, 22);
      ctx.fillRect(-8, -4, 16, 5);
      ctx.restore();

      // Shaded armored torso / barding
      const ag = ctx.createRadialGradient(-10, -2, 6, 0, 8, 36);
      ag.addColorStop(0, light);
      ag.addColorStop(0.55, color);
      ag.addColorStop(1, dark);
      ctx.fillStyle = ag;
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.roundRect(-28, -14, 56, 46, 22);
      ctx.fill();
      ctx.stroke();

      // Chrome shoulder pauldrons with specular dots
      for (const side of [-1, 1]) {
        const pg = ctx.createRadialGradient(side * 20 - 3, 1, 1, side * 20, 4, 13);
        pg.addColorStop(0, '#FFFFFF');
        pg.addColorStop(0.55, '#CBD5E1');
        pg.addColorStop(1, '#475569');
        ctx.fillStyle = pg;
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(side * 21, 4, 11.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Glossy steel knight helmet
      const hg = ctx.createRadialGradient(-5, 3, 2, 0, 8, 18);
      hg.addColorStop(0, '#FFFFFF');
      hg.addColorStop(0.6, '#E2E8F0');
      hg.addColorStop(1, '#64748B');
      ctx.fillStyle = hg;
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.arc(0, 8, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Helmet visor slit + subtle metallic gleam
      ctx.fillStyle = '#111111';
      ctx.beginPath();
      ctx.roundRect(-11, -1, 22, 6.5, 2.5);
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-2, -1, 4, 12);

      // Specular dome highlight
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.ellipse(-6, 0, 5, 2.8, -0.5, 0, Math.PI * 2);
      ctx.fill();

      // Royal fluttering plume crest
      ctx.fillStyle = color;
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.ellipse(capeWave * 0.25, 26, 7.5, 14, capeWave * 0.02, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    };

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.035, (now - last) / 1000);
      last = now;
      if (!pausedRef.current) {
        flagT += dt * 4.5;

        if (boutPause > 0) {
          boutPause -= dt;
          if (boutPause <= 0 && !finished) {
            offset = 0;
            vel = 0;
          }
        } else if (!finished) {
          if (mode === 'vs_cpu') {
            cpuTimer -= dt;
            if (cpuTimer <= 0) {
              doJoust(2);
              cpuTimer = 0.14 + Math.random() * 0.11;
            }
          }

          offset += vel * dt;
          vel *= 1 - 6.2 * dt;
          offset = Math.max(-LIMIT_OFFSET - 12, Math.min(LIMIT_OFFSET + 12, offset));

          if (offset >= LIMIT_OFFSET) {
            p1Wins += 1;
            audio.playGoal();
            spawnBurst(W / 2, H / 2 - LIMIT_OFFSET, '#38BDF8', 24);
            onScoreChange(p1Wins, p2Wins, 'Blue Knight Scores!');
            if (p1Wins >= WIN_BOUTS) {
              finished = true;
              audio.playVictory();
              onGameOver(1, 'Blue (P1) Wins the Joust!', p1Wins, p2Wins);
            } else {
              boutPause = 1.0;
            }
          } else if (offset <= -LIMIT_OFFSET) {
            p2Wins += 1;
            audio.playGoal();
            spawnBurst(W / 2, H / 2 + LIMIT_OFFSET, '#FB7185', 24);
            onScoreChange(p1Wins, p2Wins, mode === 'vs_cpu' ? 'CPU Scores!' : 'Red Knight Scores!');
            if (p2Wins >= WIN_BOUTS) {
              finished = true;
              audio.playVictory();
              onGameOver(
                2,
                mode === 'vs_cpu' ? 'CPU Wins the Joust!' : 'Red (P2) Wins the Joust!',
                p1Wins,
                p2Wins,
              );
            } else {
              boutPause = 1.0;
            }
          }
        }
      }

      p1Impulse = Math.max(0, p1Impulse - dt * 6);
      p2Impulse = Math.max(0, p2Impulse - dt * 6);
      shake = Math.max(0, shake - dt * 28);
      sparkFlash = Math.max(0, sparkFlash - dt * 5);

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= 0.92;
        s.vy *= 0.92;
        s.life -= dt;
        if (s.life <= 0) sparks.splice(i, 1);
      }

      // ==================== RENDER CASTLE TOURNAMENT ARENA ====================
      ctx.save();
      ctx.scale(dpr, dpr);
      if (shake > 0) {
        ctx.translate((Math.random() - 0.5) * shake * 2, (Math.random() - 0.5) * shake * 2);
      }

      // Lush mowed meadow grass sides
      for (let y = 0; y < H; y += 52) {
        ctx.fillStyle = (y / 52) % 2 === 0 ? '#22C55E' : '#16A34A';
        ctx.fillRect(0, y, W, 53);
      }

      // Warm royal sunlit sandy jousting lane with wood rail borders
      const sandGrad = ctx.createLinearGradient(88, 0, W - 88, 0);
      sandGrad.addColorStop(0, '#F59E0B');
      sandGrad.addColorStop(0.14, '#FDE68A');
      sandGrad.addColorStop(0.5, '#FEF3C7');
      sandGrad.addColorStop(0.86, '#FDE68A');
      sandGrad.addColorStop(1, '#F59E0B');
      ctx.fillStyle = sandGrad;
      ctx.fillRect(88, 0, W - 176, H);

      // Subtle pebbled sand texture speckles
      ctx.fillStyle = 'rgba(180, 83, 9, 0.16)';
      for (let i = 0; i < 160; i++) {
        const px = 94 + ((i * 53) % (W - 188));
        const py = (i * 89) % H;
        ctx.fillRect(px, py, 3, 2);
      }

      // Heavy timber side rails
      for (const rx of [78, W - 92]) {
        ctx.fillStyle = '#92400E';
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 3.5;
        ctx.fillRect(rx, -4, 14, H + 8);
        ctx.strokeRect(rx, -4, 14, H + 8);
      }

      // Center clash emblem circle & chalk line
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(92, H / 2);
      ctx.lineTo(W - 92, H / 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, 46, 0, Math.PI * 2);
      ctx.stroke();

      // Royal Red & Blue end-zone goal carpets
      const rg = ctx.createLinearGradient(0, H / 2 - LIMIT_OFFSET - 42, 0, H / 2 - LIMIT_OFFSET);
      rg.addColorStop(0, '#991B1B');
      rg.addColorStop(1, '#EF4444');
      ctx.fillStyle = rg;
      ctx.fillRect(92, H / 2 - LIMIT_OFFSET - 42, W - 184, 42);
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(92, H / 2 - LIMIT_OFFSET);
      ctx.lineTo(W - 92, H / 2 - LIMIT_OFFSET);
      ctx.stroke();

      const bg = ctx.createLinearGradient(0, H / 2 + LIMIT_OFFSET, 0, H / 2 + LIMIT_OFFSET + 42);
      bg.addColorStop(0, '#0EA5E9');
      bg.addColorStop(1, '#0369A1');
      ctx.fillStyle = bg;
      ctx.fillRect(92, H / 2 + LIMIT_OFFSET, W - 184, 42);
      ctx.beginPath();
      ctx.moveTo(92, H / 2 + LIMIT_OFFSET);
      ctx.lineTo(W - 92, H / 2 + LIMIT_OFFSET);
      ctx.stroke();

      // Fluttering tournament pennant flags along both rails
      for (let i = 0; i < 6; i++) {
        const fy = 60 + i * 96;
        const sway = Math.sin(flagT + i) * 5;
        for (const side of [-1, 1]) {
          const fx = side === -1 ? 68 : W - 68;
          ctx.fillStyle = i % 2 === 0 ? '#EF4444' : '#0EA5E9';
          ctx.strokeStyle = '#111111';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(fx, fy - 12);
          ctx.lineTo(fx + side * 26, fy + sway);
          ctx.lineTo(fx, fy + 12);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#FACC15';
          ctx.beginPath();
          ctx.arc(fx, fy, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      // Draw Knights locked in lance clash!
      const clashY = H / 2 - offset;
      drawKnight(W / 2 - 22, clashY + 74, '#0EA5E9', '#7DD3FC', '#0369A1', true, p1Impulse, now);
      drawKnight(W / 2 + 22, clashY - 74, '#EF4444', '#FCA5A5', '#991B1B', false, p2Impulse, now);

      // Center Clash Star Flash + Shockwave ring
      if (sparkFlash > 0.05) {
        ctx.save();
        ctx.translate(W / 2, clashY);
        ctx.strokeStyle = `rgba(255,255,255,${sparkFlash * 0.8})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, 22 + (1 - sparkFlash) * 42, 0, Math.PI * 2);
        ctx.stroke();

        ctx.scale(0.8 + sparkFlash * 0.7, 0.8 + sparkFlash * 0.7);
        ctx.fillStyle = '#FACC15';
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const r = i % 2 === 0 ? 30 : 13;
          const a = (i * Math.PI) / 5;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Sparks & dust puffs
      for (const s of sparks) {
        const a = Math.max(0, s.life / s.maxLife);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = s.color;
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * a, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Glossy Score Gems on sidelines
      for (let i = 0; i < WIN_BOUTS; i++) {
        ctx.fillStyle = i < p1Wins ? '#F5B422' : '#EAF2FA';
        ctx.strokeStyle = '#232A32';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(36, H - 150 - i * 32, 10.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = i < p2Wins ? '#F5B422' : '#EAF2FA';
        ctx.beginPath();
        ctx.arc(W - 36, 150 + i * 32, 10.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      ctx.restore();

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mode, flipTopPlayer, audio, roundKey, onScoreChange, onGameOver]);

  return (
    <div className="relative w-full h-full flex items-center justify-center">
      <div className="relative max-w-full max-h-full aspect-[440/620] rounded-[28px] border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] overflow-hidden">
        <canvas ref={canvasRef} className="w-full h-full block touch-none" />

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            if (mode !== 'vs_cpu') strikeRef.current(2);
          }}
          disabled={mode === 'vs_cpu'}
          className={`absolute top-2.5 left-1/2 -translate-x-1/2 w-[78%] h-14 rounded-2xl border-[3.5px] border-zinc-950 bg-[#FF3B30] hover:bg-rose-500 active:scale-95 text-white font-display font-bold text-lg shadow-[0_4px_0_#111111] cursor-pointer transition-transform disabled:opacity-90 ${
            flipTopPlayer && mode === 'local_2p' ? 'rotate-180' : ''
          }`}
        >
          {mode === 'vs_cpu' ? 'CPU KNIGHT' : 'P2 · TAP TO JOUST!'}
        </button>

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            strikeRef.current(1);
          }}
          className="absolute bottom-2.5 left-1/2 -translate-x-1/2 w-[78%] h-14 rounded-2xl border-[3.5px] border-zinc-950 bg-[#29B6F6] hover:bg-sky-300 active:scale-95 text-zinc-950 font-display font-bold text-lg shadow-[0_4px_0_#111111] cursor-pointer transition-transform"
        >
          P1 · TAP TO JOUST!
        </button>
      </div>
    </div>
  );
};
