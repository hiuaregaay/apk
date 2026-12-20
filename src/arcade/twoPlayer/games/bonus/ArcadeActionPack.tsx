import React, { useEffect, useRef, useState } from 'react';
import { TwoPlayerGameProps } from '../../TwoPlayerProps';
import { SplitPhoneFrame } from '../../components/SplitPhoneFrame';

const INK = '#111111';
const BLUE = '#29B6F6';
const BLUE_DK = '#0284C7';
const RED = '#FF3B30';
const RED_DK = '#B91C1C';
const YELLOW = '#FFC107';
const GREEN = '#22C55E';

// ==================== 16. BRICK BREAKER 2P ====================
export const BrickBreaker2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const W = 480;
    const H = 640;
    const PW = 104;
    const PH = 20;
    const BR = 11;

    let p1x = W / 2;
    let p2x = W / 2;
    let p1Wide = 0;
    let p2Wide = 0;
    let b1 = { x: W / 2, y: H - 150, vx: 185, vy: -330 };
    let b2 = { x: W / 2, y: 150, vx: -185, vy: 330 };
    const bricks: { x: number; y: number; w: number; h: number; color: string; hp: number }[] = [];
    const drops: { x: number; y: number; vy: number; color: string }[] = [];
    const palette = [YELLOW, '#38BDF8', '#FB7185', GREEN];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 6; c++) {
        const armored = (r === 1 || r === 2) && (c === 2 || c === 3);
        bricks.push({ x: 22 + c * 74, y: H / 2 - 64 + r * 32, w: 66, h: 25, color: palette[r], hp: armored ? 2 : 1 });
      }
    }
    const sparks: { x: number; y: number; vx: number; vy: number; color: string; life: number }[] = [];
    let scores = { p1: 0, p2: 0 };
    let finished = false;
    let raf = 0;
    let last = performance.now();

    onScoreChange(0, 0, 'Smash More Bricks!');

    const keys = new Set<string>();
    const onKD = (e: KeyboardEvent) => keys.add(e.code);
    const onKU = (e: KeyboardEvent) => keys.delete(e.code);
    window.addEventListener('keydown', onKD);
    window.addEventListener('keyup', onKU);

    const ptrs = new Map<number, 1 | 2>();
    const toGame = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
    };
    const onDown = (e: PointerEvent) => {
      const pt = toGame(e);
      const who: 1 | 2 = pt.y > H / 2 ? 1 : 2;
      if (who === 2 && mode === 'vs_cpu') return;
      ptrs.set(e.pointerId, who);
      if (who === 1) p1x = pt.x; else p2x = pt.x;
    };
    const onMove = (e: PointerEvent) => {
      const who = ptrs.get(e.pointerId);
      if (!who) return;
      const pt = toGame(e);
      if (who === 1) p1x = pt.x;
      else p2x = pt.x;
    };
    const onUp = (e: PointerEvent) => ptrs.delete(e.pointerId);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);

    const stepBall = (b: typeof b1, owner: 1 | 2, dt: number) => {
      const w1 = p1Wide > 0 ? PW + 44 : PW;
      const w2 = p2Wide > 0 ? PW + 44 : PW;
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.x < BR + 6) { b.x = BR + 6; b.vx = Math.abs(b.vx); }
      if (b.x > W - BR - 6) { b.x = W - BR - 6; b.vx = -Math.abs(b.vx); }
      if (b.y < 46 && Math.abs(b.x - p2x) < w2 / 2 + BR && b.vy < 0) {
        b.y = 46; b.vy = Math.max(265, Math.abs(b.vy)); b.vx += (b.x - p2x) * 3.4; audio.playPaddleHit();
      } else if (b.y < BR + 6) { b.y = BR + 6; b.vy = Math.max(245, Math.abs(b.vy)); }
      if (b.y > H - 46 && Math.abs(b.x - p1x) < w1 / 2 + BR && b.vy > 0) {
        b.y = H - 46; b.vy = -Math.max(265, Math.abs(b.vy)); b.vx += (b.x - p1x) * 3.4; audio.playPaddleHit();
      } else if (b.y > H - BR - 6) { b.y = H - BR - 6; b.vy = -Math.max(245, Math.abs(b.vy)); }
      b.vx = Math.max(-440, Math.min(440, b.vx));

      for (const br of bricks) {
        if (br.hp <= 0) continue;
        if (b.x + BR > br.x && b.x - BR < br.x + br.w && b.y + BR > br.y && b.y - BR < br.y + br.h) {
          br.hp -= 1;
          b.vy = -b.vy;
          if (br.hp <= 0) {
            if (owner === 1) scores.p1 += 1; else scores.p2 += 1;
            if (Math.random() < 0.28) {
              drops.push({ x: br.x + br.w / 2, y: br.y + br.h / 2, vy: owner === 1 ? 155 : -155, color: '#FACC15' });
            }
            audio.playCoin();
          } else {
            audio.playPaddleHit();
          }
          for (let k = 0; k < 8; k++) {
            const a = Math.random() * Math.PI * 2;
            sparks.push({ x: br.x + br.w / 2, y: br.y + br.h / 2, vx: Math.cos(a) * 165, vy: Math.sin(a) * 165, color: br.color, life: 0.35 });
          }
          onScoreChange(scores.p1, scores.p2, 'Smash More Bricks!');
          break;
        }
      }
    };

    const loop = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      p1Wide = Math.max(0, p1Wide - dt);
      p2Wide = Math.max(0, p2Wide - dt);
      const w1 = p1Wide > 0 ? PW + 44 : PW;
      const w2 = p2Wide > 0 ? PW + 44 : PW;

      if (!finished) {
        if (keys.has('KeyA')) p1x -= 390 * dt;
        if (keys.has('KeyD')) p1x += 390 * dt;
        if (mode === 'vs_cpu') {
          p2x += (b2.x - p2x) * Math.min(1, dt * 6.5);
        } else {
          if (keys.has('ArrowLeft')) p2x -= 390 * dt;
          if (keys.has('ArrowRight')) p2x += 390 * dt;
        }
        p1x = Math.max(w1 / 2 + 10, Math.min(W - w1 / 2 - 10, p1x));
        p2x = Math.max(w2 / 2 + 10, Math.min(W - w2 / 2 - 10, p2x));

        stepBall(b1, 1, dt);
        stepBall(b2, 2, dt);

        for (let i = drops.length - 1; i >= 0; i--) {
          const d = drops[i];
          d.y += d.vy * dt;
          if (d.y > H - 46 && d.y < H - 10 && Math.abs(d.x - p1x) < w1 / 2 + 12) {
            p1Wide = 6.5; audio.playPowerup(); drops.splice(i, 1); continue;
          }
          if (d.y < 46 && d.y > 10 && Math.abs(d.x - p2x) < w2 / 2 + 12) {
            p2Wide = 6.5; audio.playPowerup(); drops.splice(i, 1); continue;
          }
          if (d.y < -20 || d.y > H + 20) drops.splice(i, 1);
        }

        if (bricks.every((br) => br.hp <= 0)) {
          finished = true;
          audio.playVictory();
          const w = scores.p1 > scores.p2 ? 1 : scores.p2 > scores.p1 ? 2 : 'draw';
          onGameOver(w, w === 1 ? 'P1 Smashed Most!' : w === 2 ? (mode === 'vs_cpu' ? 'CPU Smashed Most!' : 'P2 Smashed Most!') : 'Brick Tie!', scores.p1, scores.p2);
        }
      }

      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#1E1B4B'); bg.addColorStop(0.5, '#0F172A'); bg.addColorStop(1, '#1E293B');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

      for (const br of bricks) {
        if (br.hp <= 0) continue;
        ctx.fillStyle = br.hp >= 2 ? '#CBD5E1' : br.color;
        ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.roundRect(br.x, br.y, br.w, br.h, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.42)';
        ctx.fillRect(br.x + 6, br.y + 4, br.w - 12, 5);
        if (br.hp >= 2) {
          ctx.fillStyle = INK;
          ctx.font = '900 12px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('ARMOR', br.x + br.w / 2, br.y + 17);
        }
      }

      for (const d of drops) {
        ctx.fillStyle = d.color; ctx.strokeStyle = INK; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.roundRect(d.x - 13, d.y - 10, 26, 20, 6); ctx.fill(); ctx.stroke();
        ctx.fillStyle = INK; ctx.font = '900 11px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('W+', d.x, d.y + 4);
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life -= dt;
        if (s.life <= 0) { sparks.splice(i, 1); continue; }
        s.x += s.vx * dt; s.y += s.vy * dt;
        ctx.globalAlpha = Math.max(0, s.life * 2.5);
        ctx.fillStyle = s.color;
        ctx.fillRect(s.x - 4, s.y - 4, 8, 8);
      }
      ctx.globalAlpha = 1;

      ctx.fillStyle = p1Wide > 0 ? '#FACC15' : BLUE; ctx.strokeStyle = INK; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(p1x - w1 / 2, H - 36, w1, PH, 10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = p2Wide > 0 ? '#FACC15' : RED;
      ctx.beginPath(); ctx.roundRect(p2x - w2 / 2, 16, w2, PH, 10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#7DD3FC'; ctx.beginPath(); ctx.arc(b1.x, b1.y, BR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FCA5A5'; ctx.beginPath(); ctx.arc(b2.x, b2.y, BR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKD);
      window.removeEventListener('keyup', onKU);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
    };
  }, [roundKey, mode, audio, onScoreChange, onGameOver]);

  return (
    <div className="w-full h-full flex flex-col items-center justify-center p-2 gap-1.5">
      <span className="px-4 py-1 rounded-xl bg-amber-300 text-zinc-950 font-display font-bold text-xs border-[2.5px] border-zinc-950 shadow-[0_3px_0_#111]">
        DRAG OR A/D · ←/→ · CATCH W+ PADDLE BOOST!
      </span>
      <canvas ref={canvasRef} width={480} height={640} className="max-h-[80vh] max-w-full rounded-3xl touch-none border-4 border-zinc-950 shadow-[0_8px_0_#111]" />
    </div>
  );
};

