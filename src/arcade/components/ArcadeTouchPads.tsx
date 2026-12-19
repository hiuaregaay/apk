import React, { useEffect, useRef, useState } from 'react';
import { InputManager } from '../engine/inputManager';
import {
  ArcadeSettings,
  ControlSize,
  GameCatalogEntry,
  HudPlayerSnapshot,
  PlayerProfile,
} from '../types';

export interface PlayerControlPodProps {
  profile: PlayerProfile;
  hudPlayer?: HudPlayerSnapshot;
  roundsToWin: number;
  game: GameCatalogEntry;
  flip180: boolean;
  showTouch: boolean;
  arcadeSettings: ArcadeSettings;
  inputManager: InputManager;
}

const STICK_CLASSES: Record<ControlSize, { outer: string; knob: string; maxR: number }> = {
  compact: { outer: 'w-16 h-16 sm:w-[72px] sm:h-[72px]', knob: 'w-7 h-7 sm:w-8 sm:h-8', maxR: 22 },
  medium: { outer: 'w-[74px] h-[74px] sm:w-20 sm:h-20', knob: 'w-8 h-8 sm:w-9 sm:h-9', maxR: 25 },
  large: { outer: 'w-20 h-20 sm:w-24 sm:h-24', knob: 'w-9 h-9 sm:w-10 sm:h-10', maxR: 29 },
};

const CORNER_BADGES = ['↙ BL', '↘ BR', '↗ TR', '↖ TL'];

