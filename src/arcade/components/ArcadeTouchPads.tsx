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
  cornerLabel?: string;
  flip180: boolean;
  showTouch: boolean;
  arcadeSettings: ArcadeSettings;
  inputManager: InputManager;
  isBot?: boolean;
}

const STICK_CLASSES: Record<ControlSize, { outer: string; knob: string; maxR: number }> = {
  compact: {
    outer:
      'w-[76px] h-[76px] sm:w-[88px] sm:h-[88px] short-landscape:w-[66px] short-landscape:h-[66px] tablet-landscape:w-[84px] tablet-landscape:h-[84px]',
    knob:
      'w-8 h-8 sm:w-9 sm:h-9 short-landscape:w-7 short-landscape:h-7 tablet-landscape:w-9 tablet-landscape:h-9',
    maxR: 25,
  },
  medium: {
    outer:
      'w-[86px] h-[86px] sm:w-[100px] sm:h-[100px] short-landscape:w-[74px] short-landscape:h-[74px] tablet-landscape:w-[94px] tablet-landscape:h-[94px]',
    knob:
      'w-9 h-9 sm:w-11 sm:h-11 short-landscape:w-8 short-landscape:h-8 tablet-landscape:w-10 tablet-landscape:h-10',
    maxR: 29,
  },
  large: {
    outer:
      'w-[96px] h-[96px] sm:w-[112px] sm:h-[112px] short-landscape:w-[82px] short-landscape:h-[82px] tablet-landscape:w-[104px] tablet-landscape:h-[104px]',
    knob:
      'w-10 h-10 sm:w-12 sm:h-12 short-landscape:w-9 short-landscape:h-9 tablet-landscape:w-11 tablet-landscape:h-11',
    maxR: 33,
  },
};

const CORNER_BADGES = ['↙BL', '↘BR', '↗TR', '↖TL'];

