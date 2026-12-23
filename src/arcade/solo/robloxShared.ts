import * as THREE from 'three';
import { acquireRobloxTextures } from './robloxTextures';

export interface FastRendererBundle {
  renderer: THREE.WebGLRenderer;
  isSoftwareGl: boolean;
  isTouchDevice: boolean;
  scheduleFrame: (tick: () => void) => number;
  cancelScheduledFrame: (id: number) => void;
  dispose: () => void;
}

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2', { antialias: false }) ||
      canvas.getContext('webgl', { antialias: false });
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = ext
      ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL))
      : String(gl.getParameter(gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(renderer);
  } catch {
    return true;
  }
}

export function isCoarsePointerDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(window.matchMedia?.('(pointer: coarse)').matches);
}

/**
 * Always-smooth renderer tuned for 60fps on GPUs and responsive main thread on software WebGL.
 * Follows proper afterDraw sync pacing so joysticks, clicks, and HUD never stall.
 */
export function createFastRenderer(mount: HTMLElement): FastRendererBundle {
  const isSoftwareGl = detectSoftwareWebGL();
  const isTouchDevice = isCoarsePointerDevice();
  const w0 = mount.clientWidth || 1280;
  const h0 = mount.clientHeight || 720;

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl && !isTouchDevice,
    powerPreference: 'high-performance',
    alpha: false,
  });
  const maxPR = isSoftwareGl ? 0.9 : isTouchDevice ? 1.05 : 1.35;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPR));
  renderer.setSize(w0, h0, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = false;
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';
  mount.appendChild(renderer.domElement);

  const gl2 = isSoftwareGl ? (renderer.getContext() as WebGL2RenderingContext) : null;
  let activeTimer = 0;
  let activeRaf = 0;

  const scheduleFrame = (next: () => void): number => {
    if (!isSoftwareGl || !gl2 || typeof gl2.fenceSync !== 'function') {
      activeRaf = requestAnimationFrame(next);
      return activeRaf;
    }
    const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl2.flush();
    const start = performance.now();
    const poll = () => {
      const state = sync ? gl2.getSyncParameter(sync, gl2.SYNC_STATUS) : gl2.SIGNALED;
      if (state !== gl2.UNSIGNALED || performance.now() - start > 140) {
        if (sync) gl2.deleteSync(sync);
        // Yield briefly so pointer/touch joystick input stays snappy on software GL
        activeTimer = window.setTimeout(() => {
          activeRaf = requestAnimationFrame(next);
        }, 42);
      } else {
        activeTimer = window.setTimeout(poll, 6);
      }
    };
    activeTimer = window.setTimeout(poll, 6);
    return activeTimer;
  };

  const cancelScheduledFrame = (_id: number) => {
    if (activeRaf) cancelAnimationFrame(activeRaf);
    if (activeTimer) window.clearTimeout(activeTimer);
    activeRaf = 0;
    activeTimer = 0;
  };

  const dispose = () => {
    cancelScheduledFrame(0);
    renderer.dispose();
    if (renderer.domElement.parentNode === mount) {
      mount.removeChild(renderer.domElement);
    }
  };

  return {
    renderer,
    isSoftwareGl,
    isTouchDevice,
    scheduleFrame,
    cancelScheduledFrame,
    dispose,
  };
}

export interface BlockyRigHandle {
  root: THREE.Group;
  head: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  blade?: THREE.Group;
  shadowDisc: THREE.Mesh;
  hitMats: THREE.MeshLambertMaterial[];
  origColors: number[];
  dispose: () => void;
}

