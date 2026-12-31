import React, { useEffect, useRef, useState } from 'react';
import Matter from 'matter-js';
import { TwoPlayerGameProps } from '../TwoPlayerProps';
import { OFFLINE_POKE_ROSTER_60, PokePartSpec, PokeSpecies } from '../three3d/pokeRoster60';

// Matter.js pixel scale per world unit
const PHYS_SCALE = 50;
const PLATFORM_WORLD_W = 6.2;
const PLATFORM_WORLD_H = 0.42;
const BEST_STORAGE_KEY = 'clashpop_pokestack_best_v1';

interface CachedSprite {
  canvas: HTMLCanvasElement;
  ready: boolean;
}

const spriteCache = new Map<number, CachedSprite>();

/** Extracts an accurate multi-slice silhouette collider directly from the local sprite alpha channel */
function extractSilhouetteParts(data: Uint8ClampedArray, size: number): PokePartSpec[] {
  const parts: PokePartSpec[] = [];
  const bands = 10;
  const bandH = size / bands;
  for (let b = 0; b < bands; b++) {
    const y0 = Math.floor(b * bandH);
    const y1 = Math.floor((b + 1) * bandH);
    const rowCols: boolean[] = Array(size).fill(false);
    for (let x = 0; x < size; x++) {
      for (let y = y0; y < y1; y++) {
        if (data[(y * size + x) * 4 + 3] > 28) {
          rowCols[x] = true;
          break;
        }
      }
    }
    let spanStart = -1;
    for (let x = 0; x <= size; x++) {
      const solid = x < size && rowCols[x];
      if (solid && spanStart < 0) {
        spanStart = x;
      } else if (!solid && spanStart >= 0) {
        const spanW = x - spanStart;
        if (spanW >= 5) {
          const cx = (spanStart + x) * 0.5;
          const cy = (y0 + y1) * 0.5;
          parts.push({
            kind: 'rect',
            dx: cx / size - 0.5,
            dy: cy / size - 0.5,
            rx: spanW / size,
            ry: (y1 - y0) / size,
          });
        }
        spanStart = -1;
      }
    }
  }
  return parts;
}

