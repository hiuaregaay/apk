import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { addStudioLightRig, createArcadeThree, createBurstPool } from '../../../three/arcadeThree';
import { createContactShadowTexture } from '../basketball3d/assets';
import { PhoneJoystick } from '../../components/PhoneJoystick';
import { SplitPhoneFrame } from '../../components/SplitPhoneFrame';
import { TwoPlayerGameProps } from '../../TwoPlayerProps';
import {
  SQ_BOT_GOAL_Z,
  SQ_COURT_L,
  SQ_COURT_W,
  SQ_PILLARS,
  SQ_THREE_PT_RADIUS,
  SQ_TOP_GOAL_Z,
  SquadGoalRig,
  SquadPlayerRig,
  createProjectileMesh,
  createSquadArenaEnvironment,
  createSquadGoalAssembly,
  createSquadPlayerRig,
  updateSquadScoreboard,
} from './squadSportAssets';
import { SquadSportTheme } from './squadSportThemes';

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

interface SquadPhys {
  /** Global player slot 0..7 (0..3 = Blue team 1, 4..7 = Red team 2) */
  idx: number;
  team: 1 | 2;
  jersey: number; // 1..4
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
  cutSeed: number;
  rig: SquadPlayerRig;
}

interface SquadCourtEngineProps extends TwoPlayerGameProps {
  theme: SquadSportTheme;
}

