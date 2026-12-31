import React, { useEffect, useRef } from 'react';
import { TwoPlayerGameProps } from '../TwoPlayerProps';

interface Puff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  color: string;
}

export const SumoRing2P: React.FC<TwoPlayerGameProps> = ({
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
  const flipRef = useRef(flipTopPlayer);
  flipRef.current = flipTopPlayer;
  const actionRef = useRef<(player: 1 | 2, cmd: 'left' | 'right' | 'shove') => void>(() => {});

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 440;
    const H = 520;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    const CX = W / 2;
    const CY = H / 2;
    const RING_R = 176;
    const R = 29;
    const WIN_ROUNDS = 3;

    const w1 = { x: CX, y: CY + 74, vx: 0, vy: 0, flash: 0, power: 0, superReady: false };
    const w2 = { x: CX, y: CY - 74, vx: 0, vy: 0, flash: 0, power: 0, superReady: false };
    const puffs: Puff[] = [];
    let shake = 0;
    let clashStar: { x: number; y: number; timer: number } | null = null;
    let ringWave: { x: number; y: number; r: number; color: string; life: number } | null = null;
    let banner: { text: string; color: string; timer: number } | null = null;
    let s1 = 0;
    let s2 = 0;
    let resetTimer = 0;
    let cpuTimer = 0.25;
    let finished = false;

    onScoreChange(0, 0, 'First to 3');

    const spawnPuffs = (x: number, y: number, color: string, count = 6, spd = 110) => {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = spd * (0.4 + Math.random() * 0.7);
        puffs.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 5 + Math.random() * 6, life: 0.42, color });
      }
    };

    const resetRing = () => {
      w1.x = CX;
      w1.y = CY + 74;
      w1.vx = 0;
      w1.vy = 0;
      w1.power = 0;
      w1.superReady = false;
      w2.x = CX;
      w2.y = CY - 74;
      w2.vx = 0;
      w2.vy = 0;
      w2.power = 0;
      w2.superReady = false;
    };

    const doCmd = (player: 1 | 2, cmd: 'left' | 'right' | 'shove') => {
      if (pausedRef.current || finished || resetTimer > 0) return;
      const self = player === 1 ? w1 : w2;
      const enemy = player === 1 ? w2 : w1;
      const dx = enemy.x - self.x;
      const dy = enemy.y - self.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      const nx = dx / d;
      const ny = dy / d;
      const dirSign = player === 2 && flipRef.current && mode === 'local_2p' ? -1 : 1;

      if (cmd === 'left') {
        self.vx += -ny * 185 * dirSign + nx * 40;
        self.vy += nx * 185 * dirSign + ny * 40;
        self.power = Math.min(1, self.power + 0.14);
        spawnPuffs(self.x, self.y + 10, '#E2E8F0', 3, 75);
        audio.playUiClick();
      } else if (cmd === 'right') {
        self.vx += ny * 185 * dirSign + nx * 40;
        self.vy += -nx * 185 * dirSign + ny * 40;
        self.power = Math.min(1, self.power + 0.14);
        spawnPuffs(self.x, self.y + 10, '#E2E8F0', 3, 75);
        audio.playUiClick();
      } else {
        const isSuper = self.power >= 0.99;
        const thrust = isSuper ? 450 : 295;
        self.vx += nx * thrust;
        self.vy += ny * thrust;
        self.flash = isSuper ? 0.34 : 0.18;
        self.power = isSuper ? 0 : Math.min(1, self.power + 0.22);
        self.superReady = self.power >= 0.99;
        if (isSuper) {
          ringWave = { x: self.x, y: self.y, r: R, color: '#FFC107', life: 0.35 };
          shake = 6;
          spawnPuffs(self.x, self.y, '#FFC107', 10, 180);
          audio.playPowerup();
        } else {
          spawnPuffs(self.x, self.y, '#FEF3C7', 5, 110);
          audio.playDash();
        }
      }
    };

    actionRef.current = doCmd;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'KeyA') doCmd(1, 'left');
      if (e.code === 'KeyD') doCmd(1, 'right');
      if (e.code === 'KeyW' || e.code === 'Space') doCmd(1, 'shove');
      if (mode === 'local_2p') {
        if (e.code === 'ArrowLeft') doCmd(2, 'left');
        if (e.code === 'ArrowRight') doCmd(2, 'right');
        if (e.code === 'ArrowDown' || e.code === 'ArrowUp') doCmd(2, 'shove');
      }
    };
    window.addEventListener('keydown', onKeyDown);

    let last = performance.now();
    let raf = 0;

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.032, Math.max(0.004, (now - last) / 1000));
      last = now;

      if (!finished && !pausedRef.current) {
        if (resetTimer > 0) {
          resetTimer -= dt;
          if (resetTimer <= 0) resetRing();
        } else {
          if (mode === 'vs_cpu') {
            cpuTimer -= dt;
            if (cpuTimer <= 0) {
              cpuTimer = 0.17 + Math.random() * 0.12;
              const d = Math.hypot(w2.x - CX, w2.y - CY);
              if (d > RING_R * 0.66) {
                w2.vx += ((CX - w2.x) / d) * 205;
                w2.vy += ((CY - w2.y) / d) * 205;
              } else {
                const r = Math.random();
                doCmd(2, r < 0.64 ? 'shove' : r < 0.82 ? 'left' : 'right');
              }
            }
          }

          for (const w of [w1, w2]) {
            w.flash = Math.max(0, w.flash - dt);
            w.power = Math.min(1, w.power + dt * 0.16);
            w.superReady = w.power >= 0.99;
            w.x += w.vx * dt;
            w.y += w.vy * dt;
            w.vx *= Math.pow(0.89, dt * 60);
            w.vy *= Math.pow(0.89, dt * 60);
          }

          // Sumo Clash Collision with knockback power scaling
          const dx = w2.x - w1.x;
          const dy = w2.y - w1.y;
          const d = Math.hypot(dx, dy);
          if (d < R * 2 && d > 0.001) {
            const nx = dx / d;
            const ny = dy / d;
            const ov = R * 2 - d;
            w1.x -= nx * ov * 0.5;
            w1.y -= ny * ov * 0.5;
            w2.x += nx * ov * 0.5;
            w2.y += ny * ov * 0.5;

            const s1Power = Math.hypot(w1.vx, w1.vy) + (w1.flash > 0 ? 190 : 0);
            const s2Power = Math.hypot(w2.vx, w2.vy) + (w2.flash > 0 ? 190 : 0);
            const diff = s1Power - s2Power;
            w1.vx -= nx * (185 - diff * 0.48);
            w1.vy -= ny * (185 - diff * 0.48);
            w2.vx += nx * (185 + diff * 0.48);
            w2.vy += ny * (185 + diff * 0.48);

            const midX = (w1.x + w2.x) / 2;
            const midY = (w1.y + w2.y) / 2;
            clashStar = { x: midX, y: midY, timer: 0.2 };
            ringWave = { x: midX, y: midY, r: 16, color: '#FFFFFF', life: 0.28 };
            shake = Math.min(11, Math.max(4, Math.abs(diff) * 0.045));
            spawnPuffs(midX, midY, '#FFC107', 8, 180);
            audio.playHit();
          }

          const out1 = Math.hypot(w1.x - CX, w1.y - CY) > RING_R;
          const out2 = Math.hypot(w2.x - CX, w2.y - CY) > RING_R;
          if (out1 || out2) {
            shake = 12;
            if (out2 && !out1) {
              s1 += 1;
              banner = { text: 'BLUE RING OUT!', color: '#29B6F6', timer: 0.85 };
              spawnPuffs(w2.x, w2.y, '#29B6F6', 16, 220);
              audio.playGoal();
            } else if (out1 && !out2) {
              s2 += 1;
              banner = { text: 'RED RING OUT!', color: '#FF3B30', timer: 0.85 };
              spawnPuffs(w1.x, w1.y, '#FF3B30', 16, 220);
              audio.playEliminate();
            } else {
              if (Math.hypot(w1.x - CX, w1.y - CY) < Math.hypot(w2.x - CX, w2.y - CY)) {
                s1 += 1;
                banner = { text: 'BLUE POINT!', color: '#29B6F6', timer: 0.85 };
              } else {
                s2 += 1;
                banner = { text: 'RED POINT!', color: '#FF3B30', timer: 0.85 };
              }
            }
            onScoreChange(s1, s2, 'First to 3');
            if (s1 >= WIN_ROUNDS) {
              finished = true;
              onGameOver(1, 'Blue Wins the Sumo Dohyo!', s1, s2);
            } else if (s2 >= WIN_ROUNDS) {
              finished = true;
              onGameOver(2, mode === 'vs_cpu' ? 'CPU Wins the Sumo Dohyo!' : 'Red Wins the Sumo Dohyo!', s1, s2);
            } else {
              resetTimer = 0.9;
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

      shake = Math.max(0, shake - dt * 32);
      if (clashStar) {
        clashStar.timer -= dt;
        if (clashStar.timer <= 0) clashStar = null;
      }
      if (ringWave) {
        ringWave.life -= dt;
        ringWave.r += dt * 210;
        if (ringWave.life <= 0) ringWave = null;
      }
      if (banner) {
        banner.timer -= dt;
        if (banner.timer <= 0) banner = null;
      }

      // ==================== RENDER ====================
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (shake > 0.2) {
        ctx.translate((Math.random() - 0.5) * shake * 2, (Math.random() - 0.5) * shake * 2);
      }

      // Warm dojo floor background
      const bg = ctx.createRadialGradient(CX, CY, 60, CX, CY, 340);
      bg.addColorStop(0, '#FDE68A');
      bg.addColorStop(1, '#B45309');
      ctx.fillStyle = bg;
      ctx.fillRect(-14, -14, W + 28, H + 28);

      // Subtle dojo tatami planks
      ctx.strokeStyle = 'rgba(120, 53, 15, 0.16)';
      ctx.lineWidth = 2;
      for (let y = 0; y < H; y += 44) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }

      // Corner red dojo pillars
      for (const [px, py] of [
        [24, 24],
        [W - 24, 24],
        [24, H - 24],
        [W - 24, H - 24],
      ]) {
        ctx.fillStyle = '#111111';
        ctx.beginPath();
        ctx.arc(px + 2, py + 4, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#DC2626';
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(px, py, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(px, py, 7, 0, Math.PI * 2);
        ctx.fill();
      }

      // Elevated 3D Dohyo Platform Drop Shadow + Side Wall
      ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
      ctx.beginPath();
      ctx.arc(CX + 4, CY + 14, RING_R + 22, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#78350F';
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(CX, CY + 9, RING_R + 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Main wooden rim
      const rimGrad = ctx.createRadialGradient(CX - 40, CY - 40, 20, CX, CY, RING_R + 20);
      rimGrad.addColorStop(0, '#B45309');
      rimGrad.addColorStop(1, '#78350F');
      ctx.fillStyle = rimGrad;
      ctx.beginPath();
      ctx.arc(CX, CY, RING_R + 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Sand clay inner arena
      const sandGrad = ctx.createRadialGradient(CX - 35, CY - 40, 20, CX, CY, RING_R);
      sandGrad.addColorStop(0, '#FFFBEB');
      sandGrad.addColorStop(0.75, '#FEF3C7');
      sandGrad.addColorStop(1, '#FDE68A');
      ctx.fillStyle = sandGrad;
      ctx.beginPath();
      ctx.arc(CX, CY, RING_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Braided straw rope border (tawara)
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 7;
      ctx.setLineDash([12, 7]);
      ctx.beginPath();
      ctx.arc(CX, CY, RING_R - 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Starting lines (shikiri-sen)
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(CX - 38, CY - 20);
      ctx.lineTo(CX + 38, CY - 20);
      ctx.moveTo(CX - 38, CY + 20);
      ctx.lineTo(CX + 38, CY + 20);
      ctx.stroke();

      // Dust & impact puffs
      for (const p of puffs) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life * 2.2);
        ctx.fillStyle = p.color;
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (0.4 + p.life), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Expanding clash shockwave ring
      if (ringWave) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, ringWave.life * 3);
        ctx.strokeStyle = ringWave.color;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(ringWave.x, ringWave.y, ringWave.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      const drawSumo = (w: typeof w1, col: string, darkCol: string, isTop: boolean) => {
        ctx.save();
        ctx.translate(w.x, w.y);

        // Super charge golden aura ring
        if (w.superReady) {
          ctx.strokeStyle = '#FFC107';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(0, 0, R + 9, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          // Subtle radial charge arc
          ctx.strokeStyle = col;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(0, 0, R + 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * w.power);
          ctx.stroke();
        }

        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath();
        ctx.arc(3, 8, R, 0, Math.PI * 2);
        ctx.fill();

        // 3D glossy sumo torso
        const g = ctx.createRadialGradient(-8, -10, 4, 0, 0, R);
        g.addColorStop(0, w.flash > 0 ? '#FEF08A' : '#FFFFFF');
        g.addColorStop(0.28, w.flash > 0 ? '#FACC15' : col);
        g.addColorStop(1, darkCol);
        ctx.fillStyle = g;
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.arc(0, 0, R, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Sumo belt band (mawashi)
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, R - 5, isTop ? 0.35 : Math.PI + 0.35, isTop ? Math.PI - 0.35 : Math.PI * 2 - 0.35);
        ctx.stroke();

        // Topknot hair bun
        ctx.fillStyle = '#18181B';
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, isTop ? -9 : 9, 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Gloss dot
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.beginPath();
        ctx.arc(-10, -11, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };

      drawSumo(w2, '#FF3B30', '#991B1B', true);
      drawSumo(w1, '#29B6F6', '#0369A1', false);

      // Comic clash starburst
      if (clashStar) {
        ctx.save();
        ctx.translate(clashStar.x, clashStar.y);
        const s = 0.75 + (0.2 - clashStar.timer) * 4;
        ctx.scale(s, s);
        ctx.fillStyle = '#FFC107';
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const rad = i % 2 === 0 ? 24 : 10;
          const a = (i * Math.PI) / 5;
          if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
          else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      if (banner) {
        ctx.save();
        ctx.translate(CX, CY);
        ctx.rotate(-0.05);
        ctx.fillStyle = banner.color;
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.roundRect(-124, -30, 248, 60, 18);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = banner.color === '#29B6F6' ? '#111111' : '#FFFFFF';
        ctx.font = 'bold 28px Fredoka, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(banner.text, 0, 2);
        ctx.restore();
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mode, roundKey, audio, onScoreChange, onGameOver]);

  return (
    <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-2">
      {mode === 'local_2p' && (
        <div
          className={`w-full max-w-[420px] grid grid-cols-3 gap-2 ${
            flipTopPlayer ? 'rotate-180' : ''
          }`}
        >
          <button
            onPointerDown={() => actionRef.current(2, 'left')}
            className="py-3 rounded-2xl bg-white border-[3px] border-zinc-950 shadow-[0_4px_0_#111111] font-display font-bold text-sm active:translate-y-0.5 cursor-pointer"
          >
            ◀ DODGE
          </button>
          <button
            onPointerDown={() => actionRef.current(2, 'shove')}
            className="py-3 rounded-2xl bg-rose-500 text-white border-[3px] border-zinc-950 shadow-[0_4px_0_#111111] font-display font-bold text-base active:translate-y-0.5 cursor-pointer"
          >
            SHOVE!
          </button>
          <button
            onPointerDown={() => actionRef.current(2, 'right')}
            className="py-3 rounded-2xl bg-white border-[3px] border-zinc-950 shadow-[0_4px_0_#111111] font-display font-bold text-sm active:translate-y-0.5 cursor-pointer"
          >
            DODGE ▶
          </button>
        </div>
      )}

      <div className="flex-1 min-h-0 aspect-[440/520] max-w-full rounded-3xl border-[4px] border-zinc-950 shadow-[0_7px_0_#111111] overflow-hidden bg-amber-300">
        <canvas ref={canvasRef} className="w-full h-full block" />
      </div>

      <div className="w-full max-w-[420px] grid grid-cols-3 gap-2">
        <button
          onPointerDown={() => actionRef.current(1, 'left')}
          className="py-3 rounded-2xl bg-white border-[3px] border-zinc-950 shadow-[0_4px_0_#111111] font-display font-bold text-sm active:translate-y-0.5 cursor-pointer"
        >
          ◀ DODGE
        </button>
        <button
          onPointerDown={() => actionRef.current(1, 'shove')}
          className="py-3 rounded-2xl bg-sky-400 text-zinc-950 border-[3px] border-zinc-950 shadow-[0_4px_0_#111111] font-display font-bold text-base active:translate-y-0.5 cursor-pointer"
        >
          SHOVE!
        </button>
        <button
          onPointerDown={() => actionRef.current(1, 'right')}
          className="py-3 rounded-2xl bg-white border-[3px] border-zinc-950 shadow-[0_4px_0_#111111] font-display font-bold text-sm active:translate-y-0.5 cursor-pointer"
        >
          DODGE ▶
        </button>
      </div>
    </div>
  );
};