export function buildBlockyCharacter(opts: {
  shirtHex: number;
  pantsHex: number;
  skinHex?: number;
  hairHex?: number;
  swordHex?: number;
  scale?: number;
  backpackHex?: number;
}): BlockyRigHandle {
  const tex = acquireRobloxTextures();
  const root = new THREE.Group();
  const scale = opts.scale ?? 1;
  root.scale.setScalar(scale);

  const skinMat = new THREE.MeshLambertMaterial({ color: opts.skinHex ?? 0xf3c68f });
  const shirtMat = new THREE.MeshLambertMaterial({ color: opts.shirtHex });
  const pantsMat = new THREE.MeshLambertMaterial({ color: opts.pantsHex });
  const beltMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
  const buckleMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const hairMat = new THREE.MeshLambertMaterial({ color: opts.hairHex ?? 0x201c1a });
  const shoeMat = new THREE.MeshLambertMaterial({ color: 0x181c22 });
  const gloveMat = new THREE.MeshLambertMaterial({ color: opts.skinHex ?? 0xf3c68f });

  const hitMats = [skinMat, shirtMat, pantsMat, hairMat, shoeMat];
  const origColors = hitMats.map((m) => m.color.getHex());

  const makeLimb = (
    x: number,
    y: number,
    w: number,
    h: number,
    d: number,
    topMat: THREE.Material,
    botMat?: THREE.Material,
  ) => {
    const piv = new THREE.Group();
    piv.position.set(x, y, 0);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.72, d), topMat);
    upper.position.y = -h * 0.36;
    const lower = new THREE.Mesh(new THREE.BoxGeometry(w * 1.03, h * 0.28, d * 1.05), botMat ?? topMat);
    lower.position.y = -h * 0.86;
    piv.add(upper, lower);
    return piv;
  };

  // Soft contact shadow disc grounded at y = 0.03
  const shadowDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 1.75),
    new THREE.MeshBasicMaterial({
      map: tex.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.78,
    }),
  );
  shadowDisc.rotation.x = -Math.PI * 0.5;
  shadowDisc.position.y = 0.03;
  root.add(shadowDisc);

  const leftLeg = makeLimb(-0.22, 0.9, 0.38, 0.9, 0.38, pantsMat, shoeMat);
  const rightLeg = makeLimb(0.22, 0.9, 0.38, 0.9, 0.38, pantsMat, shoeMat);
  root.add(leftLeg, rightLeg);

  // Torso + collar + belt + gold buckle + optional backpack
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.92, 0.48), shirtMat);
  torso.position.y = 1.35;
  root.add(torso);

  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.14, 0.5), beltMat);
  collar.position.y = 1.76;
  root.add(collar);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.14, 0.52), beltMat);
  belt.position.y = 0.94;
  root.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.06), buckleMat);
  buckle.position.set(0, 0.94, -0.27);
  root.add(buckle);

  const backpack = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.68, 0.24),
    new THREE.MeshLambertMaterial({ color: opts.backpackHex ?? 0x334155 }),
  );
  backpack.position.set(0, 1.38, 0.34);
  root.add(backpack);

  // Shoulder pads
  for (const s of [-1, 1]) {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.44), beltMat);
    pad.position.set(s * 0.62, 1.74, 0);
    root.add(pad);
  }

  // Head + layered hair + expressive Roblox face decal
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.58, 0.58), skinMat);
  head.position.y = 2.12;
  root.add(head);

  const facePlane = new THREE.Mesh(
    new THREE.PlaneGeometry(0.5, 0.48),
    new THREE.MeshBasicMaterial({ map: tex.faceSmile, transparent: true }),
  );
  facePlane.position.set(0, 2.12, -0.302);
  facePlane.rotation.y = Math.PI;
  root.add(facePlane);

  const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.26, 0.64), hairMat);
  hairTop.position.set(0, 2.38, 0.03);
  const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.36, 0.18), hairMat);
  hairBack.position.set(0, 2.16, 0.28);
  const hairBang = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.14), hairMat);
  hairBang.position.set(0.05, 2.33, -0.28);
  root.add(hairTop, hairBack, hairBang);

  const leftArm = makeLimb(-0.62, 1.72, 0.34, 0.86, 0.34, shirtMat, gloveMat);
  const rightArm = makeLimb(0.62, 1.72, 0.34, 0.86, 0.34, shirtMat, gloveMat);
  root.add(leftArm, rightArm);

  let blade: THREE.Group | undefined;
  if (opts.swordHex !== undefined) {
    blade = new THREE.Group();
    blade.position.set(0, -0.78, -0.14);
    const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.38), hairMat);
    const pommel = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.14, 0.1),
      new THREE.MeshLambertMaterial({ color: 0xfacc15 }),
    );
    pommel.position.z = 0.2;
    const guard = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.1, 0.08),
      new THREE.MeshLambertMaterial({ color: 0xfacc15 }),
    );
    guard.position.z = -0.18;
    const edge = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.13, 1.48),
      new THREE.MeshBasicMaterial({ color: opts.swordHex }),
    );
    edge.position.z = -0.94;
    const spine = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.05, 1.28),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    spine.position.set(0, 0.06, -0.86);
    blade.add(hilt, pommel, guard, edge, spine);
    rightArm.add(blade);
  }

  const dispose = () => {
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        const mat = m.material;
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
        else mat?.dispose();
      }
    });
    tex.dispose();
  };

  return { root, head, leftArm, rightArm, leftLeg, rightLeg, blade, shadowDisc, hitMats, origColors, dispose };
}

