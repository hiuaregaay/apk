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
  cornerSide?: 'left' | 'right';
  flip180: boolean;
  showTouch: boolean;
  arcadeSettings: ArcadeSettings;
  inputManager: InputManager;
}

const STICK_CLASSES: Record<ControlSize, { outer: string; knob: string; maxR: number }> = {
  compact: { outer: 'w-[78px] h-[78px] sm:w-[92px] sm:h-[92px]', knob: 'w-8 h-8 sm:w-10 sm:h-10', maxR: 26 },
  medium: { outer: 'w-[88px] h-[88px] sm:w-[104px] sm:h-[104px]', knob: 'w-9 h-9 sm:w-11 sm:h-11', maxR: 30 },
  large: { outer: 'w-[98px] h-[98px] sm:w-[116px] sm:h-[116px]', knob: 'w-10 h-10 sm:w-12 sm:h-12', maxR: 34 },
};

const CORNER_BADGES = ['↙BL', '↘BR', '↗TR', '↖TL'];

export const PlayerControlPod: React.FC<PlayerControlPodProps> = ({
  profile,
  hudPlayer,
  roundsToWin,
  game,
  cornerSide,
  flip180,
  showTouch,
  arcadeSettings,
  inputManager,
}) => {
  const [active, setActive] = useState(false);
  const [dashHeld, setDashHeld] = useState(false);
  const [jumpHeld, setJumpHeld] = useState(false);

  const knobRef = useRef<HTMLDivElement>(null);
  const joyTouchId = useRef<number | null>(null);
  const mouseDragging = useRef(false);
  const joyOrigin = useRef({ x: 0, y: 0 });
  const joyStartTime = useRef(0);
  const joyMaxDrag = useRef(0);
  const lastTapTime = useRef(0);

  const stickSpec = STICK_CLASSES[arcadeSettings.joystickSize];
  const sensitivity = arcadeSettings.joystickSensitivity;
  const maxRRef = useRef(stickSpec.maxR);
  maxRRef.current = stickSpec.maxR;
  const sensitivityRef = useRef(sensitivity);
  sensitivityRef.current = sensitivity;
  const flipRef = useRef(flip180);
  flipRef.current = flip180;
  const playerIdxRef = useRef(profile.index);
  playerIdxRef.current = profile.index;
  const inputRef = useRef(inputManager);
  inputRef.current = inputManager;

  const setKnobTransform = (x: number, y: number) => {
    if (knobRef.current) {
      knobRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    }
  };

  const updateStick = (clientX: number, clientY: number) => {
    const maxR = maxRRef.current;
    let dx = clientX - joyOrigin.current.x;
    let dy = clientY - joyOrigin.current.y;
    const rawDist = Math.hypot(dx, dy);
    joyMaxDrag.current = Math.max(joyMaxDrag.current, rawDist);

    if (rawDist > maxR) {
      dx = (dx / rawDist) * maxR;
      dy = (dy / rawDist) * maxR;
    }

    setKnobTransform(flipRef.current ? -dx : dx, flipRef.current ? -dy : dy);

    const normX = (dx / maxR) * sensitivityRef.current;
    const normY = (dy / maxR) * sensitivityRef.current;
    const normLen = Math.hypot(normX, normY);
    if (normLen > 1) {
      inputRef.current.setTouchMove(playerIdxRef.current, normX / normLen, normY / normLen);
    } else {
      inputRef.current.setTouchMove(playerIdxRef.current, normX, normY);
    }
  };

  const resetStick = (checkTap: boolean) => {
    if (checkTap) {
      const dt = performance.now() - joyStartTime.current;
      const dragDist = joyMaxDrag.current;
      if (dt < 240 && dragDist < 12) {
        const now = performance.now();
        if (now - lastTapTime.current < 340) {
          inputRef.current.triggerTouchPulse(playerIdxRef.current, 2, 140);
          lastTapTime.current = 0;
        } else {
          inputRef.current.triggerTouchPulse(playerIdxRef.current, 1, 140);
          lastTapTime.current = now;
        }
      }
    }
    joyTouchId.current = null;
    mouseDragging.current = false;
    setActive(false);
    setKnobTransform(0, 0);
    inputRef.current.setTouchMove(playerIdxRef.current, 0, 0);
  };

  const updateStickRef = useRef(updateStick);
  updateStickRef.current = updateStick;
  const resetStickRef = useRef(resetStick);
  resetStickRef.current = resetStick;

  const beginStickAnchor = (rect: DOMRect, clientX: number, clientY: number) => {
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const anchorX = cx + Math.max(-8, Math.min(8, clientX - cx));
    const anchorY = cy + Math.max(-8, Math.min(8, clientY - cy));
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
        updateStickRef.current(e.clientX, e.clientY);
      }
    };
    const onMouseUp = () => {
      if (mouseDragging.current) {
        resetStickRef.current(true);
      }
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, []);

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
  const resolvedSide: 'left' | 'right' =
    cornerSide ?? (profile.index === 0 || profile.index === 3 ? 'left' : 'right');
  const joystickFirstInDom = resolvedSide === 'left' ? !flip180 : flip180;

  const setAction = (slot: 1 | 2, down: boolean) => {
    if (slot === 1) setDashHeld(down);
    else setJumpHeld(down);
    inputManager.setTouchAction(profile.index, slot, down);
  };

  const actionButtons = (
    <div className="grid grid-cols-2 gap-1 shrink-0 w-full">
      <button
        type="button"
        onTouchStart={(e) => {
          e.stopPropagation();
          setAction(1, true);
        }}
        onTouchEnd={(e) => {
          e.stopPropagation();
          setAction(1, false);
        }}
        onTouchCancel={() => setAction(1, false)}
        onMouseDown={(e) => {
          e.stopPropagation();
          setAction(1, true);
        }}
        onMouseUp={(e) => {
          e.stopPropagation();
          setAction(1, false);
        }}
        onMouseLeave={() => setAction(1, false)}
        className={`px-1 py-2 sm:px-2 sm:py-2.5 rounded-lg border-2 border-zinc-950 text-[8.5px] sm:text-[10px] font-display font-bold leading-none cursor-pointer touch-none transition-transform text-center ${
          dashHeld
            ? 'bg-amber-400 text-zinc-950 translate-y-0.5 scale-95'
            : 'bg-[#FFC107] text-zinc-950 shadow-[0_2px_0_#0A0F18]'
        }`}
      >
        DASH
      </button>
      <button
        type="button"
        onTouchStart={(e) => {
          e.stopPropagation();
          setAction(2, true);
        }}
        onTouchEnd={(e) => {
          e.stopPropagation();
          setAction(2, false);
        }}
        onTouchCancel={() => setAction(2, false)}
        onMouseDown={(e) => {
          e.stopPropagation();
          setAction(2, true);
        }}
        onMouseUp={(e) => {
          e.stopPropagation();
          setAction(2, false);
        }}
        onMouseLeave={() => setAction(2, false)}
        className={`px-1 py-2 sm:px-2 sm:py-2.5 rounded-lg border-2 border-zinc-950 text-[8.5px] sm:text-[10px] font-display font-bold leading-none cursor-pointer touch-none transition-transform text-center ${
          jumpHeld
            ? 'bg-sky-400 text-zinc-950 translate-y-0.5 scale-95'
            : 'bg-[#38BDF8] text-zinc-950 shadow-[0_2px_0_#0A0F18]'
        }`}
      >
        JUMP
      </button>
    </div>
  );

  const joystickEl = (
    <div
      className={`relative ${stickSpec.outer} rounded-full border-[2.5px] border-zinc-950 bg-[#0F172A] flex items-center justify-center touch-none shrink-0 shadow-inner cursor-grab active:cursor-grabbing transition-shadow`}
      style={{
        boxShadow: active
          ? `0 0 0 3px ${c.hex}, inset 0 2px 6px rgba(0,0,0,0.6)`
          : 'inset 0 2px 6px rgba(0,0,0,0.55)',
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
        className={`absolute inset-0 pointer-events-none text-[8px] font-black text-slate-400/80 ${
          flip180 ? 'rotate-180' : ''
        }`}
      >
        <span className="absolute top-0.5 left-1/2 -translate-x-1/2 leading-none">▲</span>
        <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 leading-none">▼</span>
        <span className="absolute left-1 top-1/2 -translate-y-1/2 leading-none">◀</span>
        <span className="absolute right-1 top-1/2 -translate-y-1/2 leading-none">▶</span>
      </div>
      <div
        ref={knobRef}
        className={`${stickSpec.knob} rounded-full shadow-lg border-[2.5px] border-zinc-950 pointer-events-none`}
        style={{
          backgroundColor: c.hex,
        }}
      >
        <span className="block w-1/3 h-1/3 rounded-full bg-white/60 m-1" />
      </div>
    </div>
  );

  const infoAndButtons = (
    <div className="flex flex-col justify-between gap-1 min-w-[60px] sm:min-w-[88px] shrink-0">
      <div className="flex items-center justify-between gap-1 text-[10px] sm:text-xs font-mono tabular-nums leading-none">
        <div className="flex items-center gap-1 shrink-0">
          <span
            className="px-1.5 py-0.5 rounded-md border-[1.5px] border-zinc-950 font-display font-bold text-[10px] sm:text-[11px] text-zinc-950 shadow-[0_1px_0_#0A0F18]"
            style={{ backgroundColor: c.hex }}
          >
            {c.label}
          </span>
          <span className="text-[9px] font-bold text-slate-400 hidden sm:inline">
            {cornerBadge}
          </span>
        </div>
        <span className="text-[#FFC107] tracking-tighter shrink-0 text-[10px] sm:text-xs">
          {'★'.repeat(wins)}
          {'☆'.repeat(Math.max(0, roundsToWin - wins))}
        </span>
      </div>

      {statusText && (
        <div
          className={`text-[10px] sm:text-[11px] font-mono font-bold truncate leading-tight ${
            !alive ? 'text-rose-400' : 'text-white'
          }`}
        >
          {statusText}
        </div>
      )}

      {showHpBar && (
        <div className="w-full h-1.5 sm:h-2 bg-[#0F172A] rounded-full overflow-hidden border border-zinc-950">
          <div
            className="h-full transition-all duration-150"
            style={{
              width: `${alive ? hpPct : 0}%`,
              backgroundColor: hpPct > 50 ? '#22C55E' : hpPct > 25 ? '#FFC107' : '#FF3B30',
            }}
          />
        </div>
      )}

      {showTouch ? (
        actionButtons
      ) : (
        <div className="text-[9px] sm:text-[10px] font-mono text-slate-400 whitespace-nowrap leading-tight">
          {c.keyHintMove} · {c.keyHintAct1}/{c.keyHintAct2}
        </div>
      )}
    </div>
  );

  return (
    <div
      className={`flex items-center gap-1 sm:gap-2 px-1 py-1 sm:px-2 sm:py-1.5 rounded-2xl bg-[#1E293B] border-[2.5px] pointer-events-auto shrink-0 shadow-[0_3px_0_#0A0F18] min-w-0 max-w-full transition-opacity ${
        flip180 ? 'rotate-180' : ''
      } ${!alive ? 'opacity-55 grayscale-[30%]' : ''}`}
      style={{
        borderColor: active ? c.hex : '#0F172A',
      }}
    >
      {showTouch ? (
        joystickFirstInDom ? (
          <>
            {joystickEl}
            {infoAndButtons}
          </>
        ) : (
          <>
            {infoAndButtons}
            {joystickEl}
          </>
        )
      ) : (
        infoAndButtons
      )}
    </div>
  );
};
