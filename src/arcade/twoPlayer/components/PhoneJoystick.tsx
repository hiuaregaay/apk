import React, { useRef, useState } from 'react';

interface PhoneJoystickProps {
  color?: string;
  colorHex?: string;
  label: string;
  /** When true, flips knob visual transform inside a rotate-180 parent; onChange always emits screen-space (dx, dy). */
  invertForFlip?: boolean;
  flipped?: boolean;
  size?: 'sm' | 'md';
  onChange: (dx: number, dy: number) => void;
}

export const PhoneJoystick: React.FC<PhoneJoystickProps> = ({
  color,
  colorHex,
  label,
  invertForFlip,
  flipped,
  size = 'md',
  onChange,
}) => {
  const resolvedColor = color ?? colorHex ?? '#29B6F6';
  const resolvedFlip = Boolean(invertForFlip ?? flipped ?? false);
  const padRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const pidRef = useRef<number | null>(null);
  const [active, setActive] = useState(false);
  const R = size === 'sm' ? 31 : 36;

  const setKnobPos = (x: number, y: number) => {
    if (knobRef.current) {
      knobRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    }
  };

  const apply = (cx: number, cy: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    let dx = cx - (rect.left + rect.width / 2);
    let dy = cy - (rect.top + rect.height / 2);
    const d = Math.hypot(dx, dy);
    if (d > R) {
      dx = (dx / d) * R;
      dy = (dy / d) * R;
    }
    const vx = resolvedFlip ? -dx : dx;
    const vy = resolvedFlip ? -dy : dy;
    setKnobPos(vx, vy);
    if (!active) setActive(true);

    const nx = dx / R;
    const ny = dy / R;
    onChange(Math.abs(nx) < 0.14 ? 0 : nx, Math.abs(ny) < 0.14 ? 0 : ny);
  };

  const reset = () => {
    pidRef.current = null;
    setActive(false);
    setKnobPos(0, 0);
    onChange(0, 0);
  };

  const dim = size === 'sm' ? 'w-[84px] h-[84px] sm:w-[96px] sm:h-[96px]' : 'w-[96px] h-[96px] sm:w-[112px] sm:h-[112px]';
  const kDim = size === 'sm' ? 'w-9 h-9 sm:w-10 sm:h-10' : 'w-11 h-11 sm:w-12 sm:h-12';

  return (
    <div
      ref={padRef}
      role="application"
      aria-label={label}
      onPointerDown={(e) => {
        e.preventDefault();
        (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
        pidRef.current = e.pointerId;
        apply(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (pidRef.current !== e.pointerId) return;
        e.preventDefault();
        apply(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (pidRef.current === e.pointerId) reset();
      }}
      onPointerCancel={(e) => {
        if (pidRef.current === e.pointerId) reset();
      }}
      className={`relative ${dim} rounded-full bg-slate-900 border-[3px] select-none touch-none flex items-center justify-center shrink-0`}
      style={{
        borderColor: active ? resolvedColor : '#334155',
        boxShadow: active
          ? `0 0 16px ${resolvedColor}66, inset 0 4px 10px rgba(0,0,0,0.6)`
          : 'inset 0 4px 10px rgba(0,0,0,0.6)',
      }}
    >
      <span className="absolute top-1 text-[8px] text-slate-500 font-bold pointer-events-none">▲</span>
      <span className="absolute bottom-1 text-[8px] text-slate-500 font-bold pointer-events-none">▼</span>
      <span className="absolute left-1.5 text-[8px] text-slate-500 font-bold pointer-events-none">◀</span>
      <span className="absolute right-1.5 text-[8px] text-slate-500 font-bold pointer-events-none">▶</span>
      <div
        ref={knobRef}
        className={`${kDim} rounded-full border-[3px] border-zinc-950 shadow-[0_3px_0_#0f172a] pointer-events-none`}
        style={{
          background: `radial-gradient(circle at 35% 30%, #ffffff95, ${resolvedColor} 55%)`,
        }}
      />
    </div>
  );
};
