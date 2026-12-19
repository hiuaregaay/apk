import React, { useRef, useState } from 'react';
import { Backpack, Eye, Flashlight, Hand, Music, PersonStanding } from 'lucide-react';
import { HudSnapshot } from '../game/types';

interface TouchControlsProps {
  hud: HudSnapshot;
  onMove: (x: number, y: number) => void;
  onLook: (dx: number, dy: number) => void;
  onSprint: (active: boolean) => void;
  onCrouch: () => void;
  onFlashlight: () => void;
  onInteract: () => void;
  onInventory: () => void;
  onMusic: () => void;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  hud,
  onMove,
  onLook,
  onSprint,
  onCrouch,
  onFlashlight,
  onInteract,
  onInventory,
  onMusic,
}) => {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [sprinting, setSprinting] = useState(false);
  const joyTouchId = useRef<number | null>(null);
  const lookTouchId = useRef<number | null>(null);
  const joyCenter = useRef({ x: 0, y: 0 });
  const lastLook = useRef({ x: 0, y: 0 });

  const handleJoyStart = (e: React.TouchEvent) => {
    if (joyTouchId.current !== null) return;
    const t = e.changedTouches[0];
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    joyTouchId.current = t.identifier;
    joyCenter.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateJoy(t.clientX, t.clientY);
  };

  const handleJoyMove = (e: React.TouchEvent) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === joyTouchId.current) {
        updateJoy(t.clientX, t.clientY);
      }
    }
  };

  const handleJoyEnd = (e: React.TouchEvent) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joyTouchId.current) {
        joyTouchId.current = null;
        setKnob({ x: 0, y: 0 });
        onMove(0, 0);
      }
    }
  };

  const updateJoy = (cx: number, cy: number) => {
    const maxR = 44;
    let dx = cx - joyCenter.current.x;
    let dy = cy - joyCenter.current.y;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    // Screen Y down is backward (-1), up is forward (+1)
    onMove(dx / maxR, -dy / maxR);
  };

  const handleLookStart = (e: React.TouchEvent) => {
    if (lookTouchId.current !== null) return;
    const t = e.changedTouches[0];
    lookTouchId.current = t.identifier;
    lastLook.current = { x: t.clientX, y: t.clientY };
  };

  const handleLookMove = (e: React.TouchEvent) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === lookTouchId.current) {
        const dx = t.clientX - lastLook.current.x;
        const dy = t.clientY - lastLook.current.y;
        lastLook.current = { x: t.clientX, y: t.clientY };
        onLook(dx * 1.45, dy * 1.45);
      }
    }
  };

  const handleLookEnd = (e: React.TouchEvent) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === lookTouchId.current) {
        lookTouchId.current = null;
      }
    }
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none">
      {/* Right-side invisible touch camera look pad */}
      <div
        className="absolute top-16 right-0 bottom-0 left-[42%] pointer-events-auto"
        onTouchStart={handleLookStart}
        onTouchMove={handleLookMove}
        onTouchEnd={handleLookEnd}
        onTouchCancel={handleLookEnd}
      />

      {/* Left Virtual Analog Joystick */}
      <div
        className="absolute bottom-7 left-6 w-28 h-28 rounded-full border-2 border-white/25 bg-black/45 flex items-center justify-center pointer-events-auto"
        onTouchStart={handleJoyStart}
        onTouchMove={handleJoyMove}
        onTouchEnd={handleJoyEnd}
        onTouchCancel={handleJoyEnd}
      >
        <div
          className="w-12 h-12 rounded-full bg-zinc-200/80 border border-white shadow-lg"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        />
      </div>

      {/* Right-side Ergonomic Action Buttons (>= 44px touch targets) */}
      <div className="absolute bottom-6 right-5 flex flex-col items-end gap-3 pointer-events-auto">
        <div className="flex items-center gap-2.5">
          <button
            onClick={onMusic}
            className="w-12 h-12 rounded-full bg-zinc-950/85 border border-zinc-700 text-zinc-100 flex items-center justify-center active:scale-95"
            aria-label="Music Player"
          >
            <Music className="w-5 h-5" />
          </button>
          <button
            onClick={onInventory}
            className="w-12 h-12 rounded-full bg-zinc-950/85 border border-zinc-700 text-zinc-100 flex items-center justify-center active:scale-95"
            aria-label="Inventory"
          >
            <Backpack className="w-5 h-5" />
          </button>
          <button
            onClick={onFlashlight}
            className={`w-12 h-12 rounded-full border flex items-center justify-center active:scale-95 ${
              hud.flashlightOn
                ? 'bg-amber-500/90 border-amber-300 text-zinc-950'
                : 'bg-zinc-950/85 border-zinc-700 text-zinc-100'
            }`}
            aria-label="Toggle Flashlight"
          >
            <Flashlight className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={onCrouch}
            className={`w-12 h-12 rounded-full border flex items-center justify-center active:scale-95 ${
              hud.isCrouching
                ? 'bg-sky-600 border-sky-300 text-white'
                : 'bg-zinc-950/85 border-zinc-700 text-zinc-100'
            }`}
            aria-label="Crouch"
          >
            <Eye className="w-5 h-5" />
          </button>
          <button
            onTouchStart={() => {
              setSprinting(true);
              onSprint(true);
            }}
            onTouchEnd={() => {
              setSprinting(false);
              onSprint(false);
            }}
            onTouchCancel={() => {
              setSprinting(false);
              onSprint(false);
            }}
            onClick={() => {
              const next = !sprinting;
              setSprinting(next);
              onSprint(next);
            }}
            className={`w-14 h-14 rounded-full border flex items-center justify-center active:scale-95 ${
              sprinting
                ? 'bg-red-600 border-red-400 text-white'
                : 'bg-zinc-950/85 border-zinc-700 text-zinc-100'
            }`}
            aria-label="Sprint"
          >
            <PersonStanding className="w-6 h-6" />
          </button>
          <button
            onClick={onInteract}
            className={`w-16 h-16 rounded-full border-2 flex flex-col items-center justify-center active:scale-95 ${
              hud.promptText || hud.isHiding
                ? 'bg-red-600 border-red-300 text-white shadow-lg'
                : 'bg-zinc-950/85 border-zinc-700 text-zinc-300'
            }`}
            aria-label="Interact"
          >
            <Hand className="w-6 h-6" />
            <span className="text-[10px] font-semibold uppercase">Act</span>
          </button>
        </div>
      </div>
    </div>
  );
};
