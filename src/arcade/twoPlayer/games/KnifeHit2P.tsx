import React, { useEffect, useRef } from 'react';
import { TwoPlayerGameProps } from '../TwoPlayerProps';

interface StuckKnife {
  angle: number;
  owner: 1 | 2;
}

interface FlyingKnife {
  x: number;
  y: number;
  vy: number;
  owner: 1 | 2;
  bounced: boolean;
  rot: number;
  vx: number;
}

interface Chip {
  x: number;
  y: number;
  vx: number;
  vy: number;
  col: string;
  size: number;
  rot: number;
  life: number;
  maxLife: number;
  star?: boolean;
}

export const KnifeHit2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer = false,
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
    const LOG_R = 74;
    const WIN_SCORE = 12;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    let logAngle = 0;
    let logSpeed = 1.9;
    let logDirTimer = 2.8;
    let s1 = 0;
    let s2 = 0;
    let stun1 = 0;
    let stun2 = 0;
    let logShake = 0;
    let clangFlash = 0;
    let wave = 1;
    let finished = false;
    let cpuCooldown = 0.7;

    let stuck: StuckKnife[] = [
      { angle: 0.4, owner: 1 },
      { angle: 2.5, owner: 2 },
    ];
    let appleAngle: number | null = -1.2;
    const flying: FlyingKnife[] = [];
    const chips: Chip[] = [];

    const spawnBurst = (x: number, y: number, col: string, count: number, star = false) => {
      for (let c = 0; c < count; c++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 80 + Math.random() * 210;
        chips.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          col,
          size: star ? 7 + Math.random() * 5 : 4 + Math.random() * 5,
          rot: Math.random() * Math.PI * 2,
          life: 0.28 + Math.random() * 0.2,
          maxLife: 0.48,
          star,
        });
      }
    };

    onScoreChange(0, 0, `First to ${WIN_SCORE} Hits`);

    const throwKnife = (player: 1 | 2) => {
      if (pausedRef.current || finished) return;
      if (player === 1 && stun1 > 0) return;
      if (player === 2 && stun2 > 0) return;
      if (flying.some((k) => k.owner === player && !k.bounced)) return;

      flying.push({
        x: CX,
        y: player === 1 ? H - 76 : 76,
        vy: player === 1 ? -1150 : 1150,
        vx: 0,
        owner: player,
        bounced: false,
        rot: player === 1 ? 0 : Math.PI,
      });
      audio.playDash();
    };

    const toBoard = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / rect.width) * W,
        y: ((clientY - rect.top) / rect.height) * H,
      };
    };

    const onPointerDown = (e: PointerEvent) => {
      const pt = toBoard(e.clientX, e.clientY);
      if (mode === 'vs_cpu') throwKnife(1);
      else throwKnife(pt.y >= CY ? 1 : 2);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'KeyW') {
        e.preventDefault();
        throwKnife(1);
      } else if (e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'Enter') {
        if (mode === 'local_2p') {
          e.preventDefault();
          throwKnife(2);
        }
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);

    let last = performance.now();
    let raf = 0;

    const normAngle = (a: number) => {
      let r = a % (Math.PI * 2);
      if (r < 0) r += Math.PI * 2;
      return r;
    };

    const angleDiff = (a: number, b: number) => {
      const d = Math.abs(normAngle(a) - normAngle(b));
      return Math.min(d, Math.PI * 2 - d);
    };

    // Helper: draw metallic beveled comic knife with brass crossguard & wrapped grip
    const drawBlade = (x: number, y: number, ang: number, owner: 1 | 2) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);

      // Blade shadow
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.moveTo(-4, 14);
      ctx.lineTo(2, -22);
      ctx.lineTo(8, 14);
      ctx.closePath();
      ctx.fill();

      // Double-bevel steel blade
      ctx.beginPath();
      ctx.moveTo(-6, 12);
      ctx.lineTo(0, -24);
      ctx.lineTo(6, 12);
      ctx.closePath();
      ctx.fillStyle = '#CBD5E1';
      ctx.fill();

      // Bright specular left edge
      ctx.beginPath();
      ctx.moveTo(-5, 12);
      ctx.lineTo(0, -23);
      ctx.lineTo(0, 12);
      ctx.closePath();
      ctx.fillStyle = '#F8FAFC';
      ctx.fill();

      // Crisp outline on blade
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-6, 12);
      ctx.lineTo(0, -24);
      ctx.lineTo(6, 12);
      ctx.closePath();
      ctx.stroke();

      // Brass crossguard
      const gg = ctx.createLinearGradient(-12, 10, 12, 16);
      gg.addColorStop(0, '#FEF08A');
      gg.addColorStop(0.5, '#F59E0B');
      gg.addColorStop(1, '#B45309');
      ctx.fillStyle = gg;
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-12, 9, 24, 7, 3.5);
      ctx.fill();
      ctx.stroke();

      // Wrapped handle with team stripe bands
      ctx.fillStyle = owner === 1 ? '#0EA5E9' : '#EF4444';
      ctx.beginPath();
      ctx.roundRect(-6.5, 16, 13, 24, 5);
      ctx.fill();
      ctx.stroke();

      // Grip wrapping notches
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-5.5, 22);
      ctx.lineTo(5.5, 24);
      ctx.moveTo(-5.5, 29);
      ctx.lineTo(5.5, 31);
      ctx.stroke();

      // Pommel stud
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 40, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    };

    const drawApple = (ax: number, ay: number) => {
      ctx.save();
      ctx.translate(ax, ay);

      // Soft shadow
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath();
      ctx.arc(2, 4, 14, 0, Math.PI * 2);
      ctx.fill();

      // Stem
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.quadraticCurveTo(3, -18, 6, -19);
      ctx.stroke();

      // Leaf
      ctx.fillStyle = '#4ADE80';
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(-6, -14, 6.5, 3.8, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glossy plump green apple body
      const ag = ctx.createRadialGradient(-4, -4, 1, 0, 0, 15);
      ag.addColorStop(0, '#BBF7D0');
      ag.addColorStop(0.45, '#22C55E');
      ag.addColorStop(1, '#15803D');
      ctx.fillStyle = ag;
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(0, 0, 13.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Specular shine
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.ellipse(-4.5, -4.5, 4, 2.2, -0.6, 0, Math.PI * 2);
      ctx.fill();

      // Crisp +2 badge
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 3;
      ctx.font = '800 10px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeText('+2', 0, 2);
      ctx.fillText('+2', 0, 2);

      ctx.restore();
    };

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.03, Math.max(0.004, (now - last) / 1000));
      last = now;

      if (!finished && !pausedRef.current) {
        stun1 = Math.max(0, stun1 - dt);
        stun2 = Math.max(0, stun2 - dt);
        logShake = Math.max(0, logShake - dt * 5.5);
        clangFlash = Math.max(0, clangFlash - dt * 4);

        logDirTimer -= dt;
        if (logDirTimer <= 0) {
          logDirTimer = 1.9 + Math.random() * 1.5;
          const sign = Math.random() < 0.5 ? -1 : 1;
          logSpeed = sign * (1.8 + wave * 0.25 + Math.random() * 0.9);
        }
        logAngle += logSpeed * dt;

        if (mode === 'vs_cpu' && stun2 <= 0) {
          cpuCooldown -= dt;
          if (cpuCooldown <= 0) {
            const topLocal = normAngle(-Math.PI / 2 - logAngle);
            const blocked = stuck.some((sk) => angleDiff(sk.angle, topLocal) < 0.34);
            if (!blocked || Math.random() < 0.14) {
              throwKnife(2);
              cpuCooldown = 0.52 + Math.random() * 0.35;
            }
          }
        }

        for (let i = flying.length - 1; i >= 0; i--) {
          const k = flying[i];
          k.x += k.vx * dt;
          k.y += k.vy * dt;

          if (k.bounced) {
            k.rot += 14 * dt;
            if (k.y < -60 || k.y > H + 60 || k.x < -60 || k.x > W + 60) {
              flying.splice(i, 1);
            }
            continue;
          }

          const hitTop = k.owner === 2 && k.y + 24 >= CY - LOG_R;
          const hitBot = k.owner === 1 && k.y - 24 <= CY + LOG_R;
          if (hitTop || hitBot) {
            const worldHitAngle = k.owner === 1 ? Math.PI / 2 : -Math.PI / 2;
            const localAngle = normAngle(worldHitAngle - logAngle);
            const impactY = k.owner === 1 ? CY + LOG_R : CY - LOG_R;

            const collides = stuck.some((sk) => angleDiff(sk.angle, localAngle) < 0.24);
            if (collides) {
              k.bounced = true;
              k.vy = k.owner === 1 ? 420 : -420;
              k.vx = (Math.random() - 0.5) * 320;
              if (k.owner === 1) stun1 = 0.85;
              else stun2 = 0.85;
              clangFlash = 1;
              logShake = 1.2;
              audio.playHit();
              spawnBurst(CX, impactY, '#FACC15', 14, true);
            } else {
              flying.splice(i, 1);
              stuck.push({ angle: localAngle, owner: k.owner });
              logShake = 0.9;
              audio.playKnifeThunk();

              let pts = 1;
              if (appleAngle !== null && angleDiff(appleAngle, localAngle) < 0.34) {
                const awa = logAngle + appleAngle;
                spawnBurst(CX + Math.cos(awa) * (LOG_R + 14), CY + Math.sin(awa) * (LOG_R + 14), '#4ADE80', 14, false);
                appleAngle = null;
                pts = 2;
                audio.playCoin();
              }

              if (k.owner === 1) s1 += pts;
              else s2 += pts;

              spawnBurst(CX, impactY, '#FDE68A', 10, false);

              if (stuck.length >= 9) {
                wave += 1;
                stuck = [];
                appleAngle = Math.random() * Math.PI * 2;
                spawnBurst(CX, CY, '#FACC15', 22, true);
                audio.playPowerup();
              }

              onScoreChange(s1, s2, `Wave ${wave} · First to ${WIN_SCORE}`);
              if (s1 >= WIN_SCORE) {
                finished = true;
                onGameOver(1, 'Blue Mastered the Blade!', s1, s2);
              } else if (s2 >= WIN_SCORE) {
                finished = true;
                onGameOver(2, mode === 'vs_cpu' ? 'CPU Wins Knife Hit!' : 'Red Mastered the Blade!', s1, s2);
              }
            }
          }
        }
      }

      for (let i = chips.length - 1; i >= 0; i--) {
        const ch = chips[i];
        ch.x += ch.vx * dt;
        ch.y += ch.vy * dt;
        ch.vx *= 0.93;
        ch.vy *= 0.93;
        ch.rot += dt * 9;
        ch.life -= dt;
        if (ch.life <= 0) chips.splice(i, 1);
      }

      // ==================== RENDER STADIUM DOJO ARENA ====================
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Bright bold-ink cartoon dojo background
      const bg = ctx.createRadialGradient(CX, CY, 45, CX, CY, H * 0.72);
      bg.addColorStop(0, '#FFF5D6');
      bg.addColorStop(0.55, '#F5D6A1');
      bg.addColorStop(1, '#DDA96A');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Subtle diagonal halftone rays spinning gently behind log
      ctx.save();
      ctx.translate(CX, CY);
      ctx.rotate(now * 0.00018);
      for (let i = 0; i < 12; i++) {
        ctx.rotate((Math.PI * 2) / 12);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-28, -420);
        ctx.lineTo(28, -420);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Team Side Glow Halves
      const topTint = ctx.createLinearGradient(0, 0, 0, CY);
      topTint.addColorStop(0, 'rgba(239, 68, 68, 0.32)');
      topTint.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = topTint;
      ctx.fillRect(0, 0, W, CY);

      const botTint = ctx.createLinearGradient(0, CY, 0, H);
      botTint.addColorStop(0, 'rgba(14, 165, 233, 0)');
      botTint.addColorStop(1, 'rgba(14, 165, 233, 0.32)');
      ctx.fillStyle = botTint;
      ctx.fillRect(0, CY, W, CY);

      // Center throwing sightlines
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 9]);
      ctx.beginPath();
      ctx.moveTo(22, CY);
      ctx.lineTo(W - 22, CY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Soft warm spotlight halo behind log
      const halo = ctx.createRadialGradient(CX, CY, LOG_R * 0.6, CX, CY, LOG_R + 55);
      halo.addColorStop(0, 'rgba(253, 224, 71, 0.25)');
      halo.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(CX, CY, LOG_R + 55, 0, Math.PI * 2);
      ctx.fill();

      const sx = (Math.random() - 0.5) * logShake * 8;
      const sy = (Math.random() - 0.5) * logShake * 8;

      // Stuck Knives
      for (const sk of stuck) {
        const wa = logAngle + sk.angle;
        const kx = CX + sx + Math.cos(wa) * (LOG_R + 14);
        const ky = CY + sy + Math.sin(wa) * (LOG_R + 14);
        drawBlade(kx, ky, wa - Math.PI / 2, sk.owner);
      }

      // Bonus glossy green apple
      if (appleAngle !== null) {
        const wa = logAngle + appleAngle;
        const ax = CX + sx + Math.cos(wa) * (LOG_R + 14);
        const ay = CY + sy + Math.sin(wa) * (LOG_R + 14);
        drawApple(ax, ay);
      }

      // Richly textured 3D wooden tree stump target log
      ctx.save();
      ctx.translate(CX + sx, CY + sy);

      // Ground drop shadow
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.arc(0, 10, LOG_R + 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(logAngle);

      // Bark outer ring with rough ridges
      const barkGrad = ctx.createRadialGradient(-10, -10, LOG_R - 14, 0, 0, LOG_R + 4);
      barkGrad.addColorStop(0, '#92400E');
      barkGrad.addColorStop(0.65, '#78350F');
      barkGrad.addColorStop(1, '#451A03');
      ctx.fillStyle = barkGrad;
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 5;
      ctx.beginPath();
      const bumps = 28;
      for (let i = 0; i < bumps; i++) {
        const a = (i / bumps) * Math.PI * 2;
        const r = LOG_R + (i % 2 === 0 ? 2.5 : -1.5);
        const bx = Math.cos(a) * r;
        const by = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(bx, by);
        else ctx.lineTo(bx, by);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner sawn wood face
      const wg = ctx.createRadialGradient(-14, -14, 8, 0, 0, LOG_R - 8);
      wg.addColorStop(0, '#FEF3C7');
      wg.addColorStop(0.6, '#FCD34D');
      wg.addColorStop(1, '#D97706');
      ctx.fillStyle = wg;
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, LOG_R - 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Organic annual growth rings
      ctx.strokeStyle = 'rgba(180, 83, 9, 0.45)';
      ctx.lineWidth = 2.5;
      for (const rr of [LOG_R - 24, LOG_R - 37, LOG_R - 50, LOG_R - 62]) {
        ctx.beginPath();
        ctx.ellipse(2, -1, rr, rr * 0.96, 0.3, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Wood grain cracks & knots
      ctx.strokeStyle = 'rgba(120, 53, 15, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(LOG_R - 18, 12);
      ctx.moveTo(-4, 2);
      ctx.lineTo(-32, -26);
      ctx.stroke();

      // Center heartwood knot
      ctx.fillStyle = '#B45309';
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // Flying Knives with motion speed streak
      for (const k of flying) {
        if (!k.bounced) {
          ctx.fillStyle = k.owner === 1 ? 'rgba(56,189,248,0.35)' : 'rgba(251,113,133,0.35)';
          ctx.fillRect(k.x - 4, k.owner === 1 ? k.y : k.y - 46, 8, 46);
        }
        drawBlade(k.x, k.y, k.rot, k.owner);
      }

      // Ready Knives at Bottom & Top with subtle pulse ring
      if (stun1 <= 0) {
        ctx.strokeStyle = 'rgba(56,189,248,0.45)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(CX, H - 54, 28 + Math.sin(now * 0.008) * 3, 0, Math.PI * 2);
        ctx.stroke();
        drawBlade(CX, H - 58, 0, 1);
      } else {
        ctx.fillStyle = '#38BDF8';
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 4;
        ctx.font = '800 16px "Fredoka", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeText('CLANG! RECOVERING...', CX, H - 50);
        ctx.fillText('CLANG! RECOVERING...', CX, H - 50);
      }

      if (stun2 <= 0) {
        ctx.strokeStyle = 'rgba(251,113,133,0.45)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(CX, 54, 28 + Math.sin(now * 0.008) * 3, 0, Math.PI * 2);
        ctx.stroke();
        drawBlade(CX, 58, Math.PI, 2);
      } else {
        ctx.save();
        if (mode === 'local_2p' && flipTopPlayer) {
          ctx.translate(CX, 54);
          ctx.rotate(Math.PI);
          ctx.translate(-CX, -54);
        }
        ctx.fillStyle = '#FB7185';
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 4;
        ctx.font = '800 16px "Fredoka", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeText('CLANG! RECOVERING...', CX, 54);
        ctx.fillText('CLANG! RECOVERING...', CX, 54);
        ctx.restore();
      }

      // Wood chips & clang star sparks
      for (const ch of chips) {
        const a = Math.max(0, ch.life / ch.maxLife);
        ctx.save();
        ctx.translate(ch.x, ch.y);
        ctx.rotate(ch.rot);
        ctx.globalAlpha = a;
        ctx.fillStyle = ch.col;
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 1.6;
        if (ch.star) {
          ctx.beginPath();
          for (let i = 0; i < 8; i++) {
            const rad = i % 2 === 0 ? ch.size : ch.size * 0.4;
            const ang = (i * Math.PI) / 4;
            if (i === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
            else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillRect(-ch.size / 2, -ch.size * 0.35, ch.size, ch.size * 0.7);
          ctx.strokeRect(-ch.size / 2, -ch.size * 0.35, ch.size, ch.size * 0.7);
        }
        ctx.restore();
      }

      // Clang flash overlay
      if (clangFlash > 0) {
        ctx.fillStyle = `rgba(250, 204, 21, ${clangFlash * 0.25})`;
        ctx.fillRect(0, 0, W, H);
      }

      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 3.5;
      ctx.font = '800 11px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeText('TAP YOUR HALF TO THROW KNIVES!', CX, H - 12);
      ctx.fillText('TAP YOUR HALF TO THROW KNIVES!', CX, H - 12);
      if (mode === 'local_2p' && flipTopPlayer) {
        ctx.save();
        ctx.translate(CX, 14);
        ctx.rotate(Math.PI);
        ctx.strokeText('TAP YOUR HALF TO THROW KNIVES!', 0, 0);
        ctx.fillText('TAP YOUR HALF TO THROW KNIVES!', 0, 0);
        ctx.restore();
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mode, flipTopPlayer, roundKey, audio, onScoreChange, onGameOver]);

  return (
    <div className="w-full h-full flex items-center justify-center p-2">
      <div className="relative h-full max-h-full aspect-[440/600] max-w-full rounded-[28px] border-[4px] border-[#232A32] shadow-[0_7px_0_#232A32] overflow-hidden bg-[#F5D6A1]">
        <canvas ref={canvasRef} className="w-full h-full block touch-none cursor-pointer" />
      </div>
    </div>
  );
};
