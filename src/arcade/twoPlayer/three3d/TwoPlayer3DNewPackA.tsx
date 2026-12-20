import React, { useRef, useState } from 'react';
import * as THREE from 'three';
import { createBurstPool, createRadialShadowTexture } from '../../three/arcadeThree';
import {
  animateHeroRig3D,
  buildHeroRig3D,
  buildKartRig3D,
  createArenaFloorTex3D,
} from '../../three/arcade3dParts';
import { DualPromptOverlay } from '../components/DualPromptOverlay';
import { PhoneJoystick } from '../components/PhoneJoystick';
import { SplitPhoneFrame } from '../components/SplitPhoneFrame';
import { TwoPlayerGameProps } from '../TwoPlayerProps';
import { TwoPlayer3DCanvas } from './TwoPlayer3DHost';

// ─────────────────────────────────────────────────────────────────────────────
// NEW 3D #1: KART DRIFT 3D — Twin-Lane Top-View Drift Circuit
// ─────────────────────────────────────────────────────────────────────────────
export const KartDrift3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const joy1 = useRef({ x: 0, y: 0 });
  const joy2 = useRef({ x: 0, y: 0 });
  const boostRef = useRef<{ p1: number; p2: number }>({ p1: 0, p2: 0 });

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU RACER"
      topControls={
        <div className="w-full flex items-center justify-between gap-2">
          <PhoneJoystick colorHex="#FF3B30" label="DRIVE" flipped={flipTopPlayer} onChange={(x, y) => { joy2.current = { x, y }; }} />
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); boostRef.current.p2 = 0.45; audio.playDash(); }} className="px-5 py-2.5 rounded-2xl bg-[#FF3B30] text-white font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">TURBO!</button>
        </div>
      }
      bottomControls={
        <div className="w-full flex items-center justify-between gap-2">
          <PhoneJoystick colorHex="#29B6F6" label="DRIVE" onChange={(x, y) => { joy1.current = { x, y }; }} />
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); boostRef.current.p1 = 0.45; audio.playDash(); }} className="px-5 py-2.5 rounded-2xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">TURBO!</button>
        </div>
      }
      centerContent={
        <div className="w-full h-full rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#0B1726]">
          <TwoPlayer3DCanvas
            backgroundHex={0x0f172a}
            fogHex={0x0f172a}
            camPos={[0, 14.8, 0.8]}
            lookAt={[0, 0, 0]}
            fov={44}
            shadowBounds={8}
            deps={[roundKey, mode]}
            setup={({ scene }) => {
              const burst = createBurstPool(scene, 30, 0.14);
              const shadowTex = createRadialShadowTexture(0.45);
              const trackTex = createArenaFloorTex3D('#334155', '#1e293b', 'rgba(255,255,255,0.08)', 8);
              const floor = new THREE.Mesh(
                new THREE.BoxGeometry(8.2, 0.25, 11.2),
                new THREE.MeshStandardMaterial({ map: trackTex, roughness: 0.72 }),
              );
              floor.position.y = -0.15;
              floor.receiveShadow = true;
              scene.add(floor);

              const island = new THREE.Mesh(
                new THREE.BoxGeometry(3.2, 0.5, 5.4),
                new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45 }),
              );
              island.position.y = 0.25;
              island.castShadow = true;
              scene.add(island);

              const checkpoints: [number, number][] = [[0, -4.1], [-2.8, 0], [0, 4.1], [2.8, 0]];
              const ringMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
              const gateMesh = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.08, 8, 20), ringMat);
              gateMesh.rotation.x = Math.PI / 2;
              gateMesh.position.set(checkpoints[0][0], 0.08, checkpoints[0][1]);
              scene.add(gateMesh);

              const k1 = buildKartRig3D(0x29b6f6, shadowTex);
              const k2 = buildKartRig3D(0xff3b30, shadowTex);
              scene.add(k1, k2);

              const r1 = { x: -2.4, z: 3.6, vx: 0, vz: 0, yaw: Math.PI, cp: 0, laps: 0 };
              const r2 = { x: 2.4, z: 3.6, vx: 0, vz: 0, yaw: Math.PI, cp: 0, laps: 0 };
              let done = false;
              onScoreChange(0, 0, 'First to 5 Checkpoints');

              return (dt) => {
                burst.update(dt);
                if (done) return;

                boostRef.current.p1 = Math.max(0, boostRef.current.p1 - dt);
                boostRef.current.p2 = Math.max(0, boostRef.current.p2 - dt);

                const s1 = boostRef.current.p1 > 0 ? 10.8 : 6.4;
                r1.vx = THREE.MathUtils.lerp(r1.vx, joy1.current.x * s1, Math.min(1, dt * 8));
                r1.vz = THREE.MathUtils.lerp(r1.vz, joy1.current.y * s1, Math.min(1, dt * 8));

                let j2x = joy2.current.x;
                let j2z = joy2.current.y;
                if (mode === 'vs_cpu') {
                  const [tx, tz] = checkpoints[r2.cp % 4];
                  const dx = tx - r2.x, dz = tz - r2.z, d = Math.hypot(dx, dz) || 1;
                  j2x = dx / d; j2z = dz / d;
                }
                const s2 = boostRef.current.p2 > 0 ? 10.4 : 6.1;
                r2.vx = THREE.MathUtils.lerp(r2.vx, j2x * s2, Math.min(1, dt * 8));
                r2.vz = THREE.MathUtils.lerp(r2.vz, j2z * s2, Math.min(1, dt * 8));

                for (const [idx, r] of [r1, r2].entries()) {
                  r.x = THREE.MathUtils.clamp(r.x + r.vx * dt, -3.5, 3.5);
                  r.z = THREE.MathUtils.clamp(r.z + r.vz * dt, -5.0, 5.0);
                  if (Math.abs(r.x) < 1.95 && Math.abs(r.z) < 3.05) {
                    if (1.95 - Math.abs(r.x) < 3.05 - Math.abs(r.z)) r.x = Math.sign(r.x || 1) * 1.95;
                    else r.z = Math.sign(r.z || 1) * 3.05;
                  }
                  if (Math.hypot(r.vx, r.vz) > 0.3) r.yaw = Math.atan2(-r.vz, r.vx);
                  const m = idx === 0 ? k1 : k2;
                  m.position.set(r.x, 0, r.z);
                  m.rotation.y = r.yaw;

                  const [tx, tz] = checkpoints[r.cp % 4];
                  if (Math.hypot(r.x - tx, r.z - tz) < 1.15) {
                    r.cp += 1;
                    audio.playScore();
                    burst.spawn(tx, 0.4, tz, idx === 0 ? 0x29b6f6 : 0xff3b30, 12, 5);
                    onScoreChange(r1.cp, r2.cp, 'First to 8 Gates');
                    if (r.cp >= 8) {
                      done = true;
                      onGameOver(idx === 0 ? 1 : 2, idx === 0 ? 'Blue Wins Kart Drift!' : 'Red Wins Kart Drift!', r1.cp, r2.cp);
                    } else {
                      const lead = r1.cp >= r2.cp ? r1.cp : r2.cp;
                      const [nx, nz] = checkpoints[lead % 4];
                      gateMesh.position.set(nx, 0.08, nz);
                    }
                  }
                }
              };
            }}
          />
        </div>
      }
    />
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// NEW 3D #2: TRON CYCLES 3D — Glowing Light-Wall Grid Clash
// ─────────────────────────────────────────────────────────────────────────────
export const TronCycles3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const turnRef = useRef<(p: 1 | 2, dir: -1 | 1) => void>(() => {});

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU CYCLE"
      topControls={
        <div className="w-full grid grid-cols-2 gap-3">
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); turnRef.current(2, -1); }} className="py-2.5 rounded-2xl bg-[#FF3B30] text-white font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">↺ LEFT</button>
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); turnRef.current(2, 1); }} className="py-2.5 rounded-2xl bg-[#FF3B30] text-white font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">RIGHT ↻</button>
        </div>
      }
      bottomControls={
        <div className="w-full grid grid-cols-2 gap-3">
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); turnRef.current(1, -1); }} className="py-2.5 rounded-2xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">↺ LEFT</button>
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); turnRef.current(1, 1); }} className="py-2.5 rounded-2xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">RIGHT ↻</button>
        </div>
      }
      centerContent={
        <div className="w-full h-full rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#040B1A]">
          <TwoPlayer3DCanvas
            backgroundHex={0x040b1a}
            fogHex={0x040b1a}
            camPos={[0, 14.5, 0.4]}
            lookAt={[0, 0, 0]}
            fov={44}
            shadowBounds={8}
            deps={[roundKey, mode]}
            setup={({ scene }) => {
              const burst = createBurstPool(scene, 28, 0.14);
              const gridTex = createArenaFloorTex3D('#091326', '#0f172a', 'rgba(56,189,248,0.18)', 12);
              const floor = new THREE.Mesh(
                new THREE.BoxGeometry(8.6, 0.25, 11.2),
                new THREE.MeshStandardMaterial({ map: gridTex, roughness: 0.4 }),
              );
              floor.position.y = -0.15;
              scene.add(floor);

              const wallsGroup = new THREE.Group();
              scene.add(wallsGroup);
              const wallGeo = new THREE.BoxGeometry(0.24, 0.5, 0.24);
              const mat1 = new THREE.MeshStandardMaterial({ color: 0x29b6f6, emissive: 0x0284c7, emissiveIntensity: 0.8 });
              const mat2 = new THREE.MeshStandardMaterial({ color: 0xff3b30, emissive: 0xdc2626, emissiveIntensity: 0.8 });

              const bikeGeo = new THREE.BoxGeometry(0.42, 0.36, 0.72);
              const b1Mesh = new THREE.Mesh(bikeGeo, mat1);
              const b2Mesh = new THREE.Mesh(bikeGeo, mat2);
              scene.add(b1Mesh, b2Mesh);

              const DIRS: [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
              let p1 = { x: 0, z: 4.0, dir: 0 }, p2 = { x: 0, z: -4.0, dir: 2 };
              let occupied: { x: number; z: number }[] = [];
              let s1 = 0, s2 = 0, tick = 0, done = false;
              onScoreChange(0, 0, 'First to 3 Wins');

              const reset = () => {
                while (wallsGroup.children.length > 0) wallsGroup.remove(wallsGroup.children[0]);
                occupied = [];
                p1 = { x: 0, z: 4.0, dir: 0 };
                p2 = { x: 0, z: -4.0, dir: 2 };
              };

              turnRef.current = (p, dir) => {
                const target = p === 1 ? p1 : p2;
                target.dir = (target.dir + dir + 4) % 4;
                audio.playUiClick();
              };

              return (dt) => {
                burst.update(dt);
                if (done) return;

                tick += dt;
                const step = 0.25;
                for (const [idx, c] of [p1, p2].entries()) {
                  if (idx === 1 && mode === 'vs_cpu' && Math.random() < dt * 1.4) {
                    const [dx, dz] = DIRS[c.dir];
                    const nx = c.x + dx * 0.75, nz = c.z + dz * 0.75;
                    if (Math.abs(nx) > 3.8 || Math.abs(nz) > 5.0 || occupied.some((o) => Math.hypot(o.x - nx, o.z - nz) < 0.45)) {
                      c.dir = (c.dir + (Math.random() < 0.5 ? 1 : 3)) % 4;
                    }
                  }
                  const [vx, vz] = DIRS[c.dir];
                  c.x += vx * 4.4 * dt;
                  c.z += vz * 4.4 * dt;
                  const m = idx === 0 ? b1Mesh : b2Mesh;
                  m.position.set(c.x, 0.2, c.z);
                  m.rotation.y = c.dir * -Math.PI / 2;
                }

                if (tick >= 0.065) {
                  tick = 0;
                  for (const [idx, c] of [p1, p2].entries()) {
                    const wm = new THREE.Mesh(wallGeo, idx === 0 ? mat1 : mat2);
                    wm.position.set(c.x, 0.25, c.z);
                    wallsGroup.add(wm);
                    occupied.push({ x: c.x, z: c.z });
                  }
                  if (occupied.length > 360) occupied.splice(0, 2);
                }

                const hit = (c: { x: number; z: number }) =>
                  Math.abs(c.x) > 4.05 || Math.abs(c.z) > 5.3 ||
                  occupied.slice(0, -6).some((o) => Math.hypot(o.x - c.x, o.z - c.z) < step);

                const h1 = hit(p1), h2 = hit(p2);
                if (h1 || h2) {
                  if (h1 && !h2) s2 += 1;
                  else if (h2 && !h1) s1 += 1;
                  audio.playExplosion();
                  onScoreChange(s1, s2, 'First to 3 Wins');
                  if (s1 >= 3 || s2 >= 3) {
                    done = true;
                    onGameOver(s1 >= 3 ? 1 : 2, s1 >= 3 ? 'Blue Wins Tron Cycles!' : 'Red Wins Tron Cycles!', s1, s2);
                  } else reset();
                }
              };
            }}
          />
        </div>
      }
    />
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// NEW 3D #3: DODGEBALL 3D — High-Speed Split-Court Ball Fling
// ─────────────────────────────────────────────────────────────────────────────
export const Dodgeball3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const joy1 = useRef({ x: 0, y: 0 });
  const joy2 = useRef({ x: 0, y: 0 });
  const throwRef = useRef<(p: 1 | 2) => void>(() => {});

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU THROWER"
      topControls={
        <div className="w-full flex items-center justify-between gap-2">
          <PhoneJoystick colorHex="#FF3B30" label="DODGE" flipped={flipTopPlayer} onChange={(x, y) => { joy2.current = { x, y }; }} />
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); throwRef.current(2); }} className="px-5 py-2.5 rounded-2xl bg-[#FF3B30] text-white font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">THROW!</button>
        </div>
      }
      bottomControls={
        <div className="w-full flex items-center justify-between gap-2">
          <PhoneJoystick colorHex="#29B6F6" label="DODGE" onChange={(x, y) => { joy1.current = { x, y }; }} />
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); throwRef.current(1); }} className="px-5 py-2.5 rounded-2xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">THROW!</button>
        </div>
      }
      centerContent={
        <div className="w-full h-full rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#1E293B]">
          <TwoPlayer3DCanvas
            backgroundHex={0x1e293b}
            fogHex={0x1e293b}
            camPos={[0, 14.0, 1.2]}
            lookAt={[0, 0, 0]}
            fov={44}
            shadowBounds={8}
            deps={[roundKey, mode]}
            setup={({ scene }) => {
              const burst = createBurstPool(scene, 30, 0.14);
              const shadowTex = createRadialShadowTexture(0.45);
              const gymTex = createArenaFloorTex3D('#f59e0b', '#d97706', 'rgba(255,255,255,0.14)', 8);
              const floor = new THREE.Mesh(
                new THREE.BoxGeometry(7.2, 0.3, 10.6),
                new THREE.MeshStandardMaterial({ map: gymTex, roughness: 0.45 }),
              );
              floor.position.y = -0.15;
              floor.receiveShadow = true;
              const midLine = new THREE.Mesh(
                new THREE.BoxGeometry(7.2, 0.03, 0.18),
                new THREE.MeshBasicMaterial({ color: 0xffffff }),
              );
              midLine.position.y = 0.02;
              scene.add(floor, midLine);

              const r1 = buildHeroRig3D(0x29b6f6, 0x0284c7, 'blaze_fox', shadowTex, 0.9);
              const r2 = buildHeroRig3D(0xff3b30, 0xb91c1c, 'volt_knight', shadowTex, 0.9);
              scene.add(r1.root, r2.root);

              const balls = [0, 1, 2].map((idx) => {
                const m = new THREE.Mesh(
                  new THREE.SphereGeometry(0.32, 14, 12),
                  new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.25 }),
                );
                m.castShadow = true;
                scene.add(m);
                return { x: (idx - 1) * 1.8, z: 0, vx: 0, vz: 0, owner: 0 as 0 | 1 | 2, mesh: m };
              });

              const p1 = { x: 0, z: 3.3, cd: 0 };
              const p2 = { x: 0, z: -3.3, cd: 0 };
              let s1 = 0, s2 = 0, done = false;
              onScoreChange(0, 0, 'First to 5 Hits');

              throwRef.current = (p) => {
                if (done) return;
                const pl = p === 1 ? p1 : p2;
                const target = p === 1 ? p2 : p1;
                const near = balls.find((b) => Math.hypot(b.x - pl.x, b.z - pl.z) < 1.35);
                if (!near) return;
                const dx = target.x - near.x, dz = target.z - near.z, d = Math.hypot(dx, dz) || 1;
                near.vx = (dx / d) * 12.5;
                near.vz = (dz / d) * 12.5;
                near.owner = p;
                audio.playDash();
              };

              return (dt, elapsed) => {
                burst.update(dt);
                if (done) return;

                p1.x = THREE.MathUtils.clamp(p1.x + joy1.current.x * 5.8 * dt, -3.1, 3.1);
                p1.z = THREE.MathUtils.clamp(p1.z + joy1.current.y * 5.8 * dt, 0.5, 4.7);

                let mx2 = joy2.current.x;
                let mz2 = joy2.current.y;
                if (mode === 'vs_cpu') {
                  const loose = balls.find((b) => b.z <= 0.4 && Math.hypot(b.vx, b.vz) < 2);
                  const tx = loose ? loose.x : Math.sin(elapsed * 2.1) * 2.3;
                  const tz = loose ? loose.z : -3.2;
                  mx2 = THREE.MathUtils.clamp((tx - p2.x) * 1.4, -1, 1);
                  mz2 = THREE.MathUtils.clamp((tz - p2.z) * 1.4, -1, 1);
                  if (loose && Math.hypot(loose.x - p2.x, loose.z - p2.z) < 1.25) throwRef.current(2);
                }
                p2.x = THREE.MathUtils.clamp(p2.x + mx2 * 5.6 * dt, -3.1, 3.1);
                p2.z = THREE.MathUtils.clamp(p2.z + mz2 * 5.6 * dt, -4.7, -0.5);

                animateHeroRig3D(r1, p1.x, 0, p1.z, -Math.PI / 2, Math.hypot(joy1.current.x, joy1.current.y) * 5, elapsed);
                animateHeroRig3D(r2, p2.x, 0, p2.z, Math.PI / 2, Math.hypot(mx2, mz2) * 5, elapsed);

                for (const b of balls) {
                  b.x += b.vx * dt; b.z += b.vz * dt;
                  b.vx *= Math.exp(-0.95 * dt); b.vz *= Math.exp(-0.95 * dt);
                  if (Math.hypot(b.vx, b.vz) < 1.4) b.owner = 0;
                  if (b.x < -3.2) { b.x = -3.2; b.vx = Math.abs(b.vx) * 0.85; }
                  if (b.x > 3.2) { b.x = 3.2; b.vx = -Math.abs(b.vx) * 0.85; }
                  if (b.z < -4.9) { b.z = -4.9; b.vz = Math.abs(b.vz) * 0.85; }
                  if (b.z > 4.9) { b.z = 4.9; b.vz = -Math.abs(b.vz) * 0.85; }
                  b.mesh.position.set(b.x, 0.32, b.z);

                  if (b.owner === 1 && Math.hypot(b.x - p2.x, b.z - p2.z) < 0.78) {
                    b.owner = 0; b.vx *= -0.4; b.vz *= -0.4;
                    s1 += 1; audio.playScore(); onScoreChange(s1, s2, 'First to 5 Hits');
                    burst.spawn(p2.x, 0.6, p2.z, 0x29b6f6, 16, 5.5);
                    if (s1 >= 5) { done = true; onGameOver(1, 'Blue Wins Dodgeball!', s1, s2); }
                  } else if (b.owner === 2 && Math.hypot(b.x - p1.x, b.z - p1.z) < 0.78) {
                    b.owner = 0; b.vx *= -0.4; b.vz *= -0.4;
                    s2 += 1; audio.playScore(); onScoreChange(s1, s2, 'First to 5 Hits');
                    burst.spawn(p1.x, 0.6, p1.z, 0xff3b30, 16, 5.5);
                    if (s2 >= 5) { done = true; onGameOver(2, 'Red Wins Dodgeball!', s1, s2); }
                  }
                }
              };
            }}
          />
        </div>
      }
    />
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// NEW 3D #4: ICE CURLING 3D — Olympic Ice Stone Target Duel
// ─────────────────────────────────────────────────────────────────────────────
export const IceCurling3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const [msg, setMsg] = useState('BLUE TURN · PULL & SLIDE STONE!');
  const rayRef = useRef<((cx: number, cy: number, y?: number) => { x: number; z: number } | null) | null>(null);
  const ctrlRef = useRef<{
    slide: (vx: number, vz: number) => void;
    canShoot: () => boolean;
    turn: () => 1 | 2;
  }>({ slide: () => {}, canShoot: () => false, turn: () => 1 });
  const startRef = useRef<{ x: number; z: number } | null>(null);

  return (
    <div
      className="relative w-full h-full max-w-2xl rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#0B2336] select-none touch-none"
      onPointerDown={(e) => {
        audio.unlock();
        if (!ctrlRef.current.canShoot() || (mode === 'vs_cpu' && ctrlRef.current.turn() === 2)) return;
        const pt = rayRef.current?.(e.clientX, e.clientY, 0.15);
        if (!pt) return;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        startRef.current = pt;
      }}
      onPointerUp={(e) => {
        if (!startRef.current) return;
        const st = startRef.current;
        startRef.current = null;
        const pt = rayRef.current?.(e.clientX, e.clientY, 0.15);
        if (!pt) return;
        const dx = pt.x - st.x, dz = pt.z - st.z;
        if (dz < -0.25) ctrlRef.current.slide(THREE.MathUtils.clamp(dx * 2.2, -3.8, 3.8), THREE.MathUtils.clamp(dz * 2.8, -14, -5.5));
      }}
    >
      <TwoPlayer3DCanvas
        backgroundHex={0x0b2336}
        fogHex={0x0b2336}
        camPos={[0, 12.2, 6.2]}
        lookAt={[0, 0, -1.5]}
        fov={44}
        shadowBounds={8}
        deps={[roundKey, mode]}
        setup={({ scene, raycastFloor }) => {
          rayRef.current = raycastFloor;
          const burst = createBurstPool(scene, 28, 0.14);
          const iceTex = createArenaFloorTex3D('#e0f2fe', '#bae6fd', 'rgba(14,165,233,0.14)', 8);
          const ice = new THREE.Mesh(
            new THREE.BoxGeometry(6.4, 0.25, 13.6),
            new THREE.MeshStandardMaterial({ map: iceTex, roughness: 0.18, metalness: 0.1 }),
          );
          ice.position.set(0, -0.15, -0.6);
          ice.receiveShadow = true;
          scene.add(ice);

          // Target house rings at z = -4.2
          const ringSpecs: [number, number][] = [[1.95, 0x2563eb], [1.25, 0xffffff], [0.55, 0xef4444]];
          ringSpecs.forEach(([r, col], idx) => {
            const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.03, 24), new THREE.MeshBasicMaterial({ color: col }));
            disc.position.set(0, 0.01 + idx * 0.008, -4.2);
            scene.add(disc);
          });

          interface Stone { team: 1 | 2; x: number; z: number; vx: number; vz: number; mesh: THREE.Mesh; }
          const stones: Stone[] = [];
          const sGeo = new THREE.CylinderGeometry(0.42, 0.45, 0.26, 20);
          const mat1 = new THREE.MeshStandardMaterial({ color: 0x29b6f6, roughness: 0.25 });
          const mat2 = new THREE.MeshStandardMaterial({ color: 0xff3b30, roughness: 0.25 });

          let turn: 1 | 2 = 1;
          let count = 0;
          let sliding = false;
          let activeStone: Stone | null = null;
          let cpuWait = 0.7, done = false;
          onScoreChange(0, 0, '4 Stones Each');

          const computeClosest = () => {
            let best1 = 99, best2 = 99;
            for (const s of stones) {
              const d = Math.hypot(s.x, s.z - -4.2);
              if (s.team === 1) best1 = Math.min(best1, d);
              else best2 = Math.min(best2, d);
            }
            const p1 = best1 < best2 ? stones.filter((s) => s.team === 1 && Math.hypot(s.x, s.z - -4.2) < best2).length : 0;
            const p2 = best2 < best1 ? stones.filter((s) => s.team === 2 && Math.hypot(s.x, s.z - -4.2) < best1).length : 0;
            onScoreChange(p1, p2, `${Math.floor(count / 2)}/4 Stones`);
            return { p1, p2 };
          };

          const spawnStone = (vx: number, vz: number) => {
            const m = new THREE.Mesh(sGeo, turn === 1 ? mat1 : mat2);
            m.position.set(0, 0.13, 4.6);
            m.castShadow = true;
            scene.add(m);
            activeStone = { team: turn, x: 0, z: 4.6, vx, vz, mesh: m };
            stones.push(activeStone);
            sliding = true;
            audio.playDash();
          };

          ctrlRef.current = {
            canShoot: () => !sliding && !done,
            turn: () => turn,
            slide: spawnStone,
          };

          return (dt) => {
            burst.update(dt);
            if (done) return;

            if (!sliding && mode === 'vs_cpu' && turn === 2) {
              cpuWait -= dt;
              if (cpuWait <= 0) {
                spawnStone((Math.random() - 0.5) * 1.1, -9.2 - Math.random() * 1.2);
                cpuWait = 0.7;
              }
            }

            if (!sliding) return;

            let any = false;
            for (const s of stones) {
              s.x += s.vx * dt; s.z += s.vz * dt;
              s.vx *= Math.exp(-1.12 * dt); s.vz *= Math.exp(-1.12 * dt);
              if (Math.hypot(s.vx, s.vz) < 0.08) { s.vx = 0; s.vz = 0; } else any = true;
              if (s.x < -2.7) { s.x = -2.7; s.vx = Math.abs(s.vx) * 0.7; }
              if (s.x > 2.7) { s.x = 2.7; s.vx = -Math.abs(s.vx) * 0.7; }
              s.mesh.position.set(s.x, 0.13, s.z);
            }

            for (let i = 0; i < stones.length; i++) {
              for (let j = i + 1; j < stones.length; j++) {
                const a = stones[i], b = stones[j];
                const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
                if (d > 0.001 && d < 0.88) {
                  const nx = dx / d, nz = dz / d, ov = 0.88 - d;
                  a.x -= nx * ov * 0.5; a.z -= nz * ov * 0.5;
                  b.x += nx * ov * 0.5; b.z += nz * ov * 0.5;
                  const rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
                  if (rel > 0) {
                    a.vx -= rel * nx * 0.94; a.vz -= rel * nz * 0.94;
                    b.vx += rel * nx * 0.94; b.vz += rel * nz * 0.94;
                    audio.playBounce();
                  }
                }
              }
            }

            if (!any) {
              sliding = false;
              count += 1;
              const { p1, p2 } = computeClosest();
              if (count >= 8) {
                done = true;
                onGameOver(p1 === p2 ? 'draw' : p1 > p2 ? 1 : 2, p1 === p2 ? 'Draw Curling!' : p1 > p2 ? 'Blue Wins Ice Curling!' : 'Red Wins Ice Curling!', p1, p2);
              } else {
                turn = turn === 1 ? 2 : 1;
                setMsg(turn === 1 ? 'BLUE TURN · FLICK UP TO HOUSE!' : mode === 'vs_cpu' ? 'CPU SLIDING STONE...' : 'RED TURN · FLICK UP TO HOUSE!');
              }
            }
          };
        }}
      />
      <DualPromptOverlay mode={mode} flipTopPlayer={flipTopPlayer} text={msg} variant="status" />
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// NEW 3D #5: SKY TILES 3D — Falling Tile Survival Duel
// ─────────────────────────────────────────────────────────────────────────────
export const SkyTiles3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const joy1 = useRef({ x: 0, y: 0 });
  const joy2 = useRef({ x: 0, y: 0 });
  const hopRef = useRef<(p: 1 | 2) => void>(() => {});

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU JUMPER"
      topControls={
        <div className="w-full flex items-center justify-between gap-2">
          <PhoneJoystick colorHex="#FF3B30" label="RUN" flipped={flipTopPlayer} onChange={(x, y) => { joy2.current = { x, y }; }} />
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); hopRef.current(2); }} className="px-5 py-2.5 rounded-2xl bg-[#FF3B30] text-white font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">HOP!</button>
        </div>
      }
      bottomControls={
        <div className="w-full flex items-center justify-between gap-2">
          <PhoneJoystick colorHex="#29B6F6" label="RUN" onChange={(x, y) => { joy1.current = { x, y }; }} />
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); hopRef.current(1); }} className="px-5 py-2.5 rounded-2xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">HOP!</button>
        </div>
      }
      centerContent={
        <div className="w-full h-full rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#0284C7]">
          <TwoPlayer3DCanvas
            backgroundHex={0x0284c7}
            fogHex={0x0284c7}
            camPos={[0, 12.8, 3.6]}
            lookAt={[0, 0, 0]}
            fov={44}
            shadowBounds={8}
            deps={[roundKey, mode]}
            setup={({ scene }) => {
              const burst = createBurstPool(scene, 28, 0.14);
              const shadowTex = createRadialShadowTexture(0.45);

              interface Tile { x: number; z: number; state: 'solid' | 'crack' | 'gone'; timer: number; mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; }
              const tiles: Tile[] = [];
              const hexGeo = new THREE.CylinderGeometry(0.68, 0.68, 0.28, 6);
              for (let r = -3; r <= 3; r++) {
                for (let c = -3; c <= 3; c++) {
                  if (Math.abs(r) + Math.abs(c) > 4) continue;
                  const x = c * 1.24 + (r % 2 !== 0 ? 0.62 : 0);
                  const z = r * 1.08;
                  const mat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 });
                  const mesh = new THREE.Mesh(hexGeo, mat);
                  mesh.position.set(x, -0.14, z);
                  mesh.receiveShadow = true;
                  scene.add(mesh);
                  tiles.push({ x, z, state: 'solid', timer: 0.52, mesh, mat });
                }
              }

              const r1 = buildHeroRig3D(0x29b6f6, 0x0284c7, 'blaze_fox', shadowTex, 0.85);
              const r2 = buildHeroRig3D(0xff3b30, 0xb91c1c, 'astro_bear', shadowTex, 0.85);
              scene.add(r1.root, r2.root);

              const p1 = { x: 0, y: 0, z: 2.1, vy: 0 };
              const p2 = { x: 0, y: 0, z: -2.1, vy: 0 };
              let done = false;
              onScoreChange(1, 1, 'Last Standing Wins');

              hopRef.current = (p) => {
                const pl = p === 1 ? p1 : p2;
                if (pl.y <= 0.05) { pl.vy = 8.4; audio.playJump(); }
              };

              return (dt, elapsed) => {
                burst.update(dt);
                if (done) return;

                p1.x += joy1.current.x * 4.8 * dt; p1.z += joy1.current.y * 4.8 * dt;
                let mx2 = joy2.current.x;
                let mz2 = joy2.current.y;
                if (mode === 'vs_cpu') {
                  const safeTile = tiles.filter((t) => t.state === 'solid').sort((a, b) => Math.hypot(a.x - p2.x, a.z - p2.z) - Math.hypot(b.x - p2.x, b.z - p2.z))[0];
                  if (safeTile) {
                    const dx = safeTile.x - p2.x, dz = safeTile.z - p2.z, d = Math.hypot(dx, dz) || 1;
                    mx2 = dx / d; mz2 = dz / d;
                  }
                }
                p2.x += mx2 * 4.6 * dt; p2.z += mz2 * 4.6 * dt;

                for (const pl of [p1, p2]) {
                  pl.y += pl.vy * dt; pl.vy -= 22 * dt;
                  if (pl.y <= 0) {
                    const onTile = tiles.find((t) => t.state !== 'gone' && Math.hypot(t.x - pl.x, t.z - pl.z) < 0.72);
                    if (onTile) {
                      pl.y = 0; pl.vy = 0;
                      if (onTile.state === 'solid') {
                        onTile.state = 'crack';
                        onTile.mat.color.setHex(0xf97316);
                      }
                    }
                  }
                }

                for (const t of tiles) {
                  if (t.state === 'crack') {
                    t.timer -= dt;
                    t.mesh.position.y = -0.14 - (0.52 - t.timer) * 0.25;
                    if (t.timer <= 0) { t.state = 'gone'; t.mesh.visible = false; }
                  }
                }

                animateHeroRig3D(r1, p1.x, p1.y, p1.z, -Math.PI / 2, Math.hypot(joy1.current.x, joy1.current.y) * 4.5, elapsed);
                animateHeroRig3D(r2, p2.x, p2.y, p2.z, Math.PI / 2, Math.hypot(mx2, mz2) * 4.5, elapsed);

                if (p1.y < -2.2) {
                  done = true; audio.playScore(); onScoreChange(0, 1, 'Blue Fell!');
                  onGameOver(2, 'Red Wins Sky Tiles!', 0, 1);
                } else if (p2.y < -2.2) {
                  done = true; audio.playScore(); onScoreChange(1, 0, 'Red Fell!');
                  onGameOver(1, 'Blue Wins Sky Tiles!', 1, 0);
                }
              };
            }}
          />
        </div>
      }
    />
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// NEW 3D #6: TURRET CLASH 3D — Twin Rotating Cannon Shield Duel
// ─────────────────────────────────────────────────────────────────────────────
export const TurretClash3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const joy1 = useRef({ x: 0, y: 0 });
  const joy2 = useRef({ x: 0, y: 0 });
  const fireRef = useRef<(p: 1 | 2) => void>(() => {});

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU TURRET"
      topControls={
        <div className="w-full flex items-center justify-between gap-2">
          <PhoneJoystick colorHex="#FF3B30" label="AIM" flipped={flipTopPlayer} onChange={(x, y) => { joy2.current = { x, y }; }} />
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); fireRef.current(2); }} className="px-5 py-2.5 rounded-2xl bg-[#FF3B30] text-white font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">BLAST!</button>
        </div>
      }
      bottomControls={
        <div className="w-full flex items-center justify-between gap-2">
          <PhoneJoystick colorHex="#29B6F6" label="AIM" onChange={(x, y) => { joy1.current = { x, y }; }} />
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); fireRef.current(1); }} className="px-5 py-2.5 rounded-2xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">BLAST!</button>
        </div>
      }
      centerContent={
        <div className="w-full h-full rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#0F172A]">
          <TwoPlayer3DCanvas
            backgroundHex={0x0f172a}
            fogHex={0x0f172a}
            camPos={[0, 14.0, 0.8]}
            lookAt={[0, 0, 0]}
            fov={44}
            shadowBounds={8}
            deps={[roundKey, mode]}
            setup={({ scene }) => {
              const burst = createBurstPool(scene, 30, 0.14);
              const floor = new THREE.Mesh(
                new THREE.BoxGeometry(7.2, 0.3, 10.6),
                new THREE.MeshStandardMaterial({ map: createArenaFloorTex3D('#1e293b', '#0f172a', 'rgba(56,189,248,0.12)', 8), roughness: 0.6 }),
              );
              floor.position.y = -0.15;
              scene.add(floor);

              const makeTurret = (col: number, z: number) => {
                const g = new THREE.Group();
                const base = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.75, 0.4, 16), new THREE.MeshStandardMaterial({ color: col }));
                const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 1.05), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
                barrel.position.z = col === 0x29b6f6 ? -0.45 : 0.45;
                g.add(base, barrel);
                g.position.set(0, 0.25, z);
                scene.add(g);
                return g;
              };
              const t1 = makeTurret(0x29b6f6, 4.1);
              const t2 = makeTurret(0xff3b30, -4.1);

              const shield = new THREE.Mesh(
                new THREE.BoxGeometry(1.7, 0.7, 0.35),
                new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 }),
              );
              shield.position.set(0, 0.35, 0);
              scene.add(shield);

              interface Bolt { owner: 1 | 2; x: number; z: number; vx: number; vz: number; mesh: THREE.Mesh; }
              const bolts: Bolt[] = [];
              const bGeo = new THREE.SphereGeometry(0.2, 10, 8);
              let s1 = 0, s2 = 0, cd1 = 0, cd2 = 0, cpuT = 0.6, done = false;
              onScoreChange(0, 0, 'First to 5 Hits');

              fireRef.current = (p) => {
                if (done) return;
                if (p === 1 && cd1 > 0) return;
                if (p === 2 && cd2 > 0) return;
                if (p === 1) cd1 = 0.35; else cd2 = 0.35;
                const tur = p === 1 ? t1 : t2;
                const ang = tur.rotation.y;
                const dir = p === 1 ? -1 : 1;
                const vx = Math.sin(ang) * dir * 11;
                const vz = Math.cos(ang) * dir * 11;
                const m = new THREE.Mesh(bGeo, new THREE.MeshBasicMaterial({ color: p === 1 ? 0x38bdf8 : 0xfb7185 }));
                m.position.set(tur.position.x, 0.35, tur.position.z + dir * 0.75);
                scene.add(m);
                bolts.push({ owner: p, x: m.position.x, z: m.position.z, vx, vz, mesh: m });
                audio.playShoot();
              };

              return (dt, elapsed) => {
                burst.update(dt);
                if (done) return;
                cd1 = Math.max(0, cd1 - dt); cd2 = Math.max(0, cd2 - dt);

                t1.position.x = THREE.MathUtils.clamp(t1.position.x + joy1.current.x * 4.8 * dt, -2.8, 2.8);
                t1.rotation.y = THREE.MathUtils.clamp(-joy1.current.x * 0.65, -0.7, 0.7);

                let mx2 = joy2.current.x;
                if (mode === 'vs_cpu') {
                  mx2 = Math.cos(elapsed * 1.8) * 0.75;
                  cpuT -= dt;
                  if (cpuT <= 0) { fireRef.current(2); cpuT = 0.7; }
                }
                t2.position.x = THREE.MathUtils.clamp(t2.position.x + mx2 * 4.8 * dt, -2.8, 2.8);
                t2.rotation.y = THREE.MathUtils.clamp(mx2 * 0.65, -0.7, 0.7);

                shield.position.x = Math.sin(elapsed * 2.1) * 2.2;

                for (let i = bolts.length - 1; i >= 0; i--) {
                  const b = bolts[i];
                  b.x += b.vx * dt; b.z += b.vz * dt;
                  if (b.x < -3.3 || b.x > 3.3) { b.x = THREE.MathUtils.clamp(b.x, -3.3, 3.3); b.vx = -b.vx; audio.playBounce(); }
                  if (Math.abs(b.z) < 0.38 && Math.abs(b.x - shield.position.x) < 1.05) {
                    b.vz = -b.vz; b.z = Math.sign(b.z || 1) * 0.4; audio.playBounce();
                  }
                  b.mesh.position.set(b.x, 0.35, b.z);
                  if (b.owner === 1 && Math.hypot(b.x - t2.position.x, b.z - t2.position.z) < 0.78) {
                    scene.remove(b.mesh); bolts.splice(i, 1);
                    s1 += 1; audio.playScore(); onScoreChange(s1, s2, 'First to 5 Hits');
                    burst.spawn(t2.position.x, 0.5, t2.position.z, 0x29b6f6, 14, 5);
                    if (s1 >= 5) { done = true; onGameOver(1, 'Blue Wins Turret Clash!', s1, s2); }
                  } else if (b.owner === 2 && Math.hypot(b.x - t1.position.x, b.z - t1.position.z) < 0.78) {
                    scene.remove(b.mesh); bolts.splice(i, 1);
                    s2 += 1; audio.playScore(); onScoreChange(s1, s2, 'First to 5 Hits');
                    burst.spawn(t1.position.x, 0.5, t1.position.z, 0xff3b30, 14, 5);
                    if (s2 >= 5) { done = true; onGameOver(2, 'Red Wins Turret Clash!', s1, s2); }
                  } else if (Math.abs(b.z) > 5.4) {
                    scene.remove(b.mesh); bolts.splice(i, 1);
                  }
                }
              };
            }}
          />
        </div>
      }
    />
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// NEW 3D #7: LASER TAG 3D — Overhead 3D Prism Arena Blaster Duel
// ─────────────────────────────────────────────────────────────────────────────
export const LaserTag3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const joy1 = useRef({ x: 0, y: 0 });
  const joy2 = useRef({ x: 0, y: 0 });
  const zapRef = useRef<(p: 1 | 2) => void>(() => {});

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU BLASTER"
      topControls={
        <div className="w-full flex items-center justify-between gap-2">
          <PhoneJoystick colorHex="#FF3B30" label="MOVE" flipped={flipTopPlayer} onChange={(x, y) => { joy2.current = { x, y }; }} />
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); zapRef.current(2); }} className="px-5 py-2.5 rounded-2xl bg-[#FF3B30] text-white font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">ZAP!</button>
        </div>
      }
      bottomControls={
        <div className="w-full flex items-center justify-between gap-2">
          <PhoneJoystick colorHex="#29B6F6" label="MOVE" onChange={(x, y) => { joy1.current = { x, y }; }} />
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); zapRef.current(1); }} className="px-5 py-2.5 rounded-2xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">ZAP!</button>
        </div>
      }
      centerContent={
        <div className="w-full h-full rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#082032]">
          <TwoPlayer3DCanvas
            backgroundHex={0x082032}
            fogHex={0x082032}
            camPos={[0, 14.0, 1.0]}
            lookAt={[0, 0, 0]}
            fov={44}
            shadowBounds={8}
            deps={[roundKey, mode]}
            setup={({ scene }) => {
              const burst = createBurstPool(scene, 30, 0.14);
              const shadowTex = createRadialShadowTexture(0.45);
              const floor = new THREE.Mesh(
                new THREE.BoxGeometry(7.4, 0.3, 10.8),
                new THREE.MeshStandardMaterial({ map: createArenaFloorTex3D('#0e172a', '#1e293b', 'rgba(34,211,238,0.16)', 8), roughness: 0.45 }),
              );
              floor.position.y = -0.15;
              scene.add(floor);

              const prisms: [number, number][] = [[0, 0], [-1.9, -2.0], [1.9, 2.0]];
              const prismMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x0891b2, emissiveIntensity: 0.55, roughness: 0.2 });
              for (const [px, pz] of prisms) {
                const pr = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 1.1, 6), prismMat);
                pr.position.set(px, 0.55, pz);
                pr.castShadow = true;
                scene.add(pr);
              }

              const r1 = buildHeroRig3D(0x29b6f6, 0x0284c7, 'nova_bot', shadowTex, 0.88);
              const r2 = buildHeroRig3D(0xff3b30, 0xb91c1c, 'turbo_mech', shadowTex, 0.88);
              scene.add(r1.root, r2.root);

              const p1 = { x: 0, z: 3.8, yaw: Math.PI / 2, cd: 0 };
              const p2 = { x: 0, z: -3.8, yaw: -Math.PI / 2, cd: 0 };
              const zaps: { owner: 1 | 2; x: number; z: number; vx: number; vz: number; bounces: number; mesh: THREE.Mesh }[] = [];
              const zGeo = new THREE.SphereGeometry(0.18, 8, 8);
              let s1 = 0, s2 = 0, cpuT = 0.7, done = false;
              onScoreChange(0, 0, 'First to 5 Zaps');

              zapRef.current = (p) => {
                if (done) return;
                const pl = p === 1 ? p1 : p2;
                if (pl.cd > 0) return;
                pl.cd = 0.36;
                const m = new THREE.Mesh(zGeo, new THREE.MeshBasicMaterial({ color: p === 1 ? 0x38bdf8 : 0xfb7185 }));
                m.position.set(pl.x, 0.7, pl.z);
                scene.add(m);
                zaps.push({ owner: p, x: pl.x, z: pl.z, vx: Math.cos(pl.yaw) * 11, vz: -Math.sin(pl.yaw) * 11, bounces: 2, mesh: m });
                audio.playShoot();
              };

              return (dt, elapsed) => {
                burst.update(dt);
                if (done) return;
                p1.cd = Math.max(0, p1.cd - dt); p2.cd = Math.max(0, p2.cd - dt);

                if (Math.hypot(joy1.current.x, joy1.current.y) > 0.12) {
                  p1.x = THREE.MathUtils.clamp(p1.x + joy1.current.x * 5.2 * dt, -3.2, 3.2);
                  p1.z = THREE.MathUtils.clamp(p1.z + joy1.current.y * 5.2 * dt, -4.8, 4.8);
                  p1.yaw = Math.atan2(-joy1.current.y, joy1.current.x);
                }

                let mx2 = joy2.current.x;
                let mz2 = joy2.current.y;
                if (mode === 'vs_cpu') {
                  mx2 = Math.cos(elapsed * 1.5) * 0.7;
                  mz2 = Math.sin(elapsed * 1.2) * 0.6;
                  p2.yaw = Math.atan2(-(p1.z - p2.z), p1.x - p2.x);
                  cpuT -= dt;
                  if (cpuT <= 0) { zapRef.current(2); cpuT = 0.8; }
                } else if (Math.hypot(mx2, mz2) > 0.12) {
                  p2.yaw = Math.atan2(-mz2, mx2);
                }
                if (Math.hypot(mx2, mz2) > 0.12) {
                  p2.x = THREE.MathUtils.clamp(p2.x + mx2 * 5.0 * dt, -3.2, 3.2);
                  p2.z = THREE.MathUtils.clamp(p2.z + mz2 * 5.0 * dt, -4.8, 4.8);
                }

                animateHeroRig3D(r1, p1.x, 0, p1.z, p1.yaw, Math.hypot(joy1.current.x, joy1.current.y) * 5, elapsed);
                animateHeroRig3D(r2, p2.x, 0, p2.z, p2.yaw, Math.hypot(mx2, mz2) * 5, elapsed);

                for (let i = zaps.length - 1; i >= 0; i--) {
                  const z = zaps[i];
                  z.x += z.vx * dt; z.z += z.vz * dt;
                  let bounced = false;
                  if (z.x < -3.45 || z.x > 3.45) { z.x = THREE.MathUtils.clamp(z.x, -3.45, 3.45); z.vx = -z.vx; bounced = true; }
                  if (z.z < -5.1 || z.z > 5.1) { z.z = THREE.MathUtils.clamp(z.z, -5.1, 5.1); z.vz = -z.vz; bounced = true; }
                  for (const [px, pz] of prisms) {
                    const dx = z.x - px, dz = z.z - pz, d = Math.hypot(dx, dz);
                    if (d > 0.001 && d < 0.78) {
                      const nx = dx / d, nz = dz / d, dot = z.vx * nx + z.vz * nz;
                      z.vx -= 2 * dot * nx; z.vz -= 2 * dot * nz;
                      z.x = px + nx * 0.8; z.z = pz + nz * 0.8;
                      bounced = true;
                    }
                  }
                  if (bounced) {
                    z.bounces -= 1; audio.playBounce();
                    if (z.bounces < 0) { scene.remove(z.mesh); zaps.splice(i, 1); continue; }
                  }
                  z.mesh.position.set(z.x, 0.7, z.z);

                  if (z.owner === 1 && Math.hypot(z.x - p2.x, z.z - p2.z) < 0.72) {
                    scene.remove(z.mesh); zaps.splice(i, 1);
                    s1 += 1; audio.playScore(); onScoreChange(s1, s2, 'First to 5 Zaps');
                    burst.spawn(p2.x, 0.7, p2.z, 0x29b6f6, 14, 5);
                    if (s1 >= 5) { done = true; onGameOver(1, 'Blue Wins Laser Tag!', s1, s2); }
                  } else if (z.owner === 2 && Math.hypot(z.x - p1.x, z.z - p1.z) < 0.72) {
                    scene.remove(z.mesh); zaps.splice(i, 1);
                    s2 += 1; audio.playScore(); onScoreChange(s1, s2, 'First to 5 Zaps');
                    burst.spawn(p1.x, 0.7, p1.z, 0xff3b30, 14, 5);
                    if (s2 >= 5) { done = true; onGameOver(2, 'Red Wins Laser Tag!', s1, s2); }
                  }
                }
              };
            }}
          />
        </div>
      }
    />
  );
};
