import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Crosshair,
  Home,
  Lock,
  Pause,
  Play,
  Hand,
  RotateCcw,
  Sparkles,
  Sword,
  Unlock,
  Volume2,
  VolumeX,
  X,
  Zap,
  ArrowUp,
  Smartphone,
} from 'lucide-react';
import * as THREE from 'three';
import { JadeSightAudio } from './audio';
import { buildFastEnemy, EnemyType, FastEnemyHandle } from './bloxEnemies';
import { buildBloxIsland } from './bloxIsland';
import { buildPlayerAvatar } from './playerAvatar';
import { createJadeSightTextures } from './textures';

interface JadeSightStageProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
}

type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';
type ToolId = 'combat' | 'blade' | 'gun';
type DrawerTab = null | 'stats' | 'items' | 'shop';

interface EnemyEntity {
  id: number;
  type: EnemyType;
  level: number;
  handle: FastEnemyHandle;
  hp: number;
  maxHp: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  attackCooldown: number;
  telegraphTimer: number;
  hitFlashTimer: number;
  staggerTimer: number;
  bobPhase: number;
  strafeDir: number;
  isBoss: boolean;
}

interface ProjectileEntity {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  damage: number;
}

interface RingBurstEntity {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  growSpeed: number;
}

interface TracerEntity {
  mesh: THREE.Line;
  life: number;
  maxLife: number;
}

interface BeamEntity {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface FloatingDmg {
  id: number;
  text: string;
  xPct: number;
  yPct: number;
  crit: boolean;
  color: string;
  age: number;
}

interface EnemyBarSnap {
  id: number;
  xPct: number;
  yPct: number;
  hpPct: number;
  level: number;
  label: string;
}

interface LockIndicatorState {
  active: boolean;
  isCrit: boolean;
  xPct: number;
  yPct: number;
  label: string;
}

interface StatPointsState {
  points: number;
  melee: number;
  defense: number;
  sword: number;
  gun: number;
}

interface HudSnapshot {
  phase: GamePhase;
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  level: number;
  exp: number;
  expNext: number;
  beli: number;
  ammo: number;
  maxAmmo: number;
  reloading: boolean;
  wave: number;
  enemiesRemaining: number;
  score: number;
  bestScore: number;
  bestWave: number;
  kills: number;
  equippedTool: ToolId;
  beamCdSec: number;
  slamCdSec: number;
  isFirstPerson: boolean;
  shiftLocked: boolean;
  hitMarker: 'none' | 'hit' | 'crit' | 'kill';
  centerCueText: string;
  waveBanner: string | null;
  levelUpTimer: number;
  hurtFlash: number;
  boss: { label: string; hp: number; maxHp: number; level: number } | null;
  lockTarget: LockIndicatorState;
  enemyBars: EnemyBarSnap[];
  damages: FloatingDmg[];
  stats: StatPointsState;
}

const BEST_SCORE_KEY = 'clashpop_jade_sight_best_score';
const BEST_WAVE_KEY = 'clashpop_jade_sight_best_wave';
const MAX_AMMO = 36;
const RELOAD_TIME = 1.25;
const PLAYER_EYE_HEIGHT = 1.9;
const PLAYER_RADIUS = 0.65;
const GRAVITY = 28.0;
const JUMP_VEL = 11.4;
const DOUBLE_JUMP_VEL = 10.6;
const FIRST_PERSON_THRESHOLD = 1.25;
const RETICLE_Y_PCT = 38;
const RETICLE_NDC_Y = 1 - RETICLE_Y_PCT / 50;

// Pre-allocated math helpers (zero GC inside render loop)
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vDir = new THREE.Vector3();
const _camForward = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _aimNdc = new THREE.Vector2(0, RETICLE_NDC_Y);
const _aimRaycaster = new THREE.Raycaster();
const _rayOrigin = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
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

function readStoredInt(key: string): number {
  try {
    const v = parseInt(localStorage.getItem(key) || '0', 10);
    return Number.isFinite(v) && v > 0 ? v : 0;
  } catch {
    return 0;
  }
}

function writeStoredInt(key: string, val: number) {
  try {
    localStorage.setItem(key, String(Math.floor(val)));
  } catch {
    // ignore
  }
}

function createWavePlan(wave: number): EnemyType[] {
  const plan: EnemyType[] = [];
  if (wave % 3 === 0) {
    plan.push('boss_warden');
    const escorts = Math.min(3, 1 + Math.floor(wave / 3));
    for (let i = 0; i < escorts; i++) {
      plan.push(i % 2 === 0 ? 'ash_stalker' : 'ember_acolyte');
    }
    return plan;
  }
  const total = Math.min(9, 3 + wave);
  for (let i = 0; i < total; i++) {
    if (wave >= 2 && i % 4 === 3) plan.push('bronze_sentinel');
    else if (wave >= 2 && i % 3 === 2) plan.push('ember_acolyte');
    else plan.push('ash_stalker');
  }
  return plan;
}

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  hp: 150,
  maxHp: 150,
  energy: 150,
  maxEnergy: 150,
  level: 1,
  exp: 0,
  expNext: 100,
  beli: 250,
  ammo: MAX_AMMO,
  maxAmmo: MAX_AMMO,
  reloading: false,
  wave: 1,
  enemiesRemaining: 0,
  score: 0,
  bestScore: 0,
  bestWave: 0,
  kills: 0,
  equippedTool: 'gun',
  beamCdSec: 0,
  slamCdSec: 0,
  isFirstPerson: false,
  shiftLocked: true,
  hitMarker: 'none',
  centerCueText: '',
  waveBanner: null,
  levelUpTimer: 0,
  hurtFlash: 0,
  boss: null,
  lockTarget: { active: false, isCrit: false, xPct: 50, yPct: 50, label: '' },
  enemyBars: [],
  damages: [],
  stats: { points: 3, melee: 1, defense: 1, sword: 1, gun: 1 },
};

