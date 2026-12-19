import React, { useEffect, useRef } from 'react';
import { TwoPlayerGameProps } from '../TwoPlayerProps';

interface ShotBall {
  x: number;
  y: number;
  vx: number;
  vy: number;
  z: number;
  vz: number;
  rot: number;
  owner: 1 | 2;
  scored: boolean;
  life: number;
  trail: { x: number; y: number; z: number }[];
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  col: string;
  size: number;
  life: number;
  maxLife: number;
}

export const Basketball2P: React.FC<TwoPlayerGameProps> = ({
  mode,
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
    const CX = W / 2;
    const CY = H / 2;
    const WIN_PTS = 15;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    // Pre-render rich oak hardwood court to offscreen cache
    const courtCache = document.createElement('canvas');
    courtCache.width = W * dpr;
    courtCache.height = H * dpr;
    const cctx = courtCache.getContext('2d');
    if (cctx) {
      cctx.scale(dpr, dpr);
      cctx.fillStyle = '#B45309';
      cctx.fillRect(0, 0, W, H);

      // Alternating stained oak floorboards with staggered seams & wood grain
      const plankW = 24;
      const tones = ['#F5B041', '#F8C471', '#EB984E', '#F5CBA7', '#F4B95F'];
      for (let x = 0, colIdx = 0; x < W; x += plankW, colIdx++) {
        let y = -((colIdx * 47) % 120);
        let rowIdx = colIdx;
        while (y < H) {
          const ph = 95 + ((rowIdx * 31) % 65);
          cctx.fillStyle = tones[(colIdx + rowIdx * 2) % tones.length];
          cctx.fillRect(x, y, plankW, ph);
          cctx.strokeStyle = 'rgba(120, 53, 15, 0.25)';
          cctx.lineWidth = 1;
          cctx.strokeRect(x + 0.5, y + 0.5, plankW - 1, ph - 1);
          // subtle horizontal grain streak
          cctx.fillStyle = 'rgba(255,255,255,0.09)';
          cctx.fillRect(x + 4, y + 10, 3, ph - 20);
          y += ph;
          rowIdx++;
        }
      }

      // Glossy arena varnish sheen
      const sheen = cctx.createRadialGradient(CX, CY, 40, CX, CY, H * 0.62);
      sheen.addColorStop(0, 'rgba(255, 255, 235, 0.28)');
      sheen.addColorStop(0.55, 'rgba(255, 255, 255, 0)');
      sheen.addColorStop(1, 'rgba(120, 53, 15, 0.35)');
      cctx.fillStyle = sheen;
      cctx.fillRect(0, 0, W, H);

      // Out-of-bounds blue/red painted sideline frame
      cctx.strokeStyle = '#1E293B';
      cctx.lineWidth = 22;
      cctx.strokeRect(0, 0, W, H);

      // Painted Team Keys / Shoot Zones
      const botKey = cctx.createLinearGradient(0, H - 118, 0, H - 14);
      botKey.addColorStop(0, 'rgba(14, 165, 233, 0.12)');
      botKey.addColorStop(1, 'rgba(14, 165, 233, 0.42)');
      cctx.fillStyle = botKey;
      cctx.fillRect(14, H - 118, W - 28, 104);

      const topKey = cctx.createLinearGradient(0, 14, 0, 118);
      topKey.addColorStop(0, 'rgba(239, 68, 68, 0.42)');
      topKey.addColorStop(1, 'rgba(239, 68, 68, 0.12)');
      cctx.fillStyle = topKey;
      cctx.fillRect(14, 14, W - 28, 104);

      // White court lines with dark key outline
      cctx.strokeStyle = '#FFFFFF';
      cctx.lineWidth = 4;
      cctx.strokeRect(14, 14, W - 28, H - 28);

      // 3-point arcs
      cctx.beginPath();
      cctx.arc(CX, H - 26, 178, Math.PI * 1.12, Math.PI * 1.88);
      cctx.stroke();
      cctx.beginPath();
      cctx.arc(CX, 26, 178, Math.PI * 0.12, Math.PI * 0.88);
      cctx.stroke();

      // Half-court rail track where hoop slides
      cctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
      cctx.beginPath();
      cctx.roundRect(CX - 150, CY - 7, 300, 14, 7);
      cctx.fill();
      cctx.strokeStyle = '#111111';
      cctx.lineWidth = 2;
      cctx.stroke();

      // Center court circle
      cctx.strokeStyle = 'rgba(255,255,255,0.6)';
      cctx.lineWidth = 3.5;
      cctx.beginPath();
      cctx.arc(CX, CY, 62, 0, Math.PI * 2);
      cctx.stroke();

      // Painted free-throw rectangles
      cctx.strokeStyle = '#FFFFFF';
      cctx.lineWidth = 3.5;
      cctx.strokeRect(CX - 66, H - 118, 132, 104);
      cctx.strokeRect(CX - 66, 14, 132, 104);
    }

    let hoopX = CX;
    let hoopTime = 0;
    let hoopPulse = 0;
    let netSway = 0;
    let shake = 0;
    let s1 = 0;
    let s2 = 0;
    let streak1 = 0;
    let streak2 = 0;
    let finished = false;
    let cpuTimer = 0.85;

    const drags: Record<number, { owner: 1 | 2; sx: number; sy: number; nx: number; ny: number }> = {};
    const balls: ShotBall[] = [];
    const pops: { x: number; y: number; text: string; col: string; life: number }[] = [];
    const sparks: Spark[] = [];

    const spawnSparks = (x: number, y: number, cols: string[], count = 14) => {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 80 + Math.random() * 190;
        sparks.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          col: cols[i % cols.length],
          size: 3.5 + Math.random() * 4.5,
          life: 0.35 + Math.random() * 0.2,
          maxLife: 0.55,
        });
      }
    };

    onScoreChange(0, 0, `First to ${WIN_PTS} Pts`);

    const toBoard = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / rect.width) * W,
        y: ((clientY - rect.top) / rect.height) * H,
      };
    };

    const launchShot = (owner: 1 | 2, sx: number, sy: number, nx: number, ny: number) => {
      const dx = nx - sx;
      const dy = ny - sy;
      const towardCenter = owner === 1 ? dy < -18 : dy > 18;
      if (!towardCenter) return;

      const clampedLen = Math.min(180, Math.max(40, Math.hypot(dx, dy)));
      const dirX = dx / Math.max(1, Math.hypot(dx, dy));
      const dirY = dy / Math.max(1, Math.hypot(dx, dy));
      const speed = 340 + (clampedLen / 180) * 320;

      balls.push({
        x: Math.max(70, Math.min(W - 70, sx)),
        y: owner === 1 ? H - 72 : 72,
        vx: dirX * speed * 0.82,
        vy: dirY * speed,
        z: 8,
        vz: 350,
        rot: Math.random() * Math.PI * 2,
        owner,
        scored: false,
        life: 1.8,
        trail: [],
      });
      audio.playDash();
    };

    const onPointerDown = (e: PointerEvent) => {
      if (finished) return;
      canvas.setPointerCapture(e.pointerId);
      const pt = toBoard(e.clientX, e.clientY);
      const owner: 1 | 2 = pt.y >= CY ? 1 : 2;
      if (owner === 2 && mode === 'vs_cpu') return;
      drags[e.pointerId] = { owner, sx: pt.x, sy: pt.y, nx: pt.x, ny: pt.y };
    };

    const onPointerMove = (e: PointerEvent) => {
      const d = drags[e.pointerId];
      if (!d) return;
      const pt = toBoard(e.clientX, e.clientY);
      d.nx = pt.x;
      d.ny = pt.y;
    };

    const onPointerUp = (e: PointerEvent) => {
      const d = drags[e.pointerId];
      if (d) {
        launchShot(d.owner, d.sx, d.sy, d.nx, d.ny);
        delete drags[e.pointerId];
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);

    // Helper: draw authentic glossy orange seamed basketball
    const drawBasketball = (x: number, y: number, r: number, rot: number, owner: 1 | 2) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);

      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.save();
      ctx.clip();

      const bg = ctx.createRadialGradient(-r * 0.3, -r * 0.35, 1, 0, 0, r * 1.15);
      bg.addColorStop(0, '#FDBA74');
      bg.addColorStop(0.35, '#F97316');
      bg.addColorStop(0.85, '#C2410C');
      bg.addColorStop(1, '#7C2D12');
      ctx.fillStyle = bg;
      ctx.fillRect(-r, -r, r * 2, r * 2);

      // Curved basketball rubber seams
      ctx.strokeStyle = '#18181B';
      ctx.lineWidth = Math.max(1.8, r * 0.12);
      ctx.beginPath();
      ctx.moveTo(-r, 0);
      ctx.lineTo(r, 0);
      ctx.moveTo(0, -r);
      ctx.lineTo(0, r);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(-r * 0.9, 0, r * 0.72, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(r * 0.9, 0, r * 0.72, Math.PI * 0.55, Math.PI * 1.45);
      ctx.stroke();

      // Specular glossy highlight
      ctx.fillStyle = 'rgba(255,255,255,0.52)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.32, -r * 0.32, r * 0.3, r * 0.16, -0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Subtle team aura outline inside ink ring
      ctx.strokeStyle = owner === 1 ? '#38BDF8' : '#FB7185';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(0, 0, r - 1, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    };

    let last = performance.now();
    let raf = 0;

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.03, Math.max(0.004, (now - last) / 1000));
      last = now;

      shake = Math.max(0, shake - dt * 3.8);
      netSway = Math.max(0, netSway - dt * 2.4);

      if (!finished) {
        hoopTime += dt;
        hoopX = CX + Math.sin(hoopTime * 1.45) * 118;
        hoopPulse = Math.max(0, hoopPulse - dt * 5);

        if (mode === 'vs_cpu') {
          cpuTimer -= dt;
          if (cpuTimer <= 0) {
            cpuTimer = 0.8 + Math.random() * 0.4;
            const startX = CX + (Math.random() - 0.5) * 160;
            const leadHoopX = hoopX + Math.cos(hoopTime * 1.45) * 55 + (Math.random() - 0.5) * 38;
            const dx = leadHoopX - startX;
            const dy = CY - 72;
            const len = Math.hypot(dx, dy);
            launchShot(2, startX, 72, startX + (dx / len) * 125, 72 + (dy / len) * 125);
          }
        }

        for (let i = balls.length - 1; i >= 0; i--) {
          const b = balls[i];
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.z += b.vz * dt;
          b.vz -= 640 * dt;
          b.rot += (b.vx >= 0 ? 1 : -1) * dt * 8.5;
          b.life -= dt;
          b.trail.push({ x: b.x, y: b.y, z: b.z });
          if (b.trail.length > 9) b.trail.shift();

          const distHoop = Math.hypot(b.x - hoopX, b.y - CY);
          if (!b.scored && b.vz < 80 && distHoop < 25) {
            b.scored = true;
            hoopPulse = 1;
            netSway = 1;
            shake = 0.35;
            const isSwish = distHoop < 12;
            spawnSparks(hoopX, CY, isSwish ? ['#FACC15', '#FB923C', '#FFFFFF'] : [b.owner === 1 ? '#38BDF8' : '#FB7185', '#FFFFFF'], isSwish ? 18 : 11);
            if (b.owner === 1) {
              streak1 += 1;
              const pts = isSwish && streak1 >= 2 ? 3 : 2;
              s1 += pts;
              pops.push({
                x: hoopX,
                y: CY + 40,
                text: isSwish ? `SWISH +${pts}!` : `+${pts}!`,
                col: '#38BDF8',
                life: 0.78,
              });
            } else {
              streak2 += 1;
              const pts = isSwish && streak2 >= 2 ? 3 : 2;
              s2 += pts;
              pops.push({
                x: hoopX,
                y: CY - 40,
                text: isSwish ? `SWISH +${pts}!` : `+${pts}!`,
                col: '#FB7185',
                life: 0.78,
              });
            }
            audio.playGoal();
            onScoreChange(s1, s2, `First to ${WIN_PTS} Pts`);
            if (s1 >= WIN_PTS) {
              finished = true;
              onGameOver(1, 'Blue Drains the Winning Swish!', s1, s2);
            } else if (s2 >= WIN_PTS) {
              finished = true;
              onGameOver(2, mode === 'vs_cpu' ? 'CPU Wins the Shootout!' : 'Red Drains the Winning Swish!', s1, s2);
            }
          } else if (!b.scored && b.vz < 0 && distHoop >= 25 && distHoop < 36) {
            const nx = (b.x - hoopX) / distHoop;
            const ny = (b.y - CY) / distHoop;
            b.vx = nx * 210;
            b.vy = ny * 210;
            spawnSparks(b.x, b.y, ['#FFFFFF', '#FED7AA'], 5);
            if (b.owner === 1) streak1 = 0;
            else streak2 = 0;
            audio.playWoodTap();
          }

          if (b.z <= 0) {
            b.z = 0;
            b.vz = Math.abs(b.vz) * 0.45;
            if (!b.scored) {
              if (b.owner === 1) streak1 = 0;
              else streak2 = 0;
            }
          }
          if (b.life <= 0) balls.splice(i, 1);
        }
      }

      for (let i = pops.length - 1; i >= 0; i--) {
        pops[i].life -= dt;
        pops[i].y -= 30 * dt;
        if (pops[i].life <= 0) pops.splice(i, 1);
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

      // Render Comic Oak Hardwood Court
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const sx = shake > 0 ? (Math.random() - 0.5) * shake * 7 : 0;
      const sy = shake > 0 ? (Math.random() - 0.5) * shake * 7 : 0;
      ctx.save();
      ctx.translate(sx, sy);

      ctx.drawImage(courtCache, 0, 0, W, H);

      // Moving Hoop Assembly (bracket, white diamond mesh net, glass mount, orange rim)
      const rimR = 29 + hoopPulse * 5;
      // Floor shadow under hoop
      const hsh = ctx.createRadialGradient(hoopX, CY + 10, 6, hoopX, CY + 10, rimR + 16);
      hsh.addColorStop(0, 'rgba(69, 26, 3, 0.36)');
      hsh.addColorStop(1, 'rgba(69, 26, 3, 0)');
      ctx.fillStyle = hsh;
      ctx.beginPath();
      ctx.arc(hoopX, CY + 10, rimR + 16, 0, Math.PI * 2);
      ctx.fill();

      // Sliding carriage bracket on rail
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(hoopX - 36, CY - 12, 72, 24, 8);
      ctx.fill();
      ctx.stroke();

      // Dark net cavity interior
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.arc(hoopX, CY, rimR - 4, 0, Math.PI * 2);
      ctx.fill();

      // Swaying white diamond mesh net chords
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2;
      const spokes = 12;
      const swOff = Math.sin(now * 0.03) * netSway * 5;
      for (let i = 0; i < spokes; i++) {
        const a = (i / spokes) * Math.PI * 2 + swOff * 0.03;
        const a2 = ((i + 1) / spokes) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(hoopX + Math.cos(a) * (rimR - 3), CY + Math.sin(a) * (rimR - 3));
        ctx.lineTo(hoopX + Math.cos(a2) * (rimR * 0.56) + swOff, CY + Math.sin(a2) * (rimR * 0.56) + 2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(hoopX + swOff, CY + 2, rimR * 0.56, 0, Math.PI * 2);
      ctx.stroke();

      // Orange rim with thick ink border + inner highlight
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.arc(hoopX, CY, rimR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = hoopPulse > 0.2 ? '#FACC15' : '#F97316';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(hoopX, CY, rimR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(hoopX, CY, rimR - 1.5, Math.PI * 1.15, Math.PI * 1.65);
      ctx.stroke();

      // Flick Drag Aim Arrow
      Object.values(drags).forEach((d) => {
        const dx = d.nx - d.sx;
        const dy = d.ny - d.sy;
        const len = Math.hypot(dx, dy);
        if (len > 10) {
          ctx.strokeStyle = '#111111';
          ctx.lineWidth = 9;
          ctx.lineCap = 'round';
          ctx.setLineDash([8, 9]);
          ctx.beginPath();
          ctx.moveTo(d.sx, d.sy);
          ctx.lineTo(d.nx, d.ny);
          ctx.stroke();

          ctx.strokeStyle = d.owner === 1 ? '#38BDF8' : '#FB7185';
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.moveTo(d.sx, d.sy);
          ctx.lineTo(d.nx, d.ny);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      });

      // Idle Ready Ball Indicators at baselines so lanes look alive!
      if (!balls.some((b) => b.owner === 1 && b.y > H - 140)) {
        drawBasketball(CX, H - 68, 16, now * 0.0005, 1);
      }
      if (!balls.some((b) => b.owner === 2 && b.y < 140)) {
        drawBasketball(CX, 68, 16, -now * 0.0005, 2);
      }

      // Flying Basketballs sorted by altitude
      const sortedBalls = [...balls].sort((a, b) => a.z - b.z);
      for (const b of sortedBalls) {
        const sc = 1 + b.z / 170;
        const rad = 16.5 * sc;

        // Soft floor shadow
        ctx.fillStyle = `rgba(69, 26, 3, ${Math.max(0.1, 0.3 - b.z * 0.0008)})`;
        ctx.beginPath();
        ctx.ellipse(b.x, b.y + 8, Math.max(9, 16 - b.z * 0.02), Math.max(5, 10 - b.z * 0.015), 0, 0, Math.PI * 2);
        ctx.fill();

        // Motion trail (golden fire when on streak!)
        const onFire = (b.owner === 1 ? streak1 : streak2) >= 2;
        for (let t = 0; t < b.trail.length; t++) {
          const tp = b.trail[t];
          const tr = (t + 1) / b.trail.length;
          ctx.fillStyle = onFire
            ? `rgba(251, 146, 60, ${tr * 0.55})`
            : b.owner === 1
            ? `rgba(56, 189, 248, ${tr * 0.38})`
            : `rgba(251, 113, 133, ${tr * 0.38})`;
          ctx.beginPath();
          ctx.arc(tp.x, tp.y - tp.z * 0.25, rad * 0.72 * tr, 0, Math.PI * 2);
          ctx.fill();
        }

        drawBasketball(b.x, b.y - b.z * 0.25, rad, b.rot, b.owner);
      }

      // Sparks
      for (const sp of sparks) {
        const a = Math.max(0, sp.life / sp.maxLife);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = sp.col;
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size * a, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Score Pops
      for (const p of pops) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life * 1.5);
        ctx.font = '800 21px "Fredoka", sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 5.5;
        ctx.strokeStyle = '#111111';
        ctx.strokeText(p.text, p.x, p.y);
        ctx.fillStyle = p.col;
        ctx.fillText(p.text, p.x, p.y);
        ctx.restore();
      }

      ctx.restore(); // end shake

      // Bottom comic hint badge
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 3.5;
      ctx.font = '800 11px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeText('FLICK TOWARD THE MOVING HOOP TO SCORE!', CX, H - 14);
      ctx.fillText('FLICK TOWARD THE MOVING HOOP TO SCORE!', CX, H - 14);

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
      <div className="relative h-full max-h-full aspect-[440/600] max-w-full rounded-3xl border-[4px] border-zinc-950 shadow-[0_7px_0_#111111] overflow-hidden bg-amber-600">
        <canvas ref={canvasRef} className="w-full h-full block touch-none cursor-pointer" />
      </div>
    </div>
  );
};