export class SoloGameAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;

  setMuted(muted: boolean) {
    this.muted = muted;
  }

  unlock() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const len = Math.floor(this.ctx.sampleRate * 0.8);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private ready(): AudioContext | null {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  playJump(high = false) {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(high ? 340 : 220, t);
    osc.frequency.exponentialRampToValueAtTime(high ? 680 : 440, t + 0.12);
    g.gain.setValueAtTime(0.11, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  playCoin() {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    [987.77, 1318.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + i * 0.055);
      g.gain.setValueAtTime(0.12, t + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.055 + 0.16);
      osc.connect(g).connect(ctx.destination);
      osc.start(t + i * 0.055);
      osc.stop(t + i * 0.055 + 0.17);
    });
  }

  playParry(clash = false) {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    [clash ? 1180 : 840, clash ? 1760 : 1260].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, t + 0.22);
      g.gain.setValueAtTime(clash ? 0.22 : 0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.25);
    });
  }

  playDoorOpen() {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(92, t + 0.18);
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.22);
  }

  playFlickerAlert() {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    [0, 0.12, 0.24].forEach((d) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(180, t + d);
      osc.frequency.exponentialRampToValueAtTime(85, t + d + 0.08);
      g.gain.setValueAtTime(0.08, t + d);
      g.gain.exponentialRampToValueAtTime(0.001, t + d + 0.09);
      osc.connect(g).connect(ctx.destination);
      osc.start(t + d);
      osc.stop(t + d + 0.1);
    });
  }

  playPsst() {
    const ctx = this.ready();
    if (!ctx || !this.noiseBuffer) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 3400;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    src.connect(f).connect(g).connect(ctx.destination);
    src.start(t);
    src.stop(t + 0.19);
  }

  playShot(heavy = false) {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = heavy ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(heavy ? 180 : 320, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + (heavy ? 0.22 : 0.1));
    g.gain.setValueAtTime(heavy ? 0.28 : 0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (heavy ? 0.24 : 0.12));
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.25);
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = heavy ? 950 : 1850;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(heavy ? 0.26 : 0.15, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + (heavy ? 0.18 : 0.08));
      src.connect(f).connect(ng).connect(ctx.destination);
      src.start(t);
      src.stop(t + 0.2);
    }
  }

  playHit(crit = false) {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(crit ? 1150 : 620, t);
    osc.frequency.exponentialRampToValueAtTime(crit ? 1560 : 280, t + 0.08);
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  playHurt() {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(145, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.2);
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  playWarning() {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    [540, 420, 540].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(f, t + i * 0.16);
      g.gain.setValueAtTime(0.09, t + i * 0.16);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.16 + 0.12);
      osc.connect(g).connect(ctx.destination);
      osc.start(t + i * 0.16);
      osc.stop(t + i * 0.16 + 0.13);
    });
  }

  playVictory() {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + i * 0.08);
      g.gain.setValueAtTime(0.15, t + i * 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.08 + 0.35);
      osc.connect(g).connect(ctx.destination);
      osc.start(t + i * 0.08);
      osc.stop(t + i * 0.08 + 0.36);
    });
  }

  dispose() {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export function readBestInt(key: string): number {
  try {
    const v = parseInt(localStorage.getItem(key) || '0', 10);
    return Number.isFinite(v) && v > 0 ? v : 0;
  } catch {
    return 0;
  }
}

export function writeBestInt(key: string, val: number) {
  try {
    localStorage.setItem(key, String(Math.floor(val)));
  } catch {
    // ignore
  }
}
