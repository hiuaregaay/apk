import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Coins,
  Home,
  Play,
  RotateCcw,
  Shield,
  Snowflake,
  Sparkles,
  Sword,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import * as THREE from 'three';
import {
  BlockyRigHandle,
  buildBlockyCharacter,
  createFastRenderer,
  readBestInt,
  SoloGameAudio,
  writeBestInt,
} from '../robloxShared';
import { acquireRobloxTextures } from '../robloxTextures';
import { VirtualJoystick } from '../components/VirtualJoystick';

interface ParrySphereStageProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
}

type ParryPhase = 'title' | 'playing' | 'won' | 'lost';

interface Fighter {
  id: number;
  isPlayer: boolean;
  name: string;
  alive: boolean;
  x: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  swingTimer: number;
  cooldown: number;
  rig: BlockyRigHandle;
}

const BEST_SCORE_KEY = 'clashpop_parry_sphere_best_score';
const BEST_WAVE_KEY = 'clashpop_parry_sphere_best_wave';

const BLADE_SKINS = [
  { id: 'cyan', label: 'Cyber Cyan', color: 0x38bdf8, cost: 0 },
  { id: 'crimson', label: 'Crimson Fang', color: 0xef4444, cost: 8 },
  { id: 'solar', label: 'Solar Gold', color: 0xfacc15, cost: 16 },
];

