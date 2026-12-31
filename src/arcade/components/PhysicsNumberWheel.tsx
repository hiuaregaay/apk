import React, { useEffect, useRef, useState } from 'react';
import { ArcadeAudio } from '../audio/ArcadeAudio';
import { AuraId, HeadgearId, WeaponId } from '../types';
import { StickmanIcon } from './StickmanBadge';

const WHEEL_PALETTE: { base: string; rim: string; hub: string }[] = [
  { base: '#E11D48', rim: '#FB7185', hub: '#881337' }, // 1 - Ruby Crimson
  { base: '#EA580C', rim: '#FB923C', hub: '#7C2D12' }, // 2 - Tangerine
  { base: '#EAB308', rim: '#FDE047', hub: '#854D0E' }, // 3 - Gold Amber
  { base: '#16A34A', rim: '#4ADE80', hub: '#14532D' }, // 4 - Emerald Green
  { base: '#0891B2', rim: '#22D3EE', hub: '#164E63' }, // 5 - Turquoise
  { base: '#2563EB', rim: '#60A5FA', hub: '#1E3A8A' }, // 6 - Royal Sapphire
  { base: '#4F46E5', rim: '#818CF8', hub: '#312E81' }, // 7 - Deep Indigo
  { base: '#DB2777', rim: '#F472B6', hub: '#831843' }, // 8 - Magenta Rose
  { base: '#9333EA', rim: '#C084FC', hub: '#581C87' }, // 9 - Imperial Purple
];

const INK = '#111111';
const NUM_SLICES = 9;
const SEG_RAD = (Math.PI * 2) / NUM_SLICES;
const FLAPPER_WORLD_ANGLE = -Math.PI / 2;

// Exact shared physics & render constants
const CANVAS_LOGICAL_SIZE = 216;
const WHEEL_CX = 108;
const WHEEL_CY = 117;
const WHEEL_R = 85;
const PEG_ORBIT_R = WHEEL_R - 6;
const PEG_RADIUS = 4.5;
const FLAPPER_MOUNT_OFFSET = WHEEL_R + 12; // distance from wheel center to top brass pivot
const FLAPPER_LENGTH = 26;
const SUBSTEPS = 8;

interface PhysicsNumberWheelProps {
  playerIndex: number;
  playerColor: string;
  isBot: boolean;
  isRollOff: boolean;
  headgear?: HeadgearId;
  aura?: AuraId;
  weapon?: WeaponId;
  usedRolls?: number[];
  autoSpinDelayMs?: number;
  flippedForTopPlayer?: boolean;
  disabled?: boolean;
  audio: ArcadeAudio;
  onSpinStart?: () => void;
  onSpinSettled: (value: number) => void;
}

function getSliceUnderFlapper(wheelAngle: number): {
  sliceIdx: number;
  frac: number;
} {
  const rel =
    (((FLAPPER_WORLD_ANGLE - wheelAngle) % (Math.PI * 2)) + Math.PI * 2) %
    (Math.PI * 2);
  const pegPos = rel / SEG_RAD;
  const sliceIdx = Math.floor(pegPos) % NUM_SLICES;
  const frac = pegPos - Math.floor(pegPos);
  return { sliceIdx, frac };
}

