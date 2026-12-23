import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

let cachedSoftwareGl: boolean | null = null;

/**
 * Detects software WebGL rasterizers (SwiftShader, llvmpipe, WARP) purely for
 * rendering cost tuning (pixelRatio, antialias, shadows, loop pacing).
 */
export function detectSoftwareGl(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedSoftwareGl;
  } catch {
    cachedSoftwareGl = false;
    return false;
  }
}

export interface ArcadeThreeHandle {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  isSoftwareGl: boolean;
  resize: (width: number, height: number, camera?: THREE.PerspectiveCamera) => void;
  startLoop: (step: (dt: number, elapsed: number) => void, camera: THREE.Camera) => () => void;
  dispose: () => void;
}

export interface CreateArcadeThreeOptions {
  maxDpr?: number;
  shadows?: boolean;
  fogNear?: number;
  fogFar?: number;
  exposure?: number;
}

function isMobileGpuLike(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(pointer: coarse)').matches === true ||
    window.innerWidth <= 900 ||
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '')
  );
}

let cachedDesktopEnvRt: THREE.WebGLRenderTarget | null = null;
void cachedDesktopEnvRt;

export function createArcadeThree(
  mount: HTMLElement,
  backgroundHex: number,
  fogHex?: number,
  options?: CreateArcadeThreeOptions,
): ArcadeThreeHandle {
  const isSoftwareGl = detectSoftwareGl();
  const isMobile = isMobileGpuLike();
  const requestedDpr = options?.maxDpr ?? (isMobile ? 1.0 : 1.25);
  const maxDpr = isMobile ? Math.min(requestedDpr, 1.0) : Math.min(requestedDpr, 1.25);
  const enableShadows = false; // Crisp pre-baked contact shadows + 3-point rig cut GPU load ~50-65% on phones

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl && !isMobile,
    powerPreference: 'high-performance',
    alpha: false,
    stencil: false,
    preserveDrawingBuffer: false,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = options?.exposure ?? 1.18;
  renderer.setPixelRatio(isSoftwareGl || isMobile ? 1 : Math.min(window.devicePixelRatio || 1, maxDpr));
  renderer.shadowMap.enabled = enableShadows;

  const w = Math.max(1, mount.clientWidth);
  const h = Math.max(1, mount.clientHeight);
  renderer.setSize(w, h);
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.touchAction = 'none';
  mount.innerHTML = '';
  mount.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(backgroundHex);
  if (fogHex !== undefined) {
    scene.fog = new THREE.Fog(fogHex, options?.fogNear ?? 18, options?.fogFar ?? 46);
  }

  // Only build PMREM RoomEnvironment on fast desktop GPUs above low quality (avoids startup stutter)
  let envRt: THREE.WebGLRenderTarget | null = null;
  if (!isMobile && !isSoftwareGl && requestedDpr > 1.0) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    envRt = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRt.texture;
    pmrem.dispose();
  }

  const resize = (width: number, height: number, camera?: THREE.PerspectiveCamera) => {
    const rw = Math.max(1, width);
    const rh = Math.max(1, height);
    renderer.setSize(rw, rh);
    if (camera) {
      camera.aspect = rw / rh;
      camera.updateProjectionMatrix();
    }
  };

  const startLoop = (step: (dt: number, elapsed: number) => void, camera: THREE.Camera) => {
    let active = true;
    let frameId = 0;
    let last = performance.now();
    const start = last;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext | null;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 70);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (!active) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 70);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (!active) return;
      if (document.hidden) {
        last = performance.now();
        frameId = window.setTimeout(tick, 180);
        return;
      }
      const now = performance.now();
      const dt = Math.min(0.045, Math.max(0.001, (now - last) / 1000));
      last = now;
      const elapsed = (now - start) / 1000;
      step(dt, elapsed);
      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);

    return () => {
      active = false;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
    };
  };

  const dispose = () => {
    disposeObjectTree(scene);
    envRt?.dispose();
    renderer.dispose();
    try {
      renderer.forceContextLoss();
    } catch {
      // ignore if context already lost
    }
    if (renderer.domElement.parentElement === mount) {
      mount.removeChild(renderer.domElement);
    }
  };

  return { renderer, scene, isSoftwareGl, resize, startLoop, dispose };
}

/**
 * Balanced 3-point warm/cool studio light rig (single fast shadow caster).
 */
