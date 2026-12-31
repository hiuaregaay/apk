import React, { useEffect, useRef } from 'react';
import { TwoPlayerGameProps } from '../TwoPlayerProps';

interface BoostPad {
  x: number;
  y: number;
  w: number;
  h: number;
  dirX: number;
  dirY: number;
}

interface SandZone {
  x: number;
  y: number;
  r: number;
}

interface HoleLayout {
  name: string;
  p1Start: { x: number; y: number };
  p2Start: { x: number; y: number };
  cup: { x: number; y: number };
  blocks: { x: number; y: number; w: number; h: number }[];
  bumpers: { x: number; y: number; r: number }[];
  boosts?: BoostPad[];
  sands?: SandZone[];
}

const HOLES: HoleLayout[] = [
  {
    name: 'Center Bumper',
    p1Start: { x: 220, y: 515 },
    p2Start: { x: 220, y: 85 },
    cup: { x: 220, y: 300 },
    blocks: [
      { x: 96, y: 205, w: 68, h: 24 },
      { x: 276, y: 371, w: 68, h: 24 },
    ],
    bumpers: [
      { x: 148, y: 300, r: 22 },
      { x: 292, y: 300, r: 22 },
    ],
    sands: [{ x: 325, y: 170, r: 34 }, { x: 115, y: 430, r: 34 }],
  },
  {
    name: 'Twin Gates',
    p1Start: { x: 120, y: 520 },
    p2Start: { x: 320, y: 80 },
    cup: { x: 220, y: 300 },
    blocks: [
      { x: 145, y: 215, w: 150, h: 22 },
      { x: 145, y: 363, w: 150, h: 22 },
    ],
    bumpers: [
      { x: 75, y: 300, r: 20 },
      { x: 365, y: 300, r: 20 },
    ],
    boosts: [
      { x: 52, y: 400, w: 46, h: 72, dirX: 0, dirY: -1 },
      { x: 342, y: 128, w: 46, h: 72, dirX: 0, dirY: 1 },
    ],
  },
  {
    name: 'Pinball Cup',
    p1Start: { x: 310, y: 518 },
    p2Start: { x: 130, y: 82 },
    cup: { x: 220, y: 300 },
    blocks: [
      { x: 64, y: 288, w: 72, h: 24 },
      { x: 304, y: 288, w: 72, h: 24 },
    ],
    bumpers: [
      { x: 220, y: 212, r: 22 },
      { x: 220, y: 388, r: 22 },
    ],
    boosts: [{ x: 196, y: 460, w: 48, h: 60, dirX: 0, dirY: -1 }],
    sands: [{ x: 220, y: 130, r: 32 }],
  },
  {
    name: 'Boost Canyon',
    p1Start: { x: 96, y: 522 },
    p2Start: { x: 344, y: 78 },
    cup: { x: 220, y: 300 },
    blocks: [
      { x: 155, y: 145, w: 28, h: 120 },
      { x: 257, y: 335, w: 28, h: 120 },
    ],
    bumpers: [
      { x: 95, y: 220, r: 20 },
      { x: 345, y: 380, r: 20 },
    ],
    boosts: [
      { x: 195, y: 440, w: 50, h: 58, dirX: 0, dirY: -1 },
      { x: 195, y: 102, w: 50, h: 58, dirX: 0, dirY: 1 },
    ],
  },
  {
    name: 'Diamond Green',
    p1Start: { x: 220, y: 528 },
    p2Start: { x: 220, y: 72 },
    cup: { x: 220, y: 300 },
    blocks: [
      { x: 64, y: 185, w: 94, h: 20 },
      { x: 282, y: 395, w: 94, h: 20 },
    ],
    bumpers: [
      { x: 220, y: 180, r: 19 },
      { x: 220, y: 420, r: 19 },
      { x: 112, y: 300, r: 19 },
      { x: 328, y: 300, r: 19 },
    ],
    sands: [
      { x: 340, y: 180, r: 32 },
      { x: 100, y: 420, r: 32 },
    ],
  },
];

