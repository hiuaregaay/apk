import React, { useEffect, useRef, useState } from 'react';
import { TwoPlayerGameProps } from '../TwoPlayerProps';

const BOARD_NUMBERS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];

interface StuckDart {
  x: number;
  y: number;
  player: 1 | 2;
  points: number;
  label: string;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  col: string;
}

export const Darts2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tapRef = useRef<() => void>(() => {});
  const [turnUi, setTurnUi] = useState<1 | 2>(1);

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

    const CX = W / 2;
    const CY = 290;
    const BOARD_R = 166;
    const MAX_DARTS = 5;

    let turn: 1 | 2 = 1;
    let p1Darts = 0;
    let p2Darts = 0;
    let p1Score = 0;
    let p2Score = 0;
    let phase: 'aimX' | 'aimY' | 'flying' | 'pause' | 'done' = 'aimX';
    let swayT = 0;
    let lockedX = CX;
    let lockedY = CY;
    let flyProgress = 0;
    let pauseTimer = 0;
    let cpuTimer = 0;
    let shake = 0;
    const stuck: StuckDart[] = [];
    const sparks: Spark[] = [];
    let callout: { text: string; color: string; timer: number } | null = null;

    const spawnSparks = (x: number, y: number, col: string, count = 12) => {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 65 + Math.random() * 170;
        sparks.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          life: 0.35 + Math.random() * 0.15,
          maxLife: 0.5,
          col: i % 2 === 0 ? '#FFFFFF' : col,
        });
      }
    };

    const updateHud = () => {
      onScoreChange(
        p1Score,
        p2Score,
        `${MAX_DARTS - p1Darts} / ${MAX_DARTS - p2Darts} Darts Left`,
      );
    };
    setTurnUi(1);
    updateHud();

    const scoreDart = (x: number, y: number): { points: number; label: string; isBull: boolean } => {
      const dx = x - CX;
      const dy = y - CY;
      const dist = Math.hypot(dx, dy);
      if (dist <= 12) return { points: 50, label: 'BULLSEYE!', isBull: true };
      if (dist <= 26) return { points: 25, label: 'BULL +25', isBull: false };
      if (dist > BOARD_R) return { points: 0, label: 'MISS!', isBull: false };

      let angle = Math.atan2(dy, dx) + Math.PI / 2;
      if (angle < 0) angle += Math.PI * 2;
      const slice = (Math.PI * 2) / 20;
      const idx = Math.floor(((angle + slice / 2) % (Math.PI * 2)) / slice);
      const base = BOARD_NUMBERS[idx] ?? 1;

      if (dist >= BOARD_R * 0.54 && dist <= BOARD_R * 0.65) {
        return { points: base * 3, label: `TRIPLE ${base}!`, isBull: base === 20 };
      }
      if (dist >= BOARD_R * 0.87 && dist <= BOARD_R) {
        return { points: base * 2, label: `DOUBLE ${base}!`, isBull: false };
      }
      return { points: base, label: `+${base}`, isBull: false };
    };

    const handleAction = () => {
      if (phase === 'flying' || phase === 'pause' || phase === 'done') return;
      if (phase === 'aimX') {
        lockedX = CX + Math.sin(swayT) * (BOARD_R - 14);
        phase = 'aimY';
        swayT = -0.8;
        audio.playUiClick();
      } else if (phase === 'aimY') {
        lockedY = CY + Math.sin(swayT) * (BOARD_R - 14);
        phase = 'flying';
        flyProgress = 0;
        audio.playDash();
      }
    };

    tapRef.current = () => {
      if (mode === 'vs_cpu' && turn === 2) return;
      handleAction();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        tapRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    let last = performance.now();
    let raf = 0;

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.035, (now - last) / 1000);
      last = now;
      shake = Math.max(0, shake - dt * 4.2);

      if (callout) {
        callout.timer -= dt;
        if (callout.timer <= 0) callout = null;
      }

      if (phase === 'aimX') {
        swayT += dt * (2.6 + Math.max(p1Darts, p2Darts) * 0.25);
        if (mode === 'vs_cpu' && turn === 2) {
          cpuTimer += dt;
          const targetOffset = (Math.random() - 0.5) * 32;
          const curX = Math.sin(swayT) * (BOARD_R - 14);
          if (cpuTimer > 0.55 && Math.abs(curX - targetOffset) < 22) {
            cpuTimer = 0;
            handleAction();
          }
        }
      } else if (phase === 'aimY') {
        swayT += dt * (3.1 + Math.max(p1Darts, p2Darts) * 0.25);
        if (mode === 'vs_cpu' && turn === 2) {
          cpuTimer += dt;
          const curY = Math.sin(swayT) * (BOARD_R - 14);
          if (cpuTimer > 0.45 && Math.abs(curY) < 42) {
            cpuTimer = 0;
            handleAction();
          }
        }
      } else if (phase === 'flying') {
        flyProgress += dt * 4.5;
        if (flyProgress >= 1) {
          const hit = scoreDart(lockedX, lockedY);
          audio.playDartStick(hit.isBull);
          shake = hit.isBull ? 0.8 : 0.3;
          spawnSparks(lockedX, lockedY, hit.isBull ? '#FACC15' : turn === 1 ? '#38BDF8' : '#FB7185', hit.isBull ? 22 : 10);
          stuck.push({
            x: lockedX,
            y: lockedY,
            player: turn,
            points: hit.points,
            label: hit.label,
          });
          if (turn === 1) {
            p1Score += hit.points;
            p1Darts += 1;
          } else {
            p2Score += hit.points;
            p2Darts += 1;
          }
          callout = {
            text: hit.label,
            color: hit.isBull ? '#FACC15' : hit.points === 0 ? '#EF4444' : '#22C55E',
            timer: 0.9,
          };
          updateHud();
          phase = 'pause';
          pauseTimer = 0.72;
        }
      } else if (phase === 'pause') {
        pauseTimer -= dt;
        if (pauseTimer <= 0) {
          if (p1Darts >= MAX_DARTS && p2Darts >= MAX_DARTS) {
            phase = 'done';
            audio.playVictory();
            const winner: 1 | 2 | 'draw' = p1Score > p2Score ? 1 : p2Score > p1Score ? 2 : 'draw';
            onGameOver(
              winner,
              winner === 'draw'
                ? 'Dartboard Tie!'
                : winner === 1
                ? 'Blue (P1) Bullseye Win!'
                : mode === 'vs_cpu'
                ? 'CPU Wins Darts!'
                : 'Red (P2) Bullseye Win!',
              p1Score,
              p2Score,
            );
          } else {
            turn = turn === 1 ? 2 : 1;
            setTurnUi(turn);
            phase = 'aimX';
            swayT = 0;
            cpuTimer = 0;
          }
        }
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vx *= 0.92;
        sp.vy *= 0.92;
        sp.life -= dt;
        if (sp.life <= 0) sparks.splice(i, 1);
      }

      // ==================== RENDER WALNUT PUB DART CABINET ====================
      ctx.save();
      ctx.scale(dpr, dpr);
      if (shake > 0) {
        ctx.translate((Math.random() - 0.5) * shake * 8, (Math.random() - 0.5) * shake * 8);
      }

      // Warm pub wood wall paneling backdrop with overhead spotlight
      const wallGrad = ctx.createRadialGradient(CX, CY - 20, 40, CX, CY, H * 0.7);
      wallGrad.addColorStop(0, '#473022');
      wallGrad.addColorStop(0.55, '#2A1B12');
      wallGrad.addColorStop(1, '#140C08');
      ctx.fillStyle = wallGrad;
      ctx.fillRect(0, 0, W, H);

      // Subtle vertical wood slats
      ctx.strokeStyle = 'rgba(0,0,0,0.28)';
      ctx.lineWidth = 2;
      for (let x = 22; x < W; x += 44) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }

      // Top Scoreboard Cards
      const drawPlayerBox = (x: number, label: string, color: string, light: string, score: number, dartsThrown: number, active: boolean) => {
        ctx.fillStyle = '#111111';
        ctx.beginPath();
        ctx.roundRect(x, 17, 198, 62, 16);
        ctx.fill();

        const bg = ctx.createLinearGradient(0, 14, 0, 76);
        if (active) {
          bg.addColorStop(0, light);
          bg.addColorStop(1, color);
        } else {
          bg.addColorStop(0, '#FFFFFF');
          bg.addColorStop(1, '#EAF2FA');
        }
        ctx.fillStyle = bg;
        ctx.strokeStyle = '#232A32';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.roundRect(x, 14, 198, 62, 16);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = active ? '#FFFFFF' : '#232A32';
        ctx.font = '800 13px Fredoka, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(label, x + 14, 36);

        ctx.textAlign = 'right';
        ctx.font = '800 28px Fredoka, sans-serif';
        ctx.fillText(`${score}`, x + 184, 52);

        for (let i = 0; i < MAX_DARTS; i++) {
          ctx.fillStyle = i < MAX_DARTS - dartsThrown ? (active ? '#FFFFFF' : color) : 'rgba(35,42,50,0.22)';
          ctx.beginPath();
          ctx.arc(x + 20 + i * 16, 56, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      };

      drawPlayerBox(14, 'P1 BLUE', '#1DA1E8', '#5EC2F6', p1Score, p1Darts, turn === 1 && phase !== 'done');
      drawPlayerBox(228, mode === 'vs_cpu' ? 'CPU RED' : 'P2 RED', '#F25041', '#FF7B6E', p2Score, p2Darts, turn === 2 && phase !== 'done');

      // Dartboard soft offset drop shadow
      ctx.fillStyle = 'rgba(35,42,50,0.28)';
      ctx.beginPath();
      ctx.arc(CX + 4, CY + 10, BOARD_R + 36, 0, Math.PI * 2);
      ctx.fill();

      // Bold-ink warm cartoon timber cabinet surround
      const rimGrad = ctx.createRadialGradient(CX - 35, CY - 35, BOARD_R, CX, CY, BOARD_R + 38);
      rimGrad.addColorStop(0, '#505B68');
      rimGrad.addColorStop(0.75, '#2E3742');
      rimGrad.addColorStop(1, '#232A32');
      ctx.fillStyle = rimGrad;
      ctx.strokeStyle = '#232A32';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(CX, CY, BOARD_R + 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glowing brass number wire ring
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(CX, CY, BOARD_R + 28, 0, Math.PI * 2);
      ctx.stroke();

      // 20 Sisal bristle wedges
      const slice = (Math.PI * 2) / 20;
      for (let i = 0; i < 20; i++) {
        const startA = -Math.PI / 2 - slice / 2 + i * slice;
        const endA = startA + slice;
        const isEven = i % 2 === 0;

        ctx.fillStyle = isEven ? '#EF4444' : '#16A34A';
        ctx.beginPath();
        ctx.moveTo(CX, CY);
        ctx.arc(CX, CY, BOARD_R, startA, endA);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = isEven ? '#18181B' : '#FEF3C7';
        ctx.beginPath();
        ctx.moveTo(CX, CY);
        ctx.arc(CX, CY, BOARD_R * 0.87, startA, endA);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = isEven ? '#EF4444' : '#16A34A';
        ctx.beginPath();
        ctx.moveTo(CX, CY);
        ctx.arc(CX, CY, BOARD_R * 0.65, startA, endA);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = isEven ? '#18181B' : '#FEF3C7';
        ctx.beginPath();
        ctx.moveTo(CX, CY);
        ctx.arc(CX, CY, BOARD_R * 0.54, startA, endA);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(CX, CY);
        ctx.lineTo(CX + Math.cos(startA) * BOARD_R, CY + Math.sin(startA) * BOARD_R);
        ctx.stroke();

        const midA = startA + slice / 2;
        const nr = BOARD_R + 16;
        ctx.fillStyle = '#FEF3C7';
        ctx.font = '800 13px Fredoka, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(BOARD_NUMBERS[i]), CX + Math.cos(midA) * nr, CY + Math.sin(midA) * nr);
      }

      // Metallic wire rings
      for (const frac of [1, 0.87, 0.65, 0.54]) {
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(CX, CY, BOARD_R * frac, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Subtle glossy overhead lamp sheen across board face
      const bSheen = ctx.createRadialGradient(CX - 48, CY - 54, 10, CX, CY, BOARD_R);
      bSheen.addColorStop(0, 'rgba(255,255,255,0.16)');
      bSheen.addColorStop(0.65, 'rgba(255,255,255,0)');
      bSheen.addColorStop(1, 'rgba(0,0,0,0.22)');
      ctx.fillStyle = bSheen;
      ctx.beginPath();
      ctx.arc(CX, CY, BOARD_R, 0, Math.PI * 2);
      ctx.fill();

      // Bull & Bullseye
      ctx.fillStyle = '#16A34A';
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(CX, CY, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(CX, CY, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Stuck darts with metallic brass barrel & crisp winged flights
      for (const d of stuck) {
        const col = d.player === 1 ? '#0EA5E9' : '#EF4444';
        ctx.save();
        ctx.translate(d.x, d.y);

        // Directional cast shadow
        ctx.fillStyle = 'rgba(0,0,0,0.38)';
        ctx.beginPath();
        ctx.ellipse(5, 6, 11, 4.5, 0.55, 0, Math.PI * 2);
        ctx.fill();

        // Steel tip pin
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
        ctx.fill();

        // Brass knurled barrel & shaft
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(14, -14);
        ctx.stroke();

        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 3.5;
        ctx.stroke();

        // Glossy winged comic flight fins
        ctx.fillStyle = col;
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(10, -10);
        ctx.lineTo(27, -14);
        ctx.lineTo(20, -20);
        ctx.lineTo(16, -29);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Fin specular streak
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.beginPath();
        ctx.moveTo(14, -14);
        ctx.lineTo(23, -16);
        ctx.lineTo(17, -23);
        ctx.closePath();
        ctx.fill();

        ctx.restore();
      }

      // Active Crosshair Sway Guide
      const activeCol = turn === 1 ? '#38BDF8' : '#FB7185';
      if (phase === 'aimX') {
        const x = CX + Math.sin(swayT) * (BOARD_R - 14);
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 3.5;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(x, CY - BOARD_R - 8);
        ctx.lineTo(x, CY + BOARD_R + 8);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = activeCol;
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x, CY, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (phase === 'aimY') {
        const y = CY + Math.sin(swayT) * (BOARD_R - 14);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(lockedX, CY - BOARD_R - 8);
        ctx.lineTo(lockedX, CY + BOARD_R + 8);
        ctx.stroke();

        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(CX - BOARD_R - 8, y);
        ctx.lineTo(CX + BOARD_R + 8, y);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.arc(lockedX, y, 16, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = activeCol;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(lockedX, y, 16, 0, Math.PI * 2);
        ctx.stroke();
      } else if (phase === 'flying') {
        const s = 1 - flyProgress * 0.65;
        const startX = W / 2;
        const startY = H - 70;
        const curX = startX + (lockedX - startX) * flyProgress;
        const curY = startY + (lockedY - startY) * flyProgress - Math.sin(flyProgress * Math.PI) * 35;
        ctx.save();
        ctx.translate(curX, curY);
        ctx.scale(1 + s * 1.4, 1 + s * 1.4);
        // Real flying dart rear silhouette (X-shaped flight tail + brass shaft!)
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 4;
        ctx.fillStyle = activeCol;
        ctx.beginPath();
        ctx.moveTo(0, -14);
        ctx.lineTo(5, -4);
        ctx.lineTo(14, 0);
        ctx.lineTo(5, 4);
        ctx.lineTo(0, 14);
        ctx.lineTo(-5, 4);
        ctx.lineTo(-14, 0);
        ctx.lineTo(-5, -4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Impact Sparks
      for (const sp of sparks) {
        const a = Math.max(0, sp.life / sp.maxLife);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = sp.col;
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 4 * a + 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Score Callout Banner
      if (callout) {
        ctx.save();
        ctx.translate(CX, CY - 10);
        ctx.rotate(-0.05);
        ctx.fillStyle = '#111111';
        ctx.beginPath();
        ctx.roundRect(-114, -25, 228, 56, 16);
        ctx.fill();

        ctx.fillStyle = callout.color;
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.roundRect(-114, -28, 228, 56, 16);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#111111';
        ctx.font = '800 26px Fredoka, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(callout.text, 0, 2);
        ctx.restore();
      }

      // Bottom Throw Button Bar
      ctx.fillStyle = '#111111';
      ctx.beginPath();
      ctx.roundRect(42, H - 78, W - 84, 58, 18);
      ctx.fill();

      const btnGrad = ctx.createLinearGradient(0, H - 82, 0, H - 24);
      if (turn === 1) {
        btnGrad.addColorStop(0, '#38BDF8');
        btnGrad.addColorStop(1, '#0284C7');
      } else {
        btnGrad.addColorStop(0, '#FB7185');
        btnGrad.addColorStop(1, '#DC2626');
      }
      ctx.fillStyle = btnGrad;
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(42, H - 82, W - 84, 58, 18);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = turn === 1 ? '#111111' : '#FFFFFF';
      ctx.font = '800 20px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const msg =
        mode === 'vs_cpu' && turn === 2
          ? 'CPU IS AIMING...'
          : phase === 'aimX'
          ? `P${turn}: TAP TO LOCK HORIZONTAL`
          : phase === 'aimY'
          ? `P${turn}: TAP TO THROW DART!`
          : 'NICE THROW!';
      ctx.fillText(msg, W / 2, H - 52);

      ctx.restore();

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mode, flipTopPlayer, audio, roundKey, onScoreChange, onGameOver]);

  const isBoardRotated = mode === 'local_2p' && flipTopPlayer && turnUi === 2;

  return (
    <div className="relative w-full h-full flex items-center justify-center p-1 sm:p-2 overflow-hidden">
      <div
        className={`relative h-full max-h-full aspect-[440/600] max-w-full flex items-center justify-center transition-transform duration-300 ease-in-out ${
          isBoardRotated ? 'rotate-180' : 'rotate-0'
        }`}
      >
        <canvas
          ref={canvasRef}
          onPointerDown={(e) => {
            e.preventDefault();
            tapRef.current();
          }}
          className="w-full h-full rounded-[28px] border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] touch-none cursor-pointer bg-[#140C08]"
        />
      </div>
    </div>
  );
};
