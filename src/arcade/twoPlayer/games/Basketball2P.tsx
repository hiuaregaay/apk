import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { addStudioLightRig, createArcadeThree, createBurstPool } from '../../three/arcadeThree';
import { TwoPlayerGameProps } from '../TwoPlayerProps';
import { SplitPhoneFrame } from '../components/SplitPhoneFrame';
import { PhoneJoystick } from '../components/PhoneJoystick';
import {
  COURT_L,
  COURT_W,
  HOOP_Y,
  TOP_HOOP_Z,
  BOT_HOOP_Z,
  RIM_RADIUS,
  THREE_PT_RADIUS,
  BACKBOARD_OFFSET,
  createArenaEnvironment,
  createBasketballTexture,
  createContactShadowTexture,
  createHoopAssembly,
  createHooper,
  updateCourtScoreboard,
  HooperRig,
  HoopRig,
} from './basketball3d/assets';

const GRAVITY = 24.5;
const BALL_R = 0.3;
const WIN_SCORE = 15;
const SHOT_CLOCK_MAX = 18;

const _dummy = new THREE.Object3D();
const _projVec = new THREE.Vector3();

type CamMode = 'gta' | 'tilt';

interface PopupItem {
  id: number;
  text: string;
  xPct: number;
  yPct: number;
  color: string;
  life: number;
}

interface PlayerPhys {
  id: 1 | 2;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  grounded: boolean;
  stealTimer: number;
  stealCd: number;
  jukeTimer: number;
  jukeCd: number;
  charging: boolean;
  shotPower: number;
  aimOffset: number;
  shootAnim: number;
  dunkAnim: number;
  runPhase: number;
  score: number;
  rig: HooperRig;
}