function getOutlinedPokeSprite(spec: PokeSpecies): CachedSprite {
  const existing = spriteCache.get(spec.id);
  if (existing) return existing;

  const size = 160;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Smooth round pill fallback only for the millisecond while local PNG decodes
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = spec.colorHex;
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const entry: CachedSprite = { canvas, ready: false };
  spriteCache.set(spec.id, entry);

  const img = new Image();
  img.onload = () => {
    let sx = 0;
    let sy = 0;
    let sw = img.width;
    let sh = img.height;

    try {
      const scan = document.createElement('canvas');
      scan.width = 128;
      scan.height = 128;
      const sctx = scan.getContext('2d')!;
      sctx.drawImage(img, 0, 0, 128, 128);
      const data = sctx.getImageData(0, 0, 128, 128).data;
      let minX = 128;
      let minY = 128;
      let maxX = 0;
      let maxY = 0;
      for (let y = 0; y < 128; y++) {
        for (let x = 0; x < 128; x++) {
          if (data[(y * 128 + x) * 4 + 3] > 20) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      if (maxX > minX + 6 && maxY > minY + 6) {
        sx = (minX / 128) * img.width;
        sy = (minY / 128) * img.height;
        sw = ((maxX - minX + 1) / 128) * img.width;
        sh = ((maxY - minY + 1) / 128) * img.height;
      }
    } catch {
      // ignore
    }

    ctx.clearRect(0, 0, size, size);
    const pad = 12;
    const drawW = size - pad * 2;
    const drawH = size - pad * 2;

    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const octx = off.getContext('2d')!;
    octx.drawImage(img, sx, sy, sw, sh, pad, pad, drawW, drawH);
    octx.globalCompositeOperation = 'source-in';
    octx.fillStyle = '#111111';
    octx.fillRect(0, 0, size, size);

    const outlineR = 4.5;
    for (let a = 0; a < 8; a++) {
      const ang = (a / 8) * Math.PI * 2;
      ctx.drawImage(off, Math.cos(ang) * outlineR, Math.sin(ang) * outlineR);
    }
    ctx.drawImage(img, sx, sy, sw, sh, pad, pad, drawW, drawH);
    entry.ready = true;

    try {
      const finalData = ctx.getImageData(0, 0, size, size).data;
      const sil = extractSilhouetteParts(finalData, size);
      if (sil.length > 0) {
        spec.silhouetteParts = sil;
      }
    } catch {
      // keep fallbackParts
    }
  };
  img.src = spec.artUrl;

  return entry;
}

function createMatterPokemonBody(
  spec: PokeSpecies,
  xWorld: number,
  yWorld: number,
  angleRad: number,
): { body: Matter.Body; comXWorld: number; comYWorld: number } {
  const partSpecs = spec.silhouetteParts && spec.silhouetteParts.length > 0 ? spec.silhouetteParts : spec.fallbackParts;
  const wPx = spec.w * PHYS_SCALE;
  const hPx = spec.h * PHYS_SCALE;

  // High grip (sticks nicely on landing) + live dynamic mass (can still be pushed/tilted/moved by subsequent Pokémon!)
  const parts: Matter.Body[] = partSpecs.map((pt) => {
    const px = pt.dx * wPx;
    const py = pt.dy * hPx;
    if (pt.kind === 'circle') {
      return Matter.Bodies.circle(px, py, Math.max(4, pt.rx * Math.min(wPx, hPx)), {
        friction: 0.96,
        frictionStatic: 1.0,
        restitution: 0.01,
        density: 0.0026,
      });
    }
    const rw = Math.max(6, pt.rx * wPx);
    const rh = Math.max(6, (pt.ry ?? 0.5) * hPx);
    return Matter.Bodies.rectangle(px, py, rw, rh, {
      friction: 0.96,
      frictionStatic: 1.0,
      restitution: 0.01,
      density: 0.0026,
      chamfer: { radius: Math.min(3.5, Math.min(rw, rh) * 0.22) },
    });
  });

  const body = Matter.Body.create({
    parts,
    friction: 0.96,
    frictionStatic: 1.0,
    restitution: 0.01,
    frictionAir: 0.025,
    slop: 0.04,
  });

  const comX = body.position.x;
  const comY = body.position.y;
  // Matter.js y increases downward (+y down), world y increases upward (+y up)
  const angleMatter = -angleRad;
  const cos = Math.cos(angleMatter);
  const sin = Math.sin(angleMatter);
  Matter.Body.setAngle(body, angleMatter);
  Matter.Body.setPosition(body, {
    x: xWorld * PHYS_SCALE + comX * cos - comY * sin,
    y: -yWorld * PHYS_SCALE + comX * sin + comY * cos,
  });

  return { body, comXWorld: comX / PHYS_SCALE, comYWorld: comY / PHYS_SCALE };
}

export const PokeStack2D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  paused = false,
  onScoreChange,
  onGameOver,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pausedRef = useRef(Boolean(paused));
  pausedRef.current = Boolean(paused);
  const [bestCount, setBestCount] = useState<number>(() => {
    try {
      const v = Number(localStorage.getItem(BEST_STORAGE_KEY) ?? '0');
      return Number.isFinite(v) ? v : 0;
    } catch {
      return 0;
    }
  });
  const bestRef = useRef(bestCount);

  const actionRef = useRef<{
    moveDir: number;
    dragX: number | null;
    rotate: boolean;
    drop: boolean;
  }>({
    moveDir: 0,
    dragX: null,
    rotate: false,
    drop: false,
  });

  const [hud, setHud] = useState<{
    turn: 1 | 2;
    stacked: number;
    w1: number;
    w2: number;
    currentSpec: PokeSpecies;
    phase: 'aim' | 'settling' | 'round_over';
    banner: string;
  }>({
    turn: 1,
    stacked: 0,
    w1: 0,
    w2: 0,
    currentSpec: OFFLINE_POKE_ROSTER_60[0],
    phase: 'aim',
    banner: 'BLUE DROP · KEEP THE TOWER BALANCED!',
  });

  const pointerDownRef = useRef(false);
  const callbacksRef = useRef({ onScoreChange, onGameOver, audio });
  callbacksRef.current = { onScoreChange, onGameOver, audio };

  // Pre-warm only the first 4 local sprites on mount so gameplay never stutters on mobile
  useEffect(() => {
    OFFLINE_POKE_ROSTER_60.slice(0, 4).forEach((s) => getOutlinedPokeSprite(s));
  }, []);

  // Keyboard support
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') actionRef.current.moveDir = -1;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') actionRef.current.moveDir = 1;
      if ((e.code === 'KeyR' || e.code === 'ArrowUp' || e.code === 'KeyW') && !e.repeat) {
        actionRef.current.rotate = true;
      }
      if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) {
        e.preventDefault();
        actionRef.current.drop = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'ArrowRight' || e.code === 'KeyD') {
        actionRef.current.moveDir = 0;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let viewW = Math.max(280, container.clientWidth);
    let viewH = Math.max(360, container.clientHeight);
    let dpr = Math.min(window.devicePixelRatio || 1, 1.15);

    const resize = () => {
      viewW = Math.max(280, container.clientWidth);
      viewH = Math.max(360, container.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 1.15);
      canvas.width = Math.round(viewW * dpr);
      canvas.height = Math.round(viewH * dpr);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const createPhysicsWorld = () => {
      const eng = Matter.Engine.create({
        gravity: { x: 0, y: 1.08, scale: 0.001 },
        positionIterations: 8,
        velocityIterations: 6,
      });
      // Thick static platform beam (top surface exactly at y = 0)
      const platBody = Matter.Bodies.rectangle(
        0,
        0.7 * PHYS_SCALE,
        PLATFORM_WORLD_W * PHYS_SCALE,
        1.4 * PHYS_SCALE,
        {
          isStatic: true,
          friction: 0.98,
          frictionStatic: 1.0,
          restitution: 0.01,
        },
      );
      Matter.World.add(eng.world, platBody);
      return eng;
    };

    let engine = createPhysicsWorld();

    interface StackedPiece {
      body: Matter.Body;
      spec: PokeSpecies;
      comXWorld: number;
      comYWorld: number;
      owner: 1 | 2;
      squashAge: number;
    }

    interface Particle2D {
      x: number;
      y: number;
      vx: number;
      vy: number;
      r: number;
      color: string;
      life: number;
      maxLife: number;
      isStar?: boolean;
      gravity?: number;
    }

    let pieces: StackedPiece[] = [];
    const particles: Particle2D[] = [];

    const spawnBurst = (wx: number, wy: number, color: string, count = 12, speed = 3.5) => {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.4 + Math.random() * 0.9);
        particles.push({
          x: wx,
          y: wy,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          r: 0.08 + Math.random() * 0.08,
          color: i % 3 === 0 ? '#FFFFFF' : color,
          life: 0.45 + Math.random() * 0.2,
          maxLife: 0.65,
          gravity: 5.5,
        });
      }
    };

    const spawnStarPuff = (wx: number, wy: number) => {
      const angles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
      for (const a of angles) {
        particles.push({
          x: wx + Math.cos(a) * 0.35,
          y: wy + Math.sin(a) * 0.35,
          vx: Math.cos(a) * 2.4,
          vy: Math.sin(a) * 2.4,
          r: 0.24,
          color: '#FFFFFF',
          life: 0.46,
          maxLife: 0.46,
          isStar: true,
          gravity: 0.6,
        });
      }
    };

    const shuffleDeck = (excludeId?: number) => {
      const pool = [...OFFLINE_POKE_ROSTER_60];
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      if (excludeId !== undefined && pool.length > 1 && pool[pool.length - 1].id === excludeId) {
        [pool[0], pool[pool.length - 1]] = [pool[pool.length - 1], pool[0]];
      }
      return pool;
    };

    let deck: PokeSpecies[] = shuffleDeck();
    const drawNextSpec = (): PokeSpecies => {
      if (deck.length === 0) deck = shuffleDeck(currentSpec?.id);
      const next = deck.pop()!;
      getOutlinedPokeSprite(next);
      return next;
    };

    let currentSpec = drawNextSpec();
    let turn: 1 | 2 = 1;
    let lastDropper: 1 | 2 = 1;
    let w1 = 0;
    let w2 = 0;
    let phase: 'aim' | 'settling' | 'round_over' = 'aim';
    let aimX = 0;
    let aimAngle = 0;
    let visAngle = 0;
    let autoGlidePhase = 0;
    let userMoved = false;
    let settleElapsed = 0;
    let roundResetTimer = 0;
    let peakY = 0.8;
    let cpuWait = 0.7;
    let cpuRotDone = false;
    let done = false;
    let banner = 'BLUE TURN · POSITION & DROP!';
    let camCenterY = 2.6;
    let worldSpanW = 7.4;

    callbacksRef.current.onScoreChange(0, 0, 'Best of 3 · 2D Physics · 60 Offline Pokémon');

    const getSpawnY = () => Math.max(4.6, peakY + 2.35);

    const syncHud = () => {
      setHud({
        turn,
        stacked: pieces.length,
        w1,
        w2,
        currentSpec,
        phase,
        banner,
      });
    };
    syncHud();

    const prepareNextTurn = (nextTurn: 1 | 2) => {
      turn = nextTurn;
      actionRef.current.moveDir = 0;
      actionRef.current.dragX = null;
      actionRef.current.rotate = false;
      actionRef.current.drop = false;
      currentSpec = drawNextSpec();
      aimX = 0;
      aimAngle = 0;
      visAngle = 0;
      autoGlidePhase = Math.random() * Math.PI * 2;
      userMoved = false;
      cpuWait = 0.55 + Math.random() * 0.45;
      cpuRotDone = false;
      phase = 'aim';
      banner = `${turn === 1 ? 'BLUE' : mode === 'vs_cpu' ? 'CPU' : 'RED'} TURN · DROP ${currentSpec.name}!`;
      syncHud();
    };

    const resetRound = () => {
      pieces = [];
      Matter.World.clear(engine.world, false);
      Matter.Engine.clear(engine);
      engine = createPhysicsWorld();
      peakY = 0.8;
      prepareNextTurn((w1 + w2) % 2 === 0 ? 1 : 2);
    };

    const releasePokemon = () => {
      if (phase !== 'aim' || done) return;
      const spawnY = getSpawnY();
      const { body, comXWorld, comYWorld } = createMatterPokemonBody(currentSpec, aimX, spawnY, aimAngle);
      Matter.World.add(engine.world, body);
      lastDropper = turn;
      pieces.push({ body, spec: currentSpec, comXWorld, comYWorld, owner: turn, squashAge: 99 });

      phase = 'settling';
      settleElapsed = 0;
      callbacksRef.current.audio.playBounce();
      banner = 'BALANCING...';
      syncHud();
    };

    let last = performance.now();
    let elapsed = 0;
    let raf = 0;

    const clouds = Array.from({ length: 7 }, (_, i) => ({
      x: -5.5 + i * 2.1,
      y: 2.0 + (i % 3) * 2.8,
      rx: 1.15 + (i % 2) * 0.38,
      ry: 0.46 + (i % 2) * 0.12,
    }));

    const frame = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.001, (now - last) / 1000));
      last = now;
      if (!pausedRef.current) {
        elapsed += dt;

        // Sub-stepped Matter physics: sticky on surfaces, fully dynamic so other Pokémon can push/knock it
        const totalMs = dt * 1000;
        Matter.Engine.update(engine, totalMs * 0.5);
        Matter.Engine.update(engine, totalMs * 0.5);

      let topY = 0.5;
      let fellOff = false;
      let fellX = 0;

      for (const p of pieces) {
        const xWorld = p.body.position.x / PHYS_SCALE;
        const yWorld = -p.body.position.y / PHYS_SCALE;
        const spd = Math.hypot(p.body.velocity.x, p.body.velocity.y);
        // Gentle micro-jitter settle when slowly resting so stacked Pokémon stick cleanly without freezing!
        if (spd < 0.25 && Math.abs(p.body.angularVelocity) < 0.025) {
          Matter.Body.setAngularVelocity(p.body, p.body.angularVelocity * 0.85);
        }
        if (yWorld + p.spec.h * 0.5 > topY) topY = yWorld + p.spec.h * 0.5;
        if (yWorld < -1.8 || Math.abs(xWorld) > 5.2) {
          fellOff = true;
          fellX = Math.max(-4, Math.min(4, xWorld));
        }
      }

      peakY = peakY + (Math.max(0.8, topY) - peakY) * Math.min(1, dt * 6);

      // Update bursts
      for (const p of pieces) {
        if (p.squashAge < 1) p.squashAge += dt;
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.life -= dt;
        if (pt.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        pt.vy -= (pt.gravity ?? 5.5) * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
      }

      if (!done) {
        if (phase === 'round_over') {
          roundResetTimer -= dt;
          if (roundResetTimer <= 0) resetRound();
        } else if (fellOff) {
          // Always penalize the player who actually dropped the destabilizing Pokémon (never the waiting rival!)
          const loser = lastDropper;
          const winner: 1 | 2 = loser === 1 ? 2 : 1;
          if (winner === 1) w1 += 1;
          else w2 += 1;
          callbacksRef.current.audio.playExplosion();
          spawnBurst(fellX, 0, winner === 1 ? '#29B6F6' : '#FF3B30', 22, 5.2);
          callbacksRef.current.onScoreChange(w1, w2, `Stacked ${pieces.length} Pokémon!`);

          if (w1 >= 2 || w2 >= 2) {
            done = true;
            phase = 'round_over';
            banner = winner === 1 ? 'BLUE POKÉ-MASTER WINS!' : mode === 'vs_cpu' ? 'CPU WINS!' : 'RED POKÉ-MASTER WINS!';
            syncHud();
            callbacksRef.current.onGameOver(
              winner,
              winner === 1
                ? `Blue Wins PokéStack (${pieces.length} stacked)!`
                : mode === 'vs_cpu'
                  ? 'CPU Wins PokéStack!'
                  : `Red Wins PokéStack (${pieces.length} stacked)!`,
              w1,
              w2,
            );
          } else {
            phase = 'round_over';
            roundResetTimer = 1.35;
            banner = `${loser === 1 ? 'BLUE' : 'RED'} TOPPLED THE STACK! ROUND ${winner === 1 ? 'BLUE' : 'RED'}`;
            syncHud();
          }
        } else if (phase === 'aim') {
          const spawnY = getSpawnY();
          void spawnY;

          if (actionRef.current.dragX !== null) {
            aimX = actionRef.current.dragX;
            actionRef.current.dragX = null;
            userMoved = true;
          } else if (actionRef.current.moveDir !== 0) {
            aimX = Math.max(-2.9, Math.min(2.9, aimX + actionRef.current.moveDir * 3.6 * dt));
            userMoved = true;
          } else if (!userMoved && !(mode === 'vs_cpu' && turn === 2)) {
            autoGlidePhase += dt * 1.5;
            aimX = Math.sin(autoGlidePhase) * 2.15;
          }

          if (actionRef.current.rotate) {
            actionRef.current.rotate = false;
            aimAngle -= Math.PI / 4;
            callbacksRef.current.audio.playUiClick();
          }
          visAngle += (aimAngle - visAngle) * Math.min(1, dt * 18);

          if (mode === 'vs_cpu' && turn === 2) {
            cpuWait -= dt;
            if (!cpuRotDone && cpuWait < 0.35) {
              cpuRotDone = true;
              if (Math.random() < 0.35) aimAngle -= Math.PI / 2;
            }
            const targetCpuX =
              pieces.length === 0
                ? (Math.random() - 0.5) * 1.2
                : Math.max(-2.4, Math.min(2.4, pieces[pieces.length - 1].body.position.x / PHYS_SCALE + (Math.random() - 0.5) * 0.9));
            aimX += (targetCpuX - aimX) * Math.min(1, dt * 5);
            if (cpuWait <= 0) releasePokemon();
          } else if (actionRef.current.drop) {
            actionRef.current.drop = false;
            releasePokemon();
          }
        } else if (phase === 'settling') {
          settleElapsed += dt;
          const maxSpd = pieces.reduce(
            (acc, p) => Math.max(acc, Math.hypot(p.body.velocity.x, p.body.velocity.y) + Math.abs(p.body.angularVelocity) * 28),
            0,
          );
          const lastPiece = pieces[pieces.length - 1];
          const lastBelowSpawn = lastPiece ? -lastPiece.body.position.y / PHYS_SCALE < getSpawnY() - 0.55 : true;
          // Wait until the dropped Pokémon has actually landed & slowed down before rotating turn!
          const settled = (settleElapsed >= 0.85 && lastBelowSpawn && maxSpd < 0.85) || settleElapsed >= 3.8;
          if (settled) {
            const total = pieces.length;
            if (total > bestRef.current) {
              bestRef.current = total;
              setBestCount(total);
              try {
                localStorage.setItem(BEST_STORAGE_KEY, String(total));
              } catch {
                // ignore
              }
            }
            callbacksRef.current.audio.playCoin();
            if (lastPiece) {
              lastPiece.squashAge = 0;
              const lx = lastPiece.body.position.x / PHYS_SCALE;
              const ly = -lastPiece.body.position.y / PHYS_SCALE;
              spawnStarPuff(lx, ly);
              spawnBurst(lx, ly, '#FACC15', 8, 2.8);
            }
            prepareNextTurn(turn === 1 ? 2 : 1);
          }
        }
      }
      }

      // Smooth 2D camera framing: keep full green beam + tower top inside viewport
      const targetSpanW = 7.4 + Math.max(0, peakY - 4.0) * 0.45;
      worldSpanW += (targetSpanW - worldSpanW) * Math.min(1, dt * 4);
      const pxPerUnit = Math.min(viewW / worldSpanW, viewH / (worldSpanW * 1.15));
      const desiredCenterY = Math.max(2.3, (peakY + 0.5) * 0.58 + 1.0);
      camCenterY += (desiredCenterY - camCenterY) * Math.min(1, dt * 4);

      const toScreenX = (wx: number) => viewW * 0.5 + wx * pxPerUnit;
      const toScreenY = (wy: number) => viewH * 0.52 - (wy - camCenterY) * pxPerUnit;

      // Render crisp 2D scene
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#6484FF';
      ctx.fillRect(0, 0, viewW, viewH);

      // Soft drifting cartoon clouds
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      const cloudDrift = Math.sin(elapsed * 0.18) * 0.7;
      for (const cl of clouds) {
        ctx.beginPath();
        ctx.ellipse(
          toScreenX(cl.x + cloudDrift),
          toScreenY(cl.y),
          cl.rx * pxPerUnit,
          cl.ry * pxPerUnit,
          0,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }

      // Drop guide dashed vertical line while aiming
      if (phase === 'aim' && !done) {
        const dropLineX = toScreenX(aimX);
        const guideTopY = toScreenY(getSpawnY() - currentSpec.h * 0.35);
        const guideBotY = toScreenY(0);
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(dropLineX, guideTopY);
        ctx.lineTo(dropLineX, Math.max(guideTopY + 10, guideBotY));
        ctx.stroke();
        ctx.restore();
      }

      // Signature lime-green platform beam (top edge strictly at wy = 0)
      const beamW = PLATFORM_WORLD_W * pxPerUnit;
      const beamH = PLATFORM_WORLD_H * pxPerUnit;
      const beamLeft = toScreenX(-PLATFORM_WORLD_W * 0.5);
      const beamTop = toScreenY(0);

      // Subtle under-shadow
      ctx.fillStyle = 'rgba(17, 24, 39, 0.22)';
      ctx.beginPath();
      ctx.roundRect(beamLeft + 4, beamTop + 6, beamW, beamH, 10);
      ctx.fill();

      // Main lime beam + thick comic outline
      ctx.fillStyle = '#74D61E';
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(beamLeft, beamTop, beamW, beamH, 10);
      ctx.fill();
      ctx.stroke();

      // Crisp top highlight stripe
      ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
      ctx.beginPath();
      ctx.roundRect(beamLeft + 6, beamTop + 4, beamW - 12, Math.max(4, beamH * 0.24), 4);
      ctx.fill();

      // Draw stacked 2D Pokémon sprites aligned with their true physics COM
      for (const p of pieces) {
        const sprite = getOutlinedPokeSprite(p.spec);
        const wx = p.body.position.x / PHYS_SCALE;
        const wy = -p.body.position.y / PHYS_SCALE;
        const sx = toScreenX(wx);
        const sy = toScreenY(wy);

        ctx.save();
        ctx.translate(sx, sy);
        // Canvas clockwise rotation matches Matter.js body.angle!
        ctx.rotate(p.body.angle);
        if (p.squashAge < 0.45) {
          const sq = Math.sin(p.squashAge * 24) * Math.exp(-p.squashAge * 8) * 0.14;
          ctx.scale(1 + sq, 1 - sq);
        }
        const drawW = p.spec.w * pxPerUnit;
        const drawH = p.spec.h * pxPerUnit;
        ctx.drawImage(
          sprite.canvas,
          (-p.comXWorld - p.spec.w * 0.5) * pxPerUnit,
          (-p.comYWorld - p.spec.h * 0.5) * pxPerUnit,
          drawW,
          drawH,
        );
        ctx.restore();
      }

      // Draw hovering preview Pokémon above tower during aim phase
      if (phase === 'aim' && !done) {
        const sprite = getOutlinedPokeSprite(currentSpec);
        const hoverY = getSpawnY() + Math.sin(elapsed * 4) * 0.06;
        const breath = Math.sin(elapsed * 4.6) * 0.035;
        ctx.save();
        ctx.translate(toScreenX(aimX), toScreenY(hoverY));
        ctx.rotate(-visAngle);
        ctx.scale(1 + breath, 1 - breath);
        const drawW = currentSpec.w * pxPerUnit;
        const drawH = currentSpec.h * pxPerUnit;
        ctx.drawImage(sprite.canvas, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
        ctx.restore();
      }

      // Particles & 4-point white comic landing stars
      for (const pt of particles) {
        const alpha = Math.max(0, pt.life / pt.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        const px = toScreenX(pt.x);
        const py = toScreenY(pt.y);
        if (pt.isStar) {
          const r = pt.r * pxPerUnit * (0.65 + (1 - alpha) * 0.45);
          ctx.translate(px, py);
          ctx.beginPath();
          for (let i = 0; i < 8; i++) {
            const rad = i % 2 === 0 ? r : r * 0.36;
            const a = (i * Math.PI) / 4;
            if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
            else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
          }
          ctx.closePath();
          ctx.fillStyle = pt.color;
          ctx.strokeStyle = '#111111';
          ctx.lineWidth = 2;
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(px, py, pt.r * pxPerUnit, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.globalAlpha = 1;

      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      Matter.World.clear(engine.world, false);
      Matter.Engine.clear(engine);
    };
  }, [mode, roundKey]);

  const isBoardRotated = mode === 'local_2p' && flipTopPlayer && hud.turn === 2;

  const triggerAction = (kind: 'left' | 'right' | 'stop' | 'rotate' | 'drop') => {
    if (mode === 'vs_cpu' && hud.turn === 2) return;
    audio.unlock();
    if (kind === 'left') actionRef.current.moveDir = -1;
    else if (kind === 'right') actionRef.current.moveDir = 1;
    else if (kind === 'stop') actionRef.current.moveDir = 0;
    else if (kind === 'rotate') actionRef.current.rotate = true;
    else if (kind === 'drop') actionRef.current.drop = true;
  };

  const activeReady = hud.phase === 'aim' && !(mode === 'vs_cpu' && hud.turn === 2);
  const isRedTurn = hud.turn === 2;

  const turnBorderHex = isRedTurn ? '#F25041' : '#1DA1E8';

  return (
    <div
      className="relative w-full h-full bg-[#6484FF] overflow-hidden select-none touch-none"
      style={{ boxShadow: `inset 0 0 0 9px ${turnBorderHex}` }}
    >
      {/* Entire 2D PokéStack board smoothly rotates 180° between players on turn change! */}
      <div
        ref={containerRef}
        className={`relative w-full h-full transition-transform duration-500 ease-in-out ${
          isBoardRotated ? 'rotate-180' : 'rotate-0'
        }`}
        onPointerDown={(e) => {
          if (!activeReady) return;
          pointerDownRef.current = true;
          const rect = e.currentTarget.getBoundingClientRect();
          const rawNormX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
          const localNormX = isBoardRotated ? -rawNormX : rawNormX;
          actionRef.current.dragX = Math.max(-3.0, Math.min(3.0, localNormX * 3.8));
        }}
        onPointerMove={(e) => {
          if (!pointerDownRef.current || !activeReady) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const rawNormX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
          const localNormX = isBoardRotated ? -rawNormX : rawNormX;
          actionRef.current.dragX = Math.max(-3.0, Math.min(3.0, localNormX * 3.8));
        }}
        onPointerUp={() => { pointerDownRef.current = false; }}
        onPointerCancel={() => { pointerDownRef.current = false; }}
      >
        <canvas ref={canvasRef} className="block w-full h-full" />

        {/* Dashed All-Time record bar across top of active player's sky */}
        <div className="pointer-events-none absolute top-2.5 inset-x-0 border-b-2 border-dashed border-zinc-950/35 px-4 pb-1 flex items-center justify-between text-[11px] font-display font-bold text-zinc-950/75 z-10">
          <span>🏆 All-Time: {bestCount}</span>
          <span>STACKED: {hud.stacked}</span>
        </div>

        {/* Animated Semi-Circular Turn Dome on Turn Switch */}
        {activeReady && (
          <div className="pointer-events-none absolute top-9 left-1/2 -translate-x-1/2 z-20">
            <div
              key={`${hud.turn}-${hud.stacked}`}
              className="animate-turn-dome px-4 py-1 rounded-full bg-white border-[3px] border-[#232A32] shadow-[0_3px_0_#232A32] font-display font-bold text-[11px] uppercase tracking-wide whitespace-nowrap"
              style={{ color: turnBorderHex }}
            >
              {hud.turn === 1 ? 'Blue Turn · Drag or Tap Drop' : 'Red Turn · Drag or Tap Drop'}
            </div>
          </div>
        )}

        {/* Floating Active Player Status & Controls at Bottom of Upright View */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-none absolute bottom-2.5 inset-x-2 z-20 flex flex-col gap-1.5"
        >
          <div className="flex items-center justify-between gap-2 max-w-md mx-auto w-full px-0.5">
            <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white border-[2.5px] border-[#232A32] shadow-[0_3px_0_#232A32]">
              <img src={hud.currentSpec.artUrl} alt={hud.currentSpec.name} className="w-5 h-5 object-contain" />
              <span className="text-[10px] font-display font-bold text-[#232A32]">{hud.currentSpec.name}</span>
              <span
                style={{ backgroundColor: hud.currentSpec.colorHex }}
                className="px-1.5 py-0.5 rounded-full text-[8px] font-display font-bold text-[#232A32] uppercase border border-[#232A32]"
              >
                {hud.currentSpec.type}
              </span>
            </div>
            <div className="px-2.5 py-0.5 rounded-full bg-[#F5B422] border-[2.5px] border-[#232A32] text-[10px] font-display font-bold text-[#232A32] shadow-[0_3px_0_#232A32] truncate max-w-[55%]">
              {hud.banner}
            </div>
          </div>

          <div
            className={`w-full max-w-md mx-auto flex items-center justify-center gap-2 transition-opacity ${
              activeReady ? 'opacity-100 pointer-events-auto' : 'opacity-45 pointer-events-none'
            }`}
          >
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                triggerAction('left');
              }}
              onPointerUp={() => triggerAction('stop')}
              onPointerLeave={() => triggerAction('stop')}
              className="px-4 py-2.5 rounded-xl bg-white/95 text-zinc-950 font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] active:translate-y-0.5 cursor-pointer"
              aria-label="Move Left"
            >
              ◀
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                triggerAction('rotate');
              }}
              className="px-3.5 py-2.5 rounded-xl bg-amber-300/95 text-zinc-950 font-display font-bold text-xs sm:text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] active:translate-y-0.5 cursor-pointer"
            >
              ↻ ROTATE
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                triggerAction('drop');
              }}
              className={`flex-1 max-w-[165px] py-2.5 rounded-2xl font-display font-bold text-sm sm:text-base border-[3px] border-zinc-950 shadow-[0_4px_0_#111111] active:translate-y-0.5 cursor-pointer ${
                isRedTurn ? 'bg-[#FF3B30] text-white' : 'bg-[#74D61E] text-zinc-950'
              }`}
            >
              DROP!
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                triggerAction('right');
              }}
              onPointerUp={() => triggerAction('stop')}
              onPointerLeave={() => triggerAction('stop')}
              className="px-4 py-2.5 rounded-xl bg-white/95 text-zinc-950 font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] active:translate-y-0.5 cursor-pointer"
              aria-label="Move Right"
            >
              ▶
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
