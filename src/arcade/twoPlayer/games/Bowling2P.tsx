import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { TwoPlayerGameProps } from '../TwoPlayerProps';
import { addStudioLightRig, createArcadeThree } from '../../three/arcadeThree';

interface PinState {
  id: number;
  mesh: THREE.Group;
  x: number;
  z: number;
  y: number;
  vx: number;
  vz: number;
  vy: number;
  rotX: number;
  rotZ: number;
  vRotX: number;
  vRotZ: number;
  down: boolean;
  hit: boolean;
}

interface Spark {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

// Standard 10-pin triangle in meters (facing -Z down the lane)
const PIN_DECK_Z = -8.2;
const PIN_LAYOUT: [number, number][] = [
  [0, 0],
  [-0.36, -0.34],
  [0.36, -0.34],
  [-0.72, -0.68],
  [0, -0.68],
  [0.72, -0.68],
  [-1.08, -1.02],
  [-0.36, -1.02],
  [0.36, -1.02],
  [1.08, -1.02],
];

const LANE_WIDTH = 2.9;
const LANE_HALF = LANE_WIDTH / 2;
const LANE_START_Z = 5.4;
const LANE_END_Z = -10.4;
const BALL_R = 0.25;
const PIN_R = 0.125;
const TOTAL_FRAMES = 3;

function createMapleLaneTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext('2d')!;

  // Base warm honey maple planks
  const boards = 18;
  const bw = c.width / boards;
  for (let i = 0; i < boards; i++) {
    const shade = (i % 3) * 7 + (Math.sin(i * 2.1) * 5);
    ctx.fillStyle = `rgb(${232 + shade}, ${184 + shade * 0.7}, ${106 + shade * 0.45})`;
    ctx.fillRect(i * bw, 0, bw + 1, c.height);

    // Subtle wood grain lines
    ctx.strokeStyle = 'rgba(130, 74, 24, 0.14)';
    ctx.lineWidth = 1.4;
    for (let g = 0; g < 4; g++) {
      const gx = i * bw + (g + 0.5) * (bw / 4);
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx + Math.sin(i + g) * 2, c.height);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(120, 66, 20, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(i * bw, 0);
    ctx.lineTo(i * bw, c.height);
    ctx.stroke();
  }

  // Oiled center reflection streak
  const sheen = ctx.createLinearGradient(0, 0, c.width, 0);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.16)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, c.width, c.height);

  // Pin deck dark zone (top of texture = -Z far end)
  ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
  ctx.fillRect(0, 0, c.width, 210);

  // Aiming chevrons down middle of lane
  ctx.fillStyle = '#E11D48';
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 3;
  for (let i = -2; i <= 2; i++) {
    const ax = c.width / 2 + i * 62;
    const ay = 640 + Math.abs(i) * 28;
    ctx.beginPath();
    ctx.moveTo(ax, ay - 22);
    ctx.lineTo(ax - 14, ay + 14);
    ctx.lineTo(ax + 14, ay + 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Approach range dots
  ctx.fillStyle = '#1E293B';
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.arc(c.width / 2 + i * 68, 860, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp foul line
  ctx.fillStyle = '#111111';
  ctx.fillRect(0, 910, c.width, 12);
  ctx.fillStyle = '#EF4444';
  ctx.fillRect(0, 922, c.width, 4);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPinMesh(
  bodyMat: THREE.Material,
  stripeMat: THREE.Material,
  baseMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  // Classic bowling pin profile pivoted at bottom-center (y = 0)
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.09, 0.0),
    new THREE.Vector2(0.115, 0.14),
    new THREE.Vector2(0.132, 0.3),
    new THREE.Vector2(0.125, 0.44),
    new THREE.Vector2(0.072, 0.59),
    new THREE.Vector2(0.056, 0.67),
    new THREE.Vector2(0.088, 0.78),
    new THREE.Vector2(0.078, 0.87),
    new THREE.Vector2(0.032, 0.92),
    new THREE.Vector2(0.0, 0.93),
  ];
  const bodyGeo = new THREE.LatheGeometry(pts, 20);
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Dark bottom base collar
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.092, 0.03, 16), baseMat);
  collar.position.y = 0.015;
  g.add(collar);

  // Twin red neck stripes
  const stripe1 = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.068, 0.038, 18), stripeMat);
  stripe1.position.y = 0.625;
  g.add(stripe1);

  const stripe2 = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.059, 0.032, 18), stripeMat);
  stripe2.position.y = 0.688;
  g.add(stripe2);

  return g;
}