export const SquadCourtEngine: React.FC<SquadCourtEngineProps> = ({
  theme,
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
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

  const [uiState, setUiState] = useState({
    holderTeam: null as 1 | 2 | null,
    p1Jersey: 1,
    p2Jersey: 1,
    p1PassTo: 2,
    p2PassTo: 2,
    p1Near: false,
    p2Near: false,
    p1Dunk: false,
    p2Dunk: false,
    p1Poss: false,
    p2Poss: false,
  });
  const [p1ActHeld, setP1ActHeld] = useState(false);
  const [p2ActHeld, setP2ActHeld] = useState(false);
  const [popups, setPopups] = useState<PopupItem[]>([]);

  const p1Joy = useRef({ dx: 0, dz: 0 });
  const p2Joy = useRef({ dx: 0, dz: 0 });
  const p1Jump = useRef({ held: false, queued: false });
  const p2Jump = useRef({ held: false, queued: false });
  const p1PassQueued = useRef(false);
  const p2PassQueued = useRef(false);
  const p1ActRef = useRef(false);
  const p2ActRef = useRef(false);
  const keysRef = useRef<Set<string>>(new Set());

  const setP1Act = (down: boolean) => {
    p1ActRef.current = down;
    setP1ActHeld(down);
  };
  const setP2Act = (down: boolean) => {
    p2ActRef.current = down;
    setP2ActHeld(down);
  };

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (!keysRef.current.has(k)) {
        if (k === ' ') p1Jump.current.queued = true;
        if (k === '/') p2Jump.current.queued = true;
        if (k === 'q' || k === 'r') p1PassQueued.current = true;
        if (k === 'l' || k === '.') p2PassQueued.current = true;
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

    const GRAVITY = theme.flatFlight ? 15.5 : 24.5;
    const BASE_GRAVITY = 24.5;
    const WIN_SCORE = theme.winScore;
    const SHOT_CLOCK_MAX = theme.shotClockSec;

    const handle = createArcadeThree(container, theme.bgHex, theme.bgHex, {
      fogNear: 32,
      fogFar: 74,
    });
    const { renderer, scene, isSoftwareGl } = handle;

    const initW = Math.max(240, container.clientWidth);
    const initH = Math.max(240, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(46, initW / initH, 0.2, 130);
    camera.position.set(0, 24.8, 1.0);
    camera.lookAt(0, 0, 0);

    addStudioLightRig(scene, {
      keyPos: [8, 22, 6],
      keyColor: 0xfff1d6,
      keyIntensity: 2.0,
      hemiSky: 0xcbe5ff,
      hemiGround: 0x3b2a1a,
      hemiIntensity: 1.0,
      rimColor: theme.blueAccentHex,
    });

    const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    const { refs: arena, disposeFloorTex } = createSquadArenaEnvironment(scene, theme, maxAniso);
    const shadowTex = createContactShadowTexture();

    const topGoal: SquadGoalRig = createSquadGoalAssembly(false, theme);
    const botGoal: SquadGoalRig = createSquadGoalAssembly(true, theme);
    scene.add(topGoal.root, botGoal.root);

    const { mesh: ballMesh, radius: BALL_R, disposeTex: disposeBallTex } = createProjectileMesh(
      theme,
      maxAniso,
    );
    scene.add(ballMesh);

    const ballShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.95),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.65 }),
    );
    ballShadow.rotation.x = -Math.PI / 2;
    ballShadow.position.y = 0.018;
    scene.add(ballShadow);

    // 8 Squad Players: 0..3 = Blue (Team 1), 4..7 = Red (Team 2)
    const blueSlots: SquadPhys[] = [];
    const redSlots: SquadPhys[] = [];
    const allPlayers: SquadPhys[] = [];
    for (let j = 0; j < 4; j++) {
      const rigB = createSquadPlayerRig(1, j + 1, theme, shadowTex);
      scene.add(rigB.root);
      const bp: SquadPhys = {
        idx: j,
        team: 1,
        jersey: j + 1,
        x: 0,
        y: 0,
        z: 3,
        vx: 0,
        vy: 0,
        vz: 0,
        yaw: Math.PI / 2,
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
        runPhase: j * 0.9,
        cutSeed: j * 1.7,
        rig: rigB,
      };
      blueSlots.push(bp);
      allPlayers.push(bp);

      const rigR = createSquadPlayerRig(2, j + 1, theme, shadowTex);
      scene.add(rigR.root);
      const rp: SquadPhys = {
        idx: 4 + j,
        team: 2,
        jersey: j + 1,
        x: 0,
        y: 0,
        z: -3,
        vx: 0,
        vy: 0,
        vz: 0,
        yaw: -Math.PI / 2,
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
        runPhase: j * 0.9 + 0.4,
        cutSeed: j * 2.1 + 0.5,
        rig: rigR,
      };
      redSlots.push(rp);
      allPlayers.push(rp);
    }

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
      const targetRing = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.56, 24), ringMat);
      targetRing.rotation.x = -Math.PI / 2;
      group.add(targetRing);
      const groundDropMat = new THREE.MeshBasicMaterial({
        color: teamHex,
        transparent: true,
        opacity: 0.38,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const groundDrop = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.34, 18), groundDropMat);
      groundDrop.rotation.x = -Math.PI / 2;
      group.add(groundDrop);
      scene.add(group);
      return { group, dots, dotMat, targetRing, ringMat, groundDrop, groundDropMat };
    };
    const arc1 = makeArcRig(theme.blueAccentHex);
    const arc2 = makeArcRig(theme.redAccentHex);

    const burstPool = createBurstPool(scene, 42, 0.14);
    if (!isSoftwareGl) renderer.compile(scene, camera);

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        handle.resize(
          Math.max(180, entry.contentRect.width),
          Math.max(180, entry.contentRect.height),
          camera,
        );
      }
    });
    ro.observe(container);

    const teamScores = { 1: 0, 2: 0 };
    const activeSlot: { 1: number; 2: number } = { 1: 0, 2: 0 };

    const ball = {
      x: 0,
      y: 4.5,
      z: 0,
      vx: 0,
      vy: 1,
      vz: 0,
      holderIdx: null as number | null,
      pickupCd: 0.25,
      lastShooterTeam: null as 1 | 2 | null,
      passTargetIdx: null as number | null,
      passLockTimer: 0,
      shotValue: 2 as 2 | 3,
      hitRim: false,
      scored: false,
    };

    let shotClock = SHOT_CLOCK_MAX;
    let lastBoardClock = -1;
    let lastBoardScore = '';
    let resetTimer = 0;
    let nextInboundTeam: 1 | 2 | null = null;
    let ended = false;
    let shake = 0;
    let animTime = 0;
    let crowdExcited = 0;
    let cpuActionCd = 0.5;
    let cpuWantRange = 0.5;
    let prevP1Act = false;
    let prevP2Act = false;
    let popupId = 1;
    const activePopups: PopupItem[] = [];
    let camY = 24.8;
    let camZ = 1.0;
    let lookZ = 0;

    onScoreRef.current(0, 0, `First to ${WIN_SCORE} · ${theme.tagline}`);

    const spawnBurst3D = (x: number, y: number, z: number, colorHex: number, count = 12) => {
      burstPool.spawn(x, y, z, colorHex, count, 5.2);
    };

    let popupSyncTimer = 0;
    const spawnPopup = (text: string, wx: number, wy: number, wz: number, color: string) => {
      _projVec.set(wx, wy, wz).project(camera);
      const xPct = Math.max(15, Math.min(85, (_projVec.x * 0.5 + 0.5) * 100));
      const yPct = Math.max(14, Math.min(86, (-_projVec.y * 0.5 + 0.5) * 100));
      activePopups.push({ id: popupId++, text, xPct, yPct, color, life: 1.0 });
      if (activePopups.length > 5) activePopups.shift();
      setPopups([...activePopups]);
    };

    const getTeamRoster = (team: 1 | 2) => (team === 1 ? blueSlots : redSlots);
    const getControlled = (team: 1 | 2) => getTeamRoster(team)[activeSlot[team]];

    const resetPositions = (inboundTeam: 1 | 2 | null) => {
      const blueForm = [
        [0, 3.2],
        [-3.8, 4.4],
        [3.8, 4.4],
        [0, 6.4],
      ];
      const redForm = [
        [0, -3.2],
        [-3.8, -4.4],
        [3.8, -4.4],
        [0, -6.4],
      ];
      for (let j = 0; j < 4; j++) {
        const bp = blueSlots[j];
        bp.x = blueForm[j][0];
        bp.y = 0;
        bp.z = inboundTeam === 1 && j === 0 ? 5.6 : blueForm[j][1];
        bp.vx = 0; bp.vy = 0; bp.vz = 0;
        bp.yaw = Math.PI / 2;
        bp.grounded = true;
        bp.charging = false; bp.shotPower = 0; bp.aimOffset = 0;
        bp.stealTimer = 0; bp.jukeTimer = 0; bp.dunkAnim = 0;

        const rp = redSlots[j];
        rp.x = redForm[j][0];
        rp.y = 0;
        rp.z = inboundTeam === 2 && j === 0 ? -5.6 : redForm[j][1];
        rp.vx = 0; rp.vy = 0; rp.vz = 0;
        rp.yaw = -Math.PI / 2;
        rp.grounded = true;
        rp.charging = false; rp.shotPower = 0; rp.aimOffset = 0;
        rp.stealTimer = 0; rp.jukeTimer = 0; rp.dunkAnim = 0;
      }

      activeSlot[1] = 0;
      activeSlot[2] = 0;
      ball.holderIdx = inboundTeam === 1 ? blueSlots[0].idx : inboundTeam === 2 ? redSlots[0].idx : null;
      ball.x = 0;
      ball.y = inboundTeam ? 1.5 : 4.8;
      ball.z = inboundTeam === 1 ? blueSlots[0].z - 0.6 : inboundTeam === 2 ? redSlots[0].z + 0.6 : 0;
      ball.vx = 0;
      ball.vy = inboundTeam ? 0 : 1.4;
      ball.vz = 0;
      ball.pickupCd = inboundTeam ? 0 : 0.25;
      ball.lastShooterTeam = null;
      ball.passTargetIdx = null;
      ball.passLockTimer = 0;
      ball.hitRim = false;
      ball.scored = false;
      shotClock = SHOT_CLOCK_MAX;
    };

    resetPositions(null);

    const isNearGoal = (pl: SquadPhys) => {
      const hz = pl.team === 1 ? SQ_TOP_GOAL_Z : SQ_BOT_GOAL_Z;
      return Math.hypot(pl.x, pl.z - hz) < 3.0;
    };

    const canFinishClose = (pl: SquadPhys) => {
      if (ball.holderIdx !== pl.idx) return false;
      if (theme.allowEndzoneRush) {
        const hz = pl.team === 1 ? SQ_TOP_GOAL_Z : SQ_BOT_GOAL_Z;
        return Math.abs(pl.x) < 2.5 && Math.abs(pl.z - hz) < 2.8;
      }
      return !pl.grounded && isNearGoal(pl);
    };

    // Pick best open AI teammate to pass to (weighted by joystick direction if held!)
    const pickPassTarget = (passer: SquadPhys, aimX: number, aimZ: number): SquadPhys => {
      const mates = getTeamRoster(passer.team).filter((m) => m.idx !== passer.idx);
      const aimLen = Math.hypot(aimX, aimZ);
      const attackDirZ = passer.team === 1 ? -1 : 1;
      let best = mates[0];
      let bestScore = -1e9;
      for (const m of mates) {
        const dx = m.x - passer.x;
        const dz = m.z - passer.z;
        const dist = Math.max(0.4, Math.hypot(dx, dz));
        let score = 0;
        if (aimLen > 0.22) {
          const dot = (dx / dist) * (aimX / aimLen) + (dz / dist) * (aimZ / aimLen);
          score += dot * 12;
        } else {
          // Reward teammates closer to target goal and comfortably spaced
          score += dz * attackDirZ * 1.1;
        }
        // Check openness from opposing defenders
        const foes = getTeamRoster(passer.team === 1 ? 2 : 1);
        let minFoe = 99;
        for (const f of foes) {
          const fd = Math.hypot(f.x - m.x, f.z - m.z);
          if (fd < minFoe) minFoe = fd;
        }
        score += Math.min(4.0, minFoe) * 1.3;
        if (score > bestScore) {
          bestScore = score;
          best = m;
        }
      }
      return best;
    };

    // Pass ball to an AI teammate AND immediately switch control of that character to the player!
    const executePassAndTakeControl = (passer: SquadPhys, target: SquadPhys, isHumanTeam: boolean) => {
      passer.charging = false;
      passer.shotPower = 0;
      passer.aimOffset = 0;
      passer.shootAnim = 0.28;

      const leadX = THREE.MathUtils.clamp(target.x + target.vx * 0.22, -SQ_COURT_W / 2 + 0.9, SQ_COURT_W / 2 - 0.9);
      const leadZ = THREE.MathUtils.clamp(target.z + target.vz * 0.22, -SQ_COURT_L / 2 + 0.9, SQ_COURT_L / 2 - 0.9);
      const startX = passer.x;
      const startY = passer.y + 1.65;
      const startZ = passer.z;
      const dist = Math.hypot(leadX - startX, leadZ - startZ);
      const flightTime = Math.max(0.2, Math.min(0.55, 0.16 + dist * 0.036));

      ball.holderIdx = null;
      ball.x = startX;
      ball.y = startY;
      ball.z = startZ;
      ball.vx = (leadX - startX) / flightTime;
      ball.vz = (leadZ - startZ) / flightTime;
      ball.vy = (1.35 - startY + 0.5 * GRAVITY * flightTime * flightTime) / flightTime;
      ball.pickupCd = 0.09;
      ball.lastShooterTeam = null;
      ball.passTargetIdx = target.idx;
      ball.passLockTimer = 0.7;
      ball.scored = false;

      // THE CORE MECHANIC: Immediately take control of the AI teammate you passed to!
      activeSlot[passer.team] = target.jersey - 1;
      audioRef.current.playDash();
      spawnBurst3D(target.x, 0.35, target.z, 0x4ade80, 10);
      if (isHumanTeam) {
        spawnPopup(`${theme.scoreTerms.pass} → #${target.jersey}`, target.x, target.y + 2.8, target.z, '#4ade80');
      }
    };

    const switchDefenderToClosestBall = (team: 1 | 2) => {
      const mates = getTeamRoster(team);
      let bestSlot = activeSlot[team];
      let bestDist = 1e9;
      for (let i = 0; i < mates.length; i++) {
        if (i === activeSlot[team]) continue;
        const d = Math.hypot(mates[i].x - ball.x, mates[i].z - ball.z);
        if (d < bestDist) {
          bestDist = d;
          bestSlot = i;
        }
      }
      activeSlot[team] = bestSlot;
      const sw = mates[bestSlot];
      audioRef.current.playUiClick();
      spawnBurst3D(sw.x, 0.25, sw.z, 0xfacc15, 6);
    };

    const computeShotPlan = (pl: SquadPhys, power: number, aimOff: number) => {
      const hz = pl.team === 1 ? SQ_TOP_GOAL_Z : SQ_BOT_GOAL_Z;
      const dxGoal = -pl.x;
      const dzGoal = hz - pl.z;
      const distToGoal = Math.max(0.5, Math.hypot(dxGoal, dzGoal));
      const dirX = dxGoal / distToGoal;
      const dirZ = dzGoal / distToGoal;
      const perpX = -dirZ;
      const perpZ = dirX;

      const range = 1.6 + THREE.MathUtils.clamp(power, 0, 1) * 14.2;
      const startX = pl.x + dirX * 0.52;
      const startY = pl.y + 2.15;
      const startZ = pl.z + dirZ * 0.52;
      const tx = startX + dirX * range + perpX * aimOff * 2.2;
      const tz = startZ + dirZ * range + perpZ * aimOff * 2.2;
      const ty = theme.goalHeight + (theme.goalMode === 'polo_cage' ? -0.4 : 0.08);
      const flightDist = Math.hypot(tx - startX, tz - startZ);
      const flightTime = Math.max(
        0.44,
        Math.min(1.15, (theme.flatFlight ? 0.34 : 0.44) + flightDist * (theme.flatFlight ? 0.042 : 0.055)),
      );
      const vx = (tx - startX) / flightTime;
      const vz = (tz - startZ) / flightTime;
      const vy = (ty - startY + 0.5 * GRAVITY * flightTime * flightTime) / flightTime;
      const distErr = Math.hypot(tx - 0, tz - hz);
      return { startX, startY, startZ, tx, ty, tz, vx, vy, vz, flightTime, distErr, distToGoal };
    };

    const launchShot = (pl: SquadPhys, power: number, aimOff: number) => {
      const hz = pl.team === 1 ? SQ_TOP_GOAL_Z : SQ_BOT_GOAL_Z;
      const rad = Math.hypot(pl.x, pl.z - hz);
      const is3pt = rad >= SQ_THREE_PT_RADIUS;
      const plan = computeShotPlan(pl, power, aimOff);

      const foes = getTeamRoster(pl.team === 1 ? 2 : 1);
      let contested = false;
      for (const foe of foes) {
        if (Math.hypot(foe.x - pl.x, foe.z - pl.z) < 2.2 && (!foe.grounded || foe.y + 0.3 >= pl.y)) {
          contested = true;
          break;
        }
      }
      const spreadX = contested ? (Math.random() - 0.5) * 0.9 : (Math.random() - 0.5) * 0.12;
      const spreadZ = contested ? (Math.random() - 0.5) * 0.9 : (Math.random() - 0.5) * 0.12;
      const tx = plan.tx + spreadX;
      const tz = plan.tz + spreadZ;
      const flightTime = plan.flightTime;

      ball.holderIdx = null;
      ball.passTargetIdx = null;
      ball.x = plan.startX;
      ball.y = plan.startY;
      ball.z = plan.startZ;
      ball.vx = (tx - plan.startX) / flightTime;
      ball.vz = (tz - plan.startZ) / flightTime;
      ball.vy = (plan.ty - plan.startY + 0.5 * GRAVITY * flightTime * flightTime) / flightTime;
      ball.pickupCd = 0.36;
      ball.lastShooterTeam = pl.team;
      ball.shotValue = is3pt ? 3 : 2;
      ball.hitRim = false;
      ball.scored = false;

      pl.charging = false;
      pl.shotPower = 0;
      pl.aimOffset = 0;
      pl.shootAnim = 0.36;
      audioRef.current.playJump();

      if (contested) {
        spawnPopup('CONTESTED!', pl.x, pl.y + 3.0, pl.z, '#fb7185');
      } else if (plan.distErr < 0.45) {
        spawnPopup(is3pt ? 'ON TARGET +3!' : 'LOCKED IN!', pl.x, pl.y + 3.0, pl.z, '#facc15');
      }
    };

    const performCloseFinish = (pl: SquadPhys, isDunkSlam: boolean) => {
      const isBlue = pl.team === 1;
      const hz = isBlue ? SQ_TOP_GOAL_Z : SQ_BOT_GOAL_Z;
      const goal = isBlue ? topGoal : botGoal;

      if (isDunkSlam) {
        ball.holderIdx = null;
        ball.passTargetIdx = null;
        ball.x = 0;
        ball.y = theme.goalHeight - 0.1;
        ball.z = hz;
        ball.vx = 0;
        ball.vy = -6.0;
        ball.vz = isBlue ? -0.35 : 0.35;
        ball.lastShooterTeam = pl.team;
        ball.scored = true;
        ball.pickupCd = 1.1;

        pl.charging = false;
        pl.shotPower = 0;
        pl.aimOffset = 0;
        pl.dunkAnim = 0.45;
        pl.x = 0;
        pl.y = Math.max(0.4, theme.goalHeight - 1.5);
        pl.z = hz + (isBlue ? 0.9 : -0.9);
        pl.vy = -2.2;

        const pts = theme.allowEndzoneRush ? 3 : 2;
        teamScores[pl.team] += pts;
        goal.rimDip = 0.24;
        goal.swayV = isBlue ? -7 : 7;
        shake = 0.45;
        crowdExcited = 1.6;
        onScoreRef.current(teamScores[1], teamScores[2], `First to ${WIN_SCORE} · ${theme.scoreTerms.close}`);
        audioRef.current.playGoal();
        audioRef.current.playExplosion();
        spawnBurst3D(0, theme.goalHeight, hz, 0xfacc15, 22);
        spawnPopup(theme.scoreTerms.close, 0, theme.goalHeight + 1.2, hz + (isBlue ? 1.8 : -1.8), '#facc15');

        if (teamScores[pl.team] >= WIN_SCORE) {
          ended = true;
          audioRef.current.playVictory();
          setTimeout(() => {
            onGameOverRef.current(
              pl.team,
              `${isBlue ? 'Blue Squad (P1)' : modeRef.current === 'vs_cpu' ? 'CPU Squad' : 'Red Squad (P2)'} wins ${theme.title}!`,
              teamScores[1],
              teamScores[2],
            );
          }, 700);
        } else {
          resetTimer = 1.15;
          nextInboundTeam = isBlue ? 2 : 1;
        }
        return;
      }

      // Close layup / flick / chip
      const foes = getTeamRoster(isBlue ? 2 : 1);
      const contested = foes.some((f) => Math.hypot(f.x - pl.x, f.z - pl.z) < 1.9);
      const err = contested ? (Math.random() - 0.5) * 0.78 : (Math.random() - 0.5) * 0.14;
      const rad = Math.hypot(pl.x, pl.z - hz);
      const flightTime = Math.max(0.4, 0.32 + rad * 0.055);
      const tz = hz + (isBlue ? -0.15 : 0.15) + (contested ? err * 0.5 : 0);

      ball.holderIdx = null;
      ball.passTargetIdx = null;
      ball.x = pl.x;
      ball.y = pl.y + 2.1;
      ball.z = pl.z;
      ball.vx = (err - pl.x) / flightTime;
      ball.vz = (tz - pl.z) / flightTime;
      ball.vy = (theme.goalHeight + 0.12 - ball.y + 0.5 * GRAVITY * flightTime * flightTime) / flightTime;
      ball.pickupCd = 0.32;
      ball.lastShooterTeam = pl.team;
      ball.shotValue = 2;
      ball.hitRim = false;
      ball.scored = false;

      pl.charging = false;
      pl.shotPower = 0;
      pl.aimOffset = 0;
      pl.shootAnim = 0.34;
      pl.vy = Math.max(pl.vy, 6.0);
      pl.grounded = false;
      audioRef.current.playJump();
      spawnPopup(contested ? 'CONTESTED!' : `${theme.scoreTerms.closeLabel}!`, pl.x, pl.y + 3.0, pl.z, '#38bdf8');
    };

    const scoreGoal = (scorerTeam: 1 | 2, hz: number, pts: 2 | 3, swish: boolean) => {
      const goal = scorerTeam === 1 ? topGoal : botGoal;
      teamScores[scorerTeam] += pts;
      ball.scored = true;
      goal.swayV = scorerTeam === 1 ? -6 : 6;
      goal.rimDip = swish ? 0.04 : 0.14;
      shake = pts === 3 ? 0.36 : 0.2;
      crowdExcited = 1.6;

      const label = pts === 3 ? theme.scoreTerms.threePt : theme.scoreTerms.twoPt;
      spawnPopup(label, 0, theme.goalHeight + 1.2, hz + (scorerTeam === 1 ? 1.6 : -1.6), swish ? '#4ade80' : '#facc15');
      spawnBurst3D(0, theme.goalHeight, hz, swish ? 0x4ade80 : 0xfacc15, swish ? 22 : 14);
      audioRef.current.playGoal();
      if (swish) audioRef.current.playPowerup();
      onScoreRef.current(teamScores[1], teamScores[2], `First to ${WIN_SCORE} · ${label}`);

      if (teamScores[scorerTeam] >= WIN_SCORE) {
        ended = true;
        audioRef.current.playVictory();
        setTimeout(() => {
          onGameOverRef.current(
            scorerTeam,
            `${scorerTeam === 1 ? 'Blue Squad (P1)' : modeRef.current === 'vs_cpu' ? 'CPU Squad' : 'Red Squad (P2)'} reached ${teamScores[scorerTeam]} points!`,
            teamScores[1],
            teamScores[2],
          );
        }, 720);
      } else {
        resetTimer = 1.15;
        nextInboundTeam = scorerTeam === 1 ? 2 : 1;
      }
    };

    // Smart AI steering for all non-controlled squad characters (+ CPU Red active handler in vs_cpu)
    const computeAiControls = (pl: SquadPhys) => {
      let mx = 0;
      let mz = 0;
      let wantJump = false;
      let wantAct = false;
      let wantPass = false;

      const holder = ball.holderIdx !== null ? allPlayers[ball.holderIdx] : null;
      const myTeamAttackDirZ = pl.team === 1 ? -1 : 1;
      const myTargetGoalZ = pl.team === 1 ? SQ_TOP_GOAL_Z : SQ_BOT_GOAL_Z;
      const myDefendGoalZ = pl.team === 1 ? SQ_BOT_GOAL_Z : SQ_TOP_GOAL_Z;
      const foes = getTeamRoster(pl.team === 1 ? 2 : 1);

      if (holder && holder.idx === pl.idx) {
        // CPU is holding ball (only occurs in vs_cpu for Team Red)
        const distToGoal = Math.hypot(pl.x, pl.z - myTargetGoalZ);
        if (pl.charging) {
          wantAct = pl.shotPower < cpuWantRange;
        } else {
          const nearestFoe = foes.reduce((acc, f) => {
            const d = Math.hypot(f.x - pl.x, f.z - pl.z);
            return d < acc ? d : acc;
          }, 99);
          if (nearestFoe < 1.9 && cpuActionCd <= 0 && Math.random() < 0.45) {
            wantPass = true;
            cpuActionCd = 0.7;
          } else if (distToGoal < 2.65) {
            mz = myTeamAttackDirZ * 0.6;
            mx = -pl.x * 0.4;
            wantJump = pl.grounded;
            wantAct = !pl.grounded || theme.allowEndzoneRush;
          } else if (distToGoal < 6.8 && cpuActionCd <= 0) {
            wantAct = true;
            cpuWantRange = THREE.MathUtils.clamp((distToGoal - 1.6) / 14.2, 0.08, 0.94) + (Math.random() - 0.5) * 0.08;
            cpuActionCd = 0.75 + Math.random() * 0.5;
          } else {
            mz = myTeamAttackDirZ * 0.85;
            mx = Math.sin(animTime * 1.4 + pl.cutSeed) * 0.55 - pl.x * 0.14;
          }
        }
      } else if (holder && holder.team === pl.team) {
        // OFFENSE AI TEAMMATE: Spread cleanly across 4 court lanes & cut open for passes!
        const laneSpots: [number, number][] = [
          [-4.2, holder.z + myTeamAttackDirZ * 3.0],
          [4.2, holder.z + myTeamAttackDirZ * 3.0],
          [-2.6, myTargetGoalZ - myTeamAttackDirZ * 4.4],
          [2.6, myTargetGoalZ - myTeamAttackDirZ * 4.4],
        ];
        const spot = laneSpots[(pl.jersey - 1) % 4];
        const cutWave = Math.sin(animTime * 1.6 + pl.cutSeed) * 1.8;
        const tx = THREE.MathUtils.clamp(spot[0] + cutWave * 0.6, -SQ_COURT_W / 2 + 1.1, SQ_COURT_W / 2 - 1.1);
        const tz = THREE.MathUtils.clamp(spot[1] + Math.cos(animTime * 1.2 + pl.cutSeed) * 1.4, -SQ_COURT_L / 2 + 1.2, SQ_COURT_L / 2 - 1.2);
        mx = THREE.MathUtils.clamp((tx - pl.x) * 0.85, -1, 1);
        mz = THREE.MathUtils.clamp((tz - pl.z) * 0.85, -1, 1);
      } else if (holder && holder.team !== pl.team) {
        // DEFENSE AI: Guard assigned matchup between opponent and defended goal!
        const matchup = foes[(pl.jersey - 1) % 4];
        const gx = matchup.x * 0.9;
        const gz = THREE.MathUtils.lerp(matchup.z, myDefendGoalZ, 0.25);
        mx = THREE.MathUtils.clamp((gx - pl.x) * 0.95, -1, 1);
        mz = THREE.MathUtils.clamp((gz - pl.z) * 0.95, -1, 1);
        const distBall = Math.hypot(holder.x - pl.x, holder.z - pl.z);
        if ((holder.charging || !holder.grounded) && distBall < 2.2 && pl.grounded) wantJump = true;
        if (distBall < 1.8 && pl.stealCd <= 0 && Math.random() < 0.025) wantAct = true;
      } else {
        // LOOSE BALL: Nearest AI teammate chases the ball, others position mid-lane
        const mates = getTeamRoster(pl.team);
        let isClosest = true;
        const myDist = Math.hypot(ball.x - pl.x, ball.z - pl.z);
        for (const m of mates) {
          if (m.idx === pl.idx) continue;
          if (Math.hypot(ball.x - m.x, ball.z - m.z) < myDist - 0.15) {
            isClosest = false;
            break;
          }
        }
        if (isClosest || ball.passTargetIdx === pl.idx) {
          mx = THREE.MathUtils.clamp((ball.x - pl.x) * 1.25, -1, 1);
          mz = THREE.MathUtils.clamp((ball.z - pl.z) * 1.25, -1, 1);
          if (ball.y > 2.2 && myDist < 1.5 && pl.grounded) wantJump = true;
        } else {
          const sx = (pl.jersey % 2 === 0 ? 3.2 : -3.2);
          const sz = myDefendGoalZ * 0.4;
          mx = THREE.MathUtils.clamp((sx - pl.x) * 0.65, -1, 1);
          mz = THREE.MathUtils.clamp((sz - pl.z) * 0.65, -1, 1);
        }
      }

      return { mx, mz, wantJump, wantAct, wantPass };
    };

    const stepPlayer = (
      pl: SquadPhys,
      mx: number,
      mz: number,
      wantJump: boolean,
      actHeld: boolean,
      prevAct: boolean,
      wantPass: boolean,
      isHuman: boolean,
      dt: number,
    ) => {
      const actPressed = actHeld && !prevAct;
      const actReleased = !actHeld && prevAct;

      if (pl.stealCd > 0) pl.stealCd -= dt;
      if (pl.stealTimer > 0) pl.stealTimer -= dt;
      if (pl.jukeCd > 0) pl.jukeCd -= dt;
      if (pl.jukeTimer > 0) pl.jukeTimer -= dt;
      if (pl.shootAnim > 0) pl.shootAnim -= dt;
      if (pl.dunkAnim > 0) pl.dunkAnim -= dt;

      const hasBall = ball.holderIdx === pl.idx;
      const baseSpd = isHuman ? 7.2 : 5.75;
      const spd = hasBall ? (pl.charging ? 1.3 : baseSpd * theme.carrierSpeedMult) : baseSpd;

      // PASS / SWITCH CHECK
      if (wantPass && isHuman) {
        if (hasBall) {
          const tgt = pickPassTarget(pl, mx, mz);
          executePassAndTakeControl(pl, tgt, true);
          return;
        }
        const holder = ball.holderIdx !== null ? allPlayers[ball.holderIdx] : null;
        if (!holder || holder.team !== pl.team) {
          switchDefenderToClosestBall(pl.team);
          return;
        }
      } else if (wantPass && !isHuman && hasBall) {
        const tgt = pickPassTarget(pl, 0, 0);
        executePassAndTakeControl(pl, tgt, false);
        return;
      }

      if (pl.stealTimer > 0) {
        pl.vx = Math.cos(pl.yaw) * 12.6;
        pl.vz = -Math.sin(pl.yaw) * 12.6;
      } else if (pl.jukeTimer > 0) {
        const jDirX = Math.abs(mx) + Math.abs(mz) > 0.1 ? mx : Math.cos(pl.yaw);
        const jDirZ = Math.abs(mx) + Math.abs(mz) > 0.1 ? mz : -Math.sin(pl.yaw);
        const jLen = Math.max(0.01, Math.hypot(jDirX, jDirZ));
        pl.vx = (jDirX / jLen) * 13.4;
        pl.vz = (jDirZ / jLen) * 13.4;
      } else if (theme.waterGlide) {
        pl.vx = THREE.MathUtils.damp(pl.vx, mx * spd, 7.5, dt);
        pl.vz = THREE.MathUtils.damp(pl.vz, mz * spd, 7.5, dt);
      } else {
        pl.vx = mx * spd;
        pl.vz = mz * spd;
      }

      const moveMag = Math.hypot(pl.vx, pl.vz);
      if (moveMag > 0.4 && pl.grounded) pl.runPhase += moveMag * dt * 2.2;

      if (hasBall) {
        const hz = pl.team === 1 ? SQ_TOP_GOAL_Z : SQ_BOT_GOAL_Z;
        pl.yaw = Math.atan2(-(hz - pl.z), -pl.x);
      } else if (moveMag > 0.5) {
        pl.yaw = Math.atan2(-pl.vz, pl.vx);
      } else {
        pl.yaw = Math.atan2(-(ball.z - pl.z), ball.x - pl.x);
      }

      if (wantJump) {
        if (hasBall && !isNearGoal(pl) && !pl.charging && pl.jukeCd <= 0) {
          pl.jukeTimer = 0.22;
          pl.jukeCd = 0.8;
          audioRef.current.playDash();
          spawnBurst3D(pl.x, 0.25, pl.z, pl.team === 1 ? theme.blueAccentHex : theme.redAccentHex, 8);
          if (isHuman) spawnPopup(theme.scoreTerms.juke, pl.x, pl.y + 2.7, pl.z, '#facc15');
        } else if (pl.grounded) {
          pl.vy = 10.6;
          pl.grounded = false;
          audioRef.current.playJump();
        }
      }

      pl.vy -= BASE_GRAVITY * dt;
      pl.x = THREE.MathUtils.clamp(pl.x + pl.vx * dt, -SQ_COURT_W / 2 + 0.8, SQ_COURT_W / 2 - 0.8);
      pl.z = THREE.MathUtils.clamp(pl.z + pl.vz * dt, -SQ_COURT_L / 2 + 0.8, SQ_COURT_L / 2 - 0.8);
      pl.y += pl.vy * dt;
      if (pl.y <= 0) {
        pl.y = 0;
        pl.vy = 0;
        pl.grounded = true;
      }

      // Mid-court pillar collision (Volcano Crownball)
      if (theme.hasMidPillars) {
        for (const pil of SQ_PILLARS) {
          const pdx = pl.x - pil.x;
          const pdz = pl.z - pil.z;
          const d = Math.hypot(pdx, pdz);
          const minD = pil.r + 0.58;
          if (d < minD && d > 0.001) {
            pl.x = pil.x + (pdx / d) * minD;
            pl.z = pil.z + (pdz / d) * minD;
          }
        }
      }

      if (hasBall) {
        if (actPressed) {
          if (canFinishClose(pl)) {
            performCloseFinish(pl, true);
            return;
          }
          if (isNearGoal(pl)) {
            performCloseFinish(pl, false);
            return;
          }
          pl.charging = true;
          pl.shotPower = 0.08;
          pl.aimOffset = 0;
        }
        if (pl.charging && actHeld) {
          if (canFinishClose(pl)) {
            performCloseFinish(pl, true);
            return;
          }
          pl.shotPower = Math.min(1, pl.shotPower + dt * 0.92);
          const hz = pl.team === 1 ? SQ_TOP_GOAL_Z : SQ_BOT_GOAL_Z;
          const dxGoal = -pl.x;
          const dzGoal = hz - pl.z;
          const distGoal = Math.max(0.5, Math.hypot(dxGoal, dzGoal));
          const perpX = -dzGoal / distGoal;
          const perpZ = dxGoal / distGoal;
          const steer = mx * perpX + mz * perpZ;
          pl.aimOffset = THREE.MathUtils.clamp(pl.aimOffset + steer * dt * 1.4, -0.85, 0.85);
        }
        if (pl.charging && actReleased) {
          launchShot(pl, pl.shotPower, pl.aimOffset);
        }
      } else {
        pl.charging = false;
        pl.shotPower = 0;
        pl.aimOffset = 0;
        if (actPressed && pl.stealCd <= 0) {
          pl.stealTimer = 0.19;
          pl.stealCd = 0.7;
          audioRef.current.playDash();
          const holder = ball.holderIdx !== null ? allPlayers[ball.holderIdx] : null;
          if (
            holder &&
            holder.team !== pl.team &&
            Math.hypot(pl.x - holder.x, pl.z - holder.z) < 1.95 &&
            Math.abs(pl.y - holder.y) < 1.4
          ) {
            holder.charging = false;
            holder.shotPower = 0;
            holder.aimOffset = 0;
            ball.holderIdx = pl.idx;
            ball.pickupCd = 0.25;
            activeSlot[pl.team] = pl.jersey - 1;
            shotClock = SHOT_CLOCK_MAX;
            audioRef.current.playSlap();
            spawnBurst3D(pl.x, pl.y + 1.2, pl.z, 0xfacc15, 12);
            spawnPopup(theme.scoreTerms.steal, pl.x, pl.y + 2.8, pl.z, pl.team === 1 ? '#38bdf8' : '#fb7185');
          }
        }
      }
    };

    const syncRig = (pl: SquadPhys, arcRig: typeof arc1, passTargetIdx: number | null, dt: number) => {
      const r = pl.rig;
      r.root.position.set(pl.x, 0, pl.z);
      r.bodyGroup.position.y = pl.y + (theme.waterGlide ? Math.sin(animTime * 4 + pl.cutSeed) * 0.06 - 0.35 : 0);
      r.bodyGroup.rotation.y = pl.yaw;
      r.bodyGroup.rotation.z = pl.stealTimer > 0 ? -0.26 : pl.jukeTimer > 0 ? 0.22 : 0;

      const isActive = activeSlot[pl.team] === pl.jersey - 1 && (pl.team === 1 || modeRef.current === 'local_2p');
      r.activeRing.visible = isActive;
      r.activeArrow.visible = isActive;
      if (isActive) {
        r.activeArrow.position.y = pl.y + 2.68 + Math.sin(animTime * 7) * 0.1;
      }

      const isPassTarget = passTargetIdx === pl.idx;
      r.targetRing.visible = isPassTarget;
      if (isPassTarget) {
        const s = 1.0 + Math.sin(animTime * 11) * 0.08;
        r.targetRing.scale.set(s, s, 1);
      }

      const shScale = Math.max(0.45, 1 - pl.y * 0.12);
      r.shadow.scale.set(shScale, shScale, 1);

      const stride = pl.grounded && Math.hypot(pl.vx, pl.vz) > 0.4 ? Math.sin(pl.runPhase) * 0.62 : 0;
      r.leftLeg.rotation.z = pl.grounded ? stride : 0.35;
      r.rightLeg.rotation.z = pl.grounded ? -stride : -0.45;

      const raised = pl.charging || pl.shootAnim > 0 || pl.dunkAnim > 0 || (!pl.grounded && ball.holderIdx !== pl.idx);
      const targetArm = raised
        ? 2.5
        : pl.stealTimer > 0
          ? 1.55
          : ball.holderIdx === pl.idx
            ? 0.85 + Math.sin(animTime * 11) * 0.28
            : 0.35;
      r.rightArm.rotation.z = THREE.MathUtils.damp(r.rightArm.rotation.z, targetArm, 18, dt);
      r.leftArm.rotation.z = THREE.MathUtils.damp(r.leftArm.rotation.z, raised ? 2.35 : -stride * 0.5, 18, dt);

      if (pl.team === 1 ? pl.idx === getControlled(1).idx : pl.idx === getControlled(2).idx) {
        arcRig.group.visible = pl.charging && ball.holderIdx === pl.idx;
        if (arcRig.group.visible) {
          const plan = computeShotPlan(pl, pl.shotPower, pl.aimOffset);
          const onTarget = plan.distErr < theme.goalRadius * 1.15;
          const ringColor = onTarget ? 0xfacc15 : pl.team === 1 ? theme.blueAccentHex : theme.redAccentHex;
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
            dot.scale.setScalar((0.82 + Math.sin(frac * Math.PI) * 0.42) * (onTarget ? 1.15 : 0.9));
          }
          arcRig.targetRing.position.set(plan.tx, theme.goalHeight + 0.04, plan.tz);
          arcRig.targetRing.scale.setScalar(onTarget ? 1.14 + Math.sin(animTime * 16) * 0.08 : 0.95);
          arcRig.groundDrop.position.set(plan.tx, 0.03, plan.tz);
        }
      }
    };

    let uiSyncTimer = 0;
    const stopLoop = handle.startLoop((dt, elapsed) => {
      animTime += dt;
      if (crowdExcited > 0) crowdExcited = Math.max(0, crowdExcited - dt);
      if (cpuActionCd > 0) cpuActionCd -= dt;
      if (ball.passLockTimer > 0) {
        ball.passLockTimer -= dt;
        if (ball.passLockTimer <= 0) ball.passTargetIdx = null;
      }

      const keys = keysRef.current;
      const kb1x = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0);
      const kb1z = (keys.has('s') ? 1 : 0) - (keys.has('w') ? 1 : 0);
      const m1x = Math.abs(p1Joy.current.dx) > 0.05 ? p1Joy.current.dx : kb1x;
      const m1z = Math.abs(p1Joy.current.dz) > 0.05 ? p1Joy.current.dz : kb1z;
      const j1 = p1Jump.current.queued || p1Jump.current.held;
      p1Jump.current.queued = false;
      const p1Pass = p1PassQueued.current;
      p1PassQueued.current = false;
      const a1 = p1ActRef.current;

      const kb2x = (keys.has('arrowright') ? 1 : 0) - (keys.has('arrowleft') ? 1 : 0);
      const kb2z = (keys.has('arrowdown') ? 1 : 0) - (keys.has('arrowup') ? 1 : 0);
      const m2x = Math.abs(p2Joy.current.dx) > 0.05 ? p2Joy.current.dx : kb2x;
      const m2z = Math.abs(p2Joy.current.dz) > 0.05 ? p2Joy.current.dz : kb2z;
      const j2 = p2Jump.current.queued || p2Jump.current.held;
      p2Jump.current.queued = false;
      const p2Pass = p2PassQueued.current;
      p2PassQueued.current = false;
      const a2 = p2ActRef.current;

      if (!ended) {
        if (resetTimer > 0) {
          resetTimer -= dt;
          if (resetTimer <= 0) resetPositions(nextInboundTeam);
        } else {
          if (ball.holderIdx !== null) {
            shotClock -= dt;
            if (shotClock <= 0) {
              const holderTeam = allPlayers[ball.holderIdx].team;
              const toTeam: 1 | 2 = holderTeam === 1 ? 2 : 1;
              spawnPopup('SHOT CLOCK!', ball.x, ball.y + 1.5, ball.z, '#ef4444');
              audioRef.current.playEliminate();
              resetPositions(toTeam);
            }
          }

          for (const pl of allPlayers) {
            const isBlueHuman = pl.team === 1 && pl.idx === getControlled(1).idx;
            const isRedHuman =
              modeRef.current === 'local_2p' && pl.team === 2 && pl.idx === getControlled(2).idx;

            if (isBlueHuman) {
              stepPlayer(pl, m1x, m1z, j1, a1, prevP1Act, p1Pass, true, dt);
            } else if (isRedHuman) {
              stepPlayer(pl, m2x, m2z, j2, a2, prevP2Act, p2Pass, true, dt);
            } else {
              const ai = computeAiControls(pl);
              stepPlayer(pl, ai.mx, ai.mz, ai.wantJump, ai.wantAct, pl.charging, ai.wantPass, false, dt);
            }
          }
        }

        // Player-to-player soft separation
        for (let i = 0; i < allPlayers.length; i++) {
          for (let j = i + 1; j < allPlayers.length; j++) {
            const pA = allPlayers[i];
            const pB = allPlayers[j];
            const pdx = pB.x - pA.x;
            const pdz = pB.z - pA.z;
            const pd = Math.hypot(pdx, pdz);
            if (pd < 1.15 && pd > 0.01 && Math.abs(pA.y - pB.y) < 1.5) {
              const push = (1.15 - pd) * 0.45;
              pA.x -= (pdx / pd) * push;
              pB.x += (pdx / pd) * push;
              pA.z -= (pdz / pd) * push;
              pB.z += (pdz / pd) * push;
            }
          }
        }

        // Ball / Disc / Egg physics
        if (ball.pickupCd > 0) ball.pickupCd -= dt;
        if (ball.holderIdx !== null) {
          const pl = allPlayers[ball.holderIdx];
          const fx = Math.cos(pl.yaw);
          const fz = -Math.sin(pl.yaw);
          if (pl.charging || !pl.grounded || theme.ballMode === 'cyber_disc') {
            ball.x = pl.x + fx * 0.56;
            ball.y = pl.y + (theme.waterGlide ? 1.7 : 2.15);
            ball.z = pl.z + fz * 0.56;
          } else {
            const bounce = Math.abs(Math.sin(animTime * 11)) * 0.85;
            ball.x = pl.x + fx * 0.78;
            ball.y = BALL_R + bounce;
            ball.z = pl.z + fz * 0.78;
            ballMesh.rotation.x += pl.vz * dt * 1.4;
            ballMesh.rotation.z -= pl.vx * dt * 1.4;
          }
        } else {
          const prevY = ball.y;
          ball.vy -= GRAVITY * dt;
          ball.x += ball.vx * dt;
          ball.y += ball.vy * dt;
          ball.z += ball.vz * dt;
          if (theme.ballMode === 'cyber_disc') {
            ballMesh.rotation.y += dt * 14;
          } else {
            ballMesh.rotation.z -= ball.vx * dt * 1.1;
            ballMesh.rotation.x += ball.vz * dt * 1.1;
          }

          if (ball.y < BALL_R) {
            ball.y = BALL_R;
            if (Math.abs(ball.vy) > 2.2) audioRef.current.playWoodTap();
            ball.vy = -ball.vy * (theme.waterGlide ? 0.78 : 0.68);
            ball.vx *= 0.9;
            ball.vz *= 0.9;
          }
          if (Math.abs(ball.x) > SQ_COURT_W / 2 - BALL_R) {
            ball.x = Math.sign(ball.x) * (SQ_COURT_W / 2 - BALL_R);
            ball.vx = -ball.vx * 0.76;
          }
          if (Math.abs(ball.z) > SQ_COURT_L / 2 - BALL_R) {
            ball.z = Math.sign(ball.z) * (SQ_COURT_L / 2 - BALL_R);
            ball.vz = -ball.vz * 0.76;
          }

          // Mid-court pillar ricochet (Volcano Crownball)
          if (theme.hasMidPillars) {
            for (const pil of SQ_PILLARS) {
              const pdx = ball.x - pil.x;
              const pdz = ball.z - pil.z;
              const d = Math.hypot(pdx, pdz);
              const minD = pil.r + BALL_R;
              if (d < minD && ball.y < 3.0 && d > 0.001) {
                const nx = pdx / d;
                const nz = pdz / d;
                ball.x = pil.x + nx * minD;
                ball.z = pil.z + nz * minD;
                const dot = ball.vx * nx + ball.vz * nz;
                if (dot < 0) {
                  ball.vx -= 1.8 * dot * nx;
                  ball.vz -= 1.8 * dot * nz;
                  audioRef.current.playPaddleHit();
                }
              }
            }
          }

          // Goal collisions & scoring
          const goals: [number, number, SquadGoalRig, 1 | 2][] = [
            [SQ_TOP_GOAL_Z, -1, topGoal, 1],
            [SQ_BOT_GOAL_Z, 1, botGoal, 2],
          ];
          for (const [hz, dir, rig, scorerTeam] of goals) {
            if (theme.goalMode === 'hoop' || theme.goalMode === 'stone_ring') {
              const bz = hz + dir * 0.65;
              if (
                Math.abs(ball.z - bz) < BALL_R + 0.14 &&
                ball.y > theme.goalHeight - 0.4 &&
                ball.y < theme.goalHeight + 1.5 &&
                Math.abs(ball.x) < 1.5
              ) {
                ball.z = bz - dir * (BALL_R + 0.14);
                ball.vz = -ball.vz * 0.65;
                ball.hitRim = true;
                audioRef.current.playWoodTap();
              }
            }

            const dFromGoal = Math.hypot(ball.x, ball.z - hz);
            if (theme.goalMode === 'polo_cage') {
              // Water polo wide cage trigger inside mouth
              if (
                !ball.scored &&
                resetTimer <= 0 &&
                Math.abs(ball.x) < theme.goalRadius * 1.02 &&
                Math.abs(ball.z - hz) < 0.72 &&
                ball.y < 1.85 &&
                ((scorerTeam === 1 && ball.vz < 0) || (scorerTeam === 2 && ball.vz > 0))
              ) {
                scoreGoal(scorerTeam, hz, ball.shotValue, !ball.hitRim);
              }
            } else {
              const dToRimTube = Math.hypot(dFromGoal - theme.goalRadius, ball.y - theme.goalHeight);
              if (dToRimTube < BALL_R + 0.05 && dFromGoal > 0.02) {
                const rx = (ball.x / dFromGoal) * theme.goalRadius;
                const rz = hz + ((ball.z - hz) / dFromGoal) * theme.goalRadius;
                const nx = (ball.x - rx) / Math.max(0.01, dToRimTube);
                const ny = (ball.y - theme.goalHeight) / Math.max(0.01, dToRimTube);
                const nz = (ball.z - rz) / Math.max(0.01, dToRimTube);
                ball.x = rx + nx * (BALL_R + 0.06);
                ball.y = theme.goalHeight + ny * (BALL_R + 0.06);
                ball.z = rz + nz * (BALL_R + 0.06);
                const dot = ball.vx * nx + ball.vy * ny + ball.vz * nz;
                if (dot < 0) {
                  ball.vx -= 1.6 * dot * nx;
                  ball.vy -= 1.6 * dot * ny;
                  ball.vz -= 1.6 * dot * nz;
                  ball.vx *= 0.8;
                  ball.vy *= 0.8;
                  ball.vz *= 0.8;
                }
                ball.hitRim = true;
                rig.rimDip = Math.max(rig.rimDip, 0.08);
                audioRef.current.playPaddleHit();
              }

              if (
                !ball.scored &&
                resetTimer <= 0 &&
                prevY >= theme.goalHeight &&
                ball.y <= theme.goalHeight &&
                ball.vy < 0 &&
                dFromGoal < theme.goalRadius + 0.04
              ) {
                scoreGoal(scorerTeam, hz, ball.shotValue, !ball.hitRim);
              }
            }
          }

          // Shot block check by jumping opponents
          if (ball.pickupCd > 0 && !ball.scored && resetTimer <= 0 && ball.lastShooterTeam) {
            const defFoes = getTeamRoster(ball.lastShooterTeam === 1 ? 2 : 1);
            for (const def of defFoes) {
              if (!def.grounded && Math.hypot(def.x - ball.x, def.z - ball.z) < 1.0 && Math.abs(def.y + 1.85 - ball.y) < 1.0) {
                ball.vz = (def.team === 1 ? -1 : 1) * 7.5;
                ball.vy = 2.8;
                ball.lastShooterTeam = null;
                ball.pickupCd = 0.25;
                shake = 0.22;
                audioRef.current.playSlap();
                spawnBurst3D(ball.x, ball.y, ball.z, 0xffffff, 12);
                spawnPopup(theme.scoreTerms.block, def.x, def.y + 2.9, def.z, '#f87171');
                break;
              }
            }
          }

          // Pickup / Catch check (Automatically grants control of catching teammate!)
          if (ball.pickupCd <= 0 && resetTimer <= 0) {
            // Prioritize designated pass target first
            const sortedPlayers =
              ball.passTargetIdx !== null
                ? [allPlayers[ball.passTargetIdx], ...allPlayers.filter((p) => p.idx !== ball.passTargetIdx)]
                : allPlayers;
            for (const pl of sortedPlayers) {
              const catchRad = ball.passTargetIdx === pl.idx ? 1.55 : 1.2;
              if (Math.hypot(pl.x - ball.x, pl.z - ball.z) < catchRad && Math.abs(pl.y + 1.1 - ball.y) < 1.65) {
                ball.holderIdx = pl.idx;
                ball.lastShooterTeam = null;
                ball.passTargetIdx = null;
                ball.scored = false;
                activeSlot[pl.team] = pl.jersey - 1;
                shotClock = SHOT_CLOCK_MAX;
                audioRef.current.playWoodTap();
                break;
              }
            }
          }
        }
      }

      prevP1Act = a1;
      prevP2Act = a2;

      const p1Ctrl = getControlled(1);
      const p2Ctrl = getControlled(2);
      const p1Holder = ball.holderIdx === p1Ctrl.idx;
      const p2Holder = ball.holderIdx === p2Ctrl.idx;
      const p1PassTarget = p1Holder ? pickPassTarget(p1Ctrl, m1x, m1z) : null;
      const p2PassTarget = p2Holder && modeRef.current === 'local_2p' ? pickPassTarget(p2Ctrl, m2x, m2z) : null;

      for (const pl of allPlayers) {
        const arcR = pl.team === 1 ? arc1 : arc2;
        const passT = pl.team === 1 ? (p1PassTarget?.idx ?? null) : (p2PassTarget?.idx ?? null);
        syncRig(pl, arcR, passT, dt);
      }

      ballMesh.position.set(ball.x, ball.y, ball.z);
      ballShadow.position.set(ball.x, 0.018, ball.z);
      const bs = Math.max(0.32, 1 - ball.y * 0.1);
      ballShadow.scale.set(bs, bs, 1);

      for (const goal of [topGoal, botGoal]) {
        goal.swayV += -goal.sway * 120 * dt;
        goal.swayV *= Math.pow(0.08, dt);
        goal.sway += goal.swayV * dt;
        goal.animGroup.rotation.x = goal.sway * 0.12;
        goal.rimDip *= Math.pow(0.02, dt);
        goal.rimPivot.position.y = theme.goalHeight - goal.rimDip;
      }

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
      const scoreKey = `${teamScores[1]}-${teamScores[2]}-${modeRef.current}`;
      if (sec !== lastBoardClock || scoreKey !== lastBoardScore) {
        lastBoardClock = sec;
        lastBoardScore = scoreKey;
        updateSquadScoreboard(arena, teamScores[1], teamScores[2], sec, modeRef.current === 'vs_cpu', theme);
      }

      const isGta = camModeRef.current === 'gta';
      const aspectBoost =
        camera.aspect > 1 ? camera.aspect * 1.45 : camera.aspect < 0.72 ? (0.72 - camera.aspect) * 16.5 : 0;
      const tCamY = (isGta ? 24.8 : 21.0) + aspectBoost;
      const tCamZ = isGta ? ball.z * 0.14 + 1.0 : ball.z * 0.25 + 10.2;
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

      uiSyncTimer += dt;
      if (uiSyncTimer >= 0.08) {
        uiSyncTimer = 0;
        const holderPl = ball.holderIdx !== null ? allPlayers[ball.holderIdx] : null;
        setUiState({
          holderTeam: holderPl ? holderPl.team : null,
          p1Jersey: p1Ctrl.jersey,
          p2Jersey: p2Ctrl.jersey,
          p1PassTo: p1PassTarget?.jersey ?? (p1Ctrl.jersey % 4) + 1,
          p2PassTo: p2PassTarget?.jersey ?? (p2Ctrl.jersey % 4) + 1,
          p1Near: p1Holder && isNearGoal(p1Ctrl),
          p2Near: p2Holder && isNearGoal(p2Ctrl),
          p1Dunk: canFinishClose(p1Ctrl),
          p2Dunk: canFinishClose(p2Ctrl),
          p1Poss: p1Holder,
          p2Poss: p2Holder,
        });
      }
    }, camera);

    return () => {
      stopLoop();
      ro.disconnect();
      disposeBallTex();
      disposeFloorTex();
      shadowTex.dispose();
      arena.scoreTex.dispose();
      handle.dispose();
    };
  }, [roundKey, theme]);

  const p1ActionLabel = uiState.p1Dunk
    ? theme.scoreTerms.dunkLabel
    : uiState.p1Near
      ? theme.scoreTerms.closeLabel
      : uiState.p1Poss
        ? theme.scoreTerms.shotLabel
        : 'STEAL';
  const p2ActionLabel = uiState.p2Dunk
    ? theme.scoreTerms.dunkLabel
    : uiState.p2Near
      ? theme.scoreTerms.closeLabel
      : uiState.p2Poss
        ? theme.scoreTerms.shotLabel
        : 'STEAL';

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel={`CPU 4v4 · ${theme.title.toUpperCase()}`}
      topControls={
        <>
          <PhoneJoystick
            color={theme.redColor}
            label="Player 2 Squad Joystick"
            invertForFlip={flipTopPlayer}
            onChange={(dx, dy) => {
              p2Joy.current = { dx, dz: dy };
            }}
          />
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                p2PassQueued.current = true;
              }}
              className={`py-3 px-3 rounded-xl border-[3px] border-zinc-950 font-display font-bold text-xs shadow-[0_4px_0_#111] active:translate-y-0.5 touch-none cursor-pointer ${
                uiState.p2Poss ? 'bg-emerald-400 text-zinc-950' : 'bg-slate-700 text-white'
              }`}
            >
              {uiState.p2Poss ? `PASS #${uiState.p2PassTo}` : 'SWITCH'}
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                setP2Act(true);
              }}
              onPointerUp={() => setP2Act(false)}
              onPointerCancel={() => setP2Act(false)}
              onPointerLeave={() => setP2Act(false)}
              className={`min-w-[74px] py-3 px-3 rounded-xl border-[3px] border-zinc-950 font-display font-bold text-xs touch-none cursor-pointer ${
                uiState.p2Dunk || uiState.p2Near
                  ? 'bg-[#FFC107] text-zinc-950 shadow-[0_4px_0_#111]'
                  : uiState.p2Poss
                    ? 'bg-[#FF3B30] text-white shadow-[0_4px_0_#111]'
                    : 'bg-rose-800 text-white shadow-[0_4px_0_#111]'
              } ${p2ActHeld ? 'translate-y-0.5 brightness-110' : ''}`}
            >
              {p2ActionLabel}
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                p2Jump.current.queued = true;
                p2Jump.current.held = true;
              }}
              onPointerUp={() => {
                p2Jump.current.held = false;
              }}
              onPointerCancel={() => {
                p2Jump.current.held = false;
              }}
              onPointerLeave={() => {
                p2Jump.current.held = false;
              }}
              className={`py-3 px-2.5 rounded-xl border-[3px] border-zinc-950 font-display font-bold text-[11px] shadow-[0_4px_0_#111] active:translate-y-0.5 touch-none cursor-pointer ${
                uiState.p2Poss && !uiState.p2Near ? 'bg-amber-400 text-zinc-950' : 'bg-slate-700 text-white'
              }`}
            >
              {uiState.p2Poss && !uiState.p2Near ? 'JUKE' : 'JUMP'}
            </button>
          </div>
        </>
      }
      bottomControls={
        <>
          <PhoneJoystick
            color={theme.blueColor}
            label="Player 1 Squad Joystick"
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
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                p1PassQueued.current = true;
              }}
              className={`py-3 px-3 rounded-xl border-[3px] border-zinc-950 font-display font-bold text-xs shadow-[0_4px_0_#111] active:translate-y-0.5 touch-none cursor-pointer ${
                uiState.p1Poss ? 'bg-emerald-400 text-zinc-950' : 'bg-slate-700 text-white'
              }`}
            >
              {uiState.p1Poss ? `PASS #${uiState.p1PassTo}` : 'SWITCH'}
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                setP1Act(true);
              }}
              onPointerUp={() => setP1Act(false)}
              onPointerCancel={() => setP1Act(false)}
              onPointerLeave={() => setP1Act(false)}
              className={`min-w-[74px] py-3 px-3 rounded-xl border-[3px] border-zinc-950 font-display font-bold text-xs touch-none cursor-pointer ${
                uiState.p1Dunk || uiState.p1Near
                  ? 'bg-[#FFC107] text-zinc-950 shadow-[0_4px_0_#111]'
                  : uiState.p1Poss
                    ? 'bg-[#29B6F6] text-zinc-950 shadow-[0_4px_0_#111]'
                    : 'bg-sky-700 text-white shadow-[0_4px_0_#111]'
              } ${p1ActHeld ? 'translate-y-0.5 brightness-110' : ''}`}
            >
              {p1ActionLabel}
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                p1Jump.current.queued = true;
                p1Jump.current.held = true;
              }}
              onPointerUp={() => {
                p1Jump.current.held = false;
              }}
              onPointerCancel={() => {
                p1Jump.current.held = false;
              }}
              onPointerLeave={() => {
                p1Jump.current.held = false;
              }}
              className={`py-3 px-2.5 rounded-xl border-[3px] border-zinc-950 font-display font-bold text-[11px] shadow-[0_4px_0_#111] active:translate-y-0.5 touch-none cursor-pointer ${
                uiState.p1Poss && !uiState.p1Near ? 'bg-amber-400 text-zinc-950' : 'bg-slate-700 text-white'
              }`}
            >
              {uiState.p1Poss && !uiState.p1Near ? 'JUKE' : 'JUMP'}
            </button>
          </div>
        </>
      }
      centerContent={
        <div className="relative w-full h-full rounded-2xl overflow-hidden border-[3px] border-zinc-950 shadow-[0_6px_0_#111111] bg-[#0b1220]">
          <div ref={mountRef} className="w-full h-full" />

          {/* Active Jersey Indicator HUD */}
          <div className="pointer-events-none absolute top-2 left-2 flex items-center gap-2 text-[11px] font-mono font-bold">
            <span className="px-2 py-0.5 rounded bg-sky-600/90 text-white border border-white/30">
              P1 #{uiState.p1Jersey}
            </span>
            <span className="px-2 py-0.5 rounded bg-rose-600/90 text-white border border-white/30">
              {mode === 'vs_cpu' ? 'CPU' : `P2 #${uiState.p2Jersey}`}
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              audioRef.current.playUiClick();
              setCamMode((m) => (m === 'gta' ? 'tilt' : 'gta'));
            }}
            className="sm:hidden absolute top-2 right-2 px-2 py-1 rounded-lg bg-[#0f172a]/90 border border-slate-600 font-mono font-bold text-[10px] text-amber-300 cursor-pointer"
          >
            {camMode === 'gta' ? 'TOP' : 'TILT'}
          </button>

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
