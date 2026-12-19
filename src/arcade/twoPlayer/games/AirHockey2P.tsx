import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { TwoPlayerGameProps } from '../TwoPlayerProps';
import { addStudioLightRig, createArcadeThree } from '../../three/arcadeThree';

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

  // Clean frosty arcade surface
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, c.width, c.height);

  // Subtle air-hole dot matrix
  ctx.fillStyle = 'rgba(148, 163, 184, 0.28)';
  for (let y = 18; y < c.height; y += 22) {
    for (let x = 18; x < c.width; x += 22) {
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Soft glossy diagonal glare
  const grad = ctx.createLinearGradient(0, 0, c.width, c.height);
  grad.addColorStop(0, 'rgba(56, 189, 248, 0.08)');
  grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.22)');
  grad.addColorStop(1, 'rgba(244, 63, 94, 0.08)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, c.width, c.height);

  // Center line
  ctx.strokeStyle = '#FF3B30';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(0, c.height / 2);
  ctx.lineTo(c.width, c.height / 2);
  ctx.stroke();

  // Center faceoff circle
  ctx.beginPath();
  ctx.arc(c.width / 2, c.height / 2, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#FF3B30';
  ctx.beginPath();
  ctx.arc(c.width / 2, c.height / 2, 10, 0, Math.PI * 2);
  ctx.fill();

  // Top & Bottom goal crease arcs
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
    new THREE.CylinderGeometry(MALLET_R, MALLET_R * 1.04, 0.13, 28),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.1 }),
  );
  bumper.position.y = 0.065;
  bumper.castShadow = true;
  g.add(bumper);

  const deck = new THREE.Mesh(
    new THREE.CylinderGeometry(MALLET_R * 0.9, MALLET_R * 0.96, 0.09, 28),
    new THREE.MeshPhysicalMaterial({ color: colorHex, roughness: 0.18, metalness: 0.18, clearcoat: 0.95 }),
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
  const glowRing = new THREE.Mesh(new THREE.TorusGeometry(MALLET_R * 0.88, 0.025, 8, 28), glowMat);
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
  const handle = new THREE.Mesh(
    new THREE.LatheGeometry(handlePts, 20),
    new THREE.MeshPhysicalMaterial({ color: colorHex, roughness: 0.16, clearcoat: 1.0 }),
  );
  handle.castShadow = true;
  g.add(handle);

  return { group: g, glowMat };
}