function createBowlingBallMesh(colorHex: number, holeHex: number): THREE.Group {
  const g = new THREE.Group();
  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(BALL_R, 24, 24),
    new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.16,
      metalness: 0.25,
    }),
  );
  sphere.castShadow = true;
  sphere.receiveShadow = true;
  g.add(sphere);

  // Specular accent ring band
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(BALL_R * 0.99, 0.012, 8, 32),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25, metalness: 0.5, transparent: true, opacity: 0.35 }),
  );
  ring.rotation.x = Math.PI / 2;
  g.add(ring);

  // 3 recessed finger holes
  const holeMat = new THREE.MeshStandardMaterial({ color: holeHex, roughness: 0.9 });
  const holeGeo = new THREE.CircleGeometry(0.033, 14);
  const holeOffsets: [number, number, number][] = [
    [-0.055, 0.23, 0.05],
    [0.055, 0.23, 0.05],
    [0, 0.215, -0.095],
  ];
  for (const [hx, hy, hz] of holeOffsets) {
    const hole = new THREE.Mesh(holeGeo, holeMat);
    hole.position.set(hx, hy, hz);
    hole.lookAt(hx * 2, hy * 2, hz * 2);
    g.add(hole);
  }
  return g;
}

// Module-scope reusable vector to avoid GC inside loop
const _camTarget = new THREE.Vector3();

