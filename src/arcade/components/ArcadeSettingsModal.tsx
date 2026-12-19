import React from 'react';
import { Sliders, X } from 'lucide-react';
import { DEFAULT_ARCADE_SETTINGS } from '../storage';
import { ArcadeSettings, ControlSize, GraphicsQuality } from '../types';

interface ArcadeSettingsModalProps {
  settings: ArcadeSettings;
  onUpdate: (next: ArcadeSettings) => void;
  onClose: () => void;
}

export const ArcadeSettingsModal: React.FC<ArcadeSettingsModalProps> = ({
  settings,
  onUpdate,
  onClose,
}) => {
  const update = (patch: Partial<ArcadeSettings>) => {
    onUpdate({ ...settings, ...patch });
  };

  return (
    <div className="fixed inset-0 z-50 bg-zinc-950/60 flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white border-[3px] border-zinc-900 rounded-3xl shadow-[0_8px_0_#18181b] overflow-hidden max-h-[92vh] flex flex-col text-zinc-900">
        <div className="flex items-center justify-between px-6 py-4 bg-[#F6F2E9] border-b-2 border-zinc-900 shrink-0">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-5 h-5 text-sky-600" />
            <h2 className="font-display text-2xl font-bold text-zinc-900">
              Arcade & Control Settings
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-zinc-700 hover:text-zinc-950 bg-white border-2 border-zinc-900 rounded-xl cursor-pointer"
            aria-label="Close Settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5 text-sm overflow-y-auto">
          <div className="space-y-3 pb-4 border-b border-zinc-900/15">
            <div className="text-xs font-mono font-bold text-amber-700">
              Mobile Performance & Visual Detail
            </div>
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-zinc-900 font-semibold">Graphics Quality</div>
                <div className="text-xs text-zinc-500">
                  Low saves battery; High renders full retina resolution & particles
                </div>
              </div>
              <div className="flex p-1 bg-[#F6F2E9] border-2 border-zinc-900 rounded-xl shrink-0">
                {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                  <button
                    key={q}
                    onClick={() => update({ graphicsQuality: q })}
                    className={`px-3 py-1 text-xs capitalize rounded-lg cursor-pointer ${
                      settings.graphicsQuality === q
                        ? 'bg-zinc-900 text-white font-bold'
                        : 'text-zinc-600 hover:text-zinc-950'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-3.5">
            <div className="text-xs font-mono font-bold text-sky-700">
              Controls & Face-to-Face Orientation
            </div>

            <div className="p-3 rounded-2xl bg-[#F6F2E9] border-2 border-zinc-900/20 text-xs text-zinc-700 leading-relaxed">
              <strong className="text-zinc-950">2-Player Duels</strong> use bespoke touch controls
              (drag paddles, tap rope, tap board squares).{' '}
              <strong className="text-zinc-950">3–4 Player Party Games</strong> use a single
              one-hand joystick with automatic contextual actions.
            </div>

            <label className="flex items-center justify-between gap-4">
              <span className="w-36 text-zinc-800 font-medium">3P/4P Stick Sensitivity</span>
              <input
                type="range"
                min={0.7}
                max={1.6}
                step={0.05}
                value={settings.joystickSensitivity}
                onChange={(e) => update({ joystickSensitivity: parseFloat(e.target.value) })}
                className="flex-1 accent-sky-500"
              />
              <span className="w-12 text-right font-mono tabular-nums text-zinc-600">
                {Math.round(settings.joystickSensitivity * 100)}%
              </span>
            </label>

            <div className="flex items-center justify-between gap-3">
              <span className="text-zinc-800 font-medium">3P/4P Joystick Size</span>
              <div className="flex p-1 bg-[#F6F2E9] border-2 border-zinc-900 rounded-xl">
                {(['compact', 'medium', 'large'] as ControlSize[]).map((sz) => (
                  <button
                    key={sz}
                    onClick={() => update({ joystickSize: sz })}
                    className={`px-3 py-1 text-xs capitalize rounded-lg cursor-pointer ${
                      settings.joystickSize === sz
                        ? 'bg-zinc-900 text-white font-bold'
                        : 'text-zinc-600 hover:text-zinc-950'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <span className="text-zinc-800 font-medium">Touchscreen Joysticks</span>
              <div className="flex p-1 bg-[#F6F2E9] border-2 border-zinc-900 rounded-xl">
                {(['auto', 'always', 'off'] as const).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => update({ showTouchControls: mode })}
                    className={`px-3 py-1 text-xs capitalize rounded-lg cursor-pointer ${
                      settings.showTouchControls === mode
                        ? 'bg-zinc-900 text-white font-bold'
                        : 'text-zinc-600 hover:text-zinc-950'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <div>
                <div className="text-zinc-900 font-medium">Opposite-Side Tabletop Mode (180°)</div>
                <div className="text-xs text-zinc-500">
                  Orients top-edge player controls toward the opposite side of the device
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.tabletopFlipTopPlayers}
                onChange={(e) => update({ tabletopFlipTopPlayers: e.target.checked })}
                className="w-4 h-4 accent-sky-500 shrink-0"
              />
            </label>
          </div>

          <div className="pt-3 border-t border-zinc-900/15 space-y-3">
            <div className="text-xs font-mono font-bold text-zinc-500">Audio & Display</div>

            {(
              [
                ['masterVolume', 'Master Volume'],
                ['musicVolume', 'Arcade Music'],
                ['sfxVolume', 'Sound Effects'],
              ] as const
            ).map(([field, label]) => (
              <label key={field} className="flex items-center justify-between gap-4">
                <span className="w-32 text-zinc-800 font-medium">{label}</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={settings[field]}
                  onChange={(e) => update({ [field]: parseFloat(e.target.value) })}
                  className="flex-1 accent-sky-500"
                />
                <span className="w-12 text-right font-mono tabular-nums text-zinc-600">
                  {Math.round(settings[field] * 100)}%
                </span>
              </label>
            ))}

            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-zinc-900 font-medium">Mute All Audio</span>
              <input
                type="checkbox"
                checked={settings.muted}
                onChange={(e) => update({ muted: e.target.checked })}
                className="w-4 h-4 accent-sky-500"
              />
            </label>

            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-zinc-900 font-medium">Impact Screen Shake</span>
              <input
                type="checkbox"
                checked={settings.screenShake}
                onChange={(e) => update({ screenShake: e.target.checked })}
                className="w-4 h-4 accent-sky-500"
              />
            </label>
          </div>
        </div>

        <div className="px-6 py-3 bg-[#F6F2E9] border-t-2 border-zinc-900 flex items-center justify-between shrink-0">
          <button
            onClick={() => onUpdate({ ...DEFAULT_ARCADE_SETTINGS })}
            className="text-xs font-semibold text-zinc-600 hover:text-zinc-950 cursor-pointer"
          >
            Reset Defaults
          </button>
          <button
            onClick={onClose}
            className="px-5 py-2 bg-sky-400 hover:bg-sky-300 text-zinc-950 text-sm font-display font-bold rounded-xl border-2 border-zinc-900 shadow-[0_3px_0_#18181b] cursor-pointer"
          >
            Save & Close
          </button>
        </div>
      </div>
    </div>
  );
};