export const PlayerControlPod: React.FC<PlayerControlPodProps> = ({
  profile,
  hudPlayer,
  roundsToWin,
  game,
  flip180,
  showTouch,
  arcadeSettings,
  inputManager,
}) => {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [active, setActive] = useState(false);

  const joyTouchId = useRef<number | null>(null);
  const mouseDragging = useRef(false);
  const joyOrigin = useRef({ x: 0, y: 0 });
  const joyStartTime = useRef(0);
  const joyMaxDrag = useRef(0);
  const lastTapTime = useRef(0);

  const stickSpec = STICK_CLASSES[arcadeSettings.joystickSize];
  const sensitivity = arcadeSettings.joystickSensitivity;

  const updateStick = (clientX: number, clientY: number) => {
    const maxR = stickSpec.maxR;
    let dx = clientX - joyOrigin.current.x;
    let dy = clientY - joyOrigin.current.y;
    const rawDist = Math.hypot(dx, dy);
    joyMaxDrag.current = Math.max(joyMaxDrag.current, rawDist);

    if (rawDist > maxR) {
      dx = (dx / rawDist) * maxR;
      dy = (dy / rawDist) * maxR;
    }

    // Keep visual thumb knob directly under the finger even when pod is rotated 180° for tabletop players
    setKnob({ x: flip180 ? -dx : dx, y: flip180 ? -dy : dy });

    // Input direction ALWAYS matches real screen movement direction (right=right, down=down)
    const normX = (dx / maxR) * sensitivity;
    const normY = (dy / maxR) * sensitivity;
    const normLen = Math.hypot(normX, normY);
    if (normLen > 1) {
      inputManager.setTouchMove(profile.index, normX / normLen, normY / normLen);
    } else {
      inputManager.setTouchMove(profile.index, normX, normY);
    }
  };

  const resetStick = (checkTap: boolean) => {
    if (checkTap) {
      const dt = performance.now() - joyStartTime.current;
      const dragDist = joyMaxDrag.current;
      if (dt < 240 && dragDist < 12) {
        const now = performance.now();
        if (now - lastTapTime.current < 340) {
          inputManager.triggerTouchPulse(profile.index, 2, 140);
          lastTapTime.current = 0;
        } else {
          inputManager.triggerTouchPulse(profile.index, 1, 140);
          lastTapTime.current = now;
        }
      }
    }
    joyTouchId.current = null;
    mouseDragging.current = false;
    setActive(false);
    setKnob({ x: 0, y: 0 });
    inputManager.setTouchMove(profile.index, 0, 0);
  };

  const beginStickAnchor = (rect: DOMRect, clientX: number, clientY: number) => {
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const anchorX = cx + Math.max(-10, Math.min(10, clientX - cx));
    const anchorY = cy + Math.max(-10, Math.min(10, clientY - cy));
    joyOrigin.current = { x: anchorX, y: anchorY };
    joyStartTime.current = performance.now();
    joyMaxDrag.current = 0;
    setActive(true);
    updateStick(clientX, clientY);
  };

  const onStickStart = (e: React.TouchEvent) => {
    e.stopPropagation();
    if (joyTouchId.current !== null) return;
    const t = e.changedTouches[0];
    joyTouchId.current = t.identifier;
    beginStickAnchor((e.currentTarget as HTMLElement).getBoundingClientRect(), t.clientX, t.clientY);
  };

  const onStickMove = (e: React.TouchEvent) => {
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === joyTouchId.current) {
        updateStick(t.clientX, t.clientY);
      }
    }
  };

  const onStickEnd = (e: React.TouchEvent) => {
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joyTouchId.current) {
        resetStick(true);
      }
    }
  };

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (mouseDragging.current) {
        updateStick(e.clientX, e.clientY);
      }
    };
    const onMouseUp = () => {
      if (mouseDragging.current) {
        resetStick(true);
      }
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  });

  const c = profile.color;
  const wins = hudPlayer?.roundWins ?? 0;
  const alive = hudPlayer?.alive !== false;
  const statusText = hudPlayer?.statusTag ?? (alive ? '' : 'OUT');
  const showHpBar =
    game.id === 'chaos_arena' ||
    game.id === 'bug_bash' ||
    game.id === 'cannon_royale' ||
    game.id === 'laser_floor' ||
    game.id === 'tornado_escape' ||
    game.id === 'asteroid_field' ||
    game.id === 'snowball_fight';
  const hpPct = Math.max(0, Math.min(100, hudPlayer?.hp ?? 100));
  const cornerBadge = CORNER_BADGES[profile.index] ?? '';

  return (
    <div
      className={`flex items-center gap-2 px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-2xl bg-white border-2 border-zinc-900 pointer-events-auto shrink-0 shadow-[0_3px_0_#18181b] min-w-0 ${
        flip180 ? 'rotate-180' : ''
      } ${!alive ? 'opacity-65' : ''}`}
    >
      {/* Player Score, Corner Badge, Status & Stars */}
      <div className="flex flex-col gap-1 min-w-[76px] sm:min-w-[92px]">
        <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs font-mono tabular-nums leading-none">
          <div className="flex items-center gap-1 shrink-0">
            <span
              className="px-1.5 py-0.5 rounded-md border border-zinc-900 font-display font-bold text-[11px] text-zinc-950"
              style={{ backgroundColor: c.hex }}
            >
              {c.label}
            </span>
            <span className="text-[9px] font-bold text-zinc-500 hidden sm:inline">
              {cornerBadge}
            </span>
          </div>
          <span className="text-amber-500 tracking-tighter shrink-0">
            {'★'.repeat(wins)}
            {'☆'.repeat(Math.max(0, roundsToWin - wins))}
          </span>
        </div>

        {statusText && (
          <div
            className={`text-[11px] font-mono font-bold truncate leading-tight ${
              !alive ? 'text-rose-600' : 'text-zinc-800'
            }`}
          >
            {statusText}
          </div>
        )}

        {showHpBar && (
          <div className="w-full h-2 bg-zinc-200 rounded-full overflow-hidden border border-zinc-900">
            <div
              className="h-full transition-all duration-150"
              style={{
                width: `${alive ? hpPct : 0}%`,
                backgroundColor: hpPct > 50 ? '#22c55e' : hpPct > 25 ? '#facc15' : '#ef4444',
              }}
            />
          </div>
        )}

        {!showTouch && (
          <div className="text-[10px] font-mono text-zinc-500 whitespace-nowrap leading-tight">
            {c.keyHintMove} · {c.keyHintAct1}/{c.keyHintAct2}
          </div>
        )}
      </div>

      {/* Tactile Joystick with directional chevrons + compact Dash/Jump pills */}
      {showTouch && (
        <div className="flex items-center gap-1.5 shrink-0">
          <div
            className={`relative ${stickSpec.outer} rounded-full border-[2.5px] border-zinc-900 bg-[#F6F2E9] flex items-center justify-center touch-none shrink-0 shadow-inner cursor-grab active:cursor-grabbing transition-shadow`}
            style={{
              boxShadow: active ? `0 0 0 3px ${c.hex}` : undefined,
            }}
            onTouchStart={onStickStart}
            onTouchMove={onStickMove}
            onTouchEnd={onStickEnd}
            onTouchCancel={onStickEnd}
            onMouseDown={(e) => {
              e.preventDefault();
              mouseDragging.current = true;
              beginStickAnchor((e.currentTarget as HTMLElement).getBoundingClientRect(), e.clientX, e.clientY);
            }}
          >
            {/* 4-Way directional arrows aligned to real screen movement */}
            <div
              className={`absolute inset-0 pointer-events-none text-[8px] font-black text-zinc-500/80 ${
                flip180 ? 'rotate-180' : ''
              }`}
            >
              <span className="absolute top-0.5 left-1/2 -translate-x-1/2 leading-none">▲</span>
              <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 leading-none">▼</span>
              <span className="absolute left-1 top-1/2 -translate-y-1/2 leading-none">◀</span>
              <span className="absolute right-1 top-1/2 -translate-y-1/2 leading-none">▶</span>
            </div>
            <div
              className={`${stickSpec.knob} rounded-full shadow-md border-2 border-zinc-900 transition-transform duration-75 pointer-events-none`}
              style={{
                backgroundColor: c.hex,
                transform: `translate(${knob.x}px, ${knob.y}px)`,
              }}
            />
          </div>

          <div className="flex flex-col gap-1 shrink-0">
            <button
              type="button"
              onTouchStart={(e) => {
                e.stopPropagation();
                inputManager.setTouchAction(profile.index, 1, true);
              }}
              onTouchEnd={(e) => {
                e.stopPropagation();
                inputManager.setTouchAction(profile.index, 1, false);
              }}
              onMouseDown={(e) => {
                e.stopPropagation();
                inputManager.setTouchAction(profile.index, 1, true);
              }}
              onMouseUp={(e) => {
                e.stopPropagation();
                inputManager.setTouchAction(profile.index, 1, false);
              }}
              onMouseLeave={() => inputManager.setTouchAction(profile.index, 1, false)}
              className="px-2 py-1 rounded-lg border-2 border-zinc-900 bg-amber-300 active:bg-amber-400 text-[9px] font-display font-bold text-zinc-950 shadow-[0_2px_0_#18181b] leading-none cursor-pointer touch-none"
            >
              DASH
            </button>
            <button
              type="button"
              onTouchStart={(e) => {
                e.stopPropagation();
                inputManager.setTouchAction(profile.index, 2, true);
              }}
              onTouchEnd={(e) => {
                e.stopPropagation();
                inputManager.setTouchAction(profile.index, 2, false);
              }}
              onMouseDown={(e) => {
                e.stopPropagation();
                inputManager.setTouchAction(profile.index, 2, true);
              }}
              onMouseUp={(e) => {
                e.stopPropagation();
                inputManager.setTouchAction(profile.index, 2, false);
              }}
              onMouseLeave={() => inputManager.setTouchAction(profile.index, 2, false)}
              className="px-2 py-1 rounded-lg border-2 border-zinc-900 bg-sky-200 active:bg-sky-300 text-[9px] font-display font-bold text-zinc-950 shadow-[0_2px_0_#18181b] leading-none cursor-pointer touch-none"
            >
              JUMP
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
