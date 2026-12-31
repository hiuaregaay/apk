import React, { useEffect, useRef } from 'react';
import { TwoPlayerGameProps } from '../TwoPlayerProps';

interface Shell {
  x: number;
  y: number;
  vx: number;
  vy: number;
  owner: 1 | 2;
  bounces: number;
  trail: { x: number; y: number }[];
}

interface Crate {
  x: number;
  y: number;
  kind: 'shield' | 'triple';
  timer: number;
}

interface Track {
  x: number;
  y: number;
  angle: number;
  life: number;
}

export const TankDuel2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  audio,
  roundKey,
  paused = false,
  onScoreChange,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pausedRef = useRef(Boolean(paused));
  pausedRef.current = Boolean(paused);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 440;
    const H = 600;
    const CX = W / 2;
    const CY = H / 2;
    const TANK_R = 22;
    const WIN_KILLS = 3;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    const walls = [
      { x: 76, y: 196, w: 86, h: 24 },
      { x: 278, y: 196, w: 86, h: 24 },
      { x: 175, y: 288, w: 90, h: 24 },
      { x: 76, y: 380, w: 86, h: 24 },
      { x: 278, y: 380, w: 86, h: 24 },
    ];

    const tanks = [
      {
        x: CX,
        y: H - 72,
        vx: 0,
        vy: 0,
        angle: -Math.PI / 2,
        col: '#29B6F6',
        dark: '#0369A1',
        pid: -1,
        dragStart: null as { x: number; y: number } | null,
        dragNow: null as { x: number; y: number } | null,
        cd: 0,
        recoil: 0,
        shield: false,
        triple: 0,
        trackDist: 0,
      },
      {
        x: CX,
        y: 72,
        vx: 0,
        vy: 0,
        angle: Math.PI / 2,
        col: '#FF3B30',
        dark: '#991B1B',
        pid: -1,
        dragStart: null as { x: number; y: number } | null,
        dragNow: null as { x: number; y: number } | null,
        cd: 0,
        recoil: 0,
        shield: false,
        triple: 0,
        trackDist: 0,
      },
    ];

    let shells: Shell[] = [];
    const booms: { x: number; y: number; r: number; life: number; col: string }[] = [];
    const tracks: Track[] = [];
    let crates: Crate[] = [];
    let crateSpawnTimer = 5;
    let shake = 0;
    let s1 = 0;
    let s2 = 0;
    let resetTimer = 0;
    let cpuFireTimer = 0.85;
    let cpuStrafe = 1;
    let finished = false;

    onScoreChange(0, 0, `First to ${WIN_KILLS}`);

    const resetPositions = () => {
      tanks[0].x = CX;
      tanks[0].y = H - 72;
      tanks[0].vx = 0;
      tanks[0].vy = 0;
      tanks[0].angle = -Math.PI / 2;
      tanks[0].shield = false;
      tanks[0].triple = 0;
      tanks[1].x = CX;
      tanks[1].y = 72;
      tanks[1].vx = 0;
      tanks[1].vy = 0;
      tanks[1].angle = Math.PI / 2;
      tanks[1].shield = false;
      tanks[1].triple = 0;
      shells = [];
      crates = [];
      crateSpawnTimer = 4.5;
    };

    const toBoard = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / rect.width) * W,
        y: ((clientY - rect.top) / rect.height) * H,
      };
    };

    const fireShell = (idx: 0 | 1, angle: number) => {
      const t = tanks[idx];
      if (t.cd > 0 || shells.filter((sh) => sh.owner === idx + 1).length >= 3) return;
      t.cd = t.triple > 0 ? 0.34 : 0.46;
      t.angle = angle;
      t.recoil = 8;
      const spd = 450;
      const bounces = t.triple > 0 ? 3 : 2;
      if (t.triple > 0) t.triple -= 1;

      shells.push({
        x: t.x + Math.cos(angle) * (TANK_R + 10),
        y: t.y + Math.sin(angle) * (TANK_R + 10),
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        owner: (idx + 1) as 1 | 2,
        bounces,
        trail: [],
      });
      t.vx -= Math.cos(angle) * 120;
      t.vy -= Math.sin(angle) * 120;
      shake = Math.max(shake, 3);
      audio.playLaser();
    };

    const onPointerDown = (e: PointerEvent) => {
      if (pausedRef.current || finished || resetTimer > 0) return;
      canvas.setPointerCapture(e.pointerId);
      const pt = toBoard(e.clientX, e.clientY);
      const idx = pt.y >= CY ? 0 : 1;
      if (idx === 1 && mode === 'vs_cpu') return;
      tanks[idx].pid = e.pointerId;
      tanks[idx].dragStart = pt;
      tanks[idx].dragNow = pt;
    };

    const onPointerMove = (e: PointerEvent) => {
      const pt = toBoard(e.clientX, e.clientY);
      for (const t of tanks) {
        if (t.pid === e.pointerId) {
          t.dragNow = pt;
          if (t.dragStart) {
            const dx = pt.x - t.dragStart.x;
            const dy = pt.y - t.dragStart.y;
            if (Math.hypot(dx, dy) > 8) t.angle = Math.atan2(dy, dx);
          }
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      for (let i = 0; i < 2; i++) {
        const t = tanks[i];
        if (t.pid === e.pointerId) {
          if (t.dragStart && t.dragNow) {
            const dx = t.dragNow.x - t.dragStart.x;
            const dy = t.dragNow.y - t.dragStart.y;
            const ang = Math.hypot(dx, dy) > 10 ? Math.atan2(dy, dx) : t.angle;
            fireShell(i as 0 | 1, ang);
          }
          t.pid = -1;
          t.dragStart = null;
          t.dragNow = null;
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

      if (!finished && !pausedRef.current) {
        if (resetTimer > 0) {
          resetTimer -= dt;
          if (resetTimer <= 0) resetPositions();
        } else {
          // Spawn power-up crates periodically
          crateSpawnTimer -= dt;
          if (crateSpawnTimer <= 0 && crates.length < 2) {
            crateSpawnTimer = 6.5;
            const cx = 80 + Math.random() * (W - 160);
            const cy = Math.random() < 0.5 ? 140 : H - 140;
            crates.push({
              x: cx,
              y: cy,
              kind: Math.random() < 0.5 ? 'shield' : 'triple',
              timer: 10,
            });
          }

          for (let i = crates.length - 1; i >= 0; i--) {
            crates[i].timer -= dt;
            if (crates[i].timer <= 0) crates.splice(i, 1);
          }

          for (let i = 0; i < 2; i++) {
            const t = tanks[i];
            t.cd = Math.max(0, t.cd - dt);
            t.recoil = Math.max(0, t.recoil - dt * 36);
            if (t.dragStart && t.dragNow) {
              const dx = t.dragNow.x - t.dragStart.x;
              const dy = t.dragNow.y - t.dragStart.y;
              const len = Math.hypot(dx, dy);
              if (len > 10) {
                const spd = Math.min(185, len * 2.15);
                t.vx += ((dx / len) * spd - t.vx) * Math.min(1, dt * 10);
                t.vy += ((dy / len) * spd - t.vy) * Math.min(1, dt * 10);
              }
            } else {
              t.vx *= Math.pow(0.86, dt * 60);
              t.vy *= Math.pow(0.86, dt * 60);
            }

            if (i === 1 && mode === 'vs_cpu') {
              t.vx = cpuStrafe * 128;
              if (t.x < 75) cpuStrafe = 1;
              if (t.x > W - 75) cpuStrafe = -1;
              const aim = Math.atan2(tanks[0].y - t.y, tanks[0].x - t.x);
              t.angle = aim;
              cpuFireTimer -= dt;
              if (cpuFireTimer <= 0) {
                cpuFireTimer = 0.85 + Math.random() * 0.45;
                fireShell(1, aim + (Math.random() - 0.5) * 0.24);
              }
            }

            const prevX = t.x;
            const prevY = t.y;
            t.x += t.vx * dt;
            t.y += t.vy * dt;

            // Leave subtle tread tracks
            const moved = Math.hypot(t.x - prevX, t.y - prevY);
            t.trackDist += moved;
            if (t.trackDist > 12) {
              t.trackDist = 0;
              tracks.push({ x: t.x, y: t.y, angle: t.angle, life: 3.5 });
              if (tracks.length > 70) tracks.shift();
            }

            t.x = Math.max(24 + TANK_R, Math.min(W - 24 - TANK_R, t.x));
            if (i === 0) t.y = Math.max(CY + TANK_R + 12, Math.min(H - 24 - TANK_R, t.y));
            else t.y = Math.max(24 + TANK_R, Math.min(CY - TANK_R - 12, t.y));

            for (const wl of walls) {
              const cx = Math.max(wl.x, Math.min(t.x, wl.x + wl.w));
              const cy = Math.max(wl.y, Math.min(t.y, wl.y + wl.h));
              const dx = t.x - cx;
              const dy = t.y - cy;
              const d = Math.hypot(dx, dy);
              if (d < TANK_R && d > 0.001) {
                t.x = cx + (dx / d) * TANK_R;
                t.y = cy + (dy / d) * TANK_R;
              }
            }

            // Crate pickup
            for (let k = crates.length - 1; k >= 0; k--) {
              const c = crates[k];
              if (Math.hypot(t.x - c.x, t.y - c.y) < TANK_R + 16) {
                if (c.kind === 'shield') t.shield = true;
                else t.triple = 3;
                crates.splice(k, 1);
                audio.playPowerup();
              }
            }
          }

          // Shells update + ricochet
          for (let i = shells.length - 1; i >= 0; i--) {
            const sh = shells[i];
            sh.trail.push({ x: sh.x, y: sh.y });
            if (sh.trail.length > 7) sh.trail.shift();

            sh.x += sh.vx * dt;
            sh.y += sh.vy * dt;

            let hitWall = false;
            if (sh.x < 24 || sh.x > W - 24) {
              sh.vx = -sh.vx;
              sh.x = Math.max(24, Math.min(W - 24, sh.x));
              hitWall = true;
            }
            if (sh.y < 24 || sh.y > H - 24) {
              sh.vy = -sh.vy;
              sh.y = Math.max(24, Math.min(H - 24, sh.y));
              hitWall = true;
            }

            for (const wl of walls) {
              if (sh.x >= wl.x - 6 && sh.x <= wl.x + wl.w + 6 && sh.y >= wl.y - 6 && sh.y <= wl.y + wl.h + 6) {
                const px = Math.min(Math.abs(sh.x - wl.x), Math.abs(sh.x - (wl.x + wl.w)));
                const py = Math.min(Math.abs(sh.y - wl.y), Math.abs(sh.y - (wl.y + wl.h)));
                if (px < py) sh.vx = -sh.vx;
                else sh.vy = -sh.vy;
                sh.x += sh.vx * dt * 2;
                sh.y += sh.vy * dt * 2;
                hitWall = true;
              }
            }

            if (hitWall) {
              sh.bounces -= 1;
              audio.playWoodTap();
              booms.push({ x: sh.x, y: sh.y, r: 16, life: 0.16, col: '#FACC15' });
              if (sh.bounces < 0) {
                shells.splice(i, 1);
                continue;
              }
            }

            const targetIdx = sh.owner === 1 ? 1 : 0;
            const tgt = tanks[targetIdx];
            if (Math.hypot(sh.x - tgt.x, sh.y - tgt.y) < TANK_R + 7) {
              shells.splice(i, 1);
              if (tgt.shield) {
                tgt.shield = false;
                shake = 6;
                booms.push({ x: tgt.x, y: tgt.y, r: 36, life: 0.25, col: '#38BDF8' });
                audio.playPaddleHit();
                continue;
              }
              shake = 13;
              booms.push({ x: tgt.x, y: tgt.y, r: 58, life: 0.48, col: sh.owner === 1 ? '#29B6F6' : '#FF3B30' });
              audio.playExplosion();
              if (sh.owner === 1) s1 += 1;
              else s2 += 1;
              onScoreChange(s1, s2, `First to ${WIN_KILLS}`);

              if (s1 >= WIN_KILLS) {
                finished = true;
                onGameOver(1, 'Blue Wins the Tank Duel!', s1, s2);
              } else if (s2 >= WIN_KILLS) {
                finished = true;
                onGameOver(2, mode === 'vs_cpu' ? 'CPU Wins the Tank Duel!' : 'Red Wins the Tank Duel!', s1, s2);
              } else {
                resetTimer = 0.8;
              }
              break;
            }
          }
        }
      }

      for (let i = tracks.length - 1; i >= 0; i--) {
        tracks[i].life -= dt;
        if (tracks[i].life <= 0) tracks.splice(i, 1);
      }
      for (let i = booms.length - 1; i >= 0; i--) {
        booms[i].life -= dt;
        if (booms[i].life <= 0) booms.splice(i, 1);
      }
      shake = Math.max(0, shake - dt * 36);

      // ==================== RENDER ====================
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (shake > 0.2) {
        ctx.translate((Math.random() - 0.5) * shake * 2, (Math.random() - 0.5) * shake * 2);
      }

      ctx.fillStyle = '#DCE8F3';
      ctx.fillRect(-14, -14, W + 28, H + 28);

      // Bright cartoon concrete arena tile floor
      ctx.fillStyle = '#F7FAFD';
      ctx.strokeStyle = '#232A32';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.roundRect(18, 18, W - 36, H - 36, 18);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(15,23,42,0.06)';
      ctx.lineWidth = 1.5;
      for (let x = 60; x < W - 20; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, 22);
        ctx.lineTo(x, H - 22);
        ctx.stroke();
      }
      for (let y = 60; y < H - 20; y += 48) {
        ctx.beginPath();
        ctx.moveTo(22, y);
        ctx.lineTo(W - 22, y);
        ctx.stroke();
      }

      // Persistent tread marks
      for (const tr of tracks) {
        ctx.save();
        ctx.translate(tr.x, tr.y);
        ctx.rotate(tr.angle);
        ctx.globalAlpha = Math.min(0.24, tr.life * 0.08);
        ctx.fillStyle = '#475569';
        ctx.fillRect(-4, -19, 8, 6);
        ctx.fillRect(-4, 13, 8, 6);
        ctx.restore();
      }

      // Center line
      ctx.strokeStyle = 'rgba(17,17,17,0.25)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(22, CY);
      ctx.lineTo(W - 22, CY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Extruded 3D Steel Bunker Walls with rivets
      for (const wl of walls) {
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath();
        ctx.roundRect(wl.x + 4, wl.y + 8, wl.w, wl.h, 6);
        ctx.fill();

        ctx.fillStyle = '#334155';
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.roundRect(wl.x, wl.y + 5, wl.w, wl.h, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#64748B';
        ctx.beginPath();
        ctx.roundRect(wl.x, wl.y, wl.w, wl.h, 6);
        ctx.fill();
        ctx.stroke();

        // Specular edge & corner rivets
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fillRect(wl.x + 5, wl.y + 3, wl.w - 10, 4);
        ctx.fillStyle = '#CBD5E1';
        for (const rx of [wl.x + 8, wl.x + wl.w - 8]) {
          for (const ry of [wl.y + 8, wl.y + wl.h - 8]) {
            ctx.beginPath();
            ctx.arc(rx, ry, 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Power-up crates
      for (const c of crates) {
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath();
        ctx.roundRect(-12, -10, 26, 26, 6);
        ctx.fill();

        ctx.fillStyle = c.kind === 'shield' ? '#38BDF8' : '#FACC15';
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(-13, -13, 26, 26, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#111111';
        ctx.font = 'bold 13px Fredoka, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(c.kind === 'shield' ? 'S' : '3×', 0, 1);
        ctx.restore();
      }

      // Laser sight aiming preview
      for (const t of tanks) {
        if (t.dragStart && t.dragNow) {
          ctx.strokeStyle = t.col;
          ctx.lineWidth = 3.5;
          ctx.setLineDash([7, 7]);
          ctx.beginPath();
          ctx.moveTo(t.x, t.y);
          ctx.lineTo(t.x + Math.cos(t.angle) * 140, t.y + Math.sin(t.angle) * 140);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      // 3D-shaded Tanks with turret recoil & shields
      for (const t of tanks) {
        ctx.save();
        ctx.translate(t.x, t.y);

        if (t.shield) {
          ctx.strokeStyle = '#38BDF8';
          ctx.fillStyle = 'rgba(56,189,248,0.22)';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(0, 0, TANK_R + 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath();
        ctx.arc(2, 6, TANK_R, 0, Math.PI * 2);
        ctx.fill();

        ctx.rotate(t.angle);
        ctx.fillStyle = '#111111';
        ctx.fillRect(-20, -21, 40, 8);
        ctx.fillRect(-20, 13, 40, 8);

        const hullG = ctx.createLinearGradient(0, -16, 0, 16);
        hullG.addColorStop(0, t.col);
        hullG.addColorStop(1, t.dark);
        ctx.fillStyle = hullG;
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(-18, -16, 36, 32, 7);
        ctx.fill();
        ctx.stroke();

        // Recoiling Barrel
        ctx.fillStyle = '#E2E8F0';
        ctx.fillRect(4 - t.recoil, -5, 24, 10);
        ctx.strokeRect(4 - t.recoil, -5, 24, 10);

        ctx.fillStyle = t.triple > 0 ? '#FFC107' : t.col;
        ctx.beginPath();
        ctx.arc(0, 0, 11.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Glowing Shell Trails + Shells
      for (const sh of shells) {
        for (let i = 0; i < sh.trail.length; i++) {
          const tp = sh.trail[i];
          const r = ((i + 1) / sh.trail.length) * 6.5;
          ctx.fillStyle = sh.owner === 1 ? '#38BDF8' : '#FB7185';
          ctx.globalAlpha = ((i + 1) / sh.trail.length) * 0.45;
          ctx.beginPath();
          ctx.arc(tp.x, tp.y, r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#FFC107';
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(sh.x, sh.y, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Comic BOOM Starbursts
      for (const b of booms) {
        ctx.save();
        ctx.translate(b.x, b.y);
        const s = 0.7 + (0.5 - b.life) * 1.4;
        ctx.scale(s, s);
        ctx.globalAlpha = Math.max(0, b.life * 2.4);
        ctx.fillStyle = b.col;
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        for (let k = 0; k < 10; k++) {
          const rad = k % 2 === 0 ? b.r * 0.75 : b.r * 0.34;
          const a = (k * Math.PI) / 5;
          if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
          else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      ctx.fillStyle = '#111111';
      ctx.font = '800 12px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('DRAG TO STEER · RELEASE TO FIRE · GRAB CRATES!', CX, H - 4);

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
  }, [mode, roundKey, audio, onScoreChange, onGameOver]);

  return (
    <div className="w-full h-full flex items-center justify-center p-2">
      <div className="relative h-full max-h-full aspect-[440/600] max-w-full rounded-3xl border-[4px] border-zinc-950 shadow-[0_7px_0_#111111] overflow-hidden bg-slate-800">
        <canvas ref={canvasRef} className="w-full h-full block touch-none cursor-crosshair" />
      </div>
    </div>
  );
};
