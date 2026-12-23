import React, { useRef } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';

interface VirtualJoystickProps {
  onMove: (x: number, y: number) => void;
  label?: string;
  accentColor?: string;
  size?: number;
}

/**
 * Zero-re-render Roblox-style Virtual Thumbstick.
 * Uses PointerEvent + setPointerCapture so it works on mobile touch, multi-touch,
 * tablets, AND desktop mouse drag without losing grip when sliding past the ring.
 */
export const VirtualJoystick: React.FC<VirtualJoystickProps> = ({
  onMove,
  label = 'WALK',
  accentColor = '#38bdf8',
  size = 108,
}) => {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const knobRef = useRef<HTMLDivElement | null>(null);
  const activePtrRef = useRef<number | null>(null);
  const centerRef = useRef<{ cx: number; cy: number; maxR: number }>({
    cx: 0,
    cy: 0,
    maxR: size * 0.34,
  });

  const updateKnob = (clientX: number, clientY: number) => {
    const { cx, cy, maxR } = centerRef.current;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR && dist > 0) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    if (knobRef.current) {
      knobRef.current.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
    }
    onMove(dx / maxR, dy / maxR);
  };

  const resetKnob = () => {
    activePtrRef.current = null;
    if (knobRef.current) {
      knobRef.current.style.transform = 'translate3d(0px, 0px, 0)';
    }
    onMove(0, 0);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    centerRef.current = {
      cx: rect.left + rect.width * 0.5,
      cy: rect.top + rect.height * 0.5,
      maxR: rect.width * 0.34,
    };
    activePtrRef.current = e.pointerId;
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // ignore if unsupported
    }
    updateKnob(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePtrRef.current !== e.pointerId) return;
    e.stopPropagation();
    e.preventDefault();
    updateKnob(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePtrRef.current !== e.pointerId) return;
    e.stopPropagation();
    try {
      baseRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    resetKnob();
  };

  return (
    <div
      ref={baseRef}
      role="application"
      aria-label="Walk Joystick"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      style={{
        width: size,
        height: size,
        borderColor: accentColor,
      }}
      className="relative rounded-full bg-slate-950/60 border-2 shadow-[0_6px_22px_rgba(0,0,0,0.45)] flex items-center justify-center touch-none select-none cursor-grab active:cursor-grabbing"
    >
      {/* Subtle cross directional guides */}
      <ChevronUp className="pointer-events-none absolute top-1.5 w-3.5 h-3.5 text-white/45" />
      <ChevronDown className="pointer-events-none absolute bottom-1.5 w-3.5 h-3.5 text-white/45" />
      <ChevronLeft className="pointer-events-none absolute left-1.5 w-3.5 h-3.5 text-white/45" />
      <ChevronRight className="pointer-events-none absolute right-1.5 w-3.5 h-3.5 text-white/45" />

      {/* Inner gliding thumb knob (direct DOM transform = zero React re-renders) */}
      <div
        ref={knobRef}
        style={{
          width: Math.round(size * 0.44),
          height: Math.round(size * 0.44),
          borderColor: accentColor,
          willChange: 'transform',
        }}
        className="pointer-events-none rounded-full bg-white/85 border-2 shadow-[0_4px_12px_rgba(0,0,0,0.4)] flex items-center justify-center"
      >
        <span className="text-[9px] font-mono font-bold text-slate-900 tracking-wider">
          {label}
        </span>
      </div>
    </div>
  );
};
