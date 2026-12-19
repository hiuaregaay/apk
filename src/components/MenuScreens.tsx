import React, { useState } from 'react';
import {
  ArrowLeft,
  Disc3,
  Film,
  LogOut,
  Play,
  RotateCcw,
  Save,
  Settings,
  ShieldAlert,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { ENDINGS } from '../game/story/storyData';
import { UnlocksData } from '../game/storage';
import { EndingType, SaveGameData } from '../game/types';

interface MainMenuProps {
  saveData: SaveGameData | null;
  onNewGame: () => void;
  onContinue: () => void;
  onSettings: () => void;
  onExtras: () => void;
  onCredits: () => void;
  onOpenMusic: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  saveData,
  onNewGame,
  onContinue,
  onSettings,
  onExtras,
  onCredits,
  onOpenMusic,
}) => {
  const [exited, setExited] = useState(false);

  if (exited) {
    return (
      <div className="fixed inset-0 z-30 bg-zinc-950 flex flex-col items-center justify-center p-6 text-center">
        <h1 className="font-display text-5xl font-extrabold tracking-widest uppercase text-zinc-200">
          LOCKDOWN
        </h1>
        <p className="mt-3 text-sm text-zinc-400 max-w-md">
          Session terminated. Oakridge High School remains sealed under Protocol Red.
        </p>
        <button
          onClick={() => setExited(false)}
          className="mt-6 px-6 py-2.5 bg-red-600 hover:bg-red-500 text-white text-sm font-semibold rounded-md cursor-pointer"
        >
          Return to Title Screen
        </button>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-30 bg-zinc-950 flex flex-col justify-between p-6 sm:p-12 overflow-y-auto">
      {/* Subtle architectural gradient backdrop */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 72% 32%, rgba(127, 29, 29, 0.24) 0%, rgba(9, 9, 11, 0.96) 62%, #09090b 100%)',
        }}
      />

      <div className="relative z-10 flex items-center justify-between text-xs text-zinc-400">
        <span>OAKRIDGE HIGH SCHOOL · CASE FILE 1998</span>
        <button
          onClick={onOpenMusic}
          className="flex items-center gap-2 px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded text-zinc-200 cursor-pointer"
        >
          <Disc3 className="w-4 h-4 text-red-500" />
          <span>Soundtrack Deck (10 Slots)</span>
        </button>
      </div>

      <div className="relative z-10 my-auto max-w-xl py-8">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-red-500 mb-3">
          First-Person Survival Horror
        </p>
        <h1 className="font-display text-6xl sm:text-8xl font-extrabold tracking-tight uppercase text-zinc-100 leading-none">
          LOCKDOWN
        </h1>
        <p className="mt-4 text-sm sm:text-base text-zinc-400 leading-relaxed max-w-md">
          Stay late after the final bell. Watch the corridors grow dark. Survive the entity
          hunting by sound—while your soundtrack warps as it draws near.
        </p>

        <div className="mt-8 flex flex-col gap-2.5 max-w-xs">
          {saveData && (
            <button
              onClick={onContinue}
              className="w-full px-5 py-3 bg-red-600 hover:bg-red-500 text-white rounded-md font-semibold text-sm flex items-center justify-between transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <Play className="w-4 h-4" />
                <span>Continue</span>
              </span>
              <span className="text-xs font-mono text-red-100">CH {saveData.chapter}</span>
            </button>
          )}

          <button
            onClick={onNewGame}
            className={`w-full px-5 py-3 rounded-md font-semibold text-sm flex items-center gap-2.5 transition-colors cursor-pointer ${
              saveData
                ? 'bg-zinc-900 hover:bg-zinc-800 text-zinc-100 border border-zinc-700'
                : 'bg-red-600 hover:bg-red-500 text-white'
            }`}
          >
            <Play className="w-4 h-4" />
            <span>New Game</span>
          </button>

          <button
            onClick={onSettings}
            className="w-full px-5 py-2.5 bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 rounded-md text-sm font-medium flex items-center gap-2.5 cursor-pointer"
          >
            <Settings className="w-4 h-4 text-zinc-400" />
            <span>Settings</span>
          </button>

          <button
            onClick={onExtras}
            className="w-full px-5 py-2.5 bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 rounded-md text-sm font-medium flex items-center gap-2.5 cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-zinc-400" />
            <span>Extras & Soundtrack</span>
          </button>

          <button
            onClick={onCredits}
            className="w-full px-5 py-2.5 bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 rounded-md text-sm font-medium flex items-center gap-2.5 cursor-pointer"
          >
            <Film className="w-4 h-4 text-zinc-400" />
            <span>Credits</span>
          </button>

          <button
            onClick={() => setExited(true)}
            className="w-full px-5 py-2.5 bg-zinc-950 hover:bg-zinc-900 border border-zinc-800/80 text-zinc-400 hover:text-zinc-200 rounded-md text-sm font-medium flex items-center gap-2.5 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Exit</span>
          </button>
        </div>
      </div>

      <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 text-xs text-zinc-500 border-t border-zinc-900 pt-4">
        <span>Desktop: WASD + Mouse + Shift + C + F + E</span>
        <span>Mobile: Virtual Joystick + Touch Look + Action Pads</span>
      </div>
    </div>
  );
};

