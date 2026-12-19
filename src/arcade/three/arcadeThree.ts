import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/**
 * Detects software WebGL rasterizers (SwiftShader, llvmpipe, WARP) purely for
 * rendering cost tuning (pixelRatio, antialias, shadows, loop pacing).
 * Never alters scene content, geometry, or gameplay.
 */
export function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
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

export function createArcadeThree(mount: HTMLElement, backgroundHex: number, fogHex?: number): ArcadeThreeHandle {
  const isSoftwareGl = detectSoftwareGl();
  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
    alpha: false,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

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
    scene.fog = new THREE.Fog(fogHex, 18, 46);
  }

  // Mandatory procedural studio environment map for PBR reflections
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRt = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRt.texture;
  pmrem.dispose();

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
        frameId = window.setTimeout(cb, 80);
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
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (!active) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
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
    envRt.dispose();
    renderer.dispose();
    if (renderer.domElement.parentElement === mount) {
      mount.removeChild(renderer.domElement);
    }
  };

  return { renderer, scene, isSoftwareGl, resize, startLoop, dispose };
}

/**
 * Balanced 3-point warm/cool studio light rig (single shadow caster).
 */
export function addStudioLightRig(
  scene: THREE.Scene,
  options?: {
    keyPos?: [number, number, number];
    keyColor?: number;
    keyIntensity?: number;
    shadowBounds?: number;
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
    hemiSky = 0xcfe8ff,
    hemiGround = 0x2a3345,
    hemiIntensity = 1.05,
    rimColor = 0x60a5fa,
  } = options ?? {};

  const hemi = new THREE.HemisphereLight(hemiSky, hemiGround, hemiIntensity);
  hemi.position.set(0, 20, 0);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(keyColor, keyIntensity);
  key.position.set(keyPos[0], keyPos[1], keyPos[2]);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 42;
  key.shadow.camera.left = -shadowBounds;
  key.shadow.camera.right = shadowBounds;
  key.shadow.camera.top = shadowBounds;
  key.shadow.camera.bottom = -shadowBounds;
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.025;
  scene.add(key);

  const rim = new THREE.DirectionalLight(rimColor, 0.85);
  rim.position.set(-keyPos[0] * 0.9, keyPos[1] * 0.55, -keyPos[2] * 0.8);
  scene.add(rim);

  return key;
}

export function createRadialShadowTexture(alpha = 0.45): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, `rgba(2, 6, 23, ${alpha})`);
  grad.addColorStop(0.55, `rgba(2, 6, 23, ${alpha * 0.45})`);
  grad.addColorStop(1, 'rgba(2, 6, 23, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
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
