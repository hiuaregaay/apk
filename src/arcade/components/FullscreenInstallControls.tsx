import React, { useState } from 'react';
import { Download, Maximize2, Minimize2, Smartphone, X } from 'lucide-react';
import { useFullscreen, useOnlineStatus, usePWAInstall } from '../hooks/useFullscreenAndPWA';

interface FullscreenButtonProps {
  compact?: boolean;
}

export const FullscreenButton: React.FC<FullscreenButtonProps> = ({ compact }) => {
  const { isFullscreen, toggleFullscreen } = useFullscreen();

  return (
    <button
      onClick={toggleFullscreen}
      className={`${
        compact ? 'w-9 h-9 rounded-xl' : 'w-11 h-11 rounded-2xl'
      } bg-white hover:bg-sky-100 text-zinc-950 border-[3px] border-zinc-950 shadow-[0_4px_0_#111111] active:translate-y-0.5 flex items-center justify-center cursor-pointer transition-transform shrink-0`}
      aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
      title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
    >
      {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
    </button>
  );
};

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        onClick={install}
        className="px-3 h-11 rounded-2xl bg-[#22C55E] hover:bg-emerald-400 text-zinc-950 border-[3px] border-zinc-950 shadow-[0_4px_0_#111111] active:translate-y-0.5 flex items-center gap-1.5 font-display font-bold text-xs sm:text-sm cursor-pointer transition-transform shrink-0 whitespace-nowrap"
        title="Install DUELBOX App"
      >
        <Download className="w-4 h-4" />
        <span className="hidden sm:inline">Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          onClick={() => setShowGuide(true)}
          className="px-3 h-11 rounded-2xl bg-[#29B6F6] hover:bg-sky-300 text-zinc-950 border-[3px] border-zinc-950 shadow-[0_4px_0_#111111] active:translate-y-0.5 flex items-center gap-1.5 font-display font-bold text-xs sm:text-sm cursor-pointer transition-transform shrink-0 whitespace-nowrap"
        >
          <Smartphone className="w-4 h-4" />
          <span className="hidden sm:inline">Add App</span>
        </button>
        {showGuide && (
          <div className="fixed inset-0 z-[95] bg-[#0F172A]/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-white text-zinc-950 border-[4px] border-zinc-950 rounded-3xl overflow-hidden shadow-[0_8px_0_#111111] animate-pop-in">
              <div className="px-5 py-3.5 bg-[#29B6F6] border-b-[3px] border-zinc-950 flex items-center justify-between">
                <h3 className="font-display font-bold text-lg">Install DUELBOX</h3>
                <button
                  onClick={() => setShowGuide(false)}
                  className="p-1.5 bg-white border-2 border-zinc-950 rounded-lg cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 text-sm text-zinc-700 space-y-2">
                <p>
                  1. Tap the <strong>Share</strong> button in Safari.
                </p>
                <p>
                  2. Choose <strong>Add to Home Screen</strong> to play fullscreen offline!
                </p>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-3 left-3 z-[80] flex items-center gap-2 rounded-xl bg-amber-400 text-zinc-950 border-[2.5px] border-zinc-950 px-3 py-1.5 text-xs font-display font-bold shadow-[0_3px_0_#111111]">
      <span className="h-2 w-2 rounded-full bg-zinc-950 animate-pulse" />
      Offline Mode — Ready to Play
    </div>
  );
};
