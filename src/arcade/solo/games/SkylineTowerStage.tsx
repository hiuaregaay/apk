import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Coins,
  Home,
  Lock,
  Play,
  RotateCcw,
  Shield,
  Smartphone,
  Sparkles,
  Unlock,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import * as THREE from 'three';
import {
  buildBlockyCharacter,
  createFastRenderer,
  readBestInt,
  SoloGameAudio,
  writeBestInt,
} from '../robloxShared';
import { acquireRobloxTextures } from '../robloxTextures';
import { VirtualJoystick } from '../components/VirtualJoystick';

interface SkylineTowerStageProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
}

type TowerPhase = 'title' | 'playing' | 'won' | 'timeout';

interface BoxPlatform {
  x: number;
  y: number;
  z: number;
  hx: number;
  hy: number;
  hz: number;
  mesh: THREE.Mesh;
  kind: 'solid' | 'kill' | 'fade' | 'conveyor' | 'moving' | 'portal';
  baseX?: number;
  baseZ?: number;
  moveAmp?: number;
  moveSpeed?: number;
  moveAxis?: 'x' | 'z';
  phase?: number;
  convZ?: number;
  convX?: number;
  fadePeriod?: number;
}

interface RotatingBar {
  cx: number;
  cy: number;
  cz: number;
  length: number;
  thickness: number;
  angle: number;
  speed: number;
  isKill: boolean;
  mesh: THREE.Mesh;
}

interface CoinNode {
  x: number;
  y: number;
  z: number;
  collected: boolean;
  mesh: THREE.Mesh;
}

const BEST_SCORE_KEY = 'clashpop_skyline_tower_best_score';
const BEST_STAGE_KEY = 'clashpop_skyline_tower_best_wave';
const TOTAL_SECTIONS = 6;
const SECTION_HEIGHT = 10.5;
const TOP_HEIGHT = TOTAL_SECTIONS * SECTION_HEIGHT + 2;

const SECTION_COLORS = [0xef4444, 0xf59e0b, 0x22c55e, 0x06b6d4, 0x3b82f6, 0xec4899];