// ==================== 17. SPACE DUEL 2P ====================
export const SpaceDuel2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const WIN = 5;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const W = 480;
    const H = 640;

    let p1x = W / 2;
    let p2x = W / 2;
    let p1Target = W / 2;
    let p2Target = W / 2;
    let p1Flash = 0;
    let p2Flash = 0;
    let p1Rapid = 0;
    let p2Rapid = 0;
    const lasers: { x: number; y: number; vy: number; owner: 1 | 2 }[] = [];
    const rocks = [
      { x: 135, y: H / 2, r: 28, vx: 42 },
      { x: 345, y: H / 2, r: 28, vx: -42 },
    ];
    const booms: { x: number; y: number; vx: number; vy: number; color: string; life: number }[] = [];
    let cd1 = 0.25;
    let cd2 = 0.35;
    let scores = { p1: 0, p2: 0 };
    const stars = Array.from({ length: 48 }, () => ({ x: Math.random() * W, y: Math.random() * H, r: 1 + Math.random() * 2.2, s: 25 + Math.random() * 45 }));
    let finished = false;
    let raf = 0;
    let last = performance.now();

    onScoreChange(0, 0, `First to ${WIN} Hits`);
    const keys = new Set<string>();
    const onKD = (e: KeyboardEvent) => keys.add(e.code);
    const onKU = (e: KeyboardEvent) => keys.delete(e.code);
    window.addEventListener('keydown', onKD);
    window.addEventListener('keyup', onKU);

    const ptrs = new Map<number, 1 | 2>();
    const toGame = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
    };
    const onDown = (e: PointerEvent) => {
      const pt = toGame(e);
      const who: 1 | 2 = pt.y > H / 2 ? 1 : 2;
      if (who === 2 && mode === 'vs_cpu') return;
      ptrs.set(e.pointerId, who);
      if (who === 1) p1Target = pt.x; else p2Target = pt.x;
    };
    const onMove = (e: PointerEvent) => {
      const who = ptrs.get(e.pointerId);
      if (!who) return;
      const pt = toGame(e);
      if (who === 1) p1Target = pt.x; else p2Target = pt.x;
    };
    const onUp = (e: PointerEvent) => ptrs.delete(e.pointerId);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);

    const addBoom = (x: number, y: number, col: string) => {
      for (let i = 0; i < 14; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 80 + Math.random() * 190;
        booms.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, color: col, life: 0.45 });
      }
    };

    const loop = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      p1Flash = Math.max(0, p1Flash - dt);
      p2Flash = Math.max(0, p2Flash - dt);
      p1Rapid = Math.max(0, p1Rapid - dt);
      p2Rapid = Math.max(0, p2Rapid - dt);

      if (!finished) {
        if (keys.has('KeyA')) p1Target -= 400 * dt;
        if (keys.has('KeyD')) p1Target += 400 * dt;
        if (mode === 'vs_cpu') {
          p2Target = Math.max(42, Math.min(W - 42, W / 2 + Math.sin(now * 0.0022) * 165));
        } else {
          if (keys.has('ArrowLeft')) p2Target -= 400 * dt;
          if (keys.has('ArrowRight')) p2Target += 400 * dt;
        }
        p1Target = Math.max(36, Math.min(W - 36, p1Target));
        p2Target = Math.max(36, Math.min(W - 36, p2Target));
        p1x += (p1Target - p1x) * Math.min(1, dt * 11);
        p2x += (p2Target - p2x) * Math.min(1, dt * 9);

        for (const rk of rocks) {
          rk.x += rk.vx * dt;
          if (rk.x < 52 || rk.x > W - 52) rk.vx *= -1;
        }

        cd1 -= dt; cd2 -= dt;
        if (cd1 <= 0) {
          cd1 = p1Rapid > 0 ? 0.24 : 0.44;
          lasers.push({ x: p1x - (p1Rapid > 0 ? 12 : 0), y: H - 86, vy: -560, owner: 1 });
          if (p1Rapid > 0) lasers.push({ x: p1x + 12, y: H - 86, vy: -560, owner: 1 });
          audio.playLaser();
        }
        if (cd2 <= 0) {
          cd2 = p2Rapid > 0 ? 0.26 : 0.54;
          lasers.push({ x: p2x - (p2Rapid > 0 ? 12 : 0), y: 86, vy: 560, owner: 2 });
          if (p2Rapid > 0) lasers.push({ x: p2x + 12, y: 86, vy: 560, owner: 2 });
        }
        for (let i = lasers.length - 1; i >= 0; i--) {
          const l = lasers[i];
          l.y += l.vy * dt;
          if (l.y < -24 || l.y > H + 24) { lasers.splice(i, 1); continue; }
          if (rocks.some((rk) => Math.hypot(l.x - rk.x, l.y - rk.y) < rk.r + 4)) {
            addBoom(l.x, l.y, '#94A3B8');
            if (l.owner === 1) p1Rapid = 3.0; else p2Rapid = 3.0;
            lasers.splice(i, 1);
            continue;
          }
          if (l.owner === 1 && Math.abs(l.x - p2x) < 32 && Math.abs(l.y - 62) < 26) {
            lasers.splice(i, 1); scores.p1++; p2Flash = 0.35; addBoom(p2x, 62, '#FACC15'); audio.playHit();
            onScoreChange(scores.p1, scores.p2, `First to ${WIN} Hits`);
          } else if (l.owner === 2 && Math.abs(l.x - p1x) < 32 && Math.abs(l.y - (H - 62)) < 26) {
            lasers.splice(i, 1); scores.p2++; p1Flash = 0.35; addBoom(p1x, H - 62, '#FACC15'); audio.playHit();
            onScoreChange(scores.p1, scores.p2, `First to ${WIN} Hits`);
          }
        }
        if (scores.p1 >= WIN || scores.p2 >= WIN) {
          finished = true;
          audio.playVictory();
          onGameOver(scores.p1 >= WIN ? 1 : 2, scores.p1 >= WIN ? 'P1 Wins Space Duel!' : mode === 'vs_cpu' ? 'CPU Wins Space Duel!' : 'P2 Wins Space Duel!', scores.p1, scores.p2);
        }
      }

      ctx.fillStyle = '#0B1120'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#FFFFFF';
      for (const s of stars) {
        s.y = (s.y + s.s * dt) % H;
        ctx.globalAlpha = 0.7;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(56,189,248,0.28)'; ctx.lineWidth = 3; ctx.setLineDash([10, 8]);
      ctx.beginPath(); ctx.moveTo(16, H / 2); ctx.lineTo(W - 16, H / 2); ctx.stroke(); ctx.setLineDash([]);

      for (const rk of rocks) {
        ctx.fillStyle = '#475569'; ctx.strokeStyle = '#94A3B8'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(rk.x, rk.y, rk.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#334155';
        ctx.beginPath(); ctx.arc(rk.x - 8, rk.y - 6, 7, 0, Math.PI * 2); ctx.fill();
      }

      for (const l of lasers) {
        ctx.fillStyle = l.owner === 1 ? '#38BDF8' : '#FB7185';
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(l.x - 5, l.y - 16, 10, 32, 5); ctx.fill(); ctx.stroke();
      }

      const drawShip = (x: number, y: number, col: string, dk: string, up: boolean, flash: boolean, rapid: boolean) => {
        ctx.save(); ctx.translate(x, y); if (!up) ctx.rotate(Math.PI);
        ctx.fillStyle = rapid ? '#38BDF8' : '#FACC15';
        ctx.beginPath(); ctx.moveTo(-10, 20); ctx.lineTo(0, 34 + Math.random() * 10); ctx.lineTo(10, 20); ctx.closePath(); ctx.fill();
        ctx.fillStyle = flash ? '#FFFFFF' : col;
        ctx.strokeStyle = rapid ? '#FACC15' : '#FFFFFF'; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(30, 22); ctx.lineTo(0, 12); ctx.lineTo(-30, 22); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = dk; ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      };
      drawShip(p1x, H - 62, BLUE, BLUE_DK, true, p1Flash > 0, p1Rapid > 0);
      drawShip(p2x, 62, RED, RED_DK, false, p2Flash > 0, p2Rapid > 0);

      for (let i = booms.length - 1; i >= 0; i--) {
        const b = booms[i];
        b.life -= dt;
        if (b.life <= 0) { booms.splice(i, 1); continue; }
        b.x += b.vx * dt; b.y += b.vy * dt;
        ctx.globalAlpha = Math.max(0, b.life * 2);
        ctx.fillStyle = b.color;
        ctx.beginPath(); ctx.arc(b.x, b.y, 5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKD);
      window.removeEventListener('keyup', onKU);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
    };
  }, [roundKey, mode, audio, onScoreChange, onGameOver]);

  return (
    <div className="w-full h-full flex flex-col items-center justify-center p-2 gap-1.5">
      <span className="px-4 py-1 rounded-xl bg-sky-300 text-zinc-950 font-display font-bold text-xs border-[2.5px] border-zinc-950 shadow-[0_3px_0_#111]">
        DRAG OR A/D · ←/→ · HIT ASTEROIDS FOR DUAL-LASER!
      </span>
      <canvas ref={canvasRef} width={480} height={640} className="max-h-[80vh] max-w-full rounded-3xl touch-none border-4 border-zinc-950 shadow-[0_8px_0_#111]" />
    </div>
  );
};

