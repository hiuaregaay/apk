import React, { useEffect, useRef, useState } from 'react';
import {
  drawBraidedRope,
  drawSculptedHand,
  drawTopDownStickman,
  getSurfaceGrainPattern,
} from '../../../engine/stickman25d';
import { fitFullBleedCanvas } from './duelViewport';
import { DuelProps } from './StickmanDuels2P';

const W = 720;
const H = 960;

/** Sleek frosted translucent glass TAP button — lets the entire world show through! */
const TapOnlyPad: React.FC<{
  colorHex: string;
  lightHex: string;
  label: string;
  subLabel: string;
  flipped?: boolean;
  positionClass: string;
  onTap: () => void;
}> = ({ colorHex, lightHex, label, subLabel, flipped = false, positionClass, onTap }) => {
  const [down, setDown] = useState(false);

  const press = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDown(true);
    onTap();
  };

  return (
    <button
      type="button"
      onPointerDown={press}
      onPointerUp={() => setDown(false)}
      onPointerCancel={() => setDown(false)}
      onPointerLeave={() => setDown(false)}
      className={`absolute ${positionClass} z-20 w-[92px] h-[92px] sm:w-[104px] sm:h-[104px] rounded-full border-[2.5px] flex flex-col items-center justify-center touch-none cursor-pointer select-none transition-transform duration-75`}
      style={{
        borderColor: down ? '#FFFFFF' : `${lightHex}CC`,
        backgroundColor: down ? `${colorHex}55` : `${colorHex}28`,
        backdropFilter: 'blur(4px)',
        WebkitBackdropFilter: 'blur(4px)',
        transform: `${flipped ? 'rotate(180deg) ' : ''}${down ? 'scale(0.9)' : 'scale(1)'}`,
        boxShadow: down
          ? `0 0 0 4px ${colorHex}44, inset 0 0 18px rgba(255,255,255,0.28)`
          : `inset 0 1px 0 rgba(255,255,255,0.45), 0 6px 18px rgba(0,0,0,0.34)`,
      }}
    >
      <span className="font-display font-black text-base sm:text-lg tracking-wider text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]">
        {label}
      </span>
      <span className="text-[9px] font-mono font-bold uppercase text-white/90 tracking-wide drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
        {subLabel}
      </span>
    </button>
  );
};

