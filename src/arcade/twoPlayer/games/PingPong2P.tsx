import React, { useEffect, useRef } from 'react';
import { TwoPlayerGameProps } from '../TwoPlayerProps';

export const PingPong2P: React.FC<TwoPlayerGameProps> = ({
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
    const H = 640;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    const PAD_R = 31;
    const BALL_R = 11;
    const WIN_SCORE = 7;

    let p1 = { x: W / 2, y: H - 68, vx: 0, vy: 0, pointerId: -1 };
    let p2 = { x: W / 2, y: 68, vx: 0, vy: 0, pointerId: -1 };
    let ball = { x: W / 2, y: H / 2, vx: 165, vy: 345, spin: 0 };
    const trail: { x: number; y: number }[] = [];
    const triangles: { x: number; y: number; vx: number; vy: number; life: number }[] = [];

    let s1 = 0;
    let s2 = 0;
    let servePause = 0.6;
    let finished = false;
    let shake = 0;
    let smashStar: { x: number; y: number; timer: number } | null = null;
    let scoreBanner: { text: string; color: string; timer: number } | null = null;
    const keys = new Set<string>();

    onScoreChange(0, 0, 'First to 7');

    const resetBall = (towardPlayer: 1 | 2) => {
      ball.x = W / 2;
      ball.y = H / 2;
      const angle = (Math.random() - 0.5) * 0.9;
      const spd = 400;
      ball.vx = Math.sin(angle) * spd;
      ball.vy = (towardPlayer === 1 ? 1 : -1) * Math.cos(angle) * spd;
      ball.spin = 0;
      trail.length = 0;
      servePause = 0.55;
    };

    const spawnTriangles = (x: number, y: number) => {
      for (let i = 0; i < 6; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 90 + Math.random() * 180;
        triangles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.25 });
      }
    };

    const toBoard = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / rect.width) * W,
        y: ((clientY - rect.top) / rect.height) * H,
      };
    };

    const clampPad = (pad: typeof p1, isTop: boolean, x: number, y: number) => {
      const nx = Math.max(30 + PAD_R, Math.min(W - 30 - PAD_R, x));
      const minY = isTop ? 30 + PAD_R : H / 2 + PAD_R + 12;
      const maxY = isTop ? H / 2 - PAD_R - 12 : H - 30 - PAD_R;
      const ny = Math.max(minY, Math.min(maxY, y));
      pad.vx = (nx - pad.x) * 24;
      pad.vy = (ny - pad.y) * 24;
      pad.x = nx;
      pad.y = ny;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (pausedRef.current) return;
      canvas.setPointerCapture(e.pointerId);
      const pt = toBoard(e.clientX, e.clientY);
      if (pt.y >= H / 2) {
        p1.pointerId = e.pointerId;
        clampPad(p1, false, pt.x, pt.y);
      } else if (mode === 'local_2p') {
        p2.pointerId = e.pointerId;
        clampPad(p2, true, pt.x, pt.y);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const pt = toBoard(e.clientX, e.clientY);
      if (e.pointerId === p1.pointerId) clampPad(p1, false, pt.x, pt.y);
      else if (e.pointerId === p2.pointerId && mode === 'local_2p') clampPad(p2, true, pt.x, pt.y);
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerId === p1.pointerId) p1.pointerId = -1;
      if (e.pointerId === p2.pointerId) p2.pointerId = -1;
    };

    const onKeyDown = (e: KeyboardEvent) => keys.add(e.code);
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let last = performance.now();
    let raf = 0;

    const collidePaddle = (pad: typeof p1, isTop: boolean) => {
      const dx = ball.x - pad.x;
      const dy = ball.y - pad.y;
      const dist = Math.hypot(dx, dy);
      const minD = PAD_R + BALL_R;
      if (dist < minD && dist > 0.001) {
        const nx = dx / dist;
        const ny = dy / dist;
        ball.x = pad.x + nx * (minD + 1);
        ball.y = pad.y + ny * (minD + 1);

        const currentSpd = Math.min(730, Math.hypot(ball.vx, ball.vy) * 1.045 + 14);
        const angle = Math.max(-1.05, Math.min(1.05, (ball.x - pad.x) / PAD_R));
        ball.vx = Math.sin(angle) * currentSpd + pad.vx * 0.25;
        ball.vy = (isTop ? 1 : -1) * Math.max(250, Math.cos(angle) * currentSpd);
        ball.spin = Math.max(-180, Math.min(180, pad.vx * 0.35));
        audio.playPaddleHit();
        shake = currentSpd > 520 ? 5.5 : 2.5;
        smashStar = { x: ball.x, y: ball.y, timer: 0.16 };
        spawnTriangles(ball.x, ball.y);
      }
    };

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.032, Math.max(0.004, (now - last) / 1000));
      last = now;

      if (!pausedRef.current) {
        const kSpd = 460 * dt;
        if (keys.has('KeyA')) clampPad(p1, false, p1.x - kSpd, p1.y);
        if (keys.has('KeyD')) clampPad(p1, false, p1.x + kSpd, p1.y);
        if (keys.has('KeyW')) clampPad(p1, false, p1.x, p1.y - kSpd);
        if (keys.has('KeyS')) clampPad(p1, false, p1.x, p1.y + kSpd);

        if (mode === 'local_2p') {
          if (keys.has('ArrowLeft')) clampPad(p2, true, p2.x - kSpd, p2.y);
          if (keys.has('ArrowRight')) clampPad(p2, true, p2.x + kSpd, p2.y);
          if (keys.has('ArrowUp')) clampPad(p2, true, p2.x, p2.y - kSpd);
          if (keys.has('ArrowDown')) clampPad(p2, true, p2.x, p2.y + kSpd);
        } else {
          const targetX = ball.vy < 0 ? ball.x + ball.vx * 0.12 : W / 2;
          const targetY = ball.vy < 0 && ball.y < H * 0.42 ? Math.max(62, ball.y - 36) : 68;
          const maxStep = 360 * dt;
          clampPad(
            p2,
            true,
            p2.x + Math.max(-maxStep, Math.min(maxStep, (targetX - p2.x) * 0.2)),
            p2.y + Math.max(-maxStep, Math.min(maxStep, (targetY - p2.y) * 0.16)),
          );
        }
      }

      if (!finished && !pausedRef.current) {
        if (servePause > 0) {
          servePause -= dt;
        } else {
          ball.vx += ball.spin * dt;
          ball.x += ball.vx * dt;
          ball.y += ball.vy * dt;

          trail.push({ x: ball.x, y: ball.y });
          if (trail.length > 16) trail.shift();

          if (ball.x - BALL_R < 26) {
            ball.x = 26 + BALL_R;
            ball.vx = Math.abs(ball.vx);
            audio.playPaddleHit();
          } else if (ball.x + BALL_R > W - 26) {
            ball.x = W - 26 - BALL_R;
            ball.vx = -Math.abs(ball.vx);
            audio.playPaddleHit();
          }

          collidePaddle(p1, false);
          collidePaddle(p2, true);

          if (ball.y < 14) {
            s1 += 1;
            shake = 7;
            scoreBanner = { text: 'BLUE +1!', color: '#29B6F6', timer: 0.72 };
            audio.playGoal();
            onScoreChange(s1, s2, 'First to 7');
            if (s1 >= WIN_SCORE) {
              finished = true;
              onGameOver(1, 'Blue Wins Ping Pong!', s1, s2);
            } else {
              resetBall(2);
            }
          } else if (ball.y > H - 14) {
            s2 += 1;
            shake = 7;
            scoreBanner = { text: 'RED +1!', color: '#FF3B30', timer: 0.72 };
            audio.playGoal();
            onScoreChange(s1, s2, 'First to 7');
            if (s2 >= WIN_SCORE) {
              finished = true;
              onGameOver(2, mode === 'vs_cpu' ? 'CPU Wins Ping Pong!' : 'Red Wins Ping Pong!', s1, s2);
            } else {
              resetBall(1);
            }
          }
        }
      }

      for (let i = triangles.length - 1; i >= 0; i--) {
        triangles[i].x += triangles[i].vx * dt;
        triangles[i].y += triangles[i].vy * dt;
        triangles[i].life -= dt;
        if (triangles[i].life <= 0) triangles.splice(i, 1);
      }

      p1.vx *= 0.72;
      p1.vy *= 0.72;
      p2.vx *= 0.72;
      p2.vy *= 0.72;

      shake = Math.max(0, shake - dt * 28);
      if (smashStar) {
        smashStar.timer -= dt;
        if (smashStar.timer <= 0) smashStar = null;
      }
      if (scoreBanner) {
        scoreBanner.timer -= dt;
        if (scoreBanner.timer <= 0) scoreBanner = null;
      }

      // Render matching the bold comic-outlined JindoBlu Ping Pong icon
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (shake > 0.2) {
        ctx.translate((Math.random() - 0.5) * shake * 2, (Math.random() - 0.5) * shake * 2);
      }
      ctx.fillStyle = '#FFC107';
      ctx.fillRect(-10, -10, W + 20, H + 20);

      // Table hard shadow
      ctx.fillStyle = 'rgba(0,0,0,0.24)';
      ctx.fillRect(32, 32, W - 44, H - 44);

      // Green Table with thick black comic border
      ctx.fillStyle = '#22C55E';
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 8;
      ctx.fillRect(24, 24, W - 48, H - 48);
      ctx.strokeRect(24, 24, W - 48, H - 48);

      // Crisp glossy corner table reflections
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.roundRect(38, 38, 12, 72, 6);
      ctx.roundRect(W - 50, H - 110, 12, 72, 6);
      ctx.fill();

      // Crisp White Center Divider
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(W / 2 - 3, 28, 6, H - 56);

      // Detailed Mesh Center Net
      ctx.fillStyle = '#111111';
      ctx.fillRect(14, H / 2 - 6, W - 28, 12);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(18, H / 2);
      ctx.lineTo(W - 18, H / 2);
      for (let nx = 26; nx < W - 22; nx += 14) {
        ctx.moveTo(nx, H / 2 - 5);
        ctx.lineTo(nx, H / 2 + 5);
      }
      ctx.stroke();

      // Sweeping white swoosh trail
      for (let i = 0; i < trail.length; i++) {
        const pt = trail[i];
        const ratio = (i + 1) / trail.length;
        ctx.fillStyle = `rgba(255,255,255,${ratio * 0.72})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, BALL_R * ratio * 1.15, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw Paddles with thick black outline
      const drawPaddle = (x: number, y: number, col: string, isTop: boolean) => {
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.24)';
        ctx.beginPath();
        ctx.arc(x + 3, y + 6, PAD_R, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 4.5;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.roundRect(x - 6, isTop ? y - PAD_R - 15 : y + PAD_R - 3, 12, 18, 3);
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(x, y, PAD_R, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Crossband stripe across racket like Image 3
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x - PAD_R + 4, y - 4);
        ctx.lineTo(x + PAD_R - 4, y + 4);
        ctx.stroke();
        ctx.restore();
      };

      drawPaddle(p2.x, p2.y, '#FF3B30', true);
      drawPaddle(p1.x, p1.y, '#29B6F6', false);

      // Yellow Ball with thick black comic outline
      ctx.fillStyle = 'rgba(0,0,0,0.26)';
      ctx.beginPath();
      ctx.arc(ball.x + 2, ball.y + 5, BALL_R, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Black Comic Impact Triangles
      ctx.fillStyle = '#111111';
      for (const tr of triangles) {
        ctx.globalAlpha = Math.max(0, tr.life * 4);
        ctx.beginPath();
        ctx.moveTo(tr.x, tr.y - 6);
        ctx.lineTo(tr.x + 5, tr.y + 5);
        ctx.lineTo(tr.x - 5, tr.y + 5);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Yellow Comic Starburst on paddle smash
      if (smashStar) {
        ctx.save();
        ctx.translate(smashStar.x, smashStar.y);
        const s = 0.7 + (0.16 - smashStar.timer) * 4;
        ctx.scale(s, s);
        ctx.fillStyle = '#FFC107';
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const r = i % 2 === 0 ? 18 : 8;
          const a = (i * Math.PI) / 4;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Score Callout Banner
      if (scoreBanner) {
        ctx.save();
        ctx.translate(W / 2, H / 2);
        ctx.rotate(-0.06);
        ctx.fillStyle = scoreBanner.color;
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.roundRect(-94, -28, 188, 56, 16);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = scoreBanner.color === '#29B6F6' ? '#111111' : '#FFFFFF';
        ctx.font = 'bold 30px Fredoka, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(scoreBanner.text, 0, 2);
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
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [mode, roundKey, audio, onScoreChange, onGameOver]);

  return (
    <div className="w-full h-full flex items-center justify-center p-2">
      <div className="relative h-full max-h-full aspect-[440/640] max-w-full rounded-3xl border-[4px] border-zinc-950 shadow-[0_7px_0_#111111] overflow-hidden bg-amber-400">
        <canvas ref={canvasRef} className="w-full h-full block touch-none cursor-grab active:cursor-grabbing" />
      </div>
    </div>
  );
};
