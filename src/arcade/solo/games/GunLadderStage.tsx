import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Crosshair,
  Flame,
  Home,
  Play,
  RotateCcw,
  Smartphone,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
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

interface GunLadderStageProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
}

type LadderPhase = 'title' | 'playing' | 'won';

interface WeaponDef {
  name: string;
  fireRate: number; // shots per sec
  dmg: number;
  pellets: number;
  spread: number;
  range: number;
  color: number;
  heavy: boolean;
  melee?: boolean;
  splash?: number;
}

const WEAPON_LADDER: WeaponDef[] = [
  { name: 'Starter Carbine', fireRate: 5.5, dmg: 34, pellets: 1, spread: 0.015, range: 65, color: 0x38bdf8, heavy: false },
  { name: 'Dual SMGs', fireRate: 10.5, dmg: 20, pellets: 1, spread: 0.04, range: 48, color: 0xfbbf24, heavy: false },
  { name: 'Pump Shotgun', fireRate: 1.7, dmg: 22, pellets: 5, spread: 0.085, range: 28, color: 0xf97316, heavy: true },
  { name: 'Burst Rifle', fireRate: 4.2, dmg: 44, pellets: 1, spread: 0.012, range: 70, color: 0x22c55e, heavy: false },
  { name: 'Laser Blaster', fireRate: 6.2, dmg: 36, pellets: 1, spread: 0.008, range: 72, color: 0x06b6d4, heavy: false },
  { name: 'Heavy Revolver', fireRate: 2.3, dmg: 65, pellets: 1, spread: 0.006, range: 75, color: 0xe2e8f0, heavy: true },
  { name: 'Crossbow', fireRate: 2.0, dmg: 85, pellets: 1, spread: 0.004, range: 80, color: 0xa855f7, heavy: false },
  { name: 'Plasma Repeater', fireRate: 8.5, dmg: 26, pellets: 1, spread: 0.024, range: 62, color: 0xec4899, heavy: false },
  { name: 'Rail Sniper', fireRate: 1.25, dmg: 105, pellets: 1, spread: 0.002, range: 95, color: 0xfef08a, heavy: true },
  { name: 'Mini Gatling', fireRate: 13.0, dmg: 18, pellets: 1, spread: 0.045, range: 54, color: 0xef4444, heavy: false },
  { name: 'Rocket Launcher', fireRate: 1.15, dmg: 95, pellets: 1, spread: 0.01, range: 65, color: 0xf43f5e, heavy: true, splash: 6.2 },
  { name: 'Golden Blade', fireRate: 2.8, dmg: 110, pellets: 1, spread: 0, range: 5.5, color: 0xfacc15, heavy: true, melee: true },
];

interface ArenaBox {
  x: number;
  y: number;
  z: number;
  hx: number;
  hy: number;
  hz: number;
}

interface BotAgent {
  id: number;
  name: string;
  hp: number;
  maxHp: number;
  pos: THREE.Vector3;
  vy: number;
  dirAngle: number;
  turnTimer: number;
  fireCd: number;
  respawnTimer: number;
  rig: BlockyRigHandle;
  hpBar: THREE.Mesh;
}

interface TracerBolt {
  mesh: THREE.Mesh;
  life: number;
}

const BEST_SCORE_KEY = 'clashpop_gun_ladder_best_score';
const BEST_TIER_KEY = 'clashpop_gun_ladder_best_wave';