export const MiniGolf2P: React.FC<TwoPlayerGameProps> = ({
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
    const H = 600;
    const PAD = 24;
    const BALL_R = 13;
    const CUP_R = 20;
    const WIN_HOLES = 3;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    let holeIdx = 0;
    let s1 = 0;
    let s2 = 0;
    let resetTimer = 0;
    let finished = false;
    let cpuTimer = 0.85;
    let animTime = 0;
    let banner: { text: string; color: string; timer: number } | null = null;

    const balls = [
      {
        x: HOLES[0].p1Start.x,
        y: HOLES[0].p1Start.y,
        vx: 0,
        vy: 0,
        col: '#29B6F6',
        dark: '#0369A1',
        pid: -1,
        dragStart: null as { x: number; y: number } | null,
        dragNow: null as { x: number; y: number } | null,
        sunk: false,
        putts: 0,
        trail: [] as { x: number; y: number }[],
      },
      {
        x: HOLES[0].p2Start.x,
        y: HOLES[0].p2Start.y,
        vx: 0,
        vy: 0,
        col: '#FF3B30',
        dark: '#991B1B',
        pid: -1,
        dragStart: null as { x: number; y: number } | null,
        dragNow: null as { x: number; y: number } | null,
        sunk: false,
        putts: 0,
        trail: [] as { x: number; y: number }[],
      },
    ];

    const sparks: { x: number; y: number; vx: number; vy: number; col: string; life: number }[] = [];

    const loadHole = (idx: number) => {
      const h = HOLES[idx % HOLES.length];
      balls[0].x = h.p1Start.x;
      balls[0].y = h.p1Start.y;
      balls[0].vx = 0;
      balls[0].vy = 0;
      balls[0].sunk = false;
      balls[0].pid = -1;
      balls[0].dragStart = null;
      balls[0].dragNow = null;
      balls[0].putts = 0;
      balls[0].trail = [];

      balls[1].x = h.p2Start.x;
      balls[1].y = h.p2Start.y;
      balls[1].vx = 0;
      balls[1].vy = 0;
      balls[1].sunk = false;
      balls[1].pid = -1;
      balls[1].dragStart = null;
      balls[1].dragNow = null;
      balls[1].putts = 0;
      balls[1].trail = [];
      cpuTimer = 0.85;
    };

    onScoreChange(0, 0, `Hole 1: ${HOLES[0].name}`);

    const toBoard = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / rect.width) * W,
        y: ((clientY - rect.top) / rect.height) * H,
      };
    };

    const shootBall = (b: (typeof balls)[0], dx: number, dy: number) => {
      const len = Math.hypot(dx, dy);
      if (len < 10) return;
      const pwr = Math.min(1, len / 140);
      const spd = 230 + pwr * 700;
      b.vx = (dx / len) * spd;
      b.vy = (dy / len) * spd;
      b.putts += 1;
      audio.playPaddleHit();
    };

    const onPointerDown = (e: PointerEvent) => {
      if (finished || resetTimer > 0) return;
      canvas.setPointerCapture(e.pointerId);
      const pt = toBoard(e.clientX, e.clientY);
      const d0 = Math.hypot(pt.x - balls[0].x, pt.y - balls[0].y);
      const d1 = Math.hypot(pt.x - balls[1].x, pt.y - balls[1].y);

      let idx: number;
      if (mode === 'vs_cpu') idx = 0;
      else if (d0 < 56 && d0 <= d1) idx = 0;
      else if (d1 < 56 && d1 < d0) idx = 1;
      else idx = pt.y >= H / 2 ? 0 : 1;

      const b = balls[idx];
      if (b.sunk || Math.hypot(b.vx, b.vy) > 45) return;
      b.pid = e.pointerId;
      b.dragStart = pt;
      b.dragNow = pt;
    };

    const onPointerMove = (e: PointerEvent) => {
      const pt = toBoard(e.clientX, e.clientY);
      for (const b of balls) {
        if (b.pid === e.pointerId) b.dragNow = pt;
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      for (const b of balls) {
        if (b.pid === e.pointerId) {
          if (b.dragStart && b.dragNow && !b.sunk) {
            shootBall(b, b.dragStart.x - b.dragNow.x, b.dragStart.y - b.dragNow.y);
          }
          b.pid = -1;
          b.dragStart = null;
          b.dragNow = null;
        }
      }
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
      animTime += dt;

      const hole = HOLES[holeIdx % HOLES.length];

      if (banner) {
        banner.timer -= dt;
        if (banner.timer <= 0) banner = null;
      }

      if (!finished) {
        if (resetTimer > 0) {
          resetTimer -= dt;
          if (resetTimer <= 0) {
            holeIdx += 1;
            loadHole(holeIdx);
            onScoreChange(s1, s2, `Hole ${holeIdx + 1}: ${HOLES[holeIdx % HOLES.length].name}`);
          }
        } else {
          if (mode === 'vs_cpu' && !balls[1].sunk && Math.hypot(balls[1].vx, balls[1].vy) < 12) {
            cpuTimer -= dt;
            if (cpuTimer <= 0) {
              cpuTimer = 1.05 + Math.random() * 0.4;
              const dx = hole.cup.x - balls[1].x + (Math.random() - 0.5) * 40;
              const dy = hole.cup.y - balls[1].y + (Math.random() - 0.5) * 40;
              const dist = Math.hypot(dx, dy);
              const targetScale = Math.min(130, Math.max(55, dist * 0.56));
              shootBall(balls[1], (dx / Math.max(1, dist)) * targetScale, (dy / Math.max(1, dist)) * targetScale);
            }
          }

          for (let i = 0; i < balls.length; i++) {
            const b = balls[i];
            if (b.sunk) continue;

            // Boost pad acceleration
            if (hole.boosts) {
              for (const bp of hole.boosts) {
                if (b.x > bp.x && b.x < bp.x + bp.w && b.y > bp.y && b.y < bp.y + bp.h) {
                  b.vx += bp.dirX * 920 * dt;
                  b.vy += bp.dirY * 920 * dt;
                }
              }
            }

            // Sand bunker slowdown
            let inSand = false;
            if (hole.sands) {
              for (const sn of hole.sands) {
                if (Math.hypot(b.x - sn.x, b.y - sn.y) < sn.r) {
                  inSand = true;
                  break;
                }
              }
            }

            b.x += b.vx * dt;
            b.y += b.vy * dt;
            const drag = Math.pow(inSand ? 0.88 : 0.968, dt * 60);
            b.vx *= drag;
            b.vy *= drag;
            if (Math.hypot(b.vx, b.vy) < 8) {
              b.vx = 0;
              b.vy = 0;
            } else {
              b.trail.push({ x: b.x, y: b.y });
              if (b.trail.length > 9) b.trail.shift();
            }

            if (b.x - BALL_R < PAD) {
              b.x = PAD + BALL_R;
              b.vx = Math.abs(b.vx) * 0.86;
              audio.playWoodTap();
            } else if (b.x + BALL_R > W - PAD) {
              b.x = W - PAD - BALL_R;
              b.vx = -Math.abs(b.vx) * 0.86;
              audio.playWoodTap();
            }
            if (b.y - BALL_R < PAD) {
              b.y = PAD + BALL_R;
              b.vy = Math.abs(b.vy) * 0.86;
              audio.playWoodTap();
            } else if (b.y + BALL_R > H - PAD) {
              b.y = H - PAD - BALL_R;
              b.vy = -Math.abs(b.vy) * 0.86;
              audio.playWoodTap();
            }

            for (const blk of hole.blocks) {
              const cx = Math.max(blk.x, Math.min(b.x, blk.x + blk.w));
              const cy = Math.max(blk.y, Math.min(b.y, blk.y + blk.h));
              const dx = b.x - cx;
              const dy = b.y - cy;
              const dist = Math.hypot(dx, dy);
              if (dist < BALL_R && dist > 0.001) {
                const nx = dx / dist;
                const ny = dy / dist;
                b.x = cx + nx * BALL_R;
                b.y = cy + ny * BALL_R;
                const dot = b.vx * nx + b.vy * ny;
                if (dot < 0) {
                  b.vx -= 1.85 * dot * nx;
                  b.vy -= 1.85 * dot * ny;
                  audio.playWoodTap();
                }
              }
            }

            for (const bmp of hole.bumpers) {
              const dx = b.x - bmp.x;
              const dy = b.y - bmp.y;
              const dist = Math.hypot(dx, dy);
              if (dist < BALL_R + bmp.r && dist > 0.001) {
                const nx = dx / dist;
                const ny = dy / dist;
                b.x = bmp.x + nx * (BALL_R + bmp.r);
                b.y = bmp.y + ny * (BALL_R + bmp.r);
                const spd = Math.max(320, Math.hypot(b.vx, b.vy) * 1.16);
                b.vx = nx * spd;
                b.vy = ny * spd;
                audio.playPaddleHit();
              }
            }

            const dc = Math.hypot(hole.cup.x - b.x, hole.cup.y - b.y);
            if (dc < CUP_R + 7) {
              const pull = 390 * dt;
              b.vx += ((hole.cup.x - b.x) / Math.max(1, dc)) * pull;
              b.vy += ((hole.cup.y - b.y) / Math.max(1, dc)) * pull;
            }
            if (dc < CUP_R - 2 && Math.hypot(b.vx, b.vy) < 430) {
              b.sunk = true;
              b.vx = 0;
              b.vy = 0;
              b.x = hole.cup.x;
              b.y = hole.cup.y;
              if (i === 0) s1 += 1;
              else s2 += 1;
              audio.playGoal();
              banner = {
                text: b.putts <= 1 ? 'HOLE IN ONE!' : i === 0 ? 'BLUE SINKS IT!' : 'RED SINKS IT!',
                color: b.putts <= 1 ? '#FFC107' : b.col,
                timer: 0.9,
              };
              for (let k = 0; k < 22; k++) {
                const a = Math.random() * Math.PI * 2;
                const spd = 90 + Math.random() * 200;
                sparks.push({ x: hole.cup.x, y: hole.cup.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, col: i === 0 ? '#29B6F6' : '#FF3B30', life: 0.55 });
              }
              onScoreChange(s1, s2, `Hole ${holeIdx + 1}: ${hole.name}`);
              if (s1 >= WIN_HOLES) {
                finished = true;
                onGameOver(1, 'Blue Sinks the Winning Putt!', s1, s2);
              } else if (s2 >= WIN_HOLES) {
                finished = true;
                onGameOver(2, mode === 'vs_cpu' ? 'CPU Wins the Green!' : 'Red Sinks the Winning Putt!', s1, s2);
              } else {
                resetTimer = 0.95;
              }
            }
          }

          if (!balls[0].sunk && !balls[1].sunk) {
            const dx = balls[1].x - balls[0].x;
            const dy = balls[1].y - balls[0].y;
            const d = Math.hypot(dx, dy);
            if (d < BALL_R * 2 && d > 0.001) {
              const nx = dx / d;
              const ny = dy / d;
              const ov = BALL_R * 2 - d;
              balls[0].x -= nx * ov * 0.5;
              balls[0].y -= ny * ov * 0.5;
              balls[1].x += nx * ov * 0.5;
              balls[1].y += ny * ov * 0.5;
              const rvx = balls[1].vx - balls[0].vx;
              const rvy = balls[1].vy - balls[0].vy;
              const sep = rvx * nx + rvy * ny;
              if (sep < 0) {
                const imp = -sep * 0.92;
                balls[0].vx -= nx * imp;
                balls[0].vy -= ny * imp;
                balls[1].vx += nx * imp;
                balls[1].vy += ny * imp;
                audio.playPaddleHit();
              }
            }
          }
        }
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        sparks[i].x += sparks[i].vx * dt;
        sparks[i].y += sparks[i].vy * dt;
        sparks[i].life -= dt;
        if (sparks[i].life <= 0) sparks.splice(i, 1);
      }

      // ==================== RENDER ====================
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#FFC107';
      ctx.fillRect(0, 0, W, H);

      // 3D Outer Turf Shadow & Bevel Frame
      ctx.fillStyle = '#111111';
      ctx.beginPath();
      ctx.roundRect(PAD - 5, PAD - 3, W - PAD * 2 + 10, H - PAD * 2 + 14, 24);
      ctx.fill();

      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.roundRect(PAD, PAD, W - PAD * 2, H - PAD * 2, 18);
      ctx.fill();

      // Mowed lawn diagonal stripes
      ctx.fillStyle = '#16A34A';
      for (let y = PAD; y < H - PAD; y += 56) {
        ctx.fillRect(PAD + 4, y, W - PAD * 2 - 8, 28);
      }

      // Sand Bunkers
      if (hole.sands) {
        for (const sn of hole.sands) {
          ctx.fillStyle = '#FDE68A';
          ctx.strokeStyle = '#D97706';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(sn.x, sn.y, sn.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = 'rgba(180,83,9,0.22)';
          ctx.beginPath();
          ctx.arc(sn.x - 10, sn.y - 6, 3, 0, Math.PI * 2);
          ctx.arc(sn.x + 12, sn.y + 8, 2.5, 0, Math.PI * 2);
          ctx.arc(sn.x - 2, sn.y + 12, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Animated Boost Pads
      if (hole.boosts) {
        for (const bp of hole.boosts) {
          ctx.fillStyle = '#0F172A';
          ctx.strokeStyle = '#22D3EE';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.roundRect(bp.x, bp.y, bp.w, bp.h, 8);
          ctx.fill();
          ctx.stroke();

          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 4;
          const phase = (animTime * 2.5) % 1;
          for (let k = 0; k < 3; k++) {
            const cy = bp.y + 14 + (((k / 3 + (bp.dirY < 0 ? 1 - phase : phase)) % 1) * (bp.h - 28));
            ctx.beginPath();
            ctx.moveTo(bp.x + 10, cy + (bp.dirY < 0 ? 6 : -6));
            ctx.lineTo(bp.x + bp.w / 2, cy - (bp.dirY < 0 ? 6 : -6));
            ctx.lineTo(bp.x + bp.w - 10, cy + (bp.dirY < 0 ? 6 : -6));
            ctx.stroke();
          }
        }
      }

      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.roundRect(PAD, PAD, W - PAD * 2, H - PAD * 2, 18);
      ctx.stroke();

      // Tee circles
      for (const [idx, start] of [hole.p1Start, hole.p2Start].entries()) {
        ctx.fillStyle = idx === 0 ? 'rgba(41, 182, 246, 0.35)' : 'rgba(255, 59, 48, 0.35)';
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(start.x, start.y, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Cup
      ctx.fillStyle = '#090D16';
      ctx.beginPath();
      ctx.arc(hole.cup.x, hole.cup.y, CUP_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3.5;
      ctx.stroke();

      // 3D Extruded Wooden Blocks
      for (const blk of hole.blocks) {
        ctx.fillStyle = 'rgba(0,0,0,0.32)';
        ctx.beginPath();
        ctx.roundRect(blk.x + 4, blk.y + 8, blk.w, blk.h, 8);
        ctx.fill();

        ctx.fillStyle = '#B45309';
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(blk.x, blk.y + 5, blk.w, blk.h, 8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.roundRect(blk.x, blk.y, blk.w, blk.h, 8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fillRect(blk.x + 6, blk.y + 4, blk.w - 12, 4);
      }

      // 3D Glossy Bumpers
      for (const bmp of hole.bumpers) {
        ctx.fillStyle = 'rgba(0,0,0,0.32)';
        ctx.beginPath();
        ctx.arc(bmp.x + 2, bmp.y + 6, bmp.r, 0, Math.PI * 2);
        ctx.fill();

        const bg = ctx.createRadialGradient(bmp.x - 5, bmp.y - 6, 3, bmp.x, bmp.y, bmp.r);
        bg.addColorStop(0, '#FEF08A');
        bg.addColorStop(0.5, '#F59E0B');
        bg.addColorStop(1, '#B45309');
        ctx.fillStyle = bg;
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(bmp.x, bmp.y, bmp.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(bmp.x, bmp.y, bmp.r * 0.36, 0, Math.PI * 2);
        ctx.fill();
      }

      // Aiming preview line
      for (const b of balls) {
        if (b.dragStart && b.dragNow && !b.sunk) {
          const dx = b.dragStart.x - b.dragNow.x;
          const dy = b.dragStart.y - b.dragNow.y;
          const len = Math.hypot(dx, dy);
          if (len > 10) {
            const pwr = Math.min(140, len);
            const nx = dx / len;
            const ny = dy / len;
            ctx.strokeStyle = '#111111';
            ctx.lineWidth = 7;
            ctx.setLineDash([8, 8]);
            ctx.beginPath();
            ctx.moveTo(b.x, b.y);
            ctx.lineTo(b.x + nx * pwr * 1.25, b.y + ny * pwr * 1.25);
            ctx.stroke();

            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 3.5;
            ctx.stroke();
            ctx.setLineDash([]);
          }
        }
      }

      // Ball trails + 3D glossy golf balls
      for (const b of balls) {
        if (b.sunk) continue;
        for (let i = 0; i < b.trail.length; i++) {
          const tp = b.trail[i];
          const r = ((i + 1) / b.trail.length) * BALL_R * 0.72;
          ctx.fillStyle = b.col;
          ctx.globalAlpha = ((i + 1) / b.trail.length) * 0.3;
          ctx.beginPath();
          ctx.arc(tp.x, tp.y, r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        ctx.fillStyle = 'rgba(0,0,0,0.32)';
        ctx.beginPath();
        ctx.arc(b.x + 2, b.y + 5, BALL_R, 0, Math.PI * 2);
        ctx.fill();

        const g = ctx.createRadialGradient(b.x - 4, b.y - 4, 2, b.x, b.y, BALL_R);
        g.addColorStop(0, '#FFFFFF');
        g.addColorStop(0.35, b.col);
        g.addColorStop(1, b.dark);
        ctx.fillStyle = g;
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Flagpole on cup
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(hole.cup.x, hole.cup.y);
      ctx.lineTo(hole.cup.x, hole.cup.y - 44);
      ctx.stroke();
      ctx.fillStyle = '#FFC107';
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(hole.cup.x, hole.cup.y - 44);
      ctx.lineTo(hole.cup.x + 26 + Math.sin(animTime * 4) * 2, hole.cup.y - 34);
      ctx.lineTo(hole.cup.x, hole.cup.y - 24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      for (const sp of sparks) {
        ctx.fillStyle = sp.col;
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 1.5;
        ctx.globalAlpha = Math.max(0, sp.life * 2);
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      if (banner) {
        ctx.save();
        ctx.translate(W / 2, H / 2);
        ctx.rotate(-0.05);
        ctx.fillStyle = banner.color;
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.roundRect(-124, -30, 248, 60, 18);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = banner.color === '#FF3B30' ? '#FFFFFF' : '#111111';
        ctx.font = 'bold 28px Fredoka, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(banner.text, 0, 2);
        ctx.restore();
      }

      ctx.fillStyle = '#111111';
      ctx.font = '800 12px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('DRAG BACK TO PUTT · HIT BOOST PADS!', W / 2, H - 6);
      if (mode === 'local_2p' && flipTopPlayer) {
        ctx.save();
        ctx.translate(W / 2, 12);
        ctx.rotate(Math.PI);
        ctx.fillText('DRAG BACK TO PUTT · HIT BOOST PADS!', 0, 0);
        ctx.restore();
      }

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
      <div className="relative h-full max-h-full aspect-[440/600] max-w-full rounded-3xl border-[4px] border-zinc-950 shadow-[0_7px_0_#111111] overflow-hidden bg-amber-400">
        <canvas ref={canvasRef} className="w-full h-full block touch-none cursor-grab active:cursor-grabbing" />
      </div>
    </div>
  );
};
