import React from 'react';
import { Backpack, Flashlight, Music, Pause, Volume2, VolumeX } from 'lucide-react';
import { GameSettings, HudSnapshot } from '../game/types';
import { TouchControls } from './TouchControls';

interface GameHudProps {
  hud: HudSnapshot;
  settings: GameSettings;
  onPause: () => void;
  onOpenInventory: () => void;
  onOpenMusic: () => void;
  onToggleMute: () => void;
  onTouchMove: (x: number, y: number) => void;
  onTouchLook: (dx: number, dy: number) => void;
  onTouchSprint: (active: boolean) => void;
  onToggleCrouch: () => void;
  onToggleFlashlight: () => void;
  onInteract: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  settings,
  onPause,
  onOpenInventory,
  onOpenMusic,
  onToggleMute,
  onTouchMove,
  onTouchLook,
  onTouchSprint,
  onToggleCrouch,
  onToggleFlashlight,
  onInteract,
}) => {
  const showTouch =
    settings.showTouchControls === 'always' ||
    (settings.showTouchControls === 'auto' && hud.isTouchDevice);

  const dangerAlpha =
    hud.distortionLevel > 0.35
      ? Math.min(0.75, (hud.distortionLevel - 0.35) * 1.15)
      : hud.health < 35
        ? 0.45
        : 0;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* Subtle Horror Scanlines */}
      <div className="absolute inset-0 horror-scanlines pointer-events-none" />

      {/* Danger / Low Health Crimson Vignette */}
      {dangerAlpha > 0 && (
        <div
          className="absolute inset-0 danger-vignette pointer-events-none"
          style={{
            background: `radial-gradient(circle at center, transparent 48%, rgba(153, 27, 27, ${dangerAlpha}) 100%)`,
          }}
        />
      )}

      {/* Hiding Locker Slats Overlay */}
      {hud.isHiding && (
        <div className="absolute inset-0 pointer-events-none flex flex-col justify-between bg-black/45">
          <div className="h-14 bg-black/85 border-b border-zinc-800" />
          <div className="flex justify-between px-4 flex-1 items-center">
            <div className="w-12 h-full bg-black/75" />
            <div className="text-center bg-black/75 border border-zinc-800 px-5 py-2.5 rounded">
              <div className="text-xs uppercase tracking-widest text-zinc-400">
                Hiding · {hud.hidingLabel}
              </div>
              <div className="text-sm text-zinc-100 mt-0.5">
                Keep flashlight off & wait for danger to pass
              </div>
            </div>
            <div className="w-12 h-full bg-black/75" />
          </div>
          <div className="h-16 bg-black/85 border-t border-zinc-800" />
        </div>
      )}

      {/* Top-Left: Chapter, Clock, Zone & Current Objective */}
      <div className="absolute top-4 left-4 max-w-xs sm:max-w-sm bg-zinc-950/85 border border-zinc-800 rounded-md px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-zinc-400">
          <span className={hud.timePhase === 'lockdown' ? 'text-red-400 font-semibold' : 'text-amber-400'}>
            CH {hud.chapter}
          </span>
          <span aria-hidden="true">·</span>
          <span>{hud.clockText}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate text-zinc-300">{hud.zoneName}</span>
        </div>
        <div className="mt-1 text-sm font-semibold text-zinc-100 leading-snug">
          {hud.objectiveTitle}
        </div>
        <div className="mt-0.5 text-xs text-zinc-400 leading-snug hidden sm:block">
          {hud.objectiveDetail}
        </div>
      </div>

      {/* Top-Right: Quick Action Bar + Now Playing */}
      <div className="absolute top-4 right-4 flex flex-col items-end gap-2 pointer-events-auto">
        <div className="flex items-center gap-2">
          <button
            onClick={onToggleMute}
            className="h-10 px-3 bg-zinc-950/85 hover:bg-zinc-900 border border-zinc-800 rounded-md text-zinc-200 flex items-center gap-1.5 text-xs cursor-pointer"
            title="Mute/Unmute Music"
          >
            {hud.musicMuted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            onClick={onOpenMusic}
            className="h-10 px-3 bg-zinc-950/85 hover:bg-zinc-900 border border-zinc-800 rounded-md text-zinc-200 flex items-center gap-2 text-xs whitespace-nowrap cursor-pointer"
            title="Open 10-Slot Soundtrack [M]"
          >
            <Music className="w-4 h-4 text-red-400" />
            <span className="hidden md:inline max-w-[140px] truncate">{hud.activeTrackTitle}</span>
            <span className="text-zinc-500 font-mono hidden sm:inline">[M]</span>
          </button>
          <button
            onClick={onOpenInventory}
            className="h-10 px-3 bg-zinc-950/85 hover:bg-zinc-900 border border-zinc-800 rounded-md text-zinc-200 flex items-center gap-1.5 text-xs whitespace-nowrap cursor-pointer"
            title="Inventory [Tab]"
          >
            <Backpack className="w-4 h-4" />
            <span className="hidden sm:inline">Items</span>
            <span className="text-zinc-500 font-mono hidden sm:inline">[Tab]</span>
          </button>
          <button
            onClick={onPause}
            className="h-10 px-3 bg-zinc-950/85 hover:bg-zinc-900 border border-zinc-800 rounded-md text-zinc-200 flex items-center gap-1.5 text-xs whitespace-nowrap cursor-pointer"
            title="Pause [Esc]"
          >
            <Pause className="w-4 h-4" />
            <span className="hidden sm:inline">Pause</span>
          </button>
        </div>

        {hud.collectedTapes > 0 && (
          <div className="bg-zinc-950/85 border border-zinc-800 rounded px-2.5 py-1 text-[11px] font-mono tabular-nums text-sky-300">
            Incident Tapes: {hud.collectedTapes}/4
          </div>
        )}
      </div>

      {/* Center Reticle & Contextual Prompt */}
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        {!hud.isHiding && (
          <div
            className={`w-1.5 h-1.5 rounded-full transition-transform ${
              hud.promptText ? 'bg-red-400 scale-150' : 'bg-white/60'
            }`}
          />
        )}
        {hud.promptText && (
          <div className="mt-6 px-4 py-2 bg-zinc-950/90 border border-zinc-700 rounded-md text-center">
            <span className="text-xs font-mono text-amber-400 mr-2">
              [{settings.keyBindings.interact.replace('Key', '')}]
            </span>
            <span className="text-sm font-medium text-zinc-100">{hud.promptText}</span>
          </div>
        )}
      </div>

      {/* Notification Banner */}
      {hud.notificationText && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 max-w-md w-[90vw] bg-zinc-950/92 border border-red-700/70 rounded-md px-4 py-2.5 text-center shadow-lg">
          <p className="text-xs sm:text-sm font-medium text-zinc-100">{hud.notificationText}</p>
        </div>
      )}

      {/* Pointer Lock Helper Hint (Desktop only) */}
      {!showTouch && !hud.pointerLocked && (
        <div className="absolute bottom-20 left-1/2 -translate-x-1/2 bg-zinc-950/85 border border-zinc-800 rounded px-3.5 py-1.5 text-xs text-zinc-300">
          Click view to lock mouse look · WASD Move · Shift Sprint · C Crouch · F Flashlight · E Interact
        </div>
      )}

      {/* Bottom-Left Survival Meters (shifted slightly up when touch joystick visible) */}
      <div
        className={`absolute left-4 bg-zinc-950/85 border border-zinc-800 rounded-md p-3 w-52 space-y-2 ${
          showTouch ? 'bottom-38' : 'bottom-4'
        }`}
      >
        <div className="space-y-1">
          <div className="flex justify-between text-[11px] font-mono tabular-nums text-zinc-300">
            <span>HEALTH</span>
            <span>{hud.health}%</span>
          </div>
          <div className="h-1.5 bg-zinc-800 rounded-sm overflow-hidden">
            <div
              className={`h-full transition-all ${hud.health < 35 ? 'bg-red-500' : 'bg-emerald-500'}`}
              style={{ width: `${hud.health}%` }}
            />
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-[11px] font-mono tabular-nums text-zinc-300">
            <span>{hud.isCrouching ? 'STEALTH (CROUCH)' : 'STAMINA'}</span>
            <span>{hud.stamina}%</span>
          </div>
          <div className="h-1.5 bg-zinc-800 rounded-sm overflow-hidden">
            <div
              className="h-full bg-sky-400 transition-all"
              style={{ width: `${hud.stamina}%` }}
            />
          </div>
        </div>

        {hud.flashlightUnlocked && (
          <div className="flex items-center justify-between pt-1 border-t border-zinc-800/80 text-[11px] font-mono tabular-nums">
            <span className="flex items-center gap-1.5 text-zinc-300">
              <Flashlight className={`w-3.5 h-3.5 ${hud.flashlightOn ? 'text-amber-400' : 'text-zinc-500'}`} />
              <span>{hud.flashlightOn ? 'LIGHT ON' : 'LIGHT OFF'}</span>
            </span>
            <span className={hud.battery < 20 ? 'text-red-400' : 'text-amber-300'}>
              {hud.battery}%
            </span>
          </div>
        )}
      </div>

      {/* Mobile Touch Controls */}
      {showTouch && (
        <TouchControls
          hud={hud}
          onMove={onTouchMove}
          onLook={onTouchLook}
          onSprint={onTouchSprint}
          onCrouch={onToggleCrouch}
          onFlashlight={onToggleFlashlight}
          onInteract={onInteract}
          onInventory={onOpenInventory}
          onMusic={onOpenMusic}
        />
      )}
    </div>
  );
};