export const GunLadderStage: React.FC<GunLadderStageProps> = ({
  muted,
  onToggleMute,
  onExit,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<SoloGameAudio | null>(null);
  if (!audioRef.current) audioRef.current = new SoloGameAudio();

  const [hud, setHud] = useState(() => ({
    phase: 'title' as LadderPhase,
    tier: 1,
    totalTiers: WEAPON_LADDER.length,
    weaponName: WEAPON_LADDER[0].name,
    isMelee: false,
    hp: 100,
    kills: 0,
    score: 0,
    timeSec: 0,
    dashCd: 0,
    critHit: false,
    hitFlash: false,
    killFeed: [] as string[],
    bestScore: readBestInt(BEST_SCORE_KEY),
    bestTier: readBestInt(BEST_TIER_KEY),
  }));
  const [showTouchPad, setShowTouchPad] = useState<boolean>(true);

  const controlsRef = useRef({
    phase: 'title' as LadderPhase,
    pointerLocked: false,
    keys: new Set<string>(),
    firing: false,
    pendingStart: false,
    pendingJump: false,
    pendingDash: false,
    joyX: 0,
    joyY: 0,
  });

  useEffect(() => {
    audioRef.current?.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const audio = audioRef.current!;

    const bundle = createFastRenderer(mount);
    const { renderer, isSoftwareGl, scheduleFrame, cancelScheduledFrame } = bundle;
    const texPack = acquireRobloxTextures(renderer.capabilities.getMaxAnisotropy());

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x52b6f8);
    scene.fog = new THREE.FogExp2(0x63b8ff, 0.0048);

    const camera = new THREE.PerspectiveCamera(
      75,
      (mount.clientWidth || 1280) / (mount.clientHeight || 720),
      0.1,
      230,
    );
    scene.add(camera);

    // Rich Sky Dome
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(185, 18, 12),
      new THREE.MeshBasicMaterial({ map: texPack.skyDay, side: THREE.BackSide, fog: false }),
    );
    scene.add(skyDome);

    const hemi = new THREE.HemisphereLight(0xfef9c3, 0x334155, 1.15);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffffff, 0.98);
    sun.position.set(20, 44, 16);
    scene.add(sun);

    // Detailed Multi-Part 1P Viewmodel Weapon attached to Camera
    const gunPivot = new THREE.Group();
    gunPivot.position.set(0.36, -0.32, -0.58);
    const gunBodyMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const gunMetalMat = new THREE.MeshLambertMaterial({ color: 0x475569 });
    const gunAccentMat = new THREE.MeshBasicMaterial({ color: WEAPON_LADDER[0].color });
    const gunGroup = new THREE.Group();
    const gunBody = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.56), gunBodyMat);
    const gunRail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.34), gunMetalMat);
    gunRail.position.set(0, 0.1, -0.05);
    const gunOptic = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.06), gunAccentMat);
    gunOptic.position.set(0, 0.145, -0.05);
    const gunBarrel = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.44), gunAccentMat);
    gunBarrel.position.set(0, 0.025, -0.34);
    const gunCore = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.06, 0.22), gunAccentMat);
    gunCore.position.set(0, 0.02, -0.08);
    gunGroup.add(gunBody, gunRail, gunOptic, gunBarrel, gunCore);

    // Golden Blade 1P viewmodel form (tier 12/12)
    const bladeGroup = new THREE.Group();
    const bladeHilt = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.08), gunBodyMat);
    bladeHilt.position.set(0, -0.1, 0);
    const bladeGuard = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.06, 0.12),
      new THREE.MeshLambertMaterial({ color: 0xd97706 }),
    );
    bladeGuard.position.set(0, 0.02, 0);
    const bladeEdge = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.85, 0.14),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    );
    bladeEdge.position.set(0, 0.46, 0);
    bladeGroup.add(bladeHilt, bladeGuard, bladeEdge);
    bladeGroup.rotation.x = -Math.PI * 0.28;
    bladeGroup.position.set(0.02, -0.04, -0.12);
    bladeGroup.visible = false;

    gunPivot.add(gunGroup, bladeGroup);
    camera.add(gunPivot);

    // Arena Floor + Perimeter Walls + Multi-Part Shipping Containers
    const boxes: ArenaBox[] = [];
    const addBox = (
      x: number,
      y: number,
      z: number,
      sx: number,
      sy: number,
      sz: number,
      color: number,
      solid = true,
      map?: THREE.Texture,
    ) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(sx, sy, sz),
        new THREE.MeshLambertMaterial({ color, map }),
      );
      m.position.set(x, y, z);
      scene.add(m);
      if (solid) boxes.push({ x, y, z, hx: sx * 0.5, hy: sy * 0.5, hz: sz * 0.5 });
      return m;
    };

    // Textured Tarmac Floor + Center Tactical Pad & Caution Stripes
    addBox(0, -0.5, 0, 72, 1, 72, 0x94a3b8, true, texPack.tarmac);
    addBox(0, 0.02, 0, 32, 0.08, 32, 0x475569, false, texPack.studs);
    const hazardTrimMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    for (const s of [-16.2, 16.2]) {
      const stripX = new THREE.Mesh(new THREE.BoxGeometry(32.8, 0.05, 0.45), hazardTrimMat);
      stripX.position.set(0, 0.03, s);
      const stripZ = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.05, 32.8), hazardTrimMat);
      stripZ.position.set(s, 0.03, 0);
      scene.add(stripX, stripZ);
    }

    // Perimeter Industrial Walls + Corner Floodlight Towers
    addBox(0, 4, -36, 74, 9, 2, 0x334155, true, texPack.tarmac);
    addBox(0, 4, 36, 74, 9, 2, 0x334155, true, texPack.tarmac);
    addBox(-36, 4, 0, 2, 9, 74, 0x334155, true, texPack.tarmac);
    addBox(36, 4, 0, 2, 9, 74, 0x334155, true, texPack.tarmac);
    const towerLightMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    for (const cx of [-34, 34]) {
      for (const cz of [-34, 34]) {
        addBox(cx, 11.5, cz, 1.8, 8.5, 1.8, 0x1e293b, false);
        const panel = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.5, 1.2), towerLightMat);
        panel.position.set(cx * 0.94, 15.6, cz * 0.94);
        panel.lookAt(0, 2, 0);
        scene.add(panel);
      }
    }

    // Detailed Multi-Part Corrugated Shipping Containers (containers + steel corner posts + ribs)
    const addContainer = (x: number, z: number, sx: number, sz: number, color: number) => {
      addBox(x, 2.2, z, sx, 4.4, sz, color, true, texPack.container);
      // Roof trim frame
      addBox(x, 4.45, z, sx + 0.16, 0.22, sz + 0.16, 0x1e293b, false);
      for (const px of [-sx * 0.48, sx * 0.48]) {
        for (const pz of [-sz * 0.48, sz * 0.48]) {
          addBox(x + px, 2.2, z + pz, 0.34, 4.5, 0.34, 0x0f172a, false);
        }
      }
    };
    addContainer(-15, -12, 4.5, 11, 0xef4444);
    addContainer(15, 12, 4.5, 11, 0x3b82f6);
    addContainer(-16, 14, 10, 4.5, 0xf59e0b);
    addContainer(16, -14, 10, 4.5, 0x22c55e);

    // Stacked Wooden Supply Crates for Tactical Cover
    addBox(-5.5, 1.0, 14, 2.2, 2.0, 2.2, 0xc28550, true, texPack.wood);
    addBox(5.5, 1.0, -14, 2.2, 2.0, 2.2, 0xc28550, true, texPack.wood);
    addBox(-24, 1.0, -12, 2.4, 2.0, 2.4, 0xc28550, true, texPack.wood);
    addBox(24, 1.0, 12, 2.4, 2.0, 2.4, 0xc28550, true, texPack.wood);

    // Instanced Tactical Hazard Barrels (1 draw call)
    const barrelCoords: [number, number][] = [
      [-11, -5],
      [-10.1, -4.1],
      [11, 5],
      [10.1, 4.1],
      [-6, -21],
      [6, 21],
      [-23, 8],
      [23, -8],
    ];
    const barrelInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.58, 0.58, 1.45, 10),
      new THREE.MeshLambertMaterial({ color: 0xea580c, map: texPack.studs }),
      barrelCoords.length,
    );
    const _dummy = new THREE.Object3D();
    barrelCoords.forEach(([bx, bz], i) => {
      _dummy.position.set(bx, 0.72, bz);
      _dummy.updateMatrix();
      barrelInst.setMatrixAt(i, _dummy.matrix);
      boxes.push({ x: bx, y: 0.72, z: bz, hx: 0.6, hy: 0.75, hz: 0.6 });
    });
    barrelInst.instanceMatrix.needsUpdate = true;
    scene.add(barrelInst);

    // Central raised Catwalk & Side Ramps + Safety Rails
    addBox(0, 3.6, 0, 14, 0.8, 7, 0xfbbf24, true, texPack.studs);
    addBox(0, 4.35, -3.35, 14, 0.16, 0.16, 0x1e293b, false);
    addBox(0, 4.35, 3.35, 14, 0.16, 0.16, 0x1e293b, false);
    for (let i = 0; i < 6; i++) {
      addBox(-9.5 + i * 0.7, 0.4 + i * 0.55, 0, 1.4, 0.5, 4.6, 0x94a3b8, true, texPack.studs);
      addBox(9.5 - i * 0.7, 0.4 + i * 0.55, 0, 1.4, 0.5, 4.6, 0x94a3b8, true, texPack.studs);
    }

    // Two Glowing Spring Jump Pads with animated energy halos
    const jumpPads = [
      { x: -22, z: 0 },
      { x: 22, z: 0 },
    ];
    const padHalos: THREE.Mesh[] = [];
    for (const jp of jumpPads) {
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(1.7, 1.9, 0.35, 14),
        new THREE.MeshBasicMaterial({ color: 0x22c55e }),
      );
      pad.position.set(jp.x, 0.18, jp.z);
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(1.85, 0.12, 6, 20),
        new THREE.MeshBasicMaterial({ color: 0x86efac }),
      );
      halo.rotation.x = Math.PI * 0.5;
      halo.position.set(jp.x, 0.45, jp.z);
      scene.add(pad, halo);
      padHalos.push(halo);
    }

    // Bot Roster
    const BOT_STYLES = [
      { name: 'BaconBlox', shirt: 0xef4444, pants: 0x1e293b, hair: 0x78350f },
      { name: 'NoobPrime', shirt: 0xfacc15, pants: 0x22c55e, hair: 0x2563eb },
      { name: 'Guest66', shirt: 0x111827, pants: 0x0f172a, hair: 0x334155 },
      { name: 'NeonStriker', shirt: 0x06b6d4, pants: 0x1e293b, hair: 0xa855f7 },
      { name: 'CrimsonBot', shirt: 0xf97316, pants: 0x334155, hair: 0x0f172a },
    ];

    const bots: BotAgent[] = BOT_STYLES.map((st, idx) => {
      const rig = buildBlockyCharacter({
        shirtHex: st.shirt,
        pantsHex: st.pants,
        hairHex: st.hair,
        swordHex: 0x94a3b8,
      });
      const hpBar = new THREE.Mesh(
        new THREE.BoxGeometry(1.2, 0.14, 0.08),
        new THREE.MeshBasicMaterial({ color: 0x4ade80 }),
      );
      hpBar.position.y = 2.85;
      rig.root.add(hpBar);
      scene.add(rig.root);
      return {
        id: idx,
        name: st.name,
        hp: 100,
        maxHp: 100,
        pos: new THREE.Vector3(),
        vy: 0,
        dirAngle: Math.random() * Math.PI * 2,
        turnTimer: 1 + Math.random() * 2,
        fireCd: 1 + Math.random(),
        respawnTimer: 0,
        rig,
        hpBar,
      };
    });

    // Shared Geometry + Zero-GC Scratch Math for Tracers & Hitscan
    const sharedTracerGeo = new THREE.BoxGeometry(1, 1, 1);
    const tracers: TracerBolt[] = [];
    const spawnTracer = (from: THREE.Vector3, to: THREE.Vector3, colorHex: number, thick = 0.05) => {
      const dist = Math.max(0.2, from.distanceTo(to));
      const mat = new THREE.MeshBasicMaterial({ color: colorHex });
      const mesh = new THREE.Mesh(sharedTracerGeo, mat);
      mesh.scale.set(thick, thick, dist);
      mesh.position.copy(from).lerp(to, 0.5);
      mesh.lookAt(to);
      scene.add(mesh);
      tracers.push({ mesh, life: 0.12 });
    };

    const _origin = new THREE.Vector3();
    const _gunMuzzle = new THREE.Vector3();
    const _baseDir = new THREE.Vector3();
    const _dir = new THREE.Vector3();
    const _center = new THREE.Vector3();
    const _toBot = new THREE.Vector3();
    const _closest = new THREE.Vector3();
    const _impact = new THREE.Vector3();
    const _bOrigin = new THREE.Vector3();
    const _aimTarget = new THREE.Vector3();

    const spawnLocations = [
      new THREE.Vector3(-26, 1, -24),
      new THREE.Vector3(26, 1, -24),
      new THREE.Vector3(-26, 1, 24),
      new THREE.Vector3(26, 1, 24),
      new THREE.Vector3(0, 5, 0),
      new THREE.Vector3(0, 1, -25),
    ];

    const respawnBot = (b: BotAgent) => {
      const sp = spawnLocations[Math.floor(Math.random() * spawnLocations.length)];
      b.pos.set(sp.x + (Math.random() - 0.5) * 4, sp.y, sp.z + (Math.random() - 0.5) * 4);
      b.vy = 0;
      b.hp = b.maxHp;
      b.respawnTimer = 0;
      b.rig.root.visible = true;
      b.hpBar.scale.x = 1;
      (b.hpBar.material as THREE.MeshBasicMaterial).color.setHex(0x4ade80);
    };

    // Game State
    let tierIdx = 0;
    let hp = 100;
    let kills = 0;
    let score = 0;
    let matchTime = 0;
    let fireCd = 0;
    let dashCd = 0;
    let jumpsLeft = 2;
    let recoilKick = 0;
    let hitFlashTimer = 0;
    let critFlashTimer = 0;
    let killFeed: string[] = [];
    let bestScore = readBestInt(BEST_SCORE_KEY);
    let bestTier = readBestInt(BEST_TIER_KEY);

    const pPos = new THREE.Vector3(0, 0.1, 24);
    let pVx = 0;
    let pVy = 0;
    let pVz = 0;
    let grounded = false;
    let yaw = 0;
    let pitch = 0;
    let bobPhase = 0;

    const updateWeaponViewmodel = () => {
      const w = WEAPON_LADDER[tierIdx];
      gunAccentMat.color.setHex(w.color);
      gunGroup.visible = !w.melee;
      bladeGroup.visible = Boolean(w.melee);
    };

    const startMatch = () => {
      tierIdx = 0;
      hp = 100;
      kills = 0;
      score = 0;
      matchTime = 0;
      fireCd = 0;
      dashCd = 0;
      killFeed = [];
      pPos.set(0, 0.2, 24);
      pVx = 0;
      pVy = 0;
      pVz = 0;
      yaw = 0;
      pitch = 0;
      updateWeaponViewmodel();
      bots.forEach((b) => respawnBot(b));
      controlsRef.current.phase = 'playing';
    };

    const pushFeed = (msg: string) => {
      killFeed = [msg, ...killFeed].slice(0, 4);
    };

    const damageBot = (b: BotAgent, amount: number, isHead: boolean) => {
      if (b.hp <= 0) return;
      b.hp -= amount;
      hitFlashTimer = 0.14;
      if (isHead) critFlashTimer = 0.24;
      audio.playHit(isHead);

      const ratio = Math.max(0.01, b.hp / b.maxHp);
      b.hpBar.scale.x = ratio;
      (b.hpBar.material as THREE.MeshBasicMaterial).color.setHex(
        ratio > 0.5 ? 0x4ade80 : ratio > 0.25 ? 0xfbbf24 : 0xef4444,
      );

      if (b.hp <= 0) {
        b.rig.root.visible = false;
        b.respawnTimer = 2.6;
        kills += 1;
        const pts = (isHead ? 180 : 120) + tierIdx * 15;
        score += pts;
        const w = WEAPON_LADDER[tierIdx];
        pushFeed(`YOU [${w.name}]${isHead ? ' CRIT' : ''} → ${b.name}`);

        if (tierIdx + 1 > bestTier) {
          bestTier = tierIdx + 1;
          writeBestInt(BEST_TIER_KEY, bestTier);
        }
        if (score > bestScore) {
          bestScore = score;
          writeBestInt(BEST_SCORE_KEY, bestScore);
        }

        if (tierIdx >= WEAPON_LADDER.length - 1) {
          score += 500;
          if (score > bestScore) {
            bestScore = score;
            writeBestInt(BEST_SCORE_KEY, bestScore);
          }
          controlsRef.current.phase = 'won';
          audio.playVictory();
          return;
        }
        tierIdx += 1;
        hp = Math.min(100, hp + 22);
        updateWeaponViewmodel();
        audio.playCoin();
      }
    };

    const fireWeapon = () => {
      const w = WEAPON_LADDER[tierIdx];
      fireCd = 1 / w.fireRate;
      recoilKick = w.heavy ? 0.18 : 0.09;
      audio.playShot(w.heavy);

      _origin.copy(camera.position);
      _gunMuzzle.set(0.32, -0.22, -0.9).applyMatrix4(camera.matrixWorld);
      _baseDir.set(0, 0, -1).applyQuaternion(camera.quaternion);

      for (let p = 0; p < w.pellets; p++) {
        _dir.copy(_baseDir);
        if (w.spread > 0) {
          _dir.x += (Math.random() - 0.5) * w.spread;
          _dir.y += (Math.random() - 0.5) * w.spread;
          _dir.z += (Math.random() - 0.5) * w.spread;
          _dir.normalize();
        }

        let bestT = w.range;
        let hitBot: BotAgent | null = null;
        let hitHead = false;

        for (const b of bots) {
          if (b.hp <= 0) continue;
          _center.set(b.pos.x, b.pos.y + 1.35, b.pos.z);
          _toBot.copy(_center).sub(_origin);
          const proj = _toBot.dot(_dir);
          if (proj <= 0.2 || proj >= bestT) continue;
          _closest.copy(_origin).addScaledVector(_dir, proj);
          const horiz = Math.hypot(_closest.x - b.pos.x, _closest.z - b.pos.z);
          if (horiz <= 0.72 && _closest.y >= b.pos.y && _closest.y <= b.pos.y + 2.55) {
            bestT = proj;
            hitBot = b;
            hitHead = _closest.y >= b.pos.y + 1.82;
          }
        }

        _impact.copy(_origin).addScaledVector(_dir, bestT);
        if (!w.melee) {
          spawnTracer(_gunMuzzle, _impact, w.color, w.heavy ? 0.09 : 0.045);
        }

        if (w.splash) {
          for (const b of bots) {
            if (b.hp <= 0) continue;
            if (b.pos.distanceTo(_impact) <= w.splash) {
              damageBot(b, w.dmg, b === hitBot && hitHead);
            }
          }
        } else if (hitBot) {
          const finalDmg = Math.round(w.dmg * (hitHead ? 1.65 : 1));
          damageBot(hitBot, finalDmg, hitHead);
        }
      }
    };

    const resolvePlayerBoxCollisions = (pos: THREE.Vector3, vyRef: { vy: number }, radius = 0.5) => {
      let onGround = false;
      for (const b of boxes) {
        const dx = pos.x - b.x;
        const dz = pos.z - b.z;
        const px = b.hx + radius - Math.abs(dx);
        const pz = b.hz + radius - Math.abs(dz);
        if (px <= 0 || pz <= 0) continue;
        const top = b.y + b.hy;
        const bot = b.y - b.hy;
        if (pos.y >= top - 0.85 && pos.y <= top + 0.25 && vyRef.vy <= 0) {
          pos.y = top;
          vyRef.vy = 0;
          onGround = true;
        } else if (pos.y < top - 0.5 && pos.y + 2.1 > bot) {
          if (px < pz) pos.x += dx > 0 ? px : -px;
          else pos.z += dz > 0 ? pz : -pz;
        }
      }
      return onGround;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      audio.unlock();
      controlsRef.current.keys.add(e.code);
      if (e.code === 'Space') controlsRef.current.pendingJump = true;
      if (e.code === 'KeyQ' || e.code === 'KeyC') controlsRef.current.pendingDash = true;
    };
    const onKeyUp = (e: KeyboardEvent) => controlsRef.current.keys.delete(e.code);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let dragLook = false;
    let lx = 0;
    let ly = 0;
    const dom = renderer.domElement;

    const onPointerDown = (e: PointerEvent) => {
      if (e.target !== dom) return;
      audio.unlock();
      if (controlsRef.current.phase !== 'playing') return;
      if (e.pointerType === 'mouse' && document.pointerLockElement !== dom) {
        dom.requestPointerLock?.();
      }
      controlsRef.current.firing = e.pointerType === 'mouse';
      dragLook = true;
      lx = e.clientX;
      ly = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (document.pointerLockElement === dom) {
        yaw -= e.movementX * 0.0028;
        pitch = Math.max(-1.2, Math.min(1.2, pitch - e.movementY * 0.0025));
      } else if (dragLook) {
        yaw -= (e.clientX - lx) * 0.0046;
        pitch = Math.max(-1.2, Math.min(1.2, pitch - (e.clientY - ly) * 0.0038));
        lx = e.clientX;
        ly = e.clientY;
      }
    };
    const onPointerUp = () => {
      dragLook = false;
      controlsRef.current.firing = false;
    };
    const onPointerLockChange = () => {
      controlsRef.current.pointerLocked = document.pointerLockElement === dom;
    };

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    document.addEventListener('pointerlockchange', onPointerLockChange);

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

    let rafId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;
    let hudTimer = 0;
    const vyWrap = { vy: 0 };
    const bVyWrap = { vy: 0 };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.04, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      // Animate jump pad halos
      for (let i = 0; i < padHalos.length; i++) {
        padHalos[i].position.y = 0.42 + Math.sin(elapsed * 4 + i) * 0.14;
      }

      if (controlsRef.current.pendingStart) {
        controlsRef.current.pendingStart = false;
        startMatch();
      }

      if (controlsRef.current.phase === 'playing') {
        matchTime += dt;
        if (fireCd > 0) fireCd = Math.max(0, fireCd - dt);
        if (dashCd > 0) dashCd = Math.max(0, dashCd - dt);
        if (hitFlashTimer > 0) hitFlashTimer = Math.max(0, hitFlashTimer - dt);
        if (critFlashTimer > 0) critFlashTimer = Math.max(0, critFlashTimer - dt);

        // Move
        const keys = controlsRef.current.keys;
        let mx = 0;
        let mz = 0;
        if (keys.has('KeyW') || keys.has('ArrowUp')) mz -= 1;
        if (keys.has('KeyS') || keys.has('ArrowDown')) mz += 1;
        if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
        if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
        mx += controlsRef.current.joyX;
        mz += controlsRef.current.joyY;
        const mLen = Math.hypot(mx, mz);
        const speedMult = WEAPON_LADDER[tierIdx].melee ? 14.2 : 11.2;
        if (mLen > 0.05) {
          const nx = mx / Math.max(1, mLen);
          const nz = mz / Math.max(1, mLen);
          const sin = Math.sin(yaw);
          const cos = Math.cos(yaw);
          pVx = (nx * cos + nz * sin) * speedMult;
          pVz = (nz * cos - nx * sin) * speedMult;
          bobPhase += dt * 11;
        } else {
          pVx *= 0.72;
          pVz *= 0.72;
        }

        if (controlsRef.current.pendingDash) {
          controlsRef.current.pendingDash = false;
          if (dashCd <= 0) {
            dashCd = 2.6;
            const fwdX = -Math.sin(yaw);
            const fwdZ = -Math.cos(yaw);
            pVx += fwdX * 24;
            pVz += fwdZ * 24;
            pVy = Math.max(pVy, 5.5);
            audio.playJump(true);
          }
        }

        if (controlsRef.current.pendingJump) {
          controlsRef.current.pendingJump = false;
          if (grounded || jumpsLeft > 0) {
            pVy = jumpsLeft === 2 ? 13.5 : 12.2;
            jumpsLeft = Math.max(0, jumpsLeft - 1);
            grounded = false;
            audio.playJump(jumpsLeft === 0);
          }
        }

        pVy -= 31 * dt;
        pPos.x += pVx * dt;
        pPos.y += pVy * dt;
        pPos.z += pVz * dt;
        vyWrap.vy = pVy;
        grounded = resolvePlayerBoxCollisions(pPos, vyWrap);
        pVy = vyWrap.vy;
        if (grounded) jumpsLeft = 2;

        // Jump Pads
        for (const jp of jumpPads) {
          if (Math.hypot(pPos.x - jp.x, pPos.z - jp.z) < 2.1 && pPos.y < 1.3) {
            pVy = 21.5;
            grounded = false;
            jumpsLeft = 1;
            audio.playJump(true);
          }
        }

        camera.position.set(pPos.x, pPos.y + 1.85, pPos.z);
        camera.rotation.order = 'YXZ';
        camera.rotation.y = yaw;
        camera.rotation.x = pitch;

        // Gun recoil & subtle walk bob animation
        recoilKick = Math.max(0, recoilKick - dt * 0.9);
        const bobY = mLen > 0.08 && grounded ? Math.sin(bobPhase) * 0.018 : 0;
        gunPivot.position.set(0.36, -0.32 + bobY, -0.58 + recoilKick);
        gunPivot.rotation.x = WEAPON_LADDER[tierIdx].melee ? -recoilKick * 3.8 : recoilKick * 1.4;

        if (controlsRef.current.firing && fireCd <= 0) {
          fireWeapon();
        }

        // Bot AI update
        for (const b of bots) {
          if (b.hp <= 0) {
            b.respawnTimer -= dt;
            if (b.respawnTimer <= 0) respawnBot(b);
            continue;
          }
          b.turnTimer -= dt;
          const distToP = b.pos.distanceTo(pPos);
          if (b.turnTimer <= 0) {
            b.turnTimer = 1.2 + Math.random() * 1.8;
            if (distToP > 14) {
              b.dirAngle = Math.atan2(pPos.x - b.pos.x, pPos.z - b.pos.z) + (Math.random() - 0.5) * 0.9;
            } else {
              b.dirAngle += (Math.random() - 0.5) * 2.2;
            }
            if (Math.random() < 0.25 && b.vy === 0) b.vy = 11.5;
          }

          b.vy -= 29 * dt;
          b.pos.x += Math.sin(b.dirAngle) * 5.8 * dt;
          b.pos.z += Math.cos(b.dirAngle) * 5.8 * dt;
          b.pos.y += b.vy * dt;
          bVyWrap.vy = b.vy;
          resolvePlayerBoxCollisions(b.pos, bVyWrap, 0.55);
          b.vy = bVyWrap.vy;

          b.rig.root.position.copy(b.pos);
          b.rig.root.rotation.y = b.dirAngle + Math.PI;
          b.hpBar.lookAt(camera.position);
          const sw = Math.sin(elapsed * 10 + b.id) * 0.65;
          b.rig.leftLeg.rotation.x = sw;
          b.rig.rightLeg.rotation.x = -sw;

          // Bot occasional shot (zero-GC)
          b.fireCd -= dt;
          if (b.fireCd <= 0 && distToP < 36) {
            b.fireCd = 1.35 + Math.random() * 1.1;
            _bOrigin.set(b.pos.x, b.pos.y + 1.5, b.pos.z);
            _aimTarget.set(
              pPos.x + (Math.random() - 0.5) * 2.8,
              pPos.y + 1.5,
              pPos.z + (Math.random() - 0.5) * 2.8,
            );
            spawnTracer(_bOrigin, _aimTarget, 0xff5555, 0.05);
            if (Math.random() < 0.35 && distToP < 28) {
              hp -= 8;
              audio.playHurt();
              if (hp <= 0) {
                hp = 100;
                pPos.set((Math.random() - 0.5) * 26, 1, (Math.random() - 0.5) * 26);
                pushFeed(`${b.name} → YOU (Respawned)`);
              }
            }
          }
        }
      } else {
        camera.position.set(Math.sin(elapsed * 0.3) * 29, 13, Math.cos(elapsed * 0.3) * 29);
        camera.lookAt(0, 3.2, 0);
      }

      // Fade tracers (shared geometry — only dispose individual material)
      for (let i = tracers.length - 1; i >= 0; i--) {
        tracers[i].life -= dt;
        if (tracers[i].life <= 0) {
          scene.remove(tracers[i].mesh);
          (tracers[i].mesh.material as THREE.Material).dispose();
          tracers.splice(i, 1);
        }
      }

      renderer.render(scene, camera);

      hudTimer += dt;
      if (hudTimer >= 0.065) {
        hudTimer = 0;
        const w = WEAPON_LADDER[tierIdx];
        setHud({
          phase: controlsRef.current.phase,
          tier: tierIdx + 1,
          totalTiers: WEAPON_LADDER.length,
          weaponName: w.name,
          isMelee: Boolean(w.melee),
          hp: Math.round(hp),
          kills,
          score,
          timeSec: Math.floor(matchTime),
          dashCd: Math.ceil(dashCd),
          critHit: critFlashTimer > 0,
          hitFlash: hitFlashTimer > 0,
          killFeed: [...killFeed],
          bestScore,
          bestTier,
        });
      }

      rafId = scheduleFrame(tick);
    };

    if (!isSoftwareGl) renderer.compile(scene, camera);
    rafId = scheduleFrame(tick);

    return () => {
      disposed = true;
      cancelScheduledFrame(rafId);
      ro.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      window.removeEventListener('resize', onResize);
      tracers.forEach((t) => {
        scene.remove(t.mesh);
        (t.mesh.material as THREE.Material).dispose();
      });
      sharedTracerGeo.dispose();
      bots.forEach((b) => b.rig.dispose());
      texPack.dispose();
      bundle.dispose();
    };
  }, []);

  const triggerStart = useCallback(() => {
    audioRef.current?.unlock();
    controlsRef.current.pendingStart = true;
  }, []);

  return (
    <div className="relative w-full h-full bg-[#07121c] overflow-hidden select-none flex items-center justify-center">
      <div className="relative w-full h-full max-w-[177.78vh] max-h-[56.25vw] aspect-[16/9] bg-[#0d1926] overflow-hidden border-2 border-amber-400/55 shadow-[0_24px_80px_rgba(0,0,0,0.85)]">
        <div ref={mountRef} className="w-full h-full touch-none" />

        {/* FPS Reticle + Hitmarker */}
        {hud.phase === 'playing' && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="relative flex items-center justify-center">
              <div
                className={`w-3 h-3 rounded-full border-2 ${
                  hud.critHit
                    ? 'border-amber-300 scale-150'
                    : hud.hitFlash
                      ? 'border-rose-400 scale-125'
                      : 'border-white/90'
                } transition-transform`}
              />
              {hud.critHit && (
                <span className="absolute -top-6 text-[11px] font-mono font-bold text-amber-300 drop-shadow">
                  CRIT!
                </span>
              )}
            </div>
          </div>
        )}

        {/* Top HUD */}
        <div className="pointer-events-none absolute top-2.5 inset-x-3 flex items-start justify-between gap-2 z-20">
          <div className="flex flex-wrap items-center gap-2 pointer-events-auto">
            <button
              onClick={onExit}
              className="px-2.5 py-1.5 bg-[#090B0C]/90 hover:bg-[#1E2421] text-white border border-amber-400/50 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Home className="w-3.5 h-3.5 text-amber-300" />
              Hub
            </button>
            <button
              onClick={onToggleMute}
              className="p-1.5 bg-[#090B0C]/90 hover:bg-[#1E2421] text-white border border-amber-400/50 cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-amber-300" />}
            </button>
            <button
              onClick={() => setShowTouchPad((v) => !v)}
              className={`px-2 py-1.5 text-xs font-mono font-bold border flex items-center gap-1 cursor-pointer ${
                showTouchPad ? 'bg-[#14532d]/90 border-emerald-400 text-emerald-200' : 'bg-[#090B0C]/90 border-slate-500/45 text-slate-200'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              {showTouchPad ? 'Stick ON' : 'Stick'}
            </button>
          </div>

          {hud.phase === 'playing' && (
            <div className="flex items-center gap-3 px-4 py-1.5 bg-[#090B0C]/90 border border-amber-400/60 font-mono text-xs">
              <div>
                <div className="text-[10px] text-amber-300">TIER</div>
                <div className="text-base font-bold text-amber-300 leading-none">
                  {hud.tier}/{hud.totalTiers}
                </div>
              </div>
              <div className="h-6 w-px bg-amber-400/30" />
              <div>
                <div className="text-[10px] text-sky-300">WEAPON</div>
                <div className="text-sm font-bold text-white leading-none">{hud.weaponName}</div>
              </div>
              <div className="h-6 w-px bg-amber-400/30" />
              <div>
                <div className="text-[10px] text-emerald-300">HP</div>
                <div className="text-sm font-bold text-emerald-300 leading-none">{hud.hp}</div>
              </div>
              <div className="h-6 w-px bg-amber-400/30" />
              <div>
                <div className="text-[10px] text-slate-300">TIME</div>
                <div className="text-sm font-bold text-white leading-none">{hud.timeSec}s</div>
              </div>
            </div>
          )}

          <div className="flex flex-col items-end gap-1">
            <div className="px-3 py-1.5 bg-[#090B0C]/90 border border-amber-400/45 font-mono text-xs text-right">
              <div className="text-[10px] text-amber-200/75">BEST TIER</div>
              <div className="text-sm font-bold text-amber-300 leading-none">
                {hud.bestTier}/{WEAPON_LADDER.length}
              </div>
            </div>
            {hud.killFeed.map((msg, i) => (
              <div
                key={`${msg}-${i}`}
                className="px-2.5 py-0.5 bg-black/75 border-r-2 border-amber-400 font-mono text-[10px] text-slate-100"
              >
                {msg}
              </div>
            ))}
          </div>
        </div>

        {/* Bottom Dash / Progress Bar */}
        {hud.phase === 'playing' && (
          <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-3 px-4 py-2 bg-[#090B0C]/90 border border-amber-400/45 font-mono text-xs">
            <span className="text-amber-300 font-bold flex items-center gap-1">
              <Flame className="w-3.5 h-3.5" />
              {hud.isMelee ? 'FINAL KILL TO WIN!' : `${WEAPON_LADDER.length - hud.tier} WEAPONS LEFT`}
            </span>
            <span className="text-slate-400">|</span>
            <span className={hud.dashCd > 0 ? 'text-slate-400' : 'text-sky-300 font-bold'}>
              <Zap className="w-3.5 h-3.5 inline mr-1" />
              [Q] Dash {hud.dashCd > 0 ? `${hud.dashCd}s` : 'Ready'}
            </span>
          </div>
        )}

        {/* Always-Accessible Walk Joystick & Fire/Jump/Dash Controls */}
        {hud.phase === 'playing' && showTouchPad && (
          <div className="pointer-events-none absolute inset-0 z-20">
            <div className="pointer-events-auto absolute bottom-14 left-4 sm:bottom-6 sm:left-6">
              <VirtualJoystick
                label="WALK"
                accentColor="#fbbf24"
                size={108}
                onMove={(x, y) => {
                  controlsRef.current.joyX = x;
                  controlsRef.current.joyY = y;
                }}
              />
            </div>
            <div className="pointer-events-auto absolute bottom-14 right-4 sm:bottom-6 sm:right-6 flex flex-col items-end gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    audioRef.current?.unlock();
                    controlsRef.current.pendingDash = true;
                  }}
                  className="px-3 py-2 rounded-full bg-amber-600/90 hover:bg-amber-500 active:scale-95 border border-amber-200 text-xs font-mono font-bold text-white cursor-pointer touch-none"
                >
                  DASH
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    audioRef.current?.unlock();
                    controlsRef.current.pendingJump = true;
                  }}
                  className="w-13 h-13 rounded-full bg-sky-600/90 hover:bg-sky-500 active:scale-95 border-2 border-sky-200 flex flex-col items-center justify-center text-white cursor-pointer touch-none"
                >
                  <ArrowUp className="w-5 h-5" />
                  <span className="text-[8px] font-mono font-bold">JUMP</span>
                </button>
              </div>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  audioRef.current?.unlock();
                  controlsRef.current.firing = true;
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  controlsRef.current.firing = false;
                }}
                onPointerCancel={() => {
                  controlsRef.current.firing = false;
                }}
                onPointerLeave={() => {
                  controlsRef.current.firing = false;
                }}
                className="w-18 h-18 rounded-full bg-rose-600/90 hover:bg-rose-500 active:scale-95 border-2 border-amber-300 shadow-[0_6px_20px_rgba(0,0,0,0.45)] font-mono text-xs font-bold text-white flex flex-col items-center justify-center cursor-pointer touch-none"
              >
                <Crosshair className="w-6 h-6" />
                <span className="text-[9px]">FIRE</span>
              </button>
            </div>
          </div>
        )}

        {/* Title Overlay */}
        {hud.phase === 'title' && (
          <div className="absolute inset-0 z-30 bg-[#07121c]/68 flex items-center justify-center p-4">
            <div className="max-w-lg w-full bg-[#0d1724]/95 border-2 border-amber-400/65 p-6 sm:p-7 space-y-4 shadow-2xl">
              <div className="text-xs font-mono font-bold tracking-[0.22em] text-amber-300 uppercase">
                Roblox-Inspired FPS · 12-Weapon Gun Game
              </div>
              <h1 className="font-display text-4xl sm:text-5xl font-bold text-white leading-none">
                GUN LADDER FPS
              </h1>
              <p className="text-sm text-slate-200 leading-relaxed">
                Every elimination upgrades your weapon down the 12-tier Gun Game ladder — from
                Starter Carbine and Dual SMGs through Rail Sniper and Rocket Launcher to the final
                Golden Blade kill!
              </p>
              <div className="grid grid-cols-3 gap-2 font-mono text-[11px] bg-black/55 p-3 border border-amber-400/30 text-amber-100">
                <div><span className="text-amber-300 font-bold">WASD / STICK</span> Walk</div>
                <div><span className="text-amber-300 font-bold">CLICK / FIRE</span> Shoot</div>
                <div><span className="text-amber-300 font-bold">SPACE×2</span> Double Jump</div>
                <div><span className="text-amber-300 font-bold">Q / C</span> Slide Dash</div>
                <div><span className="text-amber-300 font-bold">HEAD</span> 1.65× Crit</div>
                <div><span className="text-amber-300 font-bold">12/12</span> Golden Blade</div>
              </div>
              <button
                type="button"
                onClick={triggerStart}
                className="w-full py-3.5 bg-amber-500 hover:bg-amber-400 text-zinc-950 border-2 border-amber-200 font-display text-xl font-bold tracking-wider uppercase flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" />
                Start Ladder Match
              </button>
            </div>
          </div>
        )}

        {/* Win Overlay */}
        {hud.phase === 'won' && (
          <div className="absolute inset-0 z-30 bg-[#07121c]/85 flex items-center justify-center p-4">
            <div className="max-w-md w-full bg-[#0d1724] border-2 border-amber-400 p-6 text-center space-y-4">
              <Trophy className="w-12 h-12 mx-auto text-amber-300" />
              <div className="flex items-center justify-center gap-1.5 text-xs font-mono text-amber-200 uppercase">
                <Sparkles className="w-4 h-4" />
                Golden Blade Finisher!
              </div>
              <h2 className="font-display text-4xl font-bold text-white">LADDER CLEARED!</h2>
              <p className="text-xs font-mono text-slate-200">
                12/12 Weapons Cleared in {hud.timeSec}s · Score: {hud.score} · Best: {hud.bestScore}
              </p>
              <div className="flex items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={triggerStart}
                  className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-display font-bold flex items-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  Play Again
                </button>
                <button
                  type="button"
                  onClick={onExit}
                  className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-display font-bold cursor-pointer"
                >
                  Hub
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