export const ParrySphereStage: React.FC<ParrySphereStageProps> = ({
  muted,
  onToggleMute,
  onExit,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<SoloGameAudio | null>(null);
  if (!audioRef.current) audioRef.current = new SoloGameAudio();

  const [hud, setHud] = useState(() => ({
    phase: 'title' as ParryPhase,
    wave: 1,
    aliveCount: 4,
    ballSpeedMph: 28,
    targetedYou: false,
    parryReady: true,
    parryWindowHot: false,
    dashCd: 0,
    freezeCd: 0,
    parries: 0,
    coins: 0,
    score: 0,
    bestScore: readBestInt(BEST_SCORE_KEY),
    bestWave: readBestInt(BEST_WAVE_KEY),
    banner: '',
    skinIdx: 0,
    unlockedSkins: [true, false, false],
  }));

  const controlsRef = useRef({
    phase: 'title' as ParryPhase,
    keys: new Set<string>(),
    pendingParry: false,
    pendingDash: false,
    pendingFreeze: false,
    pendingStart: false,
    pendingNextWave: false,
    pendingSkinIdx: null as number | null,
    touchMoveX: 0,
    touchMoveY: 0,
    camYaw: 0,
    touchLookDX: 0,
  });

  useEffect(() => {
    audioRef.current?.setMuted(muted);
  }, [muted]);

  const [showTouchPad, setShowTouchPad] = useState<boolean>(true);

  const startRound = useCallback(() => {
    audioRef.current?.unlock();
    controlsRef.current.pendingStart = true;
  }, []);

  const startNextWave = useCallback(() => {
    audioRef.current?.unlock();
    controlsRef.current.pendingNextWave = true;
  }, []);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const audio = audioRef.current!;
    const bundle = createFastRenderer(mount);
    const { renderer, isSoftwareGl, scheduleFrame, cancelScheduledFrame } = bundle;
    const texPack = acquireRobloxTextures(renderer.capabilities.getMaxAnisotropy());

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0c0e1c);
    scene.fog = new THREE.FogExp2(0x131630, 0.011);

    const w0 = mount.clientWidth || 1280;
    const h0 = mount.clientHeight || 720;
    const camera = new THREE.PerspectiveCamera(64, w0 / h0, 0.1, 200);

    // Cosmic Arena Sky Dome
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(145, 20, 14),
      new THREE.MeshBasicMaterial({ map: texPack.skyCosmic, side: THREE.BackSide, fog: false }),
    );
    scene.add(skyDome);

    scene.add(new THREE.HemisphereLight(0xc7d2fe, 0x1e1b4b, 1.45));
    const sun = new THREE.DirectionalLight(0xfff1f2, 1.35);
    sun.position.set(16, 28, 12);
    scene.add(sun);

    // Textured sci-fi tiled arena floor + concentric glowing rings + center emblem
    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(20, 21.6, 1.4, 24),
      new THREE.MeshLambertMaterial({ color: 0xffffff, map: texPack.arenaTile }),
    );
    floor.position.y = -0.7;
    scene.add(floor);

    const rim = new THREE.Mesh(
      new THREE.RingGeometry(18.7, 20.1, 36),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide }),
    );
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = 0.04;
    scene.add(rim);

    const innerRing = new THREE.Mesh(
      new THREE.RingGeometry(5.8, 6.2, 32),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.72 }),
    );
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = 0.045;
    scene.add(innerRing);

    // Overhead holographic stadium ring
    const skyHalo = new THREE.Mesh(
      new THREE.TorusGeometry(24, 0.35, 8, 48),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.6 }),
    );
    skyHalo.rotation.x = Math.PI * 0.5;
    skyHalo.position.y = 14.5;
    scene.add(skyHalo);

    // Multi-part Colosseum pillars with glowing neon braziers & banners
    const wallMat = new THREE.MeshLambertMaterial({ color: 0x2a2f4d });
    const trimMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const brazierMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
    const bannerMat = new THREE.MeshLambertMaterial({ color: 0xbe123c });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const pGrp = new THREE.Group();
      const tall = i % 2 === 0;
      const h = tall ? 7.2 : 4.4;
      const base = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.8, 2.2), wallMat);
      base.position.y = 0.4;
      const col = new THREE.Mesh(new THREE.BoxGeometry(2.4, h, 1.5), wallMat);
      col.position.y = h * 0.5;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.45, 2.0), wallMat);
      cap.position.y = h + 0.2;
      pGrp.add(base, col, cap);
      if (tall) {
        const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), brazierMat);
        orb.position.y = h + 1.05;
        const ban = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3.6, 0.14), bannerMat);
        ban.position.set(0, h * 0.52, -0.86);
        pGrp.add(orb, ban);
      } else {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 0.24), trimMat);
        rail.position.set(0, h + 0.55, 0);
        pGrp.add(rail);
      }
      pGrp.position.set(Math.cos(a) * 21.8, 0, Math.sin(a) * 21.8);
      pGrp.rotation.y = -a + Math.PI * 0.5;
      scene.add(pGrp);
    }

    // Homing Plasma Sphere + spinning energy rings + pooled trail orbs
    const ballMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const ballMesh = new THREE.Mesh(new THREE.SphereGeometry(0.92, 14, 10), ballMat);
    ballMesh.position.set(0, 1.6, 0);
    const ballShellA = new THREE.Mesh(
      new THREE.TorusGeometry(1.22, 0.08, 6, 24),
      new THREE.MeshBasicMaterial({ color: 0xfef08a }),
    );
    const ballShellB = new THREE.Mesh(
      new THREE.TorusGeometry(1.4, 0.06, 6, 24),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    ballShellB.rotation.x = Math.PI * 0.5;
    ballMesh.add(ballShellA, ballShellB);
    scene.add(ballMesh);

    // Zero-GC 8-orb plasma trail pool
    const trailOrbs: THREE.Mesh[] = [];
    const trailGeo = new THREE.SphereGeometry(0.45, 8, 6);
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(
        trailGeo,
        new THREE.MeshBasicMaterial({
          color: 0xef4444,
          transparent: true,
          opacity: 0.55 - i * 0.06,
        }),
      );
      m.scale.setScalar(1 - i * 0.09);
      m.position.set(0, 1.55, 0);
      scene.add(m);
      trailOrbs.push(m);
    }

    const targetRing = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.52, 24),
      new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide }),
    );
    targetRing.rotation.x = -Math.PI / 2;
    targetRing.position.y = 0.06;
    scene.add(targetRing);

    const slashRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
    });
    const slashRing = new THREE.Mesh(new THREE.RingGeometry(1.2, 2.2, 20), slashRingMat);
    slashRing.rotation.x = -Math.PI / 2;
    scene.add(slashRing);

    // Fighters (Player + 3 Bots)
    const fighters: Fighter[] = [
      {
        id: 0,
        isPlayer: true,
        name: 'YOU',
        alive: true,
        x: 0,
        z: 11,
        vx: 0,
        vz: 0,
        yaw: 0,
        swingTimer: 0,
        cooldown: 0,
        rig: buildBlockyCharacter({ shirtHex: 0x0284c7, pantsHex: 0x0f172a, swordHex: 0x38bdf8 }),
      },
      {
        id: 1,
        isPlayer: false,
        name: 'Kai',
        alive: true,
        x: -10,
        z: -6,
        vx: 0,
        vz: 0,
        yaw: 0,
        swingTimer: 0,
        cooldown: 0,
        rig: buildBlockyCharacter({ shirtHex: 0xdc2626, pantsHex: 0x1e293b, swordHex: 0xf87171 }),
      },
      {
        id: 2,
        isPlayer: false,
        name: 'Nova',
        alive: true,
        x: 10,
        z: -6,
        vx: 0,
        vz: 0,
        yaw: 0,
        swingTimer: 0,
        cooldown: 0,
        rig: buildBlockyCharacter({ shirtHex: 0x16a34a, pantsHex: 0x1e293b, swordHex: 0x4ade80 }),
      },
      {
        id: 3,
        isPlayer: false,
        name: 'Vex',
        alive: true,
        x: 0,
        z: -12,
        vx: 0,
        vz: 0,
        yaw: 0,
        swingTimer: 0,
        cooldown: 0,
        rig: buildBlockyCharacter({ shirtHex: 0x9333ea, pantsHex: 0x1e293b, swordHex: 0xc084fc }),
      },
    ];
    fighters.forEach((f) => scene.add(f.rig.root));

    let wave = 1;
    let parries = 0;
    let coins = 0;
    let score = 0;
    let bestScore = readBestInt(BEST_SCORE_KEY);
    let bestWave = readBestInt(BEST_WAVE_KEY);
    let skinIdx = 0;
    const unlockedSkins = [true, false, false];

    let ballX = 0;
    let ballZ = 0;
    let ballVX = 0;
    let ballVZ = 0;
    let ballSpeed = 13;
    let targetId = 1;
    let freezeTimer = 0;
    let dashCooldown = 0;
    let dashTimer = 0;
    let freezeCooldown = 0;
    let banner = '';
    let bannerTimer = 0;
    let elapsed = 0;
    let hudThrottle = 0;

    const resetBall = (avoidId?: number) => {
      ballX = 0;
      ballZ = 0;
      ballSpeed = 12.5 + wave * 1.6;
      const aliveList = fighters.filter((f) => f.alive && f.id !== avoidId);
      const pick = aliveList[Math.floor(Math.random() * aliveList.length)] ?? fighters[0];
      targetId = pick.id;
      const dx = pick.x;
      const dz = pick.z;
      const len = Math.hypot(dx, dz) || 1;
      ballVX = (dx / len) * ballSpeed;
      ballVZ = (dz / len) * ballSpeed;
    };

    const startWave = (wNum: number) => {
      wave = wNum;
      const spawns = [
        [0, 11.5],
        [-10.5, -5.5],
        [10.5, -5.5],
        [0, -12],
      ];
      fighters.forEach((f, idx) => {
        f.alive = true;
        f.x = spawns[idx][0];
        f.z = spawns[idx][1];
        f.vx = 0;
        f.vz = 0;
        f.swingTimer = 0;
        f.cooldown = 0;
        f.rig.root.visible = true;
        f.rig.root.position.set(f.x, 0, f.z);
      });
      controlsRef.current.camYaw = 0;
      dashCooldown = 0;
      freezeCooldown = 0;
      freezeTimer = 0;
      resetBall(0);
      controlsRef.current.phase = 'playing';
      banner = `ROUND ${wave} · DEFLECT THE SPHERE!`;
      bannerTimer = 2.1;
      if (wave > bestWave) {
        bestWave = wave;
        writeBestInt(BEST_WAVE_KEY, bestWave);
      }
    };

    const deflectBall = (attacker: Fighter, clash: boolean) => {
      attacker.swingTimer = 0.25;
      attacker.cooldown = 0.34;
      ballSpeed = Math.min(48, ballSpeed + (clash ? 4.4 : 2.6));
      slashRing.position.set(attacker.x, 0.2, attacker.z);
      slashRingMat.color.setHex(clash ? 0xfacc15 : BLADE_SKINS[skinIdx].color);
      slashRingMat.opacity = 0.95;

      const others = fighters.filter((f) => f.alive && f.id !== attacker.id);
      if (others.length > 0) {
        let chosen = others[Math.floor(Math.random() * others.length)];
        if (attacker.isPlayer) {
          // Aim toward whichever living bot aligns best with player's camera look direction
          const lookX = -Math.sin(controlsRef.current.camYaw);
          const lookZ = -Math.cos(controlsRef.current.camYaw);
          let bestDot = -2;
          for (const o of others) {
            const dx = o.x - attacker.x;
            const dz = o.z - attacker.z;
            const l = Math.hypot(dx, dz) || 1;
            const d = (dx / l) * lookX + (dz / l) * lookZ;
            if (d > bestDot) {
              bestDot = d;
              chosen = o;
            }
          }
          parries += 1;
          coins += clash ? 2 : 1;
          score += Math.round(ballSpeed * (clash ? 12 : 7));
          if (score > bestScore) {
            bestScore = score;
            writeBestInt(BEST_SCORE_KEY, bestScore);
          }
          banner = clash ? 'CLASH PARRY! +2 COINS' : 'PARRIED!';
          bannerTimer = 0.9;
        }
        targetId = chosen.id;
        const dx = chosen.x - ballX;
        const dz = chosen.z - ballZ;
        const l = Math.hypot(dx, dz) || 1;
        ballVX = (dx / l) * ballSpeed;
        ballVZ = (dz / l) * ballSpeed;
      }
      audio.playParry(clash);
    };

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

    let dragging = false;
    let lastX = 0;
    const onMouseDown = (e: MouseEvent) => {
      if (controlsRef.current.phase !== 'playing') return;
      audio.unlock();
      dragging = true;
      lastX = e.clientX;
      if (e.button === 0) controlsRef.current.pendingParry = true;
    };
    const onMouseMove = (e: MouseEvent) => {
      if (!dragging || controlsRef.current.phase !== 'playing') return;
      controlsRef.current.camYaw -= (e.clientX - lastX) * 0.0045;
      lastX = e.clientX;
    };
    const onMouseUp = () => {
      dragging = false;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if ((e.code === 'Space' || e.code === 'KeyF') && !e.repeat && controlsRef.current.phase === 'playing') {
        controlsRef.current.pendingParry = true;
      }
      if (e.code === 'KeyQ' && !e.repeat) controlsRef.current.pendingDash = true;
      if (e.code === 'KeyE' && !e.repeat) controlsRef.current.pendingFreeze = true;
      controlsRef.current.keys.add(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => controlsRef.current.keys.delete(e.code);

    const dom = renderer.domElement;
    dom.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let disposed = false;
    let rafId = 0;
    let lastTime = performance.now();

    const pushHud = () => {
      const player = fighters[0];
      const dBall = Math.hypot(ballX - player.x, ballZ - player.z);
      setHud({
        phase: controlsRef.current.phase,
        wave,
        aliveCount: fighters.filter((f) => f.alive).length,
        ballSpeedMph: Math.round(ballSpeed * 2.4),
        targetedYou: targetId === 0,
        parryReady: player.cooldown <= 0,
        parryWindowHot: targetId === 0 && dBall <= 6.2,
        dashCd: Math.ceil(dashCooldown),
        freezeCd: Math.ceil(freezeCooldown),
        parries,
        coins,
        score,
        bestScore,
        bestWave,
        banner: bannerTimer > 0 ? banner : '',
        skinIdx,
        unlockedSkins: [...unlockedSkins],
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
        score = 0;
        parries = 0;
        startWave(1);
      }
      if (controlsRef.current.pendingNextWave) {
        controlsRef.current.pendingNextWave = false;
        startWave(wave + 1);
      }
      if (controlsRef.current.pendingSkinIdx !== null) {
        const idx = controlsRef.current.pendingSkinIdx;
        controlsRef.current.pendingSkinIdx = null;
        const sk = BLADE_SKINS[idx];
        if (sk && (unlockedSkins[idx] || coins >= sk.cost)) {
          if (!unlockedSkins[idx]) {
            coins -= sk.cost;
            unlockedSkins[idx] = true;
          }
          skinIdx = idx;
          const bMesh = fighters[0].rig.blade?.children[2] as THREE.Mesh | undefined;
          if (bMesh) (bMesh.material as THREE.MeshBasicMaterial).color.setHex(sk.color);
          audio.playCoin();
        }
      }

      if (bannerTimer > 0) bannerTimer -= dt;
      if (slashRingMat.opacity > 0) {
        slashRingMat.opacity = Math.max(0, slashRingMat.opacity - dt * 3.8);
        const sc = 1 + (1 - slashRingMat.opacity) * 2.2;
        slashRing.scale.set(sc, sc, 1);
      }

      if (controlsRef.current.phase === 'title') {
        camera.position.set(Math.sin(elapsed * 0.3) * 19, 12, Math.cos(elapsed * 0.3) * 19);
        camera.lookAt(0, 1.5, 0);
        ballMesh.position.set(Math.cos(elapsed * 2.5) * 6, 1.7, Math.sin(elapsed * 2.5) * 6);
      } else if (controlsRef.current.phase === 'playing') {
        const player = fighters[0];
        if (controlsRef.current.touchLookDX !== 0) {
          controlsRef.current.camYaw -= controlsRef.current.touchLookDX * 0.0055;
          controlsRef.current.touchLookDX = 0;
        }
        const k = controlsRef.current.keys;
        if (k.has('ArrowLeft')) controlsRef.current.camYaw += dt * 2.3;
        if (k.has('ArrowRight')) controlsRef.current.camYaw -= dt * 2.3;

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

        dashCooldown = Math.max(0, dashCooldown - dt);
        freezeCooldown = Math.max(0, freezeCooldown - dt);
        freezeTimer = Math.max(0, freezeTimer - dt);

        if (controlsRef.current.pendingDash) {
          controlsRef.current.pendingDash = false;
          if (dashCooldown <= 0) {
            dashCooldown = 3.2;
            dashTimer = 0.22;
            audio.playJump(true);
          }
        }
        if (controlsRef.current.pendingFreeze) {
          controlsRef.current.pendingFreeze = false;
          if (freezeCooldown <= 0) {
            freezeCooldown = 6.5;
            freezeTimer = 1.65;
            audio.playParry(true);
            banner = 'SPHERE FROZEN!';
            bannerTimer = 1.4;
          }
        }
        if (dashTimer > 0) dashTimer -= dt;

        const spd = dashTimer > 0 ? 22 : 10.2;
        const cy = controlsRef.current.camYaw;
        const fx = -Math.sin(cy);
        const fz = -Math.cos(cy);
        const rx = Math.cos(cy);
        const rz = -Math.sin(cy);

        player.vx = (fx * mf + rx * mr) * spd;
        player.vz = (fz * mf + rz * mr) * spd;
        player.x += player.vx * dt;
        player.z += player.vz * dt;
        const pr = Math.hypot(player.x, player.z);
        if (pr > 17.5) {
          player.x = (player.x / pr) * 17.5;
          player.z = (player.z / pr) * 17.5;
        }
        player.yaw = ml > 0.1 ? Math.atan2(-player.vx, -player.vz) : cy;

        // Player parry input
        if (controlsRef.current.pendingParry) {
          controlsRef.current.pendingParry = false;
          if (player.cooldown <= 0 && player.alive) {
            player.swingTimer = 0.24;
            player.cooldown = 0.48;
            const dBall = Math.hypot(ballX - player.x, ballZ - player.z);
            if (dBall <= 6.2 && targetId === 0) {
              deflectBall(player, dBall <= 3.1);
            } else {
              audio.playJump(false);
            }
          }
        }

        // Bot movement & bot parry reflexes
        for (const f of fighters) {
          f.cooldown = Math.max(0, f.cooldown - dt);
          f.swingTimer = Math.max(0, f.swingTimer - dt);

          if (!f.isPlayer && f.alive) {
            const ang = elapsed * (0.7 + f.id * 0.2) + f.id * 2;
            const tx = Math.cos(ang) * 10.5;
            const tz = Math.sin(ang) * 10.5;
            const dx = tx - f.x;
            const dz = tz - f.z;
            const l = Math.hypot(dx, dz) || 1;
            f.x += (dx / l) * 6.8 * dt;
            f.z += (dz / l) * 6.8 * dt;
            f.yaw = Math.atan2(-(ballX - f.x), -(ballZ - f.z));

            const dBall = Math.hypot(ballX - f.x, ballZ - f.z);
            if (targetId === f.id && dBall <= 3.8 && f.cooldown <= 0) {
              const failChance = Math.max(0.08, 0.42 - wave * 0.04 - ballSpeed * 0.005);
              if (Math.random() > failChance) {
                deflectBall(f, false);
              } else {
                f.cooldown = 0.6; // mistimed swing!
              }
            }
          }

          f.rig.root.position.set(f.x, 0, f.z);
          f.rig.root.rotation.y = f.yaw;
          f.rig.rightArm.rotation.x = f.swingTimer > 0 ? 1.8 - Math.sin((f.swingTimer / 0.25) * Math.PI) * 2.2 : 0.45;
        }

        // Ball homing steering & hits
        const tgt = fighters.find((f) => f.id === targetId && f.alive) ?? fighters.find((f) => f.alive);
        if (tgt && freezeTimer <= 0) {
          targetId = tgt.id;
          const dx = tgt.x - ballX;
          const dz = tgt.z - ballZ;
          const dist = Math.hypot(dx, dz) || 0.001;
          const steer = 5.2 + ballSpeed * 0.16;
          ballVX += ((dx / dist) * ballSpeed - ballVX) * Math.min(1, dt * steer);
          ballVZ += ((dz / dist) * ballSpeed - ballVZ) * Math.min(1, dt * steer);
          const spNow = Math.hypot(ballVX, ballVZ) || 1;
          ballVX = (ballVX / spNow) * ballSpeed;
          ballVZ = (ballVZ / spNow) * ballSpeed;

          ballX += ballVX * dt;
          ballZ += ballVZ * dt;

          if (Math.hypot(tgt.x - ballX, tgt.z - ballZ) < 1.35) {
            if (tgt.isPlayer) {
              tgt.alive = false;
              tgt.rig.root.visible = false;
              controlsRef.current.phase = 'lost';
              audio.playHurt();
            } else {
              tgt.alive = false;
              tgt.rig.root.visible = false;
              score += 250;
              coins += 3;
              if (score > bestScore) {
                bestScore = score;
                writeBestInt(BEST_SCORE_KEY, bestScore);
              }
              audio.playHit(true);
              banner = `${tgt.name.toUpperCase()} ELIMINATED! +3 COINS`;
              bannerTimer = 1.6;
              const remaining = fighters.filter((f) => f.alive);
              if (remaining.length <= 1 && fighters[0].alive) {
                controlsRef.current.phase = 'won';
                coins += 5;
                score += 600;
                if (score > bestScore) {
                  bestScore = score;
                  writeBestInt(BEST_SCORE_KEY, bestScore);
                }
                audio.playVictory();
              } else {
                resetBall(tgt.id);
              }
            }
          }
        }

        // Update Sphere, spinning rings, trail ribbon & target halo visuals
        const ballColHex = freezeTimer > 0 ? 0x67e8f9 : targetId === 0 ? 0xef4444 : 0xfacc15;
        ballMat.color.setHex(ballColHex);
        ballMesh.position.set(ballX, 1.55 + Math.sin(elapsed * 8) * 0.15, ballZ);
        ballShellA.rotation.x += dt * 4.5;
        ballShellA.rotation.y += dt * 3.1;
        ballShellB.rotation.z -= dt * 5.2;
        skyHalo.rotation.z += dt * 0.22;
        for (let ti = trailOrbs.length - 1; ti > 0; ti--) {
          trailOrbs[ti].position.copy(trailOrbs[ti - 1].position);
          (trailOrbs[ti].material as THREE.MeshBasicMaterial).color.setHex(ballColHex);
        }
        trailOrbs[0].position.copy(ballMesh.position);
        (trailOrbs[0].material as THREE.MeshBasicMaterial).color.setHex(ballColHex);
        if (tgt) {
          targetRing.visible = true;
          targetRing.position.set(tgt.x, 0.06, tgt.z);
          (targetRing.material as THREE.MeshBasicMaterial).color.setHex(tgt.isPlayer ? 0xef4444 : 0xfacc15);
        } else {
          targetRing.visible = false;
        }

        // Camera smoothly behind player looking over arena
        const cyCam = controlsRef.current.camYaw;
        camera.position.set(
          player.x + Math.sin(cyCam) * 11.5,
          8.8,
          player.z + Math.cos(cyCam) * 11.5,
        );
        camera.lookAt(player.x * 0.4, 1.6, player.z * 0.4);
      }

      renderer.render(scene, camera);
      hudThrottle += dt;
      if (hudThrottle >= 0.065) {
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
      dom.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      fighters.forEach((f) => f.rig.dispose());
      texPack.dispose();
      bundle.dispose();
    };
  }, []);

  return (
    <div className="fixed inset-0 bg-[#070812] flex items-center justify-center overflow-hidden select-none">
      <div className="relative aspect-[16/9] w-full max-w-[min(100vw,calc(100vh*16/9))] max-h-full overflow-hidden bg-[#0c0e1c]">
        <div
          ref={mountRef}
          className="absolute inset-0 cursor-crosshair touch-none"
          onTouchStart={(e) => {
            if (controlsRef.current.phase !== 'playing') return;
            audioRef.current?.unlock();
            controlsRef.current.pendingParry = true;
            void e;
          }}
        />

        {hud.phase === 'playing' && (
          <>
            {/* Top-left Home & Stats */}
            <div className="absolute top-2.5 left-2.5 z-20 flex items-center gap-2">
              <button
                type="button"
                onClick={onExit}
                className="w-8 h-8 rounded-full bg-[#0f172a]/85 text-white border border-white/25 flex items-center justify-center cursor-pointer"
              >
                <Home className="w-4 h-4" />
              </button>
              <div className="px-3 py-1 rounded bg-[#0f172a]/85 border border-white/20 font-mono text-xs font-bold text-white">
                ROUND {hud.wave} · {hud.aliveCount} ALIVE
              </div>
            </div>

            {/* Top-center Speedometer + Target Warning */}
            <div className="pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1">
              <div
                className={`px-4 py-1 rounded border font-mono text-xs sm:text-sm font-bold flex items-center gap-2 ${
                  hud.targetedYou
                    ? 'bg-[#7f1d1d]/90 border-[#ef4444] text-white'
                    : 'bg-[#0f172a]/85 border-white/25 text-[#38bdf8]'
                }`}
              >
                <span>{hud.ballSpeedMph} MPH</span>
                <span className="text-white/40">|</span>
                <span>{hud.targetedYou ? 'INCOMING! PARRY NOW!' : 'TRACKING BOT'}</span>
              </div>
              {hud.banner && (
                <div className="px-3 py-0.5 bg-[#0f172a]/90 border border-[#facc15] text-[#facc15] text-xs font-display font-bold uppercase">
                  {hud.banner}
                </div>
              )}
            </div>

            {/* Top-right Coins, Joystick toggle & Mute */}
            <div className="absolute top-2.5 right-2.5 z-20 flex items-center gap-1.5">
              <div className="px-2.5 h-8 rounded-full bg-[#0f172a]/85 border border-[#facc15]/60 text-[#facc15] font-mono text-xs font-bold flex items-center gap-1">
                <Coins className="w-3.5 h-3.5" />
                {hud.coins}
              </div>
              <button
                type="button"
                onClick={() => setShowTouchPad((v) => !v)}
                className={`px-2.5 h-8 rounded-full border font-mono text-[10px] font-bold cursor-pointer ${
                  showTouchPad ? 'bg-[#14532d]/85 border-[#22c55e] text-[#86efac]' : 'bg-[#0f172a]/85 border-white/25 text-white'
                }`}
              >
                {showTouchPad ? 'STICK ON' : 'STICK'}
              </button>
              <button
                type="button"
                onClick={onToggleMute}
                className="w-8 h-8 rounded-full bg-[#0f172a]/85 border border-white/25 text-white flex items-center justify-center cursor-pointer"
              >
                {muted ? <VolumeX className="w-4 h-4 text-[#ef4444]" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>

            {/* Bottom-center Blade Skins + Parry / Abilities */}
            <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2">
              <button
                type="button"
                onClick={() => (controlsRef.current.pendingDash = true)}
                className="px-3 py-2 rounded-lg bg-[#0f172a]/90 border border-[#38bdf8]/70 text-[#38bdf8] font-mono text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Wind className="w-4 h-4" />
                <span>[Q] Dash {hud.dashCd > 0 ? `${hud.dashCd}s` : 'RDY'}</span>
              </button>

              <button
                type="button"
                onClick={() => (controlsRef.current.pendingParry = true)}
                className={`px-6 py-2.5 rounded-xl border-2 font-display text-base font-bold uppercase flex items-center gap-2 cursor-pointer ${
                  hud.parryWindowHot
                    ? 'bg-[#ef4444] border-[#facc15] text-white scale-105'
                    : 'bg-[#0284c7] hover:bg-[#38bdf8] border-white text-white'
                }`}
              >
                <Sword className="w-5 h-5" />
                <span>PARRY [SPACE / CLICK]</span>
              </button>

              <button
                type="button"
                onClick={() => (controlsRef.current.pendingFreeze = true)}
                className="px-3 py-2 rounded-lg bg-[#0f172a]/90 border border-[#a5f3fc]/70 text-[#a5f3fc] font-mono text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Snowflake className="w-4 h-4" />
                <span>[E] Freeze {hud.freezeCd > 0 ? `${hud.freezeCd}s` : 'RDY'}</span>
              </button>
            </div>

            {/* Bottom-right Blade Skins Quick Picker */}
            <div className="absolute bottom-2.5 right-2.5 z-20 hidden sm:flex items-center gap-1 bg-[#0f172a]/85 border border-white/20 rounded-lg p-1">
              {BLADE_SKINS.map((sk, idx) => (
                <button
                  key={sk.id}
                  type="button"
                  onClick={() => (controlsRef.current.pendingSkinIdx = idx)}
                  className={`px-2 py-1 rounded text-[10px] font-mono font-bold cursor-pointer ${
                    hud.skinIdx === idx
                      ? 'bg-white text-slate-950'
                      : hud.unlockedSkins[idx]
                        ? 'text-slate-200 hover:bg-white/10'
                        : 'text-[#facc15] hover:bg-white/10'
                  }`}
                >
                  {sk.label.split(' ')[1]} {hud.unlockedSkins[idx] ? '' : `(${sk.cost}c)`}
                </button>
              ))}
            </div>

            {/* Always-Accessible Walk Joystick */}
            {showTouchPad && (
              <div className="absolute bottom-5 left-4 sm:bottom-6 sm:left-6 z-20">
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
            )}
          </>
        )}

        {hud.phase === 'title' && (
          <div className="absolute inset-0 z-30 flex flex-col justify-between p-6 sm:p-8 bg-gradient-to-t from-[#070812]/90 via-transparent to-[#070812]/50">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={onExit}
                className="px-3 py-1.5 rounded bg-black/65 border border-white/25 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Home className="w-3.5 h-3.5" /> Menu
              </button>
              <span className="px-3 py-1 rounded bg-black/65 border border-[#ef4444]/60 text-xs font-mono font-bold text-[#fca5a5]">
                BLADE REFLEX ARENA
              </span>
            </div>
            <div className="max-w-lg">
              <h1 className="font-display text-4xl sm:text-6xl font-bold text-white">PARRY SPHERE</h1>
              <p className="mt-2 text-xs sm:text-sm text-slate-200">
                When the homing plasma sphere locks onto you and turns crimson, click or press <strong className="text-[#38bdf8]">SPACE</strong> right before impact to deflect it faster at rival fighters! Use <strong className="text-[#facc15]">Q Dash</strong> and <strong className="text-[#a5f3fc]">E Freeze</strong> to clutch Clash rounds.
              </p>
              <div className="mt-4 flex items-center gap-3">
                <button
                  type="button"
                  onClick={startRound}
                  className="px-7 py-2.5 rounded bg-[#ef4444] hover:bg-[#f87171] text-white font-display text-xl font-bold uppercase flex items-center gap-2 cursor-pointer"
                >
                  <Play className="w-5 h-5 fill-current" /> Enter Arena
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

        {(hud.phase === 'won' || hud.phase === 'lost') && (
          <div className="absolute inset-0 z-30 bg-black/75 flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-[#0f172a] border-2 border-[#38bdf8] rounded-xl p-6 text-center space-y-3">
              <div className="flex justify-center">
                {hud.phase === 'won' ? <Sparkles className="w-9 h-9 text-[#facc15]" /> : <Shield className="w-9 h-9 text-[#ef4444]" />}
              </div>
              <h2 className="font-display text-3xl font-bold text-white">
                {hud.phase === 'won' ? 'LAST BLADE STANDING!' : 'ELIMINATED!'}
              </h2>
              <p className="text-xs font-mono text-slate-300">
                Score {hud.score} · {hud.parries} Parries · Round {hud.wave}
              </p>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={hud.phase === 'won' ? startNextWave : startRound}
                  className="flex-1 py-2.5 rounded bg-[#38bdf8] text-slate-950 font-display font-bold uppercase flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  {hud.phase === 'won' ? 'Next Round' : 'Play Again'}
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
