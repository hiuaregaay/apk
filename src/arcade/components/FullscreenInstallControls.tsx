import React, { useState } from 'react';
import { Download, ExternalLink, Github, Maximize2, Minimize2, Smartphone, X } from 'lucide-react';
import { useFullscreen, useOnlineStatus, usePWAInstall } from '../hooks/useFullscreenAndPWA';

const DEFAULT_GITHUB_REPO = 'hiuaregaay/apk';
const REPO_STORAGE_KEY = 'duelbox_github_repo';

function sanitizeRepoSlug(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/^https?:\/\/github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/^\/+|\/+$/g, '');
  const parts = cleaned.split('/').filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]}/${parts[1]}`;
  }
  return DEFAULT_GITHUB_REPO;
}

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
  const [showModal, setShowModal] = useState(false);
  const [repoInput, setRepoInput] = useState<string>(() => {
    try {
      return localStorage.getItem(REPO_STORAGE_KEY) || DEFAULT_GITHUB_REPO;
    } catch {
      return DEFAULT_GITHUB_REPO;
    }
  });

  if (isInstalled) return null;

  const repoSlug = sanitizeRepoSlug(repoInput);
  const directApkUrl = `https://github.com/${repoSlug}/releases/latest/download/DUELBOX-fullscreen.apk`;
  const actionsUrl = `https://github.com/${repoSlug}/actions`;
  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;
  const standaloneHref = typeof window !== 'undefined' ? window.location.href : '/';

  const handlePrimaryClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowModal(true);
  };

  const handleRepoChange = (value: string) => {
    setRepoInput(value);
    try {
      localStorage.setItem(REPO_STORAGE_KEY, value);
    } catch {
      // Ignore storage failures
    }
  };

  return (
    <>
      <button
        onClick={handlePrimaryClick}
        className="px-3 h-11 short-landscape:h-9 short-landscape:px-2.5 rounded-2xl short-landscape:rounded-xl bg-[#22C55E] hover:bg-emerald-400 text-zinc-950 border-[3px] border-zinc-950 shadow-[0_5px_0_#1a1a2e] short-landscape:shadow-[0_3px_0_#1a1a2e] active:translate-y-0.5 flex items-center gap-1.5 font-display font-bold text-xs sm:text-sm cursor-pointer transition-transform shrink-0 whitespace-nowrap"
        title="Install App or Download Android APK"
        aria-label="Install App or Download Android APK"
      >
        <Download className="w-4 h-4" />
        <span className="hidden sm:inline">{isInstallable ? 'Install App' : 'Get APK'}</span>
      </button>

      {showModal && (
        <div
          className="fixed inset-0 z-[95] bg-[#0F172A]/85 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowModal(false)}
        >
          <div
            className="w-full max-w-md bg-white text-zinc-950 border-[4px] border-zinc-950 rounded-3xl overflow-hidden shadow-[0_10px_0_#111111] animate-pop-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-[#22C55E] border-b-[3px] border-zinc-950 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5" />
                <h3 className="font-display font-bold text-lg">Install DUELBOX or Get APK</h3>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="p-1.5 bg-white hover:bg-zinc-100 border-2 border-zinc-950 rounded-lg cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-sm text-zinc-800">
              {/* Direct Android APK from GitHub */}
              <div className="rounded-2xl bg-[#F8FAFC] border-[2.5px] border-zinc-950 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display font-bold text-base flex items-center gap-1.5">
                    <Github className="w-4 h-4" />
                    Direct Android APK (GitHub)
                  </span>
                </div>
                <p className="text-xs text-zinc-600 leading-relaxed">
                  Push your changes to GitHub once and wait ~2 minutes for the build to finish, then download the signed <code className="px-1 py-0.5 bg-zinc-200 rounded">DUELBOX-fullscreen.apk</code> directly:
                </p>

                <label className="block">
                  <span className="text-[11px] font-mono font-bold text-zinc-500 uppercase">
                    GitHub Repository (owner/repo)
                  </span>
                  <input
                    type="text"
                    value={repoInput}
                    onChange={(e) => handleRepoChange(e.target.value)}
                    placeholder={DEFAULT_GITHUB_REPO}
                    className="mt-1 w-full px-3 py-1.5 rounded-xl bg-white border-2 border-zinc-900 font-mono text-xs text-zinc-950 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
                  <a
                    href={directApkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2.5 px-3 rounded-xl bg-[#FFC107] hover:bg-amber-300 text-zinc-950 font-display font-bold text-xs border-[2.5px] border-zinc-950 shadow-[0_3px_0_#111111] active:translate-y-0.5 flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-4 h-4 shrink-0" />
                    <span>Download .APK</span>
                  </a>
                  <a
                    href={actionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2.5 px-3 rounded-xl bg-white hover:bg-zinc-100 text-zinc-950 font-display font-bold text-xs border-[2.5px] border-zinc-950 shadow-[0_3px_0_#111111] active:translate-y-0.5 flex items-center justify-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    <span>GitHub Actions</span>
                  </a>
                </div>
              </div>

              {/* Direct Install from AI Studio / Browser */}
              <div className="rounded-2xl bg-[#EFF6FF] border-[2.5px] border-zinc-950 p-3.5 space-y-2">
                <div className="font-display font-bold text-base flex items-center gap-1.5">
                  <Smartphone className="w-4 h-4 text-[#0284C7]" />
                  <span>Direct Install from Browser (No APK Wait)</span>
                </div>
                {isIOS ? (
                  <p className="text-xs text-zinc-700 leading-relaxed">
                    In Safari, tap <strong>Share</strong> → <strong>Add to Home Screen</strong> to launch DUELBOX in fullscreen offline mode.
                  </p>
                ) : isInstallable ? (
                  <button
                    onClick={async () => {
                      const ok = await install();
                      if (ok) setShowModal(false);
                    }}
                    className="w-full py-2.5 px-3 rounded-xl bg-[#29B6F6] hover:bg-sky-300 text-zinc-950 font-display font-bold text-xs border-[2.5px] border-zinc-950 shadow-[0_3px_0_#111111] active:translate-y-0.5 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Install Fullscreen App Now</span>
                  </button>
                ) : (
                  <div className="space-y-2">
                    <p className="text-xs text-zinc-700 leading-relaxed">
                      {isInIframe
                        ? 'Open DUELBOX in its own Chrome tab, then tap Chrome menu (⋮) → Install app to add it straight to your home screen.'
                        : 'Tap your browser menu (⋮) → Install app / Add to Home screen to install DUELBOX directly.'}
                    </p>
                    {isInIframe && (
                      <a
                        href={standaloneHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full py-2.5 px-3 rounded-xl bg-[#29B6F6] hover:bg-sky-300 text-zinc-950 font-display font-bold text-xs border-[2.5px] border-zinc-950 shadow-[0_3px_0_#111111] active:translate-y-0.5 flex items-center justify-center gap-1.5"
                      >
                        <ExternalLink className="w-4 h-4" />
                        <span>Open Standalone App Tab</span>
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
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
