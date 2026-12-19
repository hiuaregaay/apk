import React, { useEffect, useRef, useState } from 'react';
import { Disc3, Pause, Play, RotateCcw, Upload, Volume2, VolumeX, X } from 'lucide-react';
import { AudioEngine } from '../game/audio/AudioEngine';
import { GameSettings } from '../game/types';

interface MusicDeckModalProps {
  audio: AudioEngine;
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
  onClose: () => void;
}

export const MusicDeckModal: React.FC<MusicDeckModalProps> = ({
  audio,
  settings,
  onUpdateSettings,
  onClose,
}) => {
  const [, setTick] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pendingSlotRef = useRef<number>(0);

  useEffect(() => {
    return audio.subscribe(() => setTick((t) => t + 1));
  }, [audio]);

  const slots = audio.getSlots();
  const activeIdx = audio.getActiveSlotIndex();
  const activeSlot = audio.getActiveSlot();
  const isPlaying = audio.isMusicPlaying();
  const isMuted = audio.isMusicMuted();
  const distortion = audio.getDistortionLevel();

  const handleImportClick = (idx: number) => {
    pendingSlotRef.current = idx;
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      audio.importTrackToSlot(pendingSlotRef.current, file);
    }
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col bg-zinc-950 border border-zinc-800 rounded-lg shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-zinc-800">
          <div className="flex items-center gap-3 min-w-0">
            <Disc3 className="w-5 h-5 text-red-500 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-2xl font-bold tracking-wide text-zinc-100 uppercase truncate">
                Dynamic Soundtrack · 10 Slots
              </h2>
              <p className="text-xs text-zinc-400 truncate">
                Proximity distortion reacts live to monster distance · Import local MP3s into any slot
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-zinc-400 hover:text-zinc-100 border border-zinc-800 rounded-md transition-colors cursor-pointer"
            aria-label="Close Music Deck"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Now Playing & Volume Controls */}
        <div className="px-6 py-4 bg-zinc-900/70 border-b border-zinc-800 grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => audio.togglePlayPause()}
              className="w-11 h-11 rounded-md bg-red-600 hover:bg-red-500 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              aria-label={isPlaying ? 'Pause music' : 'Play music'}
            >
              {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
            </button>
            <button
              onClick={() => audio.toggleMute()}
              className={`w-11 h-11 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                isMuted
                  ? 'border-red-500/60 bg-red-950/40 text-red-400'
                  : 'border-zinc-700 bg-zinc-900 text-zinc-200 hover:bg-zinc-800'
              }`}
              aria-label={isMuted ? 'Unmute music' : 'Mute music'}
            >
              {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
            </button>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-zinc-100 truncate">{activeSlot.title}</div>
              <div className="text-xs text-zinc-400 truncate">
                {activeSlot.artist} · {activeSlot.styleTag}
              </div>
              <div className="mt-1 flex items-center gap-2 text-xs font-mono tabular-nums text-zinc-400">
                <span>Proximity Distortion:</span>
                <span className={distortion > 0.45 ? 'text-red-400 font-semibold' : 'text-zinc-300'}>
                  {Math.round(distortion * 100)}%
                </span>
              </div>
            </div>
          </div>

          {/* Individual Volume Sliders */}
          <div className="space-y-2 text-xs">
            <label className="flex items-center justify-between gap-3 text-zinc-300">
              <span className="w-20 shrink-0">Music Vol</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={settings.musicVolume}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, musicVolume: parseFloat(e.target.value) })
                }
                className="flex-1 accent-red-500"
              />
              <span className="w-10 text-right font-mono tabular-nums">
                {Math.round(settings.musicVolume * 100)}%
              </span>
            </label>
            <label className="flex items-center justify-between gap-3 text-zinc-300">
              <span className="w-20 shrink-0">SFX Vol</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={settings.sfxVolume}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, sfxVolume: parseFloat(e.target.value) })
                }
                className="flex-1 accent-red-500"
              />
              <span className="w-10 text-right font-mono tabular-nums">
                {Math.round(settings.sfxVolume * 100)}%
              </span>
            </label>
          </div>
        </div>

        {/* 10 Track Slots */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {slots.map((slot, idx) => {
            const active = idx === activeIdx;
            return (
              <div
                key={slot.id}
                className={`flex items-center justify-between gap-3 px-4 py-3 rounded-md border transition-colors ${
                  active
                    ? 'bg-zinc-900 border-red-500/70'
                    : 'bg-zinc-950 border-zinc-800/80 hover:border-zinc-700'
                }`}
              >
                <button
                  onClick={() => audio.selectSlot(idx)}
                  className="flex-1 flex items-center gap-3 text-left min-w-0 cursor-pointer"
                >
                  <span className="w-7 text-xs font-mono tabular-nums text-zinc-500 shrink-0">
                    {String(idx + 1).padStart(2, '0')}.
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`text-sm font-semibold truncate ${active ? 'text-red-400' : 'text-zinc-100'}`}>
                        {slot.title}
                      </span>
                      {slot.isFeatured && (
                        <span className="text-[11px] font-medium text-amber-400 shrink-0">
                          · Featured
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-zinc-400 truncate">
                      {slot.artist} · {slot.styleTag} · {slot.bpm} BPM
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  {slot.customUrl && (
                    <button
                      onClick={() => audio.clearCustomTrack(idx)}
                      className="px-2.5 py-1.5 text-xs text-zinc-300 hover:text-white border border-zinc-700 rounded flex items-center gap-1 cursor-pointer"
                      title="Restore built-in synth track"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Reset</span>
                    </button>
                  )}
                  <button
                    onClick={() => handleImportClick(idx)}
                    className="px-3 py-1.5 text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-zinc-700 rounded flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Import MP3</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*"
          className="hidden"
          onChange={handleFileChange}
        />
      </div>
    </div>
  );
};
