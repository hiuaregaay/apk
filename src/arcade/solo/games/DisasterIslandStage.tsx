import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Apple,
  ArrowUp,
  CloudRain,
  Flame,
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
  Waves,
  Wind,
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

interface DisasterIslandStageProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
}

type IslandPhase = 'title' | 'warning' | 'surviving' | 'lost';
type DisasterKind = 'tornado' | 'tsunami' | 'meteors' | 'flood' | 'acid';

interface SolidBox {
  x: number;
  y: number;
  z: number;
  hx: number;
  hy: number;
  hz: number;
}

interface MeteorItem {
  x: number;
  y: number;
  z: number;
  vy: number;
  mesh: THREE.Mesh;
  shadow: THREE.Mesh;
}

const DISASTERS: { kind: DisasterKind; name: string; tip: string; color: string; skyTint: number }[] = [
  { kind: 'tornado', name: 'TWISTER TORNADO', tip: 'Avoid the spinning funnel — shelter inside the Brick House!', color: '#94a3b8', skyTint: 0x94a3b8 },
  { kind: 'tsunami', name: 'MEGA TSUNAMI', tip: 'Climb the Lighthouse or Brick House roof fast!', color: '#38bdf8', skyTint: 0x64748b },
  { kind: 'meteors', name: 'METEOR SHOWER', tip: 'Dodge red ground targets and get under solid roofs!', color: '#f97316', skyTint: 0x9a3412 },
  { kind: 'flood', name: 'FLASH FLOOD', tip: 'Ocean water is rising — get to higher elevation!', color: '#22d3ee', skyTint: 0x475569 },
  { kind: 'acid', name: 'ACID RAIN', tip: 'Stay under a roof or awning until the storm clears!', color: '#a3e635', skyTint: 0x65a30d },
];

const BEST_SCORE_KEY = 'clashpop_disaster_island_best_score';
const BEST_ROUND_KEY = 'clashpop_disaster_island_best_wave';

