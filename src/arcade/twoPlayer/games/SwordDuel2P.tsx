import React, { useEffect, useRef } from 'react';
import { TwoPlayerGameProps } from '../TwoPlayerProps';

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

export const SwordDuel2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  paused = false,
  onScoreChange,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cmdRef = useRef<(player: 1 | 2, action: 'strike' | 'parry') => void>(() => {});
  const pausedRef = useRef(Boolean(paused));
  pausedRef.current = Boolean(paused);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 440;
    const H = 480;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    const WIN_HITS = 3;
    const f1 = {
      y: H * 0.68,
      state: 'idle' as 'idle' | 'windup' | 'strike' | 'parry' | 'stun',
      timer: 0,
      cd: 0,
      hits: 0,
    };
    const f2 = {
      y: H * 0.32,
      state: 'idle' as 'idle' | 'windup' | 'strike' | 'parry' | 'stun',
      timer: 0,
      cd: 0,
      hits: 0,
    };

    const sparks: Spark[] = [];
    let callout = 'STRIKE OR PARRY!';
    let calloutCol = '#FACC15';
    let calloutTimer = 1.4;
    let shake = 0;
    let clashFlash = 0;
    let finished = false;
    let cpuTimer = 0.7;

    onScoreChange(0, 0, 'First to 3 Hits');

    const burst = (y: number, col: string, count = 18) => {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 90 + Math.random() * 230;
        sparks.push({
          x: W / 2,
          y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s,
          life: 0.34 + Math.random() * 0.16,
          maxLife: 0.5,
          col: i % 3 === 0 ? '#FFFFFF' : col,
          size: 4 + Math.random() * 4.5,
        });
      }
    };

    const trigger = (player: 1 | 2, action: 'strike' | 'parry') => {
      if (pausedRef.current || finished) return;
      const self = player === 1 ? f1 : f2;
      if (self.state !== 'idle' || self.cd > 0) return;

      if (action === 'parry') {
        self.state = 'parry';
        self.timer = 0.42;
        self.cd = 0.85;
        audio.playUiClick();
      } else {
        self.state = 'windup';
        self.timer = 0.22;
        self.cd = 0.78;
        audio.playDash();
      }
    };
    cmdRef.current = trigger;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'KeyA' || e.code === 'Space') trigger(1, 'strike');
      if (e.code === 'KeyD' || e.code === 'KeyS') trigger(1, 'parry');
      if (mode === 'local_2p') {
        if (e.code === 'ArrowLeft' || e.code === 'Enter') trigger(2, 'strike');
        if (e.code === 'ArrowRight' || e.code === 'ArrowDown') trigger(2, 'parry');
      }
    };
    window.addEventListener('keydown', onKeyDown);

    let last = performance.now();
    let raf = 0;

    const updateFighter = (self: typeof f1, enemy: typeof f1, isP1: boolean, dt: number) => {
      self.cd = Math.max(0, self.cd - dt);
      if (calloutTimer > 0) calloutTimer = Math.max(0, calloutTimer - dt);

      if (self.state === 'idle') return;
      self.timer -= dt;
      if (self.timer <= 0) {
        if (self.state === 'windup') {
          self.state = 'strike';
          self.timer = 0.2;

          if (enemy.state === 'parry') {
            self.state = 'stun';
            self.timer = 0.75;
            callout = `${isP1 ? 'RED' : 'BLUE'} PARRIED!!`;
            calloutCol = '#FACC15';
            calloutTimer = 0.95;
            shake = 0.7;
            clashFlash = 0.8;
            audio.playCoin();
            burst(H / 2, '#FACC15', 22);
          } else if (enemy.state === 'strike') {
            callout = 'BLADE CLASH!';
            calloutCol = '#FFFFFF';
            calloutTimer = 0.75;
            shake = 0.6;
            clashFlash = 0.7;
            audio.playHit();
            burst(H / 2, '#FDE047', 18);
          } else {
            self.hits += 1;
            enemy.state = 'stun';
            enemy.timer = 0.55;
            callout = `${isP1 ? 'BLUE' : 'RED'} STRIKES!!`;
            calloutCol = isP1 ? '#38BDF8' : '#FB7185';
            calloutTimer = 0.95;
            shake = 0.95;
            clashFlash = 1;
            audio.playGoal();
            burst(enemy.y, isP1 ? '#38BDF8' : '#FB7185', 22);
            onScoreChange(f1.hits, f2.hits, 'First to 3 Hits');
            if (self.hits >= WIN_HITS) {
              finished = true;
              audio.playVictory();
              onGameOver(
                isP1 ? 1 : 2,
                isP1
                  ? 'Blue Wins the Sword Duel!'
                  : mode === 'vs_cpu'
                  ? 'CPU Wins the Sword Duel!'
                  : 'Red Wins the Sword Duel!',
                f1.hits,
                f2.hits,
              );
            }
          }
        } else {
          self.state = 'idle';
        }
      }
    };

    const drawLantern = (lx: number, ly: number, glow: number) => {
      const lg = ctx.createRadialGradient(lx, ly, 4, lx, ly, 44 + glow * 8);
      lg.addColorStop(0, 'rgba(251, 146, 60, 0.52)');
      lg.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(lx, ly, 44 + glow * 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#EF4444';
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(lx, ly, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(lx, ly, 5.5, 0, Math.PI * 2);
      ctx.fill();
    };

    // Helper: articulated expressive comic Samurai/Knight duelist
    const drawDuelist = (f: typeof f1, col: string, light: string, dark: string, isTop: boolean, now: number) => {
      const breath = Math.sin(now * 0.006 + (isTop ? 1.5 : 0)) * 2;
      const lunge =
        f.state === 'strike'
          ? isTop
            ? 46
            : -46
          : f.state === 'windup'
          ? isTop
            ? -16
            : 16
          : 0;
      const y = f.y + lunge + breath;

      ctx.save();
      ctx.translate(W / 2, y);
      if (isTop) ctx.rotate(Math.PI);

      // Soft contact shadow
      ctx.fillStyle = 'rgba(69, 26, 3, 0.34)';
      ctx.beginPath();
      ctx.ellipse(0, 10, 34, 22, 0, 0, Math.PI * 2);
      ctx.fill();

      // Trailing headband ribbons fluttering behind head
      const ribbonSway = Math.sin(now * 0.014 + (isTop ? 2 : 0)) * 7;
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-10, 18);
      ctx.quadraticCurveTo(-22 + ribbonSway, 34, -14 + ribbonSway * 1.4, 48);
      ctx.moveTo(10, 18);
      ctx.quadraticCurveTo(22 - ribbonSway, 34, 16 - ribbonSway * 1.2, 46);
      ctx.stroke();

      ctx.strokeStyle = col;
      ctx.lineWidth = 5;
      ctx.stroke();

      // Katana slash smear arc when striking!
      if (f.state === 'strike') {
        const smearGrad = ctx.createRadialGradient(0, -10, 28, 0, -10, 86);
        smearGrad.addColorStop(0, 'rgba(255,255,255,0)');
        smearGrad.addColorStop(0.65, `${light}CC`);
        smearGrad.addColorStop(1, 'rgba(255,255,255,0.95)');
        ctx.fillStyle = smearGrad;
        ctx.beginPath();
        ctx.arc(0, -10, 84, Math.PI * 1.15, Math.PI * 1.92);
        ctx.arc(0, -10, 50, Math.PI * 1.92, Math.PI * 1.15, true);
        ctx.closePath();
        ctx.fill();
      }

      // Detailed steel katana sword angled by stance
      ctx.save();
      const swordAng =
        f.state === 'windup'
          ? 0.55
          : f.state === 'strike'
          ? -0.25
          : f.state === 'parry'
          ? -1.25
          : 0.12;
      ctx.translate(22, -4);
      ctx.rotate(swordAng);

      // Steel blade body + specular edge
      const bladeLen = f.state === 'strike' ? 76 : 62;
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(-3, -bladeLen);
      ctx.lineTo(1, -(bladeLen + 13));
      ctx.lineTo(5, -bladeLen);
      ctx.lineTo(4, 0);
      ctx.closePath();
      ctx.fillStyle = '#CBD5E1';
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(-3.5, 0);
      ctx.lineTo(-2.5, -bladeLen);
      ctx.lineTo(0.8, -(bladeLen + 12));
      ctx.lineTo(0.5, 0);
      ctx.closePath();
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();

      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(-3, -bladeLen);
      ctx.lineTo(1, -(bladeLen + 13));
      ctx.lineTo(5, -bladeLen);
      ctx.lineTo(4, 0);
      ctx.closePath();
      ctx.stroke();

      // Gold tsuba guard
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.roundRect(-10, -3, 20, 7, 3);
      ctx.fill();
      ctx.stroke();

      // Wrapped handle hilt
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.roundRect(-4.5, 4, 9, 18, 3);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Shoulders / Armored Pauldrons
      const bodyGrad = ctx.createRadialGradient(-8, -6, 4, 0, 0, 32);
      bodyGrad.addColorStop(0, f.state === 'stun' ? '#CBD5E1' : light);
      bodyGrad.addColorStop(0.6, f.state === 'stun' ? '#94A3B8' : col);
      bodyGrad.addColorStop(1, f.state === 'stun' ? '#475569' : dark);
      ctx.fillStyle = bodyGrad;
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(0, 2, 32, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Shoulder armor trim caps
      for (const side of [-1, 1]) {
        ctx.fillStyle = '#FACC15';
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(side * 24, 1, 8, 12, side * 0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Expressive Head + Headband
      ctx.fillStyle = '#FDBA74';
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 2, 16.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Dark spiky hair/helmet crown
      ctx.fillStyle = '#18181B';
      ctx.beginPath();
      ctx.arc(0, 4, 16.2, -0.1, Math.PI + 0.1);
      ctx.closePath();
      ctx.fill();

      // Bold colored headband strap
      ctx.fillStyle = col;
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-16.5, -5, 33, 7, 3);
      ctx.fill();
      ctx.stroke();

      // Fierce eyes peering forward
      for (const ex of [-5.5, 5.5]) {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(ex, -7.5, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = f.state === 'stun' ? '#EF4444' : '#111111';
        ctx.beginPath();
        ctx.arc(ex, -8.3, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }

      // Gleaming Brass Parry Shield Dome when parrying!
      if (f.state === 'parry') {
        const pg = ctx.createRadialGradient(0, -18, 8, 0, -18, 48);
        pg.addColorStop(0, 'rgba(254, 240, 138, 0.15)');
        pg.addColorStop(0.75, 'rgba(250, 204, 21, 0.55)');
        pg.addColorStop(1, 'rgba(255, 255, 255, 0.9)');
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 11;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, 46, Math.PI + 0.28, Math.PI * 2 - 0.28);
        ctx.stroke();

        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 6.5;
        ctx.stroke();

        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(0, 0, 44, Math.PI + 0.28, Math.PI * 2 - 0.28);
        ctx.closePath();
        ctx.fill();
      }

      // Stun dizzy stars
      if (f.state === 'stun') {
        for (let i = 0; i < 3; i++) {
          const sa = now * 0.01 + (i * Math.PI * 2) / 3;
          ctx.fillStyle = '#FACC15';
          ctx.strokeStyle = '#111111';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(Math.cos(sa) * 24, -18 + Math.sin(sa) * 8, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      ctx.restore();
    };

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.032, Math.max(0.004, (now - last) / 1000));
      last = now;
      shake = Math.max(0, shake - dt * 4);
      clashFlash = Math.max(0, clashFlash - dt * 4.5);

      if (!finished && !pausedRef.current) {
        if (mode === 'vs_cpu') {
          cpuTimer -= dt;
          if (cpuTimer <= 0) {
            cpuTimer = 0.42 + Math.random() * 0.45;
            if (f1.state === 'windup') trigger(2, 'parry');
            else trigger(2, Math.random() < 0.72 ? 'strike' : 'parry');
          }
        }
        updateFighter(f1, f2, true, dt);
        updateFighter(f2, f1, false, dt);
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

      // ==================== RENDER WARM TATAMI DOJO ====================
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const sx = shake > 0 ? (Math.random() - 0.5) * shake * 10 : 0;
      const sy = shake > 0 ? (Math.random() - 0.5) * shake * 10 : 0;
      ctx.save();
      ctx.translate(sx, sy);

      // Rich dark hardwood dojo perimeter
      ctx.fillStyle = '#451A03';
      ctx.fillRect(0, 0, W, H);

      // Woven golden tatami mat arena floor
      const mg = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, H * 0.58);
      mg.addColorStop(0, '#FEF3C7');
      mg.addColorStop(0.6, '#FDE68A');
      mg.addColorStop(1, '#D97706');
      ctx.fillStyle = mg;
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.roundRect(22, 22, W - 44, H - 44, 22);
      ctx.fill();
      ctx.stroke();

      // Tatami grid seams
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(22, 22, W - 44, H - 44, 22);
      ctx.clip();
      ctx.strokeStyle = 'rgba(120, 53, 15, 0.25)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(22, H / 2);
      ctx.lineTo(W - 22, H / 2);
      ctx.moveTo(W / 2, 22);
      ctx.lineTo(W / 2, H - 22);
      ctx.moveTo(22, H * 0.25);
      ctx.lineTo(W - 22, H * 0.25);
      ctx.moveTo(22, H * 0.75);
      ctx.lineTo(W - 22, H * 0.75);
      ctx.stroke();

      // Team side floor subtle glow tint
      ctx.fillStyle = 'rgba(239, 68, 68, 0.1)';
      ctx.fillRect(22, 22, W - 44, H / 2 - 22);
      ctx.fillStyle = 'rgba(14, 165, 233, 0.1)';
      ctx.fillRect(22, H / 2, W - 44, H / 2 - 22);
      ctx.restore();

      // Center ornate crest ring
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, 86, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, 86, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(180,83,9,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, 72, 0, Math.PI * 2);
      ctx.stroke();

      // Corner glowing red dojo lanterns
      const glow = Math.sin(now * 0.005) * 0.5 + 0.5;
      drawLantern(26, 26, glow);
      drawLantern(W - 26, 26, glow);
      drawLantern(26, H - 26, glow);
      drawLantern(W - 26, H - 26, glow);

      // Expressive Articulated Duelists
      drawDuelist(f2, '#EF4444', '#FCA5A5', '#991B1B', true, now);
      drawDuelist(f1, '#0EA5E9', '#7DD3FC', '#0369A1', false, now);

      // Clash sparks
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

      if (clashFlash > 0) {
        ctx.fillStyle = `rgba(255,255,255,${clashFlash * 0.25})`;
        ctx.fillRect(0, 0, W, H);
      }

      // Bold comic callout ribbon
      if (calloutTimer > 0) {
        ctx.save();
        ctx.translate(W / 2, H / 2);
        ctx.fillStyle = '#111111';
        ctx.beginPath();
        ctx.roundRect(-124, -18, 248, 38, 12);
        ctx.fill();
        ctx.fillStyle = calloutCol;
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.roundRect(-124, -21, 248, 36, 12);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#111111';
        ctx.font = '800 16px "Fredoka", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(callout, 0, -2.5);
        ctx.restore();
      }

      ctx.restore();
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mode, roundKey, audio, onScoreChange, onGameOver]);

  return (
    <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-2">
      {mode === 'local_2p' && (
        <div
          className={`w-full max-w-[400px] grid grid-cols-2 gap-2.5 ${
            flipTopPlayer ? 'rotate-180' : ''
          }`}
        >
          <button
            onPointerDown={() => cmdRef.current(2, 'strike')}
            className="py-3 rounded-2xl bg-rose-500 text-white border-[3px] border-zinc-950 shadow-[0_4px_0_#111111] font-display font-bold text-base active:translate-y-0.5 cursor-pointer"
          >
            ⚔ STRIKE
          </button>
          <button
            onPointerDown={() => cmdRef.current(2, 'parry')}
            className="py-3 rounded-2xl bg-amber-300 text-zinc-950 border-[3px] border-zinc-950 shadow-[0_4px_0_#111111] font-display font-bold text-base active:translate-y-0.5 cursor-pointer"
          >
            🛡 PARRY
          </button>
        </div>
      )}

      <div className="flex-1 min-h-0 aspect-[440/480] max-w-full rounded-3xl border-[4px] border-zinc-950 shadow-[0_7px_0_#111111] overflow-hidden bg-amber-950">
        <canvas ref={canvasRef} className="w-full h-full block" />
      </div>

      <div className="w-full max-w-[400px] grid grid-cols-2 gap-2.5">
        <button
          onPointerDown={() => cmdRef.current(1, 'strike')}
          className="py-3 rounded-2xl bg-sky-400 text-zinc-950 border-[3px] border-zinc-950 shadow-[0_4px_0_#111111] font-display font-bold text-base active:translate-y-0.5 cursor-pointer"
        >
          ⚔ STRIKE
        </button>
        <button
          onPointerDown={() => cmdRef.current(1, 'parry')}
          className="py-3 rounded-2xl bg-amber-300 text-zinc-950 border-[3px] border-zinc-950 shadow-[0_4px_0_#111111] font-display font-bold text-base active:translate-y-0.5 cursor-pointer"
        >
          🛡 PARRY
        </button>
      </div>
    </div>
  );
};