interface PauseMenuProps {
  onResume: () => void;
  onSave: () => void;
  onOpenMusic: () => void;
  onSettings: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
  savedToast: boolean;
}

export const PauseMenu: React.FC<PauseMenuProps> = ({
  onResume,
  onSave,
  onOpenMusic,
  onSettings,
  onRestart,
  onMainMenu,
  savedToast,
}) => (
  <div className="fixed inset-0 z-40 bg-black/80 flex items-center justify-center p-4">
    <div className="w-full max-w-sm bg-zinc-950 border border-zinc-800 rounded-lg p-6 shadow-2xl">
      <h2 className="font-display text-3xl font-bold uppercase tracking-wide text-zinc-100">
        Paused
      </h2>
      <p className="text-xs text-zinc-400 mt-1">
        {savedToast ? 'Progress saved to local storage.' : 'Oakridge High · Game Suspended'}
      </p>

      <div className="mt-6 flex flex-col gap-2.5">
        <button
          onClick={onResume}
          className="w-full py-2.5 px-4 bg-red-600 hover:bg-red-500 text-white text-sm font-semibold rounded-md flex items-center justify-center gap-2 cursor-pointer"
        >
          <Play className="w-4 h-4" />
          <span>Resume</span>
        </button>
        <button
          onClick={onSave}
          className="w-full py-2.5 px-4 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-100 text-sm font-medium rounded-md flex items-center justify-center gap-2 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>Save Progress</span>
        </button>
        <button
          onClick={onOpenMusic}
          className="w-full py-2.5 px-4 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-100 text-sm font-medium rounded-md flex items-center justify-center gap-2 cursor-pointer"
        >
          <Disc3 className="w-4 h-4 text-red-400" />
          <span>Music Deck (10 Slots)</span>
        </button>
        <button
          onClick={onSettings}
          className="w-full py-2.5 px-4 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-100 text-sm font-medium rounded-md flex items-center justify-center gap-2 cursor-pointer"
        >
          <Settings className="w-4 h-4" />
          <span>Settings</span>
        </button>
        <button
          onClick={onRestart}
          className="w-full py-2.5 px-4 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 text-sm font-medium rounded-md flex items-center justify-center gap-2 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Restart Game</span>
        </button>
        <button
          onClick={onMainMenu}
          className="w-full py-2.5 px-4 bg-zinc-950 hover:bg-zinc-900 border border-zinc-800 text-zinc-400 text-sm font-medium rounded-md cursor-pointer"
        >
          Return to Main Menu
        </button>
      </div>
    </div>
  </div>
);

interface GameOverScreenProps {
  reason: string;
  hasSave: boolean;
  onContinueSave: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
}

