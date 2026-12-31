import React, { useEffect, useRef } from 'react';
import { TwoPlayerGameProps } from '../TwoPlayerProps';

interface DustPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  col: string;
  life: number;
  maxLife: number;
}

export const TugOfWar2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  paused = false,
  playerCount = 2,
  teamMode = false,
  onScoreChange,
  onGameOver,
}) => {
  const is4P = playerCount === 4;
  const is3P = playerCount === 3;
  const isMulti = playerCount > 2;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pullRef = useRef<(player: 1 | 2 | 3 | 4) => void>(() => {});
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

    const WIN_ROUNDS = 2;
    const THRESHOLD = 148;

    let ropeOffset = 0;
    let ropeVel = 0;
    let s1 = 0;
    let s2 = 0;
    let p1Pulse = 0;
    let p2Pulse = 0;
    let shake = 0;
    let roundPause = 0;
    let finished = false;
    let cpuTimer = 0;
    const puffs: DustPuff[] = [];

    onScoreChange(0, 0, 'Best of 3');

    const spawnPullFX = (x: number, y: number, isP1: boolean) => {
      // Sweat droplets & kicked-up dirt puffs
      for (let i = 0; i < 4; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 65 + Math.random() * 140;
        puffs.push({
          x: x + (Math.random() - 0.5) * 28,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          r: 4 + Math.random() * 4,
          col: i % 2 === 0 ? '#7DD3FC' : '#FEF3C7',
          life: 0.3 + Math.random() * 0.14,
          maxLife: 0.44,
        });
      }
      // Dirt puff behind boots
      puffs.push({
        x: x + (Math.random() - 0.5) * 32,
        y: y + (isP1 ? 26 : -26),
        vx: (Math.random() - 0.5) * 40,
        vy: isP1 ? 50 : -50,
        r: 9 + Math.random() * 5,
        col: 'rgba(217, 249, 157, 0.85)',
        life: 0.38,
        maxLife: 0.38,
      });
    };

    const doPull = (player: 1 | 2 | 3 | 4) => {
      if (pausedRef.current || finished || roundPause > 0) return;
      // Team Blue (bottom): P1 (1) & P3 (3) | Team Red (top): P2 (2) & P4 (4)
      const isBottom = player === 1 || player === 3;
      const pullPower = isMulti ? (is3P && player === 2 ? 156 : 86) : 126;
      if (isBottom) {
        ropeVel += pullPower;
        p1Pulse = 1;
        spawnPullFX(isMulti ? (player === 1 ? W * 0.36 : W * 0.64) : W / 2, H - 110 + ropeOffset, true);
      } else {
        ropeVel -= pullPower;
        p2Pulse = 1;
        spawnPullFX(is4P ? (player === 4 ? W * 0.36 : W * 0.64) : W / 2, 110 + ropeOffset, false);
      }
      shake = Math.min(0.65, shake + 0.14);
      audio.playRopeGrunt(isBottom ? 1 : 2);
    };

    pullRef.current = doPull;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'Space' || e.code === 'KeyW' || e.code === 'KeyS') {
        e.preventDefault();
        doPull(1);
      } else if (isMulti && (e.code === 'KeyI' || e.code === 'KeyK')) {
        e.preventDefault();
        doPull(3);
      } else if (is4P && (e.code === 'KeyT' || e.code === 'KeyG')) {
        e.preventDefault();
        doPull(4);
      } else if (mode === 'local_2p' && (e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'Enter')) {
        e.preventDefault();
        doPull(2);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    let last = performance.now();
    let raf = 0;

    // Helper: draw expressive comic tug-of-war athlete with jersey stripes, straining face & muscular gripping arms
    const drawComicTugger = (
      x: number,
      y: number,
      col: string,
      light: string,
      dark: string,
      isTop: boolean,
      pulse: number,
      now: number,
    ) => {
      const pullShift = isTop ? -pulse * 9 : pulse * 9;
      ctx.save();
      ctx.translate(x, y + pullShift);

      // Soft contact shadow
      const shg = ctx.createRadialGradient(0, isTop ? -10 : 10, 6, 0, isTop ? -10 : 10, 42);
      shg.addColorStop(0, 'rgba(6, 78, 59, 0.45)');
      shg.addColorStop(1, 'rgba(6, 78, 59, 0)');
      ctx.fillStyle = shg;
      ctx.beginPath();
      ctx.ellipse(0, isTop ? -10 : 10, 42, 20, 0, 0, Math.PI * 2);
      ctx.fill();

      // Braced leather boots
      ctx.fillStyle = '#78350F';
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 3.5;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(side * 19, isTop ? 12 : -12, 11, 8, side * 0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Billowing bandana / scarf tails
      const sway = Math.sin(now * 0.015) * 6 + pulse * 8;
      ctx.fillStyle = isTop ? '#FACC15' : '#FFFFFF';
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(14, isTop ? -22 : 22);
      ctx.lineTo(38 + sway, isTop ? -36 : 36);
      ctx.lineTo(26 + sway * 0.5, isTop ? -14 : 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Muscular arms gripping the braided rope forward
      for (const side of [-1, 1]) {
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 15;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(side * 22, isTop ? -8 : 8);
        ctx.lineTo(side * 9, isTop ? 20 : -20);
        ctx.stroke();

        ctx.strokeStyle = '#FDBA74';
        ctx.lineWidth = 9;
        ctx.stroke();
      }

      // Gripping fists right on top of the rope
      ctx.fillStyle = '#FED7AA';
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(-2, isTop ? 21 : -21, 9, 0, Math.PI * 2);
      ctx.arc(2, isTop ? 14 : -14, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Shaded Jersey Torso with athletic chest stripe
      const jg = ctx.createRadialGradient(-8, -4, 4, 0, 0, 32);
      jg.addColorStop(0, light);
      jg.addColorStop(0.55, col);
      jg.addColorStop(1, dark);
      ctx.fillStyle = jg;
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.roundRect(-27, isTop ? -24 : -18, 54, 42, 20);
      ctx.fill();
      ctx.stroke();

      // White athletic jersey stripe
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(-20, isTop ? -8 : 2, 40, 6);

      // Head tilted dynamically with pulling strain
      const headY = isTop ? -28 : 28;
      const hg = ctx.createRadialGradient(-5, headY - 5, 2, 0, headY, 21);
      hg.addColorStop(0, '#FFEDD5');
      hg.addColorStop(0.65, '#FDBA74');
      hg.addColorStop(1, '#EA580C');
      ctx.fillStyle = hg;
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.arc(0, headY, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Spiky hair + team sweatband
      ctx.fillStyle = '#18181B';
      ctx.beginPath();
      ctx.arc(0, headY, 18.8, isTop ? Math.PI : 0, isTop ? 0 : Math.PI);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = isTop ? '#FACC15' : '#FFFFFF';
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-18.5, headY + (isTop ? -4 : -2), 37, 6.5, 3);
      ctx.fill();
      ctx.stroke();

      // Fierce determined eyes & brows
      const eyeY = isTop ? headY + 6 : headY - 6;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-6.5, eyeY, 3.8, 0, Math.PI * 2);
      ctx.arc(6.5, eyeY, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#111111';
      ctx.beginPath();
      ctx.arc(-6.5, eyeY + (isTop ? 1 : -1), 1.9, 0, Math.PI * 2);
      ctx.arc(6.5, eyeY + (isTop ? 1 : -1), 1.9, 0, Math.PI * 2);
      ctx.fill();

      // Straining grimace mouth when pulling hard
      if (pulse > 0.2) {
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-6, headY + (isTop ? 11 : -15), 12, 5, 2.5);
        ctx.fill();
        ctx.stroke();
      }

      ctx.restore();
    };

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.032, Math.max(0.004, (now - last) / 1000));
      last = now;

      p1Pulse = Math.max(0, p1Pulse - dt * 5.5);
      p2Pulse = Math.max(0, p2Pulse - dt * 5.5);
      shake = Math.max(0, shake - dt * 4);

      if (!finished && !pausedRef.current) {
        if (roundPause > 0) {
          roundPause -= dt;
          if (roundPause <= 0) {
            ropeOffset = 0;
            ropeVel = 0;
          }
        } else {
          if (mode === 'vs_cpu') {
            cpuTimer -= dt;
            if (cpuTimer <= 0) {
              cpuTimer = 0.14 + Math.random() * 0.08;
              doPull(2);
            }
          }

          ropeOffset += ropeVel * dt;
          ropeVel *= Math.pow(0.84, dt * 60);

          if (ropeOffset >= THRESHOLD) {
            s1 += 1;
            shake = 0.9;
            audio.playGoal();
            onScoreChange(s1, s2, teamMode || is4P ? 'Team Blue vs Team Red' : 'Best of 3');
            if (s1 >= WIN_ROUNDS) {
              finished = true;
              const winMsg = is4P ? 'Team Blue (P1+P3) Wins!' : is3P ? 'P1+P3 Team Wins!' : 'Blue Wins Tug of War!';
              onGameOver(1, winMsg, s1, s2);
            } else {
              roundPause = 1.0;
            }
          } else if (ropeOffset <= -THRESHOLD) {
            s2 += 1;
            shake = 0.9;
            audio.playGoal();
            onScoreChange(s1, s2, teamMode || is4P ? 'Team Blue vs Team Red' : 'Best of 3');
            if (s2 >= WIN_ROUNDS) {
              finished = true;
              const winMsg = is4P
                ? 'Team Red (P2+P4) Wins!'
                : is3P
                  ? 'P2 Red Solo Anchor Wins!'
                  : mode === 'vs_cpu'
                    ? 'CPU Wins Tug of War!'
                    : 'Red Wins Tug of War!';
              onGameOver(2, winMsg, s1, s2);
            } else {
              roundPause = 1.0;
            }
          }
        }
      }

      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.92;
        p.vy *= 0.92;
        p.life -= dt;
        if (p.life <= 0) puffs.splice(i, 1);
      }

      // ==================== RENDER SUNLIT TOURNAMENT TUG FIELD ====================
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const sx = shake > 0 ? (Math.random() - 0.5) * shake * 6 : 0;
      const sy = shake > 0 ? (Math.random() - 0.5) * shake * 6 : 0;
      ctx.save();
      ctx.translate(sx, sy);

      // Alternating mowed emerald grass stripes
      for (let i = 0; i < 10; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#10B981' : '#059669';
        ctx.fillRect(0, (i * H) / 10, W, H / 10 + 1);
      }

      // Radial sunlight glow vignette
      const sun = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, H * 0.65);
      sun.addColorStop(0, 'rgba(255,255,220,0.16)');
      sun.addColorStop(1, 'rgba(6, 78, 59, 0.35)');
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, W, H);

      // Sideline dashed white markings & colorful tournament pennants
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.moveTo(22, 0);
      ctx.lineTo(22, H);
      ctx.moveTo(W - 22, 0);
      ctx.lineTo(W - 22, H);
      ctx.stroke();
      ctx.setLineDash([]);

      for (let i = 0; i < 7; i++) {
        const py = 50 + i * 82;
        for (const side of [-1, 1]) {
          const fx = side === -1 ? 22 : W - 22;
          ctx.fillStyle = i % 2 === 0 ? '#FACC15' : side === -1 ? '#38BDF8' : '#FB7185';
          ctx.strokeStyle = '#111111';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(fx, py - 9);
          ctx.lineTo(fx + side * -18, py + Math.sin(now * 0.008 + i) * 3);
          ctx.lineTo(fx, py + 9);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }

      // Center textured sandy/stone arena zone + red/blue victory thresholds
      const roadGrad = ctx.createLinearGradient(0, H / 2 - 64, 0, H / 2 + 64);
      roadGrad.addColorStop(0, '#D4B98C');
      roadGrad.addColorStop(0.5, '#EAD5B0');
      roadGrad.addColorStop(1, '#D4B98C');
      ctx.fillStyle = roadGrad;
      ctx.fillRect(0, H / 2 - 60, W, 120);

      // Red & Blue win border stripes with crisp charcoal ink
      ctx.fillStyle = '#F25041';
      ctx.fillRect(0, H / 2 - 67, W, 8);
      ctx.fillStyle = '#1DA1E8';
      ctx.fillRect(0, H / 2 + 59, W, 8);
      ctx.fillStyle = '#232A32';
      ctx.fillRect(0, H / 2 - 68, W, 3);
      ctx.fillRect(0, H / 2 + 66, W, 3);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, H / 2 - 2.5, W, 5);

      // Braided 3D hemp rope with contact shadow & twisted strand highlight
      const rTop = 104 + ropeOffset;
      const rBot = H - 104 + ropeOffset;

      ctx.lineCap = 'round';
      // Shadow
      ctx.strokeStyle = 'rgba(0,0,0,0.28)';
      ctx.lineWidth = 24;
      ctx.beginPath();
      ctx.moveTo(W / 2 + 4, rTop + 5);
      ctx.lineTo(W / 2 + 4, rBot + 5);
      ctx.stroke();

      // Thick comic ink outline
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 23;
      ctx.beginPath();
      ctx.moveTo(W / 2, rTop);
      ctx.lineTo(W / 2, rBot);
      ctx.stroke();

      // Rope core
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 15;
      ctx.beginPath();
      ctx.moveTo(W / 2, rTop);
      ctx.lineTo(W / 2, rBot);
      ctx.stroke();

      // Twisted rope bright highlight strands
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 7;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.moveTo(W / 2 - 2, rTop);
      ctx.lineTo(W / 2 - 2, rBot);
      ctx.stroke();
      ctx.setLineDash([]);

      // Tied crimson center flag ribbon + jagged yellow tension starburst
      const ky = H / 2 + ropeOffset;
      ctx.fillStyle = '#EF4444';
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(W / 2, ky - 8);
      ctx.lineTo(W / 2 + 48, ky - 2);
      ctx.lineTo(W / 2 + 36, ky + 6);
      ctx.lineTo(W / 2 + 48, ky + 14);
      ctx.lineTo(W / 2, ky + 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      const starPulse = 1 + (p1Pulse + p2Pulse) * 0.14;
      ctx.save();
      ctx.translate(W / 2, ky);
      ctx.scale(starPulse, starPulse);
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const r = i % 2 === 0 ? 28 : 13;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Expressive Comic Tuggers (1v1, 2v1 for 3P, or 2v2 Teams for 4P!)
      if (is4P) {
        drawComicTugger(W / 2 - 42, rTop - 8, '#FBBF24', '#FEF08A', '#B45309', true, p2Pulse, now);
        drawComicTugger(W / 2 + 42, rTop + 14, '#EF4444', '#FCA5A5', '#991B1B', true, p2Pulse, now);
        drawComicTugger(W / 2 - 42, rBot - 14, '#0EA5E9', '#7DD3FC', '#0369A1', false, p1Pulse, now);
        drawComicTugger(W / 2 + 42, rBot + 8, '#10B981', '#6EE7B7', '#047857', false, p1Pulse, now);
      } else if (is3P) {
        drawComicTugger(W / 2, rTop - 6, '#EF4444', '#FCA5A5', '#991B1B', true, p2Pulse, now);
        drawComicTugger(W / 2 - 40, rBot - 12, '#0EA5E9', '#7DD3FC', '#0369A1', false, p1Pulse, now);
        drawComicTugger(W / 2 + 40, rBot + 8, '#10B981', '#6EE7B7', '#047857', false, p1Pulse, now);
      } else {
        drawComicTugger(W / 2, rTop - 6, '#EF4444', '#FCA5A5', '#991B1B', true, p2Pulse, now);
        drawComicTugger(W / 2, rBot + 6, '#0EA5E9', '#7DD3FC', '#0369A1', false, p1Pulse, now);
      }

      // Sweat droplets & dust puffs
      for (const p of puffs) {
        const a = Math.max(0, p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = p.col;
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (0.6 + a * 0.5), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mode, roundKey, playerCount, teamMode, isMulti, is3P, is4P, audio, onScoreChange, onGameOver]);

  return (
    <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-2">
      {(mode === 'local_2p' || isMulti) && (
        is4P ? (
          <div className={`w-full max-w-[460px] grid grid-cols-2 gap-2 ${flipTopPlayer ? 'rotate-180' : ''}`}>
            {(flipTopPlayer ? ([2, 4] as const) : ([4, 2] as const)).map((pid) =>
              pid === 4 ? (
                <button
                  key={pid}
                  onPointerDown={() => pullRef.current(4)}
                  className="py-3 sm:py-3.5 rounded-2xl bg-[#FBBF24] hover:bg-amber-300 text-zinc-950 font-display font-bold text-sm sm:text-base border-[3px] border-zinc-950 shadow-[0_4px_0_#111] active:translate-y-1 cursor-pointer touch-manipulation"
                >
                  P4 PULL! (RED TEAM)
                </button>
              ) : (
                <button
                  key={pid}
                  onPointerDown={() => pullRef.current(2)}
                  className="py-3 sm:py-3.5 rounded-2xl bg-[#FF3B30] hover:bg-rose-500 text-white font-display font-bold text-sm sm:text-base border-[3px] border-zinc-950 shadow-[0_4px_0_#111] active:translate-y-1 cursor-pointer touch-manipulation"
                >
                  P2 PULL! (RED TEAM)
                </button>
              ),
            )}
          </div>
        ) : (
          <button
            onPointerDown={() => pullRef.current(2)}
            className={`w-full max-w-[420px] py-3.5 sm:py-4 rounded-2xl bg-[#FF3B30] hover:bg-rose-500 text-white font-display font-bold text-lg sm:text-xl border-[3px] border-zinc-950 shadow-[0_5px_0_#111111] active:translate-y-1 active:shadow-[0_1px_0_#111111] cursor-pointer touch-manipulation ${
              flipTopPlayer ? 'rotate-180' : ''
            }`}
          >
            {is3P ? 'P2 SOLO ANCHOR · PULL! (1.8x)' : 'TAP FAST TO PULL! (RED)'}
          </button>
        )
      )}

      <div className="flex-1 min-h-0 aspect-[440/600] max-w-full rounded-3xl border-[4px] border-zinc-950 shadow-[0_7px_0_#111111] overflow-hidden bg-emerald-600">
        <canvas ref={canvasRef} className="w-full h-full block" />
      </div>

      {isMulti ? (
        <div className="w-full max-w-[460px] grid grid-cols-2 gap-2">
          <button
            onPointerDown={() => pullRef.current(1)}
            className="py-3 sm:py-3.5 rounded-2xl bg-[#29B6F6] hover:bg-sky-300 text-zinc-950 font-display font-bold text-sm sm:text-base border-[3px] border-zinc-950 shadow-[0_4px_0_#111] active:translate-y-1 cursor-pointer touch-manipulation"
          >
            P1 PULL! (BLUE TEAM)
          </button>
          <button
            onPointerDown={() => pullRef.current(3)}
            className="py-3 sm:py-3.5 rounded-2xl bg-[#34D399] hover:bg-emerald-300 text-zinc-950 font-display font-bold text-sm sm:text-base border-[3px] border-zinc-950 shadow-[0_4px_0_#111] active:translate-y-1 cursor-pointer touch-manipulation"
          >
            P3 PULL! (BLUE TEAM)
          </button>
        </div>
      ) : (
        <button
          onPointerDown={() => pullRef.current(1)}
          className="w-full max-w-[420px] py-3.5 sm:py-4 rounded-2xl bg-[#29B6F6] hover:bg-sky-300 text-zinc-950 font-display font-bold text-lg sm:text-xl border-[3px] border-zinc-950 shadow-[0_5px_0_#111111] active:translate-y-1 active:shadow-[0_1px_0_#111111] cursor-pointer touch-manipulation"
        >
          TAP FAST TO PULL! (BLUE)
        </button>
      )}
    </div>
  );
};
