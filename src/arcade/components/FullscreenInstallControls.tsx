import React, { useState } from 'react';
import { Download, ExternalLink, Github, Maximize2, Minimize2, Smartphone, X } from 'lucide-react';
import { useFullscreen, useOnlineStatus, usePWAInstall } from '../hooks/useFullscreenAndPWA';

const DEFAULT_GITHUB_REPO = 'hiuaregaay/apk';
const REPO_STORAGE_KEY = 'clashpop_github_repo';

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
        compact ? 'w-10 h-10 sm:w-11 sm:h-11 rounded-[14px]' : 'w-10 h-10 short-landscape:w-9 short-landscape:h-9 rounded-xl'
      } bg-white hover:bg-[#FFEAD1] text-[#1E202B] border-[2.5px] border-[#1E202B] shadow-[0_3px_0_#1E202B] active:translate-y-0.5 flex items-center justify-center cursor-pointer transition-transform shrink-0`}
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
  const directApkUrl = `https://github.com/${repoSlug}/releases/latest/download/CLASHPOP-fullscreen.apk`;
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
        className="px-3 h-10 short-landscape:h-9 short-landscape:px-2.5 rounded-xl bg-[#10B981] hover:brightness-105 text-white border-[2.5px] border-[#1E202B] shadow-[0_3px_0_#1E202B] active:translate-y-0.5 flex items-center gap-1.5 font-display font-bold text-xs cursor-pointer transition-transform shrink-0 whitespace-nowrap"
        title="Install App or Download Android APK"
        aria-label="Install App or Download Android APK"
      >
        <Download className="w-4 h-4" />
        <span className="hidden sm:inline">{isInstallable ? 'Install App' : 'Get APK'}</span>
      </button>

      {showModal && (
        <div
          className="fixed inset-0 z-[95] bg-[#14151F]/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowModal(false)}
        >
          <div
            className="w-full max-w-md bg-[#FFF9F0] text-[#1E202B] border-[4px] border-[#1E202B] rounded-3xl overflow-hidden shadow-[0_10px_0_#1E202B] animate-pop-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-[#5B4BFF] text-white border-b-[3px] border-[#1E202B] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5" />
                <h3 className="font-display font-bold text-lg">Install CLASHPOP or Get APK</h3>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="p-1.5 bg-white text-[#1E202B] hover:bg-[#FFEAD1] border-2 border-[#1E202B] rounded-lg cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-sm text-[#2D2A3E]">
              <div className="rounded-2xl bg-white border-[2.5px] border-[#1E202B] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display font-bold text-base flex items-center gap-1.5">
                    <Github className="w-4 h-4" />
                    Direct Android APK (GitHub)
                  </span>
                </div>
                <p className="text-xs text-[#5E5975] leading-relaxed">
                  Push your changes to GitHub and wait ~2 minutes for the build to finish, then download{' '}
                  <code className="px-1 py-0.5 bg-[#FFEAD1] rounded">CLASHPOP-fullscreen.apk</code> as a standalone app:
                </p>

                <label className="block">
                  <span className="text-[11px] font-mono font-bold text-[#5E5975] uppercase">
                    GitHub Repository (owner/repo)
                  </span>
                  <input
                    type="text"
                    value={repoInput}
                    onChange={(e) => handleRepoChange(e.target.value)}
                    placeholder={DEFAULT_GITHUB_REPO}
                    className="mt-1 w-full px-3 py-1.5 rounded-xl bg-[#FFF9F0] border-2 border-[#1E202B] font-mono text-xs text-[#1E202B] focus:outline-none focus:ring-2 focus:ring-[#5B4BFF]"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
                  <a
                    href={directApkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2.5 px-3 rounded-xl bg-[#FFB800] hover:brightness-105 text-[#1E202B] font-display font-bold text-xs border-[2.5px] border-[#1E202B] shadow-[0_3px_0_#1E202B] active:translate-y-0.5 flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-4 h-4 shrink-0" />
                    <span>Download .APK</span>
                  </a>
                  <a
                    href={actionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2.5 px-3 rounded-xl bg-[#FFF9F0] hover:bg-[#FFEAD1] text-[#1E202B] font-display font-bold text-xs border-[2.5px] border-[#1E202B] shadow-[0_3px_0_#1E202B] active:translate-y-0.5 flex items-center justify-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    <span>GitHub Actions</span>
                  </a>
                </div>
              </div>

              <div className="rounded-2xl bg-[#FFF3DF] border-[2.5px] border-[#1E202B] p-3.5 space-y-2">
                <div className="font-display font-bold text-base flex items-center gap-1.5">
                  <Smartphone className="w-4 h-4 text-[#FF5A36]" />
                  <span>Direct Install from Browser (No APK Wait)</span>
                </div>
                {isIOS ? (
                  <p className="text-xs text-[#3E3B52] leading-relaxed">
                    In Safari, tap <strong>Share</strong> → <strong>Add to Home Screen</strong> to launch CLASHPOP in fullscreen offline mode.
                  </p>
                ) : isInstallable ? (
                  <button
                    onClick={async () => {
                      const ok = await install();
                      if (ok) setShowModal(false);
                    }}
                    className="w-full py-2.5 px-3 rounded-xl bg-[#10B981] hover:brightness-105 text-white font-display font-bold text-xs border-[2.5px] border-[#1E202B] shadow-[0_3px_0_#1E202B] active:translate-y-0.5 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Install Fullscreen App Now</span>
                  </button>
                ) : (
                  <div className="space-y-2">
                    <p className="text-xs text-[#3E3B52] leading-relaxed">
                      {isInIframe
                        ? 'Open CLASHPOP in its own Chrome tab, then tap Chrome menu (⋮) → Install app to add it straight to your home screen.'
                        : 'Tap your browser menu (⋮) → Install app / Add to Home screen to install CLASHPOP directly.'}
                    </p>
                    {isInIframe && (
                      <a
                        href={standaloneHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full py-2.5 px-3 rounded-xl bg-[#5B4BFF] hover:brightness-110 text-white font-display font-bold text-xs border-[2.5px] border-[#1E202B] shadow-[0_3px_0_#1E202B] active:translate-y-0.5 flex items-center justify-center gap-1.5"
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
    <div className="fixed bottom-3 left-3 z-[80] flex items-center gap-2 rounded-xl bg-[#FFB800] text-[#1E202B] border-[2.5px] border-[#1E202B] px-3 py-1.5 text-xs font-display font-bold shadow-[0_3px_0_#1E202B]">
      <span className="h-2 w-2 rounded-full bg-[#1E202B]" />
      Offline Mode — Ready to Play
    </div>
  );
};
