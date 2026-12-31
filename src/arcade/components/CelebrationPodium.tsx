import React, { useEffect, useRef } from 'react';
import { Crown, Gift, Sparkles, Trophy } from 'lucide-react';
import { EquipmentItem } from '../data/equipmentCatalog';
import { AuraId, HeadgearId, WeaponId } from '../types';
import { StickmanIcon } from './StickmanBadge';

export interface PodiumStanding {
  playerIndex: number;
  label: string;
  hex: string;
  score: number;
  scoreUnit?: string;
  secondaryText?: string;
  sortKey?: number;
  isBot?: boolean;
  headgear?: HeadgearId;
  aura?: AuraId;
  weapon?: WeaponId;
  isWinner: boolean;
}

export interface PodiumRewardEntry {
  place: 1 | 2;
  item: EquipmentItem;
  isNew: boolean;
  recipientLabel: string;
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

    const palette = [...colors, '#FFCC00', '#FFFFFF', '#34C759', '#007AFF', '#FF3B30'];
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
        ctx.strokeStyle = '#1a1a2e';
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
  rewardEquipments?: PodiumRewardEntry[];
  actions: React.ReactNode;
}

/** Animated winner podium with rising color blocks, bouncing crown, sunburst & confetti */
export const CelebrationPodium: React.FC<CelebrationPodiumProps> = ({
  title,
  subtitle,
  standings,
  badgeText = 'Winner Crowned!',
  isGrandFinale = false,
  rewardEquipments = [],
  actions,
}) => {
  const sorted = [...standings].sort((a, b) => (b.sortKey ?? b.score) - (a.sortKey ?? a.score));
  const winners = standings.filter((s) => s.isWinner);
  const winnerColors = winners.map((w) => w.hex);

  // Arrange visually so 1st place stands in the middle (for 3 or 4 players)
  let displayOrder: { standing: PodiumStanding; rank: number; heightPx: number; delayMs: number }[] = [];
  if (sorted.length === 2) {
    const tie = (sorted[0].sortKey ?? sorted[0].score) === (sorted[1].sortKey ?? sorted[1].score);
    displayOrder = [
      { standing: sorted[0], rank: 1, heightPx: tie ? 116 : 134, delayMs: 120 },
      { standing: sorted[1], rank: tie ? 1 : 2, heightPx: tie ? 116 : 86, delayMs: 220 },
    ];
  } else if (sorted.length === 3) {
    displayOrder = [
      { standing: sorted[1], rank: 2, heightPx: 94, delayMs: 220 },
      { standing: sorted[0], rank: 1, heightPx: 138, delayMs: 80 },
      { standing: sorted[2], rank: 3, heightPx: 68, delayMs: 320 },
    ];
  } else {
    displayOrder = [
      { standing: sorted[3], rank: 4, heightPx: 54, delayMs: 380 },
      { standing: sorted[1], rank: 2, heightPx: 98, delayMs: 200 },
      { standing: sorted[0], rank: 1, heightPx: 140, delayMs: 70 },
      { standing: sorted[2], rank: 3, heightPx: 74, delayMs: 290 },
    ];
  }

  const primaryWinnerHex = winnerColors[0] ?? '#232A32';

  return (
    <div
      className="fixed inset-0 z-50 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      style={{ backgroundColor: `${primaryWinnerHex}CC` }}
    >
      {/* Rotating Golden Sunburst Rays */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none overflow-hidden">
        <div className="w-[160vmax] h-[160vmax] sunburst-rays animate-sunburst opacity-80" />
      </div>

      {/* Live Confetti Rain */}
      <ConfettiCanvas colors={winnerColors.length > 0 ? winnerColors : ['#F5B422', '#1DA1E8', '#F25041']} />

      <div className="relative z-10 w-full max-w-xl bg-white text-[#232A32] border-[5px] border-[#232A32] rounded-[30px] p-5 sm:p-7 shadow-[0_10px_0_#232A32] animate-pop-in">
        {/* Top Ribbon */}
        <div className="flex flex-col items-center text-center gap-1.5">
          <div className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#F5B422] border-[3px] border-[#232A32] shadow-[0_3px_0_#232A32] text-xs font-display font-bold tracking-wide uppercase text-[#232A32]">
            {isGrandFinale ? <Trophy className="w-4 h-4 text-[#232A32]" /> : <Crown className="w-4 h-4 text-[#232A32]" />}
            <span>{badgeText}</span>
          </div>

          <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#232A32] leading-tight mt-1">
            {title}
          </h2>
          <p className="text-xs sm:text-sm font-bold text-slate-600">{subtitle}</p>
        </div>

        {/* Animated Rising Podium */}
        <div className="mt-5 mb-5 pt-10 flex items-end justify-center gap-2 sm:gap-3 min-h-[218px]">
          {displayOrder.map(({ standing, rank, heightPx, delayMs }) => {
            const isChampion = standing.isWinner;
            return (
              <div
                key={standing.playerIndex}
                className="flex flex-col items-center flex-1 max-w-[122px]"
              >
                {/* Floating Stickman + Crown */}
                <div className="relative flex flex-col items-center mb-1.5">
                  {isChampion && (
                    <div className="animate-crown-bounce -mb-2 z-10">
                      <Crown className="w-8 h-8 sm:w-9 sm:h-9 fill-[#FFCC00] text-[#1a1a2e] stroke-[2.5]" />
                    </div>
                  )}
                  <div
                    className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl border-[3.5px] border-[#1a1a2e] flex flex-col items-center justify-center shadow-[0_4px_0_#1a1a2e] relative overflow-hidden ${
                      isChampion ? 'scale-110 ring-4 ring-[#FFCC00]' : ''
                    }`}
                    style={{
                      backgroundColor: standing.hex,
                    }}
                  >
                    <div className="absolute inset-0 gloss-icon-sheen pointer-events-none" />
                    <StickmanIcon
                      color="#FFFFFF"
                      size={40}
                      pose={isChampion ? 'cheer' : 'idle'}
                      isBot={standing.isBot}
                      headgear={standing.headgear}
                      aura={standing.aura}
                      weapon={standing.weapon}
                      className="relative z-10"
                    />
                  </div>
                  <span className="mt-1 px-2 py-0.5 rounded-full bg-[#1a1a2e] text-white font-display font-bold text-[11px] leading-none">
                    {standing.label}
                  </span>
                </div>

                {/* Rising Podium Pillar */}
                <div
                  className="w-full rounded-t-2xl border-[3.5px] border-[#1a1a2e] border-b-[5px] flex flex-col items-center justify-start pt-2 px-1 animate-podium-rise shadow-[inset_0_4px_0_rgba(255,255,255,0.45)]"
                  style={{
                    height: `${heightPx}px`,
                    backgroundColor: isChampion ? '#FFCC00' : rank === 2 ? '#E2E8F0' : rank === 3 ? '#FDBA74' : '#CBD5E1',
                    animationDelay: `${delayMs}ms`,
                  }}
                >
                  <span className="font-display text-2xl sm:text-3xl font-bold text-[#1a1a2e] leading-none">
                    #{rank}
                  </span>
                  <span className="mt-1 font-display text-xs sm:text-sm font-bold text-[#1a1a2e] tabular-nums text-center leading-tight">
                    {standing.score}
                    {standing.scoreUnit ? ` ${standing.scoreUnit}` : ''}
                  </span>
                  {standing.secondaryText && (
                    <span className="font-mono text-[10px] font-bold text-zinc-700 tabular-nums mt-0.5">
                      {standing.secondaryText}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Baseline */}
        <div className="h-3 w-full rounded-full bg-[#1a1a2e] -mt-5 mb-4" />

        {/* Animated Adventure Victory 1st & 2nd Place Equipment Rewards */}
        {rewardEquipments.length > 0 && (
          <div className="mb-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {rewardEquipments.map((reward) => {
              const isFirst = reward.place === 1;
              return (
                <div
                  key={`${reward.place}_${reward.item.id}`}
                  className={`p-3 rounded-2xl border-[3.5px] border-[#1a1a2e] shadow-[0_5px_0_#1a1a2e] animate-pop-in flex items-center gap-3 ${
                    isFirst
                      ? 'bg-gradient-to-r from-[#FFCC00] via-[#FEF08A] to-[#FF9500]'
                      : 'bg-gradient-to-r from-[#E2E8F0] via-[#F8FAFC] to-[#BAE6FD]'
                  }`}
                >
                  <div className="relative w-14 h-14 rounded-2xl bg-white border-[3px] border-[#1a1a2e] shadow-[0_3px_0_#1a1a2e] flex items-center justify-center shrink-0 animate-bounce">
                    <StickmanIcon
                      color={isFirst ? '#FF3B30' : '#007AFF'}
                      size={44}
                      pose="cheer"
                      headgear={reward.item.category === 'headgear' ? (reward.item.id as HeadgearId) : 'none'}
                      aura={reward.item.category === 'aura' ? (reward.item.id as AuraId) : 'none'}
                      weapon={reward.item.category === 'weapon' ? (reward.item.id as WeaponId) : 'none'}
                    />
                    <span
                      className={`absolute -top-2 -right-2 w-6 h-6 rounded-full border-2 border-[#1a1a2e] flex items-center justify-center text-white ${
                        isFirst ? 'bg-[#FF3B30]' : 'bg-[#007AFF]'
                      }`}
                    >
                      <Gift className="w-3.5 h-3.5" />
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-display font-bold text-[10px] tracking-wide uppercase ${
                        isFirst ? 'bg-[#1a1a2e] text-[#FFCC00]' : 'bg-[#007AFF] text-white'
                      }`}
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>
                        {isFirst ? '1st Place Reward!' : '2nd Place Reward!'}
                      </span>
                    </div>
                    <div className="font-display text-base sm:text-lg font-bold text-[#1a1a2e] leading-tight mt-0.5 truncate">
                      {reward.item.name}
                    </div>
                    <div className="text-[10px] sm:text-[11px] font-bold text-slate-800 leading-snug truncate">
                      {reward.isNew ? 'NEW UNLOCK' : 'BONUS'} · {reward.recipientLabel}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Action Buttons */}
        <div className="space-y-2.5">{actions}</div>
      </div>
    </div>
  );
};