export const JadeSightStage: React.FC<JadeSightStageProps> = ({
  muted,
  onToggleMute,
  onExit,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<JadeSightAudio | null>(null);
  if (!audioRef.current) audioRef.current = new JadeSightAudio();

  const [hud, setHud] = useState<HudSnapshot>(() => ({
    ...INITIAL_HUD,
    bestScore: readStoredInt(BEST_SCORE_KEY),
    bestWave: readStoredInt(BEST_WAVE_KEY),
  }));
  const [drawer, setDrawer] = useState<DrawerTab>(null);
  const [showTouchPad, setShowTouchPad] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(pointer: coarse)').matches || false;
  });

  // Mutable bridge between React UI and Three.js loop
  const controlsRef = useRef({
    phase: 'title' as GamePhase,
    shiftLocked: true,
    pointerLocked: false,
    equippedTool: 'gun' as ToolId,
    targetCamDist: 8.8,
    keys: new Set<string>(),
    fireHeld: false,
    pendingAttack: false,
    pendingJump: false,
    pendingReload: false,
    pendingDash: false,
    pendingSkill: null as null | 'beam' | 'slam' | 'heal',
    pendingUpgrade: null as null | 'melee' | 'defense' | 'sword' | 'gun',
    pendingShop: null as null | 'heal' | 'hp_up' | 'pwr_up',
    pendingStart: false,
    pendingRestart: false,
    pendingPauseToggle: false,
    touchMoveX: 0,
    touchMoveY: 0,
    touchLookDX: 0,
    touchLookDY: 0,
  });

  useEffect(() => {
    audioRef.current?.setMuted(muted);
  }, [muted]);

  const requestLockSafely = useCallback(() => {
    const el = mountRef.current?.querySelector('canvas');
    if (!el || typeof el.requestPointerLock !== 'function') return;
    try {
      const p = el.requestPointerLock() as unknown as Promise<void> | undefined;
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch {
      // drag-look fallback stays active inside iframes/tablets
    }
  }, []);

  const releaseLockSafely = useCallback(() => {
    if (document.pointerLockElement && document.exitPointerLock) {
      try {
        document.exitPointerLock();
      } catch {
        // ignore
      }
    }
  }, []);

  const startGame = useCallback(() => {
    audioRef.current?.unlock();
    controlsRef.current.shiftLocked = true;
    controlsRef.current.pendingStart = true;
    setDrawer(null);
    requestLockSafely();
  }, [requestLockSafely]);

  const restartGame = useCallback(() => {
    audioRef.current?.unlock();
    controlsRef.current.shiftLocked = true;
    controlsRef.current.pendingRestart = true;
    setDrawer(null);
    requestLockSafely();
  }, [requestLockSafely]);

  const toggleShiftLock = useCallback(() => {
    audioRef.current?.unlock();
    const next = !controlsRef.current.shiftLocked;
    controlsRef.current.shiftLocked = next;
    if (next && controlsRef.current.phase === 'playing') requestLockSafely();
    else if (!next) releaseLockSafely();
  }, [releaseLockSafely, requestLockSafely]);

  const toggleCameraView = useCallback(() => {
    audioRef.current?.unlock();
    const isFP = controlsRef.current.targetCamDist < FIRST_PERSON_THRESHOLD;
    controlsRef.current.targetCamDist = isFP ? 8.8 : 0.0;
  }, []);

  const handleExit = useCallback(() => {
    releaseLockSafely();
    onExit();
  }, [onExit, releaseLockSafely]);

  // Mobile Touch Stick & Look refs
  const moveStickRef = useRef<{ id: number | null; ox: number; oy: number }>({
    id: null,
    ox: 0,
    oy: 0,
  });
  const lookPadRef = useRef<{
    id: number | null;
    ox: number;
    oy: number;
    lx: number;
    ly: number;
    startTime: number;
    moved: number;
  }>({
    id: null,
    ox: 0,
    oy: 0,
    lx: 0,
    ly: 0,
    startTime: 0,
    moved: 0,
  });
  const lastTouchTimeRef = useRef<number>(0);
  const [stickKnob, setStickKnob] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const audio = audioRef.current!;

    const isSoftwareGl = detectSoftwareWebGL();
    const isTouchDevice =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth < 900);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1636);
    scene.fog = new THREE.FogExp2(0x162b63, 0.0115);

    const w0 = mount.clientWidth || 1280;
    const h0 = mount.clientHeight || 720;

    const camera = new THREE.PerspectiveCamera(66, w0 / h0, 0.1, 185);
    scene.add(camera);

    // ULTRA-FAST renderer setup (zero shadows, capped pixelRatio, no MSAA overhead on mobile/tablet)
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl && !isTouchDevice,
      powerPreference: 'high-performance',
      alpha: false,
    });
    const maxPR = isSoftwareGl ? 1 : isTouchDevice ? 1.15 : 1.5;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPR));
    renderer.setSize(w0, h0, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = false;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    mount.appendChild(renderer.domElement);

    // Clean, ultra-fast 2-light rig (zero PointLights!)
    const hemi = new THREE.HemisphereLight(0xdce8ff, 0x264828, 1.35);
    scene.add(hemi);
    const sunLight = new THREE.DirectionalLight(0xfff4d6, 1.35);
    sunLight.position.set(16, 28, 18);
    scene.add(sunLight);

    // Lightweight texture bundle ONLY for player gun/contact shadow
    const tex = createJadeSightTextures(1);
    const island = buildBloxIsland(scene);

    // Stylized Roblox/Blox Fruits avatar
    const avatar = buildPlayerAvatar(tex, true);
    scene.add(avatar.root);

    // First-person Emberfang 6-barrel dragon-inspired rotary cannon (only visible in 1P)
    const fpGun = new THREE.Group();
    const fpObsidian = new THREE.MeshLambertMaterial({ color: 0x1a1820 });
    const fpGunmetal = new THREE.MeshLambertMaterial({ color: 0x2f2a33 });
    const fpCrimson = new THREE.MeshLambertMaterial({ color: 0xb91c1c });
    const fpGold = new THREE.MeshLambertMaterial({ color: 0xd99b26 });
    const fpCoreMat = new THREE.MeshBasicMaterial({ color: 0xff6a14 });
    const fpFlashMat = new THREE.MeshBasicMaterial({
      color: 0xffae2b,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const gBody = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.17, 0.42), fpObsidian);
    gBody.position.set(0, 0, 0.04);
    const gTopRail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.36), fpGold);
    gTopRail.position.set(0, 0.1, 0.02);
    const gSideDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.12, 8), fpCrimson);
    gSideDrum.rotation.z = Math.PI / 2;
    gSideDrum.position.set(-0.11, -0.07, 0.06);
    for (const s of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.12, 0.28), fpCrimson);
      fin.position.set(s * 0.11, 0.04, -0.05);
      fin.rotation.y = s * 0.14;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.028, 0.3), fpGold);
      trim.position.set(s * 0.11, 0.1, -0.06);
      trim.rotation.y = s * 0.14;
      fpGun.add(fin, trim);
    }

    const fpBarrels = new THREE.Group();
    fpBarrels.position.set(0, 0.01, -0.44);
    const fpBGeo = new THREE.CylinderGeometry(0.018, 0.02, 0.62, 6);
    fpBGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const br = new THREE.Mesh(fpBGeo, i % 2 === 0 ? fpObsidian : fpGunmetal);
      br.position.set(Math.cos(ang) * 0.055, Math.sin(ang) * 0.055, 0);
      fpBarrels.add(br);
    }
    const gCore = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.54, 6), fpCoreMat);
    gCore.rotation.x = Math.PI / 2;
    const gClampA = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.084, 0.05, 8), fpGold);
    gClampA.rotation.x = Math.PI / 2;
    gClampA.position.z = 0.14;
    const gClampB = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.06, 8), fpCrimson);
    gClampB.rotation.x = Math.PI / 2;
    gClampB.position.z = -0.18;
    const gClampC = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.04, 8), fpGold);
    gClampC.rotation.x = Math.PI / 2;
    gClampC.position.z = -0.25;
    fpBarrels.add(gCore, gClampA, gClampB, gClampC);

    const fpFlash = new THREE.Group();
    fpFlash.position.set(0, 0.01, -0.78);
    const ff1 = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.32), fpFlashMat);
    const ff2 = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.1), fpFlashMat);
    ff2.rotation.y = Math.PI / 2;
    fpFlash.add(ff1, ff2);

    const gTip = new THREE.Object3D();
    gTip.position.set(0, 0.01, -0.76);
    fpGun.add(gBody, gTopRail, gSideDrum, fpBarrels, fpFlash, gTip);
    fpGun.position.set(0.28, -0.25, -0.42);
    camera.add(fpGun);

    // Shared transient FX geometries
    const projGeo = new THREE.SphereGeometry(0.32, 8, 6);
    const projMat = new THREE.MeshBasicMaterial({ color: 0xff6b18 });
    const ringGeoShared = new THREE.RingGeometry(0.5, 0.85, 18);
    ringGeoShared.rotateX(-Math.PI / 2);

    // Runtime state
    let nextEnemyId = 1;
    let nextDmgId = 1;
    const enemies: EnemyEntity[] = [];
    const projectiles: ProjectileEntity[] = [];
    const ringBursts: RingBurstEntity[] = [];
    const tracers: TracerEntity[] = [];
    const beams: BeamEntity[] = [];
    let damages: FloatingDmg[] = [];

    // Player physics state
    let playerX = 0;
    let playerY = 0;
    let playerZ = 9.0;
    let playerVY = 0;
    let onGround = true;
    let jumpsLeft = 2;
    let playerFacingYaw = 0;

    // Camera orbital state
    let camYaw = 0;
    let camPitch = -0.18;
    let camDist = 8.8;

    // Blox Fruits RPG progression
    let level = 1;
    let exp = 0;
    let expNext = 100;
    let beli = 250;
    let levelUpTimer = 0;
    let maxHp = 150;
    let playerHp = maxHp;
    let maxEnergy = 150;
    let energy = maxEnergy;
    let stats: StatPointsState = { points: 3, melee: 1, defense: 1, sword: 1, gun: 1 };
    let powerBonus = 1;

    // Combat timers
    let ammo = MAX_AMMO;
    let reloading = false;
    let reloadTimer = 0;
    let atkCooldown = 0;
    let comboStep = 0;
    let swingTimer = 0;
    let recoilKick = 0;
    let barrelSpinSpeed = 0;
    let muzzleFlashTimer = 0;
    let shotCount = 0;
    let walkBob = 0;
    let dashCooldown = 0;
    let dashTimer = 0;
    let dashVX = 0;
    let dashVZ = 0;
    let beamCooldown = 0;
    let slamCooldown = 0;

    let wave = 1;
    let waveSpawnQueue: EnemyType[] = [];
    let spawnTimer = 0;
    let waveBanner: string | null = null;
    let waveBannerTimer = 0;
    let waveClearDelay = 0;

    let score = 0;
    let bestScore = readStoredInt(BEST_SCORE_KEY);
    let bestWave = readStoredInt(BEST_WAVE_KEY);
    let kills = 0;

    let hitMarker: 'none' | 'hit' | 'crit' | 'kill' = 'none';
    let hitMarkerTimer = 0;
    let centerCueTimer = 0;
    let centerCueText = '';
    let hurtFlash = 0;
    let lastLockedEnemyId: number | null = null;
    let hudThrottle = 0;
    let elapsed = 0;

    const clearDynamic = () => {
      for (const e of enemies) {
        scene.remove(e.handle.group);
        e.handle.dispose();
      }
      enemies.length = 0;
      for (const p of projectiles) scene.remove(p.mesh);
      projectiles.length = 0;
      for (const r of ringBursts) {
        scene.remove(r.mesh);
        (r.mesh.material as THREE.Material).dispose();
      }
      ringBursts.length = 0;
      for (const t of tracers) {
        scene.remove(t.mesh);
        t.mesh.geometry.dispose();
        (t.mesh.material as THREE.Material).dispose();
      }
      tracers.length = 0;
      for (const b of beams) {
        scene.remove(b.mesh);
        b.mesh.geometry.dispose();
        (b.mesh.material as THREE.Material).dispose();
      }
      beams.length = 0;
      damages = [];
    };

    const spawnRing = (x: number, y: number, z: number, colorHex: number, growSpeed = 9) => {
      if (ringBursts.length > 6) return;
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(ringGeoShared, mat);
      mesh.position.set(x, y, z);
      scene.add(mesh);
      ringBursts.push({ mesh, life: 0, maxLife: 0.34, growSpeed });
    };

    const spawnTracer = (
      sx: number,
      sy: number,
      sz: number,
      ex: number,
      ey: number,
      ez: number,
      colorHex: number,
    ) => {
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(sx, sy, sz),
        new THREE.Vector3(ex, ey, ez),
      ]);
      const mat = new THREE.LineBasicMaterial({ color: colorHex });
      const line = new THREE.Line(geo, mat);
      scene.add(line);
      tracers.push({ mesh: line, life: 0, maxLife: 0.08 });
    };

    const spawnEnemy = (type: EnemyType, slotIdx: number) => {
      const handle = buildFastEnemy(type, Math.max(0, wave - 1));
      const isBoss = type === 'boss_warden';
      let sx = 0;
      let sz = -10.5;
      if (!isBoss) {
        const angle = -Math.PI * 0.85 + (slotIdx % 5) * (Math.PI * 0.17);
        const dist = 11 + (slotIdx % 2) * 3.5;
        sx = Math.cos(angle) * dist;
        sz = Math.sin(angle) * dist - 1.5;
      }
      handle.group.position.set(sx, 0, sz);
      scene.add(handle.group);

      const eLevel = isBoss ? wave * 5 + 10 : Math.max(1, wave * 3 + (type === 'bronze_sentinel' ? 3 : 0));
      enemies.push({
        id: nextEnemyId++,
        type,
        level: eLevel,
        handle,
        hp: handle.maxHp,
        maxHp: handle.maxHp,
        x: sx,
        y: 0,
        z: sz,
        yaw: 0,
        speed: handle.baseSpeed,
        attackCooldown: 1.0 + Math.random() * 0.8,
        telegraphTimer: 0,
        hitFlashTimer: 0,
        staggerTimer: 0,
        bobPhase: Math.random() * Math.PI * 2,
        strafeDir: Math.random() > 0.5 ? 1 : -1,
        isBoss,
      });
    };

    const startWave = (waveNum: number) => {
      wave = waveNum;
      waveSpawnQueue = createWavePlan(waveNum);
      spawnTimer = 0.2;
      waveBanner = waveNum % 3 === 0 ? `BOSS WAVE ${waveNum}` : `WAVE ${waveNum}`;
      waveBannerTimer = 2.2;
      audio.playWaveGong();
      if (wave > bestWave) {
        bestWave = wave;
        writeStoredInt(BEST_WAVE_KEY, bestWave);
      }
      const first = waveSpawnQueue.shift();
      if (first) spawnEnemy(first, 0);
    };

    const projectPct = (wx: number, wy: number, wz: number): [number, number, boolean] => {
      _vC.set(wx, wy, wz).project(camera);
      return [(_vC.x * 0.5 + 0.5) * 100, (-_vC.y * 0.5 + 0.5) * 100, _vC.z >= -1 && _vC.z <= 1];
    };

    // Strict Shift-Lock Enemy Resolver aligned with the raised green reticle
    const resolveCenterLock = (): {
      enemy: EnemyEntity | null;
      isCrit: boolean;
      hitPoint: THREE.Vector3;
    } => {
      camera.updateMatrixWorld();
      _aimRaycaster.setFromCamera(_aimNdc, camera);
      _rayOrigin.copy(_aimRaycaster.ray.origin);
      _camForward.copy(_aimRaycaster.ray.direction);

      let best: EnemyEntity | null = null;
      let bestCrit = false;
      let bestDist = Infinity;
      const bestHit = new THREE.Vector3();

      for (const e of enemies) {
        const wy = e.y + e.handle.weakSpotOffsetY;
        const wzOff = e.isBoss ? 0.55 : 0.22;
        const wx = e.x + Math.sin(e.yaw) * wzOff;
        const wz = e.z + Math.cos(e.yaw) * wzOff;

        _vB.set(wx - _rayOrigin.x, wy - _rayOrigin.y, wz - _rayOrigin.z);
        const tW = _vB.dot(_camForward);
        if (tW > 0.6 && tW < 64) {
          _vDir.copy(_camForward).multiplyScalar(tW).add(_rayOrigin);
          if (Math.hypot(_vDir.x - wx, _vDir.y - wy, _vDir.z - wz) <= e.handle.weakSpotRadius * 1.28 && tW < bestDist) {
            best = e;
            bestCrit = true;
            bestDist = tW;
            bestHit.set(wx, wy, wz);
            continue;
          }
        }

        const midY = e.y + e.handle.height * 0.5;
        _vB.set(e.x - _rayOrigin.x, midY - _rayOrigin.y, e.z - _rayOrigin.z);
        const tB = _vB.dot(_camForward);
        if (tB > 0.6 && tB < 64) {
          _vDir.copy(_camForward).multiplyScalar(tB).add(_rayOrigin);
          const dy = _vDir.y - e.y;
          if (dy >= -0.25 && dy <= e.handle.height + 0.35 && Math.hypot(_vDir.x - e.x, _vDir.z - e.z) <= e.handle.hitRadius * 1.25 && tB < bestDist) {
            best = e;
            bestCrit = false;
            bestDist = tB;
            bestHit.set(_vDir.x, THREE.MathUtils.clamp(_vDir.y, e.y + 0.5, e.y + e.handle.height - 0.1), _vDir.z);
          }
        }
      }
      return { enemy: best, isCrit: bestCrit, hitPoint: bestHit };
    };

    const damageEnemy = (
      e: EnemyEntity,
      baseDmg: number,
      hitX: number,
      hitY: number,
      hitZ: number,
      isCrit: boolean,
      statBonus = 0,
      color?: string,
    ) => {
      const dmg = Math.round((baseDmg + statBonus * 6) * powerBonus);
      e.hp -= dmg;
      e.hitFlashTimer = 0.1;
      e.staggerTimer = isCrit ? 0.2 : 0.08;

      const kbX = e.x - playerX;
      const kbZ = e.z - playerZ;
      const kbL = Math.hypot(kbX, kbZ) || 1;
      e.x += (kbX / kbL) * (e.isBoss ? 0.16 : 0.42);
      e.z += (kbZ / kbL) * (e.isBoss ? 0.16 : 0.42);

      const [sx, sy, vis] = projectPct(hitX, hitY + 0.35, hitZ);
      if (vis) {
        damages.push({
          id: nextDmgId++,
          text: isCrit ? `CRIT ${dmg}` : `${dmg}`,
          xPct: sx + (Math.random() - 0.5) * 3,
          yPct: sy - 2,
          crit: isCrit,
          color: color || (isCrit ? '#FACC15' : '#86EFAC'),
          age: 0,
        });
      }

      if (e.hp <= 0) {
        hitMarker = 'kill';
        hitMarkerTimer = 0.22;
        kills += 1;
        score += e.handle.scoreValue + (isCrit ? 50 : 0);
        beli += e.isBoss ? 2500 : e.type === 'bronze_sentinel' ? 420 : 185;
        exp += e.isBoss ? 145 : e.type === 'bronze_sentinel' ? 48 : 28;
        if (exp >= expNext) {
          exp -= expNext;
          level += 1;
          expNext = Math.round(expNext * 1.3);
          stats.points += 3;
          maxHp += 25;
          maxEnergy += 20;
          playerHp = maxHp;
          energy = maxEnergy;
          levelUpTimer = 2.0;
          audio.playLevelUp();
          spawnRing(playerX, playerY + 0.2, playerZ, 0xffe63b, 12);
        }
        if (score > bestScore) {
          bestScore = score;
          writeStoredInt(BEST_SCORE_KEY, bestScore);
        }
        audio.playEnemyKill(e.isBoss);
        spawnRing(e.x, 0.18, e.z, 0x22ff88, 6.5);
        scene.remove(e.handle.group);
        e.handle.dispose();
        const idx = enemies.indexOf(e);
        if (idx >= 0) enemies.splice(idx, 1);
      } else {
        hitMarker = isCrit ? 'crit' : 'hit';
        hitMarkerTimer = 0.15;
        if (isCrit) audio.playCrit();
        else audio.playHit();
      }
    };

    const damagePlayer = (rawDmg: number) => {
      if (dashTimer > 0 || controlsRef.current.phase !== 'playing') return;
      const dmg = Math.max(4, Math.round(rawDmg));
      playerHp = Math.max(0, playerHp - dmg);
      hurtFlash = 0.55;
      audio.playHurt();
      if (playerHp <= 0) {
        controlsRef.current.phase = 'gameover';
        controlsRef.current.fireHeld = false;
        releaseLockSafely();
        audio.playDefeat();
      }
    };

    const performAttack = () => {
      const tool = controlsRef.current.equippedTool;
      if (tool === 'gun') {
        if (reloading || atkCooldown > 0) return;
        if (ammo <= 0) {
          reloading = true;
          reloadTimer = RELOAD_TIME;
          audio.playReloadStart();
          return;
        }
        ammo -= 1;
        shotCount += 1;
        atkCooldown = 0.088;
        recoilKick = 0.045;
        muzzleFlashTimer = 0.065;
        barrelSpinSpeed = Math.min(28, barrelSpinSpeed + 11);
        audio.playShot();

        const isFP = camDist < FIRST_PERSON_THRESHOLD;
        if (isFP) gTip.getWorldPosition(_vA);
        else avatar.muzzlePoint.getWorldPosition(_vA);

        const emberPalette = [0xff6a14, 0xfacc15, 0xef4444];
        const tracerHex = emberPalette[shotCount % emberPalette.length];

        const lock = resolveCenterLock();
        if (lock.enemy && controlsRef.current.shiftLocked) {
          spawnTracer(_vA.x, _vA.y, _vA.z, lock.hitPoint.x, lock.hitPoint.y, lock.hitPoint.z, lock.isCrit ? 0xfacc15 : tracerHex);
          spawnRing(lock.hitPoint.x, lock.hitPoint.y, lock.hitPoint.z, lock.isCrit ? 0xfacc15 : 0xff6a14, 3.8);
          damageEnemy(
            lock.enemy,
            lock.isCrit ? 32 : 18,
            lock.hitPoint.x,
            lock.hitPoint.y,
            lock.hitPoint.z,
            lock.isCrit,
            Math.ceil(stats.gun * 0.5),
            lock.isCrit ? '#FACC15' : '#FF8C32',
          );
        } else {
          camera.updateMatrixWorld();
          _aimRaycaster.setFromCamera(_aimNdc, camera);
          const end = _aimRaycaster.ray.origin.clone().add(_aimRaycaster.ray.direction.clone().multiplyScalar(36));
          spawnTracer(_vA.x, _vA.y, _vA.z, end.x, end.y, end.z, tracerHex);
          centerCueTimer = 0.65;
          centerCueText = controlsRef.current.shiftLocked ? 'CENTER ENEMY TO HIT' : 'TAP LOCK [SHIFT]';
        }
        if (ammo <= 0) {
          reloading = true;
          reloadTimer = RELOAD_TIME;
          audio.playReloadStart();
        }
      } else {
        // Combat or Spirit Blade melee combo
        if (atkCooldown > 0) return;
        atkCooldown = tool === 'blade' ? 0.3 : 0.26;
        swingTimer = 0.22;
        comboStep = (comboStep + 1) % 3;
        audio.playSlash(comboStep);
        const reach = tool === 'blade' ? 5.6 : 4.8;
        spawnRing(playerX, playerY + 1.1, playerZ, tool === 'blade' ? 0x22ff88 : 0x38bdf8, reach * 1.05);

        if (!controlsRef.current.shiftLocked) {
          centerCueTimer = 0.6;
          centerCueText = 'TAP LOCK [SHIFT]';
          return;
        }
        const lock = resolveCenterLock();
        if (lock.enemy && Math.hypot(lock.enemy.x - playerX, lock.enemy.z - playerZ) <= reach + 2.2) {
          damageEnemy(
            lock.enemy,
            comboStep === 2 ? 56 : 36,
            lock.hitPoint.x,
            lock.hitPoint.y,
            lock.hitPoint.z,
            comboStep === 2 || lock.isCrit,
            tool === 'blade' ? stats.sword : stats.melee,
            tool === 'blade' ? '#4ADE80' : '#7DD3FC',
          );
        } else {
          // Close-range melee sweep
          for (let i = enemies.length - 1; i >= 0; i--) {
            const e = enemies[i];
            if (Math.hypot(e.x - playerX, e.z - playerZ) <= reach) {
              damageEnemy(e, comboStep === 2 ? 48 : 30, e.x, e.y + 1.5, e.z, comboStep === 2, tool === 'blade' ? stats.sword : stats.melee);
            }
          }
        }
      }
    };

    const castSkill = (skill: 'beam' | 'slam' | 'heal') => {
      if (skill === 'beam') {
        if (beamCooldown > 0 || energy < 25) return;
        beamCooldown = 4.5;
        energy -= 25;
        audio.playBeam();
        camera.updateMatrixWorld();
        _aimRaycaster.setFromCamera(_aimNdc, camera);
        const start = new THREE.Vector3(playerX, playerY + 1.5, playerZ);
        const end = _aimRaycaster.ray.origin.clone().add(_aimRaycaster.ray.direction.clone().multiplyScalar(34));
        const dir = end.clone().sub(start);
        const bm = new THREE.Mesh(
          new THREE.CylinderGeometry(0.35, 0.72, dir.length(), 8),
          new THREE.MeshBasicMaterial({ color: 0xffe63b, transparent: true, opacity: 0.9 }),
        );
        bm.geometry.rotateX(Math.PI / 2);
        bm.position.copy(start).addScaledVector(dir, 0.5);
        bm.lookAt(end);
        scene.add(bm);
        beams.push({ mesh: bm, life: 0, maxLife: 0.28 });

        if (controlsRef.current.shiftLocked) {
          const lock = resolveCenterLock();
          if (lock.enemy) {
            damageEnemy(lock.enemy, 130, lock.hitPoint.x, lock.hitPoint.y, lock.hitPoint.z, true, stats.gun + stats.sword, '#FFE63B');
          } else {
            centerCueTimer = 0.65;
            centerCueText = 'CENTER ENEMY FOR [Z]';
          }
        }
      } else if (skill === 'slam') {
        if (slamCooldown > 0 || energy < 30) return;
        slamCooldown = 6.5;
        energy -= 30;
        audio.playSlam();
        spawnRing(playerX, 0.16, playerZ, 0xffe63b, 18);
        for (let i = enemies.length - 1; i >= 0; i--) {
          const e = enemies[i];
          if (Math.hypot(e.x - playerX, e.z - playerZ) <= 11.5) {
            damageEnemy(e, 100, e.x, e.y + 1.6, e.z, true, stats.melee, '#FFE63B');
          }
        }
      } else if (skill === 'heal') {
        if (energy < 35) return;
        energy -= 35;
        playerHp = Math.min(maxHp, playerHp + Math.round(maxHp * 0.4));
        audio.playHeal();
        spawnRing(playerX, playerY + 0.18, playerZ, 0x22ff88, 9);
      }
    };

    const resetMatch = (goPlaying: boolean) => {
      clearDynamic();
      playerX = 0;
      playerY = 0;
      playerZ = 9.0;
      playerVY = 0;
      onGround = true;
      jumpsLeft = 2;
      playerFacingYaw = 0;
      camYaw = 0;
      camPitch = -0.18;
      camDist = 8.8;
      controlsRef.current.targetCamDist = 8.8;
      controlsRef.current.equippedTool = 'gun';

      level = 1;
      exp = 0;
      expNext = 100;
      beli = 250;
      stats = { points: 3, melee: 1, defense: 1, sword: 1, gun: 1 };
      powerBonus = 1;
      maxHp = 150;
      playerHp = maxHp;
      maxEnergy = 150;
      energy = maxEnergy;

      ammo = MAX_AMMO;
      reloading = false;
      atkCooldown = 0;
      dashCooldown = 0;
      beamCooldown = 0;
      slamCooldown = 0;
      score = 0;
      kills = 0;
      hurtFlash = 0;
      hitMarker = 'none';
      centerCueTimer = 0;
      waveClearDelay = 0;
      lastLockedEnemyId = null;

      if (goPlaying) {
        controlsRef.current.phase = 'playing';
        startWave(1);
      } else {
        controlsRef.current.phase = 'title';
        spawnEnemy('boss_warden', 0);
        enemies[0].x = 0;
        enemies[0].z = -10.5;
        enemies[0].handle.group.position.set(0, 0, -10.5);
      }
    };

    resetMatch(false);

    const onResize = () => {
      if (!mount) return;
      const w = mount.clientWidth || 1280;
      const h = mount.clientHeight || 720;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(mount);
    window.addEventListener('resize', onResize);

    const onPointerLockChange = () => {
      controlsRef.current.pointerLocked = document.pointerLockElement === renderer.domElement;
    };
    document.addEventListener('pointerlockchange', onPointerLockChange);

    let dragging = false;
    let lastDX = 0;
    let lastDY = 0;

    const onWheel = (e: WheelEvent) => {
      if (controlsRef.current.phase !== 'playing') return;
      e.preventDefault();
      controlsRef.current.targetCamDist = THREE.MathUtils.clamp(
        controlsRef.current.targetCamDist + Math.sign(e.deltaY) * 1.3,
        0,
        16,
      );
      if (controlsRef.current.targetCamDist < FIRST_PERSON_THRESHOLD) {
        controlsRef.current.targetCamDist = 0;
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      if (controlsRef.current.phase !== 'playing') return;
      const sens = 0.0028;
      if (controlsRef.current.pointerLocked && controlsRef.current.shiftLocked) {
        camYaw -= e.movementX * sens;
        camPitch = THREE.MathUtils.clamp(camPitch - e.movementY * sens, -0.78, 0.7);
      } else if (dragging) {
        const dx = e.clientX - lastDX;
        const dy = e.clientY - lastDY;
        lastDX = e.clientX;
        lastDY = e.clientY;
        camYaw -= dx * sens * 1.5;
        camPitch = THREE.MathUtils.clamp(camPitch - dy * sens * 1.5, -0.78, 0.7);
      }
    };

    const onMouseDown = (e: MouseEvent) => {
      if (controlsRef.current.phase !== 'playing') return;
      if (performance.now() - lastTouchTimeRef.current < 450) return;
      audio.unlock();
      lastDX = e.clientX;
      lastDY = e.clientY;
      dragging = true;
      if (e.button === 0) {
        if (controlsRef.current.shiftLocked && !controlsRef.current.pointerLocked) {
          requestLockSafely();
        }
        controlsRef.current.fireHeld = true;
        performAttack();
      }
    };
    const onMouseUp = () => {
      dragging = false;
      controlsRef.current.fireHeld = false;
    };
    const onContextMenu = (e: MouseEvent) => {
      if (controlsRef.current.phase === 'playing') e.preventDefault();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) e.preventDefault();
      if ((code === 'ShiftLeft' || code === 'ShiftRight') && !e.repeat) {
        const next = !controlsRef.current.shiftLocked;
        controlsRef.current.shiftLocked = next;
        if (next && controlsRef.current.phase === 'playing') requestLockSafely();
        else if (!next) releaseLockSafely();
      }
      if (code === 'KeyV' && !e.repeat && controlsRef.current.phase === 'playing') {
        controlsRef.current.targetCamDist =
          controlsRef.current.targetCamDist < FIRST_PERSON_THRESHOLD ? 8.8 : 0;
      }
      if (code === 'KeyI') controlsRef.current.targetCamDist = Math.max(0, controlsRef.current.targetCamDist - 1.5);
      if (code === 'KeyO') controlsRef.current.targetCamDist = Math.min(16, controlsRef.current.targetCamDist + 1.5);
      if (code === 'Digit1') controlsRef.current.equippedTool = 'combat';
      if (code === 'Digit2') controlsRef.current.equippedTool = 'blade';
      if (code === 'Digit3') controlsRef.current.equippedTool = 'gun';
      if (code === 'Digit4' || code === 'KeyZ') controlsRef.current.pendingSkill = 'beam';
      if (code === 'Digit5' || code === 'KeyX') controlsRef.current.pendingSkill = 'slam';
      if (code === 'KeyC') controlsRef.current.pendingSkill = 'heal';
      if (code === 'KeyQ' && !e.repeat) controlsRef.current.pendingDash = true;
      if (code === 'Space' && !e.repeat && controlsRef.current.phase === 'playing') controlsRef.current.pendingJump = true;
      if (code === 'KeyR' && controlsRef.current.phase === 'playing') controlsRef.current.pendingReload = true;
      if (code === 'KeyF') controlsRef.current.fireHeld = true;
      if ((code === 'KeyP' || code === 'Escape') && !e.repeat && (controlsRef.current.phase === 'playing' || controlsRef.current.phase === 'paused')) {
        controlsRef.current.pendingPauseToggle = true;
      }
      if (code === 'Enter' && controlsRef.current.phase === 'title') startGame();
      controlsRef.current.keys.add(code);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      controlsRef.current.keys.delete(e.code);
      if (e.code === 'KeyF') controlsRef.current.fireHeld = false;
    };

    const dom = renderer.domElement;
    dom.addEventListener('mousedown', onMouseDown);
    dom.addEventListener('wheel', onWheel, { passive: false });
    dom.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const resolveObstacles = (x: number, z: number, r: number): [number, number] => {
      let nx = x;
      let nz = z;
      for (const ob of island.obstacles) {
        const dx = nx - ob.x;
        const dz = nz - ob.z;
        const md = ob.r + r;
        const d2 = dx * dx + dz * dz;
        if (d2 < md * md) {
          const d = Math.sqrt(d2) || 0.001;
          nx = ob.x + (dx / d) * md;
          nz = ob.z + (dz / d) * md;
        }
      }
      const rad = Math.hypot(nx, nz);
      const maxR = island.arenaRadius - r;
      if (rad > maxR) {
        nx = (nx / rad) * maxR;
        nz = (nz / rad) * maxR;
      }
      return [nx, nz];
    };

    const pushHud = () => {
      const boss = enemies.find((e) => e.isBoss) || null;
      const lock = resolveCenterLock();
      let lockState: LockIndicatorState = { active: false, isCrit: false, xPct: 50, yPct: 50, label: '' };
      if (controlsRef.current.phase === 'playing' && lock.enemy && controlsRef.current.shiftLocked) {
        const [lx, ly, vis] = projectPct(lock.hitPoint.x, lock.hitPoint.y, lock.hitPoint.z);
        if (vis) {
          lockState = {
            active: true,
            isCrit: lock.isCrit,
            xPct: lx,
            yPct: ly,
            label: lock.isCrit ? 'CRIT' : lock.enemy.handle.label.toUpperCase(),
          };
        }
      }

      const enemyBars: EnemyBarSnap[] = [];
      if (controlsRef.current.phase === 'playing') {
        for (const e of enemies) {
          if (e.isBoss) continue;
          const [bx, by, vis] = projectPct(e.x, e.y + e.handle.height + 0.5, e.z);
          if (vis && bx >= 2 && bx <= 98 && by >= 4 && by <= 88) {
            enemyBars.push({
              id: e.id,
              xPct: bx,
              yPct: by,
              hpPct: Math.max(0, e.hp / e.maxHp),
              level: e.level,
              label: e.handle.label,
            });
          }
        }
      }

      setHud({
        phase: controlsRef.current.phase,
        hp: Math.ceil(playerHp),
        maxHp,
        energy: Math.ceil(energy),
        maxEnergy,
        level,
        exp,
        expNext,
        beli,
        ammo,
        maxAmmo: MAX_AMMO,
        reloading,
        wave,
        enemiesRemaining: enemies.length + waveSpawnQueue.length,
        score,
        bestScore,
        bestWave,
        kills,
        equippedTool: controlsRef.current.equippedTool,
        beamCdSec: Math.ceil(beamCooldown),
        slamCdSec: Math.ceil(slamCooldown),
        isFirstPerson: camDist < FIRST_PERSON_THRESHOLD,
        shiftLocked: controlsRef.current.shiftLocked,
        hitMarker,
        centerCueText: centerCueTimer > 0 ? centerCueText : '',
        waveBanner,
        levelUpTimer,
        hurtFlash,
        boss: boss ? { label: boss.handle.label, hp: Math.max(0, Math.ceil(boss.hp)), maxHp: boss.maxHp, level: boss.level } : null,
        lockTarget: lockState,
        enemyBars: enemyBars.slice(0, 6),
        damages: damages.slice(-5),
        stats: { ...stats },
      });
    };

    let disposed = false;
    let rafId = 0;
    let pollTimer = 0;
    let lastTime = performance.now();
    const gl2 = isSoftwareGl ? (renderer.getContext() as WebGL2RenderingContext) : null;

    const afterDraw = (next: () => void) => {
      if (!isSoftwareGl || !gl2 || typeof gl2.fenceSync !== 'function') {
        rafId = requestAnimationFrame(next);
        return;
      }
      const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
      const st = performance.now();
      const poll = () => {
        if (disposed) {
          if (sync) gl2.deleteSync(sync);
          return;
        }
        const res = sync ? gl2.clientWaitSync(sync, 0, 0) : gl2.ALREADY_SIGNALED;
        if (res === gl2.ALREADY_SIGNALED || res === gl2.CONDITION_SATISFIED || performance.now() - st > 80) {
          if (sync) gl2.deleteSync(sync);
          rafId = requestAnimationFrame(next);
        } else {
          pollTimer = window.setTimeout(poll, 4);
        }
      };
      pollTimer = window.setTimeout(poll, 4);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      // Pending UI commands
      if (controlsRef.current.pendingStart) {
        controlsRef.current.pendingStart = false;
        resetMatch(true);
      }
      if (controlsRef.current.pendingRestart) {
        controlsRef.current.pendingRestart = false;
        resetMatch(true);
      }
      if (controlsRef.current.pendingPauseToggle) {
        controlsRef.current.pendingPauseToggle = false;
        if (controlsRef.current.phase === 'playing') {
          controlsRef.current.phase = 'paused';
          releaseLockSafely();
        } else if (controlsRef.current.phase === 'paused') {
          controlsRef.current.phase = 'playing';
          if (controlsRef.current.shiftLocked) requestLockSafely();
        }
        pushHud();
      }
      if (controlsRef.current.pendingUpgrade) {
        const key = controlsRef.current.pendingUpgrade;
        controlsRef.current.pendingUpgrade = null;
        if (stats.points > 0) {
          stats.points -= 1;
          stats[key] += 1;
          if (key === 'defense') {
            maxHp += 30;
            playerHp += 30;
          } else if (key === 'melee') {
            maxEnergy += 20;
            energy += 20;
          }
          audio.playCrit();
        }
      }
      if (controlsRef.current.pendingShop) {
        const item = controlsRef.current.pendingShop;
        controlsRef.current.pendingShop = null;
        if (item === 'heal' && beli >= 150) {
          beli -= 150;
          playerHp = maxHp;
          energy = maxEnergy;
          audio.playHeal();
        } else if (item === 'hp_up' && beli >= 400) {
          beli -= 400;
          maxHp += 50;
          playerHp = maxHp;
          audio.playLevelUp();
        } else if (item === 'pwr_up' && beli >= 600) {
          beli -= 600;
          powerBonus += 0.2;
          audio.playLevelUp();
        }
      }

      if (controlsRef.current.phase === 'title') {
        avatar.root.visible = true;
        avatar.root.position.set(0, 0, 5.5);
        avatar.root.rotation.y = 0;
        fpGun.visible = false;
        camera.position.set(Math.sin(elapsed * 0.22) * 2.5, 4.2, 16.5);
        camera.lookAt(0, 1.8, -6);
        if (enemies[0]?.handle.haloRing) enemies[0].handle.haloRing.rotation.z = elapsed * 0.5;
      } else if (controlsRef.current.phase === 'playing') {
        // Regenerate energy smoothly
        energy = Math.min(maxEnergy, energy + dt * 9.5);

        camDist += (controlsRef.current.targetCamDist - camDist) * Math.min(1, dt * 12);
        const isFP = camDist < FIRST_PERSON_THRESHOLD;

        if (controlsRef.current.touchLookDX !== 0 || controlsRef.current.touchLookDY !== 0) {
          camYaw -= controlsRef.current.touchLookDX * 0.0052;
          camPitch = THREE.MathUtils.clamp(camPitch - controlsRef.current.touchLookDY * 0.0052, -0.78, 0.7);
          controlsRef.current.touchLookDX = 0;
          controlsRef.current.touchLookDY = 0;
        }

        const k = controlsRef.current.keys;
        if (k.has('ArrowLeft')) camYaw += dt * 2.2;
        if (k.has('ArrowRight')) camYaw -= dt * 2.2;

        let moveF = 0;
        let moveR = 0;
        if (k.has('KeyW') || k.has('ArrowUp')) moveF += 1;
        if (k.has('KeyS') || k.has('ArrowDown')) moveF -= 1;
        if (k.has('KeyD')) moveR += 1;
        if (k.has('KeyA')) moveR -= 1;
        moveF += -controlsRef.current.touchMoveY;
        moveR += controlsRef.current.touchMoveX;
        const mLen = Math.hypot(moveF, moveR);
        if (mLen > 1) {
          moveF /= mLen;
          moveR /= mLen;
        }

        _camForward.set(-Math.sin(camYaw), 0, -Math.cos(camYaw));
        _camRight.set(Math.cos(camYaw), 0, -Math.sin(camYaw));
        const wishX = _camForward.x * moveF + _camRight.x * moveR;
        const wishZ = _camForward.z * moveF + _camRight.z * moveR;

        // Jump + Sky Jump (Geppo)
        if (controlsRef.current.pendingJump) {
          controlsRef.current.pendingJump = false;
          if (onGround) {
            playerVY = JUMP_VEL;
            onGround = false;
            jumpsLeft = 1;
            audio.playJump(false);
            spawnRing(playerX, playerY + 0.08, playerZ, 0xe2e8f0, 5.5);
          } else if (jumpsLeft > 0) {
            playerVY = DOUBLE_JUMP_VEL;
            jumpsLeft -= 1;
            audio.playJump(true);
            spawnRing(playerX, playerY + 0.08, playerZ, 0xffe63b, 8.0);
          }
        }

        // Flash Dash [Q]
        dashCooldown = Math.max(0, dashCooldown - dt);
        if (controlsRef.current.pendingDash) {
          controlsRef.current.pendingDash = false;
          if (dashCooldown <= 0 && energy >= 12) {
            energy -= 12;
            dashCooldown = 1.5;
            dashTimer = 0.2;
            const df = mLen > 0.1 ? wishX : _camForward.x;
            const dr = mLen > 0.1 ? wishZ : _camForward.z;
            const dl = Math.hypot(df, dr) || 1;
            dashVX = (df / dl) * 24;
            dashVZ = (dr / dl) * 24;
            audio.playDash();
            spawnRing(playerX, playerY + 0.3, playerZ, 0x22ff88, 9);
          }
        }

        if (dashTimer > 0) {
          dashTimer -= dt;
          playerX += dashVX * dt;
          playerZ += dashVZ * dt;
        } else {
          playerX += wishX * 9.0 * dt;
          playerZ += wishZ * 9.0 * dt;
        }

        if (!onGround || playerVY > 0) {
          playerVY -= GRAVITY * dt;
          playerY += playerVY * dt;
          if (playerY <= 0) {
            playerY = 0;
            playerVY = 0;
            onGround = true;
            jumpsLeft = 2;
          }
        }
        [playerX, playerZ] = resolveObstacles(playerX, playerZ, PLAYER_RADIUS);

        // Character rotation
        if (controlsRef.current.shiftLocked || isFP) {
          let diff = camYaw - playerFacingYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          playerFacingYaw += diff * Math.min(1, dt * 16);
        } else if (mLen > 0.12) {
          const targetYaw = Math.atan2(-wishX, -wishZ);
          let diff = targetYaw - playerFacingYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          playerFacingYaw += diff * Math.min(1, dt * 12);
        }

        // Cooldowns & pending actions
        atkCooldown = Math.max(0, atkCooldown - dt);
        beamCooldown = Math.max(0, beamCooldown - dt);
        slamCooldown = Math.max(0, slamCooldown - dt);
        if (swingTimer > 0) swingTimer -= dt;
        if (levelUpTimer > 0) levelUpTimer -= dt;
        recoilKick = Math.max(0, recoilKick - dt * 0.6);
        hurtFlash = Math.max(0, hurtFlash - dt * 2.2);
        hitMarkerTimer = Math.max(0, hitMarkerTimer - dt);
        if (hitMarkerTimer <= 0) hitMarker = 'none';
        centerCueTimer = Math.max(0, centerCueTimer - dt);
        if (waveBannerTimer > 0) {
          waveBannerTimer -= dt;
          if (waveBannerTimer <= 0) waveBanner = null;
        }

        if (controlsRef.current.pendingSkill) {
          const sk = controlsRef.current.pendingSkill;
          controlsRef.current.pendingSkill = null;
          castSkill(sk);
        }
        if (controlsRef.current.pendingReload) {
          controlsRef.current.pendingReload = false;
          if (!reloading && ammo < MAX_AMMO) {
            reloading = true;
            reloadTimer = RELOAD_TIME;
            audio.playReloadStart();
          }
        }
        if (reloading) {
          reloadTimer -= dt;
          if (reloadTimer <= 0) {
            reloading = false;
            ammo = MAX_AMMO;
            audio.playReloadComplete();
          }
        } else if (controlsRef.current.pendingAttack && atkCooldown <= 0) {
          controlsRef.current.pendingAttack = false;
          performAttack();
        } else if (controlsRef.current.fireHeld && atkCooldown <= 0) {
          performAttack();
        }

        // Spin Emberfang rotary barrels & pulse molten ember core + muzzle flash
        const firingGun = controlsRef.current.equippedTool === 'gun' && controlsRef.current.fireHeld && !reloading;
        if (firingGun) {
          barrelSpinSpeed = Math.min(28, barrelSpinSpeed + dt * 55);
        } else {
          barrelSpinSpeed = Math.max(0, barrelSpinSpeed - dt * 16);
        }
        avatar.gunBarrels.rotation.z += barrelSpinSpeed * dt;
        fpBarrels.rotation.z += barrelSpinSpeed * dt;
        const heatT = Math.min(1, barrelSpinSpeed / 22);
        const coreColorHex = heatT > 0.55 ? 0xffb703 : heatT > 0.2 ? 0xff6a14 : 0xd9480f;
        avatar.gunCoreMat.color.setHex(coreColorHex);
        fpCoreMat.color.setHex(coreColorHex);
        if (muzzleFlashTimer > 0) {
          muzzleFlashTimer = Math.max(0, muzzleFlashTimer - dt);
          const fAlpha = (muzzleFlashTimer / 0.065) * 0.95;
          avatar.gunFlashMat.opacity = fAlpha;
          fpFlashMat.opacity = fAlpha;
          avatar.gunFlash.rotation.z += dt * 45;
          fpFlash.rotation.z += dt * 45;
        } else {
          avatar.gunFlashMat.opacity = 0;
          fpFlashMat.opacity = 0;
        }

        // Camera placement
        _euler.set(camPitch, camYaw, 0, 'YXZ');
        camera.quaternion.setFromEuler(_euler);
        if (isFP) {
          camera.position.set(playerX, playerY + PLAYER_EYE_HEIGHT, playerZ);
          avatar.root.visible = false;
          fpGun.visible = controlsRef.current.equippedTool === 'gun';
          fpGun.position.z = -0.42 + recoilKick;
        } else {
          const shoulder = controlsRef.current.shiftLocked ? 1.15 : 0;
          const backX = Math.sin(camYaw) * Math.cos(camPitch) * camDist;
          const backY = -Math.sin(camPitch) * camDist;
          const backZ = Math.cos(camYaw) * Math.cos(camPitch) * camDist;
          const rx = Math.cos(camYaw) * shoulder;
          const rz = -Math.sin(camYaw) * shoulder;
          camera.position.set(
            playerX + backX + rx,
            Math.max(0.85, playerY + PLAYER_EYE_HEIGHT + 0.65 + backY),
            playerZ + backZ + rz,
          );
          avatar.root.visible = true;
          fpGun.visible = false;
        }

        // Animate avatar
        avatar.root.position.set(playerX, playerY, playerZ);
        avatar.root.rotation.y = playerFacingYaw;
        avatar.setEquippedTool(controlsRef.current.equippedTool === 'blade' ? 'blade' : 'gun');
        const movingMag = Math.min(1, mLen);
        walkBob += dt * (movingMag > 0.15 ? 11.5 : 2.0);
        const legSwing = onGround ? Math.sin(walkBob) * 0.65 * movingMag : 0.4;
        avatar.leftLeg.rotation.x = legSwing;
        avatar.rightLeg.rotation.x = -legSwing;
        avatar.leftArm.rotation.x = -legSwing * 0.7;
        avatar.rightArm.rotation.x =
          controlsRef.current.equippedTool === 'gun'
            ? 1.48 + recoilKick * 1.6
            : swingTimer > 0
              ? 1.6 - Math.sin((swingTimer / 0.22) * Math.PI) * 1.7
              : 0.4;
        avatar.capePivot.rotation.x = 0.12 + movingMag * 0.55;

        // Lock ping
        const curLock = resolveCenterLock();
        if (curLock.enemy && controlsRef.current.shiftLocked) {
          if (curLock.enemy.id !== lastLockedEnemyId) {
            lastLockedEnemyId = curLock.enemy.id;
            audio.playLockOn();
          }
        } else {
          lastLockedEnemyId = null;
        }

        // Wave spawning
        if (waveSpawnQueue.length > 0) {
          spawnTimer -= dt;
          if (spawnTimer <= 0 && enemies.length < 6) {
            spawnEnemy(waveSpawnQueue.shift()!, nextEnemyId);
            spawnTimer = 1.65;
          }
        } else if (enemies.length === 0) {
          waveClearDelay += dt;
          if (waveClearDelay >= 1.6) {
            waveClearDelay = 0;
            playerHp = Math.min(maxHp, playerHp + 28);
            startWave(wave + 1);
          }
        }

        // Enemies update
        for (const e of enemies) {
          e.bobPhase += dt * (e.type === 'ash_stalker' ? 8.5 : 4.5);
          if (e.hitFlashTimer > 0) {
            e.hitFlashTimer -= dt;
            for (const m of e.handle.hitMats) m.color.setHex(0xffffff);
          } else {
            for (let i = 0; i < e.handle.hitMats.length; i++) {
              e.handle.hitMats[i].color.setHex(e.handle.origColors[i]);
            }
          }
          if (e.staggerTimer > 0) e.staggerTimer -= dt;

          const toPX = playerX - e.x;
          const toPZ = playerZ - e.z;
          const dist = Math.hypot(toPX, toPZ) || 0.001;
          e.yaw = Math.atan2(toPX, toPZ);
          e.handle.group.rotation.y = e.yaw;
          if (e.handle.haloRing) e.handle.haloRing.rotation.z += dt * 1.1;

          if (e.telegraphTimer > 0) {
            e.telegraphTimer -= dt;
            if (e.handle.weaponPivot) e.handle.weaponPivot.rotation.x = -0.9;
            if (e.telegraphTimer <= 0) {
              if (e.handle.weaponPivot) e.handle.weaponPivot.rotation.x = 0.5;
              audio.playEnemyAttack();
              if (e.type === 'ember_acolyte') {
                const orb = new THREE.Mesh(projGeo, projMat);
                orb.position.set(e.x, 1.65, e.z);
                scene.add(orb);
                const ps = 10.5;
                projectiles.push({
                  mesh: orb,
                  x: e.x,
                  y: 1.65,
                  z: e.z,
                  vx: (toPX / dist) * ps,
                  vy: ((playerY + 1.3 - 1.65) / Math.max(1, dist)) * ps,
                  vz: (toPZ / dist) * ps,
                  life: 4.0,
                  damage: e.handle.damage,
                });
              } else if (dist <= e.handle.attackRange + 1.1 && playerY < 1.3) {
                damagePlayer(e.handle.damage);
              }
              e.attackCooldown = e.isBoss ? 2.5 : e.type === 'ember_acolyte' ? 2.4 : 1.5;
            }
          } else {
            e.attackCooldown = Math.max(0, e.attackCooldown - dt);
            if (e.handle.weaponPivot) e.handle.weaponPivot.rotation.x *= 0.85;
            if (e.staggerTimer <= 0) {
              const pref = e.type === 'ember_acolyte' ? 11.5 : e.handle.attackRange * 0.85;
              const moveDir = dist > pref ? 1 : dist < pref - 2.2 ? -0.5 : 0;
              e.x += ((toPX / dist) * moveDir + (-toPZ / dist) * e.strafeDir * 0.25) * e.speed * dt;
              e.z += ((toPZ / dist) * moveDir + (toPX / dist) * e.strafeDir * 0.25) * e.speed * dt;
              [e.x, e.z] = resolveObstacles(e.x, e.z, e.handle.hitRadius * 0.72);
            }
            if (e.attackCooldown <= 0 && dist <= e.handle.attackRange + 0.35) {
              e.telegraphTimer = 0.42;
            }
          }

          if (e.handle.leftLeg && e.handle.rightLeg) {
            const s = Math.sin(e.bobPhase) * 0.36;
            e.handle.leftLeg.rotation.x = s;
            e.handle.rightLeg.rotation.x = -s;
          }
          e.handle.group.position.set(e.x, e.type === 'ember_acolyte' ? 0.35 + Math.sin(e.bobPhase) * 0.14 : 0, e.z);
        }

        // Projectiles
        for (let i = projectiles.length - 1; i >= 0; i--) {
          const p = projectiles[i];
          p.life -= dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          p.mesh.position.set(p.x, p.y, p.z);
          if (Math.hypot(p.x - playerX, p.z - playerZ) < 0.95 && Math.abs(p.y - (playerY + 1.25)) < 1.2) {
            damagePlayer(p.damage);
            scene.remove(p.mesh);
            projectiles.splice(i, 1);
          } else if (p.life <= 0) {
            scene.remove(p.mesh);
            projectiles.splice(i, 1);
          }
        }

        // Ring bursts
        for (let i = ringBursts.length - 1; i >= 0; i--) {
          const r = ringBursts[i];
          r.life += dt;
          const t = r.life / r.maxLife;
          const s = 1 + t * r.growSpeed * 0.45;
          r.mesh.scale.set(s, s, 1);
          (r.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - t);
          if (r.life >= r.maxLife) {
            scene.remove(r.mesh);
            (r.mesh.material as THREE.Material).dispose();
            ringBursts.splice(i, 1);
          }
        }

        // Tracers
        for (let i = tracers.length - 1; i >= 0; i--) {
          const tr = tracers[i];
          tr.life += dt;
          if (tr.life >= tr.maxLife) {
            scene.remove(tr.mesh);
            tr.mesh.geometry.dispose();
            (tr.mesh.material as THREE.Material).dispose();
            tracers.splice(i, 1);
          }
        }

        // Beams
        for (let i = beams.length - 1; i >= 0; i--) {
          const bm = beams[i];
          bm.life += dt;
          const t = bm.life / bm.maxLife;
          (bm.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - t);
          if (bm.life >= bm.maxLife) {
            scene.remove(bm.mesh);
            bm.mesh.geometry.dispose();
            (bm.mesh.material as THREE.Material).dispose();
            beams.splice(i, 1);
          }
        }

        if (damages.length > 0) {
          for (const d of damages) {
            d.age += dt;
            d.yPct -= dt * 11;
          }
          damages = damages.filter((d) => d.age < 0.65);
        }
      }

      renderer.render(scene, camera);

      hudThrottle += dt;
      if (hudThrottle >= 0.085) {
        hudThrottle = 0;
        pushHud();
      }
      afterDraw(tick);
    };

    pushHud();
    afterDraw(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.clearTimeout(pollTimer);
      ro.disconnect();
      window.removeEventListener('resize', onResize);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      dom.removeEventListener('mousedown', onMouseDown);
      dom.removeEventListener('wheel', onWheel);
      dom.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      releaseLockSafely();

      clearDynamic();
      projGeo.dispose();
      projMat.dispose();
      ringGeoShared.dispose();
      avatar.dispose();
      island.dispose();
      tex.dispose();
      renderer.dispose();
      if (dom.parentNode === mount) mount.removeChild(dom);
    };
  }, [releaseLockSafely, requestLockSafely, startGame]);

  // Mobile Touch Stick & Multi-Touch Look / Tap-to-Attack
  const handleStickStart = (e: React.TouchEvent) => {
    e.stopPropagation();
    lastTouchTimeRef.current = performance.now();
    const t = e.changedTouches[0];
    if (!t) return;
    moveStickRef.current = { id: t.identifier, ox: t.clientX, oy: t.clientY };
  };
  const handleStickMove = (e: React.TouchEvent) => {
    e.stopPropagation();
    const ref = moveStickRef.current;
    if (ref.id === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === ref.id) {
        const dx = THREE.MathUtils.clamp((t.clientX - ref.ox) / 38, -1, 1);
        const dy = THREE.MathUtils.clamp((t.clientY - ref.oy) / 38, -1, 1);
        controlsRef.current.touchMoveX = dx;
        controlsRef.current.touchMoveY = dy;
        setStickKnob({ x: dx * 22, y: dy * 22 });
      }
    }
  };
  const handleStickEnd = (e: React.TouchEvent) => {
    e.stopPropagation();
    lastTouchTimeRef.current = performance.now();
    const ref = moveStickRef.current;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === ref.id) {
        ref.id = null;
        controlsRef.current.touchMoveX = 0;
        controlsRef.current.touchMoveY = 0;
        setStickKnob({ x: 0, y: 0 });
      }
    }
  };
  const handleLookStart = (e: React.TouchEvent) => {
    if (controlsRef.current.phase !== 'playing') return;
    lastTouchTimeRef.current = performance.now();
    audioRef.current?.unlock();
    if (lookPadRef.current.id !== null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === moveStickRef.current.id) continue;
      lookPadRef.current = {
        id: t.identifier,
        ox: t.clientX,
        oy: t.clientY,
        lx: t.clientX,
        ly: t.clientY,
        startTime: performance.now(),
        moved: 0,
      };
      break;
    }
  };
  const handleLookMove = (e: React.TouchEvent) => {
    const ref = lookPadRef.current;
    if (ref.id === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === ref.id) {
        const dx = t.clientX - ref.lx;
        const dy = t.clientY - ref.ly;
        controlsRef.current.touchLookDX += dx;
        controlsRef.current.touchLookDY += dy;
        ref.moved = Math.max(ref.moved, Math.hypot(t.clientX - ref.ox, t.clientY - ref.oy));
        ref.lx = t.clientX;
        ref.ly = t.clientY;
      }
    }
  };
  const handleLookEnd = (e: React.TouchEvent) => {
    lastTouchTimeRef.current = performance.now();
    const ref = lookPadRef.current;
    if (ref.id === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === ref.id) {
        const wasTap = ref.moved < 14 && performance.now() - ref.startTime < 350;
        ref.id = null;
        if (wasTap && controlsRef.current.phase === 'playing') {
          controlsRef.current.pendingAttack = true;
        }
      }
    }
  };
  const handleLookCancel = (e: React.TouchEvent) => {
    lastTouchTimeRef.current = performance.now();
    const ref = lookPadRef.current;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === ref.id) {
        ref.id = null;
      }
    }
  };

  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const enPct = Math.max(0, Math.min(100, (hud.energy / hud.maxEnergy) * 100));
  const expPct = Math.max(0, Math.min(100, (hud.exp / hud.expNext) * 100));
  const lockOn = hud.lockTarget.active;
  const reticleColor = !hud.shiftLocked ? 'rgba(220,225,230,0.65)' : lockOn && hud.lockTarget.isCrit ? '#FACC15' : '#22C55E';

  return (
    <div className="fixed inset-0 bg-[#050814] flex items-center justify-center overflow-hidden select-none">
      {/* 16:9 LANDSCAPE VIEWPORT */}
      <div className="relative aspect-[16/9] w-full max-w-[min(100vw,calc(100vh*16/9))] max-h-full overflow-hidden bg-[#08122e]">
        <div
          ref={mountRef}
          className="absolute inset-0 cursor-crosshair touch-none"
          onTouchStart={handleLookStart}
          onTouchMove={handleLookMove}
          onTouchEnd={handleLookEnd}
          onTouchCancel={handleLookCancel}
        />

        {hud.hurtFlash > 0.02 && (
          <div
            className="pointer-events-none absolute inset-0"
            style={{ boxShadow: `inset 0 0 90px rgba(220, 38, 38, ${Math.min(0.7, hud.hurtFlash)})` }}
          />
        )}

        {/* ================= ACTIVE ROBLOX BLOX FRUITS HUD ================= */}
        {hud.phase === 'playing' && (
          <>
            {/* Top-Left: Clean Roblox-Style Icon Strip */}
            <div className="absolute top-2.5 left-2.5 z-20 flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleExit}
                className="w-8 h-8 rounded-full bg-[#111827]/75 hover:bg-[#1f2937] text-white flex items-center justify-center cursor-pointer border border-white/20"
                title="Exit to 1P Menu"
              >
                <Home className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={toggleCameraView}
                className="px-2.5 h-8 rounded-full bg-[#111827]/75 hover:bg-[#1f2937] text-[#FACC15] text-[11px] font-mono font-bold flex items-center gap-1 cursor-pointer border border-white/20"
                title="Toggle 3P / 1P [V]"
              >
                <Camera className="w-3.5 h-3.5" />
                {hud.isFirstPerson ? '1P' : '3P'}
              </button>
              <button
                type="button"
                onClick={toggleShiftLock}
                className={`px-2.5 h-8 rounded-full text-[11px] font-mono font-bold flex items-center gap-1 cursor-pointer border ${
                  hud.shiftLocked
                    ? 'bg-[#14532d]/88 border-[#22c55e] text-[#86efac]'
                    : 'bg-[#111827]/75 border-white/20 text-white/80'
                }`}
                title="Shift-Lock [Shift]"
              >
                {hud.shiftLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                LOCK
              </button>
            </div>

            {/* Top-Center: Compact Wave / Boss Bar */}
            <div className="pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1">
              <div className="px-3 py-0.5 rounded bg-[#090d1a]/75 border border-white/20 text-[10px] font-mono font-bold text-white tracking-wider uppercase">
                WAVE {hud.wave} · {hud.enemiesRemaining} FOES
              </div>
              {hud.boss && (
                <div className="w-56 sm:w-72 bg-[#090d1a]/85 border border-[#facc15]/80 p-1 rounded">
                  <div className="flex justify-between text-[9px] font-mono font-bold text-[#facc15] px-0.5">
                    <span>[BOSS] {hud.boss.label} Lv.{hud.boss.level}</span>
                    <span className="text-white">{hud.boss.hp}/{hud.boss.maxHp}</span>
                  </div>
                  <div className="h-2 w-full bg-[#241d14] mt-0.5">
                    <div className="h-full bg-[#ef4444]" style={{ width: `${(hud.boss.hp / hud.boss.maxHp) * 100}%` }} />
                  </div>
                </div>
              )}
            </div>

            {/* Top-Right: Touch / Mute / Pause */}
            <div className="absolute top-2.5 right-2.5 z-20 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowTouchPad((v) => !v)}
                className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer border ${
                  showTouchPad ? 'bg-[#14532d]/85 border-[#22c55e] text-[#86efac]' : 'bg-[#111827]/75 border-white/20 text-white'
                }`}
                aria-label="Toggle Touch Controls"
              >
                <Smartphone className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onToggleMute}
                className="w-8 h-8 rounded-full bg-[#111827]/75 hover:bg-[#1f2937] text-white flex items-center justify-center cursor-pointer border border-white/20"
                aria-label="Toggle Mute"
              >
                {muted ? <VolumeX className="w-4 h-4 text-[#ef4444]" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => (controlsRef.current.pendingPauseToggle = true)}
                className="w-8 h-8 rounded-full bg-[#111827]/75 hover:bg-[#1f2937] text-white flex items-center justify-center cursor-pointer border border-white/20"
                aria-label="Pause"
              >
                <Pause className="w-4 h-4" />
              </button>
            </div>

            {/* Left Side: Yellow 2x2 Menu Buttons positioned cleanly below the top-left icon bar */}
            <div className="absolute top-12 left-2.5 z-20 grid grid-cols-2 gap-1.5 w-[126px] sm:w-[138px]">
              <button
                type="button"
                onClick={() => setDrawer((d) => (d === 'stats' ? null : 'stats'))}
                className="py-1 px-1.5 bg-[#f2d038] hover:bg-[#ffe159] text-[#111111] border-2 border-[#a88212] font-bold text-[10px] sm:text-[11px] rounded-sm cursor-pointer shadow"
              >
                Stats{hud.stats.points > 0 ? ` (${hud.stats.points})` : ''}
              </button>
              <button
                type="button"
                onClick={() => setDrawer((d) => (d === 'items' ? null : 'items'))}
                className="py-1 px-1.5 bg-[#f2d038] hover:bg-[#ffe159] text-[#111111] border-2 border-[#a88212] font-bold text-[10px] sm:text-[11px] rounded-sm cursor-pointer shadow"
              >
                Items
              </button>
              <button
                type="button"
                onClick={() => setDrawer(null)}
                className="py-1 px-1.5 bg-[#f2d038] hover:bg-[#ffe159] text-[#111111] border-2 border-[#a88212] font-bold text-[10px] sm:text-[11px] rounded-sm cursor-pointer shadow"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => setDrawer((d) => (d === 'shop' ? null : 'shop'))}
                className="py-1 px-1.5 bg-[#f2d038] hover:bg-[#ffe159] text-[#111111] border-2 border-[#a88212] font-bold text-[10px] sm:text-[11px] rounded-sm cursor-pointer shadow"
              >
                Shop
              </button>
            </div>

            {/* Compact Interactive Drawer opened right beside the yellow 2x2 menu */}
            {drawer && (
              <div className="absolute top-12 left-[140px] sm:left-[152px] z-30 w-56 bg-[#0d1324]/95 border-2 border-[#f2d038] rounded p-3 text-white text-xs space-y-2 shadow-2xl">
                <div className="flex items-center justify-between border-b border-white/15 pb-1">
                  <span className="font-bold uppercase tracking-wider text-[#facc15]">{drawer}</span>
                  <button type="button" onClick={() => setDrawer(null)} className="cursor-pointer">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                {drawer === 'stats' && (
                  <div className="space-y-1.5 font-mono text-[11px]">
                    <div className="text-[#4ade80]">Available Points: {hud.stats.points}</div>
                    {(['melee', 'defense', 'sword', 'gun'] as const).map((k) => (
                      <div key={k} className="flex items-center justify-between">
                        <span className="capitalize">{k}: {hud.stats[k]}</span>
                        <button
                          type="button"
                          disabled={hud.stats.points <= 0}
                          onClick={() => {
                            controlsRef.current.pendingUpgrade = k;
                          }}
                          className="px-2 py-0.5 bg-[#22c55e] disabled:bg-gray-600 text-black font-bold rounded cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                {drawer === 'items' && (
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        controlsRef.current.equippedTool = 'combat';
                        setDrawer(null);
                      }}
                      className="w-full py-1.5 px-2 bg-[#1e293b] hover:bg-[#334155] border border-[#38bdf8] text-left rounded cursor-pointer"
                    >
                      Combat (Melee)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        controlsRef.current.equippedTool = 'blade';
                        setDrawer(null);
                      }}
                      className="w-full py-1.5 px-2 bg-[#1e293b] hover:bg-[#334155] border border-[#22c55e] text-left rounded cursor-pointer"
                    >
                      Spirit Blade (3-Hit Combo)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        controlsRef.current.equippedTool = 'gun';
                        setDrawer(null);
                      }}
                      className="w-full py-1.5 px-2 bg-[#1e293b] hover:bg-[#334155] border border-[#f97316] text-left rounded cursor-pointer"
                    >
                      Emberfang Cannon ({hud.ammo}/{hud.maxAmmo})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        controlsRef.current.pendingSkill = 'heal';
                        setDrawer(null);
                      }}
                      className="w-full py-1.5 px-2 bg-[#14532d] hover:bg-[#166534] border border-[#4ade80] text-left rounded cursor-pointer"
                    >
                      Cast Heal [C] (35 EN)
                    </button>
                  </div>
                )}
                {drawer === 'shop' && (
                  <div className="space-y-1.5 font-mono text-[11px]">
                    <div className="text-[#4ade80]">Beli: ${hud.beli.toLocaleString()}</div>
                    <button
                      type="button"
                      onClick={() => {
                        controlsRef.current.pendingShop = 'heal';
                      }}
                      className="w-full flex justify-between py-1 px-2 bg-[#14532d] hover:bg-[#166534] rounded cursor-pointer"
                    >
                      <span>Full Heal</span>
                      <span className="text-[#facc15]">$150</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        controlsRef.current.pendingShop = 'hp_up';
                      }}
                      className="w-full flex justify-between py-1 px-2 bg-[#1e3a5f] hover:bg-[#254b7a] rounded cursor-pointer"
                    >
                      <span>+50 Max HP</span>
                      <span className="text-[#facc15]">$400</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        controlsRef.current.pendingShop = 'pwr_up';
                      }}
                      className="w-full flex justify-between py-1 px-2 bg-[#5c3d08] hover:bg-[#78500b] rounded cursor-pointer"
                    >
                      <span>+20% Damage</span>
                      <span className="text-[#facc15]">$600</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Floating Enemy Level + HP Bars */}
            {hud.enemyBars.map((eb) => (
              <div
                key={eb.id}
                className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full flex flex-col items-center"
                style={{ left: `${eb.xPct}%`, top: `${eb.yPct}%` }}
              >
                <div className="text-[9px] font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] whitespace-nowrap">
                  {eb.label} <span className="text-[#facc15]">Lv.{eb.level}</span>
                </div>
                <div className="w-14 h-1.5 bg-black/80 overflow-hidden">
                  <div
                    className="h-full"
                    style={{
                      width: `${eb.hpPct * 100}%`,
                      backgroundColor: eb.hpPct > 0.5 ? '#22c55e' : eb.hpPct > 0.25 ? '#f59e0b' : '#ef4444',
                    }}
                  />
                </div>
              </div>
            ))}

            {/* Wave / Level Up Banners */}
            {hud.waveBanner && (
              <div className="pointer-events-none absolute top-[18%] left-1/2 -translate-x-1/2 z-20 px-5 py-1 bg-black/65 border-y border-[#facc15] font-display text-lg sm:text-2xl font-bold text-[#facc15] tracking-wider uppercase">
                {hud.waveBanner}
              </div>
            )}
            {hud.levelUpTimer > 0 && (
              <div className="pointer-events-none absolute top-[28%] left-1/2 -translate-x-1/2 z-20 px-4 py-1 bg-[#14532d]/90 border border-[#facc15] font-display text-xl font-bold text-[#facc15]">
                LEVEL UP! Lv.{hud.level}
              </div>
            )}

            {/* Dynamic Target-Lock Diamond */}
            {hud.lockTarget.active && (
              <div
                className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${hud.lockTarget.xPct}%`, top: `${hud.lockTarget.yPct}%` }}
              >
                <div
                  className="w-9 h-9 border-2 rotate-45"
                  style={{ borderColor: hud.lockTarget.isCrit ? '#FACC15' : '#22C55E' }}
                />
              </div>
            )}

            {/* GREEN SHIFT-LOCK RETICLE (raised above avatar so targets stay clear) */}
            <div
              className="pointer-events-none absolute left-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center z-20"
              style={{ top: `${RETICLE_Y_PCT}%` }}
            >
              <div className="relative flex items-center justify-center">
                <svg width={lockOn ? 46 : 52} height={lockOn ? 46 : 52} viewBox="0 0 60 60">
                  <path d="M12 20 L12 12 L20 12" fill="none" stroke={reticleColor} strokeWidth="2.6" />
                  <path d="M40 12 L48 12 L48 20" fill="none" stroke={reticleColor} strokeWidth="2.6" />
                  <path d="M48 40 L48 48 L40 48" fill="none" stroke={reticleColor} strokeWidth="2.6" />
                  <path d="M20 48 L12 48 L12 40" fill="none" stroke={reticleColor} strokeWidth="2.6" />
                  {hud.shiftLocked && (
                    <polygon points="30,18 42,30 30,42 18,30" fill="none" stroke={reticleColor} strokeWidth={lockOn ? '2.2' : '1.4'} />
                  )}
                  <circle cx="30" cy="30" r="2.4" fill={reticleColor} />
                  {hud.hitMarker !== 'none' && (
                    <g stroke={hud.hitMarker === 'crit' ? '#FACC15' : hud.hitMarker === 'kill' ? '#EF4444' : '#FFFFFF'} strokeWidth="2.6">
                      <line x1="21" y1="21" x2="26" y2="26" />
                      <line x1="39" y1="21" x2="34" y2="26" />
                      <line x1="21" y1="39" x2="26" y2="34" />
                      <line x1="39" y1="39" x2="34" y2="34" />
                    </g>
                  )}
                </svg>
                {hud.centerCueText && (
                  <div className="absolute top-12 whitespace-nowrap px-2 py-0.5 bg-black/75 border border-[#22c55e] text-[9px] font-mono font-bold text-[#86efac]">
                    {hud.centerCueText}
                  </div>
                )}
              </div>
            </div>

            {/* Floating Damage Numbers */}
            {hud.damages.map((d) => (
              <div
                key={d.id}
                className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2 font-mono font-bold"
                style={{
                  left: `${d.xPct}%`,
                  top: `${d.yPct}%`,
                  fontSize: d.crit ? '14px' : '11px',
                  color: d.color,
                  textShadow: '0 1px 3px rgba(0,0,0,0.9)',
                }}
              >
                {d.text}
              </div>
            ))}

            {/* Bottom-Left: Crisp Lv. X + EXP Bar + $Beli with subtle dark backing */}
            <div className="pointer-events-none absolute bottom-2.5 left-2.5 z-20 font-mono bg-[#090d1a]/75 px-2.5 py-1 rounded border border-white/15">
              <div className="text-xs sm:text-sm font-bold text-white leading-tight">
                Lv. {hud.level}
              </div>
              <div className="w-24 sm:w-32 h-1.5 bg-black/80 mt-0.5 overflow-hidden">
                <div className="h-full bg-[#38bdf8]" style={{ width: `${expPct}%` }} />
              </div>
              <div className="text-xs sm:text-sm font-bold text-[#22ff55] leading-tight mt-0.5">
                ${hud.beli.toLocaleString()}
              </div>
            </div>

            {/* Bottom-Center: Health + Energy Bars ABOVE 5-Slot Hotbar */}
            <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1">
              {/* Side-by-side Health (Green) & Energy (Blue) bars */}
              <div className="pointer-events-none flex items-center gap-1.5 w-[240px] sm:w-[300px] md:w-[340px]">
                <div className="relative flex-1 h-3.5 sm:h-4 bg-[#1a2e1a] border border-black/80 overflow-hidden">
                  <div className="h-full bg-[#4ade4a]" style={{ width: `${hpPct}%` }} />
                  <span className="absolute inset-0 flex items-center justify-center text-[9px] sm:text-[10px] font-bold text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.95)]">
                    HP {hud.hp}/{hud.maxHp}
                  </span>
                </div>
                <div className="relative flex-1 h-3.5 sm:h-4 bg-[#16273d] border border-black/80 overflow-hidden">
                  <div className="h-full bg-[#2998ff]" style={{ width: `${enPct}%` }} />
                  <span className="absolute inset-0 flex items-center justify-center text-[9px] sm:text-[10px] font-bold text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.95)]">
                    EN {hud.energy}/{hud.maxEnergy}
                  </span>
                </div>
              </div>

              {/* 5 Square Hotbar Slots: Combat / Blade / Gun / Beam (Z) / Slam (X) */}
              <div className="flex items-center gap-1">
                {/* [1] Combat */}
                <button
                  type="button"
                  onClick={() => {
                    controlsRef.current.equippedTool = 'combat';
                  }}
                  className={`relative w-10 h-10 sm:w-12 sm:h-12 border-2 flex flex-col items-center justify-center cursor-pointer ${
                    hud.equippedTool === 'combat'
                      ? 'bg-[#1a3a6b] border-[#38bdf8] text-[#93c5fd]'
                      : 'bg-[#0b1314]/80 border-[#3b4749] text-[#cbd5e1]'
                  }`}
                  title="Combat [1]"
                >
                  <span className="absolute top-0 left-1 text-[8px] sm:text-[9px] font-mono font-bold text-white/90">1</span>
                  <Hand className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>

                {/* [2] Spirit Blade */}
                <button
                  type="button"
                  onClick={() => {
                    controlsRef.current.equippedTool = 'blade';
                  }}
                  className={`relative w-10 h-10 sm:w-12 sm:h-12 border-2 flex flex-col items-center justify-center cursor-pointer ${
                    hud.equippedTool === 'blade'
                      ? 'bg-[#123c26] border-[#22c55e] text-[#86efac]'
                      : 'bg-[#0b1314]/80 border-[#3b4749] text-[#cbd5e1]'
                  }`}
                  title="Spirit Blade [2]"
                >
                  <span className="absolute top-0 left-1 text-[8px] sm:text-[9px] font-mono font-bold text-white/90">2</span>
                  <Sword className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>

                {/* [3] Emberfang Rotary Cannon */}
                <button
                  type="button"
                  onClick={() => {
                    controlsRef.current.equippedTool = 'gun';
                  }}
                  className={`relative w-10 h-10 sm:w-12 sm:h-12 border-2 flex flex-col items-center justify-center cursor-pointer ${
                    hud.equippedTool === 'gun'
                      ? 'bg-[#45120a] border-[#ff6a14] text-[#fbbf24]'
                      : 'bg-[#0b1314]/80 border-[#6b211a] text-[#fb923c]'
                  }`}
                  title="Emberfang Cannon [3] — Hold M1 for rapid fire"
                >
                  <span className="absolute top-0 left-1 text-[8px] sm:text-[9px] font-mono font-bold text-white/90">3</span>
                  <Crosshair className="w-4 h-4 sm:w-5 sm:h-5" />
                  <span className="text-[7px] font-mono font-bold leading-none">
                    {hud.reloading ? 'RLD' : hud.ammo}
                  </span>
                </button>

                {/* [4] Beam Skill [Z] */}
                <button
                  type="button"
                  onClick={() => {
                    controlsRef.current.pendingSkill = 'beam';
                  }}
                  className={`relative w-10 h-10 sm:w-12 sm:h-12 border-2 flex flex-col items-center justify-center cursor-pointer ${
                    hud.beamCdSec > 0
                      ? 'bg-[#0b1314]/75 border-[#3b4749] text-slate-400'
                      : 'bg-[#3b2f06]/90 hover:bg-[#52410a] border-[#facc15] text-[#fde047]'
                  }`}
                  title="Energy Beam [4 / Z]"
                >
                  <span className="absolute top-0 left-1 text-[8px] sm:text-[9px] font-mono font-bold text-white/90">4</span>
                  <Zap className="w-4 h-4 sm:w-5 sm:h-5" />
                  <span className="text-[7px] font-mono font-bold leading-none">
                    {hud.beamCdSec > 0 ? `${hud.beamCdSec}s` : 'Z'}
                  </span>
                </button>

                {/* [5] Slam Skill [X] */}
                <button
                  type="button"
                  onClick={() => {
                    controlsRef.current.pendingSkill = 'slam';
                  }}
                  className={`relative w-10 h-10 sm:w-12 sm:h-12 border-2 flex flex-col items-center justify-center cursor-pointer ${
                    hud.slamCdSec > 0
                      ? 'bg-[#0b1314]/75 border-[#3b4749] text-slate-400'
                      : 'bg-[#0d3326]/90 hover:bg-[#144c38] border-[#34d399] text-[#6ee7b7]'
                  }`}
                  title="Shockwave Slam [5 / X]"
                >
                  <span className="absolute top-0 left-1 text-[8px] sm:text-[9px] font-mono font-bold text-white/90">5</span>
                  <Sparkles className="w-4 h-4 sm:w-5 sm:h-5" />
                  <span className="text-[7px] font-mono font-bold leading-none">
                    {hud.slamCdSec > 0 ? `${hud.slamCdSec}s` : 'X'}
                  </span>
                </button>
              </div>
            </div>

            {/* Mobile / Tablet Touch Controls */}
            {showTouchPad && (
              <div className="pointer-events-none absolute inset-0 z-10">
                {/* Left Translucent Circular Thumbstick raised above Lv/Beli readout */}
                <div
                  className="pointer-events-auto absolute bottom-[82px] left-4 w-20 h-20 rounded-full bg-white/15 border border-white/35 flex items-center justify-center touch-none"
                  onTouchStart={handleStickStart}
                  onTouchMove={handleStickMove}
                  onTouchEnd={handleStickEnd}
                  onTouchCancel={handleStickEnd}
                >
                  <div
                    className="w-9 h-9 rounded-full bg-white/35 border border-white/60"
                    style={{ transform: `translate(${stickKnob.x}px, ${stickKnob.y}px)` }}
                  />
                </div>

                {/* Right Touch Cluster: Q + ATK stacked cleanly above Jump */}
                <div className="pointer-events-auto absolute bottom-2.5 right-3 flex flex-col items-end gap-1.5">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onTouchStart={(e) => {
                        e.stopPropagation();
                        e.preventDefault();
                        lastTouchTimeRef.current = performance.now();
                        controlsRef.current.pendingDash = true;
                      }}
                      className="w-10 h-10 rounded-full bg-black/55 border border-[#facc15]/65 text-[#facc15] text-[10px] font-bold flex items-center justify-center"
                    >
                      Q
                    </button>
                    <button
                      type="button"
                      onTouchStart={(e) => {
                        e.stopPropagation();
                        e.preventDefault();
                        lastTouchTimeRef.current = performance.now();
                        audioRef.current?.unlock();
                        controlsRef.current.fireHeld = true;
                      }}
                      onTouchEnd={(e) => {
                        e.stopPropagation();
                        lastTouchTimeRef.current = performance.now();
                        controlsRef.current.fireHeld = false;
                      }}
                      onTouchCancel={(e) => {
                        e.stopPropagation();
                        controlsRef.current.fireHeld = false;
                      }}
                      className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#14532d]/85 border-2 border-[#22c55e] text-white text-[10px] font-bold flex items-center justify-center"
                    >
                      ATK
                    </button>
                  </div>
                  <button
                    type="button"
                    onTouchStart={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      lastTouchTimeRef.current = performance.now();
                      controlsRef.current.pendingJump = true;
                    }}
                    className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-black/50 border-2 border-white/40 flex items-center justify-center"
                    aria-label="Jump"
                  >
                    <ArrowUp className="w-7 h-7 sm:w-8 sm:h-8 text-[#4ade80] fill-[#4ade80]/30" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {/* ================= TITLE OVERLAY ================= */}
        {hud.phase === 'title' && (
          <div className="absolute inset-0 z-30 flex flex-col justify-between p-5 sm:p-8 bg-gradient-to-t from-[#050814]/85 via-transparent to-[#050814]/45">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={handleExit}
                className="px-3 py-1.5 rounded bg-black/65 hover:bg-black/85 border border-white/25 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Home className="w-3.5 h-3.5" /> Menu
              </button>
              <span className="px-3 py-1 rounded bg-black/65 border border-[#facc15]/60 text-[11px] font-mono font-bold text-[#facc15]">
                3P ↔ 1P · 60 FPS
              </span>
            </div>

            <div className="max-w-lg">
              <h1 className="font-display text-4xl sm:text-6xl font-bold text-white drop-shadow-[0_4px_12px_rgba(0,0,0,0.85)]">
                JADE SIGHT
              </h1>
              <p className="mt-1.5 text-xs sm:text-sm text-[#e2e8f0] max-w-md">
                Smooth Blox-style island action with{' '}
                <strong className="text-[#7dd3fc]">Combat</strong>,{' '}
                <strong className="text-[#4ade80]">Spirit Blade</strong>,{' '}
                <strong className="text-[#fb923c]">Emberfang Cannon</strong>,{' '}
                <strong className="text-[#4ade80]">3P ↔ 1P</strong> camera, green{' '}
                <strong className="text-[#4ade80]">Shift-Lock</strong> reticle, and Stats/Shop upgrades!
              </p>
              <div className="mt-4 flex items-center gap-3">
                <button
                  type="button"
                  onClick={startGame}
                  className="px-7 py-2.5 rounded bg-[#22c55e] hover:bg-[#4ade80] text-[#052e16] font-display text-xl font-bold uppercase flex items-center gap-2 cursor-pointer border-2 border-[#052e16]"
                >
                  <Play className="w-5 h-5 fill-current" /> Play
                </button>
                {hud.bestScore > 0 && (
                  <div className="px-3 py-2 rounded bg-black/70 border border-[#facc15]/50 text-xs font-mono text-white">
                    BEST <strong className="text-[#facc15]">{hud.bestScore}</strong>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ================= PAUSE OVERLAY ================= */}
        {hud.phase === 'paused' && (
          <div className="absolute inset-0 z-30 bg-black/70 flex items-center justify-center p-4">
            <div className="w-full max-w-xs bg-[#0d1324] border-2 border-[#facc15] rounded p-6 text-center space-y-3">
              <h2 className="font-display text-3xl font-bold text-white">Lv.{hud.level} · Wave {hud.wave}</h2>
              <div className="text-xs font-mono text-[#4ade80]">${hud.beli.toLocaleString()} · {hud.kills} Kills</div>
              <button
                type="button"
                onClick={() => (controlsRef.current.pendingPauseToggle = true)}
                className="w-full py-2.5 rounded bg-[#22c55e] text-[#052e16] font-display font-bold uppercase cursor-pointer"
              >
                Resume
              </button>
              <button
                type="button"
                onClick={restartGame}
                className="w-full py-2 rounded bg-[#1e293b] text-white font-display font-bold uppercase cursor-pointer"
              >
                Restart
              </button>
              <button
                type="button"
                onClick={handleExit}
                className="w-full py-1.5 text-xs font-mono text-slate-300 uppercase cursor-pointer"
              >
                Exit to 1P Menu
              </button>
            </div>
          </div>
        )}

        {/* ================= GAME OVER OVERLAY ================= */}
        {hud.phase === 'gameover' && (
          <div className="absolute inset-0 z-30 bg-black/75 flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-[#0d1324] border-2 border-[#facc15] rounded p-6 text-center space-y-3">
              <h2 className="font-display text-3xl font-bold text-[#ef4444]">DEFEATED</h2>
              <div className="grid grid-cols-3 gap-2 font-mono border-y border-white/15 py-2.5">
                <div>
                  <div className="text-[10px] text-slate-400">LV</div>
                  <div className="text-lg font-bold text-[#facc15]">{hud.level}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">WAVE</div>
                  <div className="text-lg font-bold text-white">{hud.wave}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">BELI</div>
                  <div className="text-lg font-bold text-[#4ade80]">${hud.beli}</div>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={restartGame}
                  className="flex-1 py-2.5 rounded bg-[#22c55e] text-[#052e16] font-display font-bold uppercase flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" /> Retry
                </button>
                <button
                  type="button"
                  onClick={handleExit}
                  className="px-4 py-2.5 rounded bg-[#1e293b] text-white font-mono text-xs font-bold uppercase cursor-pointer"
                >
                  Exit
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