export const GameOverScreen: React.FC<GameOverScreenProps> = ({
  reason,
  hasSave,
  onContinueSave,
  onRestart,
  onMainMenu,
}) => (
  <div className="fixed inset-0 z-50 bg-black flex items-center justify-center p-6 text-center">
    <div className="max-w-md w-full space-y-5">
      <ShieldAlert className="w-12 h-12 text-red-600 mx-auto" />
      <h1 className="font-display text-6xl font-extrabold uppercase tracking-wider text-red-500">
        YOU DIED
      </h1>
      <p className="text-sm text-zinc-400">{reason}</p>

      <div className="pt-4 flex flex-col gap-2.5 max-w-xs mx-auto">
        {hasSave && (
          <button
            onClick={onContinueSave}
            className="w-full py-3 bg-red-600 hover:bg-red-500 text-white text-sm font-semibold rounded-md cursor-pointer"
          >
            Load Last Save
          </button>
        )}
        <button
          onClick={onRestart}
          className="w-full py-3 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-100 text-sm font-semibold rounded-md cursor-pointer"
        >
          Restart From Beginning
        </button>
        <button
          onClick={onMainMenu}
          className="w-full py-2.5 text-zinc-400 hover:text-zinc-200 text-sm cursor-pointer"
        >
          Main Menu
        </button>
      </div>
    </div>
  </div>
);

interface EndingScreenProps {
  ending: EndingType;
  tapes: number;
  playTimeSeconds: number;
  onPlayAgain: () => void;
  onMainMenu: () => void;
}