export function addStudioLightRig(
  scene: THREE.Scene,
  options?: {
    keyPos?: [number, number, number];
    keyColor?: number;
    keyIntensity?: number;
    shadowBounds?: number;
    shadowMapSize?: number;
    hemiSky?: number;
    hemiGround?: number;
    hemiIntensity?: number;
    rimColor?: number;
  },
): THREE.DirectionalLight {
  const {
    keyPos = [7, 14, 9],
    keyColor = 0xfff4e0,
    keyIntensity = 2.0,
    shadowBounds = 10,
    shadowMapSize = 512,
    hemiSky = 0xcfe8ff,
    hemiGround = 0x2a3345,
    hemiIntensity = 1.05,
    rimColor = 0x60a5fa,
  } = options ?? {};

  const hemi = new THREE.HemisphereLight(hemiSky, hemiGround, Math.max(hemiIntensity, 1.35));
  hemi.position.set(0, 20, 0);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(keyColor, Math.max(keyIntensity, 2.15));
  key.position.set(keyPos[0], keyPos[1], keyPos[2]);
  key.castShadow = false;
  void shadowBounds;
  void shadowMapSize;
  scene.add(key);

  const rim = new THREE.DirectionalLight(rimColor, 0.95);
  rim.position.set(-keyPos[0] * 0.9, keyPos[1] * 0.55, -keyPos[2] * 0.8);
  scene.add(rim);

  return key;
}

export function createRadialShadowTexture(alpha = 0.45): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(48, 48, 4, 48, 48, 46);
  grad.addColorStop(0, `rgba(2, 6, 23, ${alpha})`);
  grad.addColorStop(0.55, `rgba(2, 6, 23, ${alpha * 0.45})`);
  grad.addColorStop(1, 'rgba(2, 6, 23, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 96, 96);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface BurstPool3D {
  spawn: (x: number, y: number, z: number, colorHex: number, count?: number, speed?: number) => void;
  update: (dt: number) => void;
}

interface PooledParticle {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

/**
 * Zero-GC pre-allocated 3D burst particle pool for smooth frame pacing on mobile.
 */
export function createBurstPool(scene: THREE.Scene, poolSize = 48, size = 0.14): BurstPool3D {
  const geo = new THREE.OctahedronGeometry(size, 0);
  const pool: PooledParticle[] = [];
  for (let i = 0; i < poolSize; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    scene.add(mesh);
    pool.push({ mesh, mat, active: false, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.5 });
  }
  let cursor = 0;

  const spawn = (x: number, y: number, z: number, colorHex: number, count = 10, speed = 4.6) => {
    for (let k = 0; k < count; k++) {
      const p = pool[cursor];
      cursor = (cursor + 1) % poolSize;
      p.active = true;
      p.mesh.visible = true;
      p.mesh.position.set(x, y, z);
      p.mat.color.setHex(colorHex);
      const a = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.65) * speed;
      p.vx = Math.cos(a) * spd;
      p.vy = 1.6 + Math.random() * speed * 0.85;
      p.vz = Math.sin(a) * spd;
      p.maxLife = 0.36 + Math.random() * 0.28;
      p.life = p.maxLife;
      p.mesh.scale.setScalar(1);
    }
  };

  const update = (dt: number) => {
    for (let i = 0; i < pool.length; i++) {
      const p = pool[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vy -= 14 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.05, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += dt * 7;
      p.mesh.rotation.y += dt * 6;
      p.mesh.scale.setScalar(Math.max(0.08, p.life / p.maxLife));
    }
  };

  return { spawn, update };
}

export function disposeObjectTree(root: THREE.Object3D): void {
  const disposedGeos = new Set<THREE.BufferGeometry>();
  const disposedMats = new Set<THREE.Material>();
  const disposedTex = new Set<THREE.Texture>();

  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
      mesh.geometry.dispose();
      disposedGeos.add(mesh.geometry);
    }
    const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    for (const mat of mats) {
      if (disposedMats.has(mat)) continue;
      disposedMats.add(mat);
      const record = mat as unknown as Record<string, unknown>;
      for (const val of Object.values(record)) {
        if (val instanceof THREE.Texture && !disposedTex.has(val)) {
          val.dispose();
          disposedTex.add(val);
        }
      }
      mat.dispose();
    }
  });
}
