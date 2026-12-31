import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { DualPromptOverlay } from '../components/DualPromptOverlay';
import { TwoPlayerGameProps } from '../TwoPlayerProps';
import { addStudioLightRig, createArcadeThree, createBurstPool } from '../../three/arcadeThree';

const TABLE_W = 5.4;
const TABLE_L = 8.4;
const HALF_W = TABLE_W / 2;
const HALF_L = TABLE_L / 2;
const MALLET_R = 0.36;
const PUCK_R = 0.22;
const GOAL_W = 1.9;
const GOAL_HALF = GOAL_W / 2;
const WIN_SCORE = 5;

function createAirHockeyIceTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 768;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, c.width, c.height);

  ctx.fillStyle = 'rgba(148, 163, 184, 0.28)';
  for (let y = 18; y < c.height; y += 22) {
    for (let x = 18; x < c.width; x += 22) {
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const grad = ctx.createLinearGradient(0, 0, c.width, c.height);
  grad.addColorStop(0, 'rgba(56, 189, 248, 0.08)');
  grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.22)');
  grad.addColorStop(1, 'rgba(244, 63, 94, 0.08)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, c.width, c.height);

  ctx.strokeStyle = '#FF3B30';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(0, c.height / 2);
  ctx.lineTo(c.width, c.height / 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(c.width / 2, c.height / 2, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#FF3B30';
  ctx.beginPath();
  ctx.arc(c.width / 2, c.height / 2, 10, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#EF4444';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(c.width / 2, 0, 106, 0, Math.PI);
  ctx.stroke();

  ctx.strokeStyle = '#0EA5E9';
  ctx.beginPath();
  ctx.arc(c.width / 2, c.height, 106, Math.PI, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildMalletMesh(colorHex: number, glowHex: number): { group: THREE.Group; glowMat: THREE.MeshStandardMaterial } {
  const g = new THREE.Group();

  const bumper = new THREE.Mesh(
    new THREE.CylinderGeometry(MALLET_R, MALLET_R * 1.04, 0.13, 24),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.1 }),
  );
  bumper.position.y = 0.065;
  bumper.castShadow = true;
  g.add(bumper);

  const deckMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.22, metalness: 0.2 });
  const deck = new THREE.Mesh(
    new THREE.CylinderGeometry(MALLET_R * 0.9, MALLET_R * 0.96, 0.09, 24),
    deckMat,
  );
  deck.position.y = 0.16;
  deck.castShadow = true;
  g.add(deck);

  const glowMat = new THREE.MeshStandardMaterial({
    color: glowHex,
    emissive: glowHex,
    emissiveIntensity: 0.6,
    roughness: 0.25,
  });
  const glowRing = new THREE.Mesh(new THREE.TorusGeometry(MALLET_R * 0.88, 0.025, 8, 24), glowMat);
  glowRing.rotation.x = Math.PI / 2;
  glowRing.position.y = 0.21;
  g.add(glowRing);

  const handlePts = [
    new THREE.Vector2(0, 0.2),
    new THREE.Vector2(0.14, 0.2),
    new THREE.Vector2(0.12, 0.36),
    new THREE.Vector2(0.18, 0.45),
    new THREE.Vector2(0.17, 0.56),
    new THREE.Vector2(0.08, 0.62),
    new THREE.Vector2(0, 0.62),
  ];
  const handle = new THREE.Mesh(new THREE.LatheGeometry(handlePts, 16), deckMat);
  handle.castShadow = true;
  g.add(handle);

  return { group: g, glowMat };
}

export const AirHockey2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  playerCount = 2,
  paused = false,
  onScoreChange,
  onGameOver,
}) => {
  const is4P = playerCount === 4;
  const is3P = playerCount === 3;
  const isMulti = playerCount > 2;
  const mountRef = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(Boolean(paused));
  pausedRef.current = Boolean(paused);
  const [goalBanner, setGoalBanner] = useState<{ text: string; color: string } | null>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const handle = createArcadeThree(mount, 0x0b1220, 0x0b1220);
    const { scene, renderer } = handle;

    const camera = new THREE.PerspectiveCamera(42, Math.max(1, mount.clientWidth) / Math.max(1, mount.clientHeight), 0.1, 60);
    camera.position.set(0, 10.6, 5.2);
    camera.lookAt(0, 0, 0.15);

    addStudioLightRig(scene, {
      keyPos: [6, 15, 6],
      keyColor: 0xffffff,
      keyIntensity: 2.0,
      shadowBounds: 7,
      hemiSky: 0xdbeafe,
      hemiGround: 0x1e293b,
      rimColor: 0x38bdf8,
    });

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 36),
      new THREE.MeshStandardMaterial({ color: 0x090f1d, roughness: 0.8 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.85;
    scene.add(floor);

    const cabinet = new THREE.Mesh(
      new THREE.BoxGeometry(TABLE_W + 0.8, 0.8, TABLE_L + 0.8),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.5 }),
    );
    cabinet.position.y = -0.42;
    cabinet.receiveShadow = true;
    scene.add(cabinet);

    const iceTex = createAirHockeyIceTexture();
    iceTex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    const ice = new THREE.Mesh(
      new THREE.PlaneGeometry(TABLE_W, TABLE_L),
      new THREE.MeshStandardMaterial({
        map: iceTex,
        roughness: 0.18,
        metalness: 0.08,
      }),
    );
    ice.rotation.x = -Math.PI / 2;
    ice.position.y = 0.002;
    ice.receiveShadow = true;
    scene.add(ice);

    const rayPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    const railMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.24, metalness: 0.88 });
    const trimBlue = new THREE.MeshStandardMaterial({ color: 0x29b6f6, emissive: 0x0284c7, emissiveIntensity: 0.9, roughness: 0.25 });
    const trimRed = new THREE.MeshStandardMaterial({ color: 0xff3b30, emissive: 0xdc2626, emissiveIntensity: 0.9, roughness: 0.25 });

    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, TABLE_L + 0.56), railMat);
      rail.position.set(side * (HALF_W + 0.14), 0.18, 0);
      rail.castShadow = true;
      scene.add(rail);

      const ledBlue = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, TABLE_L / 2), trimBlue);
      ledBlue.position.set(side * (HALF_W + 0.01), 0.34, TABLE_L / 4);
      scene.add(ledBlue);

      const ledRed = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, TABLE_L / 2), trimRed);
      ledRed.position.set(side * (HALF_W + 0.01), 0.34, -TABLE_L / 4);
      scene.add(ledRed);
    }

    const segW = HALF_W - GOAL_HALF;
    for (const zSign of [-1, 1]) {
      for (const xSign of [-1, 1]) {
        const endSeg = new THREE.Mesh(new THREE.BoxGeometry(segW, 0.36, 0.28), railMat);
        endSeg.position.set(xSign * (GOAL_HALF + segW / 2), 0.18, zSign * (HALF_L + 0.14));
        endSeg.castShadow = true;
        scene.add(endSeg);
      }
      const goalStrip = new THREE.Mesh(
        new THREE.BoxGeometry(GOAL_W, 0.14, 0.18),
        zSign === 1 ? trimBlue : trimRed,
      );
      goalStrip.position.set(0, 0.08, zSign * (HALF_L + 0.18));
      scene.add(goalStrip);
    }

    const p1Actor = buildMalletMesh(0x0ea5e9, 0x38bdf8);
    const p2Actor = buildMalletMesh(0xef4444, 0xfb7185);
    const p3Actor = isMulti ? buildMalletMesh(0x10b981, 0x34d399) : null;
    const p4Actor = is4P ? buildMalletMesh(0xf59e0b, 0xfbbf24) : null;
    scene.add(p1Actor.group);
    scene.add(p2Actor.group);
    if (p3Actor) scene.add(p3Actor.group);
    if (p4Actor) scene.add(p4Actor.group);

    const puckGroup = new THREE.Group();
    const puckBase = new THREE.Mesh(
      new THREE.CylinderGeometry(PUCK_R, PUCK_R, 0.1, 20),
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.25, metalness: 0.35 }),
    );
    puckBase.position.y = 0.05;
    puckBase.castShadow = true;
    puckGroup.add(puckBase);

    const puckRing = new THREE.Mesh(
      new THREE.TorusGeometry(PUCK_R * 0.72, 0.025, 8, 20),
      new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.95, roughness: 0.2 }),
    );
    puckRing.rotation.x = Math.PI / 2;
    puckRing.position.y = 0.105;
    puckGroup.add(puckRing);
    scene.add(puckGroup);

    const trailNodes: THREE.Mesh[] = [];
    const trailGeo = new THREE.CylinderGeometry(PUCK_R * 0.75, PUCK_R * 0.75, 0.04, 12);
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(
        trailGeo,
        new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: (i + 1) / 14 }),
      );
      m.position.y = 0.03;
      scene.add(m);
      trailNodes.push(m);
    }

    const sparkPool = createBurstPool(scene, 24, 0.065);
    const spawnSparks = (x: number, z: number, count: number) => {
      sparkPool.spawn(x, 0.16, z, 0xfacc15, count, 4.2);
    };

    const m1 = { x: isMulti ? -1.1 : 0, z: HALF_L - 1.1, vx: 0, vz: 0, pid: -1 };
    const m2 = { x: is4P ? 1.1 : 0, z: -HALF_L + 1.1, vx: 0, vz: 0, pid: -1 };
    const m3 = { x: 1.1, z: HALF_L - 1.1, vx: 0, vz: 0, pid: -1 };
    const m4 = { x: -1.1, z: -HALF_L + 1.1, vx: 0, vz: 0, pid: -1 };
    const puck = { x: 0, z: 0, vx: 0, vz: 0 };
    const trailHistory: { x: number; z: number }[] = [];

    let s1 = 0;
    let s2 = 0;
    let freezeTimer = 0.5;
    let shake = 0;
    let bannerTimer = 0;
    let finished = false;
    const keys = new Set<string>();

    onScoreChange(0, 0, is4P ? '2v2 · First to 5' : is3P ? '2v1 · First to 5' : 'First to 5');

    const resetRound = (toward: 1 | 2) => {
      m1.x = isMulti ? -1.1 : 0;
      m1.z = HALF_L - 1.1;
      m1.vx = 0;
      m1.vz = 0;
      m2.x = is4P ? 1.1 : 0;
      m2.z = -HALF_L + 1.1;
      m2.vx = 0;
      m2.vz = 0;
      m3.x = 1.1;
      m3.z = HALF_L - 1.1;
      m3.vx = 0;
      m3.vz = 0;
      m4.x = -1.1;
      m4.z = -HALF_L + 1.1;
      m4.vx = 0;
      m4.vz = 0;
      puck.x = 0;
      puck.z = toward === 1 ? 0.65 : -0.65;
      puck.vx = (Math.random() - 0.5) * 0.9;
      puck.vz = 0;
      trailHistory.length = 0;
      freezeTimer = 0.45;
    };

    const moveMallet = (m: typeof m1, isTop: boolean, x: number, z: number, dtScale = 24) => {
      const nx = THREE.MathUtils.clamp(x, -HALF_W + MALLET_R, HALF_W - MALLET_R);
      const minZ = isTop ? -HALF_L + MALLET_R : MALLET_R + 0.08;
      const maxZ = isTop ? -MALLET_R - 0.08 : HALF_L - MALLET_R;
      const nz = THREE.MathUtils.clamp(z, minZ, maxZ);
      m.vx = (nx - m.x) * dtScale;
      m.vz = (nz - m.z) * dtScale;
      m.x = nx;
      m.z = nz;
    };

    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const hitPt = new THREE.Vector3();

    const toTable = (clientX: number, clientY: number): { x: number; z: number } | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const ok = raycaster.ray.intersectPlane(rayPlane, hitPt);
      return ok ? { x: hitPt.x, z: hitPt.z } : null;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (pausedRef.current) return;
      renderer.domElement.setPointerCapture(e.pointerId);
      const pt = toTable(e.clientX, e.clientY);
      if (!pt) return;
      if (pt.z >= 0) {
        if (isMulti) {
          const d1 = m1.pid === -1 ? Math.hypot(pt.x - m1.x, pt.z - m1.z) : 999;
          const d3 = m3.pid === -1 ? Math.hypot(pt.x - m3.x, pt.z - m3.z) : 999;
          if (d1 <= d3 && m1.pid === -1) {
            m1.pid = e.pointerId;
            moveMallet(m1, false, pt.x, pt.z);
          } else if (m3.pid === -1) {
            m3.pid = e.pointerId;
            moveMallet(m3, false, pt.x, pt.z);
          }
        } else {
          m1.pid = e.pointerId;
          moveMallet(m1, false, pt.x, pt.z);
        }
      } else if (mode === 'local_2p' || isMulti) {
        if (is4P) {
          const d2 = m2.pid === -1 ? Math.hypot(pt.x - m2.x, pt.z - m2.z) : 999;
          const d4 = m4.pid === -1 ? Math.hypot(pt.x - m4.x, pt.z - m4.z) : 999;
          if (d2 <= d4 && m2.pid === -1) {
            m2.pid = e.pointerId;
            moveMallet(m2, true, pt.x, pt.z);
          } else if (m4.pid === -1) {
            m4.pid = e.pointerId;
            moveMallet(m4, true, pt.x, pt.z);
          }
        } else {
          m2.pid = e.pointerId;
          moveMallet(m2, true, pt.x, pt.z);
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const pt = toTable(e.clientX, e.clientY);
      if (!pt) return;
      if (e.pointerId === m1.pid) moveMallet(m1, false, pt.x, pt.z);
      else if (e.pointerId === m3.pid && isMulti) moveMallet(m3, false, pt.x, pt.z);
      else if (e.pointerId === m2.pid && (mode === 'local_2p' || isMulti)) moveMallet(m2, true, pt.x, pt.z);
      else if (e.pointerId === m4.pid && is4P) moveMallet(m4, true, pt.x, pt.z);
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerId === m1.pid) m1.pid = -1;
      if (e.pointerId === m2.pid) m2.pid = -1;
      if (e.pointerId === m3.pid) m3.pid = -1;
      if (e.pointerId === m4.pid) m4.pid = -1;
    };

    const onKeyDown = (e: KeyboardEvent) => keys.add(e.code);
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const ro = new ResizeObserver(() => {
      handle.resize(mount.clientWidth, mount.clientHeight, camera);
    });
    ro.observe(mount);

    const hitMallet = (m: typeof m1) => {
      const dx = puck.x - m.x;
      const dz = puck.z - m.z;
      const dist = Math.hypot(dx, dz);
      const minD = MALLET_R + PUCK_R;
      if (dist < minD && dist > 0.001) {
        const nx = dx / dist;
        const nz = dz / dist;
        puck.x = m.x + nx * (minD + 0.02);
        puck.z = m.z + nz * (minD + 0.02);

        const relVx = puck.vx - m.vx;
        const relVz = puck.vz - m.vz;
        const sep = relVx * nx + relVz * nz;
        if (sep < 0) {
          puck.vx -= 1.85 * sep * nx;
          puck.vz -= 1.85 * sep * nz;
        }
        puck.vx += nx * 1.9 + m.vx * 0.3;
        puck.vz += nz * 1.9 + m.vz * 0.3;

        const spd = Math.hypot(puck.vx, puck.vz);
        if (spd > 12.2) {
          puck.vx = (puck.vx / spd) * 12.2;
          puck.vz = (puck.vz / spd) * 12.2;
        }
        audio.playHockeyClack();
        shake = Math.min(0.24, spd > 8 ? 0.16 : 0.08);
        spawnSparks(puck.x, puck.z, spd > 8 ? 7 : 3);
      }
    };

    const stopLoop = handle.startLoop((dt) => {
      if (!pausedRef.current) {
        const ks = 6.4 * dt;
        if (keys.has('KeyA')) moveMallet(m1, false, m1.x - ks, m1.z);
        if (keys.has('KeyD')) moveMallet(m1, false, m1.x + ks, m1.z);
        if (keys.has('KeyW')) moveMallet(m1, false, m1.x, m1.z - ks);
        if (keys.has('KeyS')) moveMallet(m1, false, m1.x, m1.z + ks);

        if (mode === 'local_2p') {
          if (keys.has('ArrowLeft')) moveMallet(m2, true, m2.x - ks, m2.z);
          if (keys.has('ArrowRight')) moveMallet(m2, true, m2.x + ks, m2.z);
          if (keys.has('ArrowUp')) moveMallet(m2, true, m2.x, m2.z - ks);
          if (keys.has('ArrowDown')) moveMallet(m2, true, m2.x, m2.z + ks);
        } else {
          const defendX = THREE.MathUtils.clamp(puck.x, -GOAL_HALF + 0.16, GOAL_HALF - 0.16);
          const tx = puck.z < 0.2 ? puck.x : defendX;
          const ty = puck.z < 0.2 && puck.z > -HALF_L + 0.6 ? Math.min(-0.5, puck.z - 0.35) : -HALF_L + 1.05;
          const maxS = 5.0 * dt;
          moveMallet(
            m2,
            true,
            m2.x + THREE.MathUtils.clamp((tx - m2.x) * 0.2, -maxS, maxS),
            m2.z + THREE.MathUtils.clamp((ty - m2.z) * 0.2, -maxS, maxS),
          );
        }

        if (bannerTimer > 0) {
          bannerTimer -= dt;
          if (bannerTimer <= 0) setGoalBanner(null);
        }
      }

      if (!finished && !pausedRef.current) {
        if (freezeTimer > 0) {
          freezeTimer -= dt;
        } else {
          puck.x += puck.vx * dt;
          puck.z += puck.vz * dt;
          const damp = Math.pow(0.992, dt * 60);
          puck.vx *= damp;
          puck.vz *= damp;

          trailHistory.push({ x: puck.x, z: puck.z });
          if (trailHistory.length > trailNodes.length) trailHistory.shift();

          if (puck.x - PUCK_R < -HALF_W) {
            puck.x = -HALF_W + PUCK_R;
            puck.vx = Math.abs(puck.vx) * 0.94;
            audio.playHockeyClack();
            spawnSparks(puck.x, puck.z, 3);
          } else if (puck.x + PUCK_R > HALF_W) {
            puck.x = HALF_W - PUCK_R;
            puck.vx = -Math.abs(puck.vx) * 0.94;
            audio.playHockeyClack();
            spawnSparks(puck.x, puck.z, 3);
          }

          const inGoalX = Math.abs(puck.x) < GOAL_HALF - PUCK_R * 0.35;
          if (puck.z - PUCK_R < -HALF_L) {
            if (inGoalX) {
              s1 += 1;
              shake = 0.28;
              bannerTimer = 0.85;
              setGoalBanner({ text: 'BLUE GOAL!', color: '#29B6F6' });
              audio.playGoal();
              onScoreChange(s1, s2, 'First to 5');
              if (s1 >= WIN_SCORE) {
                finished = true;
                onGameOver(1, is4P ? 'Team Blue (P1+P3) Wins Hockey!' : is3P ? 'P1+P3 Team Wins Hockey!' : 'Blue Wins 3D Air Hockey!', s1, s2);
              } else resetRound(2);
            } else {
              puck.z = -HALF_L + PUCK_R;
              puck.vz = Math.abs(puck.vz) * 0.94;
              audio.playHockeyClack();
              spawnSparks(puck.x, puck.z, 3);
            }
          } else if (puck.z + PUCK_R > HALF_L) {
            if (inGoalX) {
              s2 += 1;
              shake = 0.28;
              bannerTimer = 0.85;
              setGoalBanner({ text: is4P ? 'TEAM RED GOAL!' : 'RED GOAL!', color: '#FF3B30' });
              audio.playGoal();
              onScoreChange(s1, s2, is4P ? '2v2 · First to 5' : 'First to 5');
              if (s2 >= WIN_SCORE) {
                finished = true;
                onGameOver(
                  2,
                  is4P
                    ? 'Team Red (P2+P4) Wins Hockey!'
                    : is3P
                      ? 'P2 Red Solo Wins Hockey!'
                      : mode === 'vs_cpu'
                        ? 'CPU Wins 3D Air Hockey!'
                        : 'Red Wins 3D Air Hockey!',
                  s1,
                  s2,
                );
              } else resetRound(1);
            } else {
              puck.z = HALF_L - PUCK_R;
              puck.vz = -Math.abs(puck.vz) * 0.94;
              audio.playHockeyClack();
              spawnSparks(puck.x, puck.z, 3);
            }
          }

          hitMallet(m1);
          hitMallet(m2);
          if (isMulti) hitMallet(m3);
          if (is4P) hitMallet(m4);
        }
      }

      m1.vx *= 0.72;
      m1.vz *= 0.72;
      m2.vx *= 0.72;
      m2.vz *= 0.72;
      m3.vx *= 0.72;
      m3.vz *= 0.72;
      m4.vx *= 0.72;
      m4.vz *= 0.72;

      p1Actor.group.position.set(m1.x, 0, m1.z);
      p2Actor.group.position.set(m2.x, 0, m2.z);
      p1Actor.glowMat.emissiveIntensity = m1.pid !== -1 ? 1.8 : 0.65;
      p2Actor.glowMat.emissiveIntensity = m2.pid !== -1 ? 1.8 : 0.65;
      if (p3Actor) {
        p3Actor.group.position.set(m3.x, 0, m3.z);
        p3Actor.glowMat.emissiveIntensity = m3.pid !== -1 ? 1.8 : 0.65;
      }
      if (p4Actor) {
        p4Actor.group.position.set(m4.x, 0, m4.z);
        p4Actor.glowMat.emissiveIntensity = m4.pid !== -1 ? 1.8 : 0.65;
      }
      puckGroup.position.set(puck.x, 0, puck.z);

      for (let i = 0; i < trailNodes.length; i++) {
        const entry = trailHistory[i];
        if (entry) {
          trailNodes[i].visible = true;
          trailNodes[i].position.set(entry.x, 0.03, entry.z);
          const ratio = (i + 1) / trailNodes.length;
          trailNodes[i].scale.setScalar(ratio);
        } else {
          trailNodes[i].visible = false;
        }
      }

      sparkPool.update(dt);

      shake = Math.max(0, shake - dt * 1.1);
      const pScale = camera.aspect < 0.85 ? Math.min(1.85, 0.96 / Math.max(0.42, camera.aspect)) : 1.0;
      camera.position.set(
        (Math.random() - 0.5) * shake,
        10.6 * pScale + (Math.random() - 0.5) * shake * 0.5,
        5.2 * pScale,
      );
      camera.lookAt(0, 0, 0.15);
    }, camera);

    return () => {
      stopLoop();
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      handle.dispose();
    };
  }, [mode, roundKey, playerCount, isMulti, is3P, is4P, audio, onScoreChange, onGameOver]);

  return (
    <div className="relative w-full h-full overflow-hidden rounded-[26px] border-[4px] border-[#232A32] shadow-[0_8px_0_#232A32] bg-[#DCE8F3] select-none">
      <div ref={mountRef} className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing" />

      {goalBanner && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div
            className="px-6 py-3 rounded-2xl border-[4px] border-zinc-950 shadow-[0_7px_0_#111111] -rotate-3 animate-stamp-pop"
            style={{ backgroundColor: goalBanner.color }}
          >
            <span className="font-display text-3xl sm:text-4xl font-bold text-zinc-950">
              {goalBanner.text}
            </span>
          </div>
        </div>
      )}

      <DualPromptOverlay
        mode={mode}
        flipTopPlayer={flipTopPlayer}
        text="Drag your striker"
      />
    </div>
  );
};