function shortestAngleDiff(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export const PhysicsNumberWheel: React.FC<PhysicsNumberWheelProps> = ({
  playerIndex,
  playerColor,
  isBot,
  isRollOff,
  headgear,
  aura,
  weapon,
  usedRolls = [],
  autoSpinDelayMs,
  flippedForTopPlayer = false,
  disabled = false,
  audio,
  onSpinStart,
  onSpinSettled,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<'idle' | 'spinning' | 'tie_respin' | 'settled'>('idle');
  const [liveValue, setLiveValue] = useState<number>(1);
  const [finalValue, setFinalValue] = useState<number | null>(null);

  const physRef = useRef({
    wheelAngle: Math.random() * Math.PI * 2,
    angularVel: 0,
    flapperAngle: 0,
    flapperVel: 0,
    contactPegIdx: -1,
    contactSide: 1 as 1 | -1,
    maxContactDeflect: 0,
    settleQuietSec: 0,
    lastSliceIdx: -1,
    lastTickAt: 0,
    tickCounter: 0,
    popStartAt: 0,
    phase: 'idle' as 'idle' | 'spinning' | 'tie_respin' | 'settled',
  });

  const dragRef = useRef({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    lastAngle: 0,
    lastTime: 0,
    smoothedVel: 0,
    totalMovePx: 0,
  });

  const callbacksRef = useRef({
    onSpinStart,
    onSpinSettled,
    usedRolls,
    isRollOff,
    audio,
  });
  callbacksRef.current = {
    onSpinStart,
    onSpinSettled,
    usedRolls,
    isRollOff,
    audio,
  };

  const timersRef = useRef<number[]>([]);

  const dirtyRef = useRef(true);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  // Reset physics when active player or phase changes
  useEffect(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    const p = physRef.current;
    p.angularVel = 0;
    p.flapperAngle = 0;
    p.flapperVel = 0;
    p.contactPegIdx = -1;
    p.settleQuietSec = 0;
    p.phase = 'idle';
    p.lastSliceIdx = getSliceUnderFlapper(p.wheelAngle).sliceIdx;
    dragRef.current.active = false;
    dirtyRef.current = true;
    setPhase('idle');
    setFinalValue(null);
    setLiveValue(p.lastSliceIdx + 1);
  }, [playerIndex, isRollOff]);

  const launchSpin = (impulse?: number) => {
    const p = physRef.current;
    if (disabled || p.phase === 'spinning' || p.phase === 'settled') return;
    callbacksRef.current.audio.unlock();
    callbacksRef.current.audio.playPowerup();
    if (p.phase === 'idle') {
      callbacksRef.current.onSpinStart?.();
    }
    p.phase = 'spinning';
    p.settleQuietSec = 0;
    p.angularVel = impulse ?? 23 + Math.random() * 13;
    p.lastSliceIdx = getSliceUnderFlapper(p.wheelAngle).sliceIdx;
    dirtyRef.current = true;
    setPhase('spinning');
    setFinalValue(null);
  };

  // Automatic AI Bot spin trigger
  useEffect(() => {
    if (!isBot || disabled || typeof autoSpinDelayMs !== 'number') return;
    const id = window.setTimeout(() => {
      if (physRef.current.phase === 'idle') {
        launchSpin(22 + Math.random() * 14);
      }
    }, autoSpinDelayMs);
    timersRef.current.push(id);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playerIndex, isBot, disabled, autoSpinDelayMs, isRollOff]);

  // Interactive Pointer Grab + Real-Time Tangential Flick Simulation
  const getCanvasLocalPoint = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { lx: WHEEL_CX, ly: WHEEL_CY };
    const rect = canvas.getBoundingClientRect();
    const scaleX = CANVAS_LOGICAL_SIZE / Math.max(1, rect.width);
    const scaleY = CANVAS_LOGICAL_SIZE / Math.max(1, rect.height);
    let lx = (clientX - rect.left) * scaleX;
    let ly = (clientY - rect.top) * scaleY;
    // Account for CSS rotate-180 when facing P1/P2
    if (flippedForTopPlayer) {
      lx = CANVAS_LOGICAL_SIZE - lx;
      ly = CANVAS_LOGICAL_SIZE - ly;
    }
    return { lx, ly };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const p = physRef.current;
    if (disabled || isBot || p.phase !== 'idle') return;
    callbacksRef.current.audio.unlock();
    const { lx, ly } = getCanvasLocalPoint(e.clientX, e.clientY);
    const ang = Math.atan2(ly - WHEEL_CY, lx - WHEEL_CX);
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastAngle: ang,
      lastTime: performance.now(),
      smoothedVel: 0,
      totalMovePx: 0,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = dragRef.current;
    if (!d.active || d.pointerId !== e.pointerId) return;
    const now = performance.now();
    const dt = Math.max(0.004, (now - d.lastTime) / 1000);
    const { lx, ly } = getCanvasLocalPoint(e.clientX, e.clientY);
    const ang = Math.atan2(ly - WHEEL_CY, lx - WHEEL_CX);
    const dAng = shortestAngleDiff(ang, d.lastAngle);

    d.totalMovePx += Math.hypot(e.clientX - d.startX, e.clientY - d.startY);
    d.startX = e.clientX;
    d.startY = e.clientY;
    d.lastAngle = ang;
    d.lastTime = now;

    physRef.current.wheelAngle += dAng;
    const instVel = Math.max(-44, Math.min(44, dAng / dt));
    d.smoothedVel = d.smoothedVel * 0.55 + instVel * 0.45;
    dirtyRef.current = true;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = dragRef.current;
    if (!d.active || d.pointerId !== e.pointerId) return;
    d.active = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const p = physRef.current;
    if (disabled || isBot || p.phase !== 'idle') return;

    // Small tap -> full lively spin; real drag flick -> launch with true flick angular velocity!
    if (d.totalMovePx < 14) {
      launchSpin(23 + Math.random() * 13);
    } else if (Math.abs(d.smoothedVel) >= 4.5) {
      const releaseVel = Math.max(-40, Math.min(40, d.smoothedVel));
      launchSpin(releaseVel);
    } else {
      // Gentle slow drag release without flick: coast briefly with remaining momentum
      if (Math.abs(d.smoothedVel) > 1.2) {
        launchSpin(Math.sign(d.smoothedVel) * 16);
      }
    }
  };

  // 60fps Substepped Rigid-Body Physics + Offscreen Cached Studio 3D Renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = CANVAS_LOGICAL_SIZE;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const pxSize = Math.round(size * dpr);
    canvas.width = pxSize;
    canvas.height = pxSize;

    const cx = WHEEL_CX;
    const cy = WHEEL_CY;
    const R = WHEEL_R;

    // Offscreen Cache 1: Static Ambient Shadow + Anodized Bezel + 12 Chrome Rivets + Gunmetal Well
    const bgCanvas = document.createElement('canvas');
    bgCanvas.width = pxSize;
    bgCanvas.height = pxSize;
    const bgCtx = bgCanvas.getContext('2d')!;
    bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const ambShadow = bgCtx.createRadialGradient(cx, cy + 7, R * 0.6, cx, cy + 7, R + 16);
    ambShadow.addColorStop(0, 'rgba(10, 14, 26, 0.52)');
    ambShadow.addColorStop(0.75, 'rgba(10, 14, 26, 0.24)');
    ambShadow.addColorStop(1, 'rgba(10, 14, 26, 0)');
    bgCtx.fillStyle = ambShadow;
    bgCtx.beginPath();
    bgCtx.arc(cx, cy + 7, R + 16, 0, Math.PI * 2);
    bgCtx.fill();

    const housingGrad = bgCtx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
    housingGrad.addColorStop(0, '#FFFFFF');
    housingGrad.addColorStop(0.18, playerColor);
    housingGrad.addColorStop(0.85, playerColor);
    housingGrad.addColorStop(1, '#0F172A');
    bgCtx.fillStyle = housingGrad;
    bgCtx.strokeStyle = INK;
    bgCtx.lineWidth = 3.5;
    bgCtx.beginPath();
    bgCtx.arc(cx, cy, R + 9, 0, Math.PI * 2);
    bgCtx.fill();
    bgCtx.stroke();

    for (let r = 0; r < 12; r++) {
      const ra = (r / 12) * Math.PI * 2;
      const rx = cx + Math.cos(ra) * (R + 4.5);
      const ry = cy + Math.sin(ra) * (R + 4.5);
      bgCtx.fillStyle = '#E2E8F0';
      bgCtx.strokeStyle = '#1E293B';
      bgCtx.lineWidth = 1.2;
      bgCtx.beginPath();
      bgCtx.arc(rx, ry, 2.2, 0, Math.PI * 2);
      bgCtx.fill();
      bgCtx.stroke();
    }

    bgCtx.fillStyle = '#1E293B';
    bgCtx.beginPath();
    bgCtx.arc(cx, cy, R + 1, 0, Math.PI * 2);
    bgCtx.fill();

    const pivotX = cx;
    const pivotY = cy - FLAPPER_MOUNT_OFFSET;
    const bracketGrad = bgCtx.createLinearGradient(pivotX - 14, pivotY - 12, pivotX + 14, pivotY + 6);
    bracketGrad.addColorStop(0, '#FEF08A');
    bracketGrad.addColorStop(0.5, '#D97706');
    bracketGrad.addColorStop(1, '#78350F');
    bgCtx.fillStyle = bracketGrad;
    bgCtx.strokeStyle = INK;
    bgCtx.lineWidth = 2.6;
    bgCtx.beginPath();
    bgCtx.roundRect(pivotX - 13, pivotY - 11, 26, 16, 6);
    bgCtx.fill();
    bgCtx.stroke();

    // Offscreen Cache 2: Rotating 9-Wedge Glossy Wheel Face + Spokes + Embossed Numbers + Chrome Pegs
    const diskSize = R * 2 + 16;
    const diskCenter = diskSize / 2;
    const diskCanvas = document.createElement('canvas');
    diskCanvas.width = Math.round(diskSize * dpr);
    diskCanvas.height = Math.round(diskSize * dpr);
    const dCtx = diskCanvas.getContext('2d')!;
    dCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    dCtx.translate(diskCenter, diskCenter);

    for (let i = 0; i < NUM_SLICES; i++) {
      const a0 = i * SEG_RAD;
      const a1 = (i + 1) * SEG_RAD;
      const midA = a0 + SEG_RAD / 2;
      const pal = WHEEL_PALETTE[i];

      const wedgeGrad = dCtx.createRadialGradient(
        Math.cos(midA) * R * 0.52,
        Math.sin(midA) * R * 0.52,
        4,
        0,
        0,
        R,
      );
      wedgeGrad.addColorStop(0, pal.rim);
      wedgeGrad.addColorStop(0.55, pal.base);
      wedgeGrad.addColorStop(1, pal.hub);

      dCtx.fillStyle = wedgeGrad;
      dCtx.beginPath();
      dCtx.moveTo(0, 0);
      dCtx.arc(0, 0, R - 1, a0, a1);
      dCtx.closePath();
      dCtx.fill();

      dCtx.strokeStyle = '#FEF08A';
      dCtx.lineWidth = 2.2;
      dCtx.beginPath();
      dCtx.moveTo(0, 0);
      dCtx.lineTo(Math.cos(a0) * (R - 2), Math.sin(a0) * (R - 2));
      dCtx.stroke();

      dCtx.strokeStyle = 'rgba(17, 17, 17, 0.55)';
      dCtx.lineWidth = 1;
      dCtx.beginPath();
      dCtx.moveTo(0, 0);
      dCtx.lineTo(Math.cos(a0) * (R - 2), Math.sin(a0) * (R - 2));
      dCtx.stroke();

      dCtx.save();
      dCtx.rotate(midA + Math.PI / 2);
      dCtx.font = '900 22px "Fredoka", sans-serif';
      dCtx.textAlign = 'center';
      dCtx.textBaseline = 'middle';
      const numStr = String(i + 1);
      const textY = -(R * 0.65);

      dCtx.fillStyle = 'rgba(0,0,0,0.45)';
      dCtx.fillText(numStr, 1.5, textY + 2);

      dCtx.strokeStyle = INK;
      dCtx.lineWidth = 4.2;
      dCtx.lineJoin = 'round';
      dCtx.strokeText(numStr, 0, textY);

      dCtx.fillStyle = '#FFFFFF';
      dCtx.fillText(numStr, 0, textY);
      dCtx.restore();
    }

    for (let i = 0; i < NUM_SLICES; i++) {
      const pegA = i * SEG_RAD;
      const px = Math.cos(pegA) * PEG_ORBIT_R;
      const py = Math.sin(pegA) * PEG_ORBIT_R;

      dCtx.fillStyle = 'rgba(0,0,0,0.42)';
      dCtx.beginPath();
      dCtx.arc(px + 1.5, py + 2.2, PEG_RADIUS + 0.5, 0, Math.PI * 2);
      dCtx.fill();

      const pegGrad = dCtx.createRadialGradient(px - 1.5, py - 1.5, 0.5, px, py, PEG_RADIUS);
      pegGrad.addColorStop(0, '#FFFFFF');
      pegGrad.addColorStop(0.45, '#CBD5E1');
      pegGrad.addColorStop(1, '#334155');
      dCtx.fillStyle = pegGrad;
      dCtx.strokeStyle = INK;
      dCtx.lineWidth = 1.6;
      dCtx.beginPath();
      dCtx.arc(px, py, PEG_RADIUS, 0, Math.PI * 2);
      dCtx.fill();
      dCtx.stroke();
    }

    // Offscreen Cache 3: Stationary Rim Shadow Vignette + Studio Dome Glare
    const glassCanvas = document.createElement('canvas');
    glassCanvas.width = pxSize;
    glassCanvas.height = pxSize;
    const gCtx = glassCanvas.getContext('2d')!;
    gCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const innerShadow = gCtx.createRadialGradient(cx, cy, R - 14, cx, cy, R);
    innerShadow.addColorStop(0, 'rgba(0,0,0,0)');
    innerShadow.addColorStop(1, 'rgba(0,0,0,0.38)');
    gCtx.fillStyle = innerShadow;
    gCtx.beginPath();
    gCtx.arc(cx, cy, R, 0, Math.PI * 2);
    gCtx.fill();

    const domeGlare = gCtx.createRadialGradient(cx - R * 0.28, cy - R * 0.38, 4, cx, cy, R);
    domeGlare.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
    domeGlare.addColorStop(0.45, 'rgba(255, 255, 255, 0.05)');
    domeGlare.addColorStop(1, 'rgba(255, 255, 255, 0)');
    gCtx.fillStyle = domeGlare;
    gCtx.beginPath();
    gCtx.arc(cx, cy, R, 0, Math.PI * 2);
    gCtx.fill();

    let lastNow = performance.now();
    let raf = 0;
    dirtyRef.current = true;

    const loop = () => {
      const now = performance.now();
      const dt = Math.min(0.032, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;

      const p = physRef.current;
      const dragging = dragRef.current.active;
      const { audio: aud, isRollOff: rollOff, usedRolls: taken, onSpinSettled: settledCb } =
        callbacksRef.current;

      const hasMotion =
        p.phase === 'spinning' ||
        p.phase === 'tie_respin' ||
        dragging ||
        Math.abs(p.flapperAngle) > 0.002 ||
        Math.abs(p.flapperVel) > 0.01;

      const isPopAnimating = p.phase === 'settled' && now - p.popStartAt < 340;

      if (!hasMotion && !isPopAnimating && !dirtyRef.current) {
        raf = requestAnimationFrame(loop);
        return;
      }
      dirtyRef.current = false;

      if (hasMotion) {
        const subDt = dt / SUBSTEPS;

        for (let s = 0; s < SUBSTEPS; s++) {
          if (p.phase === 'spinning' && !dragging) {
            const viscousDrag = 0.68;
            p.angularVel *= Math.exp(-viscousDrag * subDt);
            const dryFriction = 0.36;
            if (Math.abs(p.angularVel) > dryFriction * subDt) {
              p.angularVel -= Math.sign(p.angularVel) * dryFriction * subDt;
            } else {
              p.angularVel = 0;
            }
            p.wheelAngle += p.angularVel * subDt;
          }

          const kSpring = 460;
          const cDamp = 15.5;
          p.flapperVel += (-kSpring * p.flapperAngle - cDamp * p.flapperVel) * subDt;
          p.flapperAngle += p.flapperVel * subDt;
          p.flapperAngle = Math.max(-1.26, Math.min(1.26, p.flapperAngle));

          const ux = -Math.sin(p.flapperAngle);
          const uy = Math.cos(p.flapperAngle);
          const nx = Math.cos(p.flapperAngle);
          const ny = Math.sin(p.flapperAngle);

          let touchingPegIdx = -1;
          for (let i = 0; i < NUM_SLICES; i++) {
            const pegAng = p.wheelAngle + i * SEG_RAD;
            const px = PEG_ORBIT_R * Math.cos(pegAng);
            const py = PEG_ORBIT_R * Math.sin(pegAng) + FLAPPER_MOUNT_OFFSET;

            if (py < -6 || py > FLAPPER_LENGTH + 14 || Math.abs(px) > FLAPPER_LENGTH + 14) {
              continue;
            }

            const proj = px * ux + py * uy;
            const perp = px * nx + py * ny;
            const halfW = 4.0 - 1.8 * Math.min(1, Math.max(0, proj) / FLAPPER_LENGTH);
            const minDist = PEG_RADIUS + halfW;

            if (proj > 3 && proj < FLAPPER_LENGTH + PEG_RADIUS * 0.6 && Math.abs(perp) < minDist) {
              touchingPegIdx = i;

              let side: 1 | -1;
              if (p.contactPegIdx === i) {
                side = p.contactSide;
              } else {
                side =
                  Math.abs(perp) > 1.25
                    ? perp >= 0
                      ? 1
                      : -1
                    : p.angularVel >= 0
                      ? -1
                      : 1;
                p.contactPegIdx = i;
                p.contactSide = side;
                p.maxContactDeflect = Math.abs(p.flapperAngle);
              }

              const pen = side === 1 ? minDist - perp : minDist + perp;
              if (pen > 0) {
                p.flapperAngle += side * (pen / Math.max(9, proj)) * 0.88;
                p.flapperAngle = Math.max(-1.26, Math.min(1.26, p.flapperAngle));
                const impactSpeed = Math.max(Math.abs(p.flapperVel), Math.abs(p.angularVel) * 2.35);
                p.flapperVel = side * impactSpeed;
                p.maxContactDeflect = Math.max(p.maxContactDeflect, Math.abs(p.flapperAngle));

                if (p.phase === 'spinning' && !dragging) {
                  const springTorque = 3.2 + Math.abs(p.flapperAngle) * 15.0 + pen * 0.85;
                  p.angularVel += side * Math.min(15, springTorque) * subDt;
                }
              }
              break;
            }
          }

          if (p.contactPegIdx !== -1 && touchingPegIdx === -1) {
            const snapPower = Math.max(0.18, p.maxContactDeflect);
            p.flapperVel += -Math.sign(p.flapperAngle || 1) * (4.5 + snapPower * 8);
            if (now - p.lastTickAt > 28) {
              p.lastTickAt = now;
              p.tickCounter += 1;
              aud.playSpinnerTick(p.tickCounter, 0.45 + snapPower * 1.15);
            }
            p.contactPegIdx = -1;
            p.maxContactDeflect = 0;
          }
        }
      }

      const curUnder = getSliceUnderFlapper(p.wheelAngle);
      if (curUnder.sliceIdx !== p.lastSliceIdx) {
        p.lastSliceIdx = curUnder.sliceIdx;
        setLiveValue(curUnder.sliceIdx + 1);
      }

      if (p.phase === 'spinning' && !dragging) {
        if (
          Math.abs(p.angularVel) < 0.048 &&
          p.contactPegIdx === -1 &&
          Math.abs(p.flapperAngle) < 0.14
        ) {
          p.settleQuietSec += dt;
        } else {
          p.settleQuietSec = 0;
        }

        if (p.settleQuietSec >= 0.14) {
          p.angularVel = 0;
          const resultVal = curUnder.sliceIdx + 1;
          setLiveValue(resultVal);

          if (rollOff && taken.includes(resultVal)) {
            p.phase = 'tie_respin';
            dirtyRef.current = true;
            setPhase('tie_respin');
            aud.playHit();
            const tId = window.setTimeout(() => {
              if (physRef.current.phase === 'tie_respin') {
                p.phase = 'spinning';
                p.settleQuietSec = 0;
                p.angularVel = 22 + Math.random() * 11;
                dirtyRef.current = true;
                setPhase('spinning');
              }
            }, 520);
            timersRef.current.push(tId);
          } else {
            p.phase = 'settled';
            p.popStartAt = now;
            dirtyRef.current = true;
            setPhase('settled');
            setFinalValue(resultVal);
            aud.playCoin();
            const tId = window.setTimeout(() => {
              settledCb(resultVal);
            }, 640);
            timersRef.current.push(tId);
          }
        }
      }

      // =========================================================================
      // FAST COMPOSITED RENDER PASS (Cached Layers + Dynamic Hub & Flapper)
      // =========================================================================
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      // 1. Static bezel & rivets layer
      ctx.drawImage(bgCanvas, 0, 0, size, size);

      // 2. Rotated pre-baked 9-wedge disk + pegs
      const curSliceIdx = curUnder.sliceIdx;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(p.wheelAngle);
      ctx.drawImage(diskCanvas, -diskCenter, -diskCenter, diskSize, diskSize);

      if (p.phase === 'settled') {
        const a0 = curSliceIdx * SEG_RAD;
        const a1 = (curSliceIdx + 1) * SEG_RAD;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, R - 1, a0, a1);
        ctx.closePath();
        ctx.fill();
      }

      if (Math.abs(p.angularVel) > 9) {
        const blurAlpha = Math.min(0.28, (Math.abs(p.angularVel) - 9) * 0.012);
        ctx.strokeStyle = `rgba(255, 255, 255, ${blurAlpha})`;
        ctx.lineWidth = 14;
        ctx.beginPath();
        ctx.arc(0, 0, R * 0.62, 0, Math.PI * 0.85);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, R * 0.62, Math.PI, Math.PI * 1.85);
        ctx.stroke();
      }
      ctx.restore();

      // 3. Stationary studio rim shadow & dome glare
      ctx.drawImage(glassCanvas, 0, 0, size, size);

      // 4. Center Hub Medallion
      const hubPop =
        p.phase === 'settled'
          ? 1 + Math.sin(Math.min(1, (now - p.popStartAt) / 280) * Math.PI) * 0.22
          : 1;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(hubPop, hubPop);

      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.beginPath();
      ctx.arc(0, 3, 27, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#CBD5E1';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 27, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = p.phase === 'settled' ? '#FFCC00' : '#FFFDF7';
      ctx.strokeStyle = playerColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 20.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = INK;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (p.phase === 'idle' && !dragging) {
        ctx.font = '900 12px "Fredoka", sans-serif';
        ctx.fillText(isBot ? 'BOT' : 'SPIN', 0, 1);
      } else {
        ctx.font = '900 24px "Fredoka", sans-serif';
        ctx.fillText(String(curUnder.sliceIdx + 1), 0, 1.5);
      }
      ctx.restore();

      // 5. Cast shadow & physical hinged flapper tongue
      ctx.save();
      ctx.translate(pivotX + 2.5, pivotY + 4);
      ctx.rotate(p.flapperAngle);
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      ctx.moveTo(-7, 0);
      ctx.lineTo(7, 0);
      ctx.lineTo(2, FLAPPER_LENGTH + 1);
      ctx.lineTo(-2, FLAPPER_LENGTH + 1);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(pivotX, pivotY);
      ctx.rotate(p.flapperAngle);

      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-6.5, -2);
      ctx.lineTo(6.5, -2);
      ctx.lineTo(2.4, FLAPPER_LENGTH);
      ctx.lineTo(-2.4, FLAPPER_LENGTH);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.moveTo(-2, 4);
      ctx.lineTo(2, 4);
      ctx.lineTo(0.8, FLAPPER_LENGTH - 5);
      ctx.lineTo(-0.8, FLAPPER_LENGTH - 5);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.arc(0, 0, 5.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.restore();

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playerColor, isBot]);

  const isYellow = playerIndex === 3;
  const labelTextColor = isYellow ? '#111111' : '#FFFFFF';
  const showNumber = finalValue ?? liveValue;

  return (
    <div
      className={`flex flex-col items-center select-none transition-transform duration-200 ${
        flippedForTopPlayer ? 'rotate-180' : ''
      }`}
    >
      {/* Active Player Header Banner attached directly to Wheel */}
      <div
        className="mb-1 short-landscape:mb-0.5 px-3 py-1 short-landscape:px-2 short-landscape:py-0.5 rounded-full border-[3px] border-[#111111] shadow-[0_3px_0_#111111] flex items-center gap-1.5"
        style={{ backgroundColor: playerColor, color: labelTextColor }}
      >
        <div className="w-5 h-5 short-landscape:w-4 short-landscape:h-4 rounded-full bg-white border-[2px] border-[#111111] flex items-center justify-center shrink-0">
          <StickmanIcon
            color={playerColor}
            size={15}
            pose="cheer"
            isBot={isBot}
            headgear={headgear}
            aura={aura}
            weapon={weapon}
          />
        </div>
        <span className="font-display font-bold text-xs short-landscape:text-[10px] whitespace-nowrap">
          {phase === 'tie_respin'
            ? 'TIE! RE-SPIN!'
            : phase === 'settled'
              ? `SPUN ${showNumber}!`
              : phase === 'spinning'
                ? `P${playerIndex + 1}`
                : isBot
                  ? `P${playerIndex + 1} · BOT`
                  : `P${playerIndex + 1} · SPIN`}
        </span>
      </div>

      {/* Hyper-Realistic Interactive Physical Wheel Canvas (Supports Touch/Mouse Flick OR Tap!) */}
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`w-[228px] h-[228px] sm:w-[272px] sm:h-[272px] short-landscape:w-[164px] short-landscape:h-[164px] tablet-landscape:w-[224px] tablet-landscape:h-[224px] block touch-none drop-shadow-[0_14px_24px_rgba(0,0,0,0.55)] ${
          !isBot && phase === 'idle' && !disabled
            ? 'cursor-grab active:cursor-grabbing hover:scale-[1.03] transition-transform'
            : 'cursor-default'
        }`}
        aria-label={`Player ${playerIndex + 1} Hyper-Realistic 1 to 9 Wheel`}
      />
    </div>
  );
};