export const Bowling2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const tapRef = useRef<() => void>(() => {});
  const [hud, setHud] = useState<{
    turn: 1 | 2;
    frame: number;
    phase: 'aim' | 'power' | 'roll' | 'settle' | 'done';
    p1Scores: number[];
    p2Scores: number[];
    p1Total: number;
    p2Total: number;
    needle: number;
    callout: { text: string; color: string } | null;
  }>({
    turn: 1,
    frame: 1,
    phase: 'aim',
    p1Scores: [],
    p2Scores: [],
    p1Total: 0,
    p2Total: 0,
    needle: 0,
    callout: null,
  });

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const handle = createArcadeThree(mount, 0x0f172a, 0x0f172a, { maxDpr: 1.5 });
    const { scene, renderer } = handle;

    const camera = new THREE.PerspectiveCamera(46, Math.max(1, mount.clientWidth) / Math.max(1, mount.clientHeight), 0.1, 60);
    camera.position.set(0, 3.6, 8.9);
    camera.lookAt(0, 0.35, -3.5);

    addStudioLightRig(scene, {
      keyPos: [6, 13, 8],
      keyColor: 0xfff5e4,
      keyIntensity: 2.1,
      shadowBounds: 12,
      hemiSky: 0x93c5fd,
      hemiGround: 0x1e293b,
      rimColor: 0x38bdf8,
    });

    // Subtle overhead neon alley glow
    const pinSpot = new THREE.PointLight(0xffe4b5, 3.2, 16, 1.4);
    pinSpot.position.set(0, 3.2, PIN_DECK_Z + 0.5);
    scene.add(pinSpot);

    // Floor apron under the lane
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.78, metalness: 0.15 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 48), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, -0.22, -4);
    floor.receiveShadow = true;
    scene.add(floor);

    // Maple hardwood lane
    const laneLen = LANE_START_Z - LANE_END_Z;
    const laneTex = createMapleLaneTexture();
    laneTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const laneMat = new THREE.MeshStandardMaterial({
      map: laneTex,
      roughness: 0.2,
      metalness: 0.08,
    });
    const lane = new THREE.Mesh(new THREE.BoxGeometry(LANE_WIDTH, 0.18, laneLen), laneMat);
    lane.position.set(0, -0.09, (LANE_START_Z + LANE_END_Z) / 2);
    lane.receiveShadow = true;
    scene.add(lane);

    // Curved dark gutters on both sides
    const gutterMat = new THREE.MeshStandardMaterial({ color: 0x0b1120, roughness: 0.55, metalness: 0.35 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.85 });
    const neonLeftMat = new THREE.MeshStandardMaterial({ color: 0x29b6f6, emissive: 0x0284c7, emissiveIntensity: 1.1, roughness: 0.25 });
    const neonRightMat = new THREE.MeshStandardMaterial({ color: 0xff3b30, emissive: 0xdc2626, emissiveIntensity: 1.1, roughness: 0.25 });

    for (const side of [-1, 1]) {
      const gutter = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, laneLen), gutterMat);
      gutter.position.set(side * (LANE_HALF + 0.23), -0.14, (LANE_START_Z + LANE_END_Z) / 2);
      gutter.receiveShadow = true;
      scene.add(gutter);

      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.42, laneLen + 0.6), railMat);
      rail.position.set(side * (LANE_HALF + 0.58), 0.1, (LANE_START_Z + LANE_END_Z) / 2);
      rail.castShadow = true;
      rail.receiveShadow = true;
      scene.add(rail);

      const neon = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.08, laneLen),
        side === -1 ? neonLeftMat : neonRightMat,
      );
      neon.position.set(side * (LANE_HALF + 0.46), 0.22, (LANE_START_Z + LANE_END_Z) / 2);
      scene.add(neon);
    }

    // Back arcade hood & illuminated arch
    const hoodGroup = new THREE.Group();
    const hoodMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.45 });
    const hoodTop = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.52, 2.2), hoodMat);
    hoodTop.position.set(0, 2.2, LANE_END_Z + 0.8);
    hoodTop.castShadow = true;
    hoodGroup.add(hoodTop);

    const hoodBack = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.5, 0.35), new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.9 }));
    hoodBack.position.set(0, 1.0, LANE_END_Z - 0.15);
    hoodGroup.add(hoodBack);

    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.4, 2.2), hoodMat);
      pillar.position.set(side * 2.04, 1.0, LANE_END_Z + 0.8);
      hoodGroup.add(pillar);
    }

    const marqueeMat = new THREE.MeshStandardMaterial({ color: 0xffc107, emissive: 0xd97706, emissiveIntensity: 0.9, roughness: 0.2 });
    const marquee = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.16, 0.12), marqueeMat);
    marquee.position.set(0, 2.08, LANE_END_Z + 1.9);
    hoodGroup.add(marquee);

    // Pinsetter sweep bar (drops slightly on settle)
    const sweepBar = new THREE.Mesh(
      new THREE.BoxGeometry(3.5, 0.2, 0.18),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.28, metalness: 0.78 }),
    );
    sweepBar.position.set(0, 1.65, PIN_DECK_Z + 0.95);
    hoodGroup.add(sweepBar);
    scene.add(hoodGroup);

    // Aiming dots along lane surface
    const aimDots: THREE.Mesh[] = [];
    const aimDotMat = new THREE.MeshStandardMaterial({
      color: 0x29b6f6,
      emissive: 0x0284c7,
      emissiveIntensity: 0.85,
      roughness: 0.2,
    });
    const dotGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.025, 14);
    for (let i = 0; i < 10; i++) {
      const d = new THREE.Mesh(dotGeo, aimDotMat);
      d.position.set(0, 0.02, 0);
      scene.add(d);
      aimDots.push(d);
    }

    // Pin materials & initial 10 pins
    const pinBodyMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.2,
      metalness: 0.06,
    });
    const pinStripeMat = new THREE.MeshStandardMaterial({ color: 0xff3b30, roughness: 0.26, metalness: 0.1 });
    const pinBaseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });

    const pins: PinState[] = PIN_LAYOUT.map(([dx, dz], id) => {
      const mesh = createPinMesh(pinBodyMat, pinStripeMat, pinBaseMat);
      mesh.position.set(dx, 0, PIN_DECK_Z + dz);
      scene.add(mesh);
      return {
        id,
        mesh,
        x: dx,
        z: PIN_DECK_Z + dz,
        y: 0,
        vx: 0,
        vz: 0,
        vy: 0,
        rotX: 0,
        rotZ: 0,
        vRotX: 0,
        vRotZ: 0,
        down: false,
        hit: false,
      };
    });

    const resetPins = () => {
      PIN_LAYOUT.forEach(([dx, dz], i) => {
        const p = pins[i];
        p.x = dx;
        p.z = PIN_DECK_Z + dz;
        p.y = 0;
        p.vx = 0;
        p.vz = 0;
        p.vy = 0;
        p.rotX = 0;
        p.rotZ = 0;
        p.vRotX = 0;
        p.vRotZ = 0;
        p.down = false;
        p.hit = false;
        p.mesh.visible = true;
        p.mesh.position.set(p.x, 0, p.z);
        p.mesh.rotation.set(0, 0, 0);
      });
    };

    // P1 Blue & P2 Red Bowling Balls
    const blueBall = createBowlingBallMesh(0x0ea5e9, 0x0c4a6e);
    const redBall = createBowlingBallMesh(0xef4444, 0x7f1d1d);
    blueBall.position.set(0, BALL_R, LANE_START_Z - 0.5);
    redBall.position.set(0, BALL_R, LANE_START_Z - 0.5);
    redBall.visible = false;
    scene.add(blueBall);
    scene.add(redBall);

    // Sparks pool
    const sparks: Spark[] = [];
    const sparkGeo = new THREE.OctahedronGeometry(0.08, 0);
    const sparkMatGold = new THREE.MeshBasicMaterial({ color: 0xffc107 });
    const sparkMatWhite = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const spawnSparks = (x: number, y: number, z: number, count: number, gold = true) => {
      for (let i = 0; i < count; i++) {
        const m = new THREE.Mesh(sparkGeo, gold ? sparkMatGold : sparkMatWhite);
        m.position.set(x, y, z);
        scene.add(m);
        const a = Math.random() * Math.PI * 2;
        const spd = 2.0 + Math.random() * 4.2;
        sparks.push({
          mesh: m,
          vx: Math.cos(a) * spd,
          vy: 1.5 + Math.random() * 3.5,
          vz: Math.sin(a) * spd,
          life: 0.45 + Math.random() * 0.25,
        });
      }
    };

    // Game state
    let turn: 1 | 2 = 1;
    let frame = 1;
    let phase: 'aim' | 'power' | 'roll' | 'settle' | 'done' = 'aim';
    let aimT = 0;
    let powerT = 0;
    let lockedAimX = 0;
    let ballX = 0;
    let ballZ = LANE_START_Z - 0.5;
    let ballVx = 0;
    let ballVz = 0;
    let ballSpin = 0;
    let p1Scores: number[] = [];
    let p2Scores: number[] = [];
    let p1Total = 0;
    let p2Total = 0;
    let settleTimer = 0;
    let cpuTimer = 0;
    let shake = 0;
    let callout: { text: string; color: string; timer: number } | null = null;

    const pushHud = () => {
      const activeHint =
        phase === 'aim'
          ? `Frame ${frame}/${TOTAL_FRAMES} · P${turn === 2 && mode === 'vs_cpu' ? '2 (CPU)' : turn} Aim`
          : phase === 'power'
          ? `Frame ${frame}/${TOTAL_FRAMES} · Lock Spin!`
          : `Frame ${frame}/${TOTAL_FRAMES} · Rolling!`;
      onScoreChange(p1Total, p2Total, activeHint);
      setHud({
        turn,
        frame,
        phase,
        p1Scores: [...p1Scores],
        p2Scores: [...p2Scores],
        p1Total,
        p2Total,
        needle: Math.sin(powerT),
        callout: callout ? { text: callout.text, color: callout.color } : null,
      });
    };

    pushHud();

    const triggerAction = () => {
      if (phase === 'done' || phase === 'roll' || phase === 'settle') return;
      if (phase === 'aim') {
        lockedAimX = Math.sin(aimT) * (LANE_HALF - 0.34);
        phase = 'power';
        audio.playUiClick();
        pushHud();
      } else if (phase === 'power') {
        const norm = Math.sin(powerT);
        const power = 0.8 + (1 - Math.abs(norm)) * 0.32;
        ballX = lockedAimX;
        ballZ = LANE_START_Z - 0.5;
        ballVx = -lockedAimX * 0.14 + norm * 0.85;
        ballVz = -13.4 * power;
        ballSpin = -norm * 3.1;
        phase = 'roll';
        audio.playDash();
        pushHud();
      }
    };

    tapRef.current = () => {
      if (mode === 'vs_cpu' && turn === 2) return;
      triggerAction();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        tapRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    const ro = new ResizeObserver(() => {
      handle.resize(mount.clientWidth, mount.clientHeight, camera);
    });
    ro.observe(mount);

    let hudTick = 0;
    const stopLoop = handle.startLoop((dt) => {
      const activeBall = turn === 1 ? blueBall : redBall;
      blueBall.visible = turn === 1 && phase !== 'done';
      redBall.visible = turn === 2 && phase !== 'done';

      aimDotMat.color.setHex(turn === 1 ? 0x29b6f6 : 0xff3b30);
      aimDotMat.emissive.setHex(turn === 1 ? 0x0284c7 : 0xdc2626);

      if (callout) {
        callout.timer -= dt;
        if (callout.timer <= 0) {
          callout = null;
          pushHud();
        }
      }

      if (phase === 'aim') {
        aimT += dt * (2.5 + frame * 0.22);
        ballX = Math.sin(aimT) * (LANE_HALF - 0.34);
        ballZ = LANE_START_Z - 0.5;
        activeBall.position.set(ballX, BALL_R, ballZ);
        activeBall.rotation.set(0, 0, 0);

        if (mode === 'vs_cpu' && turn === 2) {
          cpuTimer += dt;
          if (cpuTimer > 0.65 && Math.abs(Math.sin(aimT)) < 0.26) {
            cpuTimer = 0;
            triggerAction();
          }
        }
      } else if (phase === 'power') {
        powerT += dt * 4.3;
        hudTick += dt;
        if (hudTick >= 0.04) {
          hudTick = 0;
          setHud((prev) => ({ ...prev, needle: Math.sin(powerT) }));
        }
        if (mode === 'vs_cpu' && turn === 2) {
          cpuTimer += dt;
          if (cpuTimer > 0.55 && Math.abs(Math.sin(powerT)) < 0.32) {
            cpuTimer = 0;
            triggerAction();
          }
        }
      } else if (phase === 'roll') {
        ballVx += ballSpin * dt * 0.65;
        ballX += ballVx * dt;
        ballZ += ballVz * dt;

        // Gutter drop
        if (ballX < -LANE_HALF + 0.14) {
          ballX = -LANE_HALF - 0.22;
          ballVx = 0;
          ballSpin = 0;
        } else if (ballX > LANE_HALF - 0.14) {
          ballX = LANE_HALF + 0.22;
          ballVx = 0;
          ballSpin = 0;
        }

        const ballY = Math.abs(ballX) > LANE_HALF ? BALL_R - 0.1 : BALL_R;
        activeBall.position.set(ballX, ballY, ballZ);
        activeBall.rotation.x += ballVz * dt / BALL_R;
        activeBall.rotation.z -= ballVx * dt / BALL_R;

        // Ball -> Pin collisions
        let hits = 0;
        for (const p of pins) {
          if (p.down) continue;
          const dx = p.x - ballX;
          const dz = p.z - ballZ;
          const dist = Math.hypot(dx, dz);
          if (dist < BALL_R + PIN_R + 0.06) {
            const nx = dist > 0.001 ? dx / dist : (Math.random() - 0.5);
            const nz = dist > 0.001 ? dz / dist : -1;
            p.vx = nx * 5.8 + ballVx * 0.55;
            p.vz = nz * 5.2 + ballVz * 0.42;
            p.vy = 1.6 + Math.random() * 1.4;
            p.vRotX = nz * 11;
            p.vRotZ = -nx * 11;
            p.down = true;
            p.hit = true;
            hits++;
            spawnSparks(p.x, 0.48, p.z, 5, true);
          }
        }
        if (hits > 0) {
          audio.playPinCrash(hits + 3);
          shake = Math.min(0.28, shake + 0.09 * hits);
        }

        // Pin -> Pin domino collisions
        for (let i = 0; i < pins.length; i++) {
          const a = pins[i];
          if (!a.hit) continue;
          for (let j = 0; j < pins.length; j++) {
            if (i === j) continue;
            const b = pins[j];
            if (b.down) continue;
            const dx = b.x - a.x;
            const dz = b.z - a.z;
            const d = Math.hypot(dx, dz);
            if (d < 0.44) {
              const nx = d > 0.001 ? dx / d : 0;
              const nz = d > 0.001 ? dz / d : -1;
              b.vx = a.vx * 0.65 + nx * 3.1;
              b.vz = a.vz * 0.62 + nz * 2.4 - 0.8;
              b.vy = 1.1 + Math.random() * 1.0;
              b.vRotX = nz * 9.5;
              b.vRotZ = -nx * 9.5;
              b.down = true;
              b.hit = true;
              spawnSparks(b.x, 0.42, b.z, 3, false);
            }
          }
        }

        if (ballZ < LANE_END_Z + 0.2) {
          phase = 'settle';
          settleTimer = 1.1;
          const knocked = pins.filter((p) => p.down).length;
          if (knocked === 10) {
            callout = { text: 'STRIKE! +15', color: '#FFC107', timer: 1.05 };
            audio.playGoal();
            spawnSparks(0, 0.7, PIN_DECK_Z - 0.4, 22, true);
          } else if (knocked >= 8) {
            callout = { text: `NICE! +${knocked}`, color: '#22C55E', timer: 0.95 };
            audio.playPowerup();
          } else if (knocked === 0) {
            callout = { text: 'GUTTER!', color: '#FF3B30', timer: 0.95 };
            audio.playEliminate();
          } else {
            callout = { text: `${knocked} PINS!`, color: '#29B6F6', timer: 0.95 };
            audio.playPinCrash(knocked);
          }
          const pts = knocked === 10 ? 15 : knocked;
          if (turn === 1) {
            p1Scores.push(pts);
            p1Total += pts;
          } else {
            p2Scores.push(pts);
            p2Total += pts;
          }
          pushHud();
        }
      } else if (phase === 'settle') {
        settleTimer -= dt;
        // Sweep bar dips playfully
        const barTarget = settleTimer < 0.55 ? 0.5 : 1.65;
        sweepBar.position.y = THREE.MathUtils.damp(sweepBar.position.y, barTarget, 8, dt);

        if (settleTimer <= 0) {
          if (turn === 1) turn = 2;
          else {
            turn = 1;
            frame += 1;
          }
          if (frame > TOTAL_FRAMES) {
            phase = 'done';
            audio.playVictory();
            const winner: 1 | 2 | 'draw' = p1Total > p2Total ? 1 : p2Total > p1Total ? 2 : 'draw';
            pushHud();
            onGameOver(
              winner,
              winner === 'draw'
                ? 'Bowling Tie Game!'
                : winner === 1
                ? 'Blue (P1) Wins 3D Bowling!'
                : mode === 'vs_cpu'
                ? 'CPU Wins 3D Bowling!'
                : 'Red (P2) Wins 3D Bowling!',
              p1Total,
              p2Total,
            );
          } else {
            resetPins();
            ballX = 0;
            ballZ = LANE_START_Z - 0.5;
            phase = 'aim';
            cpuTimer = 0;
            pushHud();
          }
        }
      } else {
        sweepBar.position.y = THREE.MathUtils.damp(sweepBar.position.y, 1.65, 6, dt);
      }

      if (phase !== 'settle') {
        sweepBar.position.y = THREE.MathUtils.damp(sweepBar.position.y, 1.65, 6, dt);
      }

      // Show/hide 3D curved aim guide dots
      const showGuide = phase === 'aim' || phase === 'power';
      for (let i = 0; i < aimDots.length; i++) {
        aimDots[i].visible = showGuide;
        if (showGuide) {
          const t = (i + 1) / (aimDots.length + 1);
          const startX = phase === 'aim' ? ballX : lockedAimX;
          const spin = phase === 'power' ? -Math.sin(powerT) * 1.15 : 0;
          const gx = startX + (-startX * 0.5 + spin) * t - spin * t * t * 0.6;
          const gz = THREE.MathUtils.lerp(LANE_START_Z - 1.1, PIN_DECK_Z + 0.5, t);
          aimDots[i].position.set(THREE.MathUtils.clamp(gx, -LANE_HALF + 0.2, LANE_HALF - 0.2), 0.03, gz);
        }
      }

      // Update tumbling pins
      for (const p of pins) {
        if (p.hit) {
          p.x += p.vx * dt;
          p.z += p.vz * dt;
          p.y = Math.max(0.11, p.y + p.vy * dt);
          p.vy -= 9.8 * dt;
          p.vx *= 1 - 1.2 * dt;
          p.vz *= 1 - 1.2 * dt;
          p.rotX += p.vRotX * dt;
          p.rotZ += p.vRotZ * dt;
          if (Math.abs(p.rotX) > Math.PI * 0.5) p.vRotX *= 0.9;
          if (Math.abs(p.rotZ) > Math.PI * 0.5) p.vRotZ *= 0.9;
          p.mesh.position.set(p.x, p.y, p.z);
          p.mesh.rotation.set(p.rotX, 0, p.rotZ);
          if (p.z < LANE_END_Z - 0.15) p.mesh.visible = false;
        }
      }

      // Update sparks
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life -= dt;
        if (s.life <= 0) {
          scene.remove(s.mesh);
          sparks.splice(i, 1);
          continue;
        }
        s.mesh.position.x += s.vx * dt;
        s.mesh.position.y += s.vy * dt;
        s.mesh.position.z += s.vz * dt;
        s.vy -= 10 * dt;
        s.mesh.scale.setScalar(Math.max(0.1, s.life * 2));
      }

      // Smooth damped camera tracking down the alley
      shake = Math.max(0, shake - dt * 1.1);
      const sx = (Math.random() - 0.5) * shake;
      const sy = (Math.random() - 0.5) * shake;

      if (phase === 'roll') {
        const camZ = Math.max(-2.2, ballZ + 4.3);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, ballX * 0.35 + sx, 6, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, 2.35 + sy, 5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, camZ, 5.5, dt);
        _camTarget.set(ballX * 0.2, 0.35, Math.min(PIN_DECK_Z, ballZ - 3.4));
      } else if (phase === 'settle') {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, 0 + sx, 4, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, 2.4 + sy, 4, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, -2.8, 4, dt);
        _camTarget.set(0, 0.4, PIN_DECK_Z - 0.3);
      } else {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, ballX * 0.22, 5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, 3.6, 5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, 8.9, 5, dt);
        _camTarget.set(0, 0.35, -3.5);
      }
      camera.lookAt(_camTarget);
    }, camera);

    return () => {
      stopLoop();
      ro.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      handle.dispose();
    };
  }, [mode, audio, roundKey, onScoreChange, onGameOver]);

  const isCpuTurn = mode === 'vs_cpu' && hud.turn === 2;
  const promptText = isCpuTurn
    ? 'CPU IS AIMING...'
    : hud.phase === 'aim'
    ? `P${hud.turn}: TAP TO LOCK AIM`
    : hud.phase === 'power'
    ? `P${hud.turn}: TAP TO BOWL!`
    : 'WATCH THOSE PINS!';

  return (
    <div
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        tapRef.current();
      }}
      className="relative w-full h-full overflow-hidden rounded-[26px] border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#0f172a] select-none cursor-pointer"
    >
      {/* Dedicated isolated WebGL mount */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Minimal top scorecards (solid rgba surface, no backdrop-filter) */}
      <div className="pointer-events-none absolute top-3 inset-x-3 flex items-center justify-between gap-2">
        {[
          { label: 'P1 BLUE', bg: '#29B6F6', scores: hud.p1Scores, total: hud.p1Total, active: hud.turn === 1 && hud.phase !== 'done' },
          { label: mode === 'vs_cpu' ? 'CPU RED' : 'P2 RED', bg: '#FF3B30', scores: hud.p2Scores, total: hud.p2Total, active: hud.turn === 2 && hud.phase !== 'done' },
        ].map((card) => (
          <div
            key={card.label}
            className="flex flex-col gap-1 px-3 py-1.5 rounded-2xl border-[3px] border-zinc-950 shadow-[0_4px_0_#111111]"
            style={{ backgroundColor: card.active ? card.bg : 'rgba(24, 34, 48, 0.92)' }}
          >
            <div className="flex items-center justify-between gap-4">
              <span className={`font-display text-xs font-bold ${card.active ? 'text-zinc-950' : 'text-white'}`}>
                {card.label}
              </span>
              <span className={`font-display text-lg font-bold leading-none ${card.active ? 'text-zinc-950' : 'text-amber-300'}`}>
                {card.total}
              </span>
            </div>
            <div className="flex items-center gap-1">
              {[0, 1, 2].map((i) => {
                const v = card.scores[i];
                return (
                  <span
                    key={i}
                    className={`w-7 h-5 rounded-md border border-zinc-950 flex items-center justify-center font-mono text-[11px] font-bold ${
                      card.active ? 'bg-white text-zinc-950' : 'bg-slate-900 text-slate-300'
                    }`}
                  >
                    {v === undefined ? '-' : v === 15 ? 'X' : v}
                  </span>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Comic Strike / Gutter Callout */}
      {hud.callout && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div
            className="px-6 py-3 rounded-2xl border-[4px] border-zinc-950 shadow-[0_7px_0_#111111] -rotate-3 animate-stamp-pop"
            style={{ backgroundColor: hud.callout.color }}
          >
            <span className="font-display text-3xl sm:text-4xl font-bold text-zinc-950">
              {hud.callout.text}
            </span>
          </div>
        </div>
      )}

      {/* Top Flipped P2 Action Dock for Shared Portrait Phone Play */}
      {mode === 'local_2p' && hud.turn === 2 && hud.phase !== 'done' && (
        <div
          className={`absolute top-[72px] sm:top-3 left-1/2 -translate-x-1/2 w-[min(360px,90%)] sm:w-[min(300px,42%)] flex flex-col items-center gap-1.5 z-10 ${
            flipTopPlayer ? 'rotate-180' : ''
          }`}
        >
          {hud.phase === 'power' && (
            <div className="relative w-full h-4 rounded-full bg-white border-[3px] border-[#232A32] overflow-hidden shadow-[0_3px_0_#232A32]">
              <div className="absolute inset-y-0 left-[22%] right-[22%] bg-[#F5B422]" />
              <div className="absolute inset-y-0 left-[38%] right-[38%] bg-[#58B847]" />
              <div
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-white border-[2.5px] border-[#232A32]"
                style={{ left: `${50 + hud.needle * 44}%` }}
              />
            </div>
          )}
          <button
            type="button"
            onClick={() => tapRef.current()}
            disabled={hud.phase === 'roll' || hud.phase === 'settle'}
            className="w-full py-2 px-4 rounded-2xl border-[3px] border-zinc-950 shadow-[0_4px_0_#111111] font-display text-sm font-bold bg-rose-500 text-white active:translate-y-0.5 cursor-pointer disabled:opacity-70"
          >
            {promptText}
          </button>
        </div>
      )}

      {/* Compact Bottom Control Dock */}
      <div className={`absolute bottom-2 sm:bottom-3 left-1/2 -translate-x-1/2 w-[min(380px,92%)] flex flex-col items-center gap-2 ${mode === 'local_2p' && hud.turn === 2 ? 'opacity-40 pointer-events-none' : ''}`}>
        {hud.phase === 'power' && !(mode === 'local_2p' && hud.turn === 2) && (
          <div className="relative w-full h-5 rounded-full bg-white border-[3px] border-[#232A32] overflow-hidden shadow-[0_4px_0_#232A32]">
            <div className="absolute inset-y-0 left-[22%] right-[22%] bg-[#F5B422]" />
            <div className="absolute inset-y-0 left-[38%] right-[38%] bg-[#58B847]" />
            <div
              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-white border-[3px] border-[#232A32]"
              style={{ left: `${50 + hud.needle * 44}%` }}
            />
          </div>
        )}

        <button
          type="button"
          onClick={() => tapRef.current()}
          disabled={isCpuTurn || hud.phase === 'roll' || hud.phase === 'settle' || hud.phase === 'done'}
          className={`w-full py-2.5 px-4 rounded-2xl border-[3px] border-zinc-950 shadow-[0_5px_0_#111111] font-display text-base font-bold transition-transform active:translate-y-0.5 cursor-pointer disabled:opacity-80 ${
            hud.turn === 1 ? 'bg-sky-400 text-zinc-950' : 'bg-rose-500 text-white'
          }`}
        >
          {promptText}
        </button>
      </div>
    </div>
  );
};
