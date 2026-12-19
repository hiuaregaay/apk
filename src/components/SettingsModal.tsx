import React, { useState } from 'react';
import { Maximize, RotateCcw, Sliders, X } from 'lucide-react';
import { DEFAULT_KEY_BINDINGS, DEFAULT_SETTINGS } from '../game/storage';
import { GameSettings, GraphicsQuality, KeyBindings } from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  onSave: (next: GameSettings) => void;
  onClose: () => void;
}

const BINDING_LABELS: { key: keyof KeyBindings; label: string }[] = [
  { key: 'forward', label: 'Move Forward' },
  { key: 'backward', label: 'Move Backward' },
  { key: 'left', label: 'Strafe Left' },
  { key: 'right', label: 'Strafe Right' },
  { key: 'sprint', label: 'Sprint' },
  { key: 'crouch', label: 'Crouch / Stealth' },
  { key: 'jump', label: 'Jump' },
  { key: 'flashlight', label: 'Flashlight' },
  { key: 'interact', label: 'Interact / Hide' },
  { key: 'inventory', label: 'Inventory' },
  { key: 'music', label: 'Music Deck' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({ settings, onSave, onClose }) => {
  const [draft, setDraft] = useState<GameSettings>({
    ...settings,
    keyBindings: { ...settings.keyBindings },
  });
  const [rebinding, setRebinding] = useState<keyof KeyBindings | null>(null);

  const update = (patch: Partial<GameSettings>) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    onSave(next);
  };

  const handleKeyCapture = (e: React.KeyboardEvent) => {
    if (!rebinding) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.code === 'Escape') {
      setRebinding(null);
      return;
    }
    const nextBindings = { ...draft.keyBindings, [rebinding]: e.code };
    setRebinding(null);
    update({ keyBindings: nextBindings });
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen().catch(() => undefined);
    } else {
      void document.exitFullscreen().catch(() => undefined);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
      onKeyDown={handleKeyCapture}
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-zinc-950 border border-zinc-800 rounded-lg shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800">
          <div className="flex items-center gap-3">
            <Sliders className="w-5 h-5 text-red-500" />
            <h2 className="font-display text-2xl font-bold tracking-wide uppercase text-zinc-100">
              Settings & Controls
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-zinc-400 hover:text-zinc-100 border border-zinc-800 rounded-md cursor-pointer"
            aria-label="Close Settings"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6 text-sm">
          {/* Graphics & Display */}
          <section className="space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Display & Graphics
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="text-zinc-300 mb-2">Graphics Quality</div>
                <div className="grid grid-cols-3 gap-1 p-1 bg-zinc-900 border border-zinc-800 rounded-md">
                  {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                    <button
                      key={q}
                      onClick={() => update({ graphicsQuality: q })}
                      className={`py-1.5 text-xs font-medium capitalize rounded transition-colors cursor-pointer ${
                        draft.graphicsQuality === q
                          ? 'bg-red-600 text-white'
                          : 'text-zinc-400 hover:text-zinc-100'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-zinc-300 mb-2">Fullscreen Mode</div>
                <button
                  onClick={toggleFullscreen}
                  className="w-full py-2 px-4 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 rounded-md text-zinc-100 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Maximize className="w-4 h-4" />
                  <span>Toggle Fullscreen</span>
                </button>
              </div>
            </div>

            <label className="flex items-center justify-between gap-4">
              <span className="w-36 text-zinc-300">Brightness</span>
              <input
                type="range"
                min={0.6}
                max={1.6}
                step={0.05}
                value={draft.brightness}
                onChange={(e) => update({ brightness: parseFloat(e.target.value) })}
                className="flex-1 accent-red-500"
              />
              <span className="w-12 text-right font-mono tabular-nums text-zinc-400">
                {Math.round(draft.brightness * 100)}%
              </span>
            </label>

            <label className="flex items-center justify-between gap-4">
              <span className="w-36 text-zinc-300">Field of View</span>
              <input
                type="range"
                min={60}
                max={95}
                step={1}
                value={draft.fov}
                onChange={(e) => update({ fov: parseInt(e.target.value, 10) })}
                className="flex-1 accent-red-500"
              />
              <span className="w-12 text-right font-mono tabular-nums text-zinc-400">
                {draft.fov}°
              </span>
            </label>
          </section>

          {/* Audio */}
          <section className="space-y-3 pt-4 border-t border-zinc-800">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Audio Levels
            </h3>
            {(
              [
                ['masterVolume', 'Master Volume'],
                ['musicVolume', 'Music Volume'],
                ['sfxVolume', 'SFX Volume'],
              ] as const
            ).map(([field, label]) => (
              <label key={field} className="flex items-center justify-between gap-4">
                <span className="w-36 text-zinc-300">{label}</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={draft[field]}
                  onChange={(e) => update({ [field]: parseFloat(e.target.value) })}
                  className="flex-1 accent-red-500"
                />
                <span className="w-12 text-right font-mono tabular-nums text-zinc-400">
                  {Math.round(draft[field] * 100)}%
                </span>
              </label>
            ))}
          </section>

          {/* Camera & Mobile Controls */}
          <section className="space-y-4 pt-4 border-t border-zinc-800">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Camera & Touch Controls
            </h3>
            <label className="flex items-center justify-between gap-4">
              <span className="w-36 text-zinc-300">Look Sensitivity</span>
              <input
                type="range"
                min={0.2}
                max={2.5}
                step={0.05}
                value={draft.sensitivity}
                onChange={(e) => update({ sensitivity: parseFloat(e.target.value) })}
                className="flex-1 accent-red-500"
              />
              <span className="w-12 text-right font-mono tabular-nums text-zinc-400">
                {draft.sensitivity.toFixed(2)}x
              </span>
            </label>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <label className="flex items-center gap-2.5 cursor-pointer text-zinc-300">
                <input
                  type="checkbox"
                  checked={draft.invertY}
                  onChange={(e) => update({ invertY: e.target.checked })}
                  className="w-4 h-4 accent-red-500"
                />
                <span>Invert Look Y-Axis</span>
              </label>

              <div className="flex items-center gap-2">
                <span className="text-zinc-300 text-xs">Touch Overlay:</span>
                <div className="flex p-1 bg-zinc-900 border border-zinc-800 rounded-md">
                  {(['auto', 'always', 'off'] as const).map((m) => (
                    <button
                      key={m}
                      onClick={() => update({ showTouchControls: m })}
                      className={`px-2.5 py-1 text-xs capitalize rounded cursor-pointer ${
                        draft.showTouchControls === m
                          ? 'bg-red-600 text-white'
                          : 'text-zinc-400 hover:text-zinc-100'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Key Bindings */}
          <section className="space-y-3 pt-4 border-t border-zinc-800">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Keyboard Customization
              </h3>
              <button
                onClick={() => update({ keyBindings: { ...DEFAULT_KEY_BINDINGS } })}
                className="text-xs text-zinc-400 hover:text-zinc-100 flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Keys</span>
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {BINDING_LABELS.map(({ key, label }) => {
                const listening = rebinding === key;
                return (
                  <div
                    key={key}
                    className="flex items-center justify-between px-3 py-2 bg-zinc-900/70 border border-zinc-800 rounded"
                  >
                    <span className="text-zinc-300 text-xs">{label}</span>
                    <button
                      onClick={() => setRebinding(key)}
                      className={`px-2.5 py-1 text-xs font-mono rounded border cursor-pointer ${
                        listening
                          ? 'bg-red-600 border-red-400 text-white'
                          : 'bg-zinc-950 border-zinc-700 text-zinc-200 hover:border-zinc-500'
                      }`}
                    >
                      {listening ? 'Press key...' : draft.keyBindings[key]}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        <div className="px-6 py-3 border-t border-zinc-800 bg-zinc-900/40 flex items-center justify-between">
          <button
            onClick={() => {
              const reset = { ...DEFAULT_SETTINGS, keyBindings: { ...DEFAULT_KEY_BINDINGS } };
              setDraft(reset);
              onSave(reset);
            }}
            className="text-xs text-zinc-400 hover:text-zinc-100 cursor-pointer"
          >
            Restore All Defaults
          </button>
          <button
            onClick={onClose}
            className="px-5 py-2 bg-red-600 hover:bg-red-500 text-white text-sm font-semibold rounded-md cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