export const SkylineTowerStage: React.FC<SkylineTowerStageProps> = ({
  muted,
  onToggleMute,
  onExit,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<SoloGameAudio | null>(null);
  if (!audioRef.current) audioRef.current = new SoloGameAudio();

  const [hud, setHud] = useState(() => ({
    phase: 'title' as TowerPhase,
    timeLeft: 95,
    heightPct: 0,
    section: 1,
    coins: 0,
    wins: 0,
    falls: 0,
    bestScore: readBestInt(BEST_SCORE_KEY),
    bestTower: readBestInt(BEST_STAGE_KEY),
    shiftLocked: true,
    speedCoil: false,
    gravityCoil: false,
    checkpointArmed: false,
    mutatorText: 'Classic Climb',
    bannerText: '',
  }));
  const [showTouchPad, setShowTouchPad] = useState<boolean>(true);

  const controlsRef = useRef({
    phase: 'title' as TowerPhase,
    shiftLocked: true,
    pointerLocked: false,
    keys: new Set<string>(),
    pendingJump: false,
    pendingStart: false,
    pendingNewTower: false,
    pendingBuy: null as null | 'speed' | 'gravity' | 'checkpoint',
    touchMoveX: 0,
    touchMoveY: 0,
    touchLookDX: 0,
    touchLookDY: 0,
  });

  useEffect(() => {
    audioRef.current?.setMuted(muted);
  }, [muted]);

  const lookPadRef = useRef<{ id: number | null; lx: number; ly: number }>({ id: null, lx: 0, ly: 0 });

  const requestLockSafely = useCallback(() => {
    const el = mountRef.current?.querySelector('canvas');
    if (!el || typeof el.requestPointerLock !== 'function') return;
    try {
      const p = el.requestPointerLock() as unknown as Promise<void> | undefined;
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch {
      // drag look fallback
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

  const startRound = useCallback(() => {
    audioRef.current?.unlock();
    controlsRef.current.pendingStart = true;
    if (controlsRef.current.shiftLocked) requestLockSafely();
  }, [requestLockSafely]);

  const nextTower = useCallback(() => {
    audioRef.current?.unlock();
    controlsRef.current.pendingNewTower = true;
    if (controlsRef.current.shiftLocked) requestLockSafely();
  }, [requestLockSafely]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const audio = audioRef.current!;
    const bundle = createFastRenderer(mount);
    const { renderer, isSoftwareGl, scheduleFrame, cancelScheduledFrame } = bundle;
    const texPack = acquireRobloxTextures(renderer.capabilities.getMaxAnisotropy());

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0c1b3a);
    scene.fog = new THREE.FogExp2(0x1f2854, 0.0068);

    const w0 = mount.clientWidth || 1280;
    const h0 = mount.clientHeight || 720;
    const camera = new THREE.PerspectiveCamera(65, w0 / h0, 0.1, 260);

    // Rich Sunset-to-Twilight Sky Dome
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(190, 20, 14),
      new THREE.MeshBasicMaterial({ map: texPack.skySunset, side: THREE.BackSide, fog: false }),
    );
    scene.add(skyDome);

    scene.add(new THREE.HemisphereLight(0xffdfb8, 0x263566, 1.45));
    const sun = new THREE.DirectionalLight(0xffead1, 1.3);
    sun.position.set(18, 55, 24);
    scene.add(sun);

    // Instanced distant floating islands + clouds (low draw call!)
    const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffedd5 });
    const clouds: THREE.Mesh[] = [];
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const dist = 36 + (i % 3) * 14;
      const cGrp = new THREE.Mesh(new THREE.BoxGeometry(12 + (i % 4) * 3, 2.2, 6.5), cloudMat);
      cGrp.position.set(Math.cos(ang) * dist, 10 + (i % 5) * 12, Math.sin(ang) * dist);
      cGrp.rotation.y = -ang;
      scene.add(cGrp);
      clouds.push(cGrp);
    }

    // Studded base spawn plaza with trim ring & corner beacons
    const baseMat = new THREE.MeshLambertMaterial({ color: 0x3b4963, map: texPack.studs });
    const baseFloor = new THREE.Mesh(new THREE.CylinderGeometry(14.5, 16, 1.8, 20), baseMat);
    baseFloor.position.set(0, -0.9, 0);
    scene.add(baseFloor);

    const baseTrim = new THREE.Mesh(
      new THREE.TorusGeometry(14.2, 0.35, 8, 32),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
    );
    baseTrim.rotation.x = Math.PI * 0.5;
    baseTrim.position.y = 0.02;
    scene.add(baseTrim);

    // Decorative distant spires (InstancedMesh = 1 draw call!)
    const spireGeo = new THREE.BoxGeometry(4, 28, 4);
    const spireMat = new THREE.MeshLambertMaterial({ color: 0x1e2948 });
    const spires = new THREE.InstancedMesh(spireGeo, spireMat, 14);
    const spDummy = new THREE.Object3D();
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const d = 58 + (i % 3) * 18;
      const sy = 0.6 + (i % 4) * 0.35;
      spDummy.position.set(Math.cos(a) * d, -12 + sy * 14, Math.sin(a) * d);
      spDummy.scale.set(1, sy, 1);
      spDummy.rotation.y = a;
      spDummy.updateMatrix();
      spires.setMatrixAt(i, spDummy.matrix);
    }
    spires.computeBoundingSphere();
    scene.add(spires);

    // Avatar
    const avatar = buildBlockyCharacter({
      shirtHex: 0x06b6d4,
      pantsHex: 0x1e293b,
      hairHex: 0xd97706,
    });
    scene.add(avatar.root);

    // Tower container
    const towerGroup = new THREE.Group();
    scene.add(towerGroup);
    const platforms: BoxPlatform[] = [];
    const spinners: RotatingBar[] = [];
    const coins: CoinNode[] = [];

    let playerX = 0;
    let playerY = 0;
    let playerZ = 7.5;
    let playerVX = 0;
    let playerVY = 0;
    let playerVZ = 0;
    let onGround = true;
    let coyoteTimer = 0;
    let jumpBuffer = 0;
    let facingYaw = 0;
    let walkBob = 0;

    let camYaw = 0;
    let camPitch = -0.25;
    let camDist = 9.5;

    let timeLeft = 95;
    let towerCount = 1;
    let wins = 0;
    let falls = 0;
    let coinBank = 10;
    let bestScore = readBestInt(BEST_SCORE_KEY);
    let bestTower = readBestInt(BEST_STAGE_KEY);
    let speedCoil = false;
    let gravityCoil = false;
    let checkpointY = 0;
    let checkpointX = 0;
    let checkpointZ = 7.5;
    let checkpointArmed = false;
    let mutatorIdx = 0;
    let bannerText = '';
    let bannerTimer = 0;
    let elapsed = 0;
    let hudThrottle = 0;

    const MUTATORS = [
      { name: 'Classic Climb', grav: 29, speed: 9.2, jump: 12.2 },
      { name: 'Low Gravity', grav: 21, speed: 9.2, jump: 12.8 },
      { name: 'Turbo Sprint', grav: 29, speed: 11.4, jump: 12.4 },
    ];

    const clearTower = () => {
      while (towerGroup.children.length > 0) {
        const ch = towerGroup.children.pop()!;
        ch.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const m = obj as THREE.Mesh;
            m.geometry?.dispose();
            const mat = m.material;
            if (Array.isArray(mat)) mat.forEach((mm) => mm.dispose());
            else mat?.dispose();
          }
        });
      }
      platforms.length = 0;
      spinners.length = 0;
      coins.length = 0;
    };

    const addPlat = (
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      colorHex: number,
      kind: BoxPlatform['kind'] = 'solid',
      extra: Partial<BoxPlatform> = {},
    ) => {
      const mat =
        kind === 'kill' || kind === 'portal'
          ? new THREE.MeshBasicMaterial({ color: colorHex, transparent: kind === 'portal', opacity: kind === 'portal' ? 0.88 : 1 })
          : new THREE.MeshLambertMaterial({
              color: colorHex,
              map: texPack.studs,
              transparent: kind === 'fade',
              opacity: 1,
            });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(x, y, z);
      // Subtle glowing trim edge on solid/moving platforms
      if (kind !== 'kill' && kind !== 'portal') {
        const trim = new THREE.Mesh(
          new THREE.BoxGeometry(w + 0.14, 0.14, d + 0.14),
          new THREE.MeshBasicMaterial({ color: kind === 'conveyor' ? 0x34d399 : 0xffffff }),
        );
        trim.position.y = -h * 0.5 + 0.08;
        mesh.add(trim);
      }
      towerGroup.add(mesh);
      const plat: BoxPlatform = {
        x,
        y,
        z,
        hx: w * 0.5,
        hy: h * 0.5,
        hz: d * 0.5,
        mesh,
        kind,
        baseX: x,
        baseZ: z,
        ...extra,
      };
      platforms.push(plat);
      return plat;
    };

    const addCoin = (x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.42, 0.14, 10),
        new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
      );
      mesh.rotation.x = Math.PI / 2;
      mesh.position.set(x, y, z);
      towerGroup.add(mesh);
      coins.push({ x, y, z, collected: false, mesh });
    };

    const buildProceduralTower = (seedBoost: number) => {
      clearTower();
      // Tower of Hell iconic translucent colored section bands + steel frame pillars
      const pillarMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const p = new THREE.Mesh(new THREE.BoxGeometry(1.15, TOP_HEIGHT + 8, 1.15), pillarMat);
        p.position.set(Math.cos(ang) * 12.6, (TOP_HEIGHT + 6) * 0.5, Math.sin(ang) * 12.6);
        towerGroup.add(p);
        const neonStrip = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, TOP_HEIGHT + 8, 0.24),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
        );
        neonStrip.position.set(Math.cos(ang) * 11.9, (TOP_HEIGHT + 6) * 0.5, Math.sin(ang) * 11.9);
        towerGroup.add(neonStrip);
      }

      // Section perimeter ring bands for unmistakable Roblox tower scale
      for (let s = 0; s < TOTAL_SECTIONS; s++) {
        const sc = SECTION_COLORS[(s + seedBoost) % SECTION_COLORS.length];
        const band = new THREE.Mesh(
          new THREE.TorusGeometry(12.2, 0.24, 6, 28),
          new THREE.MeshBasicMaterial({ color: sc }),
        );
        band.rotation.x = Math.PI * 0.5;
        band.position.y = s * SECTION_HEIGHT + 1.5;
        towerGroup.add(band);
      }

      // Entry ramp on ground
      addPlat(0, 0.4, 7.5, 6, 0.8, 6, 0x475569, 'solid');

      let curX = 0;
      let curY = 1.6;
      let curZ = 3.2;

      const stageOrder = [0, 1, 2, 3, 4, 5].sort(() => Math.random() - 0.5);

      for (let s = 0; s < TOTAL_SECTIONS; s++) {
        const secColor = SECTION_COLORS[(s + seedBoost) % SECTION_COLORS.length];
        const secBaseY = s * SECTION_HEIGHT + 1.5;
        const pattern = stageOrder[s % stageOrder.length];

        // Section landing pad
        addPlat(curX, secBaseY, curZ, 4.4, 0.7, 4.4, secColor, 'solid');
        addCoin(curX, secBaseY + 1.2, curZ);

        // Build 5 varied obstacle hops rising by ~1.9 each step
        for (let step = 1; step <= 5; step++) {
          const t = step / 5;
          const angle = s * 1.45 + step * 0.72;
          const radius = 5.4;
          const nx = Math.cos(angle) * radius;
          const nz = Math.sin(angle) * radius;
          const ny = secBaseY + step * (SECTION_HEIGHT / 5.4);

          if (pattern === 0) {
            // Rotating laser/kill sweeper over wide pads
            addPlat(nx, ny, nz, 3.6, 0.65, 3.6, secColor, 'solid');
            if (step % 2 === 0) {
              const bar = new THREE.Mesh(
                new THREE.BoxGeometry(5.6, 0.42, 0.42),
                new THREE.MeshBasicMaterial({ color: 0xff2a55 }),
              );
              bar.position.set(nx, ny + 0.85, nz);
              towerGroup.add(bar);
              spinners.push({
                cx: nx,
                cy: ny + 0.85,
                cz: nz,
                length: 5.6,
                thickness: 0.42,
                angle: step,
                speed: 1.8 + s * 0.15,
                isKill: true,
                mesh: bar,
              });
            }
          } else if (pattern === 1) {
            // Disappearing neon rhythm pads
            addPlat(
              nx,
              ny,
              nz,
              3.2,
              0.6,
              3.2,
              step % 2 === 0 ? 0x38bdf8 : secColor,
              step % 2 === 1 ? 'fade' : 'solid',
              { fadePeriod: 2.8, phase: step * 0.7 },
            );
          } else if (pattern === 2) {
            // Moving side-to-side elevator slabs
            addPlat(nx, ny, nz, 3.2, 0.65, 3.2, secColor, step % 2 === 0 ? 'moving' : 'solid', {
              moveAmp: 2.4,
              moveSpeed: 1.7,
              moveAxis: step % 4 === 0 ? 'x' : 'z',
              phase: t * Math.PI,
            });
          } else if (pattern === 3) {
            // Narrow obby beams + red kill trim
            const dx = nx - curX;
            const dz = nz - curZ;
            const len = Math.max(3.2, Math.hypot(dx, dz));
            const beam = addPlat(nx, ny, nz, 2.3, 0.65, 3.4, secColor, 'solid');
            beam.mesh.rotation.y = Math.atan2(dx, dz);
            if (step === 3) {
              addPlat(nx, ny + 0.55, nz, 2.2, 0.35, 0.55, 0xff2a55, 'kill');
            }
            void len;
          } else if (pattern === 4) {
            // Conveyor speed pads
            addPlat(nx, ny, nz, 3.5, 0.65, 3.8, 0x10b981, 'conveyor', {
              convX: (nx - curX) * 0.7,
              convZ: (nz - curZ) * 0.7,
            });
          } else {
            // Stepping stone staircase with glowing coins
            addPlat(nx, ny, nz, 3.1, 0.65, 3.1, secColor, 'solid');
            if (step === 3) addCoin(nx, ny + 1.2, nz);
          }
          curX = nx;
          curY = ny;
          curZ = nz;
        }
      }

      // Summit Portal Halo Platform!
      const summitY = curY + 2.1;
      addPlat(0, summitY, 0, 8.5, 0.9, 8.5, 0xfacc15, 'solid');
      const archL = new THREE.Mesh(new THREE.BoxGeometry(0.8, 5.2, 0.8), new THREE.MeshLambertMaterial({ color: 0xfacc15 }));
      archL.position.set(-2.3, summitY + 2.9, 0);
      const archR = new THREE.Mesh(new THREE.BoxGeometry(0.8, 5.2, 0.8), new THREE.MeshLambertMaterial({ color: 0xfacc15 }));
      archR.position.set(2.3, summitY + 2.9, 0);
      const archTop = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.8, 0.9), new THREE.MeshLambertMaterial({ color: 0xfacc15 }));
      archTop.position.set(0, summitY + 5.4, 0);
      towerGroup.add(archL, archR, archTop);
      addPlat(0, summitY + 2.6, 0, 3.8, 4.2, 1.0, 0x38bdf8, 'portal');
    };

    const respawnPlayer = (toCheckpoint: boolean) => {
      if (toCheckpoint && checkpointArmed && checkpointY > 1) {
        playerX = checkpointX;
        playerY = checkpointY + 0.5;
        playerZ = checkpointZ;
      } else {
        playerX = 0;
        playerY = 1.2;
        playerZ = 7.5;
      }
      playerVX = 0;
      playerVY = 0;
      playerVZ = 0;
      onGround = true;
    };

    const startTowerRound = (newTower: boolean) => {
      if (newTower) towerCount += 1;
      mutatorIdx = (towerCount - 1) % MUTATORS.length;
      speedCoil = false;
      gravityCoil = false;
      checkpointArmed = false;
      checkpointY = 0;
      timeLeft = 95;
      buildProceduralTower(towerCount);
      respawnPlayer(false);
      controlsRef.current.phase = 'playing';
      bannerText = `TOWER ${towerCount} · ${MUTATORS[mutatorIdx].name.toUpperCase()}`;
      bannerTimer = 2.4;
      if (towerCount > bestTower) {
        bestTower = towerCount;
        writeBestInt(BEST_STAGE_KEY, bestTower);
      }
    };

    buildProceduralTower(1);

    const onResize = () => {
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
    let lx = 0;
    let ly = 0;
    const onMouseDown = (e: MouseEvent) => {
      if (controlsRef.current.phase !== 'playing') return;
      audio.unlock();
      dragging = true;
      lx = e.clientX;
      ly = e.clientY;
      if (controlsRef.current.shiftLocked && !controlsRef.current.pointerLocked) requestLockSafely();
    };
    const onMouseUp = () => {
      dragging = false;
    };
    const onMouseMove = (e: MouseEvent) => {
      if (controlsRef.current.phase !== 'playing') return;
      const sens = 0.003;
      if (controlsRef.current.pointerLocked && controlsRef.current.shiftLocked) {
        camYaw -= e.movementX * sens;
        camPitch = THREE.MathUtils.clamp(camPitch - e.movementY * sens, -0.9, 0.55);
      } else if (dragging) {
        camYaw -= (e.clientX - lx) * sens * 1.4;
        camPitch = THREE.MathUtils.clamp(camPitch - (e.clientY - ly) * sens * 1.4, -0.9, 0.55);
        lx = e.clientX;
        ly = e.clientY;
      }
    };
    const onWheel = (e: WheelEvent) => {
      if (controlsRef.current.phase !== 'playing') return;
      e.preventDefault();
      camDist = THREE.MathUtils.clamp(camDist + Math.sign(e.deltaY) * 1.2, 4.5, 16);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat) {
        const next = !controlsRef.current.shiftLocked;
        controlsRef.current.shiftLocked = next;
        if (next && controlsRef.current.phase === 'playing') requestLockSafely();
        else if (!next) releaseLockSafely();
      }
      if (e.code === 'Space' && !e.repeat && controlsRef.current.phase === 'playing') {
        controlsRef.current.pendingJump = true;
      }
      if (e.code === 'Digit1' && !e.repeat) controlsRef.current.pendingBuy = 'speed';
      if (e.code === 'Digit2' && !e.repeat) controlsRef.current.pendingBuy = 'gravity';
      if (e.code === 'Digit3' && !e.repeat) controlsRef.current.pendingBuy = 'checkpoint';
      controlsRef.current.keys.add(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => controlsRef.current.keys.delete(e.code);

    const dom = renderer.domElement;
    dom.addEventListener('mousedown', onMouseDown);
    dom.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let disposed = false;
    let rafId = 0;
    let lastTime = performance.now();

    const pushHud = () => {
      const hPct = Math.max(0, Math.min(100, Math.round((playerY / TOP_HEIGHT) * 100)));
      const sec = Math.min(TOTAL_SECTIONS, Math.max(1, Math.floor(playerY / SECTION_HEIGHT) + 1));
      setHud({
        phase: controlsRef.current.phase,
        timeLeft: Math.max(0, Math.ceil(timeLeft)),
        heightPct: hPct,
        section: sec,
        coins: coinBank,
        wins,
        falls,
        bestScore,
        bestTower,
        shiftLocked: controlsRef.current.shiftLocked,
        speedCoil,
        gravityCoil,
        checkpointArmed,
        mutatorText: MUTATORS[mutatorIdx].name,
        bannerText: bannerTimer > 0 ? bannerText : '',
      });
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.04, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      if (controlsRef.current.pendingStart) {
        controlsRef.current.pendingStart = false;
        startTowerRound(false);
      }
      if (controlsRef.current.pendingNewTower) {
        controlsRef.current.pendingNewTower = false;
        startTowerRound(true);
      }
      if (controlsRef.current.pendingBuy) {
        const b = controlsRef.current.pendingBuy;
        controlsRef.current.pendingBuy = null;
        if (b === 'speed' && !speedCoil && coinBank >= 5) {
          coinBank -= 5;
          speedCoil = true;
          audio.playCoin();
          bannerText = 'SPEED COIL EQUIPPED!';
          bannerTimer = 1.6;
        } else if (b === 'gravity' && !gravityCoil && coinBank >= 6) {
          coinBank -= 6;
          gravityCoil = true;
          audio.playCoin();
          bannerText = 'GRAVITY COIL EQUIPPED!';
          bannerTimer = 1.6;
        } else if (b === 'checkpoint' && coinBank >= 4) {
          coinBank -= 4;
          checkpointArmed = true;
          checkpointX = playerX;
          checkpointY = playerY;
          checkpointZ = playerZ;
          audio.playCoin();
          bannerText = 'CHECKPOINT SAVED!';
          bannerTimer = 1.6;
        }
      }

      if (bannerTimer > 0) bannerTimer -= dt;

      for (const c of clouds) {
        c.position.x += Math.sin(elapsed * 0.15 + c.position.z) * dt * 0.25;
      }

      if (controlsRef.current.phase === 'title') {
        avatar.root.position.set(0, 0.8, 7.5);
        camera.position.set(Math.sin(elapsed * 0.3) * 18, 18, Math.cos(elapsed * 0.3) * 18);
        camera.lookAt(0, 14, 0);
      } else if (controlsRef.current.phase === 'playing') {
        timeLeft -= dt;
        if (timeLeft <= 0) {
          timeLeft = 0;
          controlsRef.current.phase = 'timeout';
          releaseLockSafely();
          audio.playHurt();
        }

        // Update moving & fading platforms + spinners
        for (const p of platforms) {
          if (p.kind === 'moving' && p.moveAmp && p.moveSpeed) {
            const off = Math.sin(elapsed * p.moveSpeed + (p.phase ?? 0)) * p.moveAmp;
            if (p.moveAxis === 'x') p.x = (p.baseX ?? 0) + off;
            else p.z = (p.baseZ ?? 0) + off;
            p.mesh.position.set(p.x, p.y, p.z);
          } else if (p.kind === 'fade' && p.fadePeriod) {
            const cyc = ((elapsed + (p.phase ?? 0)) % p.fadePeriod) / p.fadePeriod;
            const visible = cyc < 0.65;
            p.mesh.visible = visible;
            (p.mesh.material as THREE.MeshLambertMaterial).opacity = cyc > 0.5 && visible ? 0.45 : 1;
          }
        }
        for (const sp of spinners) {
          sp.angle += sp.speed * dt;
          sp.mesh.rotation.y = sp.angle;
        }
        for (const cn of coins) {
          if (!cn.collected) {
            cn.mesh.rotation.z += dt * 3;
            if (Math.hypot(cn.x - playerX, cn.z - playerZ) < 1.35 && Math.abs(cn.y - (playerY + 1)) < 1.4) {
              cn.collected = true;
              cn.mesh.visible = false;
              coinBank += 2;
              audio.playCoin();
            }
          }
        }

        if (controlsRef.current.touchLookDX !== 0 || controlsRef.current.touchLookDY !== 0) {
          camYaw -= controlsRef.current.touchLookDX * 0.005;
          camPitch = THREE.MathUtils.clamp(camPitch - controlsRef.current.touchLookDY * 0.005, -0.9, 0.55);
          controlsRef.current.touchLookDX = 0;
          controlsRef.current.touchLookDY = 0;
        }

        const k = controlsRef.current.keys;
        if (k.has('ArrowLeft')) camYaw += dt * 2.2;
        if (k.has('ArrowRight')) camYaw -= dt * 2.2;
        let mf = 0;
        let mr = 0;
        if (k.has('KeyW') || k.has('ArrowUp')) mf += 1;
        if (k.has('KeyS') || k.has('ArrowDown')) mf -= 1;
        if (k.has('KeyD')) mr += 1;
        if (k.has('KeyA')) mr -= 1;
        mf += -controlsRef.current.touchMoveY;
        mr += controlsRef.current.touchMoveX;
        const ml = Math.hypot(mf, mr);
        if (ml > 1) {
          mf /= ml;
          mr /= ml;
        }

        const mut = MUTATORS[mutatorIdx];
        const moveSpd = mut.speed * (speedCoil ? 1.36 : 1);
        const jumpVel = mut.jump * (gravityCoil ? 1.28 : 1);
        const grav = mut.grav * (gravityCoil ? 0.72 : 1);

        const fx = -Math.sin(camYaw);
        const fz = -Math.cos(camYaw);
        const rx = Math.cos(camYaw);
        const rz = -Math.sin(camYaw);

        const wishX = (fx * mf + rx * mr) * moveSpd;
        const wishZ = (fz * mf + rz * mr) * moveSpd;
        playerVX = wishX;
        playerVZ = wishZ;

        if (controlsRef.current.pendingJump) {
          controlsRef.current.pendingJump = false;
          jumpBuffer = 0.14;
        } else {
          jumpBuffer = Math.max(0, jumpBuffer - dt);
        }

        if (onGround) coyoteTimer = 0.12;
        else coyoteTimer = Math.max(0, coyoteTimer - dt);

        if (jumpBuffer > 0 && coyoteTimer > 0) {
          playerVY = jumpVel;
          onGround = false;
          coyoteTimer = 0;
          jumpBuffer = 0;
          audio.playJump(gravityCoil);
        }

        const prevY = playerY;
        playerX += playerVX * dt;
        playerZ += playerVZ * dt;
        playerVY -= grav * dt;
        playerY += playerVY * dt;

        // Ground disc collision
        onGround = false;
        if (playerY <= 0 && Math.hypot(playerX, playerZ) <= 15.5) {
          playerY = 0;
          playerVY = 0;
          onGround = true;
        }

        // Platform collisions & special bricks
        for (const p of platforms) {
          if (!p.mesh.visible) continue;
          const dx = Math.abs(playerX - p.x);
          const dz = Math.abs(playerZ - p.z);
          if (dx <= p.hx + 0.42 && dz <= p.hz + 0.42) {
            if (p.kind === 'portal' && Math.abs(playerY + 1 - p.y) < p.hy + 1.2) {
              wins += 1;
              const pts = Math.round(500 + timeLeft * 12);
              coinBank += 6;
              if (pts > bestScore) {
                bestScore = pts;
                writeBestInt(BEST_SCORE_KEY, bestScore);
              }
              controlsRef.current.phase = 'won';
              releaseLockSafely();
              audio.playVictory();
              break;
            }
            if (p.kind === 'kill' && playerY < p.y + p.hy + 0.1 && playerY + 2 > p.y - p.hy) {
              falls += 1;
              audio.playHurt();
              respawnPlayer(true);
              break;
            }
            const top = p.y + p.hy;
            if (playerVY <= 0 && prevY >= top - 0.55 && playerY <= top + 0.15) {
              playerY = top;
              playerVY = 0;
              onGround = true;
              if (p.kind === 'conveyor') {
                playerX += (p.convX ?? 0) * dt * 1.4;
                playerZ += (p.convZ ?? 0) * dt * 1.4;
              }
            }
          }
        }

        // Spinner kill-bar checks
        for (const sp of spinners) {
          if (Math.abs(playerY + 0.5 - sp.cy) < 0.75) {
            const dx = playerX - sp.cx;
            const dz = playerZ - sp.cz;
            const cos = Math.cos(-sp.angle);
            const sin = Math.sin(-sp.angle);
            const lxLocal = dx * cos - dz * sin;
            const lzLocal = dx * sin + dz * cos;
            if (Math.abs(lxLocal) <= sp.length * 0.5 + 0.3 && Math.abs(lzLocal) <= sp.thickness * 0.5 + 0.3) {
              falls += 1;
              audio.playHurt();
              respawnPlayer(true);
              break;
            }
          }
        }

        // Void fall check
        if (playerY < -14) {
          falls += 1;
          audio.playHurt();
          respawnPlayer(true);
        }

        // Facing & animation
        if (controlsRef.current.shiftLocked) {
          facingYaw = camYaw;
        } else if (ml > 0.15) {
          facingYaw = Math.atan2(-wishX, -wishZ);
        }
        avatar.root.position.set(playerX, playerY, playerZ);
        avatar.root.rotation.y = facingYaw;
        const mag = Math.min(1, ml);
        walkBob += dt * (mag > 0.15 ? 12 : 2);
        const leg = onGround ? Math.sin(walkBob) * 0.65 * mag : 0.45;
        avatar.leftLeg.rotation.x = leg;
        avatar.rightLeg.rotation.x = -leg;
        avatar.leftArm.rotation.x = -leg * 0.8;
        avatar.rightArm.rotation.x = leg * 0.8;

        // Smooth 3P camera
        const backX = Math.sin(camYaw) * Math.cos(camPitch) * camDist;
        const backY = -Math.sin(camPitch) * camDist;
        const backZ = Math.cos(camYaw) * Math.cos(camPitch) * camDist;
        camera.position.set(playerX + backX, playerY + 2.3 + backY, playerZ + backZ);
        camera.lookAt(playerX, playerY + 1.6, playerZ);
      }

      renderer.render(scene, camera);
      hudThrottle += dt;
      if (hudThrottle >= 0.08) {
        hudThrottle = 0;
        pushHud();
      }
      rafId = scheduleFrame(tick);
    };

    pushHud();
    if (!isSoftwareGl) renderer.compile(scene, camera);
    rafId = scheduleFrame(tick);

    return () => {
      disposed = true;
      cancelScheduledFrame(rafId);
      ro.disconnect();
      window.removeEventListener('resize', onResize);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      dom.removeEventListener('mousedown', onMouseDown);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      releaseLockSafely();
      clearTower();
      avatar.dispose();
      texPack.dispose();
      bundle.dispose();
    };
  }, [releaseLockSafely, requestLockSafely]);

  return (
    <div className="fixed inset-0 bg-[#070d1e] flex items-center justify-center overflow-hidden select-none">
      <div className="relative aspect-[16/9] w-full max-w-[min(100vw,calc(100vh*16/9))] max-h-full overflow-hidden bg-[#0c1b3a]">
        <div
          ref={mountRef}
          className="absolute inset-0 touch-none"
          onTouchStart={(e) => {
            const t = e.changedTouches[0];
            if (t) lookPadRef.current = { id: t.identifier, lx: t.clientX, ly: t.clientY };
          }}
          onTouchMove={(e) => {
            const ref = lookPadRef.current;
            for (let i = 0; i < e.changedTouches.length; i++) {
              const t = e.changedTouches[i];
              if (t.identifier === ref.id) {
                controlsRef.current.touchLookDX += t.clientX - ref.lx;
                controlsRef.current.touchLookDY += t.clientY - ref.ly;
                ref.lx = t.clientX;
                ref.ly = t.clientY;
              }
            }
          }}
          onTouchEnd={() => {
            lookPadRef.current.id = null;
          }}
        />

        {hud.phase === 'playing' && (
          <>
            {/* Top-left Controls */}
            <div className="absolute top-2.5 left-2.5 z-20 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  releaseLockSafely();
                  onExit();
                }}
                className="w-8 h-8 rounded-full bg-[#0f172a]/80 text-white border border-white/25 flex items-center justify-center cursor-pointer"
                title="Back to 1P Menu"
              >
                <Home className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !controlsRef.current.shiftLocked;
                  controlsRef.current.shiftLocked = next;
                  if (next) requestLockSafely();
                  else releaseLockSafely();
                }}
                className={`px-2.5 h-8 rounded-full text-[11px] font-mono font-bold flex items-center gap-1 border cursor-pointer ${
                  hud.shiftLocked ? 'bg-[#14532d]/90 border-[#22c55e] text-[#86efac]' : 'bg-[#0f172a]/80 border-white/25 text-white'
                }`}
              >
                {hud.shiftLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                LOCK
              </button>
            </div>

            {/* Top-center Round Timer + Mutator */}
            <div className="pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1">
              <div className="px-4 py-1 rounded bg-[#0f172a]/85 border border-white/25 font-mono text-sm font-bold text-white flex items-center gap-3">
                <span className={hud.timeLeft <= 15 ? 'text-[#ef4444]' : 'text-[#38bdf8]'}>
                  {Math.floor(hud.timeLeft / 60)}:{String(hud.timeLeft % 60).padStart(2, '0')}
                </span>
                <span className="text-white/40">|</span>
                <span className="text-[#facc15]">SEC {hud.section}/{TOTAL_SECTIONS}</span>
                <span className="text-white/40">|</span>
                <span className="text-[#a5f3fc] text-xs">{hud.mutatorText}</span>
              </div>
              {hud.bannerText && (
                <div className="px-3 py-0.5 bg-[#0f172a]/90 border border-[#facc15] text-[#facc15] text-xs font-display font-bold uppercase tracking-wider">
                  {hud.bannerText}
                </div>
              )}
            </div>

            {/* Top-right Audio & Touch */}
            <div className="absolute top-2.5 right-2.5 z-20 flex items-center gap-1.5">
              <div className="px-2.5 h-8 rounded-full bg-[#0f172a]/85 border border-[#facc15]/60 text-[#facc15] font-mono text-xs font-bold flex items-center gap-1">
                <Coins className="w-3.5 h-3.5" />
                {hud.coins}
              </div>
              <button
                type="button"
                onClick={() => setShowTouchPad((v) => !v)}
                className={`w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer ${
                  showTouchPad ? 'bg-[#14532d]/85 border-[#22c55e] text-[#86efac]' : 'bg-[#0f172a]/80 border-white/25 text-white'
                }`}
              >
                <Smartphone className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onToggleMute}
                className="w-8 h-8 rounded-full bg-[#0f172a]/80 border border-white/25 text-white flex items-center justify-center cursor-pointer"
              >
                {muted ? <VolumeX className="w-4 h-4 text-[#ef4444]" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>

            {/* Right-Side Vertical Tower Climb Progress Bar */}
            <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 z-20 flex flex-col items-center gap-1">
              <span className="text-[9px] font-mono font-bold text-[#facc15]">TOP</span>
              <div className="w-3 h-40 sm:h-48 bg-[#0f172a]/85 border border-white/30 rounded-full overflow-hidden flex flex-col justify-end p-0.5">
                <div
                  className="w-full rounded-full bg-gradient-to-t from-[#38bdf8] via-[#22c55e] to-[#facc15]"
                  style={{ height: `${hud.heightPct}%` }}
                />
              </div>
              <span className="text-[10px] font-mono font-bold text-white">{hud.heightPct}%</span>
            </div>

            {/* Bottom-Center Coil / Checkpoint Shop Bar */}
            <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2">
              <button
                type="button"
                onClick={() => (controlsRef.current.pendingBuy = 'speed')}
                className={`px-3 py-1.5 rounded border text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer ${
                  hud.speedCoil
                    ? 'bg-[#7f1d1d]/90 border-[#ef4444] text-white'
                    : 'bg-[#0f172a]/85 hover:bg-[#1e293b] border-white/25 text-slate-200'
                }`}
              >
                <Zap className="w-3.5 h-3.5 text-[#ef4444]" />
                <span>[1] Speed {hud.speedCoil ? 'ON' : '(5c)'}</span>
              </button>
              <button
                type="button"
                onClick={() => (controlsRef.current.pendingBuy = 'gravity')}
                className={`px-3 py-1.5 rounded border text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer ${
                  hud.gravityCoil
                    ? 'bg-[#1e3a8a]/90 border-[#38bdf8] text-white'
                    : 'bg-[#0f172a]/85 hover:bg-[#1e293b] border-white/25 text-slate-200'
                }`}
              >
                <Wind className="w-3.5 h-3.5 text-[#38bdf8]" />
                <span>[2] Gravity {hud.gravityCoil ? 'ON' : '(6c)'}</span>
              </button>
              <button
                type="button"
                onClick={() => (controlsRef.current.pendingBuy = 'checkpoint')}
                className={`px-3 py-1.5 rounded border text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer ${
                  hud.checkpointArmed
                    ? 'bg-[#14532d]/90 border-[#22c55e] text-[#86efac]'
                    : 'bg-[#0f172a]/85 hover:bg-[#1e293b] border-white/25 text-slate-200'
                }`}
              >
                <Shield className="w-3.5 h-3.5 text-[#22c55e]" />
                <span>[3] Save Spot (4c)</span>
              </button>
            </div>

            {showTouchPad && (
              <div className="pointer-events-none absolute inset-0 z-20">
                <div className="pointer-events-auto absolute bottom-5 left-4 sm:bottom-6 sm:left-6">
                  <VirtualJoystick
                    label="WALK"
                    accentColor="#38bdf8"
                    size={108}
                    onMove={(x, y) => {
                      controlsRef.current.touchMoveX = x;
                      controlsRef.current.touchMoveY = y;
                    }}
                  />
                </div>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    audioRef.current?.unlock();
                    controlsRef.current.pendingJump = true;
                  }}
                  className="pointer-events-auto absolute bottom-7 right-5 sm:bottom-8 sm:right-7 w-18 h-18 rounded-full bg-emerald-600/85 hover:bg-emerald-500 active:scale-95 border-2 border-emerald-200 shadow-[0_6px_20px_rgba(0,0,0,0.45)] flex flex-col items-center justify-center text-white cursor-pointer touch-none"
                >
                  <ArrowUp className="w-7 h-7" />
                  <span className="text-[9px] font-mono font-bold">JUMP</span>
                </button>
              </div>
            )}
          </>
        )}

        {hud.phase === 'title' && (
          <div className="absolute inset-0 z-30 flex flex-col justify-between p-6 sm:p-8 bg-gradient-to-t from-[#070d1e]/90 via-transparent to-[#070d1e]/50">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={onExit}
                className="px-3 py-1.5 rounded bg-black/65 border border-white/25 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Home className="w-3.5 h-3.5" /> Menu
              </button>
              <span className="px-3 py-1 rounded bg-black/65 border border-[#38bdf8]/60 text-xs font-mono font-bold text-[#38bdf8]">
                PROCEDURAL OBBY TOWER
              </span>
            </div>
            <div className="max-w-lg">
              <h1 className="font-display text-4xl sm:text-6xl font-bold text-white">SKYLINE TOWER</h1>
              <p className="mt-2 text-xs sm:text-sm text-slate-200">
                Climb 6 randomly scrambled obby stages—laser sweepers, fading neon pads, conveyors, and moving platforms—to reach the Summit Portal before the timer hits zero! Grab coins for Speed & Gravity Coils.
              </p>
              <div className="mt-4 flex items-center gap-3">
                <button
                  type="button"
                  onClick={startRound}
                  className="px-7 py-2.5 rounded bg-[#38bdf8] hover:bg-[#7dd3fc] text-slate-950 font-display text-xl font-bold uppercase flex items-center gap-2 cursor-pointer"
                >
                  <Play className="w-5 h-5 fill-current" /> Climb Now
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

        {(hud.phase === 'won' || hud.phase === 'timeout') && (
          <div className="absolute inset-0 z-30 bg-black/75 flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-[#0f172a] border-2 border-[#facc15] rounded-xl p-6 text-center space-y-3">
              <div className="flex justify-center">
                <Sparkles className={`w-9 h-9 ${hud.phase === 'won' ? 'text-[#facc15]' : 'text-[#ef4444]'}`} />
              </div>
              <h2 className="font-display text-3xl font-bold text-white">
                {hud.phase === 'won' ? 'SUMMIT REACHED!' : 'TIME EXPIRED!'}
              </h2>
              <p className="text-xs font-mono text-slate-300">
                {hud.phase === 'won'
                  ? `Cleared with ${hud.timeLeft}s left · +6 Bonus Coins`
                  : `Reached ${hud.heightPct}% · Section ${hud.section}/${TOTAL_SECTIONS}`}
              </p>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={hud.phase === 'won' ? nextTower : startRound}
                  className="flex-1 py-2.5 rounded bg-[#22c55e] text-slate-950 font-display font-bold uppercase flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  {hud.phase === 'won' ? 'Next Tower' : 'Retry Tower'}
                </button>
                <button
                  type="button"
                  onClick={onExit}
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
