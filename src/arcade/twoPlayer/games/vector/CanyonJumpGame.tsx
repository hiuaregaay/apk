import React, { useEffect, useRef, useState } from 'react';
import { TwoPlayerGameProps } from '../../TwoPlayerProps';

const INK = '#232A32';

interface Hazard {
  x: number;
  yOffset: number; // height above ground
  kind: 'bison' | 'eagle' | 'boomerang';
  speed: number;
  w: number;
  h: number;
  hitP1?: boolean;
  hitP2?: boolean;
}

interface Runner {
  y: number;
  vy: number;
  grounded: boolean;
  squash: number;
  hp: number;
  invuln: number;
  color: string;
}

/**
 * CANYON JUMP — Shared Wild West desert sunset street! Both cowboys sprint
 * together on one sunlit canyon road, leaping charging bison, boomerangs
 * tossed by a peeking bandit, and swooping eagles.
 */
export const CanyonJumpGame: React.FC<TwoPlayerGameProps> = ({
  mode,
  difficulty = 'normal',
  flipTopPlayer = false,
  paused = false,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const jumpReq = useRef({ p1: false, p2: false });
  const [p1Down, setP1Down] = useState(false);
  const [p2Down, setP2Down] = useState(false);
  const pausedRef = useRef(Boolean(paused));
  pausedRef.current = Boolean(paused);

  const cbRef = useRef({ onScoreChange, onGameOver, audio, mode, difficulty });
  cbRef.current = { onScoreChange, onGameOver, audio, mode, difficulty };

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (pausedRef.current) return;
      if (e.code === 'KeyW' || e.code === 'Space') { e.preventDefault(); jumpReq.current.p1 = true; setP1Down(true); }
      if (e.code === 'ArrowUp') { e.preventDefault(); jumpReq.current.p2 = true; setP2Down(true); }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === 'KeyW' || e.code === 'Space') setP1Down(false);
      if (e.code === 'ArrowUp') setP2Down(false);
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, []);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let W = Math.max(300, wrap.clientWidth);
    let H = Math.max(320, wrap.clientHeight);
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      W = Math.max(300, wrap.clientWidth);
      H = Math.max(320, wrap.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const r1: Runner = { y: 0, vy: 0, grounded: true, squash: 1, hp: 3, invuln: 0, color: '#1DA1E8' };
    const r2: Runner = { y: 0, vy: 0, grounded: true, squash: 1, hp: 3, invuln: 0, color: '#F25041' };
    const dust: { x: number; y: number; vx: number; vy: number; r: number; life: number }[] = [];
    const hazards: Hazard[] = [];
    let spawnTimer = 0.95;
    let banditPeek = 0; // >0 shows peeking bandit with '!' warning
    let elapsed = 0;
    let ended = false;
    let disposed = false;

    const spawnDust = (x: number, y: number, n = 5) => {
      for (let i = 0; i < n; i++) {
        dust.push({
          x: x + (Math.random() - 0.5) * 18,
          y: y - 4,
          vx: -60 - Math.random() * 90,
          vy: -15 - Math.random() * 55,
          r: 4 + Math.random() * 5,
          life: 0.35 + Math.random() * 0.15,
        });
      }
    };

    cbRef.current.onScoreChange(3, 3, '3 Lives Each · Tap to Jump');

    const drawCowboy = (x: number, groundY: number, r: Runner, runPhase: number, label: string) => {
      ctx.save();
      ctx.translate(x, groundY + r.y);
      if (r.invuln > 0 && Math.floor(elapsed * 16) % 2 === 0) ctx.globalAlpha = 0.45;

      // Ground shadow
      ctx.save();
      ctx.translate(0, -r.y);
      const sScale = Math.max(0.45, 1 + r.y / 140);
      ctx.fillStyle = 'rgba(35, 42, 50, 0.22)';
      ctx.beginPath();
      ctx.ellipse(0, 3, 18 * sScale, 5 * sScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const arcTilt = r.grounded ? 0 : Math.max(-0.22, Math.min(0.22, r.vy * 0.0004));
      ctx.rotate(arcTilt);
      ctx.scale(1 / Math.sqrt(Math.max(0.65, r.squash)), r.squash);

      const swing = r.grounded ? Math.sin(runPhase) * 8 : 6;
      ctx.fillStyle = '#4E2A18';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.fillRect(-10 - swing * 0.4, -10, 9, 10);
      ctx.strokeRect(-10 - swing * 0.4, -10, 9, 10);
      ctx.fillRect(2 + swing * 0.4, -10, 9, 10);
      ctx.strokeRect(2 + swing * 0.4, -10, 9, 10);

      // Poncho torso
      ctx.fillStyle = r.color;
      ctx.beginPath();
      ctx.roundRect(-14, -36, 28, 28, 6);
      ctx.fill();
      ctx.stroke();

      // Head
      ctx.fillStyle = '#FCD3B5';
      ctx.beginPath();
      ctx.roundRect(-13, -58, 26, 24, 7);
      ctx.fill();
      ctx.stroke();

      // Eye
      ctx.fillStyle = INK;
      ctx.fillRect(2, -50, 4, 5);

      // Cowboy hat
      ctx.fillStyle = '#7C4D30';
      ctx.beginPath();
      ctx.moveTo(-24, -56);
      ctx.lineTo(24, -56);
      ctx.lineTo(14, -62);
      ctx.lineTo(10, -72);
      ctx.lineTo(-10, -72);
      ctx.lineTo(-14, -62);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Mini tag above cowboy
      ctx.font = '700 12px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = r.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.strokeText(label, 0, -82);
      ctx.fillText(label, 0, -82);

      ctx.restore();
    };

    const drawHazard = (h: Hazard, groundY: number) => {
      const hy = groundY - h.yOffset;
      ctx.save();
      ctx.translate(h.x, hy);
      if (h.kind === 'bison') {
        ctx.fillStyle = '#6E3B23';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(0, -24, 30, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.moveTo(-18, -36);
        ctx.lineTo(-32, -52);
        ctx.lineTo(-12, -40);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFE135';
        ctx.beginPath();
        ctx.arc(-16, -26, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (h.kind === 'boomerang') {
        ctx.rotate(elapsed * 15);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, 14, -1.2, 1.2);
        ctx.stroke();
        ctx.strokeStyle = '#F5B422';
        ctx.lineWidth = 5;
        ctx.stroke();
      } else {
        const wing = Math.sin(elapsed * 16) * 10;
        ctx.fillStyle = '#4E2A18';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(-22, wing);
        ctx.quadraticCurveTo(0, -18, 22, wing);
        ctx.lineTo(0, 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    };

    const stepCowboy = (r: Runner, x: number, groundY: number, wantJump: boolean, dt: number) => {
      if (r.invuln > 0) r.invuln -= dt;
      r.squash += (1 - r.squash) * Math.min(1, dt * 13);
      if (wantJump && r.grounded) {
        r.vy = -610;
        r.grounded = false;
        r.squash = 1.26;
        spawnDust(x, groundY, 6);
        cbRef.current.audio.playJump();
      }
      if (r.grounded && Math.random() < 0.22) {
        spawnDust(x - 6, groundY, 1);
      }
      r.vy += 1560 * dt;
      r.y += r.vy * dt;
      if (r.y >= 0) {
        if (!r.grounded && r.vy > 180) {
          r.squash = 0.76;
          spawnDust(x, groundY, 5);
        }
        r.y = 0;
        r.vy = 0;
        r.grounded = true;
      }
    };

    let last = performance.now();
    let raf = 0;

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.035, Math.max(0.001, (now - last) / 1000));
      last = now;

      const p1X = Math.max(66, W * 0.16);
      const p2X = Math.max(126, W * 0.31);
      const groundY = H * 0.72;

      if (!pausedRef.current) {
        elapsed += dt;
        if (banditPeek > 0) banditPeek -= dt;

        for (let i = dust.length - 1; i >= 0; i--) {
          dust[i].life -= dt;
          dust[i].x += dust[i].vx * dt;
          dust[i].y += dust[i].vy * dt;
          if (dust[i].life <= 0) dust.splice(i, 1);
        }

        let j2 = jumpReq.current.p2;
        if (cbRef.current.mode === 'vs_cpu') {
          const thresh = cbRef.current.difficulty === 'easy' ? 75 : cbRef.current.difficulty === 'hard' ? 132 : 105;
          j2 = hazards.some((h) => h.x > p2X + 10 && h.x < p2X + thresh);
        }

        if (!ended) {
          stepCowboy(r1, p1X, groundY, jumpReq.current.p1, dt);
          stepCowboy(r2, p2X, groundY, j2, dt);
          jumpReq.current.p1 = false;
          jumpReq.current.p2 = false;

          spawnTimer -= dt;
          if (spawnTimer <= 0.32 && banditPeek <= 0) {
            banditPeek = 0.55;
          }
          if (spawnTimer <= 0) {
            const speedBoost = Math.min(220, elapsed * 9);
            const roll = Math.random();
            const kind: Hazard['kind'] = roll < 0.48 ? 'bison' : roll < 0.8 ? 'boomerang' : 'eagle';
            hazards.push({
              x: W + 44,
              yOffset: kind === 'bison' ? 0 : kind === 'boomerang' ? 28 : 42,
              kind,
              speed: (kind === 'bison' ? 275 : kind === 'boomerang' ? 325 : 355) + speedBoost,
              w: kind === 'bison' ? 50 : 30,
              h: kind === 'bison' ? 42 : 26,
            });
            spawnTimer = Math.max(0.88, 1.85 - elapsed * 0.024) + Math.random() * 0.45;
          }

          const checkHit = (r: Runner, rx: number, isP1: boolean, h: Hazard) => {
            if (isP1 ? h.hitP1 : h.hitP2) return;
            const dx = Math.abs(h.x - rx);
            const playerTop = groundY + r.y - 54;
            const playerBot = groundY + r.y;
            const hazTop = groundY - h.yOffset - h.h;
            const hazBot = groundY - h.yOffset;
            if (
              r.invuln <= 0 &&
              dx < h.w * 0.48 + 10 &&
              playerBot > hazTop + 6 &&
              playerTop < hazBot - 4
            ) {
              if (isP1) h.hitP1 = true;
              else h.hitP2 = true;
              r.hp -= 1;
              r.invuln = 1.05;
              cbRef.current.audio.playEliminate();
              cbRef.current.onScoreChange(r1.hp, r2.hp, 'Lives Remaining');
              if (r.hp <= 0 && !ended) {
                ended = true;
                cbRef.current.audio.playVictory();
                const winner: 1 | 2 = isP1 ? 2 : 1;
                setTimeout(() => {
                  if (disposed) return;
                  cbRef.current.onGameOver(
                    winner,
                    winner === 1
                      ? 'BLUE WINS CANYON JUMP!'
                      : cbRef.current.mode === 'vs_cpu'
                        ? 'BOT WINS CANYON JUMP!'
                        : 'RED WINS CANYON JUMP!',
                    r1.hp,
                    r2.hp,
                  );
                }, 500);
              }
            }
          };

          for (let i = hazards.length - 1; i >= 0; i--) {
            const h = hazards[i];
            h.x -= h.speed * dt;
            checkHit(r1, p1X, true, h);
            checkHit(r2, p2X, false, h);
            if (h.x < -70) hazards.splice(i, 1);
          }
        }
      }

      // --- RENDER SHARED WESTERN STREET ---
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Warm golden sunset gradient sky
      const grad = ctx.createLinearGradient(0, 0, 0, groundY);
      grad.addColorStop(0, '#FFD27D');
      grad.addColorStop(1, '#FFEBB5');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, groundY);

      // Sun disc
      ctx.fillStyle = '#FFF5CC';
      ctx.beginPath();
      ctx.arc(W * 0.72, groundY * 0.34, 48, 0, Math.PI * 2);
      ctx.fill();

      // Scrolling canyon mesas
      ctx.fillStyle = '#F2B863';
      const scrollFar = (elapsed * 32) % 280;
      for (let x = -280; x < W + 280; x += 280) {
        ctx.fillRect(x - scrollFar, groundY - 120, 120, 120);
        ctx.fillRect(x + 145 - scrollFar, groundY - 82, 95, 82);
      }

      // Silhouetted desert cacti along street
      ctx.fillStyle = '#4B9E46';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      const scrollMid = (elapsed * 95) % 320;
      for (let x = -320; x < W + 320; x += 320) {
        const cx = x + 90 - scrollMid;
        ctx.beginPath();
        ctx.roundRect(cx - 7, groundY - 46, 14, 46, 6);
        ctx.fill();
        ctx.stroke();
      }

      // Dusty desert road
      ctx.fillStyle = '#E39B43';
      ctx.fillRect(0, groundY, W, H - groundY);
      ctx.fillStyle = '#C98232';
      ctx.fillRect(0, groundY + 26, W, H - groundY - 26);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(0, groundY);
      ctx.lineTo(W, groundY);
      ctx.stroke();

      // Peeking Bandit at right side with '!' alert!
      if (banditPeek > 0) {
        const bx = W - 24;
        const by = groundY - 36;
        ctx.save();
        ctx.translate(bx, by);
        ctx.fillStyle = '#334155';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.roundRect(-14, -22, 28, 36, 8);
        ctx.fill();
        ctx.stroke();
        // Mask bandana
        ctx.fillStyle = '#F25041';
        ctx.fillRect(-13, -10, 26, 10);
        // '!' warning bubble
        ctx.fillStyle = '#FFE135';
        ctx.beginPath();
        ctx.arc(-22, -38, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = INK;
        ctx.font = '700 18px "Fredoka", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('!', -22, -32);
        ctx.restore();
      }

      // Lives HUD
      ctx.font = '700 18px "Fredoka", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#1DA1E8';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      const blueTxt = `BLUE  ${'♥'.repeat(Math.max(0, r1.hp))}`;
      ctx.strokeText(blueTxt, 18, 34);
      ctx.fillText(blueTxt, 18, 34);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#F25041';
      const redTxt = `${mode === 'vs_cpu' ? 'BOT' : 'RED'}  ${'♥'.repeat(Math.max(0, r2.hp))}`;
      ctx.strokeText(redTxt, W - 18, 34);
      ctx.fillText(redTxt, W - 18, 34);

      // Dust puffs & cowboys & hazards
      for (const d of dust) {
        ctx.globalAlpha = Math.max(0, d.life * 2);
        ctx.fillStyle = '#FFECC4';
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      drawCowboy(p2X, groundY, r2, elapsed * 18 + 1.4, mode === 'vs_cpu' ? 'BOT' : 'RED');
      drawCowboy(p1X, groundY, r1, elapsed * 18, 'BLUE');
      for (const h of hazards) drawHazard(h, groundY);

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [roundKey]);

  const handleZoneDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pausedRef.current) return;
    if (e.target instanceof HTMLElement && e.target.closest('button')) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
    if (mode === 'local_2p' && ny < 0.5) {
      jumpReq.current.p2 = true;
      setP2Down(true);
    } else {
      jumpReq.current.p1 = true;
      setP1Down(true);
    }
  };

  const handleZoneUp = () => {
    setP1Down(false);
    setP2Down(false);
  };

  return (
    <div
      ref={wrapRef}
      onPointerDown={handleZoneDown}
      onPointerUp={handleZoneUp}
      onPointerCancel={handleZoneUp}
      className="relative w-full h-full overflow-hidden select-none touch-none bg-[#FFE8A3]"
    >
      <canvas ref={canvasRef} className="block w-full h-full" />

      <button
        type="button"
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (pausedRef.current) return;
          jumpReq.current.p1 = true;
          setP1Down(true);
        }}
        onPointerUp={() => setP1Down(false)}
        onPointerCancel={() => setP1Down(false)}
        onPointerLeave={() => setP1Down(false)}
        className={`absolute bottom-3 left-3 sm:bottom-5 sm:left-5 w-24 h-20 rounded-2xl bg-[#1DA1E8]/90 border-[4px] border-[#232A32] shadow-[0_4px_0_#232A32] font-display font-bold text-lg text-white cursor-pointer z-20 ${
          p1Down ? 'translate-y-1 brightness-110' : ''
        }`}
      >
        JUMP
      </button>

      {mode === 'local_2p' && (
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (pausedRef.current) return;
            jumpReq.current.p2 = true;
            setP2Down(true);
          }}
          onPointerUp={() => setP2Down(false)}
          onPointerCancel={() => setP2Down(false)}
          onPointerLeave={() => setP2Down(false)}
          className={`absolute top-3 right-3 sm:top-5 sm:right-5 w-24 h-20 rounded-2xl bg-[#F25041]/90 border-[4px] border-[#232A32] shadow-[0_4px_0_#232A32] font-display font-bold text-lg text-white cursor-pointer z-20 ${
            flipTopPlayer ? 'rotate-180 ' : ''
          }${p2Down ? 'translate-y-1 brightness-110' : ''}`}
        >
          JUMP
        </button>
      )}
    </div>
  );
};