export const AirHockey2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [goalBanner, setGoalBanner] = useState<{ text: string; color: string } | null>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const handle = createArcadeThree(mount, 0x0b1220, 0x0b1220);
    const { scene, renderer } = handle;

    const camera = new THREE.PerspectiveCamera(42, Math.max(1, mount.clientWidth) / Math.max(1, mount.clientHeight), 0.1, 60);
    // Clean elevated broadcast angle so both players see the whole rink clearly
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

    // Dark floor backdrop
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 36),
      new THREE.MeshStandardMaterial({ color: 0x090f1d, roughness: 0.8 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.85;
    scene.add(floor);

    // Table pedestal body
    const cabinet = new THREE.Mesh(
      new THREE.BoxGeometry(TABLE_W + 0.8, 0.8, TABLE_L + 0.8),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.5 }),
    );
    cabinet.position.y = -0.42;
    cabinet.receiveShadow = true;
    scene.add(cabinet);

    // Ice playfield with air-hole texture
    const iceTex = createAirHockeyIceTexture();
    iceTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const ice = new THREE.Mesh(
      new THREE.PlaneGeometry(TABLE_W, TABLE_L),
      new THREE.MeshPhysicalMaterial({
        map: iceTex,
        roughness: 0.14,
        metalness: 0.04,
        clearcoat: 0.92,
        clearcoatRoughness: 0.08,
      }),
    );
    ice.rotation.x = -Math.PI / 2;
    ice.position.y = 0.002;
    ice.receiveShadow = true;
    scene.add(ice);

    // Invisible raycast plane matching the ice surface
    const rayPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    // Brushed aluminum side rails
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

    // End walls with recessed goal cutouts
    const segW = HALF_W - GOAL_HALF;
    for (const zSign of [-1, 1]) {
      for (const xSign of [-1, 1]) {
        const endSeg = new THREE.Mesh(new THREE.BoxGeometry(segW, 0.36, 0.28), railMat);
        endSeg.position.set(xSign * (GOAL_HALF + segW / 2), 0.18, zSign * (HALF_L + 0.14));
        endSeg.castShadow = true;
        scene.add(endSeg);
      }
      // Goal back trough glowing strip
      const goalStrip = new THREE.Mesh(
        new THREE.BoxGeometry(GOAL_W, 0.14, 0.18),
        zSign === 1 ? trimBlue : trimRed,
      );
      goalStrip.position.set(0, 0.08, zSign * (HALF_L + 0.18));
      scene.add(goalStrip);
    }

    // Mallets
    const p1Actor = buildMalletMesh(0x0ea5e9, 0x38bdf8);
    const p2Actor = buildMalletMesh(0xef4444, 0xfb7185);
    scene.add(p1Actor.group);
    scene.add(p2Actor.group);

    // Multi-part Puck
    const puckGroup = new THREE.Group();
    const puckBase = new THREE.Mesh(
      new THREE.CylinderGeometry(PUCK_R, PUCK_R, 0.1, 24),
      new THREE.MeshPhysicalMaterial({ color: 0x18181b, roughness: 0.22, metalness: 0.35, clearcoat: 0.9 }),
    );
    puckBase.position.y = 0.05;
    puckBase.castShadow = true;
    puckGroup.add(puckBase);

    const puckRing = new THREE.Mesh(
      new THREE.TorusGeometry(PUCK_R * 0.72, 0.025, 8, 24),
      new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.95, roughness: 0.2 }),
    );
    puckRing.rotation.x = Math.PI / 2;
    puckRing.position.y = 0.105;
    puckGroup.add(puckRing);
    scene.add(puckGroup);

    // Speed trail spheres
    const trailNodes: THREE.Mesh[] = [];
    const trailGeo = new THREE.CylinderGeometry(PUCK_R * 0.75, PUCK_R * 0.75, 0.04, 14);
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(
        trailGeo,
        new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: (i + 1) / 16 }),
      );
      m.position.y = 0.03;
      scene.add(m);
      trailNodes.push(m);
    }

    // Impact sparks pool
    const sparkGeo = new THREE.OctahedronGeometry(0.065, 0);
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const sparks: { mesh: THREE.Mesh; vx: number; vy: number; vz: number; life: number }[] = [];
    const spawnSparks = (x: number, z: number, count: number) => {
      for (let i = 0; i < count; i++) {
        const mesh = new THREE.Mesh(sparkGeo, sparkMat);
        mesh.position.set(x, 0.16, z);
        scene.add(mesh);
        const a = Math.random() * Math.PI * 2;
        const spd = 2.0 + Math.random() * 4.5;
        sparks.push({ mesh, vx: Math.cos(a) * spd, vy: 1.5 + Math.random() * 2.5, vz: Math.sin(a) * spd, life: 0.28 });
      }
    };

    // Physics state
    const m1 = { x: 0, z: HALF_L - 1.1, vx: 0, vz: 0, pid: -1 };
    const m2 = { x: 0, z: -HALF_L + 1.1, vx: 0, vz: 0, pid: -1 };
    const puck = { x: 0, z: 0, vx: 0, vz: 0 };
    const trailHistory: { x: number; z: number }[] = [];

    let s1 = 0;
    let s2 = 0;
    let freezeTimer = 0.5;
    let shake = 0;
    let bannerTimer = 0;
    let finished = false;
    const keys = new Set<string>();

    onScoreChange(0, 0, 'First to 5');

    const resetRound = (toward: 1 | 2) => {
      m1.x = 0;
      m1.z = HALF_L - 1.1;
      m1.vx = 0;
      m1.vz = 0;
      m2.x = 0;
      m2.z = -HALF_L + 1.1;
      m2.vx = 0;
      m2.vz = 0;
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

    // Raycast helpers (reused objects)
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
      renderer.domElement.setPointerCapture(e.pointerId);
      const pt = toTable(e.clientX, e.clientY);
      if (!pt) return;
      if (pt.z >= 0) {
        m1.pid = e.pointerId;
        moveMallet(m1, false, pt.x, pt.z);
      } else if (mode === 'local_2p') {
        m2.pid = e.pointerId;
        moveMallet(m2, true, pt.x, pt.z);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const pt = toTable(e.clientX, e.clientY);
      if (!pt) return;
      if (e.pointerId === m1.pid) moveMallet(m1, false, pt.x, pt.z);
      else if (e.pointerId === m2.pid && mode === 'local_2p') moveMallet(m2, true, pt.x, pt.z);
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerId === m1.pid) m1.pid = -1;
      if (e.pointerId === m2.pid) m2.pid = -1;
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
        spawnSparks(puck.x, puck.z, spd > 8 ? 8 : 4);
      }
    };

    const stopLoop = handle.startLoop((dt) => {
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

      if (!finished) {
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
                onGameOver(1, 'Blue Wins 3D Air Hockey!', s1, s2);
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
              setGoalBanner({ text: 'RED GOAL!', color: '#FF3B30' });
              audio.playGoal();
              onScoreChange(s1, s2, 'First to 5');
              if (s2 >= WIN_SCORE) {
                finished = true;
                onGameOver(2, mode === 'vs_cpu' ? 'CPU Wins 3D Air Hockey!' : 'Red Wins 3D Air Hockey!', s1, s2);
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
        }
      }

      m1.vx *= 0.72;
      m1.vz *= 0.72;
      m2.vx *= 0.72;
      m2.vz *= 0.72;

      // Sync 3D transforms
      p1Actor.group.position.set(m1.x, 0, m1.z);
      p2Actor.group.position.set(m2.x, 0, m2.z);
      p1Actor.glowMat.emissiveIntensity = m1.pid !== -1 ? 1.8 : 0.65;
      p2Actor.glowMat.emissiveIntensity = m2.pid !== -1 ? 1.8 : 0.65;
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
        s.vy -= 9 * dt;
        s.mesh.scale.setScalar(Math.max(0.1, s.life * 3.5));
      }

      shake = Math.max(0, shake - dt * 1.1);
      camera.position.set(
        (Math.random() - 0.5) * shake,
        10.6 + (Math.random() - 0.5) * shake * 0.5,
        5.2,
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
  }, [mode, roundKey, audio, onScoreChange, onGameOver]);

  return (
    <div className="relative w-full h-full overflow-hidden rounded-[26px] border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#0b1220] select-none">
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

      <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 px-3.5 py-1 rounded-full bg-slate-900/85 border-2 border-zinc-950 text-[11px] font-display font-bold text-slate-200">
        Drag your striker · WASD / Arrows
      </div>
    </div>
  );
};