// ============================================================================
// 1. ROPE CLASH (Lush red-canyon river rapids Tug-of-War — ZERO joystick!)
// ============================================================================
export const TugWarDuel2P: React.FC<DuelProps> = ({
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
  const actionsRef = useRef({ p1Pull: 0, p2Pull: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const target = 3;
    let p1Score = 0;
    let p2Score = 0;
    let ropePos = 0; // -1 (P1 wins) to +1 (P2 wins)
    let ropeVel = 0;
    let resetTimer = 0;
    let finished = false;
    let elapsed = 0;
    let cpuAccum = 0;
    const puffs: { x: number; y: number; vx: number; vy: number; r: number; col: string; life: number; maxLife: number }[] = [];

    const onKey = (e: KeyboardEvent) => {
      if (pausedRef.current) return;
      if (e.code === 'Space' || e.code === 'KeyW') actionsRef.current.p1Pull += 1;
      if (mode === 'local_2p' && (e.code === 'Enter' || e.code === 'ArrowUp')) {
        actionsRef.current.p2Pull += 1;
      }
    };
    window.addEventListener('keydown', onKey);
    onScoreChange(0, 0, 'Tap Fast · First to 3 Pulls');

    const emitPuff = (x: number, y: number, col: string, count = 6) => {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 55 + Math.random() * 115;
        const life = 0.28 + Math.random() * 0.16;
        puffs.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 5 + Math.random() * 5, col, life, maxLife: life });
      }
    };

    const drawGrassTuft = (x: number, y: number, scale = 1) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.strokeStyle = '#15803D';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      [-6, 0, 6].forEach((dx, idx) => {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(dx * 0.7, -9, dx * 1.4, -13 + idx * 1.5);
        ctx.stroke();
      });
      ctx.strokeStyle = '#4ADE80';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(0, -8, 1, -13);
      ctx.stroke();
      ctx.restore();
    };

    const drawAnchorPost = (x: number, y: number) => {
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      ctx.ellipse(x + 5, y + 7, 17, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5C3416';
      ctx.strokeStyle = '#291504';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x, y, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#925B30';
      ctx.beginPath();
      ctx.arc(x - 1, y - 2, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#D6A461';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(x - 1, y - 2, 7, 0, Math.PI * 2);
      ctx.stroke();
    };

    let raf = 0;
    let last = performance.now();

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      if (pausedRef.current) {
        actionsRef.current.p1Pull = 0;
        actionsRef.current.p2Pull = 0;
      } else {
        elapsed += dt;
      }

      if (!finished && !pausedRef.current) {
        if (resetTimer > 0) {
          resetTimer -= dt;
          if (resetTimer <= 0) {
            ropePos = 0;
            ropeVel = 0;
          }
        } else {
          if (actionsRef.current.p1Pull > 0) {
            ropeVel -= 0.5 * actionsRef.current.p1Pull;
            actionsRef.current.p1Pull = 0;
            emitPuff(W / 2, H / 2 + ropePos * 125 + 210, '#FDE68A', 7);
            audio.playWoodTap();
          }
          if (actionsRef.current.p2Pull > 0) {
            ropeVel += 0.5 * actionsRef.current.p2Pull;
            actionsRef.current.p2Pull = 0;
            emitPuff(W / 2, H / 2 + ropePos * 125 - 210, '#FDE68A', 7);
            audio.playWoodTap();
          }

          if (mode === 'vs_cpu') {
            cpuAccum += dt * (4.0 + Math.sin(elapsed * 1.4) * 1.0);
            if (cpuAccum >= 1) {
              cpuAccum -= 1;
              ropeVel += 0.46;
              emitPuff(W / 2, H / 2 + ropePos * 125 - 210, '#FDE68A', 5);
            }
          }

          ropeVel *= Math.pow(0.06, dt);
          ropePos += ropeVel * dt;

          if (ropePos <= -1) {
            p1Score += 1;
            audio.playGoal();
            emitPuff(W / 2, H / 2 - 40, '#E0F2FE', 18);
            onScoreChange(p1Score, p2Score, 'P1 Yanked the Rope!');
            if (p1Score >= target) {
              finished = true;
              onGameOver(1, 'Blue Wins Rope Clash!', p1Score, p2Score);
            } else {
              resetTimer = 0.85;
            }
          } else if (ropePos >= 1) {
            p2Score += 1;
            audio.playGoal();
            emitPuff(W / 2, H / 2 + 40, '#E0F2FE', 18);
            onScoreChange(p1Score, p2Score, mode === 'vs_cpu' ? 'CPU Wins the Pull!' : 'P2 Yanked the Rope!');
            if (p2Score >= target) {
              finished = true;
              onGameOver(2, mode === 'vs_cpu' ? 'CPU Wins Rope Clash!' : 'Red Wins Rope Clash!', p1Score, p2Score);
            } else {
              resetTimer = 0.85;
            }
          }
        }
      }

      for (let i = puffs.length - 1; i >= 0; i--) {
        const s = puffs[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= Math.pow(0.2, dt);
        s.vy *= Math.pow(0.2, dt);
        s.life -= dt;
        if (s.life <= 0) puffs.splice(i, 1);
      }

      // ---- Full-bleed Render ----
      const endFit = fitFullBleedCanvas(canvas, ctx, W, H);

      // Churning turquoise river canyon spanning ENTIRE screen width & height
      const river = ctx.createLinearGradient(0, H / 2 - 220, 0, H / 2 + 220);
      river.addColorStop(0, '#0E7490');
      river.addColorStop(0.25, '#06B6D4');
      river.addColorStop(0.5, '#0284C7');
      river.addColorStop(0.75, '#0891B2');
      river.addColorStop(1, '#0C4A6E');
      ctx.fillStyle = river;
      ctx.fillRect(-700, -600, 2120, 2160);

      // Animated shimmering river caustic bands
      ctx.strokeStyle = 'rgba(186,230,253,0.22)';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      for (let i = 0; i < 12; i++) {
        const rx = (((elapsed * (90 + (i % 3) * 28) + i * 195) % 1900) - 650);
        const ry = H / 2 - 125 + (i % 5) * 62;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.bezierCurveTo(rx + 45, ry - 12, rx + 95, ry + 12, rx + 145, ry);
        ctx.stroke();
      }
      // Sparkling whitewater foam lines
      ctx.strokeStyle = 'rgba(255,255,255,0.42)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 14; i++) {
        const rx = (((elapsed * 145 + i * 160) % 1850) - 620);
        const ry = H / 2 - 110 + (i % 4) * 72 + Math.sin(elapsed * 3 + i) * 6;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.quadraticCurveTo(rx + 26, ry - 5, rx + 52, ry);
        ctx.stroke();
      }

      // Frothy bank foam hugging both rocky canyon cliffs
      const topEdge = H / 2 - 134;
      const botEdge = H / 2 + 134;
      ctx.fillStyle = 'rgba(240,249,255,0.52)';
      for (let x = -600; x <= 1320; x += 48) {
        const wob = Math.sin(elapsed * 3.8 + x * 0.04) * 4;
        ctx.beginPath();
        ctx.ellipse(x, topEdge + 18 + wob, 32, 11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(x + 20, botEdge - 18 - wob, 32, 11, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Multi-tiered sunlit red-rock canyon cliffs bleeding off top, bottom, left, right!
      const drawCliff = (isTop: boolean) => {
        const edge = isTop ? topEdge : botEdge;
        // Exposed vertical rock strata face under ledge
        const faceGrad = ctx.createLinearGradient(0, edge - 18, 0, edge + 24);
        if (isTop) {
          faceGrad.addColorStop(0, '#78350F');
          faceGrad.addColorStop(0.55, '#5C260B');
          faceGrad.addColorStop(1, '#3B1806');
          ctx.fillStyle = faceGrad;
          ctx.fillRect(-700, edge - 10, 2120, 32);
        } else {
          faceGrad.addColorStop(0, '#3B1806');
          faceGrad.addColorStop(1, '#5C260B');
          ctx.fillStyle = faceGrad;
          ctx.fillRect(-700, edge - 22, 2120, 28);
        }

        // Warm ochre cliff top surface (bleeds infinitely outward!)
        const topGrad = ctx.createLinearGradient(0, isTop ? -300 : edge, 0, isTop ? edge : 1300);
        if (isTop) {
          topGrad.addColorStop(0, '#7C3E18');
          topGrad.addColorStop(0.7, '#C2743C');
          topGrad.addColorStop(1, '#DF9759');
          ctx.fillStyle = topGrad;
          ctx.fillRect(-700, -600, 2120, edge + 590);
        } else {
          topGrad.addColorStop(0, '#DF9759');
          topGrad.addColorStop(0.3, '#C2743C');
          topGrad.addColorStop(1, '#7C3E18');
          ctx.fillStyle = topGrad;
          ctx.fillRect(-700, edge, 2120, 1560);
        }

        // Smooth painterly washes (ZERO speckled dot noise!)
        const wash = getSurfaceGrainPattern(ctx, 'stone');
        if (wash) {
          ctx.fillStyle = wash;
          if (isTop) ctx.fillRect(-700, -600, 2120, edge + 590);
          else ctx.fillRect(-700, edge, 2120, 1560);
        }

        // Beveled sandy rim lip
        ctx.fillStyle = isTop ? '#F6C28B' : '#EAB076';
        ctx.fillRect(-700, isTop ? edge - 20 : edge, 2120, 12);

        // Team-colored painted wooden danger planks along the canyon edge
        const plankCol = isTop ? '#DC2626' : '#0284C7';
        const plankDark = isTop ? '#991B1B' : '#0369A1';
        for (let x = 90; x <= W - 150; x += 68) {
          const py = isTop ? edge - 36 : edge + 14;
          ctx.fillStyle = plankDark;
          ctx.fillRect(x, py + 4, 62, 18);
          ctx.fillStyle = plankCol;
          ctx.strokeStyle = 'rgba(255,255,255,0.45)';
          ctx.lineWidth = 1.5;
          ctx.fillRect(x, py, 62, 16);
          ctx.strokeRect(x, py, 62, 16);
        }

        // Stepping lane path down the center for the stickmen
        const laneY = isTop ? -300 : edge + 34;
        const laneH = isTop ? edge + 264 : 620;
        ctx.fillStyle = 'rgba(254,243,199,0.22)';
        ctx.fillRect(W / 2 - 48, laneY, 96, laneH);
        ctx.strokeStyle = 'rgba(120,53,15,0.22)';
        ctx.lineWidth = 2;
        ctx.strokeRect(W / 2 - 48, laneY, 96, laneH);

        // Natural pebbles & canyon grass tufts along edges
        const gyBase = isTop ? edge - 68 : edge + 68;
        [
          [110, 0, 1.15],
          [180, isTop ? -32 : 34, 0.95],
          [260, isTop ? -12 : 16, 1.05],
          [460, isTop ? -14 : 18, 1.1],
          [545, isTop ? -38 : 38, 0.9],
          [618, 0, 1.2],
          [32, isTop ? -45 : 42, 1.3],
          [688, isTop ? -25 : 28, 1.25],
        ].forEach(([gx, dy, sc]) => drawGrassTuft(gx, gyBase + dy, sc));

        // Scattered warm river stones
        ctx.fillStyle = 'rgba(120,60,24,0.34)';
        [
          [148, isTop ? -44 : 44, 14, 9],
          [580, isTop ? -18 : 22, 16, 10],
          [238, isTop ? -58 : 58, 10, 7],
          [495, isTop ? -62 : 60, 12, 8],
        ].forEach(([sx, dy, rx, ry]) => {
          ctx.beginPath();
          ctx.ellipse(sx, gyBase + dy, rx, ry, 0.3, 0, Math.PI * 2);
          ctx.fill();
        });
      };

      drawCliff(true);
      drawCliff(false);

      // Sturdy wooden anchor posts flanking both sides of the rope lane
      drawAnchorPost(W / 2 - 78, topEdge - 28);
      drawAnchorPost(W / 2 + 78, topEdge - 28);
      drawAnchorPost(W / 2 - 78, botEdge + 28);
      drawAnchorPost(W / 2 + 78, botEdge + 28);

      // Dashed yellow target line across the river center
      ctx.strokeStyle = 'rgba(254,240,138,0.45)';
      ctx.lineWidth = 4;
      ctx.setLineDash([14, 14]);
      ctx.beginPath();
      ctx.moveTo(60, H / 2);
      ctx.lineTo(W - 60, H / 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // ---- Braided Hemp Rope & Waving Pennant Flag ----
      const offsetY = ropePos * 125;
      const p1Y = H / 2 + 195 + offsetY;
      const p2Y = H / 2 - 195 + offsetY;

      drawBraidedRope(ctx, W / 2, p2Y - 12, p1Y + 12, 14);

      // Fluttering stitched crimson/gold victory pennant tied onto center knot
      const midY = H / 2 + offsetY;
      const wave = Math.sin(elapsed * 9) * 5;
      ctx.fillStyle = '#5C3416';
      ctx.beginPath();
      ctx.roundRect(W / 2 - 10, midY - 9, 20, 18, 6);
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(W / 2 + 8, midY - 12);
      ctx.quadraticCurveTo(W / 2 + 32, midY - 14 + wave, W / 2 + 54, midY + wave * 0.6);
      ctx.quadraticCurveTo(W / 2 + 32, midY + 14 + wave, W / 2 + 8, midY + 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Straining top-down 3D stickmen
      drawTopDownStickman(ctx, {
        x: W / 2,
        y: p2Y,
        r: 25,
        facing: Math.PI / 2,
        speed: 190 + Math.abs(ropeVel) * 320,
        walkPhase: elapsed * 11,
        hex: '#FF3B30',
        darkHex: '#B91C1C',
        lightHex: '#FCA5A5',
        elapsed,
      });

      drawTopDownStickman(ctx, {
        x: W / 2,
        y: p1Y,
        r: 25,
        facing: -Math.PI / 2,
        speed: 190 + Math.abs(ropeVel) * 320,
        walkPhase: elapsed * 11 + 1.5,
        hex: '#007AFF',
        darkHex: '#0051B3',
        lightHex: '#93C5FD',
        elapsed,
      });

      // Dust / splash puffs
      puffs.forEach((s) => {
        ctx.globalAlpha = Math.max(0, (s.life / s.maxLife) * 0.8);
        ctx.fillStyle = s.col;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r * (1.2 - s.life / s.maxLife * 0.35), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      });

      endFit();
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
    };
  }, [mode, roundKey, audio, onScoreChange, onGameOver]);

  return (
    <div className="relative w-full h-full bg-[#0E7490] overflow-hidden select-none">
      <canvas ref={canvasRef} className="block w-full h-full touch-none" />
      <TapOnlyPad
        colorHex="#007AFF"
        lightHex="#93C5FD"
        label="PULL"
        subLabel="P1 TAP"
        positionClass="bottom-4 left-4 sm:bottom-6 sm:left-6"
        onTap={() => {
          actionsRef.current.p1Pull += 1;
        }}
      />
      {mode === 'local_2p' && (
        <TapOnlyPad
          colorHex="#FF3B30"
          lightHex="#FCA5A5"
          label="PULL"
          subLabel="P2 TAP"
          flipped={flipTopPlayer}
          positionClass="top-4 right-4 sm:top-6 sm:right-6"
          onTap={() => {
            actionsRef.current.p2Pull += 1;
          }}
        />
      )}
    </div>
  );
};

// ============================================================================
// 2. RED HANDS (Warm walnut tavern table + REAL sculpted 5-finger hands!)
// ============================================================================
export const ReflexSlapDuel2P: React.FC<DuelProps> = ({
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
  const actionsRef = useRef({ p1Tap: false, p2Tap: false });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const target = 5;
    let p1Score = 0;
    let p2Score = 0;
    let attacker: 1 | 2 = 1;
    let phase: 'idle' | 'strike' | 'cooldown' = 'idle';
    let timer = 0.7;
    let finished = false;
    let elapsed = 0;
    let flashMsg = 'BLUE STRIKES!';
    let p1Ext = 0;
    let p2Ext = 0;
    let p1Dodge = 0;
    let p2Dodge = 0;
    let slapFlash = 0;
    let slapY = H / 2;
    let cpuWait = 0.9 + Math.random() * 1.4;

    const onKey = (e: KeyboardEvent) => {
      if (pausedRef.current) return;
      if (e.code === 'Space' || e.code === 'KeyW') actionsRef.current.p1Tap = true;
      if (mode === 'local_2p' && (e.code === 'Enter' || e.code === 'ArrowUp')) {
        actionsRef.current.p2Tap = true;
      }
    };
    window.addEventListener('keydown', onKey);
    onScoreChange(0, 0, 'First to 5 Hits');

    let raf = 0;
    let last = performance.now();

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      if (pausedRef.current) {
        actionsRef.current.p1Tap = false;
        actionsRef.current.p2Tap = false;
      } else {
        elapsed += dt;
        p1Ext = Math.max(0, p1Ext - dt * 3.8);
        p2Ext = Math.max(0, p2Ext - dt * 3.8);
        p1Dodge = Math.max(0, p1Dodge - dt * 3.0);
        p2Dodge = Math.max(0, p2Dodge - dt * 3.0);
        slapFlash = Math.max(0, slapFlash - dt * 3.6);
      }

      if (!finished && !pausedRef.current) {
        if (phase === 'cooldown') {
          timer -= dt;
          if (timer <= 0) {
            phase = 'idle';
            actionsRef.current.p1Tap = false;
            actionsRef.current.p2Tap = false;
            cpuWait = 0.7 + Math.random() * 1.5;
            flashMsg = attacker === 1 ? 'BLUE STRIKES!' : 'RED STRIKES!';
          }
        } else {
          if (mode === 'vs_cpu' && attacker === 2) {
            cpuWait -= dt;
            if (cpuWait <= 0) {
              actionsRef.current.p2Tap = true;
              cpuWait = 99;
            }
          }

          if (phase === 'idle') {
            const p1T = actionsRef.current.p1Tap;
            const p2T = actionsRef.current.p2Tap;
            actionsRef.current.p1Tap = false;
            actionsRef.current.p2Tap = false;

            if (attacker === 1 && p1T) {
              phase = 'strike';
              timer = 0.25;
              p1Ext = 1;
              audio.playDash();
              if (mode === 'vs_cpu' && Math.random() < 0.45) {
                setTimeout(() => {
                  actionsRef.current.p2Tap = true;
                }, 115 + Math.random() * 175);
              }
            } else if (attacker === 2 && p2T) {
              phase = 'strike';
              timer = 0.25;
              p2Ext = 1;
              audio.playDash();
            } else if (attacker === 1 && p2T) {
              p2Dodge = 1;
              p1Score += 1;
              flashMsg = 'FLINCH! +1 BLUE';
              audio.playHit();
              onScoreChange(p1Score, p2Score, flashMsg);
              if (p1Score >= target) {
                finished = true;
                onGameOver(1, 'Blue Wins Red Hands!', p1Score, p2Score);
              } else {
                phase = 'cooldown';
                timer = 0.9;
              }
            } else if (attacker === 2 && p1T) {
              p1Dodge = 1;
              p2Score += 1;
              flashMsg = 'FLINCH! +1 RED';
              audio.playHit();
              onScoreChange(p1Score, p2Score, flashMsg);
              if (p2Score >= target) {
                finished = true;
                onGameOver(2, mode === 'vs_cpu' ? 'CPU Wins Red Hands!' : 'Red Wins Red Hands!', p1Score, p2Score);
              } else {
                phase = 'cooldown';
                timer = 0.9;
              }
            }
          } else if (phase === 'strike') {
            timer -= dt;
            const defTap = attacker === 1 ? actionsRef.current.p2Tap : actionsRef.current.p1Tap;
            actionsRef.current.p1Tap = false;
            actionsRef.current.p2Tap = false;

            if (defTap) {
              if (attacker === 1) p2Dodge = 1;
              else p1Dodge = 1;
              attacker = attacker === 1 ? 2 : 1;
              flashMsg = 'DODGED! SWAP!';
              audio.playBounce();
              phase = 'cooldown';
              timer = 0.85;
            } else if (timer <= 0) {
              slapFlash = 1;
              slapY = attacker === 1 ? 395 : H - 395;
              if (attacker === 1) {
                p1Score += 1;
                flashMsg = 'SMACK! +1 BLUE';
              } else {
                p2Score += 1;
                flashMsg = 'SMACK! +1 RED';
              }
              audio.playGoal();
              onScoreChange(p1Score, p2Score, flashMsg);
              if (p1Score >= target) {
                finished = true;
                onGameOver(1, 'Blue Wins Red Hands!', p1Score, p2Score);
              } else if (p2Score >= target) {
                finished = true;
                onGameOver(2, mode === 'vs_cpu' ? 'CPU Wins Red Hands!' : 'Red Wins Red Hands!', p1Score, p2Score);
              } else {
                phase = 'cooldown';
                timer = 0.95;
              }
            }
          }
        }
      }

      // ---- Full-bleed Render ----
      const endFit = fitFullBleedCanvas(canvas, ctx, W, H);

      // Warm tavern wide-plank walnut floor/table spanning ENTIRE viewport (ZERO brown side bars!)
      const tableGrad = ctx.createRadialGradient(W / 2, H / 2, 120, W / 2, H / 2, 920);
      tableGrad.addColorStop(0, '#A35E2D');
      tableGrad.addColorStop(0.55, '#733D1B');
      tableGrad.addColorStop(1, '#3A1C0A');
      ctx.fillStyle = tableGrad;
      ctx.fillRect(-700, -600, 2120, 2160);

      // Soft organic wide-plank wood grain (NO zebra stripes!)
      const woodPat = getSurfaceGrainPattern(ctx, 'wood');
      if (woodPat) {
        ctx.fillStyle = woodPat;
        ctx.fillRect(-700, -600, 2120, 2160);
      }

      // Stitched deep-emerald felt tavern playing mat centered on table
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      ctx.roundRect(74, 152, W - 140, H - 294, 34);
      ctx.fill();

      const feltGrad = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, 440);
      feltGrad.addColorStop(0, '#1B6E43');
      feltGrad.addColorStop(1, '#0E4228');
      ctx.fillStyle = feltGrad;
      ctx.strokeStyle = '#925B2D';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.roundRect(68, 146, W - 136, H - 292, 32);
      ctx.fill();
      ctx.stroke();

      // Gold decorative stitched trim around felt mat
      ctx.strokeStyle = 'rgba(253,224,71,0.42)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.roundRect(84, 162, W - 168, H - 324, 24);
      ctx.stroke();
      ctx.setLineDash([]);

      // Brass corner rivets on mat corners
      [
        [94, 172],
        [W - 94, 172],
        [94, H - 172],
        [W - 94, H - 172],
      ].forEach(([rx, ry]) => {
        ctx.fillStyle = '#F59E0B';
        ctx.strokeStyle = '#451A03';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(rx, ry, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });

      // Decorative ceramic coffee mug coaster & shiny brass coins on wooden edge
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.arc(38, 226, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F8FAFC';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(34, 222, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#451A03';
      ctx.beginPath();
      ctx.arc(34, 222, 18, 0, Math.PI * 2);
      ctx.fill();
      [
        [W - 34, 200],
        [W - 24, 232],
        [W - 38, H - 235],
      ].forEach(([cx, cy]) => {
        ctx.fillStyle = '#FACC15';
        ctx.strokeStyle = '#92400E';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });

      // Center slap target ring medallion
      ctx.strokeStyle = slapFlash > 0 ? '#FEF08A' : 'rgba(254,243,199,0.28)';
      ctx.lineWidth = slapFlash > 0 ? 7 : 4;
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, 118, 0, Math.PI * 2);
      ctx.stroke();

      // Callout banner in center
      ctx.font = '900 28px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = 'rgba(10,36,22,0.85)';
      ctx.lineWidth = 7;
      ctx.strokeText(flashMsg, W / 2, H / 2);
      ctx.fillStyle = '#FEF08A';
      ctx.fillText(flashMsg, W / 2, H / 2);

      // Slap motion blur & comic starburst impact FX
      const p2Y = 260 + p2Ext * 155 - p2Dodge * 105;
      const p1Y = H - 260 - p1Ext * 155 + p1Dodge * 105;

      if (slapFlash > 0) {
        ctx.save();
        ctx.translate(W / 2, slapY);
        ctx.scale(1.1 + (1 - slapFlash) * 0.55, 1.1 + (1 - slapFlash) * 0.55);
        ctx.globalAlpha = slapFlash;
        ctx.fillStyle = '#FDE047';
        ctx.strokeStyle = '#DC2626';
        ctx.lineWidth = 4;
        ctx.beginPath();
        for (let i = 0; i < 16; i++) {
          const a = (i * Math.PI * 2) / 16;
          const r = i % 2 === 0 ? 84 : 44;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Real Sculpted Cartoon-3D Hands with sleeves, cuffs, thumbs, 4 fingers, and nails!
      drawSculptedHand(
        ctx,
        W / 2,
        p2Y,
        'down',
        '#DC2626',
        '#7F1D1D',
        1.18,
        attacker === 2 ? 'SLAP!' : 'DODGE',
      );

      drawSculptedHand(
        ctx,
        W / 2,
        p1Y,
        'up',
        '#2563EB',
        '#1E3A8A',
        1.18,
        attacker === 1 ? 'SLAP!' : 'DODGE',
      );

      endFit();
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
    };
  }, [mode, roundKey, audio, onScoreChange, onGameOver]);

  return (
    <div className="relative w-full h-full bg-[#4A2510] overflow-hidden select-none">
      <canvas ref={canvasRef} className="block w-full h-full touch-none" />
      <TapOnlyPad
        colorHex="#007AFF"
        lightHex="#93C5FD"
        label="TAP"
        subLabel="P1 REACT"
        positionClass="bottom-4 left-4 sm:bottom-6 sm:left-6"
        onTap={() => {
          actionsRef.current.p1Tap = true;
        }}
      />
      {mode === 'local_2p' && (
        <TapOnlyPad
          colorHex="#FF3B30"
          lightHex="#FCA5A5"
          label="TAP"
          subLabel="P2 REACT"
          flipped={flipTopPlayer}
          positionClass="top-4 right-4 sm:top-6 sm:right-6"
          onTap={() => {
            actionsRef.current.p2Tap = true;
          }}
        />
      )}
    </div>
  );
};
