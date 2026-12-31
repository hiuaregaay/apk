export class SharedCamera {
  public x = 0;
  public y = 0;
  public zoom = 1;
  private shakeAmp = 0;
  private hitStopTimer = 0;

  public get shakeAmount(): number {
    return this.shakeAmp;
  }

  public get isHitStopped(): boolean {
    return this.hitStopTimer > 0;
  }

  public triggerHitStop(seconds = 0.055): void {
    this.hitStopTimer = Math.max(this.hitStopTimer, seconds);
  }

  public consumeHitStop(dt: number): boolean {
    if (this.hitStopTimer <= 0) return false;
    this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
    return true;
  }

  public reset(x = 0, y = 0, zoom = 1): void {
    this.x = x;
    this.y = y;
    this.zoom = zoom;
    this.shakeAmp = 0;
    this.hitStopTimer = 0;
  }

  public addShake(amount: number, enabled = true): void {
    if (!enabled) return;
    this.shakeAmp = Math.min(28, Math.max(this.shakeAmp, amount));
  }

  public decayShake(dt: number): void {
    if (this.shakeAmp > 0) {
      this.shakeAmp = Math.max(0, this.shakeAmp - dt * 38);
    }
  }

  public update(
    targets: { x: number; y: number }[],
    worldWidth: number,
    worldHeight: number,
    viewportW: number,
    viewportH: number,
    dt: number,
    minZoom = 0.85,
    maxZoom = 1.24,
  ): void {
    if (targets.length === 0) {
      this.x += (worldWidth / 2 - this.x) * Math.min(1, dt * 5);
      this.y += (worldHeight / 2 - this.y) * Math.min(1, dt * 5);
    } else {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const t of targets) {
        if (t.x < minX) minX = t.x;
        if (t.x > maxX) maxX = t.x;
        if (t.y < minY) minY = t.y;
        if (t.y > maxY) maxY = t.y;
      }

      const cx = (minX + maxX) / 2;
      const cy = (minY + maxY) / 2;
      this.x += (cx - this.x) * Math.min(1, dt * 6);
      this.y += (cy - this.y) * Math.min(1, dt * 6);

      const spanX = Math.max(360, maxX - minX + 320);
      const spanY = Math.max(240, maxY - minY + 240);
      const fitScale = Math.min(viewportW / spanX, viewportH / spanY);
      const baseScale = Math.min(viewportW / worldWidth, viewportH / worldHeight);
      const targetZoom = Math.max(minZoom, Math.min(maxZoom, fitScale / Math.max(0.01, baseScale)));
      this.zoom += (targetZoom - this.zoom) * Math.min(1, dt * 4);
    }

    this.shakeAmp = Math.max(0, this.shakeAmp - dt * 38);
  }

  public applyTransform(
    ctx: CanvasRenderingContext2D,
    worldWidth: number,
    worldHeight: number,
    viewportW: number,
    viewportH: number,
  ): void {
    const baseScale = Math.min(viewportW / worldWidth, viewportH / worldHeight);
    const scale = baseScale * this.zoom;
    const sx = (Math.random() - 0.5) * this.shakeAmp;
    const sy = (Math.random() - 0.5) * this.shakeAmp;

    ctx.translate(viewportW / 2 + sx, viewportH / 2 + sy);
    ctx.scale(scale, scale);
    ctx.translate(-this.x, -this.y);
  }
}