export const EndingScreen: React.FC<EndingScreenProps> = ({
  ending,
  tapes,
  playTimeSeconds,
  onPlayAgain,
  onMainMenu,
}) => {
  const data = ENDINGS[ending];
  const mins = Math.floor(playTimeSeconds / 60);
  const secs = Math.floor(playTimeSeconds % 60);

  return (
    <div className="fixed inset-0 z-50 bg-zinc-950 flex items-center justify-center p-6 overflow-y-auto">
      <div className="max-w-xl w-full bg-zinc-900/60 border border-zinc-800 rounded-lg p-8 space-y-5">
        <div className="flex items-center gap-3 text-amber-400 text-xs font-mono uppercase tracking-widest">
          <Trophy className="w-4 h-4" />
          <span>{data.subtitle}</span>
        </div>
        <h1 className="font-display text-4xl sm:text-5xl font-extrabold uppercase text-zinc-100">
          {data.title}
        </h1>
        <div className="space-y-3 text-sm sm:text-base text-zinc-300 leading-relaxed">
          {data.paragraphs.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>

        <div className="pt-4 border-t border-zinc-800 flex flex-wrap items-center justify-between gap-4 text-xs font-mono tabular-nums text-zinc-400">
          <span>
            Survival Time: {mins}m {String(secs).padStart(2, '0')}s
          </span>
          <span>Incident Tapes: {tapes}/4</span>
        </div>

        <div className="pt-2 flex flex-wrap gap-3">
          <button
            onClick={onPlayAgain}
            className="px-5 py-2.5 bg-red-600 hover:bg-red-500 text-white text-sm font-semibold rounded-md cursor-pointer"
          >
            Play Again
          </button>
          <button
            onClick={onMainMenu}
            className="px-5 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-sm font-semibold rounded-md cursor-pointer"
          >
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
};

export const ExtrasScreen: React.FC<{
  unlocks: UnlocksData;
  onOpenMusic: () => void;
  onBack: () => void;
}> = ({ unlocks, onOpenMusic, onBack }) => (
  <div className="fixed inset-0 z-40 bg-zinc-950 p-6 sm:p-12 overflow-y-auto">
    <div className="max-w-2xl mx-auto space-y-8">
      <button
        onClick={onBack}
        className="flex items-center gap-2 text-sm text-zinc-400 hover:text-zinc-100 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Menu</span>
      </button>

      <div>
        <h2 className="font-display text-4xl font-bold uppercase text-zinc-100">
          Extras & Case Archive
        </h2>
        <p className="text-sm text-zinc-400 mt-1">
          Soundtrack player, unlocked endings, and survival tips for Oakridge High.
        </p>
      </div>

      <div className="p-5 bg-zinc-900/70 border border-zinc-800 rounded-lg flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold text-zinc-100">10-Slot Dynamic Soundtrack</h3>
          <p className="text-xs text-zinc-400 mt-0.5">
            Listen to all 10 tracks including Midnight Sun — Zara Larsson, Weezer, Taylor Swift, Sabrina Carpenter, or import your own MP3s.
          </p>
        </div>
        <button
          onClick={onOpenMusic}
          className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white text-sm font-semibold rounded-md cursor-pointer"
        >
          Open Music Deck
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="p-5 bg-zinc-900/50 border border-zinc-800 rounded-lg">
          <div className="text-xs font-mono text-zinc-400 uppercase">Endings Discovered</div>
          <div className="mt-2 text-2xl font-display font-bold text-zinc-100">
            {unlocks.endingsReached.length} / 2
          </div>
          <div className="mt-2 text-xs text-zinc-400 space-y-1">
            <div>Ending A: {unlocks.endingsReached.includes('escape') ? 'Unlocked' : 'Locked'}</div>
            <div>
              Ending B (Secret):{' '}
              {unlocks.endingsReached.includes('containment') ? 'Unlocked' : 'Locked'}
            </div>
          </div>
        </div>

        <div className="p-5 bg-zinc-900/50 border border-zinc-800 rounded-lg">
          <div className="text-xs font-mono text-zinc-400 uppercase">Incident Tapes Record</div>
          <div className="mt-2 text-2xl font-display font-bold text-zinc-100">
            {unlocks.tapesFoundEver} / 4 Tapes
          </div>
          <p className="mt-2 text-xs text-zinc-400">
            Best Run:{' '}
            {unlocks.bestEscapeTimeSeconds !== null
              ? `${Math.floor(unlocks.bestEscapeTimeSeconds / 60)}m ${Math.floor(unlocks.bestEscapeTimeSeconds % 60)}s`
              : 'Not completed yet'}
          </p>
        </div>
      </div>

      <div className="p-5 bg-zinc-900/40 border border-zinc-800 rounded-lg space-y-2 text-xs text-zinc-300 leading-relaxed">
        <h3 className="text-sm font-semibold text-zinc-100">Survival Field Notes</h3>
        <p>1. Subject-09 reacts strongly to sprinting footsteps, slamming doors, and active flashlight beams.</p>
        <p>2. Hide inside hallway Lockers, the Science Lab Closet, Bathroom Stall #2, or the Boiler Cabinet—turn off your flashlight while hidden.</p>
        <p>3. Listen to your music: tape wobble, pitch drops, and static interference warn you before the creature turns the corner.</p>
      </div>
    </div>
  </div>
);

export const CreditsScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => (
  <div className="fixed inset-0 z-40 bg-zinc-950 p-6 sm:p-12 overflow-y-auto">
    <div className="max-w-xl mx-auto space-y-8">
      <button
        onClick={onBack}
        className="flex items-center gap-2 text-sm text-zinc-400 hover:text-zinc-100 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Menu</span>
      </button>

      <div>
        <h1 className="font-display text-5xl font-extrabold uppercase text-zinc-100">LOCKDOWN</h1>
        <p className="text-sm text-zinc-400 mt-1">Complete Original 3D Survival Horror Experience</p>
      </div>

      <div className="space-y-4 text-sm text-zinc-300 border-t border-zinc-800 pt-6">
        <div className="flex justify-between">
          <span className="text-zinc-500">3D Engine & Rendering</span>
          <span>Three.js WebGL PBR Pipeline</span>
        </div>
        <div className="flex justify-between">
          <span className="text-zinc-500">Audio & Proximity DSP</span>
          <span>Web Audio API + Real-Time WaveShaper</span>
        </div>
        <div className="flex justify-between">
          <span className="text-zinc-500">Featured Soundtrack Inspiration</span>
          <span>Zara Larsson, Weezer, Taylor Swift, Sabrina Carpenter</span>
        </div>
        <div className="flex justify-between">
          <span className="text-zinc-500">AI & Pathfinding</span>
          <span>Waypoint Graph + Line-of-Sight & Acoustic Sensing</span>
        </div>
      </div>
    </div>
  </div>
);
