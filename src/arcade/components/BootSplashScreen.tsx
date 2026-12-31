import React, { useEffect, useState } from 'react';
import { BrandLogo } from './BrandLogo';

interface BootSplashScreenProps {
  onComplete: () => void;
}

export const BootSplashScreen: React.FC<BootSplashScreenProps> = ({ onComplete }) => {
  const [progress, setProgress] = useState(0);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let rafId = 0;
    const start = performance.now();
    const duration = 950;

    const tick = (now: number) => {
      if (cancelled) return;
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 2.2);
      setProgress(Math.round(eased * 100));

      if (t >= 1) {
        setFading(true);
        window.setTimeout(() => {
          if (!cancelled) onComplete();
        }, 280);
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

  return (
    <div
      className={`fixed inset-0 z-[100] bg-gradient-to-b from-[#FFF9F0] via-[#FFF3DF] to-[#FFEAD1] flex flex-col items-center justify-center gap-7 px-8 select-none transition-opacity duration-300 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      onClick={() => {
        if (progress > 20) {
          setFading(true);
          window.setTimeout(onComplete, 180);
        }
      }}
      role="status"
      aria-label="Loading CLASHPOP"
    >
      <div className="animate-boot-slam">
        <BrandLogo size="lg" showTagline />
      </div>

      {/* Crisp CLASHPOP gradient loading rail */}
      <div className="w-64 sm:w-72 flex flex-col items-center gap-2">
        <div className="w-full h-3.5 rounded-full bg-white border-[2.5px] border-[#1E202B] overflow-hidden p-[2px] shadow-[0_3px_0_rgba(30,32,43,0.18)]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#FF5A36] via-[#5B4BFF] to-[#FFB800] transition-[width] duration-75 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </div>
  );
};