// ==================== 18. ROAD CROSS 2P (Crisp Comic Highway!) ====================
export const RoadCross2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const TARGET = 3;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hopRef = useRef<((who: 1 | 2) => void) | null>(null);
  const [scores, setScores] = useState({ p1: 0, p2: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const W = 440;
    const H = 480;
    const ROWS = 6; // 0=start grass, 1..4=lanes, 5=finish
    const ROW_H = H / ROWS;

    const laneColors = [YELLOW, '#FB923C', '#EC4899', '#38BDF8'];
    const speeds = [145, -185, 205, -160];
    const cars = [0, 1, 2, 3].map((i) => ({ x: (i * 130) % W, w: 68 + (i % 2) * 18, row: i + 1, col: laneColors[i], spd: speeds[i] }));
    let p1Row = 0;
    let p2Row = 0;
    const sc = { p1: 0, p2: 0 };
    let finished = false;
    let raf = 0;
    let last = performance.now();

    setScores({ p1: 0, p2: 0 });
    onScoreChange(0, 0, `First to ${TARGET} Crossings`);

    const hop = (who: 1 | 2) => {
      if (finished) return;
      audio.playJump();
      const cur = who === 1 ? p1Row : p2Row;
      const next = cur + 1;
      if (next >= 5) {
        if (who === 1) { sc.p1++; p1Row = 0; } else { sc.p2++; p2Row = 0; }
        setScores({ ...sc });
        onScoreChange(sc.p1, sc.p2, `First to ${TARGET} Crossings`);
        audio.playGoal();
        if (sc.p1 >= TARGET || sc.p2 >= TARGET) {
          finished = true;
          audio.playVictory();
          onGameOver(who, who === 1 ? 'P1 Crosses First!' : mode === 'vs_cpu' ? 'CPU Crosses First!' : 'P2 Crosses First!', sc.p1, sc.p2);
        }
        return;
      }
      if (who === 1) p1Row = next; else p2Row = next;
    };
    hopRef.current = hop;

    let cpuT = 0.5;
    const loop = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;

      if (!finished) {
        for (const c of cars) {
          c.x += c.spd * dt;
          if (c.x > W + 90) c.x = -90;
          if (c.x < -90) c.x = W + 90;
        }
        const checkHit = (row: number, px: number) => {
          if (row < 1 || row > 4) return false;
          const car = cars[row - 1];
          return Math.abs(px - car.x) < car.w / 2 + 16;
        };
        if (checkHit(p1Row, W * 0.3)) { p1Row = 0; audio.playHit(); }
        if (checkHit(p2Row, W * 0.7)) { p2Row = 0; audio.playHit(); }

        if (mode === 'vs_cpu') {
          cpuT -= dt;
          if (cpuT <= 0) {
            cpuT = 0.52;
            const next = p2Row + 1;
            const danger = next >= 1 && next <= 4 && Math.abs(cars[next - 1].x - W * 0.7) < 88;
            if (!danger) hop(2);
          }
        }
      }

      // Draw Finish, Road, Grass
      ctx.fillStyle = YELLOW; ctx.fillRect(0, 0, W, ROW_H);
      for (let i = 0; i < 11; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#111111' : '#FFFFFF';
        ctx.fillRect(i * 40, ROW_H - 18, 40, 18);
      }
      ctx.fillStyle = '#334155'; ctx.fillRect(0, ROW_H, W, ROW_H * 4);
      ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 4; ctx.setLineDash([14, 12]);
      for (let r = 2; r <= 4; r++) {
        ctx.beginPath(); ctx.moveTo(0, r * ROW_H); ctx.lineTo(W, r * ROW_H); ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.fillStyle = '#22C55E'; ctx.fillRect(0, ROW_H * 5, W, ROW_H);

      // Cars
      for (const c of cars) {
        const y = (ROWS - 1 - c.row) * ROW_H + ROW_H / 2;
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath(); ctx.roundRect(c.x - c.w / 2 + 3, y - 20 + 5, c.w, 40, 10); ctx.fill();
        ctx.fillStyle = c.col; ctx.strokeStyle = INK; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.roundRect(c.x - c.w / 2, y - 20, c.w, 40, 10); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#BAE6FD';
        const wx = c.spd > 0 ? c.x + 8 : c.x - 24;
        ctx.fillRect(wx, y - 14, 16, 28);
      }

      // Runners
      const drawHero = (row: number, x: number, col: string, dk: string) => {
        const y = (ROWS - 1 - row) * ROW_H + ROW_H / 2;
        ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(x, y + 14, 17, 7, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = col; ctx.strokeStyle = INK; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(x, y, 18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = dk; ctx.beginPath(); ctx.arc(x - 6, y - 5, 3.2, 0, Math.PI * 2); ctx.arc(x + 6, y - 5, 3.2, 0, Math.PI * 2); ctx.fill();
      };
      drawHero(p1Row, W * 0.3, BLUE, BLUE_DK);
      drawHero(p2Row, W * 0.7, RED, RED_DK);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [roundKey, mode, audio, onScoreChange, onGameOver]);

  return (
    <div className="w-full h-full max-w-md flex flex-col items-center justify-center gap-2 p-2">
      <button
        disabled={mode === 'vs_cpu'}
        onPointerDown={() => hopRef.current?.(2)}
        className={`w-full py-3 rounded-2xl bg-rose-500 text-white font-display font-bold border-4 border-zinc-950 shadow-[0_4px_0_#111] cursor-pointer ${flipTopPlayer && mode === 'local_2p' ? 'rotate-180' : ''}`}
      >
        {mode === 'vs_cpu' ? 'CPU' : 'P2'} HOP! ({scores.p2}/{TARGET})
      </button>
      <canvas ref={canvasRef} width={440} height={480} className="max-h-[60vh] max-w-full rounded-3xl border-4 border-zinc-950 shadow-[0_8px_0_#111]" />
      <button onPointerDown={() => hopRef.current?.(1)} className="w-full py-3 rounded-2xl bg-sky-400 text-zinc-950 font-display font-bold border-4 border-zinc-950 shadow-[0_4px_0_#111] cursor-pointer">
        P1 HOP! ({scores.p1}/{TARGET})
      </button>
    </div>
  );
};

// ==================== 19. TOWER STACK 2P (Real Precision Trim & Stack!) ====================
interface BlockSeg { x: number; w: number; color: string }

export const TowerStack2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const MAX = 10;
  const initTower = (col: string): BlockSeg[] => [{ x: 50, w: 68, color: col }];
  const [p1, setP1] = useState<BlockSeg[]>(() => initTower(BLUE));
  const [p2, setP2] = useState<BlockSeg[]>(() => initTower(RED));
  const [slideX, setSlideX] = useState(50);
  const [turn, setTurn] = useState<1 | 2>(1);
  const [feedback, setFeedback] = useState<string | null>(null);
  const slideRef = useRef(50);
  const dirRef = useRef(1);
  const finishedRef = useRef(false);

  useEffect(() => {
    setP1(initTower(BLUE));
    setP2(initTower(RED));
    setTurn(1);
    setFeedback(null);
    finishedRef.current = false;
    onScoreChange(0, 0, `First to ${MAX} Blocks`);
  }, [roundKey, onScoreChange]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      slideRef.current += dirRef.current * dt * 84;
      if (slideRef.current > 86) { slideRef.current = 86; dirRef.current = -1; }
      if (slideRef.current < 14) { slideRef.current = 14; dirRef.current = 1; }
      setSlideX(slideRef.current);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const drop = (who: 1 | 2, overrideX?: number) => {
    if (finishedRef.current || turn !== who) return;
    const tower = who === 1 ? p1 : p2;
    const top = tower[tower.length - 1];
    const dropX = overrideX ?? slideRef.current;

    const topL = top.x - top.w / 2;
    const topR = top.x + top.w / 2;
    const curL = dropX - top.w / 2;
    const curR = dropX + top.w / 2;
    const overlapL = Math.max(topL, curL);
    const overlapR = Math.min(topR, curR);
    const overlapW = overlapR - overlapL;

    if (overlapW <= 4) {
      audio.playHit();
      setFeedback('MISS! LOST BLOCK!');
      window.setTimeout(() => setFeedback(null), 600);
      setTurn(who === 1 ? 2 : 1);
      return;
    }

    const perfect = Math.abs(dropX - top.x) < 4;
    const nextSeg: BlockSeg = perfect
      ? { x: top.x, w: Math.min(72, top.w + 2), color: YELLOW }
      : { x: (overlapL + overlapR) / 2, w: Math.max(16, overlapW), color: who === 1 ? BLUE : RED };

    if (perfect) {
      audio.playPowerup();
      setFeedback('✨ PERFECT DROP! ✨');
    } else {
      audio.playWoodTap();
      setFeedback(null);
    }
    window.setTimeout(() => setFeedback(null), 650);

    const n1 = who === 1 ? [...p1, nextSeg] : p1;
    const n2 = who === 2 ? [...p2, nextSeg] : p2;
    if (who === 1) setP1(n1); else setP2(n2);
    const s1 = n1.length - 1;
    const s2 = n2.length - 1;
    onScoreChange(s1, s2, `First to ${MAX} Blocks`);
    if (s1 >= MAX || s2 >= MAX) {
      finishedRef.current = true;
      audio.playVictory();
      onGameOver(who, who === 1 ? 'P1 Built the Sky Tower!' : mode === 'vs_cpu' ? 'CPU Built the Sky Tower!' : 'P2 Built the Sky Tower!', s1, s2);
      return;
    }
    setTurn(who === 1 ? 2 : 1);
  };

  useEffect(() => {
    if (turn !== 2 || mode !== 'vs_cpu' || finishedRef.current) return;
    const top = p2[p2.length - 1];
    const t = window.setTimeout(() => drop(2, top.x + (Math.random() - 0.5) * 14), 600);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn, mode, p2.length]);

  const drawCol = (who: 1 | 2, tower: BlockSeg[]) => {
    const top = tower[tower.length - 1];
    return (
      <div className="flex-1 h-full rounded-3xl bg-gradient-to-b from-sky-800 to-sky-950 border-[4px] border-zinc-950 shadow-[0_6px_0_#111] p-2 relative overflow-hidden flex flex-col justify-end">
        {turn === who && (
          <div
            className="absolute top-6 h-6 rounded-md border-[2.5px] border-zinc-950 -translate-x-1/2 shadow"
            style={{ left: `${slideX}%`, width: `${top.w}%`, backgroundColor: who === 1 ? BLUE : RED }}
          />
        )}
        <div className="relative w-full h-[80%]">
          {tower.map((seg, i) => (
            <div
              key={i}
              className="absolute h-[8.5%] rounded-md border-[2.5px] border-zinc-950 -translate-x-1/2"
              style={{
                left: `${seg.x}%`,
                width: `${seg.w}%`,
                bottom: `${i * 8.8}%`,
                backgroundColor: seg.color,
              }}
            />
          ))}
        </div>
        <div className="text-center font-display font-bold text-white text-xs pt-1">
          {who === 1 ? 'P1' : mode === 'vs_cpu' ? 'CPU' : 'P2'}: {tower.length - 1}/{MAX}
        </div>
      </div>
    );
  };

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel={turn === 2 ? 'CPU STACKING...' : 'CPU WAITING'}
      topControls={
        <button
          type="button"
          disabled={turn !== 2 || mode === 'vs_cpu'}
          onPointerDown={() => drop(2)}
          className={`w-full py-3 rounded-xl font-display font-bold text-base border-[3px] border-zinc-950 shadow-[0_4px_0_#111] touch-none cursor-pointer ${turn === 2 && mode !== 'vs_cpu' ? 'bg-rose-500 text-white active:translate-y-0.5' : 'bg-slate-700 text-slate-400 opacity-50'}`}
        >
          {turn === 2 ? 'RED DROP!' : 'WAIT FOR BLUE...'}
        </button>
      }
      bottomControls={
        <button
          type="button"
          disabled={turn !== 1}
          onPointerDown={() => drop(1)}
          className={`w-full py-3 rounded-xl font-display font-bold text-base border-[3px] border-zinc-950 shadow-[0_4px_0_#111] touch-none cursor-pointer ${turn === 1 ? 'bg-sky-400 text-zinc-950 active:translate-y-0.5' : 'bg-slate-700 text-slate-400 opacity-50'}`}
        >
          {turn === 1 ? 'BLUE DROP!' : 'WAIT FOR RED...'}
        </button>
      }
      centerContent={
        <div className="w-full h-full max-w-lg flex flex-col gap-2 relative">
          {feedback && (
            <div className="absolute inset-x-0 top-2 text-center z-10 pointer-events-none">
              <span className="px-4 py-1 rounded-xl bg-amber-300 text-zinc-950 font-display font-bold text-xs border-2 border-zinc-950">{feedback}</span>
            </div>
          )}
          <div className="flex-1 flex gap-2.5 min-h-[200px]">
            {drawCol(1, p1)}
            {drawCol(2, p2)}
          </div>
        </div>
      }
    />
  );
};

// ==================== 20. BUMPER DRAG 2P ====================
export const BumperDrag2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const WIN = 3;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const S = 520;
    const CX = S / 2;
    const CY = S / 2;
    const RING_R = 205;
    const PR = 33;

    let p1 = { x: CX, y: CY + 108, vx: 0, vy: 0, tx: CX, ty: CY + 108 };
    let p2 = { x: CX, y: CY - 108, vx: 0, vy: 0, tx: CX, ty: CY - 108 };
    const sparks: { x: number; y: number; vx: number; vy: number; life: number }[] = [];
    let scores = { p1: 0, p2: 0 };
    let ringR = RING_R;
    let countdown = 1.6;
    let shake = 0;
    let finished = false;
    let raf = 0;
    let last = performance.now();

    const resetRound = () => {
      p1 = { x: CX, y: CY + 108, vx: 0, vy: 0, tx: CX, ty: CY + 108 };
      p2 = { x: CX, y: CY - 108, vx: 0, vy: 0, tx: CX, ty: CY - 108 };
      ringR = RING_R;
      countdown = 1.1;
    };
    onScoreChange(0, 0, `First to ${WIN} Knockouts`);

    const keys = new Set<string>();
    const onKD = (e: KeyboardEvent) => keys.add(e.code);
    const onKU = (e: KeyboardEvent) => keys.delete(e.code);
    window.addEventListener('keydown', onKD);
    window.addEventListener('keyup', onKU);

    const ptrs = new Map<number, 1 | 2>();
    const toGame = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * S, y: ((e.clientY - r.top) / r.height) * S };
    };
    const onDown = (e: PointerEvent) => {
      const pt = toGame(e);
      const who: 1 | 2 = pt.y > CY ? 1 : 2;
      if (who === 2 && mode === 'vs_cpu') return;
      ptrs.set(e.pointerId, who);
      if (who === 1) { p1.tx = pt.x; p1.ty = pt.y; } else { p2.tx = pt.x; p2.ty = pt.y; }
    };
    const onMove = (e: PointerEvent) => {
      const who = ptrs.get(e.pointerId);
      if (!who) return;
      const pt = toGame(e);
      if (who === 1) { p1.tx = pt.x; p1.ty = pt.y; } else { p2.tx = pt.x; p2.ty = pt.y; }
    };
    const onUp = (e: PointerEvent) => ptrs.delete(e.pointerId);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);

    const loop = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      if (shake > 0) shake *= 0.85;
      if (countdown > 0) countdown -= dt;

      if (!finished && countdown <= 0) {
        ringR = Math.max(120, ringR - dt * 6);
        if (keys.has('KeyA')) p1.vx -= 920 * dt;
        if (keys.has('KeyD')) p1.vx += 920 * dt;
        if (keys.has('KeyW')) p1.vy -= 920 * dt;
        if (keys.has('KeyS')) p1.vy += 920 * dt;
        if (mode === 'vs_cpu') { p2.tx = p1.x; p2.ty = p1.y; }
        else {
          if (keys.has('ArrowLeft')) p2.vx -= 920 * dt;
          if (keys.has('ArrowRight')) p2.vx += 920 * dt;
          if (keys.has('ArrowUp')) p2.vy -= 920 * dt;
          if (keys.has('ArrowDown')) p2.vy += 920 * dt;
        }
        [p1, p2].forEach((p, idx) => {
          const kbActive =
            idx === 0
              ? keys.has('KeyA') || keys.has('KeyD') || keys.has('KeyW') || keys.has('KeyS')
              : mode !== 'vs_cpu' && (keys.has('ArrowLeft') || keys.has('ArrowRight') || keys.has('ArrowUp') || keys.has('ArrowDown'));
          if (!kbActive) {
            const dx = p.tx - p.x; const dy = p.ty - p.y;
            const m = Math.hypot(dx, dy);
            if (m > 4) { p.vx += (dx / m) * 790 * dt; p.vy += (dy / m) * 790 * dt; }
          }
          p.vx *= Math.pow(0.18, dt); p.vy *= Math.pow(0.18, dt);
          p.x += p.vx * dt; p.y += p.vy * dt;
        });

        const dx = p2.x - p1.x; const dy = p2.y - p1.y;
        const d = Math.hypot(dx, dy);
        if (d < PR * 2 && d > 0.1) {
          const nx = dx / d; const ny = dy / d;
          const ov = PR * 2 - d;
          p1.x -= nx * ov * 0.5; p1.y -= ny * ov * 0.5;
          p2.x += nx * ov * 0.5; p2.y += ny * ov * 0.5;
          p1.vx -= nx * 415; p1.vy -= ny * 415;
          p2.vx += nx * 415; p2.vy += ny * 415;
          for (let i = 0; i < 10; i++) {
            const a = Math.random() * Math.PI * 2;
            sparks.push({ x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2, vx: Math.cos(a) * 180, vy: Math.sin(a) * 180, life: 0.35 });
          }
          shake = 10;
          audio.playHit();
        }

        const out1 = Math.hypot(p1.x - CX, p1.y - CY) > ringR;
        const out2 = Math.hypot(p2.x - CX, p2.y - CY) > ringR;
        if (out1 || out2) {
          if (out1) scores.p2++; else scores.p1++;
          audio.playGoal();
          onScoreChange(scores.p1, scores.p2, `First to ${WIN} Knockouts`);
          if (scores.p1 >= WIN || scores.p2 >= WIN) {
            finished = true;
            audio.playVictory();
            onGameOver(scores.p1 >= WIN ? 1 : 2, scores.p1 >= WIN ? 'P1 Knockouts Victory!' : mode === 'vs_cpu' ? 'CPU Knockouts Victory!' : 'P2 Knockouts Victory!', scores.p1, scores.p2);
          } else resetRound();
        }
      }

      ctx.save();
      if (shake > 0.4) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      ctx.fillStyle = '#0284C7'; ctx.fillRect(0, 0, S, S);
      ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(CX, CY, ringR + 20 + Math.sin(now * 0.004) * 6, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#92400E'; ctx.beginPath(); ctx.arc(CX, CY + 12, ringR, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FCD34D'; ctx.strokeStyle = INK; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.arc(CX, CY, ringR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#EF4444'; ctx.lineWidth = 5; ctx.setLineDash([14, 10]);
      ctx.beginPath(); ctx.arc(CX, CY, Math.max(20, ringR - 22), 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);

      const drawBot = (p: typeof p1, col: string, dk: string, lookY: number) => {
        ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.arc(p.x + 3, p.y + 6, PR, 0, Math.PI * 2); ctx.fill();
        const g = ctx.createRadialGradient(p.x - 10, p.y - 10, 3, p.x, p.y, PR);
        g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.22, col); g.addColorStop(1, dk);
        ctx.fillStyle = g; ctx.strokeStyle = INK; ctx.lineWidth = 4.5;
        ctx.beginPath(); ctx.arc(p.x, p.y, PR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(p.x - 9, p.y + lookY * 6, 6.5, 0, Math.PI * 2); ctx.arc(p.x + 9, p.y + lookY * 6, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = INK;
        ctx.beginPath(); ctx.arc(p.x - 9, p.y + lookY * 8, 3, 0, Math.PI * 2); ctx.arc(p.x + 9, p.y + lookY * 8, 3, 0, Math.PI * 2); ctx.fill();
      };
      drawBot(p1, BLUE, BLUE_DK, -1);
      drawBot(p2, RED, RED_DK, 1);

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life -= dt;
        if (s.life <= 0) { sparks.splice(i, 1); continue; }
        s.x += s.vx * dt; s.y += s.vy * dt;
        ctx.fillStyle = YELLOW;
        ctx.beginPath(); ctx.arc(s.x, s.y, 4.5, 0, Math.PI * 2); ctx.fill();
      }
      if (countdown > 0) {
        ctx.font = '900 52px Fredoka, sans-serif'; ctx.textAlign = 'center';
        ctx.fillStyle = INK; ctx.fillText('BUMP!', CX + 3, CY + 14);
        ctx.fillStyle = YELLOW; ctx.fillText('BUMP!', CX, CY + 11);
      }
      ctx.restore();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKD);
      window.removeEventListener('keyup', onKU);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
    };
  }, [roundKey, mode, audio, onScoreChange, onGameOver]);

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU · SHRINKING ISLAND"
      topControls={
        <div className="w-full text-center px-3 py-1 rounded-xl bg-rose-900/90 border-2 border-zinc-950 font-display font-bold text-xs text-rose-100">
          RED · DRAG TOP HALF TO BUMP
        </div>
      }
      bottomControls={
        <div className="w-full text-center px-3 py-1 rounded-xl bg-sky-900/90 border-2 border-zinc-950 font-display font-bold text-xs text-sky-100">
          BLUE · DRAG BOTTOM HALF TO BUMP
        </div>
      }
      centerContent={
        <div className="w-full h-full flex items-center justify-center">
          <canvas ref={canvasRef} width={520} height={520} className="max-h-full max-w-full aspect-square rounded-2xl touch-none border-[3px] border-zinc-950 shadow-[0_6px_0_#111]" />
        </div>
      }
    />
  );
};
