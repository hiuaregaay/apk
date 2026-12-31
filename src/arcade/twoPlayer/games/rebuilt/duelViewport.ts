/**
 * Shared full-bleed viewport helper for 2P portrait duels.
 * Keeps the logical 720×960 arena uncropped while letting painted outer worlds
 * bleed edge-to-edge across any phone or tablet aspect ratio (zero letterbox bars).
 */
export function fitFullBleedCanvas(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  logicalW = 720,
  logicalH = 960,
): () => void {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cssW = Math.max(1, Math.round(rect.width));
  const cssH = Math.max(1, Math.round(rect.height));
  const targetW = Math.round(cssW * dpr);
  const targetH = Math.round(cssH * dpr);

  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const scale = Math.min(cssW / logicalW, cssH / logicalH);
  const ox = (cssW - logicalW * scale) * 0.5;
  const oy = (cssH - logicalH * scale) * 0.5;
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  return () => {
    ctx.restore();
  };
}
