import React, { useEffect, useRef, useState } from 'react';
import { ArcadeAudio } from '../../../audio/ArcadeAudio';
import {
  bounceCircleAABB,
  drawExtrudedBlock,
  drawIceCreamScoop,
  drawPenguinSpectator,
  drawPineTree,
  drawSkullTile,
  drawSoccerBall,
  drawTopDownStickman,
  raycastWalls,
  resolveCircleAABB,
} from '../../../engine/stickman25d';
import { TwoPlayerOpponentMode } from '../../../types';
import { fitFullBleedCanvas } from './duelViewport';

export interface DuelProps {
  mode: TwoPlayerOpponentMode;
  flipTopPlayer: boolean;
  audio: ArcadeAudio;
  roundKey: number;
  paused?: boolean;
  onScoreChange: (p1: number, p2: number, hint?: string) => void;
  onGameOver: (winner: 1 | 2 | 'draw', reason: string, p1Score: number, p2Score: number) => void;
}

type DuelVariant =
  | 'soccer'
  | 'sumo'
  | 'tank'
  | 'temple'
  | 'hockey'
  | 'lava';

interface StickFighter {
  x: number;
  y: number;
  vx: number;
  vy: number;
  z: number;
  vz: number;
  r: number;
  facing: number;
  walkPhase: number;
  actionTimer: number;
  cd: number;
  hp: number;
  score: number;
  hex: string;
  darkHex: string;
  lightHex: string;
  invuln: number;
}

const W = 720;
const H = 960;

/**
 * Shared floating translucent glass joystick pad for all 2P portrait face-to-face duels.
 * Lets players see the entire 2.5D top-down world right underneath their thumbs!
 */
const TransparentDuelStick: React.FC<{
  colorHex: string;
  darkHex: string;
  lightHex: string;
  label: string;
  flipped?: boolean;
  positionClass: string;
  onVector: (vx: number, vy: number) => void;
}> = ({
  colorHex,
  darkHex,
  lightHex,
  label,
  flipped = false,
  positionClass,
  onVector,
}) => {
  const knobRef = useRef<HTMLDivElement>(null);
  const touchId = useRef<number | null>(null);
  const origin = useRef({ x: 0, y: 0 });
  const [active, setActive] = useState(false);
  const maxR = 30;

  const setMove = (clientX: number, clientY: number) => {
    let dx = clientX - origin.current.x;
    let dy = clientY - origin.current.y;
    const d = Math.hypot(dx, dy);
    if (d > maxR) {
      dx = (dx / d) * maxR;
      dy = (dy / d) * maxR;
    }
    if (knobRef.current) {
      const kx = flipped ? -dx : dx;
      const ky = flipped ? -dy : dy;
      knobRef.current.style.transform = `translate3d(${kx}px, ${ky}px, 0)`;
    }
    onVector(dx / maxR, dy / maxR);
  };

  const reset = () => {
    touchId.current = null;
    setActive(false);
    if (knobRef.current) knobRef.current.style.transform = 'translate3d(0px, 0px, 0)';
    onVector(0, 0);
  };

  return (
    <div
      className={`absolute ${positionClass} z-20 flex flex-col items-center gap-1 pointer-events-none select-none ${
        flipped ? 'rotate-180' : ''
      }`}
    >
      <div
        className="relative w-[92px] h-[92px] sm:w-[104px] sm:h-[104px] rounded-full border-[2px] flex items-center justify-center pointer-events-auto touch-none cursor-grab active:cursor-grabbing"
        style={{
          borderColor: active ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.52)',
          backgroundColor: active ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.03)',
        }}
        onTouchStart={(e) => {
          e.stopPropagation();
          if (touchId.current !== null) return;
          const t = e.changedTouches[0];
          const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
          touchId.current = t.identifier;
          origin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
          setActive(true);
          setMove(t.clientX, t.clientY);
        }}
        onTouchMove={(e) => {
          e.stopPropagation();
          for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            if (t.identifier === touchId.current) setMove(t.clientX, t.clientY);
          }
        }}
        onTouchEnd={(e) => {
          e.stopPropagation();
          for (let i = 0; i < e.changedTouches.length; i++) {
            if (e.changedTouches[i].identifier === touchId.current) reset();
          }
        }}
        onTouchCancel={reset}
        onMouseDown={(e) => {
          e.preventDefault();
          const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
          origin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
          setActive(true);
          setMove(e.clientX, e.clientY);
          const onMove = (ev: MouseEvent) => setMove(ev.clientX, ev.clientY);
          const onUp = () => {
            reset();
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
          };
          window.addEventListener('mousemove', onMove);
          window.addEventListener('mouseup', onUp);
        }}
      >
        <div
          ref={knobRef}
          className="w-10 h-10 sm:w-11 sm:h-11 rounded-full border-[2.5px] border-white/95 pointer-events-none relative"
          style={{
            background: `radial-gradient(circle at 30% 28%, ${lightHex}, ${colorHex} 60%, ${darkHex})`,
            boxShadow: '0 4px 10px rgba(0,0,0,0.42)',
          }}
        >
          <span className="block absolute top-1.5 left-1.5 w-[38%] h-[28%] rounded-full bg-white/55 rotate-[-22deg]" />
        </div>
        <span className="absolute -top-4 left-1/2 -translate-x-1/2 text-[9.5px] font-display font-bold text-white/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
          {label}
        </span>
      </div>
    </div>
  );
};

