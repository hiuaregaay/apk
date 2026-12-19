import React, { useEffect, useRef } from 'react';
import { Crown, Trophy } from 'lucide-react';

export interface PodiumStanding {
  playerIndex: number;
  label: string;
  hex: string;
  score: number;
  scoreUnit?: string;
  isWinner: boolean;
}

interface ConfettiCanvasProps {
  colors: string[];
  active?: boolean;
}

/** GPU-smooth canvas confetti shower respecting prefers-reduced-motion */
export const ConfettiCanvas: React.FC<ConfettiCanvasProps> = ({ colors, active = true }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const onResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', onResize);

    const palette = [...colors, '#FFC107', '#FFFFFF', '#22C55E', '#29B6F6', '#FF3B30'];
    const particles = Array.from({ length: 110 }, (_, i) => {
      const fromCenter = i < 55;
      return {
        x: fromCenter ? width * 0.5 + (Math.random() - 0.5) * 160 : Math.random() * width,
        y: fromCenter ? height * 0.42 : -20 - Math.random() * height * 0.6,
        vx: fromCenter ? (Math.random() - 0.5) * 440 : (Math.random() - 0.5) * 95,
        vy: fromCenter ? -240 - Math.random() * 340 : 120 + Math.random() * 190,
        size: 6 + Math.random() * 8,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 9,
        color: palette[Math.floor(Math.random() * palette.length)],
        shape: Math.random() < 0.35 ? 'circle' : Math.random() < 0.7 ? 'rect' : 'diamond',
      };
    });

    let last = performance.now();
    let raf = 0;

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;

      ctx.clearRect(0, 0, width, height);

      for (const p of particles) {
        p.vy += 320 * dt;
        p.vx *= 1 - 0.35 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.angle += p.spin * dt;

        if (p.y > height + 30) {
          p.y = -20;
          p.x = Math.random() * width;
          p.vy = 110 + Math.random() * 160;
          p.vx = (Math.random() - 0.5) * 80;
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = p.color;
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 1.4;

        if (p.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.48, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (p.shape === 'diamond') {
          ctx.beginPath();
          ctx.moveTo(0, -p.size * 0.6);
          ctx.lineTo(p.size * 0.5, 0);
          ctx.lineTo(0, p.size * 0.6);
          ctx.lineTo(-p.size * 0.5, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillRect(-p.size * 0.55, -p.size * 0.32, p.size * 1.1, p.size * 0.64);
          ctx.strokeRect(-p.size * 0.55, -p.size * 0.32, p.size * 1.1, p.size * 0.64);
        }
        ctx.restore();
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
    };
  }, [active, colors]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 z-0 pointer-events-none w-full h-full"
      aria-hidden="true"
    />
  );
};

interface CelebrationPodiumProps {
  title: string;
  subtitle: string;
  standings: PodiumStanding[];
  badgeText?: string;
  isGrandFinale?: boolean;
  actions: React.ReactNode;
}

/** Animated winner podium with rising color blocks, bouncing crown, sunburst & confetti */
export const CelebrationPodium: React.FC<CelebrationPodiumProps> = ({
  title,
  subtitle,
  standings,
  badgeText = 'Winner Crowned!',
  isGrandFinale = false,
  actions,
}) => {
  const sorted = [...standings].sort((a, b) => b.score - a.score);
  const winners = standings.filter((s) => s.isWinner);
  const winnerColors = winners.map((w) => w.hex);

  // Arrange visually so 1st place stands in the middle (for 3 or 4 players)
  let displayOrder: { standing: PodiumStanding; rank: number; heightPx: number; delayMs: number }[] = [];
  if (sorted.length === 2) {
    displayOrder = [
      { standing: sorted[0], rank: 1, heightPx: sorted[0].score === sorted[1].score ? 116 : 132, delayMs: 120 },
      { standing: sorted[1], rank: sorted[0].score === sorted[1].score ? 1 : 2, heightPx: sorted[0].score === sorted[1].score ? 116 : 84, delayMs: 220 },
    ];
  } else if (sorted.length === 3) {
    displayOrder = [
      { standing: sorted[1], rank: 2, heightPx: 92, delayMs: 220 },
      { standing: sorted[0], rank: 1, heightPx: 136, delayMs: 80 },
      { standing: sorted[2], rank: 3, heightPx: 66, delayMs: 320 },
    ];
  } else {
    displayOrder = [
      { standing: sorted[3], rank: 4, heightPx: 50, delayMs: 380 },
      { standing: sorted[1], rank: 2, heightPx: 96, delayMs: 200 },
      { standing: sorted[0], rank: 1, heightPx: 138, delayMs: 70 },
      { standing: sorted[2], rank: 3, heightPx: 70, delayMs: 290 },
    ];
  }

  return (
    <div className="fixed inset-0 z-50 bg-[#0F172A]/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-hidden">
      {/* Rotating Golden Sunburst Rays */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none overflow-hidden">
        <div className="w-[160vmax] h-[160vmax] sunburst-rays animate-sunburst opacity-80" />
      </div>

      {/* Live Confetti Rain */}
      <ConfettiCanvas colors={winnerColors.length > 0 ? winnerColors : ['#FFC107', '#29B6F6', '#FF3B30']} />

      <div className="relative z-10 w-full max-w-lg bg-white text-zinc-950 border-[4px] border-zinc-950 rounded-[32px] p-5 sm:p-7 shadow-[0_10px_0_#111111] animate-pop-in">
        {/* Top Ribbon */}
        <div className="flex flex-col items-center text-center gap-1.5">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#FFC107] border-[2.5px] border-zinc-950 shadow-[0_2px_0_#111111] text-xs font-display font-bold tracking-wide uppercase">
            {isGrandFinale ? <Trophy className="w-4 h-4 text-zinc-950" /> : <Crown className="w-4 h-4 text-zinc-950" />}
            <span>{badgeText}</span>
          </div>

          <h2 className="font-display text-3xl sm:text-4xl font-bold text-zinc-950 leading-tight mt-1">
            {title}
          </h2>
          <p className="text-xs sm:text-sm font-semibold text-zinc-600">{subtitle}</p>
        </div>

        {/* Animated Rising Podium */}
        <div className="mt-6 mb-5 pt-10 flex items-end justify-center gap-2 sm:gap-3 min-h-[210px]">
          {displayOrder.map(({ standing, rank, heightPx, delayMs }) => {
            const isChampion = standing.isWinner;
            return (
              <div
                key={standing.playerIndex}
                className="flex flex-col items-center flex-1 max-w-[110px]"
              >
                {/* Floating Character Badge + Crown */}
                <div className="relative flex flex-col items-center mb-1.5">
                  {isChampion && (
                    <div className="animate-crown-bounce -mb-1.5 z-10">
                      <Crown className="w-8 h-8 sm:w-9 sm:h-9 fill-[#FFC107] text-zinc-950 stroke-[2.2]" />
                    </div>
                  )}
                  <div
                    className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl border-[3px] border-zinc-950 flex items-center justify-center font-display font-bold text-base sm:text-lg shadow-[0_4px_0_#111111] ${
                      isChampion ? 'scale-110 ring-4 ring-[#FFC107]' : ''
                    }`}
                    style={{
                      backgroundColor: standing.hex,
                      color: '#111111',
                    }}
                  >
                    {standing.label}
                  </div>
                </div>

                {/* Rising Podium Pillar */}
                <div
                  className="w-full rounded-t-2xl border-[3px] border-zinc-950 border-b-[5px] flex flex-col items-center justify-start pt-2 px-1 animate-podium-rise shadow-[inset_0_4px_0_rgba(255,255,255,0.4)]"
                  style={{
                    height: `${heightPx}px`,
                    backgroundColor: isChampion ? '#FFC107' : rank === 2 ? '#E2E8F0' : rank === 3 ? '#FDBA74' : '#CBD5E1',
                    animationDelay: `${delayMs}ms`,
                  }}
                >
                  <span className="font-display text-2xl sm:text-3xl font-bold text-zinc-950 leading-none">
                    #{rank}
                  </span>
                  <span className="mt-1 font-mono text-xs sm:text-sm font-bold text-zinc-900 tabular-nums">
                    {standing.score}
                    {standing.scoreUnit ? ` ${standing.scoreUnit}` : ''}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Baseline */}
        <div className="h-2.5 w-full rounded-full bg-zinc-950 -mt-5 mb-5" />

        {/* Action Buttons */}
        <div className="space-y-2.5">{actions}</div>
      </div>
    </div>
  );
};