export const DisasterIslandStage: React.FC<DisasterIslandStageProps> = ({
  muted,
  onToggleMute,
  onExit,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<SoloGameAudio | null>(null);
  if (!audioRef.current) audioRef.current = new SoloGameAudio();

  const [hud, setHud] = useState(() => ({
    phase: 'title' as IslandPhase,
    round: 1,
    hp: 100,
    timeLeft: 7,
    disaster: DISASTERS[0],
    score: 0,
    apples: 2,
    balloonOn: false,
    balloonTimer: 0,
    shiftLocked: true,
    sheltered: false,
    bestScore: readBestInt(BEST_SCORE_KEY),
    bestRounds: readBestInt(BEST_ROUND_KEY),
    banner: '',
  }));
  const [showTouchPad, setShowTouchPad] = useState<boolean>(true);

  const controlsRef = useRef({
    phase: 'title' as IslandPhase,
    shiftLocked: true,
    keys: new Set<string>(),
    pendingStart: false,
    pendingJump: false,
    pendingApple: false,
    pendingBalloon: false,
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
    scene.background = new THREE.Color(0x63b8ff);
    scene.fog = new THREE.FogExp2(0x63b8ff, 0.0062);

    const camera = new THREE.PerspectiveCamera(
      62,
      (mount.clientWidth || 1280) / (mount.clientHeight || 720),
      0.1,
      250,
    );

    // Rich Sky Dome
    const skyMat = new THREE.MeshBasicMaterial({
      map: texPack.skyDay,
      color: 0xffffff,
      side: THREE.BackSide,
      fog: false,
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(195, 18, 12), skyMat);
    scene.add(skyDome);

    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x365314, 1.12);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff7ed, 0.98);
    sun.position.set(22, 42, 18);
    scene.add(sun);

    const boxes: SolidBox[] = [];
    const roofs: { x: number; z: number; hx: number; hz: number; roofY: number }[] = [];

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
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(sx, sy, sz),
        new THREE.MeshLambertMaterial({ color, map }),
      );
      mesh.position.set(x, y, z);
      scene.add(mesh);
      if (solid) {
        boxes.push({ x, y, z, hx: sx * 0.5, hy: sy * 0.5, hz: sz * 0.5 });
      }
      return mesh;
    };

    // Animated Ocean Floor + Rising Surface + White Surf Foam Border
    const deepSea = new THREE.Mesh(
      new THREE.PlaneGeometry(260, 260),
      new THREE.MeshBasicMaterial({ color: 0x0369a1 }),
    );
    deepSea.rotation.x = -Math.PI * 0.5;
    deepSea.position.y = -0.75;
    scene.add(deepSea);

    const oceanMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(250, 250),
      new THREE.MeshBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.78 }),
    );
    oceanMesh.rotation.x = -Math.PI * 0.5;
    oceanMesh.position.y = -0.25;
    scene.add(oceanMesh);

    const surfRing = new THREE.Mesh(
      new THREE.BoxGeometry(45.2, 0.16, 45.2),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.65 }),
    );
    surfRing.position.set(0, -0.15, 0);
    scene.add(surfRing);

    // Tsunami Wall with Foam Crest
    const tsunamiGroup = new THREE.Group();
    const tsunamiBody = new THREE.Mesh(
      new THREE.BoxGeometry(116, 13, 9.5),
      new THREE.MeshBasicMaterial({ color: 0x0284c7, transparent: true, opacity: 0.88 }),
    );
    const tsunamiCrest = new THREE.Mesh(
      new THREE.BoxGeometry(116, 2.2, 10.6),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe }),
    );
    tsunamiCrest.position.y = 6.2;
    tsunamiGroup.add(tsunamiBody, tsunamiCrest);
    tsunamiGroup.visible = false;
    scene.add(tsunamiGroup);

    // Textured Island Tiers (Sand beach, Grass plateau, Hilltop)
    addBox(0, 0.25, 0, 44, 1.1, 44, 0xfef3c7, true, texPack.sand);
    addBox(0, 1.15, 0, 34, 1.4, 34, 0x86efac, true, texPack.grass);
    addBox(-7, 2.35, -7, 15, 1.6, 15, 0x4ade80, true, texPack.grass);
    // Stone retaining border along hill edge
    addBox(-7, 1.85, 0.6, 15.2, 0.6, 0.5, 0x64748b, false);
    addBox(0.6, 1.85, -7, 0.5, 0.6, 15.2, 0x64748b, false);

    // Wooden Pier + Mooring Bollards + Harbor Lantern
    addBox(0, 0.8, 25, 4.4, 0.42, 10.4, 0xc28550, true, texPack.wood);
    for (const px of [-1.85, 1.85]) {
      for (const pz of [21.5, 25.5, 29.5]) {
        addBox(px, 1.45, pz, 0.36, 1.3, 0.36, 0x78350f, false, texPack.wood);
      }
    }
    const pierLamp = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.45, 0.45),
      new THREE.MeshBasicMaterial({ color: 0xfef08a }),
    );
    pierLamp.position.set(1.85, 2.35, 29.5);
    scene.add(pierLamp);

    // 1) Detailed Brick House (Floor, Brick Walls, Window Trim, Interior Lantern, Porch Pillars, Chimney, Roof)
    const hx = -8;
    const hz = -6;
    addBox(hx, 3.25, hz, 9, 0.4, 9, 0xa86839, true, texPack.wood);
    addBox(hx - 4.2, 5.4, hz, 0.6, 4.0, 9, 0xe11d48, true, texPack.brick);
    addBox(hx + 4.2, 5.4, hz, 0.6, 4.0, 9, 0xe11d48, true, texPack.brick);
    addBox(hx, 5.4, hz - 4.2, 9, 4.0, 0.6, 0xe11d48, true, texPack.brick);
    addBox(hx - 2.9, 5.4, hz + 4.2, 3.2, 4.0, 0.6, 0xe11d48, true, texPack.brick);
    addBox(hx + 2.9, 5.4, hz + 4.2, 3.2, 4.0, 0.6, 0xe11d48, true, texPack.brick);
    // Door lintel + Porch overhang + Pillars + Windows
    addBox(hx, 7.1, hz + 4.2, 2.8, 0.7, 0.7, 0x991b1b, false, texPack.brick);
    addBox(hx, 7.1, hz + 5.2, 4.6, 0.3, 2.0, 0x475569, false, texPack.tarmac);
    addBox(hx - 1.9, 5.2, hz + 5.9, 0.35, 3.6, 0.35, 0xf8fafc, false);
    addBox(hx + 1.9, 5.2, hz + 5.9, 0.35, 3.6, 0.35, 0xf8fafc, false);
    // Windows on side & front walls
    const winGlowMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
    for (const wz of [-2.0, 2.0]) {
      const winL = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.35, 1.4), winGlowMat);
      winL.position.set(hx - 4.2, 5.5, hz + wz);
      const winR = winL.clone();
      winR.position.x = hx + 4.2;
      scene.add(winL, winR);
    }
    // Roof slab + Battlement trim + Chimney
    addBox(hx, 7.65, hz, 10.4, 0.55, 10.4, 0x64748b, true, texPack.tarmac);
    addBox(hx - 3.2, 8.8, hz - 3.2, 1.2, 2.2, 1.2, 0xb91c1c, false, texPack.brick);
    roofs.push({ x: hx, z: hz, hx: 4.8, hz: 4.8, roofY: 7.4 });
    // Exterior ladder-steps up to house roof
    for (let i = 0; i < 6; i++) {
      addBox(hx + 5.3, 3.6 + i * 0.72, hz + 2.5 - i * 0.85, 1.9, 0.45, 1.45, 0xd97706, true, texPack.wood);
    }

    // 2) Detailed Tall Lighthouse Tower (Striped Studs, Balcony Railings, Beacon & Rotating Light Beams)
    const lx = 10;
    const lz = -7;
    addBox(lx, 4.4, lz, 5.0, 6.0, 5.0, 0xf8fafc, true, texPack.studs);
    addBox(lx, 8.6, lz, 4.7, 2.4, 4.7, 0xdc2626, true, texPack.studs);
    addBox(lx, 11.7, lz, 4.5, 3.8, 4.5, 0xf8fafc, true, texPack.studs);
    addBox(lx, 14.0, lz, 6.4, 0.6, 6.4, 0x1e293b, true, texPack.tarmac);
    addBox(lx, 17.15, lz, 4.4, 0.48, 4.4, 0x1e293b, true, texPack.tarmac);
    addBox(lx, 17.7, lz, 2.4, 0.65, 2.4, 0xdc2626, false);
    roofs.push({ x: lx, z: lz, hx: 2.1, hz: 2.1, roofY: 16.9 });
    // Balcony corner posts + glowing beacon core + rotating beams
    for (const dx of [-2.9, 2.9]) {
      for (const dz of [-2.9, 2.9]) {
        addBox(lx + dx, 14.8, lz + dz, 0.24, 1.1, 0.24, 0x94a3b8, false);
      }
    }
    const beaconCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 0.9, 2.3, 10),
      new THREE.MeshBasicMaterial({ color: 0xfef08a }),
    );
    beaconCore.position.set(lx, 15.6, lz);
    scene.add(beaconCore);
    const beamPivot = new THREE.Group();
    beamPivot.position.set(lx, 15.6, lz);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfef9c3,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beamConeA = new THREE.Mesh(new THREE.ConeGeometry(2.6, 16, 10, 1, true), beamMat);
    beamConeA.rotation.z = -Math.PI * 0.5;
    beamConeA.position.x = 8.4;
    const beamConeB = beamConeA.clone();
    beamConeB.rotation.z = Math.PI * 0.5;
    beamConeB.position.x = -8.4;
    beamPivot.add(beamConeA, beamConeB);
    scene.add(beamPivot);

    // Wraparound stairs around Lighthouse
    for (let s = 0; s < 16; s++) {
      const a = (s / 16) * Math.PI * 2.5;
      const sx = lx + Math.cos(a) * 3.45;
      const sz = lz + Math.sin(a) * 3.45;
      addBox(sx, 2.2 + s * 0.76, sz, 1.95, 0.42, 1.95, 0x64748b, true, texPack.studs);
    }

    // 3) Detailed Wooden Watchtower (+X, +Z) with Railings
    const wx = 8;
    const wz = 8;
    for (const dx of [-2.2, 2.2]) {
      for (const dz of [-2.2, 2.2]) {
        addBox(wx + dx, 5.2, wz + dz, 0.52, 6.8, 0.52, 0x78350f, true, texPack.wood);
      }
    }
    addBox(wx, 5.2, wz, 5.3, 0.45, 5.3, 0x92400e, true, texPack.wood);
    addBox(wx, 8.6, wz, 5.9, 0.5, 5.9, 0xb45309, true, texPack.wood);
    addBox(wx, 9.15, wz, 3.6, 0.55, 3.6, 0x92400e, false, texPack.wood);
    // Watchtower railings
    addBox(wx, 6.0, wz - 2.4, 4.8, 0.2, 0.2, 0xd97706, false);
    addBox(wx + 2.4, 6.0, wz, 0.2, 0.2, 4.8, 0xd97706, false);
    roofs.push({ x: wx, z: wz, hx: 2.8, hz: 2.8, roofY: 8.4 });
    for (let s = 0; s < 5; s++) {
      addBox(wx - 3.3, 2.2 + s * 0.65, wz + 2.0 - s * 0.9, 1.65, 0.42, 1.4, 0xb45309, true, texPack.wood);
    }

    // 4) Instanced Stylized Roblox Trees & Shoreline Boulders (minimal draw calls!)
    const treePlacements: [number, number, number, number][] = [
      [-14, 1.85, 11, 1.15],
      [-11, 1.85, 14, 0.95],
      [14, 1.85, 14, 1.1],
      [15, 1.85, 1, 1.0],
      [-15, 1.85, -14, 1.2],
      [2, 1.85, -15, 1.05],
      [15, 1.85, -14, 1.15],
      [-2, 1.85, 14, 0.92],
      [-14, 1.85, 4, 1.05],
      [3, 1.85, 15, 1.12],
    ];
    const trunkInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.62, 3.6, 0.62),
      new THREE.MeshLambertMaterial({ color: 0x78350f, map: texPack.wood }),
      treePlacements.length,
    );
    const leafLowInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(2.8, 1.5, 2.8),
      new THREE.MeshLambertMaterial({ color: 0x16a34a, map: texPack.studs }),
      treePlacements.length,
    );
    const leafTopInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.9, 1.3, 1.9),
      new THREE.MeshLambertMaterial({ color: 0x22c55e, map: texPack.studs }),
      treePlacements.length,
    );
    const _dummy = new THREE.Object3D();
    treePlacements.forEach(([tx, ty, tz, sc], idx) => {
      _dummy.position.set(tx, ty + 1.8 * sc, tz);
      _dummy.scale.setScalar(sc);
      _dummy.updateMatrix();
      trunkInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(tx, ty + 3.9 * sc, tz);
      _dummy.updateMatrix();
      leafLowInst.setMatrixAt(idx, _dummy.matrix);

      _dummy.position.set(tx, ty + 5.1 * sc, tz);
      _dummy.updateMatrix();
      leafTopInst.setMatrixAt(idx, _dummy.matrix);
    });
    trunkInst.instanceMatrix.needsUpdate = true;
    leafLowInst.instanceMatrix.needsUpdate = true;
    leafTopInst.instanceMatrix.needsUpdate = true;
    scene.add(trunkInst, leafLowInst, leafTopInst);

    const rockCoords: [number, number, number, number][] = [
      [-19, 0.9, 18, 1.3],
      [18, 0.9, 18, 1.5],
      [-19, 0.9, -18, 1.4],
      [19, 0.9, -18, 1.2],
      [19, 0.9, 6, 1.1],
      [-19, 0.9, -5, 1.35],
      [6, 0.9, 19, 1.05],
      [-7, 0.9, 19, 1.25],
    ];
    const rockInst = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(1.0, 0),
      new THREE.MeshLambertMaterial({ color: 0x64748b }),
      rockCoords.length,
    );
    rockCoords.forEach(([rx, ry, rz, sc], idx) => {
      _dummy.position.set(rx, ry, rz);
      _dummy.rotation.set(idx * 0.6, idx * 1.1, 0);
      _dummy.scale.set(sc * 1.2, sc * 0.85, sc);
      _dummy.updateMatrix();
      rockInst.setMatrixAt(idx, _dummy.matrix);
    });
    rockInst.instanceMatrix.needsUpdate = true;
    scene.add(rockInst);

    // Tornado Funnel + Orbiting Debris
    const tornadoGroup = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const ring = new THREE.Mesh(
        new THREE.CylinderGeometry(1.5 + i * 0.8, 0.95 + i * 0.75, 2.25, 10, 1, true),
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0x94a3b8 : 0x64748b,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.76,
        }),
      );
      ring.position.y = 1.4 + i * 2.2;
      tornadoGroup.add(ring);
    }
    for (let d = 0; d < 8; d++) {
      const ang = (d / 8) * Math.PI * 2;
      const rad = 2.4 + (d % 3) * 1.1;
      const deb = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.45, 0.85),
        new THREE.MeshLambertMaterial({ color: d % 2 === 0 ? 0x92400e : 0x475569 }),
      );
      deb.position.set(Math.cos(ang) * rad, 2.5 + d * 1.4, Math.sin(ang) * rad);
      tornadoGroup.add(deb);
    }
    tornadoGroup.visible = false;
    scene.add(tornadoGroup);

    // Acid rain visual streaks
    const rainGroup = new THREE.Group();
    const rainMat = new THREE.MeshBasicMaterial({ color: 0xa3e635 });
    const rainGeo = new THREE.BoxGeometry(0.08, 1.5, 0.08);
    for (let i = 0; i < 42; i++) {
      const d = new THREE.Mesh(rainGeo, rainMat);
      d.position.set((Math.random() - 0.5) * 40, 3 + Math.random() * 14, (Math.random() - 0.5) * 40);
      rainGroup.add(d);
    }
    rainGroup.visible = false;
    scene.add(rainGroup);

    const meteors: MeteorItem[] = [];
    const meteorGeo = new THREE.SphereGeometry(1.35, 10, 8);
    const meteorMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
    const shadowGeo = new THREE.CircleGeometry(1.9, 14);
    const shadowMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.65 });

    // Player rig
    const playerRig = buildBlockyCharacter({
      shirtHex: 0x0ea5e9,
      pantsHex: 0x1e293b,
      hairHex: 0x292524,
    });
    scene.add(playerRig.root);

    // State
    let round = 1;
    let hp = 100;
    let score = 0;
    let apples = 2;
    let balloonOn = false;
    let balloonTimer = 0;
    let disasterIdx = 0;
    let phaseTimer = 7;
    let waterLevel = -0.25;
    let tornadoX = 0;
    let tornadoZ = 0;
    let tsunamiZ = -55;
    let meteorSpawnCd = 0;
    let hurtAccum = 0;
    let bestScore = readBestInt(BEST_SCORE_KEY);
    let bestRounds = readBestInt(BEST_ROUND_KEY);
    let banner = '';
    let bannerTimer = 0;

    const pPos = new THREE.Vector3(0, 2.5, 8);
    let vx = 0;
    let vy = 0;
    let vz = 0;
    let grounded = false;
    let camYaw = 0;
    let camPitch = 0.34;
    let camDist = 9.5;
    let walkTime = 0;

    const clearMeteors = () => {
      for (const m of meteors) {
        scene.remove(m.mesh);
        scene.remove(m.shadow);
      }
      meteors.length = 0;
    };

    const startRoundWarning = (nextRound: number) => {
      round = nextRound;
      disasterIdx = nextRound === 1 ? 0 : Math.floor(Math.random() * DISASTERS.length);
      controlsRef.current.phase = 'warning';
      phaseTimer = 7;
      waterLevel = -0.25;
      oceanMesh.position.y = waterLevel;
      tornadoGroup.visible = false;
      tsunamiGroup.visible = false;
      rainGroup.visible = false;
      clearMeteors();
      skyMat.color.setHex(0xffffff);
      scene.background = new THREE.Color(0x63b8ff);
      (scene.fog as THREE.FogExp2).color.setHex(0x63b8ff);
      audio.playWarning();
    };

    const startRun = () => {
      hp = 100;
      score = 0;
      apples = 2;
      balloonOn = false;
      balloonTimer = 0;
      pPos.set(0, 2.6, 8);
      vx = 0;
      vy = 0;
      vz = 0;
      startRoundWarning(1);
    };

    const activateDisaster = () => {
      controlsRef.current.phase = 'surviving';
      phaseTimer = 22;
      const d = DISASTERS[disasterIdx];
      banner = `${d.name} STARTED!`;
      bannerTimer = 2.6;
      skyMat.color.setHex(d.skyTint);
      (scene.fog as THREE.FogExp2).color.setHex(d.skyTint);
      if (d.kind === 'tornado') {
        tornadoX = -15;
        tornadoZ = -12;
        tornadoGroup.visible = true;
      } else if (d.kind === 'tsunami') {
        tsunamiZ = -58;
        tsunamiGroup.position.set(0, 6.2, tsunamiZ);
        tsunamiGroup.visible = true;
      } else if (d.kind === 'acid') {
        rainGroup.visible = true;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      audio.unlock();
      controlsRef.current.keys.add(e.code);
      if (e.code === 'Space') controlsRef.current.pendingJump = true;
      if (e.code === 'Digit1') controlsRef.current.pendingApple = true;
      if (e.code === 'Digit2') controlsRef.current.pendingBalloon = true;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        controlsRef.current.shiftLocked = !controlsRef.current.shiftLocked;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => controlsRef.current.keys.delete(e.code);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let dragCam = false;
    let lastCamX = 0;
    let lastCamY = 0;
    const dom = renderer.domElement;

    const onPointerDown = (e: PointerEvent) => {
      if (e.target !== dom) return;
      audio.unlock();
      dragCam = true;
      lastCamX = e.clientX;
      lastCamY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragCam) return;
      camYaw -= (e.clientX - lastCamX) * 0.0055;
      camPitch = Math.max(0.08, Math.min(1.1, camPitch + (e.clientY - lastCamY) * 0.0045));
      lastCamX = e.clientX;
      lastCamY = e.clientY;
    };
    const onPointerUp = () => {
      dragCam = false;
    };
    const onWheel = (e: WheelEvent) => {
      camDist = Math.max(4.5, Math.min(16, camDist + e.deltaY * 0.01));
    };

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: true });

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

    const resolveCollisions = () => {
      grounded = false;
      for (const b of boxes) {
        const dx = pPos.x - b.x;
        const dz = pPos.z - b.z;
        const px = b.hx + 0.42 - Math.abs(dx);
        const pz = b.hz + 0.42 - Math.abs(dz);
        if (px <= 0 || pz <= 0) continue;
        const top = b.y + b.hy;
        const bot = b.y - b.hy;
        if (pPos.y >= top - 0.85 && pPos.y <= top + 0.25 && vy <= 0) {
          pPos.y = top;
          vy = 0;
          grounded = true;
        } else if (pPos.y < top - 0.55 && pPos.y + 2.2 > bot) {
          if (px < pz) pPos.x += dx > 0 ? px : -px;
          else pPos.z += dz > 0 ? pz : -pz;
        }
      }
    };

    const isUnderRoof = (): boolean => {
      return roofs.some(
        (r) =>
          Math.abs(pPos.x - r.x) < r.hx &&
          Math.abs(pPos.z - r.z) < r.hz &&
          pPos.y <= r.roofY,
      );
    };

    const hurt = (dmg: number) => {
      hp = Math.max(0, hp - dmg);
      audio.playHurt();
      if (hp <= 0) {
        controlsRef.current.phase = 'lost';
        const roundsDone = round - 1;
        if (roundsDone > bestRounds) {
          bestRounds = roundsDone;
          writeBestInt(BEST_ROUND_KEY, bestRounds);
        }
      }
    };

    let rafId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;
    let hudTimer = 0;

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.04, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      // Animate lighthouse beacon & ocean waves
      beamPivot.rotation.y += dt * 1.35;
      oceanMesh.position.y = waterLevel + Math.sin(elapsed * 2.1) * 0.08;
      surfRing.position.y = -0.15 + Math.sin(elapsed * 2.6) * 0.05;

      if (controlsRef.current.pendingStart) {
        controlsRef.current.pendingStart = false;
        startRun();
      }

      const ph = controlsRef.current.phase;
      if (ph === 'warning' || ph === 'surviving') {
        if (controlsRef.current.pendingApple) {
          controlsRef.current.pendingApple = false;
          if (apples > 0 && hp < 100) {
            apples -= 1;
            hp = Math.min(100, hp + 40);
            audio.playCoin();
            banner = 'ATE RED APPLE (+40 HP)';
            bannerTimer = 1.5;
          }
        }
        if (controlsRef.current.pendingBalloon) {
          controlsRef.current.pendingBalloon = false;
          if (!balloonOn) {
            balloonOn = true;
            balloonTimer = 12;
            audio.playJump(true);
            banner = 'GREEN BALLOON ACTIVE (FLOAT JUMP)';
            bannerTimer = 1.5;
          }
        }
        if (balloonOn) {
          balloonTimer -= dt;
          if (balloonTimer <= 0) balloonOn = false;
        }
        if (bannerTimer > 0) bannerTimer = Math.max(0, bannerTimer - dt);

        // Player Move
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
        if (mLen > 0.05) {
          const sin = Math.sin(camYaw);
          const cos = Math.cos(camYaw);
          const nx = mx / Math.max(1, mLen);
          const nz = mz / Math.max(1, mLen);
          const worldX = nx * cos + nz * sin;
          const worldZ = nz * cos - nx * sin;
          vx = worldX * 9.5;
          vz = worldZ * 9.5;
          if (!controlsRef.current.shiftLocked) {
            playerRig.root.rotation.y = Math.atan2(-worldX, -worldZ);
          }
          walkTime += dt * 11;
        } else {
          vx *= 0.72;
          vz *= 0.72;
        }
        if (controlsRef.current.shiftLocked) {
          playerRig.root.rotation.y = camYaw;
        }

        if (controlsRef.current.pendingJump) {
          controlsRef.current.pendingJump = false;
          if (grounded) {
            vy = balloonOn ? 18.5 : 13.8;
            grounded = false;
            audio.playJump(balloonOn);
          }
        }

        vy -= (balloonOn ? 16 : 31) * dt;
        pPos.x += vx * dt;
        pPos.y += vy * dt;
        pPos.z += vz * dt;
        resolveCollisions();

        // Ocean boundary death
        if (pPos.y < -3.5) {
          hurt(100);
        }

        playerRig.root.position.copy(pPos);
        const swing = grounded && mLen > 0.1 ? Math.sin(walkTime) * 0.65 : 0;
        playerRig.leftLeg.rotation.x = swing;
        playerRig.rightLeg.rotation.x = -swing;
        playerRig.leftArm.rotation.x = -swing * 0.8;
        playerRig.rightArm.rotation.x = swing * 0.8;

        // Round timers & Active Disasters
        phaseTimer -= dt;
        if (ph === 'warning') {
          if (phaseTimer <= 0) activateDisaster();
        } else if (ph === 'surviving') {
          const dKind = DISASTERS[disasterIdx].kind;
          if (dKind === 'tornado') {
            tornadoX = Math.sin(elapsed * 0.65) * 14;
            tornadoZ = Math.cos(elapsed * 0.5) * 14;
            tornadoGroup.position.set(tornadoX, 0.8, tornadoZ);
            tornadoGroup.rotation.y += dt * 7.5;
            const dist = Math.hypot(pPos.x - tornadoX, pPos.z - tornadoZ);
            if (dist < 4.5) {
              vy = Math.max(vy, 11);
              hurtAccum += dt;
              if (hurtAccum > 0.35) {
                hurtAccum = 0;
                hurt(14);
              }
            }
          } else if (dKind === 'tsunami') {
            tsunamiZ += 9.2 * dt;
            tsunamiGroup.position.z = tsunamiZ;
            if (Math.abs(pPos.z - tsunamiZ) < 4.5 && pPos.y < 11.5) {
              hurtAccum += dt;
              if (hurtAccum > 0.25) {
                hurtAccum = 0;
                hurt(22);
              }
            }
          } else if (dKind === 'flood') {
            waterLevel = Math.min(8.2, waterLevel + dt * 0.44);
            if (pPos.y < waterLevel - 0.1) {
              hurtAccum += dt;
              if (hurtAccum > 0.4) {
                hurtAccum = 0;
                hurt(12);
              }
            }
          } else if (dKind === 'acid') {
            rainGroup.children.forEach((c) => {
              c.position.y -= dt * 22;
              if (c.position.y < 0.5) c.position.y = 16;
            });
            if (!isUnderRoof()) {
              hurtAccum += dt;
              if (hurtAccum > 0.45) {
                hurtAccum = 0;
                hurt(8);
              }
            }
          } else if (dKind === 'meteors') {
            meteorSpawnCd -= dt;
            if (meteorSpawnCd <= 0) {
              meteorSpawnCd = 0.65;
              const mxPos = (Math.random() - 0.5) * 30;
              const mzPos = (Math.random() - 0.5) * 30;
              const mMesh = new THREE.Mesh(meteorGeo, meteorMat);
              mMesh.position.set(mxPos, 28, mzPos);
              const sMesh = new THREE.Mesh(shadowGeo, shadowMat);
              sMesh.rotation.x = -Math.PI * 0.5;
              sMesh.position.set(mxPos, 1.9, mzPos);
              scene.add(mMesh, sMesh);
              meteors.push({ x: mxPos, y: 28, z: mzPos, vy: -19, mesh: mMesh, shadow: sMesh });
            }
            for (let i = meteors.length - 1; i >= 0; i--) {
              const m = meteors[i];
              m.y += m.vy * dt;
              m.mesh.position.y = m.y;
              if (m.y <= 1.8) {
                if (
                  Math.hypot(pPos.x - m.x, pPos.z - m.z) < 3.6 &&
                  !isUnderRoof() &&
                  pPos.y < 6.5
                ) {
                  hurt(28);
                }
                scene.remove(m.mesh, m.shadow);
                meteors.splice(i, 1);
              }
            }
          }

          if (phaseTimer <= 0 && controlsRef.current.phase === 'surviving') {
            score += 200 + hp;
            apples = Math.min(3, apples + 1);
            if (score > bestScore) {
              bestScore = score;
              writeBestInt(BEST_SCORE_KEY, bestScore);
            }
            if (round > bestRounds) {
              bestRounds = round;
              writeBestInt(BEST_ROUND_KEY, bestRounds);
            }
            audio.playVictory();
            banner = `SURVIVED ROUND ${round}! +1 APPLE`;
            bannerTimer = 2.2;
            startRoundWarning(round + 1);
          }
        }

        // Camera Orbit
        const cx = pPos.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist;
        const cy = pPos.y + 2.2 + Math.sin(camPitch) * camDist;
        const cz = pPos.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist;
        camera.position.set(cx, cy, cz);
        camera.lookAt(pPos.x, pPos.y + 1.6, pPos.z);
      } else {
        camera.position.set(Math.sin(elapsed * 0.28) * 29, 17.5, Math.cos(elapsed * 0.28) * 29);
        camera.lookAt(0, 5.5, 0);
      }

      renderer.render(scene, camera);

      hudTimer += dt;
      if (hudTimer >= 0.08) {
        hudTimer = 0;
        setHud({
          phase: controlsRef.current.phase,
          round,
          hp: Math.round(hp),
          timeLeft: Math.ceil(Math.max(0, phaseTimer)),
          disaster: DISASTERS[disasterIdx],
          score,
          apples,
          balloonOn,
          balloonTimer: Math.ceil(balloonTimer),
          shiftLocked: controlsRef.current.shiftLocked,
          sheltered: isUnderRoof(),
          bestScore,
          bestRounds,
          banner: bannerTimer > 0 ? banner : '',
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
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
      clearMeteors();
      playerRig.dispose();
      texPack.dispose();
      bundle.dispose();
    };
  }, []);

  const triggerStart = useCallback(() => {
    audioRef.current?.unlock();
    controlsRef.current.pendingStart = true;
  }, []);

  const activeDisaster = hud.disaster;

  return (
    <div className="relative w-full h-full bg-[#091522] overflow-hidden select-none flex items-center justify-center">
      <div className="relative w-full h-full max-w-[177.78vh] max-h-[56.25vw] aspect-[16/9] bg-[#0e1726] overflow-hidden border-2 border-sky-400/50 shadow-[0_24px_80px_rgba(0,0,0,0.8)]">
        <div ref={mountRef} className="w-full h-full touch-none" />

        {/* Top HUD */}
        <div className="pointer-events-none absolute top-2.5 inset-x-3 flex items-start justify-between gap-2 z-20">
          <div className="flex flex-wrap items-center gap-2 pointer-events-auto">
            <button
              onClick={onExit}
              className="px-2.5 py-1.5 bg-[#090B0C]/90 hover:bg-[#1E2421] text-white border border-sky-400/50 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Home className="w-3.5 h-3.5 text-sky-300" />
              Hub
            </button>
            <button
              onClick={onToggleMute}
              className="p-1.5 bg-[#090B0C]/90 hover:bg-[#1E2421] text-white border border-sky-400/50 cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-sky-300" />}
            </button>
            <button
              onClick={() => {
                controlsRef.current.shiftLocked = !controlsRef.current.shiftLocked;
              }}
              className="px-2 py-1.5 bg-[#090B0C]/90 text-xs font-mono font-bold text-emerald-300 border border-emerald-400/50 flex items-center gap-1 cursor-pointer"
            >
              {hud.shiftLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
              SHIFT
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

          {hud.phase !== 'title' && (
            <div className="flex items-center gap-3 px-4 py-1.5 bg-[#090B0C]/90 border border-sky-400/55 font-mono text-xs">
              <div>
                <div className="text-[10px] text-sky-300">ROUND</div>
                <div className="text-base font-bold text-white leading-none">{hud.round}</div>
              </div>
              <div className="h-6 w-px bg-sky-400/30" />
              <div>
                <div className="text-[10px] text-amber-300">
                  {hud.phase === 'warning' ? 'INCOMING' : 'SURVIVE'}
                </div>
                <div className="text-base font-bold text-amber-300 leading-none">{hud.timeLeft}s</div>
              </div>
              <div className="h-6 w-px bg-sky-400/30" />
              <div>
                <div className="text-[10px] text-emerald-300">HP</div>
                <div className="text-base font-bold text-emerald-300 leading-none">{hud.hp}</div>
              </div>
              {hud.sheltered && (
                <span className="px-2 py-0.5 bg-emerald-500/20 border border-emerald-400 text-emerald-200 font-bold flex items-center gap-1">
                  <Shield className="w-3.5 h-3.5" /> SHELTER
                </span>
              )}
            </div>
          )}

          <div className="px-3 py-1.5 bg-[#090B0C]/90 border border-sky-400/45 font-mono text-xs text-right">
            <div className="text-[10px] text-sky-300">BEST SURVIVED</div>
            <div className="text-sm font-bold text-white leading-none">{hud.bestRounds} Rnds</div>
          </div>
        </div>

        {/* Weather Advisory Banner */}
        {(hud.phase === 'warning' || hud.phase === 'surviving') && (
          <div className="pointer-events-none absolute top-16 inset-x-0 flex flex-col items-center gap-1.5 z-20 px-4">
            <div
              className="px-4 py-1.5 bg-[#090B0C]/90 border-2 flex items-center gap-2 font-display text-sm sm:text-base font-bold text-white"
              style={{ borderColor: activeDisaster.color }}
            >
              {activeDisaster.kind === 'tornado' && <Wind className="w-4 h-4 text-slate-300" />}
              {activeDisaster.kind === 'tsunami' && <Waves className="w-4 h-4 text-sky-300" />}
              {activeDisaster.kind === 'meteors' && <Flame className="w-4 h-4 text-orange-400" />}
              {activeDisaster.kind === 'acid' && <CloudRain className="w-4 h-4 text-lime-300" />}
              {activeDisaster.kind === 'flood' && <Waves className="w-4 h-4 text-cyan-300" />}
              <span>
                {hud.phase === 'warning' ? `WARNING: ${activeDisaster.name}` : activeDisaster.name}
              </span>
            </div>
            <div className="px-3 py-0.5 bg-black/70 text-[11px] font-mono text-slate-100">
              {hud.banner || activeDisaster.tip}
            </div>
          </div>
        )}

        {/* Item Bar */}
        {(hud.phase === 'warning' || hud.phase === 'surviving') && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3 py-2 bg-[#090B0C]/90 border border-sky-400/45 font-mono text-xs">
            <button
              type="button"
              onClick={() => {
                controlsRef.current.pendingApple = true;
              }}
              className="px-3 py-1.5 border border-rose-400/60 bg-rose-950/60 text-rose-200 flex items-center gap-1.5 cursor-pointer"
            >
              <Apple className="w-3.5 h-3.5" />
              [1] Apple ×{hud.apples}
            </button>
            <button
              type="button"
              onClick={() => {
                controlsRef.current.pendingBalloon = true;
              }}
              className={`px-3 py-1.5 border flex items-center gap-1.5 cursor-pointer ${
                hud.balloonOn
                  ? 'border-emerald-300 bg-emerald-600/35 text-emerald-200'
                  : 'border-emerald-500/50 bg-emerald-950/50 text-emerald-200'
              }`}
            >
              [2] Balloon {hud.balloonOn ? `${hud.balloonTimer}s` : 'Ready'}
            </button>
          </div>
        )}

        {/* Always-Accessible Walk Joystick & Jump Button */}
        {(hud.phase === 'warning' || hud.phase === 'surviving') && showTouchPad && (
          <div className="pointer-events-none absolute inset-0 z-20">
            <div className="pointer-events-auto absolute bottom-14 left-4 sm:bottom-6 sm:left-6">
              <VirtualJoystick
                label="WALK"
                accentColor="#38bdf8"
                size={108}
                onMove={(x, y) => {
                  controlsRef.current.joyX = x;
                  controlsRef.current.joyY = y;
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
              className="pointer-events-auto absolute bottom-16 right-4 sm:bottom-7 sm:right-6 w-18 h-18 rounded-full bg-sky-600/90 hover:bg-sky-500 active:scale-95 border-2 border-sky-200 shadow-[0_6px_20px_rgba(0,0,0,0.45)] flex flex-col items-center justify-center text-white cursor-pointer touch-none"
            >
              <ArrowUp className="w-7 h-7" />
              <span className="text-[9px] font-mono font-bold">JUMP</span>
            </button>
          </div>
        )}

        {/* Title Overlay */}
        {hud.phase === 'title' && (
          <div className="absolute inset-0 z-30 bg-[#091522]/65 flex items-center justify-center p-4">
            <div className="max-w-lg w-full bg-[#0D131F]/95 border-2 border-sky-400/60 p-6 sm:p-7 space-y-4 shadow-2xl">
              <div className="text-xs font-mono font-bold tracking-[0.22em] text-sky-300 uppercase">
                Roblox-Inspired Survival · 3P Island
              </div>
              <h1 className="font-display text-4xl sm:text-5xl font-bold text-white leading-none">
                DISASTER ISLAND
              </h1>
              <p className="text-sm text-slate-200 leading-relaxed">
                Brace for back-to-back natural disasters on a blocky island! Climb the Lighthouse or
                Watchtower ahead of Tsunamis &amp; Flash Floods, shelter inside the Brick House
                during Acid Rain &amp; Meteors, and dodge Twisters.
              </p>
              <div className="grid grid-cols-3 gap-2 font-mono text-[11px] bg-black/55 p-3 border border-sky-400/30 text-sky-100">
                <div><span className="text-sky-300 font-bold">WASD / STICK</span> Walk</div>
                <div><span className="text-sky-300 font-bold">SPACE</span> Jump</div>
                <div><span className="text-sky-300 font-bold">DRAG</span> Orbit Cam</div>
                <div><span className="text-sky-300 font-bold">SHIFT</span> Shift-Lock</div>
                <div><span className="text-sky-300 font-bold">1</span> Red Apple</div>
                <div><span className="text-sky-300 font-bold">2</span> Green Balloon</div>
              </div>
              <button
                type="button"
                onClick={triggerStart}
                className="w-full py-3.5 bg-sky-500 hover:bg-sky-400 text-zinc-950 border-2 border-sky-200 font-display text-xl font-bold tracking-wider uppercase flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" />
                Deploy to Island
              </button>
            </div>
          </div>
        )}

        {/* Loss Overlay */}
        {hud.phase === 'lost' && (
          <div className="absolute inset-0 z-30 bg-[#091522]/85 flex items-center justify-center p-4">
            <div className="max-w-md w-full bg-[#0D131F] border-2 border-rose-400/65 p-6 text-center space-y-4">
              <Sparkles className="w-10 h-10 mx-auto text-rose-400" />
              <h2 className="font-display text-4xl font-bold text-white">WIPED OUT!</h2>
              <p className="text-xs font-mono text-slate-200">
                Survived {hud.round - 1} Disasters · Score: {hud.score} · Best: {hud.bestScore}
              </p>
              <div className="flex items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={triggerStart}
                  className="px-5 py-2.5 bg-sky-500 hover:bg-sky-400 text-zinc-950 font-display font-bold flex items-center gap-2 cursor-pointer"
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