const StickmanDuelEngine: React.FC<DuelProps & { variant: DuelVariant; targetPts: number }> = ({
  variant,
  targetPts,
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  paused = false,
  onScoreChange,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(Boolean(paused));
  pausedRef.current = Boolean(paused);
  const inputRef = useRef({
    p1x: 0,
    p1y: 0,
    p2x: 0,
    p2y: 0,
    p1Act: false,
    p2Act: false,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const p1: StickFighter = {
      x: W / 2,
      y: H - 230,
      vx: 0,
      vy: 0,
      z: 0,
      vz: 0,
      r: 20,
      facing: -Math.PI / 2,
      walkPhase: 0,
      actionTimer: 0,
      cd: 0,
      hp: 3,
      score: 0,
      hex: '#007AFF',
      darkHex: '#0051B3',
      lightHex: '#93C5FD',
      invuln: 0,
    };
    const p2: StickFighter = {
      x: W / 2,
      y: 230,
      vx: 0,
      vy: 0,
      z: 0,
      vz: 0,
      r: 20,
      facing: Math.PI / 2,
      walkPhase: 1.5,
      actionTimer: 0,
      cd: 0,
      hp: 3,
      score: 0,
      hex: '#FF3B30',
      darkHex: '#B91C1C',
      lightHex: '#FCA5A5',
      invuln: 0,
    };

    const ball = { x: W / 2, y: H / 2, vx: 0, vy: 0, z: 20, vz: 0, r: 15, spin: 0 };
    const relic = { x: W / 2, y: H / 2, holder: 0 };
    const arenaBounds = { x: 66, y: 76, w: W - 132, h: H - 152 };
    const shellR = 7;
    const shells: { owner: 1 | 2; x: number; y: number; vx: number; vy: number; b: number; trail: { x: number; y: number }[] }[] = [];
    const muzzleFlashes: { x: number; y: number; ang: number; life: number; maxLife: number }[] = [];
    const tankSparks: { x: number; y: number; vx: number; vy: number; r: number; col: string; life: number; maxLife: number }[] = [];
    const tankTracks: { x: number; y: number; ang: number }[] = [];
    const emitTankSparks = (x: number, y: number, col: string, count = 6, spd = 150) => {
      for (let k = 0; k < count; k++) {
        const a = Math.random() * Math.PI * 2;
        const sp = spd * (0.35 + Math.random() * 0.75);
        const life = 0.22 + Math.random() * 0.16;
        tankSparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 2.5 + Math.random() * 3.5, col, life, maxLife: life });
      }
    };
    const scoops = [
      { x: 205, y: 360, r: 54, base: '#FDE047', dark: '#CA8A04', light: '#FEF9C3', choc: false },
      { x: 515, y: 600, r: 58, base: '#FB7185', dark: '#BE123C', light: '#FECDD3', choc: true },
      { x: 510, y: 340, r: 44, base: '#4ADE80', dark: '#15803D', light: '#BBF7D0', choc: false },
      { x: 200, y: 610, r: 48, base: '#38BDF8', dark: '#0284C7', light: '#BAE6FD', choc: false },
    ];
    // Temple walls frame the sanctuary symmetrically so center relic NEVER spawns inside a wall!
    const walls =
      variant === 'temple'
        ? [
            { x: 145, y: 268, w: 120, h: 24 },
            { x: 455, y: 268, w: 120, h: 24 },
            { x: 145, y: 668, w: 120, h: 24 },
            { x: 455, y: 668, w: 120, h: 24 },
          ]
        : [
            { x: 175, y: 315, w: 120, h: 26 },
            { x: 425, y: 619, w: 120, h: 26 },
            { x: 300, y: 467, w: 120, h: 26 },
          ];

    // Lava grid for Crumble Tiles 2P
    const cols = 6;
    const rows = 8;
    const tw = 86;
    const th = 78;
    const gx = W / 2 - (cols * tw) / 2;
    const gy = H / 2 - (rows * th) / 2;
    let tiles = Array.from({ length: cols * rows }, (_, idx) => ({
      c: idx % cols,
      r: Math.floor(idx / cols),
      state: 'solid' as 'solid' | 'warn' | 'falling' | 'gone',
      timer: 0,
    }));

    const resetRoundPos = () => {
      p1.x = W / 2;
      p1.y = H - 220;
      p1.vx = 0;
      p1.vy = 0;
      p2.x = W / 2;
      p2.y = 220;
      p2.vx = 0;
      p2.vy = 0;
      ball.x = W / 2;
      ball.y = H / 2;
      ball.vx = 0;
      ball.vy = 0;
      ball.z = 26;
      shells.length = 0;
      muzzleFlashes.length = 0;
      tankSparks.length = 0;
      if (variant === 'lava') {
        tiles = Array.from({ length: cols * rows }, (_, idx) => ({
          c: idx % cols,
          r: Math.floor(idx / cols),
          state: 'solid',
          timer: 0,
        }));
      }
    };

    const keys = new Set<string>();
    const onDown = (e: KeyboardEvent) => {
      if (pausedRef.current) return;
      keys.add(e.code);
      if (e.code === 'Space' || e.code === 'KeyE') inputRef.current.p1Act = true;
      if (e.code === 'Enter' || e.code === 'Slash') inputRef.current.p2Act = true;
    };
    const onUp = (e: KeyboardEvent) => keys.delete(e.code);
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);

    let elapsed = 0;
    let shake = 0;
    let ended = false;
    let pause = 0;
    let last = performance.now();
    let raf = 0;

    const finish = (winner: 1 | 2, reason: string) => {
      if (ended) return;
      ended = true;
      audio.playVictory();
      onGameOver(winner, reason, p1.score, p2.score);
    };

    const addPoint = (who: 1 | 2, msg: string) => {
      if (who === 1) p1.score += 1;
      else p2.score += 1;
      shake = 0.65;
      audio.playGoal();
      onScoreChange(p1.score, p2.score, msg);
      if (p1.score >= targetPts) finish(1, `P1 Wins ${p1.score}-${p2.score}!`);
      else if (p2.score >= targetPts) finish(2, `${mode === 'vs_cpu' ? 'CPU' : 'P2'} Wins ${p2.score}-${p1.score}!`);
      else {
        pause = 0.9;
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.035, Math.max(0.001, (now - last) / 1000));
      last = now;
      if (!pausedRef.current) {
        elapsed += dt;
        shake = Math.max(0, shake - dt * 3);

      for (let i = muzzleFlashes.length - 1; i >= 0; i--) {
        muzzleFlashes[i].life -= dt;
        if (muzzleFlashes[i].life <= 0) muzzleFlashes.splice(i, 1);
      }
      for (let i = tankSparks.length - 1; i >= 0; i--) {
        const sp = tankSparks[i];
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vx *= Math.pow(0.16, dt);
        sp.vy *= Math.pow(0.16, dt);
        sp.life -= dt;
        if (sp.life <= 0) tankSparks.splice(i, 1);
      }

      // Keyboard merge
      let mx1 = inputRef.current.p1x;
      let my1 = inputRef.current.p1y;
      if (keys.has('KeyA')) mx1 -= 1;
      if (keys.has('KeyD')) mx1 += 1;
      if (keys.has('KeyW')) my1 -= 1;
      if (keys.has('KeyS')) my1 += 1;

      let mx2 = inputRef.current.p2x;
      let my2 = inputRef.current.p2y;
      if (mode === 'vs_cpu') {
        const tx = variant === 'soccer' || variant === 'hockey' ? ball.x : variant === 'temple' ? relic.x : p1.x;
        const ty = variant === 'soccer' || variant === 'hockey' ? ball.y - 45 : variant === 'temple' ? relic.y : p1.y;
        const dx = tx - p2.x;
        const dy = ty - p2.y;
        const d = Math.max(1, Math.hypot(dx, dy));
        mx2 = dx / d;
        my2 = dy / d;
        if (Math.hypot(p1.x - p2.x, p1.y - p2.y) < 110 && p2.cd <= 0 && variant !== 'tank') {
          inputRef.current.p2Act = true;
        }
        if (variant === 'tank' && p2.cd <= 0 && Math.random() < dt * 1.4) {
          inputRef.current.p2Act = true;
        }
      } else {
        if (keys.has('ArrowLeft')) mx2 -= 1;
        if (keys.has('ArrowRight')) mx2 += 1;
        if (keys.has('ArrowUp')) my2 -= 1;
        if (keys.has('ArrowDown')) my2 += 1;
      }

      if (!ended && pause > 0) {
        pause -= dt;
        if (pause <= 0) resetRoundPos();
      } else if (!ended) {
        const stepP = (p: StickFighter, mx: number, my: number, isP1: boolean) => {
          p.cd = Math.max(0, p.cd - dt);
          p.actionTimer = Math.max(0, p.actionTimer - dt);
          p.invuln = Math.max(0, p.invuln - dt);
          const ml = Math.hypot(mx, my);
          const nx = ml > 1 ? mx / ml : mx;
          const ny = ml > 1 ? my / ml : my;
          const spd = variant === 'hockey' ? 520 : variant === 'tank' ? 190 : 275;
          if (variant === 'hockey') {
            p.vx += nx * spd * dt;
            p.vy += ny * spd * dt;
            p.vx *= Math.pow(0.45, dt);
            p.vy *= Math.pow(0.45, dt);
          } else {
            p.vx += (nx * spd - p.vx) * Math.min(1, dt * 11);
            p.vy += (ny * spd - p.vy) * Math.min(1, dt * 11);
          }
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vz -= 980 * dt;
          p.z = Math.max(0, p.z + p.vz * dt);
          if (p.z === 0) p.vz = 0;

          const vSpd = Math.hypot(p.vx, p.vy);
          if (vSpd > 16) {
            p.walkPhase += dt * (4.5 + vSpd * 0.055);
            p.facing = Math.atan2(p.vy, p.vx);
          }

          // Smart automatic 1-finger actions (zero extra buttons needed!)
          const other = isP1 ? p2 : p1;
          let autoAct = isP1 ? inputRef.current.p1Act : inputRef.current.p2Act;
          if (!autoAct && p.cd <= 0) {
            if (variant === 'tank') {
              autoAct = true;
            } else if (variant === 'soccer' || variant === 'hockey') {
              if (Math.hypot(ball.x - p.x, ball.y - p.y) < p.r + ball.r + 16 && vSpd > 60) {
                autoAct = true;
              }
            } else if (variant === 'sumo') {
              if (Math.hypot(other.x - p.x, other.y - p.y) < 76) {
                autoAct = true;
              }
            } else if (variant === 'temple') {
              if (ml > 0.88) {
                autoAct = true;
              }
            } else if (variant === 'lava' && p.z <= 1 && vSpd > 90) {
              const lookX = p.x + Math.cos(p.facing) * 48;
              const lookY = p.y + Math.sin(p.facing) * 48;
              const lc = Math.floor((lookX - gx) / tw);
              const lr = Math.floor((lookY - gy) / th);
              const nextTile = lc >= 0 && lc < cols && lr >= 0 && lr < rows ? tiles[lr * cols + lc] : null;
              if (nextTile && (nextTile.state === 'gone' || nextTile.state === 'falling')) {
                p.cd = 0.72;
                p.vz = 330;
                p.vx += Math.cos(p.facing) * 200;
                p.vy += Math.sin(p.facing) * 200;
                audio.playJump();
              }
            }
          }

          if (autoAct && p.cd <= 0) {
            if (isP1) inputRef.current.p1Act = false;
            else inputRef.current.p2Act = false;
            p.cd = variant === 'tank' ? 0.68 : variant === 'temple' ? 1.05 : 0.58;
            p.actionTimer = 0.24;
            if (variant === 'tank') {
              const fx = Math.cos(p.facing);
              const fy = Math.sin(p.facing);
              const muzzleMax = 32;
              const ray = raycastWalls(p.x, p.y, fx, fy, muzzleMax, walls, arenaBounds);
              if (ray.blocked && ray.dist < muzzleMax - 2) {
                const hx = p.x + fx * Math.max(8, ray.dist - 2);
                const hy = p.y + fy * Math.max(8, ray.dist - 2);
                muzzleFlashes.push({ x: hx, y: hy, ang: p.facing, life: 0.1, maxLife: 0.1 });
                emitTankSparks(hx, hy, '#FDE047', 6, 125);
                audio.playHit();
              } else {
                const sx = p.x + fx * 28;
                const sy = p.y + fy * 28;
                muzzleFlashes.push({ x: sx, y: sy, ang: p.facing, life: 0.1, maxLife: 0.1 });
                shells.push({
                  owner: isP1 ? 1 : 2,
                  x: sx,
                  y: sy,
                  vx: fx * 480,
                  vy: fy * 480,
                  b: 2,
                  trail: [],
                });
                emitTankSparks(sx, sy, '#FEF08A', 4, 110);
                audio.playLaser();
              }
            } else {
              const boost = variant === 'temple' ? 250 : 320;
              p.vx += Math.cos(p.facing) * boost;
              p.vy += Math.sin(p.facing) * boost;
              audio.playDash();
              if (variant === 'soccer' || variant === 'hockey') {
                const d = Math.hypot(ball.x - p.x, ball.y - p.y);
                if (d < p.r + ball.r + 36) {
                  const bl = Math.max(1, d);
                  ball.vx = ((ball.x - p.x) / bl) * 650;
                  ball.vy = ((ball.y - p.y) / bl) * 650;
                  ball.vz = variant === 'soccer' ? 140 : 0;
                  audio.playBounce();
                }
              }
            }
          }

          if (variant === 'tank' && vSpd > 22 && Math.random() < dt * 14) {
            tankTracks.push({ x: p.x, y: p.y, ang: p.facing });
            if (tankTracks.length > 70) tankTracks.shift();
          }

          if (variant !== 'sumo' && variant !== 'lava') {
            p.x = Math.max(arenaBounds.x + p.r, Math.min(arenaBounds.x + arenaBounds.w - p.r, p.x));
            p.y = Math.max(arenaBounds.y + p.r, Math.min(arenaBounds.y + arenaBounds.h - p.r, p.y));
          }
          if (variant === 'tank' || variant === 'temple') {
            walls.forEach((w) => {
              const res = resolveCircleAABB(p.x, p.y, p.r, w);
              if (res.hit) {
                p.x = res.x;
                p.y = res.y;
              }
            });
          }
          if (variant === 'hockey') {
            scoops.forEach((sc) => {
              const dx = p.x - sc.x;
              const dy = p.y - sc.y;
              const d = Math.hypot(dx, dy);
              if (d > 0.01 && d < p.r + sc.r) {
                const nx2 = dx / d;
                const ny2 = dy / d;
                p.x = sc.x + nx2 * (p.r + sc.r);
                p.y = sc.y + ny2 * (p.r + sc.r);
                p.vx = nx2 * 290;
                p.vy = ny2 * 290;
                audio.playBounce();
              }
            });
          }
        };

        stepP(p1, mx1, my1, true);
        stepP(p2, mx2, my2, false);

        // Player collision bounce
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.01 && d < p1.r + p2.r) {
          const nx = dx / d;
          const ny = dy / d;
          const ov = (p1.r + p2.r - d) * 0.5;
          p1.x -= nx * ov;
          p1.y -= ny * ov;
          p2.x += nx * ov;
          p2.y += ny * ov;
          const force = variant === 'sumo' ? 320 : 140;
          p1.vx -= nx * force;
          p1.vy -= ny * force;
          p2.vx += nx * force;
          p2.vy += ny * force;
          if (variant === 'temple') {
            if (relic.holder === 1 && p2.invuln <= 0) {
              relic.holder = 2;
              p1.invuln = 0.8;
              p2.invuln = 0.8;
              audio.playHit();
            } else if (relic.holder === 2 && p1.invuln <= 0) {
              relic.holder = 1;
              p1.invuln = 0.8;
              p2.invuln = 0.8;
              audio.playHit();
            }
          }
        }

        // Variant-specific mechanics
        if (variant === 'soccer' || variant === 'hockey') {
          [p1, p2].forEach((p) => {
            const bdx = ball.x - p.x;
            const bdy = ball.y - p.y;
            const bd = Math.hypot(bdx, bdy);
            if (bd > 0.01 && bd < p.r + ball.r) {
              const nx = bdx / bd;
              const ny = bdy / bd;
              ball.x = p.x + nx * (p.r + ball.r + 1);
              ball.y = p.y + ny * (p.r + ball.r + 1);
              const sp = Math.max(220, Math.hypot(p.vx, p.vy) * 1.5);
              ball.vx = nx * sp;
              ball.vy = ny * sp;
              audio.playWoodTap();
            }
          });
          if (variant === 'hockey') {
            scoops.forEach((sc) => {
              const bdx = ball.x - sc.x;
              const bdy = ball.y - sc.y;
              const bd = Math.hypot(bdx, bdy);
              if (bd > 0.01 && bd < ball.r + sc.r) {
                const nx = bdx / bd;
                const ny = bdy / bd;
                ball.x = sc.x + nx * (ball.r + sc.r);
                ball.y = sc.y + ny * (ball.r + sc.r);
                const sp = Math.max(280, Math.hypot(ball.vx, ball.vy));
                ball.vx = nx * sp;
                ball.vy = ny * sp;
                audio.playBounce();
              }
            });
          }
          ball.x += ball.vx * dt;
          ball.y += ball.vy * dt;
          ball.z = Math.max(0, ball.z + ball.vz * dt);
          ball.vz -= 640 * dt;
          if (ball.z === 0) ball.vz = 0;
          ball.vx *= Math.pow(variant === 'hockey' ? 0.72 : 0.34, dt);
          ball.vy *= Math.pow(variant === 'hockey' ? 0.72 : 0.34, dt);
          ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.03;

          if (ball.x < 66 + ball.r) {
            ball.x = 66 + ball.r;
            ball.vx = Math.abs(ball.vx) * 0.85;
          } else if (ball.x > W - 66 - ball.r) {
            ball.x = W - 66 - ball.r;
            ball.vx = -Math.abs(ball.vx) * 0.85;
          }
          const inGoal = ball.x > 250 && ball.x < 470;
          if (ball.y < 76 + ball.r) {
            if (inGoal) addPoint(1, 'GOAL! P1 SCORES!');
            else {
              ball.y = 76 + ball.r;
              ball.vy = Math.abs(ball.vy) * 0.85;
            }
          } else if (ball.y > H - 76 - ball.r) {
            if (inGoal) addPoint(2, 'GOAL! P2 SCORES!');
            else {
              ball.y = H - 76 - ball.r;
              ball.vy = -Math.abs(ball.vy) * 0.85;
            }
          }
        } else if (variant === 'sumo') {
          if (Math.hypot(p1.x - W / 2, p1.y - H / 2) > 258) addPoint(2, 'RING OUT! P2!');
          if (Math.hypot(p2.x - W / 2, p2.y - H / 2) > 258) addPoint(1, 'RING OUT! P1!');
        } else if (variant === 'lava') {
          tiles.forEach((t) => {
            if (t.state === 'warn') {
              t.timer += dt;
              if (t.timer > 0.8) {
                t.state = 'falling';
                t.timer = 0;
              }
            } else if (t.state === 'falling') {
              t.timer += dt;
              if (t.timer > 0.42) t.state = 'gone';
            }
          });
          [p1, p2].forEach((p, idx) => {
            const c = Math.floor((p.x - gx) / tw);
            const r = Math.floor((p.y - gy) / th);
            const tile = c >= 0 && c < cols && r >= 0 && r < rows ? tiles[r * cols + c] : null;
            if (!tile || tile.state === 'gone') addPoint(idx === 0 ? 2 : 1, 'LAVA DROP!');
            else if (tile.state === 'solid') tile.state = 'warn';
          });
        } else if (variant === 'temple') {
          if (relic.holder === 0) {
            if (Math.hypot(p1.x - relic.x, p1.y - relic.y) < 36) relic.holder = 1;
            else if (Math.hypot(p2.x - relic.x, p2.y - relic.y) < 36) relic.holder = 2;
          } else {
            const h = relic.holder === 1 ? p1 : p2;
            relic.x = h.x;
            relic.y = h.y;
            const prev = Math.floor(h.score);
            h.score += dt * 1.4;
            if (Math.floor(h.score) > prev) onScoreChange(Math.floor(p1.score), Math.floor(p2.score), 'Hold the Relic!');
            if (p1.score >= targetPts) finish(1, 'P1 Claimed the Relic!');
            if (p2.score >= targetPts) finish(2, `${mode === 'vs_cpu' ? 'CPU' : 'P2'} Claimed the Relic!`);
          }
        } else if (variant === 'tank') {
          const subSteps = 4;
          const subDt = dt / subSteps;
          for (let i = shells.length - 1; i >= 0; i--) {
            const s = shells[i];
            s.trail.push({ x: s.x, y: s.y });
            if (s.trail.length > 6) s.trail.shift();

            let scored = false;
            for (let step = 0; step < subSteps; step++) {
              s.x += s.vx * subDt;
              s.y += s.vy * subDt;

              if (s.x - shellR < arenaBounds.x) {
                s.x = arenaBounds.x + shellR;
                s.vx = Math.abs(s.vx);
                s.b--;
                emitTankSparks(arenaBounds.x + 2, s.y, '#FDE68A', 4, 110);
              } else if (s.x + shellR > arenaBounds.x + arenaBounds.w) {
                s.x = arenaBounds.x + arenaBounds.w - shellR;
                s.vx = -Math.abs(s.vx);
                s.b--;
                emitTankSparks(arenaBounds.x + arenaBounds.w - 2, s.y, '#FDE68A', 4, 110);
              }
              if (s.y - shellR < arenaBounds.y) {
                s.y = arenaBounds.y + shellR;
                s.vy = Math.abs(s.vy);
                s.b--;
                emitTankSparks(s.x, arenaBounds.y + 2, '#FDE68A', 4, 110);
              } else if (s.y + shellR > arenaBounds.y + arenaBounds.h) {
                s.y = arenaBounds.y + arenaBounds.h - shellR;
                s.vy = -Math.abs(s.vy);
                s.b--;
                emitTankSparks(s.x, arenaBounds.y + arenaBounds.h - 2, '#FDE68A', 4, 110);
              }

              for (const w of walls) {
                const hit = bounceCircleAABB(s.x, s.y, s.vx, s.vy, shellR, w);
                if (hit.hit) {
                  s.x = hit.x;
                  s.y = hit.y;
                  s.vx = hit.vx;
                  s.vy = hit.vy;
                  s.b--;
                  emitTankSparks(hit.hitX, hit.hitY, '#FEF08A', 4, 120);
                }
              }

              if (s.b < 0) break;

              if (s.owner !== 1 && Math.hypot(s.x - p1.x, s.y - p1.y) < p1.r + shellR) {
                emitTankSparks(p1.x, p1.y, '#F97316', 16, 220);
                shells.splice(i, 1);
                addPoint(2, 'DIRECT HIT!');
                scored = true;
                break;
              }
              if (s.owner !== 2 && Math.hypot(s.x - p2.x, s.y - p2.y) < p2.r + shellR) {
                emitTankSparks(p2.x, p2.y, '#F97316', 16, 220);
                shells.splice(i, 1);
                addPoint(1, 'DIRECT HIT!');
                scored = true;
                break;
              }
            }
            if (!scored && s.b < 0) shells.splice(i, 1);
          }
        }
      }
      } else {
        inputRef.current.p1Act = false;
        inputRef.current.p2Act = false;
      }

      // ---- RENDER ----
      const endFit = fitFullBleedCanvas(canvas, ctx, W, H);
      ctx.save();
      const sx = shake > 0 ? (Math.random() - 0.5) * shake * 12 : 0;
      const sy = shake > 0 ? (Math.random() - 0.5) * shake * 12 : 0;
      ctx.translate(sx, sy);

      if (variant === 'soccer') {
        ctx.fillStyle = '#145A1A';
        ctx.fillRect(-700, -600, 2120, 2160);
        const sh = (H - 152) / 10;
        for (let i = 0; i < 10; i++) {
          ctx.fillStyle = i % 2 === 0 ? '#2E9E2E' : '#248725';
          ctx.fillRect(66, 76 + i * sh, W - 132, sh + 1);
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.92)';
        ctx.lineWidth = 4;
        ctx.strokeRect(66, 76, W - 132, H - 152);
        ctx.beginPath();
        ctx.moveTo(66, H / 2);
        ctx.lineTo(W - 66, H / 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(W / 2, H / 2, 74, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 6;
        ctx.strokeRect(250, 32, 220, 44);
        ctx.strokeRect(250, H - 76, 220, 44);
        drawSoccerBall(ctx, ball.x, ball.y, ball.z, ball.r, ball.spin);
      } else if (variant === 'hockey') {
        const bg = ctx.createRadialGradient(W / 2, H / 2, 90, W / 2, H / 2, 620);
        bg.addColorStop(0, '#F0F9FF');
        bg.addColorStop(1, '#7DD3FC');
        ctx.fillStyle = bg;
        ctx.fillRect(-700, -600, 2120, 2160);
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.roundRect(50, 60, W - 100, H - 120, 28);
        ctx.fill();
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.roundRect(66, 76, W - 132, H - 152, 22);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(66, H / 2);
        ctx.lineTo(W - 66, H / 2);
        ctx.stroke();
        drawPineTree(ctx, 32, 160, 28);
        drawPineTree(ctx, W - 32, H - 160, 28);
        drawPenguinSpectator(ctx, 32, H / 2, elapsed, 0);
        drawPenguinSpectator(ctx, W - 32, H / 2, elapsed, 2);
        scoops.forEach((sc) => drawIceCreamScoop(ctx, sc.x, sc.y, sc.r, sc.base, sc.dark, sc.light, sc.choc));
        ctx.fillStyle = '#0F172A';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (variant === 'lava') {
        const l = ctx.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, 760);
        l.addColorStop(0, '#FDBA74');
        l.addColorStop(0.5, '#F97316');
        l.addColorStop(1, '#7C2D12');
        ctx.fillStyle = l;
        ctx.fillRect(-700, -600, 2120, 2160);
        tiles.forEach((t) =>
          drawSkullTile(
            ctx,
            gx + t.c * tw,
            gy + t.r * th,
            tw,
            th,
            t.state,
            t.state === 'warn' ? t.timer / 0.8 : t.state === 'falling' ? t.timer / 0.42 : 0,
          ),
        );
      } else if (variant === 'sumo') {
        const bg = ctx.createRadialGradient(W / 2, H / 2, 100, W / 2, H / 2, 760);
        bg.addColorStop(0, '#58B6F0');
        bg.addColorStop(1, '#1DA1E8');
        ctx.fillStyle = bg;
        ctx.fillRect(-700, -600, 2120, 2160);
        ctx.fillStyle = 'rgba(35,42,50,0.28)';
        ctx.beginPath();
        ctx.arc(W / 2, H / 2 + 22, 265, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFF9E8';
        ctx.strokeStyle = '#232A32';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.arc(W / 2, H / 2, 255, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#F5B422';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(W / 2, H / 2, 120, 0, Math.PI * 2);
        ctx.stroke();
      } else if (variant === 'temple') {
        // Rich full-bleed Egyptian sandstone sanctuary matching Temple Maze!
        const hallGrad = ctx.createRadialGradient(W / 2, H / 2, 160, W / 2, H / 2, 860);
        hallGrad.addColorStop(0, '#3D2212');
        hallGrad.addColorStop(0.55, '#26140A');
        hallGrad.addColorStop(1, '#120904');
        ctx.fillStyle = hallGrad;
        ctx.fillRect(-700, -600, 2120, 2160);

        // Subtle outer flagstones bleeding edge-to-edge
        ctx.strokeStyle = 'rgba(0,0,0,0.28)';
        ctx.lineWidth = 2;
        for (let x = -600; x <= 1320; x += 84) {
          ctx.beginPath();
          ctx.moveTo(x, -600);
          ctx.lineTo(x, 1560);
          ctx.stroke();
        }
        for (let y = -600; y <= 1560; y += 84) {
          ctx.beginPath();
          ctx.moveTo(-600, y);
          ctx.lineTo(1320, y);
          ctx.stroke();
        }

        // Playable sunlit sandstone court
        ctx.fillStyle = 'rgba(0,0,0,0.48)';
        ctx.fillRect(58, 72, W - 110, H - 134);
        const floorGrad = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, 480);
        floorGrad.addColorStop(0, '#D49A62');
        floorGrad.addColorStop(0.55, '#AE7340');
        floorGrad.addColorStop(1, '#7A4A24');
        ctx.fillStyle = floorGrad;
        ctx.fillRect(66, 76, W - 132, H - 152);

        // Carved sandstone tile grid
        for (let x = 66; x < W - 66; x += 74) {
          for (let y = 76; y < H - 76; y += 74) {
            const alt = ((x + y) / 74) % 2 === 0;
            ctx.fillStyle = alt ? 'rgba(255,224,180,0.06)' : 'rgba(43,24,13,0.06)';
            ctx.fillRect(x, y, Math.min(74, W - 66 - x), Math.min(74, H - 76 - y));
            ctx.strokeStyle = 'rgba(43,24,13,0.22)';
            ctx.lineWidth = 1.6;
            ctx.strokeRect(x, y, Math.min(74, W - 66 - x), Math.min(74, H - 76 - y));
          }
        }

        // Engraved hieroglyphic border frame
        ctx.strokeStyle = '#6B3E1D';
        ctx.lineWidth = 14;
        ctx.strokeRect(66, 76, W - 132, H - 152);
        ctx.strokeStyle = 'rgba(253,224,71,0.34)';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(82, 92, W - 164, H - 184);

        // Concentric sanctuary sun medallion
        ctx.fillStyle = 'rgba(66,34,15,0.55)';
        ctx.beginPath();
        ctx.arc(W / 2, H / 2, 138, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#6B3E1D';
        ctx.lineWidth = 8;
        ctx.stroke();
        ctx.fillStyle = 'rgba(148,88,42,0.5)';
        ctx.beginPath();
        ctx.arc(W / 2, H / 2, 112, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(253,224,71,0.36)';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Low-profile twin painted Pharaoh sarcophagi flanking the open center relic
        const drawSarc = (sx: number, sy: number, ang: number) => {
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(ang);
          drawExtrudedBlock(ctx, -18, -34, 36, 68, 5, '#B45309', '#6B3410', '#451A03', '#FCD34D');
          ctx.fillStyle = '#F59E0B';
          ctx.strokeStyle = '#451A03';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.roundRect(-12, -26, 24, 52, 11);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#1D4ED8';
          [-16, -5, 7, 18].forEach((ly) => ctx.fillRect(-10, ly, 20, 3.5));
          ctx.restore();
        };
        drawSarc(W / 2 - 86, H / 2, -0.18);
        drawSarc(W / 2 + 86, H / 2, 0.18);

        // Extruded carved sandstone cover walls
        walls.forEach((w) => {
          drawExtrudedBlock(ctx, w.x, w.y, w.w, w.h, 22, '#E5B87B', '#8F592C', '#5C3416', '#FEF08A', '#3B1E0A');
          ctx.strokeStyle = 'rgba(84,46,20,0.32)';
          ctx.lineWidth = 1.5;
          const ty = w.y - 22 * 0.42;
          for (let bx = w.x + 28; bx < w.x + w.w - 8; bx += 28) {
            ctx.beginPath();
            ctx.moveTo(bx, ty + 2);
            ctx.lineTo(bx, ty + w.h - 2);
            ctx.stroke();
          }
        });

        // Corner flickering golden fire braziers
        [
          [76, 86],
          [W - 76, 86],
          [76, H - 86],
          [W - 76, H - 86],
          [76, H / 2],
          [W - 76, H / 2],
        ].forEach(([bx, by], idx) => {
          const fl = Math.sin(elapsed * 16 + idx * 1.4) * 3;
          const g = ctx.createRadialGradient(bx, by, 4, bx, by, 82 + fl * 2);
          g.addColorStop(0, 'rgba(254,240,138,0.44)');
          g.addColorStop(0.5, 'rgba(249,115,22,0.18)');
          g.addColorStop(1, 'rgba(249,115,22,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(bx, by, 82 + fl * 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#5C3416';
          ctx.strokeStyle = '#291408';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(bx, by, 15, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#F97316';
          ctx.beginPath();
          ctx.arc(bx, by - 2, 8.5 + fl * 0.25, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.arc(bx - 1, by - 3, 4.8, 0, Math.PI * 2);
          ctx.fill();
        });

        // Glowing floating diamond soul relic
        if (relic.holder === 0) {
          const bob = Math.sin(elapsed * 5) * 4;
          const rg = ctx.createRadialGradient(relic.x, relic.y + bob, 2, relic.x, relic.y + bob, 36);
          rg.addColorStop(0, '#FFFFFF');
          rg.addColorStop(0.45, 'rgba(253,224,71,0.86)');
          rg.addColorStop(1, 'rgba(253,224,71,0)');
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.arc(relic.x, relic.y + bob, 36, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#F8FAFC';
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(relic.x, relic.y - 14 + bob);
          ctx.lineTo(relic.x + 13, relic.y + bob);
          ctx.lineTo(relic.x, relic.y + 14 + bob);
          ctx.lineTo(relic.x - 13, relic.y + bob);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#38BDF8';
          ctx.beginPath();
          ctx.moveTo(relic.x, relic.y - 7 + bob);
          ctx.lineTo(relic.x + 6, relic.y + bob);
          ctx.lineTo(relic.x, relic.y + 7 + bob);
          ctx.lineTo(relic.x - 6, relic.y + bob);
          ctx.closePath();
          ctx.fill();
        }

        // Translucent warm diagonal sunbeams
        ctx.save();
        ctx.fillStyle = 'rgba(254,243,199,0.06)';
        ctx.beginPath();
        ctx.moveTo(150, 76);
        ctx.lineTo(310, 76);
        ctx.lineTo(620, H - 76);
        ctx.lineTo(440, H - 76);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (variant === 'tank') {
        const bg = ctx.createRadialGradient(W / 2, H / 2, 120, W / 2, H / 2, 860);
        bg.addColorStop(0, '#B45309');
        bg.addColorStop(1, '#5C260B');
        ctx.fillStyle = bg;
        ctx.fillRect(-700, -600, 2120, 2160);

        // Extruded outer desert fortress perimeter walls
        drawExtrudedBlock(ctx, arenaBounds.x - 18, arenaBounds.y - 18, arenaBounds.w + 36, 18, 16, '#C8A575', '#78350F', '#451A03');
        drawExtrudedBlock(ctx, arenaBounds.x - 18, arenaBounds.y + arenaBounds.h, arenaBounds.w + 36, 18, 16, '#C8A575', '#78350F', '#451A03');
        drawExtrudedBlock(ctx, arenaBounds.x - 18, arenaBounds.y, 18, arenaBounds.h, 16, '#C8A575', '#78350F', '#451A03');
        drawExtrudedBlock(ctx, arenaBounds.x + arenaBounds.w, arenaBounds.y, 18, arenaBounds.h, 16, '#C8A575', '#78350F', '#451A03');

        // Clip sand floor, tracks, tanks, shells, muzzle fire & sparks inside fortress walls!
        ctx.save();
        ctx.beginPath();
        ctx.rect(arenaBounds.x, arenaBounds.y, arenaBounds.w, arenaBounds.h);
        ctx.clip();

        const floorGrad = ctx.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, 540);
        floorGrad.addColorStop(0, '#FDE68A');
        floorGrad.addColorStop(1, '#D99B3E');
        ctx.fillStyle = floorGrad;
        ctx.fillRect(arenaBounds.x, arenaBounds.y, arenaBounds.w, arenaBounds.h);

        // Tire tracks in sand
        ctx.fillStyle = 'rgba(120,53,15,0.22)';
        tankTracks.forEach((t) => {
          ctx.save();
          ctx.translate(t.x, t.y);
          ctx.rotate(t.ang);
          ctx.fillRect(-4, -14, 8, 6);
          ctx.fillRect(-4, 8, 8, 6);
          ctx.restore();
        });

        // Draw tanks with wall-clamped barrels so barrels NEVER poke through bunkers!
        [p1, p2].forEach((p) => {
          const fx = Math.cos(p.facing);
          const fy = Math.sin(p.facing);
          const barrelLen = Math.max(14, raycastWalls(p.x, p.y, fx, fy, 30, walls, arenaBounds).dist);
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.facing);
          ctx.fillStyle = 'rgba(0,0,0,0.34)';
          ctx.beginPath();
          ctx.roundRect(-20, -14, 44, 36, 6);
          ctx.fill();
          ctx.fillStyle = '#1E293B';
          ctx.fillRect(-20, -19, 40, 8);
          ctx.fillRect(-20, 11, 40, 8);
          ctx.fillStyle = p.hex;
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.roundRect(-18, -14, 36, 28, 6);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = p.darkHex;
          ctx.fillRect(0, -4.5, barrelLen, 9);
          ctx.strokeRect(0, -4.5, barrelLen, 9);
          ctx.fillStyle = p.lightHex;
          ctx.beginPath();
          ctx.arc(0, 0, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        });

        // Shell smoke trails & brass ricochet shells
        shells.forEach((s) => {
          s.trail.forEach((pt, idx) => {
            const al = ((idx + 1) / s.trail.length) * 0.36;
            ctx.fillStyle = `rgba(255,255,255,${al})`;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, 4.5 * ((idx + 1) / s.trail.length), 0, Math.PI * 2);
            ctx.fill();
          });
          ctx.fillStyle = '#18181B';
          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(s.x, s.y, shellR, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });

        // Muzzle fire flashes clamped strictly inside walls
        muzzleFlashes.forEach((mf) => {
          const a = Math.max(0, mf.life / mf.maxLife);
          ctx.save();
          ctx.translate(mf.x, mf.y);
          ctx.rotate(mf.ang);
          ctx.globalAlpha = a;
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.ellipse(4, 0, 12 * a + 4, 7 * a + 2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#F97316';
          ctx.beginPath();
          ctx.arc(0, 0, 6 * a + 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        tankSparks.forEach((sp) => {
          ctx.globalAlpha = Math.max(0, sp.life / sp.maxLife);
          ctx.fillStyle = sp.col;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        });

        ctx.restore();

        // Extruded masonry bunkers drawn on top so zero fire/sparks visually bleed through stone!
        walls.forEach((w) => drawExtrudedBlock(ctx, w.x, w.y, w.w, w.h, 22, '#D6B88D', '#92400E', '#78350F', '#FEF3C7'));
      }

      // Draw fighters (articulated 2.5D top-down Stickmen for non-tank variants)
      if (variant !== 'tank') {
        const drawFighter = (p: StickFighter, who: 1 | 2) => {
          drawTopDownStickman(ctx, {
            x: p.x,
            y: p.y,
            z: p.z,
            r: p.r,
            facing: p.facing,
            speed: Math.hypot(p.vx, p.vy),
            walkPhase: p.walkPhase,
            hex: p.hex,
            darkHex: p.darkHex,
            lightHex: p.lightHex,
            actionTimer: p.actionTimer,
            invuln: p.invuln,
            winterHat: variant === 'hockey',
            prop: variant === 'temple' && relic.holder === who ? 'relic' : 'none',
            hasCrown: variant === 'temple' && relic.holder === who,
            elapsed,
          });
        };
        drawFighter(p1, 1);
        drawFighter(p2, 2);
      }
      ctx.restore();
      endFit();
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [variant, mode, targetPts, roundKey, audio, onScoreChange, onGameOver]);

  return (
    <div className="relative w-full h-full bg-[#DCE8F3] overflow-hidden select-none">
      <canvas
        ref={canvasRef}
        className="block w-full h-full touch-none"
      />

      {/* Transparent Floating Corner Joystick for P1 (Blue, Bottom-Left) */}
      <TransparentDuelStick
        colorHex="#007AFF"
        darkHex="#0051B3"
        lightHex="#93C5FD"
        label="P1"
        positionClass="bottom-3 left-3 sm:bottom-5 sm:left-5"
        onVector={(vx, vy) => {
          inputRef.current.p1x = vx;
          inputRef.current.p1y = vy;
        }}
      />

      {/* Transparent Floating Corner Joystick for P2 (Red, Top-Right — face-to-face opposite P1!) */}
      {mode === 'local_2p' && (
        <TransparentDuelStick
          colorHex="#FF3B30"
          darkHex="#B91C1C"
          lightHex="#FCA5A5"
          label="P2"
          flipped={flipTopPlayer}
          positionClass="top-3 right-3 sm:top-5 sm:right-5"
          onVector={(vx, vy) => {
            inputRef.current.p2x = vx;
            inputRef.current.p2y = vy;
          }}
        />
      )}
    </div>
  );
};

export const Soccer1v1Duel: React.FC<DuelProps> = (p) => (
  <StickmanDuelEngine {...p} variant="soccer" targetPts={5} />
);
export const GladiatorSumoDuel: React.FC<DuelProps> = (p) => (
  <StickmanDuelEngine {...p} variant="sumo" targetPts={3} />
);
export const TankClashDuel: React.FC<DuelProps> = (p) => (
  <StickmanDuelEngine {...p} variant="tank" targetPts={5} />
);
export const TempleGemDuel: React.FC<DuelProps> = (p) => (
  <StickmanDuelEngine {...p} variant="temple" targetPts={20} />
);
export const IceHockeyDuel: React.FC<DuelProps> = (p) => (
  <StickmanDuelEngine {...p} variant="hockey" targetPts={5} />
);
export const LavaDuel2P: React.FC<DuelProps> = (p) => (
  <StickmanDuelEngine {...p} variant="lava" targetPts={3} />
);