export const PlayerControlPod: React.FC<PlayerControlPodProps> = React.memo(({
  profile,
  hudPlayer,
  roundsToWin,
  game,
  cornerSide,
  cornerLabel,
  flip180,
  showTouch,
  arcadeSettings,
  inputManager,
  isBot = false,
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
  const liveMaxRRef = useRef(stickSpec.maxR);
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
    const maxR = liveMaxRRef.current;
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
    liveMaxRRef.current = Math.max(18, Math.min(maxRRef.current, Math.round(rect.width * 0.34)));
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
  const isYellow = profile.index === 3;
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
  const cornerBadge = cornerLabel ?? CORNER_BADGES[profile.index] ?? '';
  const resolvedSide: 'left' | 'right' =
    cornerSide ?? (profile.index === 0 || profile.index === 3 ? 'left' : 'right');
  const joystickFirstInDom = resolvedSide === 'left' ? !flip180 : flip180;

  const setAction = (slot: 1 | 2, down: boolean) => {
    if (slot === 1) {
      setDashHeld((prev) => (prev === down ? prev : down));
    } else {
      setJumpHeld((prev) => (prev === down ? prev : down));
    }
    inputManager.setTouchAction(profile.index, slot, down);
  };

  const actionButtons = (
    <div className="grid grid-cols-2 gap-1.5 shrink-0 w-full">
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
        className={`px-1.5 py-2 sm:px-2.5 sm:py-2 short-landscape:py-1.5 rounded-xl border-[2.5px] border-[#111111] text-[9px] sm:text-[10px] font-display font-bold leading-none cursor-pointer touch-none transition-transform text-center ${
          dashHeld
            ? 'bg-amber-400 text-[#111111] translate-y-0.5 scale-95'
            : 'bg-[#FFCC00] text-[#111111] shadow-[0_3px_0_#111111]'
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
        className={`px-1.5 py-2 sm:px-2.5 sm:py-2 short-landscape:py-1.5 rounded-xl border-[2.5px] border-[#111111] text-[9px] sm:text-[10px] font-display font-bold leading-none cursor-pointer touch-none transition-transform text-center ${
          jumpHeld
            ? 'bg-sky-400 text-[#111111] translate-y-0.5 scale-95'
            : 'bg-[#38BDF8] text-[#111111] shadow-[0_3px_0_#111111]'
        }`}
      >
        JUMP
      </button>
    </div>
  );

  const joystickEl = (
    <div
      className={`relative ${stickSpec.outer} rounded-full border-[3px] border-[#111111] bg-[#1A2639] flex items-center justify-center touch-none shrink-0 cursor-grab active:cursor-grabbing`}
      style={{
        boxShadow: active
          ? `0 0 0 3px ${c.hex}, inset 0 3px 8px rgba(0,0,0,0.65)`
          : 'inset 0 3px 8px rgba(0,0,0,0.6)',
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
        className={`absolute inset-0 pointer-events-none text-[8px] font-black text-slate-300/75 ${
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
        className={`${stickSpec.knob} rounded-full shadow-[0_3px_0_#111111] border-[2.5px] border-[#111111] pointer-events-none`}
        style={{
          backgroundColor: c.hex,
        }}
      >
        <span className="block w-1/3 h-1/3 rounded-full bg-white/65 m-1" />
      </div>
    </div>
  );

  const infoAndButtons = (
    <div className="flex flex-col justify-between gap-1 min-w-[66px] sm:min-w-[96px] landscape:min-w-0 landscape:w-full shrink-0">
      <div className="flex items-center justify-between gap-1 text-[10px] sm:text-xs font-mono tabular-nums leading-none">
        <div className="flex items-center gap-1 shrink-0">
          <span
            className="px-2 py-0.5 rounded-full border-[2px] border-[#111111] font-display font-bold text-[10px] sm:text-[11px] short-landscape:px-1.5 short-landscape:text-[9.5px] shadow-[0_1.5px_0_#111111]"
            style={{ backgroundColor: c.hex, color: isYellow ? '#111111' : '#FFFFFF' }}
          >
            {c.label}
          </span>
          {isBot ? (
            <span className="px-1.5 py-0.5 rounded-full bg-[#111111] text-[#38BDF8] text-[8.5px] font-display font-bold leading-none">
              BOT
            </span>
          ) : (
            <span className="text-[9px] font-mono font-bold text-zinc-500 hidden sm:inline landscape:hidden">
              {cornerBadge}
            </span>
          )}
        </div>
        <span className="text-[#D97706] tracking-tighter shrink-0 text-[10px] sm:text-xs short-landscape:text-[9.5px] font-bold">
          {'★'.repeat(wins)}
          {'☆'.repeat(Math.max(0, roundsToWin - wins))}
        </span>
      </div>

      {statusText && (
        <div
          className={`text-[10px] sm:text-[11px] short-landscape:text-[9px] font-mono font-black truncate leading-tight landscape:text-center ${
            !alive ? 'text-[#FF3B30]' : 'text-[#111111]'
          }`}
        >
          {statusText}
        </div>
      )}

      {showHpBar && (
        <div className="w-full h-2 short-landscape:h-1.5 bg-slate-200 rounded-full overflow-hidden border-[1.5px] border-[#111111]">
          <div
            className="h-full transition-[width] duration-100"
            style={{
              width: `${alive ? hpPct : 0}%`,
              backgroundColor: hpPct > 50 ? '#34C759' : hpPct > 25 ? '#FFCC00' : '#FF3B30',
            }}
          />
        </div>
      )}

      {isBot ? (
        <div className="px-2 py-1 rounded-xl bg-[#1A2639] border-[2px] border-[#111111] text-[9px] sm:text-[10px] font-display font-bold text-[#FFCC00] whitespace-nowrap leading-tight text-center">
          AI AUTO
        </div>
      ) : showTouch ? (
        actionButtons
      ) : (
        <div className="px-1.5 py-0.5 rounded-lg bg-slate-100 border border-[#111111]/20 text-[9px] sm:text-[10px] short-landscape:text-[8.5px] font-mono font-bold text-zinc-700 whitespace-nowrap leading-tight text-center truncate">
          {c.keyHintMove} · {c.keyHintAct1}/{c.keyHintAct2}
        </div>
      )}
    </div>
  );

  return (
    <div
      className={`flex items-center gap-1.5 sm:gap-2 px-1.5 py-1 sm:px-2.5 sm:py-1.5 landscape:flex-col landscape:justify-center landscape:w-[116px] short-landscape:w-[106px] short-landscape:px-1.5 short-landscape:py-1.5 short-landscape:gap-1 tablet-landscape:w-[144px] tablet-landscape:p-2 xl:landscape:w-[162px] rounded-2xl bg-[#FFFDF7] text-[#111111] border-[3px] border-[#111111] pointer-events-auto shrink-0 shadow-[0_4px_0_#111111] min-w-0 max-w-full ${
        flip180 ? 'rotate-180' : ''
      } ${!alive ? 'opacity-55 grayscale-[30%]' : ''}`}
      style={{
        boxShadow: active ? `0 0 0 2.5px ${c.hex}, 0 4px 0 #111111` : '0 4px 0 #111111',
      }}
    >
      {showTouch && !isBot ? (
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
});

PlayerControlPod.displayName = 'PlayerControlPod';