export const Basketball2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  paused = false,
  onScoreChange,
  onGameOver,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(Boolean(paused));
  pausedRef.current = Boolean(paused);
  const modeRef = useRef(mode);
  const audioRef = useRef(audio);
  const onScoreRef = useRef(onScoreChange);
  const onGameOverRef = useRef(onGameOver);
  modeRef.current = mode;
  audioRef.current = audio;
  onScoreRef.current = onScoreChange;
  onGameOverRef.current = onGameOver;

  const [camMode, setCamMode] = useState<CamMode>('gta');
  const camModeRef = useRef<CamMode>('gta');
  camModeRef.current = camMode;

  const [ballHolder, setBallHolder] = useState<1 | 2 | null>(null);
  const [p1NearRim, setP1NearRim] = useState(false);
  const [p2NearRim, setP2NearRim] = useState(false);
  const [p1InDunk, setP1InDunk] = useState(false);
  const [p2InDunk, setP2InDunk] = useState(false);
  const [p1ActHeld, setP1ActHeld] = useState(false);
  const [p2ActHeld, setP2ActHeld] = useState(false);
  const [popups, setPopups] = useState<PopupItem[]>([]);

  // Screen-space input refs (world X left/right, world Z down/up)
  const p1Joy = useRef({ dx: 0, dz: 0 });
  const p2Joy = useRef({ dx: 0, dz: 0 });
  const p1Jump = useRef({ held: false, queued: false });
  const p2Jump = useRef({ held: false, queued: false });
  const p1ActRef = useRef(false);
  const p2ActRef = useRef(false);
  const keysRef = useRef<Set<string>>(new Set());

  const setP1Act = (down: boolean) => {
    if (down && pausedRef.current) return;
    p1ActRef.current = down;
    setP1ActHeld(down);
  };
  const setP2Act = (down: boolean) => {
    if (down && pausedRef.current) return;
    p2ActRef.current = down;
    setP2ActHeld(down);
  };

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (pausedRef.current) return;
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (!keysRef.current.has(k)) {
        if (k === ' ') p1Jump.current.queued = true;
        if (k === '/') p2Jump.current.queued = true;
      }
      keysRef.current.add(k);
      if (k === 'f' || k === 'e') setP1Act(true);
      if (k === 'k' || k === 'enter') setP2Act(true);
    };
    const onUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keysRef.current.delete(k);
      if (k === 'f' || k === 'e') setP1Act(false);
      if (k === 'k' || k === 'enter') setP2Act(false);
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      keysRef.current.clear();
    };
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const handle = createArcadeThree(container, 0x0b1220, 0x0b1220, {
      fogNear: 30,
      fogFar: 68,
    });
    const { renderer, scene, isSoftwareGl } = handle;

    const initW = Math.max(240, container.clientWidth);
    const initH = Math.max(240, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(46, initW / initH, 0.2, 120);
    camera.position.set(0, 22.8, 0.8);
    camera.lookAt(0, 0, 0);

    addStudioLightRig(scene, {
      keyPos: [8, 22, 6],
      keyColor: 0xfff1d6,
      keyIntensity: 2.0,
      shadowBounds: 13,
      shadowMapSize: 512,
      hemiSky: 0xcbe5ff,
      hemiGround: 0x3b2a1a,
      hemiIntensity: 0.95,
      rimColor: 0x60a5fa,
    });

    const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    const arena = createArenaEnvironment(scene, maxAniso);
    const shadowTex = createContactShadowTexture();

    const topHoop: HoopRig = createHoopAssembly(false);
    const botHoop: HoopRig = createHoopAssembly(true);
    scene.add(topHoop.root, botHoop.root);

    const rig1 = createHooper(1, shadowTex);
    const rig2 = createHooper(2, shadowTex);
    scene.add(rig1.root, rig2.root);

    const ballTex = createBasketballTexture(maxAniso);
    const ballMesh = new THREE.Mesh(
      new THREE.SphereGeometry(BALL_R, 18, 14),
      new THREE.MeshStandardMaterial({ map: ballTex, roughness: 0.58, metalness: 0.04 }),
    );
    ballMesh.castShadow = true;
    scene.add(ballMesh);

    const ballShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.95),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.65 }),
    );
    ballShadow.rotation.x = -Math.PI / 2;
    ballShadow.position.y = 0.018;
    scene.add(ballShadow);

    const ARC_DOTS = 12;
    const makeArcRig = (teamHex: number) => {
      const group = new THREE.Group();
      group.visible = false;
      const dotGeo = new THREE.SphereGeometry(0.11, 8, 6);
      const dotMat = new THREE.MeshBasicMaterial({ color: teamHex, transparent: true, opacity: 0.9 });
      const dots: THREE.Mesh[] = [];
      for (let i = 0; i < ARC_DOTS; i++) {
        const d = new THREE.Mesh(dotGeo, dotMat);
        group.add(d);
        dots.push(d);
      }
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const targetRing = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.54, 24), ringMat);
      targetRing.rotation.x = -Math.PI / 2;
      group.add(targetRing);
      const groundDropMat = new THREE.MeshBasicMaterial({
        color: teamHex,
        transparent: true,
        opacity: 0.38,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const groundDrop = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.32, 18), groundDropMat);
      groundDrop.rotation.x = -Math.PI / 2;
      group.add(groundDrop);
      scene.add(group);
      return { group, dots, dotMat, targetRing, ringMat, groundDrop, groundDropMat };
    };
    const arc1 = makeArcRig(0x38bdf8);
    const arc2 = makeArcRig(0xf87171);

    const burstPool = createBurstPool(scene, 40, 0.14);

    if (!isSoftwareGl) renderer.compile(scene, camera);

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        handle.resize(Math.max(180, entry.contentRect.width), Math.max(180, entry.contentRect.height), camera);
      }
    });
    ro.observe(container);

    // Vertical court spawns: P1 Blue at bottom attacking TOP hoop (-Z), P2 Red at top attacking BOT hoop (+Z)
    const makePlayer = (id: 1 | 2, rig: HooperRig): PlayerPhys => ({
      id,
      x: 0,
      y: 0,
      z: id === 1 ? 3.2 : -3.2,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: id === 1 ? Math.PI / 2 : -Math.PI / 2,
      grounded: true,
      stealTimer: 0,
      stealCd: 0,
      jukeTimer: 0,
      jukeCd: 0,
      charging: false,
      shotPower: 0,
      aimOffset: 0,
      shootAnim: 0,
      dunkAnim: 0,
      runPhase: 0,
      score: 0,
      rig,
    });

    const p1 = makePlayer(1, rig1);
    const p2 = makePlayer(2, rig2);
    const ball = {
      x: 0,
      y: 4.5,
      z: 0,
      vx: 0,
      vy: 1,
      vz: 0,
      holder: null as 1 | 2 | null,
      pickupCd: 0.3,
      lastShooter: null as 1 | 2 | null,
      shotValue: 2 as 2 | 3,
      hitRim: false,
      scored: false,
    };

    let shotClock = SHOT_CLOCK_MAX;
    let lastBoardClock = -1;
    let lastBoardScore = '';
    let resetTimer = 0;
    let nextInbound: 1 | 2 | null = null;
    let ended = false;
    let shake = 0;
    let dribbleTime = 0;
    let crowdExcited = 0;
    let cpuDelay = 0;
    let cpuWantRange = 0.5;
    let prevP1Act = false;
    let prevP2Act = false;
    let prevHolderUi: 1 | 2 | null = null;
    let prevP1NearRimUi = false;
    let prevP2NearRimUi = false;
    let prevP1DunkUi = false;
    let prevP2DunkUi = false;
    let popupId = 1;
    const activePopups: PopupItem[] = [];

    let camY = 22.8;
    let camZ = 0.8;
    let lookZ = 0;

    onScoreRef.current(0, 0, `First to ${WIN_SCORE} · GTA 1 Top-View 3D`);

    const spawnBurst3D = (x: number, y: number, z: number, colorHex: number, count = 12) => {
      burstPool.spawn(x, y, z, colorHex, count, 5.2);
    };

    let popupSyncTimer = 0;
    const spawnPopup = (text: string, wx: number, wy: number, wz: number, color: string) => {
      _projVec.set(wx, wy, wz).project(camera);
      const xPct = Math.max(16, Math.min(84, (_projVec.x * 0.5 + 0.5) * 100));
      const yPct = Math.max(14, Math.min(86, (-_projVec.y * 0.5 + 0.5) * 100));
      activePopups.push({ id: popupId++, text, xPct, yPct, color, life: 1.0 });
      if (activePopups.length > 5) activePopups.shift();
      setPopups([...activePopups]);
    };

    const resetPositions = (inbound: 1 | 2 | null) => {
      p1.x = 0; p1.y = 0; p1.z = inbound === 1 ? 5.0 : 3.2;
      p1.vx = 0; p1.vy = 0; p1.vz = 0; p1.yaw = Math.PI / 2;
      p1.grounded = true; p1.charging = false; p1.shotPower = 0; p1.aimOffset = 0;
      p1.stealTimer = 0; p1.jukeTimer = 0; p1.dunkAnim = 0;

      p2.x = 0; p2.y = 0; p2.z = inbound === 2 ? -5.0 : -3.2;
      p2.vx = 0; p2.vy = 0; p2.vz = 0; p2.yaw = -Math.PI / 2;
      p2.grounded = true; p2.charging = false; p2.shotPower = 0; p2.aimOffset = 0;
      p2.stealTimer = 0; p2.jukeTimer = 0; p2.dunkAnim = 0;

      ball.x = 0;
      ball.y = inbound ? 1.5 : 4.8;
      ball.z = inbound === 1 ? p1.z - 0.65 : inbound === 2 ? p2.z + 0.65 : 0;
      ball.vx = 0; ball.vy = inbound ? 0 : 1.4; ball.vz = 0;
      ball.holder = inbound;
      ball.pickupCd = inbound ? 0 : 0.25;
      ball.lastShooter = null; ball.hitRim = false; ball.scored = false;
      shotClock = SHOT_CLOCK_MAX;
    };

    const isNearRim = (pl: PlayerPhys) => {
      const hz = pl.id === 1 ? TOP_HOOP_Z : BOT_HOOP_Z;
      return Math.hypot(pl.x, pl.z - hz) < 2.85;
    };

    const canDunk = (pl: PlayerPhys) => {
      if (ball.holder !== pl.id || pl.grounded) return false;
      return isNearRim(pl);
    };

    // Compute real ballistic target & velocity from shooter position + hold power (monotonic range) + aim offset
    const computeShotPlan = (pl: PlayerPhys, power: number, aimOff: number) => {
      const hz = pl.id === 1 ? TOP_HOOP_Z : BOT_HOOP_Z;
      const dxHoop = -pl.x;
      const dzHoop = hz - pl.z;
      const distToHoop = Math.max(0.5, Math.hypot(dxHoop, dzHoop));
      const dirX = dxHoop / distToHoop;
      const dirZ = dzHoop / distToHoop;
      // Perpendicular vector for manual left/right bank aim steering
      const perpX = -dirZ;
      const perpZ = dirX;

      // Range maps smoothly from 1.6m (soft floater) up to 14.0m (deep half-court heave)
      const range = 1.6 + THREE.MathUtils.clamp(power, 0, 1) * 12.6;
      const startX = pl.x + dirX * 0.52;
      const startY = pl.y + 2.25;
      const startZ = pl.z + dirZ * 0.52;
      const tx = startX + dirX * range + perpX * aimOff * 2.1;
      const tz = startZ + dirZ * range + perpZ * aimOff * 2.1;
      const ty = HOOP_Y + 0.08;
      const flightDist = Math.hypot(tx - startX, tz - startZ);
      const flightTime = Math.max(0.52, Math.min(1.18, 0.44 + flightDist * 0.056));
      const vx = (tx - startX) / flightTime;
      const vz = (tz - startZ) / flightTime;
      const vy = (ty - startY + 0.5 * GRAVITY * flightTime * flightTime) / flightTime;
      const distErr = Math.hypot(tx - 0, tz - hz);
      return { startX, startY, startZ, tx, ty, tz, vx, vy, vz, flightTime, distErr, distToHoop };
    };

    const launchShot = (pl: PlayerPhys, rival: PlayerPhys, power: number, aimOff: number) => {
      const hz = pl.id === 1 ? TOP_HOOP_Z : BOT_HOOP_Z;
      const rad = Math.hypot(pl.x, pl.z - hz);
      const is3pt = rad >= THREE_PT_RADIUS;
      const plan = computeShotPlan(pl, power, aimOff);

      // Real defensive contest: close defender in front nudges shot slightly off line
      const defDist = Math.hypot(rival.x - pl.x, rival.z - pl.z);
      const contested = defDist < 2.25 && (!rival.grounded || rival.y + 0.3 >= pl.y);
      const spreadX = contested ? (Math.random() - 0.5) * 0.95 : (Math.random() - 0.5) * 0.12;
      const spreadZ = contested ? (Math.random() - 0.5) * 0.95 : (Math.random() - 0.5) * 0.12;
      const tx = plan.tx + spreadX;
      const tz = plan.tz + spreadZ;
      const flightTime = plan.flightTime;

      ball.holder = null;
      ball.x = plan.startX; ball.y = plan.startY; ball.z = plan.startZ;
      ball.vx = (tx - plan.startX) / flightTime;
      ball.vz = (tz - plan.startZ) / flightTime;
      ball.vy = (plan.ty - plan.startY + 0.5 * GRAVITY * flightTime * flightTime) / flightTime;
      ball.pickupCd = 0.36;
      ball.lastShooter = pl.id;
      ball.shotValue = is3pt ? 3 : 2;
      ball.hitRim = false;
      ball.scored = false;

      pl.charging = false; pl.shotPower = 0; pl.aimOffset = 0; pl.shootAnim = 0.36;
      audioRef.current.playJump();

      if (contested) {
        spawnPopup('CONTESTED!', pl.x, pl.y + 3.0, pl.z, '#fb7185');
      } else if (plan.distErr < 0.42) {
        spawnPopup(is3pt ? 'ON TARGET 3!' : 'NICE ARC!', pl.x, pl.y + 3.0, pl.z, '#facc15');
      }
    };

    const performLayup = (pl: PlayerPhys, rival: PlayerPhys) => {
      const isP1 = pl.id === 1;
      const hz = isP1 ? TOP_HOOP_Z : BOT_HOOP_Z;
      const rad = Math.hypot(pl.x, pl.z - hz);
      const contested = Math.hypot(rival.x - pl.x, rival.z - pl.z) < 1.85;
      const err = contested ? (Math.random() - 0.5) * 0.85 : (Math.random() - 0.5) * 0.15;
      const startX = pl.x;
      const startY = pl.y + 2.25;
      const startZ = pl.z;
      const flightTime = Math.max(0.42, 0.34 + rad * 0.06);
      const tz = hz + (isP1 ? -0.18 : 0.18) + (contested ? err * 0.6 : 0);
      ball.holder = null;
      ball.x = startX; ball.y = startY; ball.z = startZ;
      ball.vx = (err - startX) / flightTime;
      ball.vz = (tz - startZ) / flightTime;
      ball.vy = (HOOP_Y + 0.16 - startY + 0.5 * GRAVITY * flightTime * flightTime) / flightTime;
      ball.pickupCd = 0.32;
      ball.lastShooter = pl.id;
      ball.shotValue = 2;
      ball.hitRim = false;
      ball.scored = false;
      pl.charging = false; pl.shotPower = 0; pl.aimOffset = 0; pl.shootAnim = 0.35;
      pl.vy = Math.max(pl.vy, 6.2); pl.grounded = false;
      audioRef.current.playJump();
      spawnPopup(contested ? 'CONTESTED LAYUP' : 'LAYUP!', pl.x, pl.y + 3.0, pl.z, contested ? '#fb923c' : '#38bdf8');
    };

    const performDunk = (pl: PlayerPhys) => {
      const isP1 = pl.id === 1;
      const hz = isP1 ? TOP_HOOP_Z : BOT_HOOP_Z;
      const hoop = isP1 ? topHoop : botHoop;

      ball.holder = null;
      ball.x = 0; ball.y = HOOP_Y - 0.1; ball.z = hz;
      ball.vx = 0; ball.vy = -6.5; ball.vz = isP1 ? -0.4 : 0.4;
      ball.lastShooter = pl.id; ball.scored = true; ball.pickupCd = 1.1;

      pl.charging = false; pl.shotPower = 0; pl.aimOffset = 0; pl.dunkAnim = 0.45;
      pl.x = 0; pl.y = HOOP_Y - 1.5; pl.z = hz + (isP1 ? 0.9 : -0.9); pl.vy = -2.2;

      hoop.rimDip = 0.24; hoop.swayV = isP1 ? -7 : 7;
      shake = 0.45; crowdExcited = 1.6;
      pl.score += 2;
      onScoreRef.current(p1.score, p2.score, `First to ${WIN_SCORE} · SLAM DUNK!`);
      audioRef.current.playGoal();
      audioRef.current.playExplosion();
      spawnBurst3D(0, HOOP_Y, hz, 0xfacc15, 22);
      spawnBurst3D(0, HOOP_Y, hz, isP1 ? 0x38bdf8 : 0xf87171, 14);
      spawnPopup('SLAM DUNK! +2', 0, HOOP_Y + 1.2, hz + (isP1 ? 1.8 : -1.8), '#facc15');

      if (pl.score >= WIN_SCORE) {
        ended = true; audioRef.current.playVictory();
        setTimeout(() => {
          onGameOverRef.current(
            pl.id,
            `${isP1 ? 'Blue P1' : modeRef.current === 'vs_cpu' ? 'CPU' : 'Red P2'} wins with a Slam Dunk!`,
            p1.score, p2.score,
          );
        }, 700);
      } else {
        resetTimer = 1.15; nextInbound = isP1 ? 2 : 1;
      }
    };

    const scoreBasket = (scorer: 1 | 2, hz: number, pts: 2 | 3, swish: boolean) => {
      const pl = scorer === 1 ? p1 : p2;
      const hoop = scorer === 1 ? topHoop : botHoop;
      pl.score += pts; ball.scored = true;
      hoop.swayV = scorer === 1 ? -6 : 6;
      hoop.rimDip = swish ? 0.04 : 0.14;
      shake = pts === 3 ? 0.36 : 0.2;
      crowdExcited = 1.6;

      const label = swish
        ? pts === 3 ? 'SWISH! +3' : 'SWISH! +2'
        : pts === 3 ? 'THREE! +3' : 'BUCKET! +2';
      spawnPopup(label, 0, HOOP_Y + 1.2, hz + (scorer === 1 ? 1.6 : -1.6), swish ? '#4ade80' : '#facc15');
      spawnBurst3D(0, HOOP_Y, hz, swish ? 0x4ade80 : 0xfacc15, swish ? 22 : 14);
      audioRef.current.playGoal();
      if (swish) audioRef.current.playPowerup();
      onScoreRef.current(p1.score, p2.score, `First to ${WIN_SCORE} · ${label}`);

      if (pl.score >= WIN_SCORE) {
        ended = true; audioRef.current.playVictory();
        setTimeout(() => {
          onGameOverRef.current(
            scorer,
            `${scorer === 1 ? 'Blue P1' : modeRef.current === 'vs_cpu' ? 'CPU' : 'Red P2'} hit ${pl.score} points!`,
            p1.score, p2.score,
          );
        }, 720);
      } else {
        resetTimer = 1.15; nextInbound = scorer === 1 ? 2 : 1;
      }
    };

    const stepPlayer = (
      pl: PlayerPhys, rival: PlayerPhys,
      mx: number, mz: number, wantJump: boolean,
      actHeld: boolean, prevAct: boolean, dt: number,
    ) => {
      const actPressed = actHeld && !prevAct;
      const actReleased = !actHeld && prevAct;

      if (pl.stealCd > 0) pl.stealCd -= dt;
      if (pl.stealTimer > 0) pl.stealTimer -= dt;
      if (pl.jukeCd > 0) pl.jukeCd -= dt;
      if (pl.jukeTimer > 0) pl.jukeTimer -= dt;
      if (pl.shootAnim > 0) pl.shootAnim -= dt;
      if (pl.dunkAnim > 0) pl.dunkAnim -= dt;

      const hasBall = ball.holder === pl.id;
      const spd = hasBall ? (pl.charging ? 1.4 : 6.4) : 7.4;

      if (pl.stealTimer > 0) {
        pl.vx = Math.cos(pl.yaw) * 12.8;
        pl.vz = -Math.sin(pl.yaw) * 12.8;
      } else if (pl.jukeTimer > 0) {
        const jDirX = Math.abs(mx) + Math.abs(mz) > 0.1 ? mx : Math.cos(pl.yaw);
        const jDirZ = Math.abs(mx) + Math.abs(mz) > 0.1 ? mz : -Math.sin(pl.yaw);
        const jLen = Math.max(0.01, Math.hypot(jDirX, jDirZ));
        pl.vx = (jDirX / jLen) * 13.8;
        pl.vz = (jDirZ / jLen) * 13.8;
      } else {
        pl.vx = mx * spd;
        pl.vz = mz * spd;
      }

      const moveMag = Math.hypot(pl.vx, pl.vz);
      if (moveMag > 0.4 && pl.grounded) pl.runPhase += moveMag * dt * 2.2;

      if (hasBall) {
        const hz = pl.id === 1 ? TOP_HOOP_Z : BOT_HOOP_Z;
        pl.yaw = Math.atan2(-(hz - pl.z), -pl.x);
      } else if (moveMag > 0.5) {
        pl.yaw = Math.atan2(-pl.vz, pl.vx);
      } else {
        pl.yaw = Math.atan2(-(rival.z - pl.z), rival.x - pl.x);
      }

      if (wantJump) {
        if (hasBall && !isNearRim(pl) && !pl.charging && pl.jukeCd <= 0) {
          // Crossover JUKE burst while dribbling outside paint!
          pl.jukeTimer = 0.22;
          pl.jukeCd = 0.82;
          audioRef.current.playDash();
          spawnBurst3D(pl.x, 0.25, pl.z, pl.id === 1 ? 0x38bdf8 : 0xf87171, 8);
          spawnPopup('JUKE!', pl.x, pl.y + 2.7, pl.z, '#facc15');
        } else if (pl.grounded) {
          pl.vy = 10.6; pl.grounded = false;
          audioRef.current.playJump();
        }
      }

      pl.vy -= GRAVITY * dt;
      pl.x = THREE.MathUtils.clamp(pl.x + pl.vx * dt, -COURT_W / 2 + 0.85, COURT_W / 2 - 0.85);
      pl.z = THREE.MathUtils.clamp(pl.z + pl.vz * dt, -COURT_L / 2 + 0.85, COURT_L / 2 - 0.85);
      pl.y += pl.vy * dt;
      if (pl.y <= 0) { pl.y = 0; pl.vy = 0; pl.grounded = true; }

      if (hasBall) {
        if (actPressed) {
          if (canDunk(pl)) { performDunk(pl); return; }
          if (isNearRim(pl)) { performLayup(pl, rival); return; }
          pl.charging = true;
          pl.shotPower = 0.08;
          pl.aimOffset = 0;
        }
        if (pl.charging && actHeld) {
          if (canDunk(pl)) { performDunk(pl); return; }
          // Monotonic range ramp — NO bouncing green bar! Watch your real 3D arc drop over the rim!
          pl.shotPower = Math.min(1, pl.shotPower + dt * 0.92);
          // Live joystick steering nudges aim offset left/right for real bank/angle control
          const hz = pl.id === 1 ? TOP_HOOP_Z : BOT_HOOP_Z;
          const dxHoop = -pl.x;
          const dzHoop = hz - pl.z;
          const distHoop = Math.max(0.5, Math.hypot(dxHoop, dzHoop));
          const perpX = -dzHoop / distHoop;
          const perpZ = dxHoop / distHoop;
          const steer = mx * perpX + mz * perpZ;
          pl.aimOffset = THREE.MathUtils.clamp(pl.aimOffset + steer * dt * 1.4, -0.85, 0.85);
        }
        if (pl.charging && actReleased) {
          launchShot(pl, rival, pl.shotPower, pl.aimOffset);
        }
      } else {
        pl.charging = false; pl.shotPower = 0; pl.aimOffset = 0;
        if (actPressed && pl.stealCd <= 0) {
          pl.stealTimer = 0.19; pl.stealCd = 0.7;
          audioRef.current.playDash();
          if (
            ball.holder === rival.id &&
            Math.hypot(pl.x - rival.x, pl.z - rival.z) < 1.9 &&
            Math.abs(pl.y - rival.y) < 1.4
          ) {
            ball.holder = pl.id; ball.pickupCd = 0.25;
            rival.charging = false; rival.shotPower = 0; rival.aimOffset = 0;
            shotClock = SHOT_CLOCK_MAX;
            audioRef.current.playSlap();
            spawnBurst3D(pl.x, pl.y + 1.2, pl.z, 0xfacc15, 12);
            spawnPopup('STEAL!', pl.x, pl.y + 2.8, pl.z, pl.id === 1 ? '#38bdf8' : '#fb7185');
          }
        }
      }
    };

    const syncHooperRig = (pl: PlayerPhys, arcRig: typeof arc1, dt: number) => {
      const r = pl.rig;
      r.root.position.set(pl.x, 0, pl.z);
      r.bodyGroup.position.y = pl.y;
      r.bodyGroup.rotation.y = pl.yaw;
      r.bodyGroup.rotation.z = pl.stealTimer > 0 ? -0.26 : pl.jukeTimer > 0 ? 0.22 : 0;

      const shScale = Math.max(0.45, 1 - pl.y * 0.12);
      r.shadow.scale.set(shScale, shScale, 1);

      const stride = pl.grounded && Math.hypot(pl.vx, pl.vz) > 0.4 ? Math.sin(pl.runPhase) * 0.65 : 0;
      r.leftLeg.rotation.z = pl.grounded ? stride : 0.35;
      r.rightLeg.rotation.z = pl.grounded ? -stride : -0.45;

      const raised = pl.charging || pl.shootAnim > 0 || pl.dunkAnim > 0 || (!pl.grounded && ball.holder !== pl.id);
      const targetArm = raised ? 2.55 : pl.stealTimer > 0 ? 1.55 : ball.holder === pl.id ? 0.85 + Math.sin(dribbleTime * 11) * 0.28 : 0.35;
      r.rightArm.rotation.z = THREE.MathUtils.damp(r.rightArm.rotation.z, targetArm, 18, dt);
      r.leftArm.rotation.z = THREE.MathUtils.damp(r.leftArm.rotation.z, raised ? 2.4 : -stride * 0.5, 18, dt);

      // Show real 3D ballistic parabolic shot arc + landing ring while holding SHOOT!
      arcRig.group.visible = pl.charging && ball.holder === pl.id;
      if (arcRig.group.visible) {
        const plan = computeShotPlan(pl, pl.shotPower, pl.aimOffset);
        const onTarget = plan.distErr < 0.58;
        const ringColor = onTarget ? 0xfacc15 : pl.id === 1 ? 0x38bdf8 : 0xf87171;
        arcRig.dotMat.color.setHex(ringColor);
        arcRig.ringMat.color.setHex(ringColor);
        arcRig.groundDropMat.color.setHex(ringColor);

        for (let i = 0; i < ARC_DOTS; i++) {
          const frac = (i + 1) / (ARC_DOTS + 1);
          const t = plan.flightTime * frac;
          const ax = plan.startX + plan.vx * t;
          const ay = plan.startY + plan.vy * t - 0.5 * GRAVITY * t * t;
          const az = plan.startZ + plan.vz * t;
          const dot = arcRig.dots[i];
          dot.position.set(ax, Math.max(0.2, ay), az);
          const pulse = onTarget ? 1.18 : 0.92;
          dot.scale.setScalar((0.85 + Math.sin(frac * Math.PI) * 0.45) * pulse);
        }
        arcRig.targetRing.position.set(plan.tx, HOOP_Y + 0.04, plan.tz);
        const ringPulse = onTarget ? 1.12 + Math.sin(dribbleTime * 16) * 0.08 : 0.95;
        arcRig.targetRing.scale.setScalar(ringPulse);
        arcRig.groundDrop.position.set(plan.tx, 0.03, plan.tz);
      }
    };

    const stopLoop = handle.startLoop((dt, elapsed) => {
      if (pausedRef.current) {
        p1Jump.current.queued = false;
        p2Jump.current.queued = false;
        p1ActRef.current = false;
        p2ActRef.current = false;
      }
      if (!pausedRef.current) {
        dribbleTime += dt;
        if (crowdExcited > 0) crowdExcited = Math.max(0, crowdExcited - dt);
      }

      const keys = keysRef.current;
      const kb1x = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0);
      const kb1z = (keys.has('s') ? 1 : 0) - (keys.has('w') ? 1 : 0);
      const m1x = Math.abs(p1Joy.current.dx) > 0.05 ? p1Joy.current.dx : kb1x;
      const m1z = Math.abs(p1Joy.current.dz) > 0.05 ? p1Joy.current.dz : kb1z;
      const j1 = p1Jump.current.queued || p1Jump.current.held;
      p1Jump.current.queued = false;
      const a1 = p1ActRef.current;

      let m2x = 0;
      let m2z = 0;
      let j2 = false;
      let a2 = false;

      if (modeRef.current === 'local_2p') {
        const kb2x = (keys.has('arrowright') ? 1 : 0) - (keys.has('arrowleft') ? 1 : 0);
        const kb2z = (keys.has('arrowdown') ? 1 : 0) - (keys.has('arrowup') ? 1 : 0);
        m2x = Math.abs(p2Joy.current.dx) > 0.05 ? p2Joy.current.dx : kb2x;
        m2z = Math.abs(p2Joy.current.dz) > 0.05 ? p2Joy.current.dz : kb2z;
        j2 = p2Jump.current.queued || p2Jump.current.held;
        p2Jump.current.queued = false;
        a2 = p2ActRef.current;
      } else if (!ended && !pausedRef.current && resetTimer <= 0) {
        if (ball.holder === 2) {
          const distToHoop = Math.hypot(p2.x, p2.z - BOT_HOOP_Z);
          if (p2.charging) {
            // CPU releases when ballistic arc lands near the bottom hoop
            a2 = p2.shotPower < cpuWantRange;
          } else {
            cpuDelay -= dt;
            if (distToHoop < 2.5) {
              m2z = 0.5; m2x = -p2.x * 0.4; j2 = p2.grounded; a2 = !p2.grounded;
            } else if (distToHoop < 6.4 && cpuDelay <= 0) {
              a2 = true;
              const ideal = THREE.MathUtils.clamp((distToHoop - 1.6) / 12.6, 0.08, 0.96);
              cpuWantRange = ideal + (Math.random() - 0.5) * 0.08;
              cpuDelay = 0.65 + Math.random() * 0.55;
            } else {
              m2z = 0.85; m2x = Math.sign(-p2.x) * Math.min(0.6, Math.abs(p2.x) * 0.35);
            }
          }
        } else if (ball.holder === 1) {
          const gx = p1.x * 0.85;
          const gz = Math.max(TOP_HOOP_Z + 1.2, p1.z - 1.85);
          m2x = THREE.MathUtils.clamp(gx - p2.x, -1, 1);
          m2z = THREE.MathUtils.clamp(gz - p2.z, -1, 1);
          if ((p1.charging || !p1.grounded) && Math.hypot(p1.x - p2.x, p1.z - p2.z) < 2.4 && p2.grounded) j2 = true;
          if (Math.hypot(p1.x - p2.x, p1.z - p2.z) < 1.8 && p2.stealCd <= 0 && Math.random() < 0.03) a2 = true;
        } else {
          m2x = THREE.MathUtils.clamp((ball.x - p2.x) * 1.4, -1, 1);
          m2z = THREE.MathUtils.clamp((ball.z - p2.z) * 1.4, -1, 1);
          if (ball.y > 2.2 && Math.hypot(ball.x - p2.x, ball.z - p2.z) < 1.5 && p2.grounded) j2 = true;
        }
      }

      if (!ended && !pausedRef.current) {
        if (resetTimer > 0) {
          resetTimer -= dt;
          if (resetTimer <= 0) resetPositions(nextInbound);
        } else {
          if (ball.holder) {
            shotClock -= dt;
            if (shotClock <= 0) {
              const to: 1 | 2 = ball.holder === 1 ? 2 : 1;
              spawnPopup('SHOT CLOCK!', ball.x, ball.y + 1.5, ball.z, '#ef4444');
              audioRef.current.playEliminate();
              resetPositions(to);
            }
          }
          stepPlayer(p1, p2, m1x, m1z, j1, a1, prevP1Act, dt);
          stepPlayer(p2, p1, m2x, m2z, j2, a2, prevP2Act, dt);
        }

        // Player separation
        const pdx = p2.x - p1.x;
        const pdz = p2.z - p1.z;
        const pd = Math.hypot(pdx, pdz);
        if (pd < 1.25 && pd > 0.01 && Math.abs(p1.y - p2.y) < 1.6) {
          const push = (1.25 - pd) * 0.5;
          p1.x -= (pdx / pd) * push; p2.x += (pdx / pd) * push;
          p1.z -= (pdz / pd) * push; p2.z += (pdz / pd) * push;
        }

        // Ball physics
        if (ball.pickupCd > 0) ball.pickupCd -= dt;
        if (ball.holder) {
          const pl = ball.holder === 1 ? p1 : p2;
          const fx = Math.cos(pl.yaw);
          const fz = -Math.sin(pl.yaw);
          if (pl.charging || !pl.grounded) {
            ball.x = pl.x + fx * 0.58; ball.y = pl.y + 2.3; ball.z = pl.z + fz * 0.58;
          } else {
            const bounce = Math.abs(Math.sin(dribbleTime * 11)) * 0.92;
            ball.x = pl.x + fx * 0.82; ball.y = BALL_R + bounce; ball.z = pl.z + fz * 0.82;
            ballMesh.rotation.x += pl.vz * dt * 1.4;
            ballMesh.rotation.z -= pl.vx * dt * 1.4;
          }
        } else {
          const prevY = ball.y;
          ball.vy -= GRAVITY * dt;
          ball.x += ball.vx * dt; ball.y += ball.vy * dt; ball.z += ball.vz * dt;
          ballMesh.rotation.z -= ball.vx * dt * 1.1;
          ballMesh.rotation.x += ball.vz * dt * 1.1;

          if (ball.y < BALL_R) {
            ball.y = BALL_R;
            if (Math.abs(ball.vy) > 2.2) audioRef.current.playWoodTap();
            ball.vy = -ball.vy * 0.68; ball.vx *= 0.9; ball.vz *= 0.9;
          }
          if (Math.abs(ball.x) > COURT_W / 2 - BALL_R) {
            ball.x = Math.sign(ball.x) * (COURT_W / 2 - BALL_R);
            ball.vx = -ball.vx * 0.72;
          }
          if (Math.abs(ball.z) > COURT_L / 2 - BALL_R) {
            ball.z = Math.sign(ball.z) * (COURT_L / 2 - BALL_R);
            ball.vz = -ball.vz * 0.72;
          }

          // Top & Bottom Hoops along Z
          const hoops: [number, number, HoopRig, 1 | 2][] = [
            [TOP_HOOP_Z, -1, topHoop, 1],
            [BOT_HOOP_Z, 1, botHoop, 2],
          ];
          for (const [hz, dir, rig, scorer] of hoops) {
            const bz = hz + dir * BACKBOARD_OFFSET;
            if (
              Math.abs(ball.z - bz) < BALL_R + 0.14 &&
              ball.y > HOOP_Y - 0.3 && ball.y < HOOP_Y + 1.55 &&
              Math.abs(ball.x) < 1.5
            ) {
              ball.z = bz - dir * (BALL_R + 0.14);
              ball.vz = -ball.vz * 0.65;
              ball.hitRim = true;
              audioRef.current.playWoodTap();
            }

            const dFromHoop = Math.hypot(ball.x, ball.z - hz);
            const dToRimTube = Math.hypot(dFromHoop - RIM_RADIUS, ball.y - HOOP_Y);
            if (dToRimTube < BALL_R + 0.05 && dFromHoop > 0.02) {
              const rx = (ball.x / dFromHoop) * RIM_RADIUS;
              const rz = hz + ((ball.z - hz) / dFromHoop) * RIM_RADIUS;
              const nx = (ball.x - rx) / Math.max(0.01, dToRimTube);
              const ny = (ball.y - HOOP_Y) / Math.max(0.01, dToRimTube);
              const nz = (ball.z - rz) / Math.max(0.01, dToRimTube);
              ball.x = rx + nx * (BALL_R + 0.06);
              ball.y = HOOP_Y + ny * (BALL_R + 0.06);
              ball.z = rz + nz * (BALL_R + 0.06);
              const dot = ball.vx * nx + ball.vy * ny + ball.vz * nz;
              if (dot < 0) {
                ball.vx -= 1.65 * dot * nx; ball.vy -= 1.65 * dot * ny; ball.vz -= 1.65 * dot * nz;
                ball.vx *= 0.8; ball.vy *= 0.8; ball.vz *= 0.8;
              }
              ball.hitRim = true;
              rig.rimDip = Math.max(rig.rimDip, 0.08);
              audioRef.current.playPaddleHit();
            }

            if (
              !ball.scored && resetTimer <= 0 &&
              prevY >= HOOP_Y && ball.y <= HOOP_Y && ball.vy < 0 &&
              dFromHoop < RIM_RADIUS - 0.05
            ) {
              scoreBasket(scorer, hz, ball.shotValue, !ball.hitRim);
            }
          }

          if (ball.pickupCd > 0 && !ball.scored && resetTimer <= 0 && ball.lastShooter) {
            const def = ball.lastShooter === 1 ? p2 : p1;
            if (!def.grounded && Math.hypot(def.x - ball.x, def.z - ball.z) < 1.0 && Math.abs(def.y + 1.9 - ball.y) < 1.0) {
              ball.vz = (def.id === 1 ? -1 : 1) * 7.5;
              ball.vy = 2.8; ball.lastShooter = null; ball.pickupCd = 0.28;
              shake = 0.22; audioRef.current.playSlap();
              spawnBurst3D(ball.x, ball.y, ball.z, 0xffffff, 12);
              spawnPopup('BLOCKED!', def.x, def.y + 2.9, def.z, '#f87171');
            }
          }

          if (ball.pickupCd <= 0 && resetTimer <= 0) {
            for (const pl of [p1, p2]) {
              if (Math.hypot(pl.x - ball.x, pl.z - ball.z) < 1.25 && Math.abs(pl.y + 1.1 - ball.y) < 1.55) {
                ball.holder = pl.id; ball.lastShooter = null; ball.scored = false;
                shotClock = SHOT_CLOCK_MAX; audioRef.current.playWoodTap();
                break;
              }
            }
          }
        }
      }

      prevP1Act = a1; prevP2Act = a2;

      syncHooperRig(p1, arc1, dt);
      syncHooperRig(p2, arc2, dt);
      ballMesh.position.set(ball.x, ball.y, ball.z);
      ballShadow.position.set(ball.x, 0.018, ball.z);
      const bs = Math.max(0.32, 1 - ball.y * 0.1);
      ballShadow.scale.set(bs, bs, 1);

      for (const hoop of [topHoop, botHoop]) {
        hoop.swayV += -hoop.sway * 120 * dt;
        hoop.swayV *= Math.pow(0.08, dt);
        hoop.sway += hoop.swayV * dt;
        hoop.netPivot.rotation.x = hoop.sway * 0.12;
        hoop.rimDip *= Math.pow(0.02, dt);
        hoop.rimPivot.position.y = HOOP_Y - hoop.rimDip;
      }

      // Crowd cheer bounce
      const bounceAmp = crowdExcited > 0 ? 0.35 : 0.06;
      for (let i = 0; i < arena.crowdBasePositions.length; i++) {
        const bp = arena.crowdBasePositions[i];
        const bob = Math.abs(Math.sin(elapsed * (crowdExcited > 0 ? bp.speed * 2.5 : bp.speed) + bp.phase)) * bounceAmp;
        _dummy.position.set(bp.x, bp.y + bob, bp.z);
        _dummy.scale.set(1, 0.86 + ((i * 17) % 10) * 0.03, 1);
        _dummy.updateMatrix();
        arena.crowdMesh.setMatrixAt(i, _dummy.matrix);
      }
      arena.crowdMesh.instanceMatrix.needsUpdate = true;

      burstPool.update(dt);

      const sec = Math.ceil(Math.max(0, shotClock));
      const scoreKey = `${p1.score}-${p2.score}-${modeRef.current}`;
      if (sec !== lastBoardClock || scoreKey !== lastBoardScore) {
        lastBoardClock = sec; lastBoardScore = scoreKey;
        updateCourtScoreboard(arena, p1.score, p2.score, sec, modeRef.current === 'vs_cpu');
      }

      const isGta = camModeRef.current === 'gta';
      const aspectBoost =
        camera.aspect > 1
          ? camera.aspect * 1.4
          : camera.aspect < 0.72
            ? (0.72 - camera.aspect) * 16
            : 0;
      const tCamY = (isGta ? 22.8 : 19.5) + aspectBoost;
      const tCamZ = isGta ? ball.z * 0.14 + 0.8 : ball.z * 0.25 + 9.2;
      const tLookZ = ball.z * 0.18;

      camY = THREE.MathUtils.damp(camY, tCamY, 5.5, dt);
      camZ = THREE.MathUtils.damp(camZ, tCamZ, 5.5, dt);
      lookZ = THREE.MathUtils.damp(lookZ, tLookZ, 6.0, dt);

      const sx = shake > 0.01 ? (Math.random() - 0.5) * shake : 0;
      const sz = shake > 0.01 ? (Math.random() - 0.5) * shake : 0;
      shake *= Math.pow(0.008, dt);

      camera.position.set(sx, camY, camZ + sz);
      camera.lookAt(0, 0, lookZ);

      if (activePopups.length > 0) {
        let removed = false;
        for (let i = activePopups.length - 1; i >= 0; i--) {
          activePopups[i].life -= dt;
          activePopups[i].yPct -= dt * 9;
          if (activePopups[i].life <= 0) {
            activePopups.splice(i, 1);
            removed = true;
          }
        }
        popupSyncTimer += dt;
        if (removed || popupSyncTimer >= 0.09) {
          popupSyncTimer = 0;
          setPopups([...activePopups]);
        }
      }

      const p1D = canDunk(p1);
      const p2D = canDunk(p2);
      const p1N = ball.holder === 1 && isNearRim(p1);
      const p2N = ball.holder === 2 && isNearRim(p2);
      if (ball.holder !== prevHolderUi) { prevHolderUi = ball.holder; setBallHolder(ball.holder); }
      if (p1N !== prevP1NearRimUi) { prevP1NearRimUi = p1N; setP1NearRim(p1N); }
      if (p2N !== prevP2NearRimUi) { prevP2NearRimUi = p2N; setP2NearRim(p2N); }
      if (p1D !== prevP1DunkUi) { prevP1DunkUi = p1D; setP1InDunk(p1D); }
      if (p2D !== prevP2DunkUi) { prevP2DunkUi = p2D; setP2InDunk(p2D); }
    }, camera);

    return () => {
      stopLoop();
      ro.disconnect();
      ballTex.dispose();
      shadowTex.dispose();
      arena.scoreTex.dispose();
      handle.dispose();
    };
  }, [roundKey]);

  const p1Label = p1InDunk ? 'DUNK!' : p1NearRim ? 'LAYUP' : ballHolder === 1 ? 'SHOOT' : 'STEAL';
  const p2Label = p2InDunk ? 'DUNK!' : p2NearRim ? 'LAYUP' : ballHolder === 2 ? 'SHOOT' : 'STEAL';
  const p1SubLabel = ballHolder === 1 && !p1NearRim ? 'JUKE' : 'JUMP';
  const p2SubLabel = ballHolder === 2 && !p2NearRim ? 'JUKE' : 'JUMP';

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU OPPONENT · 3D TOP VIEW"
      topControls={
        <>
          <PhoneJoystick
            color="#FF3B30"
            label="Player 2 3D Joystick"
            invertForFlip={flipTopPlayer}
            onChange={(dx, dy) => {
              p2Joy.current = { dx, dz: dy };
            }}
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onPointerDown={(e) => { e.preventDefault(); setP2Act(true); }}
              onPointerUp={() => setP2Act(false)}
              onPointerCancel={() => setP2Act(false)}
              onPointerLeave={() => setP2Act(false)}
              className={`min-w-[82px] py-3.5 px-4 rounded-xl border-[3px] border-zinc-950 font-display font-bold text-sm touch-none cursor-pointer ${
                p2InDunk || p2NearRim
                  ? 'bg-[#FFC107] text-zinc-950 shadow-[0_4px_0_#111]'
                  : ballHolder === 2
                    ? 'bg-[#FF3B30] text-white shadow-[0_4px_0_#111]'
                    : 'bg-rose-800 text-white shadow-[0_4px_0_#111]'
              } ${p2ActHeld ? 'translate-y-0.5 brightness-110' : ''}`}
            >
              {p2Label}
            </button>
            <button
              type="button"
              onPointerDown={(e) => { e.preventDefault(); p2Jump.current.queued = true; p2Jump.current.held = true; }}
              onPointerUp={() => { p2Jump.current.held = false; }}
              onPointerCancel={() => { p2Jump.current.held = false; }}
              onPointerLeave={() => { p2Jump.current.held = false; }}
              className={`py-3.5 px-3.5 rounded-xl border-[3px] border-zinc-950 font-display font-bold text-xs shadow-[0_4px_0_#111] active:translate-y-0.5 touch-none cursor-pointer ${
                p2SubLabel === 'JUKE' ? 'bg-amber-400 text-zinc-950' : 'bg-slate-700 hover:bg-slate-600 text-white'
              }`}
            >
              {p2SubLabel}
            </button>
          </div>
        </>
      }
      bottomControls={
        <>
          <PhoneJoystick
            color="#29B6F6"
            label="Player 1 3D Joystick"
            onChange={(dx, dy) => {
              p1Joy.current = { dx, dz: dy };
            }}
          />
          <button
            type="button"
            onClick={() => {
              audioRef.current.playUiClick();
              setCamMode((m) => (m === 'gta' ? 'tilt' : 'gta'));
            }}
            className="hidden sm:flex px-2.5 py-1.5 rounded-xl bg-slate-800 border border-slate-600 font-mono font-bold text-[10px] text-amber-300 cursor-pointer"
          >
            {camMode === 'gta' ? 'VIEW: TOP' : 'VIEW: TILT'}
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onPointerDown={(e) => { e.preventDefault(); setP1Act(true); }}
              onPointerUp={() => setP1Act(false)}
              onPointerCancel={() => setP1Act(false)}
              onPointerLeave={() => setP1Act(false)}
              className={`min-w-[82px] py-3.5 px-4 rounded-xl border-[3px] border-zinc-950 font-display font-bold text-sm touch-none cursor-pointer ${
                p1InDunk || p1NearRim
                  ? 'bg-[#FFC107] text-zinc-950 shadow-[0_4px_0_#111]'
                  : ballHolder === 1
                    ? 'bg-[#29B6F6] text-zinc-950 shadow-[0_4px_0_#111]'
                    : 'bg-sky-700 text-white shadow-[0_4px_0_#111]'
              } ${p1ActHeld ? 'translate-y-0.5 brightness-110' : ''}`}
            >
              {p1Label}
            </button>
            <button
              type="button"
              onPointerDown={(e) => { e.preventDefault(); p1Jump.current.queued = true; p1Jump.current.held = true; }}
              onPointerUp={() => { p1Jump.current.held = false; }}
              onPointerCancel={() => { p1Jump.current.held = false; }}
              onPointerLeave={() => { p1Jump.current.held = false; }}
              className={`py-3.5 px-3.5 rounded-xl border-[3px] border-zinc-950 font-display font-bold text-xs shadow-[0_4px_0_#111] active:translate-y-0.5 touch-none cursor-pointer ${
                p1SubLabel === 'JUKE' ? 'bg-amber-400 text-zinc-950' : 'bg-slate-700 hover:bg-slate-600 text-white'
              }`}
            >
              {p1SubLabel}
            </button>
          </div>
        </>
      }
      centerContent={
        <div className="relative w-full h-full rounded-2xl overflow-hidden border-[3px] border-[#232A32] shadow-[0_6px_0_#232A32] bg-[#DCE8F3]">
          <div ref={mountRef} className="w-full h-full" />
          {/* Compact Top-Right View Toggle on Mobile */}
          <button
            type="button"
            onClick={() => {
              audioRef.current.playUiClick();
              setCamMode((m) => (m === 'gta' ? 'tilt' : 'gta'));
            }}
            className="sm:hidden absolute top-2 right-2 px-2 py-1 rounded-lg bg-[#FFFFFF]/95 border-2 border-[#232A32] shadow-[0_2px_0_#232A32] font-mono font-bold text-[10px] text-[#232A32] cursor-pointer"
          >
            {camMode === 'gta' ? 'TOP' : 'TILT'}
          </button>
          {/* Floating Popups */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            {popups.map((p) => (
              <div
                key={p.id}
                style={{
                  left: `${p.xPct}%`,
                  top: `${p.yPct}%`,
                  color: p.color,
                  opacity: Math.min(1, p.life / 0.35),
                  transform: 'translate(-50%, -50%)',
                  textShadow: '0 3px 0 #111, 2px 0 0 #111, -2px 0 0 #111, 0 -2px 0 #111',
                }}
                className="absolute font-display font-black text-xl sm:text-2xl whitespace-nowrap"
              >
                {p.text}
              </div>
            ))}
          </div>
        </div>
      }
    />
  );
};
