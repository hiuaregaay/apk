import React, { useEffect, useRef } from 'react';
import { TwoPlayerGameProps } from '../TwoPlayerProps';

interface PoolBall {
  id: number; // 0 = cue, 1..4 = blue/solids, 5..8 = red/stripes, 9 = 8-ball
  x: number;
  y: number;
  vx: number;
  vy: number;
  pocketed: boolean;
  col: string;
  darkCol: string;
  lightCol: string;
  stripe: boolean;
  rollAngle: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  col: string;
  size: number;
}

interface PopText {
  x: number;
  y: number;
  text: string;
  col: string;
  life: number;
}

export const PoolDuel2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer = false,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 440;
    const H = 640;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    const RAIL = 34;
    const R = 13.5;
    const POCKET_R = 23;
    const pockets = [
      { x: RAIL + 2, y: RAIL + 2, corner: true },
      { x: W - RAIL - 2, y: RAIL + 2, corner: true },
      { x: RAIL - 4, y: H / 2, corner: false },
      { x: W - RAIL + 4, y: H / 2, corner: false },
      { x: RAIL + 2, y: H - RAIL - 2, corner: true },
      { x: W - RAIL - 2, y: H - RAIL - 2, corner: true },
    ];

    const balls: PoolBall[] = [
      {
        id: 0,
        x: W / 2,
        y: H * 0.76,
        vx: 0,
        vy: 0,
        pocketed: false,
        col: '#F8FAFC',
        darkCol: '#CBD5E1',
        lightCol: '#FFFFFF',
        stripe: false,
        rollAngle: 0,
      },
    ];

    // Triangle rack of 9 balls (4 Blue solids, 4 Red stripes, 1 Black 8-ball)
    const rackLayout = [
      { id: 1, col: '#0EA5E9', darkCol: '#0369A1', lightCol: '#7DD3FC', stripe: false },
      { id: 5, col: '#EF4444', darkCol: '#991B1B', lightCol: '#FCA5A5', stripe: true },
      { id: 2, col: '#0284C7', darkCol: '#075985', lightCol: '#38BDF8', stripe: false },
      { id: 6, col: '#F43F5E', darkCol: '#9F1239', lightCol: '#FDA4AF', stripe: true },
      { id: 9, col: '#18181B', darkCol: '#09090B', lightCol: '#52525B', stripe: false }, // 8-ball center
      { id: 3, col: '#2563EB', darkCol: '#1E3A8A', lightCol: '#93C5FD', stripe: false },
      { id: 7, col: '#DC2626', darkCol: '#7F1D1D', lightCol: '#F87171', stripe: true },
      { id: 4, col: '#06B6D4', darkCol: '#0E7490', lightCol: '#67E8F9', stripe: false },
      { id: 8, col: '#E11D48', darkCol: '#881337', lightCol: '#FB7185', stripe: true },
    ];

    let idx = 0;
    const rows = [1, 2, 3, 2, 1];
    for (let r = 0; r < rows.length; r++) {
      const count = rows[r];
      const ry = H * 0.27 + (r - 2) * (R * 1.84);
      for (let c = 0; c < count; c++) {
        if (idx >= rackLayout.length) break;
        const rx = W / 2 + (c - (count - 1) / 2) * (R * 2.15);
        const spec = rackLayout[idx++];
        balls.push({
          id: spec.id,
          x: rx,
          y: ry,
          vx: 0,
          vy: 0,
          pocketed: false,
          col: spec.col,
          darkCol: spec.darkCol,
          lightCol: spec.lightCol,
          stripe: spec.stripe,
          rollAngle: Math.random() * Math.PI * 2,
        });
      }
    }

    // Pre-render static rich mahogany table surface to offscreen canvas for smooth 60fps
    const tableCache = document.createElement('canvas');
    tableCache.width = W * dpr;
    tableCache.height = H * dpr;
    const tctx = tableCache.getContext('2d');
    if (tctx) {
      tctx.scale(dpr, dpr);

      // Outer deep shadow/cabinet rim
      tctx.fillStyle = '#271307';
      tctx.fillRect(0, 0, W, H);

      // Beveled mahogany frame gradient
      const woodGrad = tctx.createLinearGradient(0, 0, W, H);
      woodGrad.addColorStop(0, '#9A4A1C');
      woodGrad.addColorStop(0.28, '#7C3510');
      woodGrad.addColorStop(0.6, '#5E2408');
      woodGrad.addColorStop(1, '#8C4016');
      tctx.fillStyle = woodGrad;
      tctx.beginPath();
      tctx.roundRect(2, 2, W - 4, H - 4, 24);
      tctx.fill();

      // Subtle wood grain bands
      tctx.save();
      tctx.beginPath();
      tctx.roundRect(2, 2, W - 4, H - 4, 24);
      tctx.clip();
      tctx.strokeStyle = 'rgba(35, 12, 2, 0.25)';
      tctx.lineWidth = 2.5;
      for (let y = 0; y < H; y += 16) {
        tctx.beginPath();
        tctx.moveTo(0, y);
        tctx.bezierCurveTo(W * 0.3, y + 6, W * 0.7, y - 5, W, y + 2);
        tctx.stroke();
      }
      tctx.strokeStyle = 'rgba(255, 198, 125, 0.14)';
      tctx.lineWidth = 1.5;
      for (let y = 8; y < H; y += 22) {
        tctx.beginPath();
        tctx.moveTo(0, y);
        tctx.bezierCurveTo(W * 0.4, y - 4, W * 0.65, y + 4, W, y - 1);
        tctx.stroke();
      }
      tctx.restore();

      // Glossy top-edge wood bevel highlight
      tctx.strokeStyle = 'rgba(253, 186, 116, 0.45)';
      tctx.lineWidth = 3;
      tctx.beginPath();
      tctx.roundRect(5, 5, W - 10, H - 10, 22);
      tctx.stroke();

      // Outer brass corner plates
      const cornerCoords = [
        [2, 2, 0],
        [W - 2, 2, Math.PI / 2],
        [W - 2, H - 2, Math.PI],
        [2, H - 2, -Math.PI / 2],
      ];
      for (const [cx, cy, rot] of cornerCoords) {
        tctx.save();
        tctx.translate(cx, cy);
        tctx.rotate(rot);
        const bg = tctx.createLinearGradient(0, 0, 52, 52);
        bg.addColorStop(0, '#FDE047');
        bg.addColorStop(0.4, '#D97706');
        bg.addColorStop(1, '#78350F');
        tctx.fillStyle = bg;
        tctx.strokeStyle = '#111111';
        tctx.lineWidth = 2.5;
        tctx.beginPath();
        tctx.moveTo(0, 22);
        tctx.arcTo(0, 0, 22, 0, 22);
        tctx.lineTo(54, 0);
        tctx.lineTo(54, 16);
        tctx.lineTo(24, 16);
        tctx.lineTo(16, 24);
        tctx.lineTo(16, 54);
        tctx.lineTo(0, 54);
        tctx.closePath();
        tctx.fill();
        tctx.stroke();
        // Brass rivet dots
        tctx.fillStyle = '#FEF08A';
        tctx.beginPath();
        tctx.arc(42, 8, 2.5, 0, Math.PI * 2);
        tctx.arc(8, 42, 2.5, 0, Math.PI * 2);
        tctx.fill();
        tctx.restore();
      }

      // Cushion dark ink surround
      tctx.fillStyle = '#111111';
      tctx.beginPath();
      tctx.roundRect(RAIL - 7, RAIL - 7, W - (RAIL - 7) * 2, H - (RAIL - 7) * 2, 12);
      tctx.fill();

      // Cushion rubber bumper bevel
      tctx.fillStyle = '#065F46';
      tctx.beginPath();
      tctx.roundRect(RAIL - 4, RAIL - 4, W - (RAIL - 4) * 2, H - (RAIL - 4) * 2, 10);
      tctx.fill();

      // Rich emerald baize felt with overhead pool lamp spotlight
      const feltGrad = tctx.createRadialGradient(W / 2, H * 0.44, 30, W / 2, H * 0.5, H * 0.58);
      feltGrad.addColorStop(0, '#10B981');
      feltGrad.addColorStop(0.55, '#059669');
      feltGrad.addColorStop(1, '#045E43');
      tctx.fillStyle = feltGrad;
      tctx.beginPath();
      tctx.roundRect(RAIL, RAIL, W - RAIL * 2, H - RAIL * 2, 7);
      tctx.fill();

      // Felt fine woven grain texture dots
      tctx.fillStyle = 'rgba(255,255,255,0.035)';
      for (let i = 0; i < 650; i++) {
        const fx = RAIL + ((i * 73) % (W - RAIL * 2));
        const fy = RAIL + ((i * 137) % (H - RAIL * 2));
        tctx.fillRect(fx, fy, 1.5, 1.5);
      }

      // Inner cushion drop shadow onto felt
      tctx.strokeStyle = 'rgba(2, 44, 34, 0.55)';
      tctx.lineWidth = 8;
      tctx.beginPath();
      tctx.roundRect(RAIL + 1, RAIL + 1, W - RAIL * 2 - 2, H - RAIL * 2 - 2, 6);
      tctx.stroke();

      // crisp rail lip
      tctx.strokeStyle = '#34D399';
      tctx.lineWidth = 1.5;
      tctx.globalAlpha = 0.35;
      tctx.beginPath();
      tctx.roundRect(RAIL + 4, RAIL + 4, W - RAIL * 2 - 8, H - RAIL * 2 - 8, 5);
      tctx.stroke();
      tctx.globalAlpha = 1;

      // Baize markings: baulk line, D semicircle, foot spot
      tctx.strokeStyle = 'rgba(255,255,255,0.22)';
      tctx.lineWidth = 2;
      tctx.beginPath();
      tctx.moveTo(RAIL + 6, H * 0.76);
      tctx.lineTo(W - RAIL - 6, H * 0.76);
      tctx.stroke();

      tctx.beginPath();
      tctx.arc(W / 2, H * 0.76, 56, 0, Math.PI, false);
      tctx.stroke();

      // Foot spot & center emblem ring
      tctx.strokeStyle = 'rgba(255,255,255,0.12)';
      tctx.beginPath();
      tctx.arc(W / 2, H / 2, 34, 0, Math.PI * 2);
      tctx.stroke();

      tctx.fillStyle = 'rgba(255,255,255,0.35)';
      tctx.beginPath();
      tctx.arc(W / 2, H * 0.27, 4, 0, Math.PI * 2);
      tctx.arc(W / 2, H * 0.76, 3.5, 0, Math.PI * 2);
      tctx.fill();

      // Pearl diamond sights along wooden rails
      const drawDiamond = (dx: number, dy: number, horizontal: boolean) => {
        tctx.save();
        tctx.translate(dx, dy);
        tctx.fillStyle = '#FEF3C7';
        tctx.strokeStyle = '#111111';
        tctx.lineWidth = 1.4;
        tctx.beginPath();
        if (horizontal) {
          tctx.moveTo(0, -4.5);
          tctx.lineTo(3.5, 0);
          tctx.lineTo(0, 4.5);
          tctx.lineTo(-3.5, 0);
        } else {
          tctx.moveTo(-4.5, 0);
          tctx.lineTo(0, -3.5);
          tctx.lineTo(4.5, 0);
          tctx.lineTo(0, 3.5);
        }
        tctx.closePath();
        tctx.fill();
        tctx.stroke();
        tctx.restore();
      };

      const sideYs = [H * 0.16, H * 0.27, H * 0.38, H * 0.62, H * 0.73, H * 0.84];
      for (const sy of sideYs) {
        drawDiamond(16, sy, false);
        drawDiamond(W - 16, sy, false);
      }
      const endXs = [W * 0.28, W * 0.5, W * 0.72];
      for (const ex of endXs) {
        drawDiamond(ex, 16, true);
        drawDiamond(ex, H - 16, true);
      }

      // Leather & deep recessed pockets
      for (const pk of pockets) {
        // Outer leather lip
        tctx.fillStyle = '#451A03';
        tctx.strokeStyle = '#111111';
        tctx.lineWidth = 3;
        tctx.beginPath();
        tctx.arc(pk.x, pk.y, POCKET_R + 5, 0, Math.PI * 2);
        tctx.fill();
        tctx.stroke();

        // Dark cavity
        const pg = tctx.createRadialGradient(pk.x, pk.y + 3, 2, pk.x, pk.y, POCKET_R);
        pg.addColorStop(0, '#020617');
        pg.addColorStop(0.75, '#0F172A');
        pg.addColorStop(1, '#1E293B');
        tctx.fillStyle = pg;
        tctx.beginPath();
        tctx.arc(pk.x, pk.y, POCKET_R, 0, Math.PI * 2);
        tctx.fill();

        // Subtle net mesh lines inside pocket
        tctx.save();
        tctx.beginPath();
        tctx.arc(pk.x, pk.y, POCKET_R - 2, 0, Math.PI * 2);
        tctx.clip();
        tctx.strokeStyle = 'rgba(148,163,184,0.18)';
        tctx.lineWidth = 1.2;
        for (let m = -POCKET_R; m <= POCKET_R; m += 7) {
          tctx.beginPath();
          tctx.moveTo(pk.x + m, pk.y - POCKET_R);
          tctx.lineTo(pk.x + m, pk.y + POCKET_R);
          tctx.stroke();
        }
        tctx.restore();
      }
    }

    let turn: 1 | 2 = 1;
    let ballsMoving = false;
    let aiming = false;
    let aimPt = { x: 0, y: 0 };
    let scoredThisShot = false;
    let scratchedThisShot = false;
    let finished = false;
    let cpuWait = 0;
    let shake = 0;
    const sparks: Spark[] = [];
    const pops: PopText[] = [];

    const spawnSparks = (x: number, y: number, col: string, count = 8, speed = 130) => {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = speed * (0.4 + Math.random() * 0.8);
        sparks.push({
          x,
          y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s,
          life: 0.28 + Math.random() * 0.16,
          maxLife: 0.44,
          col,
          size: 2.5 + Math.random() * 3,
        });
      }
    };

    const getScores = () => {
      const s1 = balls.filter((b) => b.id >= 1 && b.id <= 4 && b.pocketed).length;
      const s2 = balls.filter((b) => b.id >= 5 && b.id <= 8 && b.pocketed).length;
      return { s1, s2 };
    };

    onScoreChange(0, 0, 'Blue Shot');

    const toBoard = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / rect.width) * W,
        y: ((clientY - rect.top) / rect.height) * H,
      };
    };

    const shootCue = (dx: number, dy: number) => {
      const dist = Math.hypot(dx, dy);
      if (dist < 14) return;
      const power = Math.min(1, dist / 140);
      const spd = 240 + power * 780;
      balls[0].vx = (dx / dist) * spd;
      balls[0].vy = (dy / dist) * spd;
      ballsMoving = true;
      scoredThisShot = false;
      scratchedThisShot = false;
      shake = 0.25 + power * 0.35;
      spawnSparks(balls[0].x - (dx / dist) * R, balls[0].y - (dy / dist) * R, '#FEF08A', 7, 90);
      audio.playHit();
    };

    const onPointerDown = (e: PointerEvent) => {
      if (finished || ballsMoving || (mode === 'vs_cpu' && turn === 2)) return;
      canvas.setPointerCapture(e.pointerId);
      aiming = true;
      aimPt = toBoard(e.clientX, e.clientY);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!aiming) return;
      aimPt = toBoard(e.clientX, e.clientY);
    };

    const onPointerUp = () => {
      if (!aiming) return;
      aiming = false;
      const cue = balls[0];
      const dx = cue.x - aimPt.x;
      const dy = cue.y - aimPt.y;
      shootCue(dx, dy);
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);

    let last = performance.now();
    let raf = 0;

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.03, Math.max(0.004, (now - last) / 1000));
      last = now;
      shake = Math.max(0, shake - dt * 3.5);

      if (!finished) {
        if (ballsMoving) {
          let anyMoving = false;
          const subSteps = 3;
          const subDt = dt / subSteps;

          for (let s = 0; s < subSteps; s++) {
            for (const b of balls) {
              if (b.pocketed) continue;
              b.x += b.vx * subDt;
              b.y += b.vy * subDt;
              b.rollAngle += Math.hypot(b.vx, b.vy) * subDt * 0.04;
              b.vx *= Math.pow(0.985, subDt * 60);
              b.vy *= Math.pow(0.985, subDt * 60);

              if (b.x - R < RAIL) {
                b.x = RAIL + R;
                b.vx = Math.abs(b.vx) * 0.88;
                if (Math.abs(b.vx) > 90) spawnSparks(RAIL, b.y, '#6EE7B7', 3, 70);
              } else if (b.x + R > W - RAIL) {
                b.x = W - RAIL - R;
                b.vx = -Math.abs(b.vx) * 0.88;
                if (Math.abs(b.vx) > 90) spawnSparks(W - RAIL, b.y, '#6EE7B7', 3, 70);
              }
              if (b.y - R < RAIL) {
                b.y = RAIL + R;
                b.vy = Math.abs(b.vy) * 0.88;
                if (Math.abs(b.vy) > 90) spawnSparks(b.x, RAIL, '#6EE7B7', 3, 70);
              } else if (b.y + R > H - RAIL) {
                b.y = H - RAIL - R;
                b.vy = -Math.abs(b.vy) * 0.88;
                if (Math.abs(b.vy) > 90) spawnSparks(b.x, H - RAIL, '#6EE7B7', 3, 70);
              }
            }

            // Ball-to-ball collisions
            for (let i = 0; i < balls.length; i++) {
              const a = balls[i];
              if (a.pocketed) continue;
              for (let j = i + 1; j < balls.length; j++) {
                const b = balls[j];
                if (b.pocketed) continue;
                const dx = b.x - a.x;
                const dy = b.y - a.y;
                const d = Math.hypot(dx, dy);
                if (d < R * 2 && d > 0.001) {
                  const nx = dx / d;
                  const ny = dy / d;
                  const overlap = (R * 2 - d) * 0.5;
                  a.x -= nx * overlap;
                  a.y -= ny * overlap;
                  b.x += nx * overlap;
                  b.y += ny * overlap;

                  const rvx = b.vx - a.vx;
                  const rvy = b.vy - a.vy;
                  const sep = rvx * nx + rvy * ny;
                  if (sep < 0) {
                    const imp = sep * 0.94;
                    a.vx += imp * nx;
                    a.vy += imp * ny;
                    b.vx -= imp * nx;
                    b.vy -= imp * ny;
                    if (Math.abs(sep) > 40) {
                      audio.playUiClick();
                      spawnSparks((a.x + b.x) / 2, (a.y + b.y) / 2, '#FFFFFF', 5, 110);
                      if (Math.abs(sep) > 220) shake = Math.max(shake, 0.35);
                    }
                  }
                }
              }
            }

            // Pockets
            for (const b of balls) {
              if (b.pocketed) continue;
              for (const pk of pockets) {
                if (Math.hypot(b.x - pk.x, b.y - pk.y) < POCKET_R) {
                  b.pocketed = true;
                  b.vx = 0;
                  b.vy = 0;
                  audio.playCoin();
                  spawnSparks(pk.x, pk.y, '#FACC15', 14, 150);
                  shake = Math.max(shake, 0.4);
                  if (b.id === 0) {
                    scratchedThisShot = true;
                    pops.push({ x: pk.x, y: pk.y, text: 'SCRATCH!', col: '#FCA5A5', life: 0.9 });
                  } else if (b.id === 9) {
                    finished = true;
                    const { s1, s2 } = getScores();
                    const cleared = turn === 1 ? s1 === 4 : s2 === 4;
                    const winner: 1 | 2 = cleared ? turn : turn === 1 ? 2 : 1;
                    audio.playVictory();
                    onGameOver(
                      winner,
                      cleared
                        ? `${winner === 1 ? 'Blue' : 'Red'} Sinks the 8-Ball to Win!`
                        : `Early 8-Ball Scratch! ${winner === 1 ? 'Blue' : 'Red'} Wins!`,
                      s1,
                      s2,
                    );
                  } else {
                    const ownsBlue = turn === 1 && b.id <= 4;
                    const ownsRed = turn === 2 && b.id >= 5 && b.id <= 8;
                    if (ownsBlue || ownsRed) {
                      scoredThisShot = true;
                      pops.push({ x: pk.x, y: pk.y, text: 'SUNK!', col: '#FDE047', life: 0.8 });
                    }
                  }
                }
              }
            }
          }

          for (const b of balls) {
            if (b.pocketed) continue;
            if (Math.hypot(b.vx, b.vy) > 9) {
              anyMoving = true;
            } else {
              b.vx = 0;
              b.vy = 0;
            }
          }

          if (!anyMoving && !finished) {
            ballsMoving = false;
            if (scratchedThisShot) {
              balls[0].pocketed = false;
              balls[0].x = W / 2;
              balls[0].y = H * 0.76;
              balls[0].vx = 0;
              balls[0].vy = 0;
            }
            if (!scoredThisShot || scratchedThisShot) {
              turn = turn === 1 ? 2 : 1;
            }
            const { s1, s2 } = getScores();
            onScoreChange(
              s1,
              s2,
              turn === 1 ? 'Blue Turn (Solids)' : mode === 'vs_cpu' ? 'CPU Aiming...' : 'Red Turn (Stripes)',
            );
            cpuWait = 0.75;
          }
        } else if (mode === 'vs_cpu' && turn === 2) {
          cpuWait -= dt;
          if (cpuWait <= 0) {
            const cue = balls[0];
            const redTarget =
              balls.find((b) => !b.pocketed && b.id >= 5 && b.id <= 8) ??
              balls.find((b) => !b.pocketed && b.id === 9);
            if (redTarget) {
              const dx = redTarget.x - cue.x + (Math.random() - 0.5) * 14;
              const dy = redTarget.y - cue.y + (Math.random() - 0.5) * 14;
              shootCue(dx, dy);
            }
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

      for (let i = pops.length - 1; i >= 0; i--) {
        pops[i].y -= 28 * dt;
        pops[i].life -= dt;
        if (pops[i].life <= 0) pops.splice(i, 1);
      }

      // Render
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const sx = shake > 0 ? (Math.random() - 0.5) * shake * 8 : 0;
      const sy = shake > 0 ? (Math.random() - 0.5) * shake * 8 : 0;
      ctx.save();
      ctx.translate(sx, sy);

      // Cached rich mahogany table
      ctx.drawImage(tableCache, 0, 0, W, H);

      // Draw balls with 3D spherical shading, stripes, crisp numbers & specular highlight
      for (const b of balls) {
        if (b.pocketed) continue;

        // Soft directional contact shadow
        const sg = ctx.createRadialGradient(b.x + 2, b.y + 5, 2, b.x + 2, b.y + 5, R + 3);
        sg.addColorStop(0, 'rgba(2, 20, 14, 0.55)');
        sg.addColorStop(1, 'rgba(2, 20, 14, 0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(b.x + 2, b.y + 5, R + 3, 0, Math.PI * 2);
        ctx.fill();

        // Clip inside ball sphere
        ctx.save();
        ctx.beginPath();
        ctx.arc(b.x, b.y, R, 0, Math.PI * 2);
        ctx.clip();

        if (b.stripe) {
          // Pearl ivory base
          const bg = ctx.createRadialGradient(b.x - 4, b.y - 5, 1, b.x, b.y, R);
          bg.addColorStop(0, '#FFFFFF');
          bg.addColorStop(0.7, '#F1F5F9');
          bg.addColorStop(1, '#94A3B8');
          ctx.fillStyle = bg;
          ctx.fillRect(b.x - R, b.y - R, R * 2, R * 2);

          // Colored stripe band rotated slightly
          ctx.save();
          ctx.translate(b.x, b.y);
          ctx.rotate(Math.sin(b.rollAngle) * 0.45);
          const sg2 = ctx.createLinearGradient(-R, 0, R, 0);
          sg2.addColorStop(0, b.darkCol);
          sg2.addColorStop(0.45, b.col);
          sg2.addColorStop(1, b.darkCol);
          ctx.fillStyle = sg2;
          ctx.fillRect(-R - 2, -6.5, R * 2 + 4, 13);
          ctx.restore();
        } else {
          const sg2 = ctx.createRadialGradient(b.x - 4.5, b.y - 5, 1.5, b.x, b.y, R * 1.1);
          sg2.addColorStop(0, b.lightCol);
          sg2.addColorStop(0.45, b.col);
          sg2.addColorStop(1, b.darkCol);
          ctx.fillStyle = sg2;
          ctx.fillRect(b.x - R, b.y - R, R * 2, R * 2);
        }

        // White number circle & crisp number
        if (b.id > 0) {
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(b.x, b.y, 6, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#111111';
          ctx.font = '800 8px "Fredoka", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(b.id === 9 ? '8' : String(b.id), b.x, b.y + 0.5);
        }

        // Subtle rim ambient shadow at bottom right
        const rimShade = ctx.createRadialGradient(b.x - 5, b.y - 5, R * 0.65, b.x, b.y, R * 1.12);
        rimShade.addColorStop(0, 'rgba(0,0,0,0)');
        rimShade.addColorStop(1, 'rgba(0,0,0,0.34)');
        ctx.fillStyle = rimShade;
        ctx.fillRect(b.x - R, b.y - R, R * 2, R * 2);

        // Crisp glossy specular highlight dot
        ctx.fillStyle = 'rgba(255,255,255,0.82)';
        ctx.beginPath();
        ctx.ellipse(b.x - 4.5, b.y - 5, 4.2, 2.5, -0.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Bold comic ink outline
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(b.x, b.y, R, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Sparks
      for (const sp of sparks) {
        const alpha = Math.max(0, sp.life / sp.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = sp.col;
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size * alpha, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Aiming cue stick & bounce guide
      if (aiming && !balls[0].pocketed) {
        const cue = balls[0];
        const dx = cue.x - aimPt.x;
        const dy = cue.y - aimPt.y;
        const len = Math.hypot(dx, dy);
        if (len > 12) {
          const nx = dx / len;
          const ny = dy / len;
          const power = Math.min(1, len / 140);

          // Cast forward aim ray to first ball or rail
          let hitT = 140 + power * 130;
          let hitBall: PoolBall | null = null;
          for (const b of balls) {
            if (b.id === 0 || b.pocketed) continue;
            const ox = b.x - cue.x;
            const oy = b.y - cue.y;
            const proj = ox * nx + oy * ny;
            if (proj <= 0 || proj > hitT) continue;
            const perpSq = ox * ox + oy * oy - proj * proj;
            const radSum = R * 2;
            if (perpSq < radSum * radSum) {
              const t = proj - Math.sqrt(radSum * radSum - perpSq);
              if (t > 0 && t < hitT) {
                hitT = t;
                hitBall = b;
              }
            }
          }

          // Clamp to rail
          if (nx < 0) hitT = Math.min(hitT, (RAIL + R - cue.x) / nx);
          if (nx > 0) hitT = Math.min(hitT, (W - RAIL - R - cue.x) / nx);
          if (ny < 0) hitT = Math.min(hitT, (RAIL + R - cue.y) / ny);
          if (ny > 0) hitT = Math.min(hitT, (H - RAIL - R - cue.y) / ny);

          const gx = cue.x + nx * hitT;
          const gy = cue.y + ny * hitT;

          // Aim line outline + white dash
          ctx.strokeStyle = 'rgba(0,0,0,0.45)';
          ctx.lineWidth = 5;
          ctx.setLineDash([7, 7]);
          ctx.beginPath();
          ctx.moveTo(cue.x, cue.y);
          ctx.lineTo(gx, gy);
          ctx.stroke();

          ctx.strokeStyle = 'rgba(255,255,255,0.92)';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(cue.x, cue.y);
          ctx.lineTo(gx, gy);
          ctx.stroke();
          ctx.setLineDash([]);

          // Ghost impact circle
          ctx.strokeStyle = hitBall ? '#FDE047' : 'rgba(255,255,255,0.75)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(gx, gy, R, 0, Math.PI * 2);
          ctx.stroke();

          // Short target deflection indicator if hitting a ball
          if (hitBall) {
            const tx = hitBall.x - gx;
            const ty = hitBall.y - gy;
            const tl = Math.hypot(tx, ty) || 1;
            ctx.strokeStyle = '#FDE047';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(hitBall.x, hitBall.y);
            ctx.lineTo(hitBall.x + (tx / tl) * 44, hitBall.y + (ty / tl) * 44);
            ctx.stroke();
          }

          // Tapered wooden cue stick with ferrule, leather tip & team wrap
          const offset = 19 + power * 46;
          const cueAngle = Math.atan2(-ny, -nx);
          ctx.save();
          ctx.translate(cue.x, cue.y);
          ctx.rotate(cueAngle);

          // Stick shadow on felt
          ctx.fillStyle = 'rgba(0,0,0,0.28)';
          ctx.beginPath();
          ctx.moveTo(offset, 4);
          ctx.lineTo(offset + 150, 7);
          ctx.lineTo(offset + 150, 14);
          ctx.lineTo(offset, 8);
          ctx.closePath();
          ctx.fill();

          // Cue main body (tapered trapezoid)
          const stickGrad = ctx.createLinearGradient(offset, -6, offset, 6);
          stickGrad.addColorStop(0, '#FEF3C7');
          stickGrad.addColorStop(0.5, '#D97706');
          stickGrad.addColorStop(1, '#78350F');
          ctx.fillStyle = stickGrad;
          ctx.strokeStyle = '#111111';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(offset + 4, -2.8);
          ctx.lineTo(offset + 150, -5.8);
          ctx.lineTo(offset + 150, 5.8);
          ctx.lineTo(offset + 4, 2.8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Team color butt wrap
          ctx.fillStyle = turn === 1 ? '#0EA5E9' : '#EF4444';
          ctx.beginPath();
          ctx.moveTo(offset + 95, -4.6);
          ctx.lineTo(offset + 144, -5.6);
          ctx.lineTo(offset + 144, 5.6);
          ctx.lineTo(offset + 95, 4.6);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // White ferrule & blue chalk tip
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(offset + 2, -2.7, 5, 5.4);
          ctx.fillStyle = '#38BDF8';
          ctx.fillRect(offset - 1, -2.5, 3, 5);
          ctx.strokeStyle = '#111111';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(offset - 1, -2.7, 8, 5.4);

          // Power meter ring glow on cue
          const pCol = power > 0.75 ? '#EF4444' : power > 0.4 ? '#FACC15' : '#4ADE80';
          ctx.fillStyle = pCol;
          ctx.beginPath();
          ctx.arc(offset + 148, 0, 3.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // Floating Pop Texts
      for (const p of pops) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, p.life * 1.6);
        ctx.font = '800 18px "Fredoka", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 5;
        ctx.strokeText(p.text, p.x, p.y);
        ctx.fillStyle = p.col;
        ctx.fillText(p.text, p.x, p.y);
        ctx.restore();
      }

      ctx.restore(); // end shake

      // Polished brass-rimmed Turn Banner on active player's rail
      ctx.save();
      const bx = W / 2 - 96;
      const by = turn === 1 ? H - 28 : 5;
      if (turn === 2 && mode === 'local_2p' && flipTopPlayer) {
        ctx.translate(W / 2, by + 11.5);
        ctx.rotate(Math.PI);
        ctx.translate(-W / 2, -(by + 11.5));
      }
      ctx.fillStyle = '#111111';
      ctx.beginPath();
      ctx.roundRect(bx, by + 2, 192, 23, 10);
      ctx.fill();

      const bg = ctx.createLinearGradient(0, by, 0, by + 22);
      if (turn === 1) {
        bg.addColorStop(0, '#38BDF8');
        bg.addColorStop(1, '#0284C7');
      } else {
        bg.addColorStop(0, '#FB7185');
        bg.addColorStop(1, '#DC2626');
      }
      ctx.fillStyle = bg;
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(bx, by, 192, 22, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 11px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        turn === 1 ? 'BLUE TURN (SOLIDS)' : mode === 'vs_cpu' ? 'CPU TURN (STRIPES)' : 'RED TURN (STRIPES)',
        W / 2,
        by + 11.5,
      );
      ctx.restore();

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
    };
  }, [mode, flipTopPlayer, roundKey, audio, onScoreChange, onGameOver]);

  return (
    <div className="w-full h-full flex items-center justify-center p-2">
      <div className="relative h-full max-h-full aspect-[440/640] max-w-full rounded-3xl border-[4px] border-zinc-950 shadow-[0_7px_0_#111111] overflow-hidden bg-amber-950">
        <canvas ref={canvasRef} className="w-full h-full block touch-none cursor-crosshair" />
      </div>
    </div>
  );
};
