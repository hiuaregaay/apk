import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  EyeOff,
  Flashlight,
  Heart,
  Home,
  KeyRound,
  Play,
  RotateCcw,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import * as THREE from 'three';
import {
  createFastRenderer,
  readBestInt,
  SoloGameAudio,
  writeBestInt,
} from '../robloxShared';
import { acquireRobloxTextures } from '../robloxTextures';
import { VirtualJoystick } from '../components/VirtualJoystick';

interface HotelDoorsStageProps {
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
}

type HotelPhase = 'title' | 'playing' | 'won' | 'lost';

interface RoomDef {
  num: number;
  zStart: number;
  zEnd: number;
  width: number;
  isDark: boolean;
  locked: boolean;
  hasKey: boolean;
  keyCollected: boolean;
  keyPos: THREE.Vector3;
  keyMesh?: THREE.Mesh;
  dupeSide: -1 | 0 | 1; // -1 left dupe, 1 right dupe, 0 straight single door
  doorPos: THREE.Vector3;
  dupePos?: THREE.Vector3;
  opened: boolean;
  doorMesh: THREE.Mesh;
  dupeMesh?: THREE.Mesh;
  wardrobes: { pos: THREE.Vector3; facing: number; mesh: THREE.Group }[];
  coins: { pos: THREE.Vector3; collected: boolean; mesh: THREE.Mesh }[];
  sconces: THREE.Mesh[];
  group: THREE.Group;
}

const BEST_SCORE_KEY = 'clashpop_hotel_doors_best_score';
const BEST_DOOR_KEY = 'clashpop_hotel_doors_best_wave';
const GOAL_DOOR = 50;

