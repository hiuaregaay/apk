import React, { useEffect, useRef } from 'react';
import { drawCharacter25D } from '../engine/canvas25d';
import { CharacterId, PlayerColorSpec } from '../types';

interface CharacterPreview2DProps {
  characterId: CharacterId;
  color: PlayerColorSpec;
}

export const CharacterPreview2D: React.FC<CharacterPreview2DProps> = ({ characterId, color }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = 160;
    const h = 112;
    canvas.width = w * dpr;
    canvas.height = h * dpr;

    let rafId = 0;
    const start = performance.now();

    const draw = () => {
      const t = (performance.now() - start) / 1000;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // Soft studio pedestal glow
      const grad = ctx.createRadialGradient(w / 2, h * 0.72, 6, w / 2, h * 0.72, 62);
      grad.addColorStop(0, color.glowHex);
      grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      const angle = t * 1.1;
      drawCharacter25D(ctx, {
        x: w / 2,
        y: h * 0.64,
        facingX: Math.cos(angle) * 0.45,
        facingY: 0.9,
        vx: 40,
        vy: 0,
        radius: 22,
        time: t,
        characterId,
        color,
        alive: true,
        scale: 1.18,
      });

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [characterId, color]);

  return (
    <div className="relative w-full h-28 rounded-xl overflow-hidden bg-slate-900 border-2 border-zinc-900 flex items-center justify-center">
      <canvas ref={canvasRef} className="w-[160px] h-[112px]" />
    </div>
  );
};
