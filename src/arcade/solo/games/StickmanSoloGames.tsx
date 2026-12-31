import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import {
  drawIceCreamScoop,
  drawPenguinSpectator,
  drawPineTree,
  drawSkullTile,
  drawSoccerBall,
  drawTopDownStickman,
} from '../../engine/stickman25d';
import { SOLO_GAMES, SoloGameId } from '../soloCatalog';

interface SoloStageProps {
  gameId: SoloGameId;
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
}

export const StickmanSoloStage: React.FC<SoloStageProps> = ({
  gameId,
  muted,
  onToggleMute,
  onExit,
}) => {
  const meta = SOLO_GAMES.find((g) => g.id === gameId) ?? SOLO_GAMES[0];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(() => Number(localStorage.getItem(meta.bestScoreKey) || 0));
  const [gameOver, setGameOver] = useState(false);
  const [runKey, setRunKey] = useState(1);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 960;
    const H = 600;
    let sc = 0;
    let dead = false;
    let elapsed = 0;

    const player = { x: W / 2, y: H / 2, vx: 0, vy: 0, facing: -Math.PI / 2, walkPhase: 0 };
    const ptr = { x: W / 2, y: H / 2, down: false };
    const gems: { x: number; y: number }[] = Array.from({ length: 5 }, () => ({
      x: 160 + Math.random() * 640,
      y: 120 + Math.random() * 360,
    }));
    const foes = Array.from({ length: 3 }, (_, i) => ({
      x: i === 0 ? 150 : i === 1 ? 810 : 480,
      y: i === 2 ? 120 : 480,
      vx: (i % 2 === 0 ? 1 : -1) * 120,
      vy: 90,
      walkPhase: i,
    }));
    const scoops = [
      { x: 260, y: 200, r: 54, base: '#FDE047', dark: '#CA8A04', light: '#FEF9C3', choc: false },
      { x: 690, y: 210, r: 56, base: '#FB7185', dark: '#BE123C', light: '#FECDD3', choc: true },
      { x: 480, y: 410, r: 48, base: '#4ADE80', dark: '#15803D', light: '#BBF7D0', choc: false },
    ];
    const ball = { x: 480, y: 470, vx: 0, vy: 0, z: 0, vz: 0, spin: 0, active: false };
    const keys = new Set<string>();

    const onDown = (e: KeyboardEvent) => keys.add(e.code);
    const onUp = (e: KeyboardEvent) => keys.delete(e.code);
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);

    const endRun = () => {
      if (dead) return;
      dead = true;
      setGameOver(true);
      const nextBest = Math.max(best, sc);
      setBest(nextBest);
      localStorage.setItem(meta.bestScoreKey, String(nextBest));
    };

    const getCanvasPos = (e: MouseEvent | TouchEvent) => {
      const rect = canvas.getBoundingClientRect();
      const pt = 'touches' in e ? e.touches[0] ?? e.changedTouches[0] : e;
      return {
        x: ((pt.clientX - rect.left) / rect.width) * W,
        y: ((pt.clientY - rect.top) / rect.height) * H,
      };
    };

    const onPtrDown = (e: MouseEvent | TouchEvent) => {
      ptr.down = true;
      const p = getCanvasPos(e);
      ptr.x = p.x;
      ptr.y = p.y;
      if (gameId === 'pitch_striker_solo' && !ball.active && !dead) {
        const dx = p.x - ball.x;
        const dy = p.y - ball.y;
        const d = Math.max(1, Math.hypot(dx, dy));
        ball.vx = (dx / d) * 620;
        ball.vy = (dy / d) * 620;
        ball.vz = 150;
        ball.active = true;
      }
    };
    const onPtrMove = (e: MouseEvent | TouchEvent) => {
      if (!ptr.down) return;
      const p = getCanvasPos(e);
      ptr.x = p.x;
      ptr.y = p.y;
    };
    const onPtrUp = () => {
      ptr.down = false;
    };

    canvas.addEventListener('mousedown', onPtrDown);
    window.addEventListener('mousemove', onPtrMove);
    window.addEventListener('mouseup', onPtrUp);
    canvas.addEventListener('touchstart', onPtrDown, { passive: true });
    canvas.addEventListener('touchmove', onPtrMove, { passive: true });
    canvas.addEventListener('touchend', onPtrUp);

    let last = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.035, Math.max(0.001, (now - last) / 1000));
      last = now;
      elapsed += dt;

      if (!dead) {
        let mx = 0;
        let my = 0;
        if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
        if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
        if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
        if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
        if (ptr.down && gameId !== 'pitch_striker_solo') {
          const dx = ptr.x - player.x;
          const dy = ptr.y - player.y;
          const d = Math.max(1, Math.hypot(dx, dy));
          if (d > 14) {
            mx = dx / d;
            my = dy / d;
          }
        }
        const spd = gameId === 'sundae_slide_solo' ? 360 : 270;
        player.vx += (mx * spd - player.vx) * Math.min(1, dt * (gameId === 'sundae_slide_solo' ? 4 : 11));
        player.vy += (my * spd - player.vy) * Math.min(1, dt * (gameId === 'sundae_slide_solo' ? 4 : 11));
        player.x = Math.max(96, Math.min(W - 96, player.x + player.vx * dt));
        player.y = Math.max(76, Math.min(H - 76, player.y + player.vy * dt));
        const pSpd = Math.hypot(player.vx, player.vy);
        if (pSpd > 16) {
          player.walkPhase += dt * (4 + pSpd * 0.055);
          player.facing = Math.atan2(player.vy, player.vx);
        }

        if (gameId === 'pitch_striker_solo') {
          foes[0].x = W / 2 + Math.sin(elapsed * (2.2 + sc * 0.08)) * 155;
          foes[0].y = 148;
          foes[0].walkPhase += dt * 9;
          if (ball.active) {
            ball.x += ball.vx * dt;
            ball.y += ball.vy * dt;
            ball.z = Math.max(0, ball.z + ball.vz * dt);
            ball.vz -= 420 * dt;
            ball.spin += dt * 10;
            if (Math.hypot(ball.x - foes[0].x, ball.y - foes[0].y) < 38) {
              endRun();
            } else if (ball.y < 106 && ball.x > 310 && ball.x < 650) {
              sc += 1;
              setScore(sc);
              ball.active = false;
              ball.x = 480;
              ball.y = 470;
              ball.vx = 0;
              ball.vy = 0;
              ball.z = 0;
            } else if (ball.y < 20 || ball.x < 20 || ball.x > W - 20) {
              endRun();
            }
          }
        } else {
          // Gems + patrolling stickmen foes
          for (let i = gems.length - 1; i >= 0; i--) {
            if (Math.hypot(player.x - gems[i].x, player.y - gems[i].y) < 32) {
              sc += 1;
              setScore(sc);
              gems[i] = { x: 140 + Math.random() * 680, y: 110 + Math.random() * 380 };
            }
          }
          foes.forEach((f) => {
            const dx = player.x - f.x;
            const dy = player.y - f.y;
            const d = Math.max(1, Math.hypot(dx, dy));
            const fs = 85 + Math.min(130, sc * 5);
            f.vx = (dx / d) * fs;
            f.vy = (dy / d) * fs;
            f.x += f.vx * dt;
            f.y += f.vy * dt;
            f.walkPhase += dt * 7;
            if (d < 34) endRun();
          });
          if (gameId === 'sundae_slide_solo') {
            scoops.forEach((s) => {
              const dx = player.x - s.x;
              const dy = player.y - s.y;
              const d = Math.hypot(dx, dy);
              if (d < s.r + 18 && d > 0.01) {
                player.x = s.x + (dx / d) * (s.r + 18);
                player.y = s.y + (dy / d) * (s.r + 18);
                player.vx = (dx / d) * 280;
                player.vy = (dy / d) * 280;
              }
            });
          }
        }
      }

      // Render rich 2.5D top-down scene!
      if (gameId === 'pitch_striker_solo') {
        ctx.fillStyle = '#145A1A';
        ctx.fillRect(0, 0, W, H);
        for (let i = 0; i < 8; i++) {
          ctx.fillStyle = i % 2 === 0 ? '#2E9E2E' : '#248725';
          ctx.fillRect(90 + i * 97, 60, 98, 490);
        }
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 6;
        ctx.strokeRect(310, 44, 340, 56);
        drawTopDownStickman(ctx, {
          x: foes[0].x,
          y: foes[0].y,
          facing: Math.PI / 2,
          speed: 180,
          walkPhase: foes[0].walkPhase,
          hex: '#FF3B30',
          darkHex: '#B91C1C',
          lightHex: '#FCA5A5',
          elapsed,
        });
        drawSoccerBall(ctx, ball.x, ball.y, ball.z, 16, ball.spin);
      } else if (gameId === 'sundae_slide_solo') {
        ctx.fillStyle = '#7DD3FC';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.roundRect(72, 54, W - 144, H - 108, 28);
        ctx.fill();
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.roundRect(88, 70, W - 176, H - 140, 22);
        ctx.fill();
        drawPineTree(ctx, 38, 120, 34);
        drawPineTree(ctx, W - 38, 480, 34);
        drawPenguinSpectator(ctx, 42, 300, elapsed, 0);
        drawPenguinSpectator(ctx, W - 42, 300, elapsed, 2);
        scoops.forEach((s) => drawIceCreamScoop(ctx, s.x, s.y, s.r, s.base, s.dark, s.light, s.choc));
      } else {
        ctx.fillStyle = '#9A3412';
        ctx.fillRect(0, 0, W, H);
        for (let r = 0; r < 6; r++) {
          for (let c = 0; c < 9; c++) {
            drawSkullTile(ctx, 90 + c * 86, 56 + r * 80, 86, 80, 'solid', 0);
          }
        }
      }

      if (gameId !== 'pitch_striker_solo') {
        gems.forEach((g) => {
          ctx.fillStyle = '#FACC15';
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(g.x, g.y, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
        foes.forEach((f) =>
          drawTopDownStickman(ctx, {
            x: f.x,
            y: f.y,
            facing: Math.atan2(f.vy, f.vx),
            speed: 120,
            walkPhase: f.walkPhase,
            hex: '#FF3B30',
            darkHex: '#B91C1C',
            lightHex: '#FCA5A5',
            elapsed,
          }),
        );
        drawTopDownStickman(ctx, {
          x: player.x,
          y: player.y,
          facing: player.facing,
          speed: Math.hypot(player.vx, player.vy),
          walkPhase: player.walkPhase,
          hex: '#007AFF',
          darkHex: '#0051B3',
          lightHex: '#93C5FD',
          winterHat: gameId === 'sundae_slide_solo',
          elapsed,
        });
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      canvas.removeEventListener('mousedown', onPtrDown);
      window.removeEventListener('mousemove', onPtrMove);
      window.removeEventListener('mouseup', onPtrUp);
      canvas.removeEventListener('touchstart', onPtrDown);
      canvas.removeEventListener('touchmove', onPtrMove);
      canvas.removeEventListener('touchend', onPtrUp);
    };
  }, [gameId, runKey, best, meta.bestScoreKey]);

  return (
    <div className="fixed inset-0 bg-[#0F172A] flex flex-col overflow-hidden select-none">
      <div className="absolute top-3 inset-x-3 z-20 flex items-center justify-between pointer-events-none">
        <button
          onClick={onExit}
          className="px-3 py-1.5 rounded-full bg-black/45 border border-white/30 backdrop-blur-[3px] text-white font-display text-xs font-bold flex items-center gap-1 pointer-events-auto cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        <div className="px-4 py-1.5 rounded-full bg-black/50 border border-white/30 backdrop-blur-[3px] text-white font-mono text-xs font-bold tabular-nums">
          {meta.title} · {score} <span className="text-[#FDE047] ml-2">Best {best}</span>
        </div>

        <button
          onClick={onToggleMute}
          className="p-2 rounded-full bg-black/45 border border-white/30 backdrop-blur-[3px] text-white pointer-events-auto cursor-pointer"
        >
          {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>

      <canvas ref={canvasRef} width={960} height={600} className="w-full h-full object-contain touch-none" />

      {gameOver && (
        <div className="fixed inset-0 z-30 bg-black/65 flex items-center justify-center p-4">
          <div className="bg-[#FFFDF7] text-[#0F172A] border-[3.5px] border-[#090D14] rounded-2xl p-6 text-center shadow-[0_8px_0_#090D14] space-y-4 animate-pop-in w-full max-w-xs">
            <h2 className="font-display text-3xl font-black">Run Complete</h2>
            <div className="font-mono text-sm font-bold text-slate-600">
              Score <span className="text-[#007AFF] text-xl">{score}</span> · Best {best}
            </div>
            <button
              onClick={() => {
                setScore(0);
                setGameOver(false);
                setRunKey((k) => k + 1);
              }}
              className="w-full py-3 rounded-xl bg-[#34C759] text-[#090D14] font-display font-bold border-[2.5px] border-[#090D14] shadow-[0_4px_0_#090D14] flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Play Again</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