function makeDoorNumberTexture(label: string, brassTint = '#d9a441'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#241710';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = brassTint;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 240, 112);
  ctx.fillStyle = '#fef3c7';
  ctx.font = 'bold 58px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const HotelDoorsStage: React.FC<HotelDoorsStageProps> = ({
  muted,
  onToggleMute,
  onExit,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<SoloGameAudio | null>(null);
  if (!audioRef.current) audioRef.current = new SoloGameAudio();

  const [hud, setHud] = useState(() => ({
    phase: 'title' as HotelPhase,
    doorNum: 1,
    hp: 100,
    gold: 0,
    hasKey: false,
    hiding: false,
    hideStrain: 0,
    flashlightOn: true,
    battery: 100,
    vitamins: 1,
    bandages: 1,
    lockpicks: 1,
    speedTimer: 0,
    blitzAlert: '',
    whisperActive: false,
    gazeAlert: false,
    interactHint: '',
    banner: '',
    bestScore: readBestInt(BEST_SCORE_KEY),
    bestDoor: readBestInt(BEST_DOOR_KEY),
    deathCause: '',
  }));
  const [showTouchPad, setShowTouchPad] = useState<boolean>(true);

  const controlsRef = useRef({
    phase: 'title' as HotelPhase,
    pointerLocked: false,
    keys: new Set<string>(),
    pendingStart: false,
    pendingEndless: false,
    pendingInteract: false,
    pendingFlashlight: false,
    pendingVitamin: false,
    pendingBandage: false,
    pendingLockpick: false,
    joyX: 0,
    joyY: 0,
    lookDeltaX: 0,
    lookDeltaY: 0,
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
    scene.background = new THREE.Color(0x0f0908);
    scene.fog = new THREE.FogExp2(0x140b09, 0.042);

    const camera = new THREE.PerspectiveCamera(
      72,
      (mount.clientWidth || 1280) / (mount.clientHeight || 720),
      0.1,
      95,
    );

    // Fast warm hotel lighting (NO expensive per-fragment SpotLight!)
    const hemi = new THREE.HemisphereLight(0xffdfb0, 0x2c1812, 0.85);
    scene.add(hemi);
    const dir = new THREE.DirectionalLight(0xffd2a0, 0.78);
    dir.position.set(4, 10, 5);
    scene.add(dir);

    // Lightweight translucent camera-mounted flashlight beam (zero shader cost!)
    const beamCone = new THREE.Mesh(
      new THREE.ConeGeometry(1.55, 7.5, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xfff3c4,
        transparent: true,
        opacity: 0.09,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    beamCone.rotation.x = Math.PI * 0.5;
    beamCone.position.set(0.28, -0.22, -4.1);
    camera.add(beamCone);
    scene.add(camera);

    // Reusable zero-GC scratch vectors
    const _toTarget = new THREE.Vector3();
    const _camDir = new THREE.Vector3();

    // Shared textured materials (Victorian wallpaper, royal carpet, oak wood, portraits)
    const wallMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: texPack.wallpaper });
    const wainscotMat = new THREE.MeshLambertMaterial({ color: 0x3b2011, map: texPack.wood });
    const floorMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: texPack.carpet });
    const ceilingMat = new THREE.MeshLambertMaterial({ color: 0x291813, map: texPack.wood });
    const woodMat = new THREE.MeshLambertMaterial({ color: 0xa46a3e, map: texPack.wood });
    const darkWoodMat = new THREE.MeshLambertMaterial({ color: 0x4c2915, map: texPack.wood });
    const brassMat = new THREE.MeshLambertMaterial({ color: 0xeab308 });
    const sconceGlowMat = new THREE.MeshBasicMaterial({ color: 0xffd17a });
    const coinMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const portraitMatA = new THREE.MeshBasicMaterial({ map: texPack.portraitA });
    const portraitMatB = new THREE.MeshBasicMaterial({ map: texPack.portraitB });

    // Blitz Monster mesh (shadowy swirling dark face rushing through corridor)
    const blitzGroup = new THREE.Group();
    const blitzBody = new THREE.Mesh(
      new THREE.SphereGeometry(1.55, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0x09090b }),
    );
    const blitzAura = new THREE.Mesh(
      new THREE.SphereGeometry(2.05, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xef4444, wireframe: true }),
    );
    const blitzEyeL = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.56, 0.2),
      new THREE.MeshBasicMaterial({ color: 0xfef08a }),
    );
    blitzEyeL.position.set(-0.48, 0.25, 1.42);
    const blitzEyeR = blitzEyeL.clone();
    blitzEyeR.position.x = 0.48;
    const blitzMouth = new THREE.Mesh(
      new THREE.BoxGeometry(1.05, 0.55, 0.2),
      new THREE.MeshBasicMaterial({ color: 0xfef2f2 }),
    );
    blitzMouth.position.set(0, -0.42, 1.42);
    blitzGroup.add(blitzBody, blitzAura, blitzEyeL, blitzEyeR, blitzMouth);
    blitzGroup.visible = false;
    scene.add(blitzGroup);

    // Gaze Entity (floating violet eye orb in corridor)
    const gazeGroup = new THREE.Group();
    const gazeCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0x6d28d9 }),
    );
    const gazeIris = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xc084fc }),
    );
    gazeIris.position.z = 0.72;
    const gazePupil = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0x09090b }),
    );
    gazePupil.position.z = 1.0;
    gazeGroup.add(gazeCore, gazeIris, gazePupil);
    gazeGroup.visible = false;
    scene.add(gazeGroup);

    // Whisper Entity (small tentacle-orb ambush in dark rooms)
    const whisperGroup = new THREE.Group();
    const wCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0x111827 }),
    );
    const wEyeL = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.16, 0.1),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    wEyeL.position.set(-0.18, 0.1, 0.52);
    const wEyeR = wEyeL.clone();
    wEyeR.position.x = 0.18;
    const wSmile = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.1, 0.1),
      new THREE.MeshBasicMaterial({ color: 0xf8fafc }),
    );
    wSmile.position.set(0, -0.15, 0.52);
    whisperGroup.add(wCore, wEyeL, wEyeR, wSmile);
    whisperGroup.visible = false;
    scene.add(whisperGroup);

    // Game State
    const rooms: RoomDef[] = [];
    let currentDoor = 1;
    let endlessGoal = GOAL_DOOR;
    let hp = 100;
    let gold = 0;
    let hasKey = false;
    let hiding = false;
    let hidePos = new THREE.Vector3();
    let preHidePos = new THREE.Vector3();
    let hideStrain = 0;
    let flashlightOn = true;
    let battery = 100;
    let vitamins = 1;
    let bandages = 1;
    let lockpicks = 1;
    let speedTimer = 0;
    let bestScore = readBestInt(BEST_SCORE_KEY);
    let bestDoor = readBestInt(BEST_DOOR_KEY);
    let banner = '';
    let bannerTimer = 0;
    let deathCause = '';

    // Player physics
    const playerPos = new THREE.Vector3(0, 1.75, -2.5);
    let yaw = 0;
    let pitch = 0;
    let bobPhase = 0;

    // Entity states
    let blitzState: 'idle' | 'flicker' | 'rushing' = 'idle';
    let blitzTimer = 0;
    let blitzZ = 0;
    let blitzCooldown = 14;

    let gazeActive = false;
    let gazeDoorNum = 0;
    let gazeHurtAccum = 0;

    let whisperActive = false;
    let whisperTimer = 0;
    let whisperLookedTime = 0;
    let whisperCooldown = 16;

    const disposeRoom = (r: RoomDef) => {
      r.group.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          const m = o as THREE.Mesh;
          m.geometry?.dispose();
          if (m.userData.disposeMat) {
            const mt = m.material as THREE.MeshBasicMaterial;
            mt.map?.dispose();
            mt.dispose();
          }
        }
      });
      scene.remove(r.group);
    };

    const clearRooms = () => {
      for (const r of rooms) disposeRoom(r);
      rooms.length = 0;
    };

    const spawnRoom = (num: number, zStart: number): RoomDef => {
      const length = num % 5 === 0 ? 18 : 14;
      const width = num % 3 === 0 ? 9.5 : 7.2;
      const height = 4.6;
      const zEnd = zStart - length;
      const group = new THREE.Group();

      const isDark = num >= 4 && num % 5 === 3;
      const locked = num >= 3 && (num % 4 === 2 || (num > 10 && Math.random() < 0.25));
      const hasDupe = num >= 5 && !locked && num % 3 === 1;
      const dupeSide: -1 | 0 | 1 = hasDupe ? (Math.random() < 0.5 ? -1 : 1) : 0;

      // Floor + runner carpet
      const floor = new THREE.Mesh(new THREE.BoxGeometry(width, 0.3, length), floorMat);
      floor.position.set(0, -0.15, zStart - length * 0.5);
      group.add(floor);

      const ceiling = new THREE.Mesh(new THREE.BoxGeometry(width, 0.3, length), ceilingMat);
      ceiling.position.set(0, height + 0.15, zStart - length * 0.5);
      group.add(ceiling);

      // Left & Right walls + wainscot trim
      for (const s of [-1, 1]) {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(0.4, height, length), wallMat);
        wall.position.set(s * (width * 0.5 + 0.2), height * 0.5, zStart - length * 0.5);
        group.add(wall);
        const trim = new THREE.Mesh(new THREE.BoxGeometry(0.44, 1.15, length), wainscotMat);
        trim.position.set(s * (width * 0.5 + 0.2), 0.57, zStart - length * 0.5);
        group.add(trim);
      }

      // End wall with doorway(s)
      const endWall = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.45), wallMat);
      endWall.position.set(0, height * 0.5, zEnd);
      group.add(endWall);

      const makeDoorUnit = (xPos: number, label: string, isLocked: boolean) => {
        const dGroup = new THREE.Group();
        dGroup.position.set(xPos, 0, zEnd + 0.26);
        const frame = new THREE.Mesh(new THREE.BoxGeometry(2.35, 3.45, 0.22), darkWoodMat);
        frame.position.y = 1.72;
        const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(2.0, 3.2, 0.18), woodMat);
        doorLeaf.position.set(0, 1.6, 0.04);
        const plateMat = new THREE.MeshBasicMaterial({
          map: makeDoorNumberTexture(label, isLocked ? '#f87171' : '#eab308'),
        });
        const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.44), plateMat);
        plate.position.set(0, 2.28, 0.15);
        plate.userData.disposeMat = true;
        const transom = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.36, 0.12), brassMat);
        transom.position.set(0, 3.24, 0.08);
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), brassMat);
        knob.position.set(0.76, 1.48, 0.18);
        dGroup.add(frame, doorLeaf, plate, transom, knob);
        if (isLocked) {
          const padlock = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.14), brassMat);
          padlock.position.set(0, 1.48, 0.2);
          dGroup.add(padlock);
        }
        group.add(dGroup);
        return doorLeaf;
      };

      const labelStr = String(num).padStart(3, '0');
      let doorX = 0;
      let dupeX = 0;
      if (dupeSide !== 0) {
        doorX = dupeSide === -1 ? 1.85 : -1.85;
        dupeX = dupeSide === -1 ? -1.85 : 1.85;
      }
      const doorMesh = makeDoorUnit(doorX, labelStr, locked);
      const doorPos = new THREE.Vector3(doorX, 1.5, zEnd + 0.5);

      let dupeMesh: THREE.Mesh | undefined;
      let dupePos: THREE.Vector3 | undefined;
      if (dupeSide !== 0) {
        const fakeNum = Math.random() < 0.5 ? num + 1 : Math.max(1, num - 1);
        dupeMesh = makeDoorUnit(dupeX, String(fakeNum).padStart(3, '0'), false);
        dupePos = new THREE.Vector3(dupeX, 1.5, zEnd + 0.5);
      }

      // Wardrobes (1-2 per room, essential for Blitz)
      const wardrobes: { pos: THREE.Vector3; facing: number; mesh: THREE.Group }[] = [];
      const wCount = num % 2 === 0 ? 2 : 1;
      for (let wi = 0; wi < wCount; wi++) {
        const side = wi === 0 ? -1 : 1;
        const wz = zStart - 3.6 - wi * 5.2;
        const wx = side * (width * 0.5 - 0.68);
        const wGrp = new THREE.Group();
        wGrp.position.set(wx, 0, wz);
        const cab = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.95, 1.65), darkWoodMat);
        cab.position.y = 1.48;
        const cornice = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.22, 1.82), woodMat);
        cornice.position.y = 3.02;
        const slit = new THREE.Mesh(
          new THREE.BoxGeometry(0.06, 2.55, 0.08),
          new THREE.MeshBasicMaterial({ color: 0x09090b }),
        );
        slit.position.set(-side * 0.57, 1.45, 0);
        const handleA = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.06), brassMat);
        handleA.position.set(-side * 0.6, 1.45, 0.14);
        const handleB = handleA.clone();
        handleB.position.z = -0.14;
        wGrp.add(cab, cornice, slit, handleA, handleB);
        group.add(wGrp);
        wardrobes.push({ pos: new THREE.Vector3(wx, 1.4, wz), facing: -side, mesh: wGrp });
      }

      // Ceiling beams + hanging brass chandelier
      for (let bi = 0; bi < 3; bi++) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(width, 0.28, 0.36), darkWoodMat);
        beam.position.set(0, height - 0.12, zStart - (length / 4) * (bi + 1));
        group.add(beam);
      }
      const chanZ = zStart - length * 0.5;
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 6), brassMat);
      rod.position.set(0, height - 0.48, chanZ);
      const chanRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.06, 6, 14), brassMat);
      chanRing.rotation.x = Math.PI * 0.5;
      chanRing.position.set(0, height - 0.92, chanZ);
      group.add(rod, chanRing);
      if (!isDark) {
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), sconceGlowMat);
        bulb.position.set(0, height - 0.85, chanZ);
        group.add(bulb);
      }

      // Framed Victorian Wall Portraits
      for (const s of [-1, 1]) {
        const pt = new THREE.Mesh(
          new THREE.PlaneGeometry(0.92, 1.18),
          (num + (s > 0 ? 1 : 0)) % 2 === 0 ? portraitMatA : portraitMatB,
        );
        pt.position.set(s * (width * 0.5 - 0.03), 2.35, zStart - length * 0.3);
        pt.rotation.y = s > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
        group.add(pt);
      }

      // Side table + brass desk lamp + Optional Brass Key
      const tableSide = width > 7.5 ? 1 : -1;
      const tz = zStart - length * 0.58;
      const tx = tableSide * (width * 0.5 - 0.85);
      const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.14, 1.9), woodMat);
      tableTop.position.set(tx, 0.92, tz);
      const tableBase = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.88, 1.65), darkWoodMat);
      tableBase.position.set(tx, 0.44, tz);
      const lampStand = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 0.36, 6), brassMat);
      lampStand.position.set(tx, 1.16, tz - 0.55);
      const lampShade = new THREE.Mesh(
        new THREE.ConeGeometry(0.24, 0.22, 8),
        isDark ? darkWoodMat : sconceGlowMat,
      );
      lampShade.position.set(tx, 1.38, tz - 0.55);
      group.add(tableTop, tableBase, lampStand, lampShade);

      let keyMesh: THREE.Mesh | undefined;
      const keyPos = new THREE.Vector3(tx, 1.12, tz + 0.25);
      if (locked) {
        keyMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.55), brassMat);
        keyMesh.position.copy(keyPos);
        group.add(keyMesh);
      }

      // Ornate Wall Sconces
      const sconces: THREE.Mesh[] = [];
      for (const s of [-1, 1]) {
        const sc = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.34, 0.18),
          isDark ? darkWoodMat : sconceGlowMat,
        );
        sc.position.set(s * (width * 0.5 - 0.12), 2.8, zStart - length * 0.62);
        group.add(sc);
        sconces.push(sc);
      }

      // Gold Coins on carpet / table
      const coins: { pos: THREE.Vector3; collected: boolean; mesh: THREE.Mesh }[] = [];
      const cCount = 2 + (num % 2);
      for (let ci = 0; ci < cCount; ci++) {
        const cx = (Math.random() - 0.5) * (width * 0.55);
        const cz = zStart - 2.4 - ci * ((length - 4.5) / cCount);
        const cm = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 10), coinMat);
        cm.rotation.x = Math.PI * 0.5;
        cm.position.set(cx, 0.85, cz);
        group.add(cm);
        coins.push({ pos: new THREE.Vector3(cx, 0.85, cz), collected: false, mesh: cm });
      }

      scene.add(group);
      return {
        num,
        zStart,
        zEnd,
        width,
        isDark,
        locked,
        hasKey: locked,
        keyCollected: false,
        keyPos,
        keyMesh,
        dupeSide,
        doorPos,
        dupePos,
        opened: false,
        doorMesh,
        dupeMesh,
        wardrobes,
        coins,
        sconces,
        group,
      };
    };

    const startRun = (goal = GOAL_DOOR) => {
      clearRooms();
      endlessGoal = goal;
      currentDoor = 1;
      hp = 100;
      gold = 0;
      hasKey = false;
      hiding = false;
      hideStrain = 0;
      flashlightOn = true;
      battery = 100;
      vitamins = 1;
      bandages = 1;
      lockpicks = 1;
      speedTimer = 0;
      deathCause = '';

      blitzState = 'idle';
      blitzTimer = 0;
      blitzCooldown = 12;
      blitzGroup.visible = false;

      gazeActive = false;
      gazeGroup.visible = false;

      whisperActive = false;
      whisperGroup.visible = false;
      whisperCooldown = 14;

      // Spawn Room 1 and Room 2 ahead
      const r1 = spawnRoom(1, 0);
      const r2 = spawnRoom(2, r1.zEnd);
      rooms.push(r1, r2);

      playerPos.set(0, 1.75, -1.8);
      yaw = 0;
      pitch = 0;
      banner = `DOOR 001 — REACH DOOR ${String(goal).padStart(3, '0')}`;
      bannerTimer = 2.6;
      controlsRef.current.phase = 'playing';
    };

    const advanceToNextDoor = (room: RoomDef) => {
      room.opened = true;
      room.doorMesh.rotation.y = Math.PI * 0.48;
      room.doorMesh.position.x -= 0.7;
      room.doorMesh.position.z -= 0.7;
      audio.playDoorOpen();

      // Dismiss Gaze when entering a new room
      gazeActive = false;
      gazeGroup.visible = false;

      currentDoor = room.num + 1;
      hasKey = false;
      gold += 5;

      const scoreNow = (currentDoor - 1) * 100 + gold * 5;
      if (scoreNow > bestScore) {
        bestScore = scoreNow;
        writeBestInt(BEST_SCORE_KEY, bestScore);
      }
      if (currentDoor > bestDoor) {
        bestDoor = currentDoor;
        writeBestInt(BEST_DOOR_KEY, bestDoor);
      }

      if (room.num >= endlessGoal) {
        controlsRef.current.phase = 'won';
        audio.playVictory();
        banner = `ESCAPED DOOR ${String(endlessGoal).padStart(3, '0')}!`;
        bannerTimer = 4;
        return;
      }

      // Ensure 2 rooms ahead exist and clean older rooms behind
      const last = rooms[rooms.length - 1];
      if (last.num < currentDoor + 1) {
        const nextNum = last.num + 1;
        const nextRoom = spawnRoom(nextNum, last.zEnd);
        rooms.push(nextRoom);
      }
      while (rooms.length > 4) {
        const old = rooms.shift()!;
        disposeRoom(old);
      }

      const enteredRoom = rooms.find((r) => r.num === currentDoor);
      if (enteredRoom) {
        if (enteredRoom.isDark) {
          banner = `DOOR ${String(currentDoor).padStart(3, '0')} — DARK ROOM! USE FLASHLIGHT`;
          bannerTimer = 2.2;
          whisperCooldown = Math.min(whisperCooldown, 4.5);
        } else if (enteredRoom.locked) {
          banner = `DOOR ${String(currentDoor).padStart(3, '0')} — LOCKED! FIND BRASS KEY`;
          bannerTimer = 2.2;
        }
        // Chance to spawn Gaze in non-dark, non-blitz rooms after door 6
        if (
          currentDoor >= 6 &&
          !enteredRoom.isDark &&
          blitzState === 'idle' &&
          Math.random() < 0.22
        ) {
          gazeActive = true;
          gazeDoorNum = currentDoor;
          gazeGroup.position.set(
            (Math.random() - 0.5) * 2.5,
            2.1,
            (enteredRoom.zStart + enteredRoom.zEnd) * 0.5,
          );
          gazeGroup.visible = true;
          audio.playWarning();
          banner = 'GAZE APPEARED — LOOK AWAY!';
          bannerTimer = 2.4;
        }
      }
    };

    const hurtPlayer = (dmg: number, cause: string) => {
      hp = Math.max(0, hp - dmg);
      audio.playHurt();
      if (hp <= 0) {
        deathCause = cause;
        controlsRef.current.phase = 'lost';
      }
    };

    const tryInteract = () => {
      if (controlsRef.current.phase !== 'playing') return;
      if (hiding) {
        hiding = false;
        hideStrain = 0;
        playerPos.copy(preHidePos);
        audio.playDoorOpen();
        return;
      }
      const room = rooms.find(
        (r) => playerPos.z <= r.zStart + 0.8 && playerPos.z >= r.zEnd - 0.8,
      );
      if (!room) return;

      // Key pickup
      if (room.hasKey && !room.keyCollected && playerPos.distanceTo(room.keyPos) < 2.6) {
        room.keyCollected = true;
        if (room.keyMesh) room.keyMesh.visible = false;
        hasKey = true;
        audio.playCoin();
        banner = 'BRASS KEY PICKED UP';
        bannerTimer = 1.6;
        return;
      }

      // Wardrobe hide
      for (const w of room.wardrobes) {
        if (Math.hypot(playerPos.x - w.pos.x, playerPos.z - w.pos.z) < 2.35) {
          preHidePos.copy(playerPos);
          hidePos.set(w.pos.x, 1.65, w.pos.z);
          hiding = true;
          hideStrain = 0;
          audio.playDoorOpen();
          return;
        }
      }

      // Real Door
      if (!room.opened && Math.hypot(playerPos.x - room.doorPos.x, playerPos.z - room.doorPos.z) < 2.8) {
        if (room.locked && !hasKey) {
          banner = 'LOCKED! FIND KEY OR USE LOCKPICK [3]';
          bannerTimer = 1.8;
          return;
        }
        advanceToNextDoor(room);
        return;
      }

      // Dupe Door trap!
      if (
        room.dupePos &&
        Math.hypot(playerPos.x - room.dupePos.x, playerPos.z - room.dupePos.z) < 2.7
      ) {
        hurtPlayer(35, 'Tricked by a Dupe Door');
        banner = 'WRONG DOOR NUMBER! (-35 HP)';
        bannerTimer = 2.0;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      audio.unlock();
      controlsRef.current.keys.add(e.code);
      if (e.code === 'KeyE') controlsRef.current.pendingInteract = true;
      if (e.code === 'KeyF') controlsRef.current.pendingFlashlight = true;
      if (e.code === 'Digit1') controlsRef.current.pendingVitamin = true;
      if (e.code === 'Digit2') controlsRef.current.pendingBandage = true;
      if (e.code === 'Digit3') controlsRef.current.pendingLockpick = true;
    };
    const onKeyUp = (e: KeyboardEvent) => controlsRef.current.keys.delete(e.code);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let draggingLook = false;
    let lastPX = 0;
    let lastPY = 0;
    const dom = renderer.domElement;

    const onPointerDown = (e: PointerEvent) => {
      audio.unlock();
      if (controlsRef.current.phase !== 'playing') return;
      if (e.pointerType === 'mouse' && document.pointerLockElement !== dom) {
        dom.requestPointerLock?.();
      }
      draggingLook = true;
      lastPX = e.clientX;
      lastPY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (document.pointerLockElement === dom) {
        yaw -= e.movementX * 0.0028;
        pitch = Math.max(-1.05, Math.min(1.05, pitch - e.movementY * 0.0025));
      } else if (draggingLook) {
        yaw -= (e.clientX - lastPX) * 0.0045;
        pitch = Math.max(-1.05, Math.min(1.05, pitch - (e.clientY - lastPY) * 0.0038));
        lastPX = e.clientX;
        lastPY = e.clientY;
      }
    };
    const onPointerUp = () => {
      draggingLook = false;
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
    window.addEventListener('resize', onResize);

    // Initialize title preview hallway
    const titleRoom = spawnRoom(1, 0);
    rooms.push(titleRoom);
    camera.position.set(0, 2.0, -2.5);
    camera.lookAt(0, 1.8, -14);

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

      if (controlsRef.current.pendingStart) {
        controlsRef.current.pendingStart = false;
        startRun(GOAL_DOOR);
      }
      if (controlsRef.current.pendingEndless) {
        controlsRef.current.pendingEndless = false;
        startRun(100);
      }

      if (controlsRef.current.phase === 'playing') {
        if (controlsRef.current.pendingInteract) {
          controlsRef.current.pendingInteract = false;
          tryInteract();
        }
        if (controlsRef.current.pendingFlashlight) {
          controlsRef.current.pendingFlashlight = false;
          flashlightOn = !flashlightOn;
          audio.playDoorOpen();
        }
        if (controlsRef.current.pendingVitamin) {
          controlsRef.current.pendingVitamin = false;
          if (vitamins > 0) {
            vitamins -= 1;
            speedTimer = 9;
            hp = Math.min(100, hp + 10);
            audio.playCoin();
            banner = 'VITAMINS! SPEED BOOST +10 HP';
            bannerTimer = 1.6;
          }
        }
        if (controlsRef.current.pendingBandage) {
          controlsRef.current.pendingBandage = false;
          if (bandages > 0 && hp < 100) {
            bandages -= 1;
            hp = Math.min(100, hp + 35);
            audio.playCoin();
            banner = 'BANDAGE APPLIED (+35 HP)';
            bannerTimer = 1.6;
          }
        }
        if (controlsRef.current.pendingLockpick) {
          controlsRef.current.pendingLockpick = false;
          const room = rooms.find(
            (r) => playerPos.z <= r.zStart + 0.8 && playerPos.z >= r.zEnd - 0.8,
          );
          if (lockpicks > 0 && room && room.locked && !hasKey) {
            lockpicks -= 1;
            hasKey = true;
            audio.playCoin();
            banner = 'LOCKPICKED DOOR!';
            bannerTimer = 1.6;
          }
        }

        yaw -= controlsRef.current.lookDeltaX * 0.004;
        pitch = Math.max(-1.05, Math.min(1.05, pitch - controlsRef.current.lookDeltaY * 0.0035));
        controlsRef.current.lookDeltaX = 0;
        controlsRef.current.lookDeltaY = 0;

        if (speedTimer > 0) speedTimer = Math.max(0, speedTimer - dt);
        if (bannerTimer > 0) bannerTimer = Math.max(0, bannerTimer - dt);

        // Flashlight battery
        if (flashlightOn && battery > 0) {
          battery = Math.max(0, battery - dt * 1.45);
          if (battery === 0) flashlightOn = false;
        }
        const activeRoom = rooms.find(
          (r) => playerPos.z <= r.zStart + 0.8 && playerPos.z >= r.zEnd - 0.8,
        );
        const darkNow = Boolean(activeRoom?.isDark);
        const beamOn = flashlightOn && battery > 0;
        beamCone.visible = beamOn;
        hemi.intensity =
          blitzState === 'flicker' && Math.sin(elapsed * 42) > 0
            ? 0.1
            : darkNow
              ? beamOn
                ? 0.48
                : 0.14
              : beamOn
                ? 1.05
                : 0.72;
        dir.intensity =
          blitzState === 'flicker' && Math.sin(elapsed * 42) > 0
            ? 0.12
            : darkNow
              ? beamOn
                ? 0.55
                : 0.1
              : 0.85;

        // Movement or hiding
        if (hiding) {
          camera.position.copy(hidePos);
          hideStrain += dt;
          if (hideStrain > 7.2) {
            hiding = false;
            hideStrain = 0;
            playerPos.copy(preHidePos);
            hurtPlayer(25, 'Pushed out by Hide after hiding too long');
            banner = 'GET OUT! (-25 HP)';
            bannerTimer = 1.8;
          }
        } else {
          const keys = controlsRef.current.keys;
          let mz = 0;
          let mx = 0;
          if (keys.has('KeyW') || keys.has('ArrowUp')) mz -= 1;
          if (keys.has('KeyS') || keys.has('ArrowDown')) mz += 1;
          if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
          if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
          mx += controlsRef.current.joyX;
          mz += controlsRef.current.joyY;
          const mLen = Math.hypot(mx, mz);
          if (mLen > 0.05) {
            const spd = (speedTimer > 0 ? 10.6 : 6.4) * dt;
            const nx = mx / Math.max(1, mLen);
            const nz = mz / Math.max(1, mLen);
            const sin = Math.sin(yaw);
            const cos = Math.cos(yaw);
            playerPos.x += (nx * cos + nz * sin) * spd;
            playerPos.z += (nz * cos - nx * sin) * spd;
            bobPhase += dt * 11;
          }

          // Clamp inside corridor bounds
          const halfW = (activeRoom ? activeRoom.width : 7.2) * 0.5 - 0.65;
          playerPos.x = Math.max(-halfW, Math.min(halfW, playerPos.x));
          const maxZ = rooms[0].zStart - 0.7;
          const minZ = activeRoom && !activeRoom.opened ? activeRoom.zEnd + 0.85 : -9999;
          playerPos.z = Math.max(minZ, Math.min(maxZ, playerPos.z));

          // Auto-collect coins & key proximity
          if (activeRoom) {
            for (const c of activeRoom.coins) {
              if (!c.collected) {
                c.mesh.rotation.z += dt * 3;
                if (Math.hypot(playerPos.x - c.pos.x, playerPos.z - c.pos.z) < 1.35) {
                  c.collected = true;
                  c.mesh.visible = false;
                  gold += 5;
                  battery = Math.min(100, battery + 8);
                  audio.playCoin();
                }
              }
            }
          }

          camera.position.set(
            playerPos.x,
            playerPos.y + Math.sin(bobPhase) * (mLen > 0.08 ? 0.065 : 0),
            playerPos.z,
          );
        }

        camera.rotation.order = 'YXZ';
        camera.rotation.y = yaw;
        camera.rotation.x = pitch;

        // ===== BLITZ ENTITY LOOP =====
        if (currentDoor >= 3 && blitzState === 'idle') {
          blitzCooldown -= dt;
          if (blitzCooldown <= 0) {
            blitzState = 'flicker';
            blitzTimer = 3.2;
            audio.playFlickerAlert();
            banner = 'LIGHTS FLICKERING! HIDE IN A WARDROBE [E]!';
            bannerTimer = 3.0;
          }
        } else if (blitzState === 'flicker') {
          blitzTimer -= dt;
          if (blitzTimer <= 0) {
            blitzState = 'rushing';
            blitzZ = playerPos.z + 42;
            blitzGroup.visible = true;
          }
        } else if (blitzState === 'rushing') {
          blitzZ -= 36 * dt;
          blitzGroup.position.set(0, 2.0, blitzZ);
          blitzAura.rotation.y += dt * 9;
          if (!hiding && Math.abs(blitzZ - playerPos.z) < 2.2) {
            hurtPlayer(85, 'Ambush by Blitz — hide in a Wardrobe when lights flicker');
            banner = 'BLITZ HIT YOU! (-85 HP)';
            bannerTimer = 2.2;
          }
          if (blitzZ < playerPos.z - 34) {
            blitzState = 'idle';
            blitzGroup.visible = false;
            blitzCooldown = 14 + Math.random() * 11;
          }
        }

        // ===== GAZE ENTITY LOOP =====
        if (gazeActive && gazeDoorNum === currentDoor) {
          gazeGroup.rotation.y += dt * 1.8;
          gazeGroup.lookAt(camera.position);
          _toTarget.copy(gazeGroup.position).sub(camera.position).normalize();
          _camDir.set(0, 0, -1).applyQuaternion(camera.quaternion);
          const lookingAtGaze = _camDir.dot(_toTarget) > 0.62;
          if (lookingAtGaze && !hiding) {
            gazeHurtAccum += dt;
            if (gazeHurtAccum >= 0.35) {
              gazeHurtAccum = 0;
              hurtPlayer(9, 'Stared into Gaze — look at the floor or walls while passing');
            }
          }
        }

        // ===== WHISPER ENTITY LOOP =====
        if (currentDoor >= 4 && !whisperActive && !hiding) {
          whisperCooldown -= dt * (activeRoom?.isDark ? 1.8 : 0.7);
          if (whisperCooldown <= 0) {
            whisperActive = true;
            whisperTimer = 3.2;
            whisperLookedTime = 0;
            // Spawn behind / beside player camera
            const sideAngle = yaw + Math.PI + (Math.random() - 0.5) * 1.2;
            whisperGroup.position.set(
              playerPos.x - Math.sin(sideAngle) * 2.4,
              1.9,
              playerPos.z - Math.cos(sideAngle) * 2.4,
            );
            whisperGroup.lookAt(camera.position);
            whisperGroup.visible = true;
            audio.playPsst();
          }
        } else if (whisperActive) {
          whisperGroup.lookAt(camera.position);
          _toTarget.copy(whisperGroup.position).sub(camera.position).normalize();
          _camDir.set(0, 0, -1).applyQuaternion(camera.quaternion);
          if (_camDir.dot(_toTarget) > 0.78) {
            whisperLookedTime += dt;
            if (whisperLookedTime > 0.22) {
              whisperActive = false;
              whisperGroup.visible = false;
              whisperCooldown = 14 + Math.random() * 10;
              gold += 10;
              audio.playCoin();
              banner = 'BANISHED WHISPER! +10 GOLD';
              bannerTimer = 1.4;
            }
          } else {
            whisperTimer -= dt;
            if (whisperTimer <= 0) {
              whisperActive = false;
              whisperGroup.visible = false;
              whisperCooldown = 15;
              hurtPlayer(30, 'Bitten by Whisper — turn and look directly at "Psst!"');
              banner = 'WHISPER BIT YOU! (-30 HP)';
              bannerTimer = 1.8;
            }
          }
        }
      } else {
        camera.position.set(Math.sin(elapsed * 0.35) * 1.2, 2.1, -2.5);
        camera.lookAt(0, 1.8, -14);
      }

      renderer.render(scene, camera);

      hudTimer += dt;
      if (hudTimer >= 0.08) {
        hudTimer = 0;
        let interactHint = '';
        if (controlsRef.current.phase === 'playing') {
          if (hiding) {
            interactHint = 'EXIT WARDROBE [E]';
          } else {
            const room = rooms.find(
              (r) => playerPos.z <= r.zStart + 0.8 && playerPos.z >= r.zEnd - 0.8,
            );
            if (room) {
              if (room.hasKey && !room.keyCollected && playerPos.distanceTo(room.keyPos) < 2.6) {
                interactHint = 'TAKE BRASS KEY [E]';
              } else if (
                room.wardrobes.some(
                  (w) => Math.hypot(playerPos.x - w.pos.x, playerPos.z - w.pos.z) < 2.35,
                )
              ) {
                interactHint = 'HIDE IN WARDROBE [E]';
              } else if (
                !room.opened &&
                Math.hypot(playerPos.x - room.doorPos.x, playerPos.z - room.doorPos.z) < 2.8
              ) {
                interactHint =
                  room.locked && !hasKey ? 'LOCKED DOOR (NEED KEY)' : 'OPEN DOOR [E]';
              } else if (
                room.dupePos &&
                Math.hypot(playerPos.x - room.dupePos.x, playerPos.z - room.dupePos.z) < 2.7
              ) {
                interactHint = 'OPEN DOOR [E]';
              }
            }
          }
        }
        setHud({
          phase: controlsRef.current.phase,
          doorNum: currentDoor,
          hp: Math.round(hp),
          gold,
          hasKey,
          hiding,
          hideStrain,
          flashlightOn,
          battery: Math.round(battery),
          vitamins,
          bandages,
          lockpicks,
          speedTimer: Math.ceil(speedTimer),
          blitzAlert:
            blitzState === 'flicker'
              ? 'LIGHTS FLICKERING — HIDE NOW!'
              : blitzState === 'rushing'
                ? 'BLITZ INCOMING!'
                : '',
          whisperActive,
          gazeAlert: gazeActive && gazeDoorNum === currentDoor,
          interactHint,
          banner: bannerTimer > 0 ? banner : '',
          bestScore,
          bestDoor,
          deathCause,
        });
      }

      rafId = scheduleFrame(tick);
    };

    rafId = scheduleFrame(tick);

    if (!isSoftwareGl) renderer.compile(scene, camera);

    return () => {
      disposed = true;
      cancelScheduledFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      window.removeEventListener('resize', onResize);
      clearRooms();
      texPack.dispose();
      bundle.dispose();
    };
  }, []);

  const triggerStart = useCallback(() => {
    audioRef.current?.unlock();
    controlsRef.current.pendingStart = true;
  }, []);

  const triggerEndless = useCallback(() => {
    audioRef.current?.unlock();
    controlsRef.current.pendingEndless = true;
  }, []);

  return (
    <div className="relative w-full h-full bg-[#090606] overflow-hidden select-none flex items-center justify-center">
      <div className="relative w-full h-full max-w-[177.78vh] max-h-[56.25vw] aspect-[16/9] bg-[#0c0807] overflow-hidden border-2 border-[#c89c42]/45 shadow-[0_24px_80px_rgba(0,0,0,0.85)]">
        <div ref={mountRef} className="w-full h-full" />

        {/* Crosshair */}
        {hud.phase === 'playing' && !hud.hiding && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="w-2 h-2 rounded-full bg-amber-200 border border-black shadow-[0_0_8px_rgba(251,191,36,0.9)]" />
          </div>
        )}

        {/* Wardrobe slit overlay */}
        {hud.phase === 'playing' && hud.hiding && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-between">
            <div className="w-[41%] h-full bg-[#120906]/92 border-r-4 border-[#3b2011]" />
            <div className="text-center px-3 py-1 bg-black/75 border border-amber-500/45 font-mono text-xs font-bold text-amber-200">
              HIDING · {Math.max(0, 7 - hud.hideStrain).toFixed(1)}s
            </div>
            <div className="w-[41%] h-full bg-[#120906]/92 border-l-4 border-[#3b2011]" />
          </div>
        )}

        {/* Top HUD */}
        <div className="pointer-events-none absolute top-2.5 inset-x-3 flex items-start justify-between gap-2 z-20">
          <div className="flex flex-wrap items-center gap-2 pointer-events-auto">
            <button
              onClick={onExit}
              className="px-2.5 py-1.5 bg-[#090B0C]/90 hover:bg-[#1E2421] text-white border border-amber-500/50 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Home className="w-3.5 h-3.5 text-amber-300" />
              Hub
            </button>
            <button
              onClick={onToggleMute}
              className="p-1.5 bg-[#090B0C]/90 hover:bg-[#1E2421] text-white border border-amber-500/50 cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-amber-300" />}
            </button>
            <button
              onClick={() => setShowTouchPad((v) => !v)}
              className="px-2 py-1.5 bg-[#090B0C]/90 text-xs font-mono font-bold text-slate-200 border border-slate-500/45 flex items-center gap-1 cursor-pointer"
            >
              <Smartphone className="w-3.5 h-3.5" />
              {showTouchPad ? 'Touch ON' : 'Touch'}
            </button>
          </div>

          {hud.phase === 'playing' && (
            <div className="flex items-center gap-3 px-4 py-1.5 bg-[#090B0C]/90 border border-amber-500/55 font-mono text-xs">
              <div>
                <div className="text-[10px] text-amber-300/80">DOOR</div>
                <div className="text-lg font-bold text-amber-300 leading-none">
                  {String(hud.doorNum).padStart(3, '0')}/{GOAL_DOOR}
                </div>
              </div>
              <div className="h-6 w-px bg-amber-500/30" />
              <div>
                <div className="text-[10px] text-rose-300">HP</div>
                <div className="text-sm font-bold text-white leading-none">{hud.hp}</div>
              </div>
              <div className="h-6 w-px bg-amber-500/30" />
              <div>
                <div className="text-[10px] text-yellow-300">GOLD</div>
                <div className="text-sm font-bold text-yellow-300 leading-none">{hud.gold}</div>
              </div>
              {hud.hasKey && (
                <span className="px-2 py-0.5 bg-amber-500/20 border border-amber-400 text-amber-200 font-bold flex items-center gap-1">
                  <KeyRound className="w-3.5 h-3.5" /> KEY
                </span>
              )}
            </div>
          )}

          <div className="px-3 py-1.5 bg-[#090B0C]/90 border border-amber-500/45 font-mono text-xs text-right">
            <div className="text-[10px] text-amber-200/75">BEST DOOR</div>
            <div className="text-sm font-bold text-amber-300 leading-none">
              #{String(hud.bestDoor).padStart(3, '0')}
            </div>
          </div>
        </div>

        {/* Alerts & Interact prompt */}
        {hud.phase === 'playing' && (hud.blitzAlert || hud.whisperActive || hud.gazeAlert || hud.banner) && (
          <div className="pointer-events-none absolute top-16 inset-x-0 flex flex-col items-center gap-1.5 z-20 px-4">
            {hud.blitzAlert && (
              <div className="px-4 py-1.5 bg-rose-950/90 border border-rose-400 font-display text-sm sm:text-base font-bold text-rose-200 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4" />
                {hud.blitzAlert}
              </div>
            )}
            {hud.whisperActive && (
              <div className="px-4 py-1 bg-indigo-950/90 border border-indigo-300 font-mono text-xs font-bold text-indigo-100">
                "Psst!" — TURN AND LOOK DIRECTLY AT WHISPER!
              </div>
            )}
            {hud.gazeAlert && (
              <div className="px-4 py-1 bg-purple-950/90 border border-purple-300 font-mono text-xs font-bold text-purple-100 flex items-center gap-1.5">
                <EyeOff className="w-4 h-4" />
                GAZE PRESENT — LOOK AT FLOOR / WALLS!
              </div>
            )}
            {hud.banner && (
              <div className="px-4 py-1 bg-[#090B0C]/85 border border-amber-400/60 font-mono text-xs font-bold text-amber-200">
                {hud.banner}
              </div>
            )}
          </div>
        )}

        {hud.phase === 'playing' && hud.interactHint && (
          <button
            type="button"
            onClick={() => {
              controlsRef.current.pendingInteract = true;
            }}
            className="absolute bottom-24 left-1/2 -translate-x-1/2 z-20 px-4 py-2 bg-[#1a110d]/95 border-2 border-amber-400 text-amber-100 font-mono text-xs font-bold cursor-pointer shadow-lg"
          >
            {hud.interactHint}
          </button>
        )}

        {/* Bottom Item Hotbar */}
        {hud.phase === 'playing' && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3 py-2 bg-[#090B0C]/90 border border-amber-500/45 font-mono text-xs">
            <button
              type="button"
              onClick={() => {
                controlsRef.current.pendingFlashlight = true;
              }}
              className={`px-2.5 py-1.5 border flex items-center gap-1.5 cursor-pointer ${
                hud.flashlightOn
                  ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                  : 'border-slate-600 text-slate-300'
              }`}
            >
              <Flashlight className="w-3.5 h-3.5" />
              <span>[F] {hud.battery}%</span>
            </button>
            <button
              type="button"
              onClick={() => {
                controlsRef.current.pendingVitamin = true;
              }}
              className="px-2.5 py-1.5 border border-emerald-500/55 bg-emerald-950/50 text-emerald-200 flex items-center gap-1 cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>[1] Vit ×{hud.vitamins}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                controlsRef.current.pendingBandage = true;
              }}
              className="px-2.5 py-1.5 border border-rose-500/55 bg-rose-950/50 text-rose-200 flex items-center gap-1 cursor-pointer"
            >
              <Heart className="w-3.5 h-3.5" />
              <span>[2] Heal ×{hud.bandages}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                controlsRef.current.pendingLockpick = true;
              }}
              className="px-2.5 py-1.5 border border-sky-500/55 bg-sky-950/50 text-sky-200 flex items-center gap-1 cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>[3] Pick ×{hud.lockpicks}</span>
            </button>
          </div>
        )}

        {/* Always-Accessible Walk Joystick & Interact Button */}
        {hud.phase === 'playing' && showTouchPad && (
          <>
            <div className="absolute bottom-14 left-4 sm:bottom-5 sm:left-6 z-20">
              <VirtualJoystick
                label="WALK"
                accentColor="#f59e0b"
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
                controlsRef.current.pendingInteract = true;
              }}
              className="absolute bottom-16 right-4 sm:bottom-7 sm:right-6 z-20 w-18 h-18 rounded-full bg-amber-600/90 hover:bg-amber-500 active:scale-95 border-2 border-amber-200 shadow-[0_6px_20px_rgba(0,0,0,0.45)] flex flex-col items-center justify-center text-white cursor-pointer touch-none"
            >
              <KeyRound className="w-6 h-6" />
              <span className="text-[9px] font-mono font-bold">USE [E]</span>
            </button>
          </>
        )}

        {/* Title Overlay */}
        {hud.phase === 'title' && (
          <div className="absolute inset-0 z-30 bg-[#090606]/72 flex items-center justify-center p-4">
            <div className="max-w-lg w-full bg-[#120b09]/95 border-2 border-amber-500/60 p-6 sm:p-7 space-y-4 shadow-2xl">
              <div className="text-xs font-mono font-bold tracking-[0.22em] text-amber-400 uppercase">
                Roblox-Inspired 1P Horror · First Person
              </div>
              <h1 className="font-display text-4xl sm:text-5xl font-bold text-white leading-none">
                HOTEL 100
              </h1>
              <p className="text-sm text-[#e7d8c5] leading-relaxed">
                Navigate numbered hotel rooms, unlock doors with brass keys, spot fake Dupe doors,
                hide inside wardrobes when lights flicker before Blitz charges, look away from Gaze,
                and turn toward "Psst!" whispers.
              </p>
              <div className="grid grid-cols-3 gap-2 font-mono text-[11px] bg-black/55 p-3 border border-amber-500/30 text-amber-100">
                <div><span className="text-amber-400 font-bold">WASD</span> Walk</div>
                <div><span className="text-amber-400 font-bold">MOUSE</span> Look</div>
                <div><span className="text-amber-400 font-bold">E</span> Door / Hide</div>
                <div><span className="text-amber-400 font-bold">F</span> Flashlight</div>
                <div><span className="text-amber-400 font-bold">1 / 2</span> Vit / Heal</div>
                <div><span className="text-amber-400 font-bold">3</span> Lockpick</div>
              </div>
              <button
                type="button"
                onClick={triggerStart}
                className="w-full py-3.5 bg-amber-600 hover:bg-amber-500 text-zinc-950 border-2 border-amber-200 font-display text-xl font-bold tracking-wider uppercase flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" />
                Enter Door 001
              </button>
            </div>
          </div>
        )}

        {/* Win / Loss Overlay */}
        {(hud.phase === 'won' || hud.phase === 'lost') && (
          <div className="absolute inset-0 z-30 bg-[#090606]/84 flex items-center justify-center p-4">
            <div className="max-w-md w-full bg-[#120b09] border-2 border-amber-500/65 p-6 text-center space-y-4">
              <Sparkles className={`w-10 h-10 mx-auto ${hud.phase === 'won' ? 'text-amber-300' : 'text-rose-400'}`} />
              <h2 className="font-display text-4xl font-bold text-white">
                {hud.phase === 'won' ? 'HOTEL ESCAPED!' : 'YOU WERE CAUGHT'}
              </h2>
              <p className="text-xs font-mono text-amber-200/85">
                {hud.phase === 'won'
                  ? `Survived all ${GOAL_DOOR} doors · Gold Collected: ${hud.gold}`
                  : `Reached Door #${String(hud.doorNum).padStart(3, '0')} · ${hud.deathCause}`}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={triggerStart}
                  className="px-5 py-2.5 bg-amber-600 hover:bg-amber-500 text-zinc-950 font-display font-bold flex items-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  Run Again
                </button>
                {hud.phase === 'won' && (
                  <button
                    type="button"
                    onClick={triggerEndless}
                    className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-600 text-white font-display font-bold cursor-pointer"
                  >
                    Try 100 Doors
                  </button>
                )}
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
