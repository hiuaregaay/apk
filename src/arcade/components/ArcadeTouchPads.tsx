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
    outer: 'w-[84px] h-[84px] sm:w-[98px] sm:h-[98px] short-landscape:w-[78px] short-landscape:h-[78px]',
    knob: 'w-9 h-9 sm:w-10 sm:h-10 short-landscape:w-8 short-landscape:h-8',
    maxR: 28,
  },
  medium: {
    outer: 'w-[96px] h-[96px] sm:w-[114px] sm:h-[114px] short-landscape:w-[88px] short-landscape:h-[88px]',
    knob: 'w-10 h-10 sm:w-12 sm:h-12 short-landscape:w-9 short-landscape:h-9',
    maxR: 34,
  },
  large: {
    outer: 'w-[108px] h-[108px] sm:w-[126px] sm:h-[126px] short-landscape:w-[98px] short-landscape:h-[98px]',
    knob: 'w-11 h-11 sm:w-[52px] sm:h-[52px] short-landscape:w-10 short-landscape:h-10',
    maxR: 38,
  },
};

/**
 * Translucent, glass-ring floating joystick directly overlaid on the arena corners —
 * matches Stickman Party reference screenshots so players see the entire 2.5D world underneath!
 */
export const PlayerControlPod: React.FC<PlayerControlPodProps> = React.memo(({
  profile,
  hudPlayer,
  roundsToWin,
  game,
  cornerSide,
  flip180,
  showTouch,
  arcadeSettings,
  inputManager,
  isBot = false,
}) => {
  const [active, setActive] = useState(false);
  const [act1Held, setAct1Held] = useState(false);
  const [act2Held, setAct2Held] = useState(false);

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
      if (dt < 230 && dragDist < 12) {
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
    liveMaxRRef.current = Math.max(20, Math.min(maxRRef.current, Math.round(rect.width * 0.36)));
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
  const scoreVal = hudPlayer?.score ?? 0;
  const resolvedSide: 'left' | 'right' =
    cornerSide ?? (profile.index === 0 || profile.index === 3 ? 'left' : 'right');

  const setAction = (slot: 1 | 2, down: boolean) => {
    if (slot === 1) setAct1Held((prev) => (prev === down ? prev : down));
    else setAct2Held((prev) => (prev === down ? prev : down));
    inputManager.setTouchAction(profile.index, slot, down);
  };

  const bindBtn = (slot: 1 | 2) => ({
    onTouchStart: (e: React.TouchEvent) => {
      e.stopPropagation();
      setAction(slot, true);
    },
    onTouchEnd: (e: React.TouchEvent) => {
      e.stopPropagation();
      setAction(slot, false);
    },
    onTouchCancel: () => setAction(slot, false),
    onMouseDown: (e: React.MouseEvent) => {
      e.stopPropagation();
      setAction(slot, true);
    },
    onMouseUp: (e: React.MouseEvent) => {
      e.stopPropagation();
      setAction(slot, false);
    },
    onMouseLeave: () => setAction(slot, false),
  });

  // Crisp bold-ink translucent corner tag
  const playerTag = (
    <div
      className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/95 border-[2.5px] border-[#232A32] text-[10px] font-display font-bold text-[#232A32] leading-none pointer-events-none select-none shadow-[0_2px_0_#232A32]"
    >
      <span
        className="w-2.5 h-2.5 rounded-full border-[1.5px] border-[#232A32] shrink-0"
        style={{ backgroundColor: c.hex }}
      />
      <span>{isBot ? `${c.label} AI` : c.label}</span>
      <span className="font-mono tabular-nums text-[#232A32] ml-0.5">
        {alive ? scoreVal : 'OUT'}
      </span>
      {roundsToWin > 1 && (
        <span className="text-[#F5B422] tracking-tighter ml-0.5">
          {'★'.repeat(wins)}
        </span>
      )}
    </div>
  );

  // If bot or keyboard-only desktop, show only an ultra-compact translucent corner tag
  if (isBot || !showTouch) {
    return (
      <div
        className={`flex flex-col ${
          resolvedSide === 'left' ? 'items-start' : 'items-end'
        } gap-1 pointer-events-none select-none ${flip180 ? 'rotate-180' : ''} ${
          !alive ? 'opacity-45' : 'opacity-95'
        }`}
      >
        {playerTag}
        {!isBot && (
          <div className="px-1.5 py-0.5 rounded-full bg-white/85 border-2 border-[#232A32] text-[9px] font-display font-bold text-[#232A32] leading-none shadow-[0_1.5px_0_#232A32]">
            {game.controlMode === 'tap' ? `TAP: ${c.keyHintAct1}` : `MOVE: ${c.keyHintMove}`}
          </div>
        )}
      </div>
    );
  }

  // NO-JOYSTICK MODE: Bold-ink glossy translucent TAP pad!
  if (game.controlMode === 'tap') {
    const tapActive = act1Held;
    return (
      <div
        className={`flex flex-col ${
          resolvedSide === 'left' ? 'items-start' : 'items-end'
        } gap-1 pointer-events-auto select-none transition-opacity duration-200 ${
          flip180 ? 'rotate-180' : ''
        } ${!alive ? 'opacity-35 pointer-events-none' : 'opacity-100'}`}
      >
        {playerTag}
        <button
          type="button"
          {...bindBtn(1)}
          className="relative w-[84px] h-[84px] sm:w-[98px] sm:h-[98px] short-landscape:w-[76px] short-landscape:h-[76px] rounded-full border-[3.5px] border-[#232A32] flex flex-col items-center justify-center touch-none cursor-pointer transition-transform duration-75"
          style={{
            background: tapActive
              ? `radial-gradient(circle at 32% 28%, ${c.lightHex}, ${c.hex} 70%)`
              : `radial-gradient(circle at 32% 28%, rgba(255,255,255,0.65), ${c.hex}CC 70%)`,
            transform: tapActive ? 'scale(0.92)' : 'scale(1)',
            boxShadow: tapActive
              ? `0 2px 0 #232A32, inset 0 2px 0 rgba(255,255,255,0.5)`
              : `0 5px 0 #232A32, inset 0 3px 0 rgba(255,255,255,0.55)`,
          }}
        >
          <span className="font-display font-black text-sm sm:text-base tracking-wider text-white drop-shadow-[0_2px_0_#232A32]">
            {game.action1Label}
          </span>
          <span className="text-[8.5px] font-display font-bold text-white/95 uppercase leading-none mt-0.5 drop-shadow-[0_1px_0_#232A32]">
            TAP
          </span>
        </button>
      </div>
    );
  }

  // JOYSTICK-ONLY 1-FINGER MODE: Translucent glass ring with crisp bold-ink knob
  const joystickEl = (
    <div
      className={`relative ${stickSpec.outer} rounded-full border-[2.5px] flex items-center justify-center touch-none shrink-0 cursor-grab active:cursor-grabbing transition-all duration-100`}
      style={{
        borderColor: active ? 'rgba(35,42,50,0.85)' : 'rgba(255,255,255,0.82)',
        backgroundColor: active ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.12)',
        boxShadow: active
          ? `0 0 0 3px ${c.hex}66, inset 0 2px 0 rgba(255,255,255,0.35)`
          : '0 0 0 2px rgba(35,42,50,0.25), inset 0 2px 0 rgba(255,255,255,0.25)',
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
      {/* Solid vibrant glossy bold-ink candy thumb knob */}
      <div
        ref={knobRef}
        className={`${stickSpec.knob} rounded-full border-[3px] border-[#232A32] pointer-events-none relative`}
        style={{
          background: `radial-gradient(circle at 32% 28%, ${c.lightHex} 0%, ${c.hex} 58%, ${c.darkHex} 100%)`,
          boxShadow: `0 3px 0 #232A32`,
        }}
      >
        <span className="block absolute top-1.5 left-1.5 w-[38%] h-[26%] rounded-full bg-white/65 rotate-[-22deg]" />
      </div>
    </div>
  );

  return (
    <div
      className={`flex flex-col ${
        resolvedSide === 'left' ? 'items-start' : 'items-end'
      } gap-1 pointer-events-auto select-none transition-opacity duration-200 ${
        flip180 ? 'rotate-180' : ''
      } ${!alive ? 'opacity-35 pointer-events-none' : 'opacity-100'}`}
    >
      {playerTag}
      {joystickEl}
    </div>
  );
});

PlayerControlPod.displayName = 'PlayerControlPod';
