import React, { useEffect, useState } from 'react';
import appIconUrl from '../../assets/images/duelbox_app_icon_1797645364953.jpg';

interface BootSplashScreenProps {
  onComplete: () => void;
}

const BOOT_TIPS = [
  'Booting DUELBOX Engine...',
  'Loading 93 Duels (2P / 3P / 4P)...',
  'Prepping 40 Party Arenas (2P / 3P / 4P)...',
  'Calibrating Touch Controls...',
  'Ready to Play!',
];

const BLOCK_COLORS = ['#29B6F6', '#FF3B30', '#22C55E', '#FFC107'];

export const BootSplashScreen: React.FC<BootSplashScreenProps> = ({ onComplete }) => {
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState<'loading' | 'opening' | 'done'>('loading');
  const [tipIdx, setTipIdx] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let rafId = 0;
    const start = performance.now();
    const minDuration = 1650;

    // Kick off non-blocking font warm-up
    const fontsPromise =
      typeof document !== 'undefined' && 'fonts' in document
        ? document.fonts.ready.catch(() => undefined)
        : Promise.resolve();

    let fontsDone = false;
    fontsPromise.then(() => {
      fontsDone = true;
    });

    const tick = (now: number) => {
      if (cancelled) return;
      const elapsed = now - start;
      const timePct = Math.min(1, elapsed / minDuration);
      const cap = fontsDone ? 100 : Math.min(92, timePct * 100);
      const pct = Math.round(Math.max(timePct * 100, cap * 0.96) * (fontsDone ? 1 : 0.92));
      const clamped = Math.min(100, elapsed >= minDuration && fontsDone ? 100 : pct);
      setProgress(clamped);

      const nextTip = Math.min(
        BOOT_TIPS.length - 1,
        Math.floor((clamped / 100) * (BOOT_TIPS.length - 1 + 0.15)),
      );
      setTipIdx(nextTip);

      if (elapsed >= minDuration && (fontsDone || elapsed >= 2600)) {
        setProgress(100);
        setTipIdx(BOOT_TIPS.length - 1);
        setStage('opening');
        window.setTimeout(() => {
          if (!cancelled) {
            setStage('done');
            onComplete();
          }
        }, 620);
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
    };
  }, [onComplete]);

  if (stage === 'done') return null;

  const skip = () => {
    if (stage !== 'loading' || progress < 35) return;
    setProgress(100);
    setStage('opening');
    window.setTimeout(onComplete, 540);
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden select-none"
      onClick={skip}
      role="status"
      aria-label="Loading DUELBOX"
    >
      {/* Top Split Shutter Door */}
      <div
        className={`absolute inset-x-0 top-0 h-[51%] bg-[#131C28] border-b-[5px] border-zinc-950 transition-transform duration-500 ease-[cubic-bezier(0.7,0,0.2,1)] ${
          stage === 'opening' ? '-translate-y-full' : 'translate-y-0'
        }`}
      >
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage: 'radial-gradient(#ffffff 1.25px, transparent 1.25px)',
            backgroundSize: '28px 28px',
          }}
        />
        <div className="absolute bottom-0 inset-x-0 h-2.5 flex">
          <div className="flex-1 bg-[#29B6F6]" />
          <div className="flex-1 bg-[#FF3B30]" />
          <div className="flex-1 bg-[#22C55E]" />
          <div className="flex-1 bg-[#FFC107]" />
        </div>
      </div>

      {/* Bottom Split Shutter Door */}
      <div
        className={`absolute inset-x-0 bottom-0 h-[51%] bg-[#182230] border-t-[5px] border-zinc-950 transition-transform duration-500 ease-[cubic-bezier(0.7,0,0.2,1)] ${
          stage === 'opening' ? 'translate-y-full' : 'translate-y-0'
        }`}
      >
        <div
          className="absolute inset-0 opacity-15"
          style={{
            backgroundImage: 'radial-gradient(#FFC107 1.25px, transparent 1.25px)',
            backgroundSize: '30px 30px',
          }}
        />
        <div className="absolute top-0 inset-x-0 h-2.5 flex">
          <div className="flex-1 bg-[#FFC107]" />
          <div className="flex-1 bg-[#22C55E]" />
          <div className="flex-1 bg-[#FF3B30]" />
          <div className="flex-1 bg-[#29B6F6]" />
        </div>
      </div>

      {/* Rotating Sunburst Halo */}
      <div
        className={`pointer-events-none absolute w-[140vmax] h-[140vmax] sunburst-rays animate-sunburst transition-opacity duration-300 ${
          stage === 'opening' ? 'opacity-0' : 'opacity-45'
        }`}
      />

      {/* Center Emblem & Loading Bar */}
      <div
        className={`relative z-10 flex flex-col items-center gap-4 px-6 transition-all duration-400 ${
          stage === 'opening' ? 'opacity-0 scale-125' : 'opacity-100 scale-100'
        }`}
      >
        {/* App Icon Slam */}
        <div className="relative animate-boot-slam">
          <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-[28px] border-[5px] border-zinc-950 bg-[#182230] shadow-[0_10px_0_#0A0F18] overflow-hidden animate-float-slow">
            <img
              src={appIconUrl}
              alt="DUELBOX Icon"
              className="w-full h-full object-cover"
            />
          </div>
          <span className="absolute -bottom-2 -right-2 px-2 py-0.5 rounded-lg bg-[#FFC107] text-zinc-950 border-[2.5px] border-zinc-950 font-mono font-black text-[10px] shadow-[0_2px_0_#111111]">
            133 GAMES
          </span>
        </div>

        {/* 1-2-3-4 Bouncing Tiles */}
        <div className="flex items-center gap-2 mt-1">
          {[1, 2, 3, 4].map((num, idx) => (
            <div
              key={num}
              className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl border-[3px] border-zinc-950 font-display font-bold text-lg sm:text-xl text-zinc-950 flex items-center justify-center shadow-[0_4px_0_#0A0F18] animate-boot-tile"
              style={{
                backgroundColor: BLOCK_COLORS[idx],
                animationDelay: `${idx * 80}ms`,
              }}
            >
              {num}
            </div>
          ))}
        </div>

        {/* Title */}
        <h1 className="font-display text-4xl sm:text-6xl font-bold tracking-tight text-white comic-text-shadow leading-none -mt-1">
          DUELBOX
        </h1>

        {/* Animated Comic Progress Bar */}
        <div className="w-64 sm:w-80 flex flex-col items-center gap-2 mt-1">
          <div className="w-full h-5 rounded-full bg-[#0F172A] border-[3.5px] border-zinc-950 p-0.5 shadow-[0_4px_0_#0A0F18] overflow-hidden">
            <div
              className="h-full rounded-full transition-[width] duration-100 ease-out relative overflow-hidden"
              style={{
                width: `${progress}%`,
                background: 'linear-gradient(90deg, #29B6F6 0%, #22C55E 35%, #FFC107 70%, #FF3B30 100%)',
              }}
            >
              <div className="absolute inset-0 boot-shimmer" />
            </div>
          </div>

          <div className="w-full flex items-center justify-between text-[11px] font-mono font-bold text-slate-300 px-1">
            <span>{BOOT_TIPS[tipIdx]}</span>
            <span className="text-[#FFC107] tabular-nums">{progress}%</span>
          </div>
        </div>
      </div>
    </div>
  );
};
