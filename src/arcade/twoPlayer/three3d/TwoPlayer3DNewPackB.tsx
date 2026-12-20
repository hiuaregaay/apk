import React, { useRef, useState } from 'react';
import * as THREE from 'three';
import { createBurstPool, createRadialShadowTexture } from '../../three/arcadeThree';
import {
  animateHeroRig3D,
  buildHeroRig3D,
  createArenaFloorTex3D,
} from '../../three/arcade3dParts';
import { PhoneJoystick } from '../components/PhoneJoystick';
import { SplitPhoneFrame } from '../components/SplitPhoneFrame';
import { TwoPlayerGameProps } from '../TwoPlayerProps';
import { TwoPlayer3DCanvas } from './TwoPlayer3DHost';

// ─────────────────────────────────────────────────────────────────────────────
// NEW 3D #8: CROWN DASH 3D — Overhead 3D Golden Crown Tag & Steal
// ─────────────────────────────────────────────────────────────────────────────
export const CrownDash3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const joy1 = useRef({ x: 0, y: 0 });
  const joy2 = useRef({ x: 0, y: 0 });
  const dashRef = useRef<{ p1: number; p2: number }>({ p1: 0, p2: 0 });

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU CHALLENGER"
      topControls={
        <div className="w-full flex items-center justify-between gap-2">
          <PhoneJoystick colorHex="#FF3B30" label="RUN" flipped={flipTopPlayer} onChange={(x, y) => { joy2.current = { x, y }; }} />
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); dashRef.current.p2 = 0.25; audio.playDash(); }} className="px-5 py-2.5 rounded-2xl bg-[#FF3B30] text-white font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">DASH!</button>
        </div>
      }
      bottomControls={
        <div className="w-full flex items-center justify-between gap-2">
          <PhoneJoystick colorHex="#29B6F6" label="RUN" onChange={(x, y) => { joy1.current = { x, y }; }} />
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); dashRef.current.p1 = 0.25; audio.playDash(); }} className="px-5 py-2.5 rounded-2xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">DASH!</button>
        </div>
      }
      centerContent={
        <div className="w-full h-full rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#2D1A08]">
          <TwoPlayer3DCanvas
            backgroundHex={0x2d1a08}
            fogHex={0x2d1a08}
            camPos={[0, 14.2, 1.4]}
            lookAt={[0, 0, 0]}
            fov={44}
            shadowBounds={8}
            deps={[roundKey, mode]}
            setup={({ scene }) => {
              const burst = createBurstPool(scene, 30, 0.14);
              const shadowTex = createRadialShadowTexture(0.45);
              const floor = new THREE.Mesh(
                new THREE.BoxGeometry(7.6, 0.3, 10.8),
                new THREE.MeshStandardMaterial({ map: createArenaFloorTex3D('#fde68a', '#fcd34d', 'rgba(180,83,9,0.12)', 8), roughness: 0.65 }),
              );
              floor.position.y = -0.15;
              floor.receiveShadow = true;
              scene.add(floor);

              const r1 = buildHeroRig3D(0x29b6f6, 0x0284c7, 'volt_knight', shadowTex, 0.92);
              const r2 = buildHeroRig3D(0xff3b30, 0xb91c1c, 'blaze_fox', shadowTex, 0.92);
              scene.add(r1.root, r2.root);

              const crownMesh = new THREE.Mesh(
                new THREE.CylinderGeometry(0.42, 0.34, 0.34, 8),
                new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.45, metalness: 0.5 }),
              );
              crownMesh.position.set(0, 0.45, 0);
              scene.add(crownMesh);

              const p1 = { x: 0, z: 3.4, score: 0, yaw: Math.PI / 2 };
              const p2 = { x: 0, z: -3.4, score: 0, yaw: -Math.PI / 2 };
              let holder: 0 | 1 | 2 = 0;
              let stealCd = 0;
              let lastPush = 0;
              let done = false;
              onScoreChange(0, 0, 'Hold Crown to 100 Pts!');

              return (dt, elapsed) => {
                burst.update(dt);
                if (done) return;

                stealCd = Math.max(0, stealCd - dt);
                dashRef.current.p1 = Math.max(0, dashRef.current.p1 - dt);
                dashRef.current.p2 = Math.max(0, dashRef.current.p2 - dt);

                const s1 = dashRef.current.p1 > 0 ? 10.0 : 5.6;
                p1.x = THREE.MathUtils.clamp(p1.x + joy1.current.x * s1 * dt, -3.3, 3.3);
                p1.z = THREE.MathUtils.clamp(p1.z + joy1.current.y * s1 * dt, -4.8, 4.8);
                if (Math.hypot(joy1.current.x, joy1.current.y) > 0.1) p1.yaw = Math.atan2(-joy1.current.y, joy1.current.x);

                let mx2 = joy2.current.x;
                let mz2 = joy2.current.y;
                if (mode === 'vs_cpu') {
                  const tx = holder === 2 ? Math.sin(elapsed * 1.9) * 2.5 : holder === 1 ? p1.x : 0;
                  const tz = holder === 2 ? Math.cos(elapsed * 1.6) * 3.2 : holder === 1 ? p1.z : 0;
                  const dx = tx - p2.x, dz = tz - p2.z, d = Math.hypot(dx, dz) || 1;
                  mx2 = dx / d; mz2 = dz / d;
                }
                const s2 = dashRef.current.p2 > 0 ? 9.5 : 5.4;
                p2.x = THREE.MathUtils.clamp(p2.x + mx2 * s2 * dt, -3.3, 3.3);
                p2.z = THREE.MathUtils.clamp(p2.z + mz2 * s2 * dt, -4.8, 4.8);
                if (Math.hypot(mx2, mz2) > 0.1) p2.yaw = Math.atan2(-mz2, mx2);

                if (holder === 0) {
                  crownMesh.visible = true;
                  crownMesh.rotation.y += dt * 3;
                  if (Math.hypot(p1.x, p1.z) < 0.85) { holder = 1; crownMesh.visible = false; audio.playPowerup(); }
                  else if (Math.hypot(p2.x, p2.z) < 0.85) { holder = 2; crownMesh.visible = false; audio.playPowerup(); }
                } else if (stealCd <= 0 && Math.hypot(p1.x - p2.x, p1.z - p2.z) < 0.95) {
                  holder = holder === 1 ? 2 : 1;
                  stealCd = 0.65;
                  audio.playHit();
                  burst.spawn((p1.x + p2.x) * 0.5, 0.8, (p1.z + p2.z) * 0.5, 0xfacc15, 14, 5);
                }

                if (holder === 1) p1.score += dt * 18;
                else if (holder === 2) p2.score += dt * 18;

                if (elapsed - lastPush > 0.12) {
                  lastPush = elapsed;
                  onScoreChange(Math.floor(p1.score), Math.floor(p2.score), 'First to 100 Crown Pts');
                }
                if (p1.score >= 100 || p2.score >= 100) {
                  done = true;
                  onScoreChange(Math.floor(p1.score), Math.floor(p2.score), 'Crown Victor!');
                  onGameOver(p1.score >= 100 ? 1 : 2, p1.score >= 100 ? 'Blue Wins Crown Dash!' : 'Red Wins Crown Dash!', Math.floor(p1.score), Math.floor(p2.score));
                }

                animateHeroRig3D(r1, p1.x, 0, p1.z, p1.yaw, Math.hypot(joy1.current.x, joy1.current.y) * 5, elapsed, { crown: holder === 1 });
                animateHeroRig3D(r2, p2.x, 0, p2.z, p2.yaw, Math.hypot(mx2, mz2) * 5, elapsed, { crown: holder === 2 });
              };
            }}
          />
        </div>
      }
    />
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// NEW 3D #9: PIRATE CANNONS 3D — Twin Galleon Broadside Sea Battle
// ─────────────────────────────────────────────────────────────────────────────
export const PirateCannons3D: React.FC<TwoPlayerGameProps> = ({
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
      cpuLabel="CPU CAPTAIN"
      topControls={
        <div className="w-full flex items-center justify-between gap-2">
          <PhoneJoystick colorHex="#FF3B30" label="SAIL" flipped={flipTopPlayer} onChange={(x, y) => { joy2.current = { x, y }; }} />
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); fireRef.current(2); }} className="px-5 py-2.5 rounded-2xl bg-[#FF3B30] text-white font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">FIRE!</button>
        </div>
      }
      bottomControls={
        <div className="w-full flex items-center justify-between gap-2">
          <PhoneJoystick colorHex="#29B6F6" label="SAIL" onChange={(x, y) => { joy1.current = { x, y }; }} />
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); fireRef.current(1); }} className="px-5 py-2.5 rounded-2xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">FIRE!</button>
        </div>
      }
      centerContent={
        <div className="w-full h-full rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#0369A1]">
          <TwoPlayer3DCanvas
            backgroundHex={0x0369a1}
            fogHex={0x0369a1}
            camPos={[0, 14.0, 1.2]}
            lookAt={[0, 0, 0]}
            fov={44}
            shadowBounds={8}
            deps={[roundKey, mode]}
            setup={({ scene }) => {
              const burst = createBurstPool(scene, 32, 0.16);
              const sea = new THREE.Mesh(
                new THREE.PlaneGeometry(18, 22),
                new THREE.MeshStandardMaterial({ map: createArenaFloorTex3D('#0284c7', '#0369a1', 'rgba(255,255,255,0.08)', 10), roughness: 0.35 }),
              );
              sea.rotation.x = -Math.PI / 2;
              scene.add(sea);

              const makeShip = (col: number) => {
                const g = new THREE.Group();
                const hull = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.45, 0.9), new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.7 }));
                const sail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.1, 0.8), new THREE.MeshStandardMaterial({ color: col, roughness: 0.4 }));
                sail.position.y = 0.65;
                g.add(hull, sail);
                scene.add(g);
                return g;
              };
              const m1 = makeShip(0x29b6f6);
              const m2 = makeShip(0xff3b30);

              const s1Pos = { x: 0, z: 3.6, cd: 0 };
              const s2Pos = { x: 0, z: -3.6, cd: 0 };
              const balls: { owner: 1 | 2; x: number; z: number; vz: number; mesh: THREE.Mesh }[] = [];
              const bGeo = new THREE.SphereGeometry(0.24, 10, 8);
              const bMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.5 });

              let sc1 = 0, sc2 = 0, cpuT = 0.75, done = false;
              onScoreChange(0, 0, 'First to 5 Hits');

              fireRef.current = (p) => {
                if (done) return;
                const sp = p === 1 ? s1Pos : s2Pos;
                if (sp.cd > 0) return;
                sp.cd = 0.42;
                const vz = p === 1 ? -11.5 : 11.5;
                const m = new THREE.Mesh(bGeo, bMat);
                m.position.set(sp.x, 0.4, sp.z);
                scene.add(m);
                balls.push({ owner: p, x: sp.x, z: sp.z, vz, mesh: m });
                audio.playShoot();
              };

              return (dt, elapsed) => {
                burst.update(dt);
                if (done) return;
                s1Pos.cd = Math.max(0, s1Pos.cd - dt); s2Pos.cd = Math.max(0, s2Pos.cd - dt);

                s1Pos.x = THREE.MathUtils.clamp(s1Pos.x + joy1.current.x * 5.2 * dt, -3.1, 3.1);
                s1Pos.z = THREE.MathUtils.clamp(s1Pos.z + joy1.current.y * 5.2 * dt, 1.0, 4.8);
                let mx2 = joy2.current.x;
                let mz2 = joy2.current.y;
                if (mode === 'vs_cpu') {
                  mx2 = Math.sin(elapsed * 2.1) * 0.85;
                  mz2 = Math.cos(elapsed * 1.4) * 0.35;
                  cpuT -= dt;
                  if (cpuT <= 0) { fireRef.current(2); cpuT = 0.72; }
                }
                s2Pos.x = THREE.MathUtils.clamp(s2Pos.x + mx2 * 5.0 * dt, -3.1, 3.1);
                s2Pos.z = THREE.MathUtils.clamp(s2Pos.z + mz2 * 5.0 * dt, -4.8, -1.0);

                m1.position.set(s1Pos.x, 0.22 + Math.sin(elapsed * 4) * 0.05, s1Pos.z);
                m2.position.set(s2Pos.x, 0.22 + Math.cos(elapsed * 4) * 0.05, s2Pos.z);

                for (let i = balls.length - 1; i >= 0; i--) {
                  const b = balls[i];
                  b.z += b.vz * dt;
                  b.mesh.position.set(b.x, 0.4, b.z);
                  if (b.owner === 1 && Math.hypot(b.x - s2Pos.x, b.z - s2Pos.z) < 0.85) {
                    scene.remove(b.mesh); balls.splice(i, 1);
                    sc1 += 1; audio.playExplosion(); onScoreChange(sc1, sc2, 'First to 5 Hits');
                    burst.spawn(s2Pos.x, 0.5, s2Pos.z, 0xf97316, 16, 6);
                    if (sc1 >= 5) { done = true; onGameOver(1, 'Blue Sinks Red Galleon!', sc1, sc2); }
                  } else if (b.owner === 2 && Math.hypot(b.x - s1Pos.x, b.z - s1Pos.z) < 0.85) {
                    scene.remove(b.mesh); balls.splice(i, 1);
                    sc2 += 1; audio.playExplosion(); onScoreChange(sc1, sc2, 'First to 5 Hits');
                    burst.spawn(s1Pos.x, 0.5, s1Pos.z, 0xf97316, 16, 6);
                    if (sc2 >= 5) { done = true; onGameOver(2, 'Red Sinks Blue Galleon!', sc1, sc2); }
                  } else if (Math.abs(b.z) > 6) {
                    scene.remove(b.mesh); balls.splice(i, 1);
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
// NEW 3D #10: METEOR ARENA 3D — Falling Fireball & Ring-Out Clash
// ─────────────────────────────────────────────────────────────────────────────
export const MeteorArena3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const joy1 = useRef({ x: 0, y: 0 });
  const joy2 = useRef({ x: 0, y: 0 });
  const dashRef = useRef<{ p1: number; p2: number }>({ p1: 0, p2: 0 });

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU SURVIVOR"
      topControls={
        <div className="w-full flex items-center justify-between gap-2">
          <PhoneJoystick colorHex="#FF3B30" label="DODGE" flipped={flipTopPlayer} onChange={(x, y) => { joy2.current = { x, y }; }} />
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); dashRef.current.p2 = 0.24; audio.playDash(); }} className="px-5 py-2.5 rounded-2xl bg-[#FF3B30] text-white font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">SHOVE!</button>
        </div>
      }
      bottomControls={
        <div className="w-full flex items-center justify-between gap-2">
          <PhoneJoystick colorHex="#29B6F6" label="DODGE" onChange={(x, y) => { joy1.current = { x, y }; }} />
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); dashRef.current.p1 = 0.24; audio.playDash(); }} className="px-5 py-2.5 rounded-2xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">SHOVE!</button>
        </div>
      }
      centerContent={
        <div className="w-full h-full rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#2D1008]">
          <TwoPlayer3DCanvas
            backgroundHex={0x2d1008}
            fogHex={0x2d1008}
            camPos={[0, 12.6, 2.2]}
            lookAt={[0, 0, 0]}
            fov={44}
            shadowBounds={7}
            deps={[roundKey, mode]}
            setup={({ scene }) => {
              const burst = createBurstPool(scene, 32, 0.16);
              const shadowTex = createRadialShadowTexture(0.45);
              const disc = new THREE.Mesh(
                new THREE.CylinderGeometry(4.3, 4.0, 0.45, 28),
                new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72 }),
              );
              disc.position.y = -0.22;
              disc.receiveShadow = true;
              scene.add(disc);

              const r1 = buildHeroRig3D(0x29b6f6, 0x0284c7, 'volt_knight', shadowTex, 0.9);
              const r2 = buildHeroRig3D(0xff3b30, 0xb91c1c, 'shadow_ninja', shadowTex, 0.9);
              scene.add(r1.root, r2.root);

              const meteors: { x: number; z: number; y: number; timer: number; ring: THREE.Mesh; rock: THREE.Mesh }[] = [];
              const ringGeo = new THREE.RingGeometry(0.65, 0.92, 20);
              const ringMat = new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide });
              const rockGeo = new THREE.DodecahedronGeometry(0.48, 0);
              const rockMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xdc2626, emissiveIntensity: 0.65 });

              const p1 = { x: 0, z: 2.1, vx: 0, vz: 0, hp: 3 };
              const p2 = { x: 0, z: -2.1, vx: 0, vz: 0, hp: 3 };
              let spawnT = 0.6, done = false;
              onScoreChange(3, 3, '3 HP · Dodge Meteors!');

              return (dt, elapsed) => {
                burst.update(dt);
                if (done) return;
                dashRef.current.p1 = Math.max(0, dashRef.current.p1 - dt);
                dashRef.current.p2 = Math.max(0, dashRef.current.p2 - dt);

                const s1 = dashRef.current.p1 > 0 ? 9.5 : 5.2;
                p1.vx = THREE.MathUtils.lerp(p1.vx, joy1.current.x * s1, Math.min(1, dt * 10));
                p1.vz = THREE.MathUtils.lerp(p1.vz, joy1.current.y * s1, Math.min(1, dt * 10));
                let mx2 = joy2.current.x;
                let mz2 = joy2.current.y;
                if (mode === 'vs_cpu') {
                  const threat = meteors.find((m) => Math.hypot(m.x - p2.x, m.z - p2.z) < 1.3);
                  if (threat) { mx2 = Math.sign(p2.x - threat.x || 1); mz2 = Math.sign(p2.z - threat.z || 1); }
                  else { mx2 = Math.cos(elapsed * 1.4) * 0.5; mz2 = Math.sin(elapsed * 1.2) * 0.5; }
                }
                const s2 = dashRef.current.p2 > 0 ? 9.2 : 5.0;
                p2.vx = THREE.MathUtils.lerp(p2.vx, mx2 * s2, Math.min(1, dt * 10));
                p2.vz = THREE.MathUtils.lerp(p2.vz, mz2 * s2, Math.min(1, dt * 10));

                p1.x += p1.vx * dt; p1.z += p1.vz * dt;
                p2.x += p2.vx * dt; p2.z += p2.vz * dt;

                const d = Math.hypot(p2.x - p1.x, p2.z - p1.z);
                if (d > 0.001 && d < 1.0) {
                  const nx = (p2.x - p1.x) / d, nz = (p2.z - p1.z) / d;
                  p1.vx -= nx * 5.2; p1.vz -= nz * 5.2;
                  p2.vx += nx * 5.2; p2.vz += nz * 5.2;
                  audio.playHit();
                }

                spawnT -= dt;
                if (spawnT <= 0 && meteors.length < 4) {
                  spawnT = 0.85;
                  const a = Math.random() * Math.PI * 2, rad = Math.random() * 3.1;
                  const mx = Math.cos(a) * rad, mz = Math.sin(a) * rad;
                  const ring = new THREE.Mesh(ringGeo, ringMat);
                  ring.rotation.x = -Math.PI / 2;
                  ring.position.set(mx, 0.03, mz);
                  const rock = new THREE.Mesh(rockGeo, rockMat);
                  rock.position.set(mx, 9, mz);
                  scene.add(ring, rock);
                  meteors.push({ x: mx, z: mz, y: 9, timer: 1.0, ring, rock });
                }

                for (let i = meteors.length - 1; i >= 0; i--) {
                  const m = meteors[i];
                  m.timer -= dt;
                  m.y = Math.max(0.3, m.timer * 9);
                  m.rock.position.y = m.y;
                  if (m.timer <= 0) {
                    scene.remove(m.ring, m.rock);
                    meteors.splice(i, 1);
                    audio.playExplosion();
                    burst.spawn(m.x, 0.4, m.z, 0xf97316, 14, 5);
                    if (Math.hypot(p1.x - m.x, p1.z - m.z) < 1.05) { p1.hp -= 1; onScoreChange(p1.hp, p2.hp, 'HP Remaining'); }
                    if (Math.hypot(p2.x - m.x, p2.z - m.z) < 1.05) { p2.hp -= 1; onScoreChange(p1.hp, p2.hp, 'HP Remaining'); }
                  }
                }

                animateHeroRig3D(r1, p1.x, 0, p1.z, -Math.PI / 2, Math.hypot(p1.vx, p1.vz), elapsed);
                animateHeroRig3D(r2, p2.x, 0, p2.z, Math.PI / 2, Math.hypot(p2.vx, p2.vz), elapsed);

                if (p1.hp <= 0 || Math.hypot(p1.x, p1.z) > 4.25) {
                  done = true; onGameOver(2, 'Red Wins Meteor Arena!', Math.max(0, p1.hp), Math.max(0, p2.hp));
                } else if (p2.hp <= 0 || Math.hypot(p2.x, p2.z) > 4.25) {
                  done = true; onGameOver(1, 'Blue Wins Meteor Arena!', Math.max(0, p1.hp), Math.max(0, p2.hp));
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
// NEW 3D #11: PINBALL DUEL 3D — Dual-End Arcade Flipper Brawl
// ─────────────────────────────────────────────────────────────────────────────
export const PinballDuel3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const flipRef = useRef<(p: 1 | 2, side: 'L' | 'R', down: boolean) => void>(() => {});

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU FLIPPERS"
      topControls={
        <div className="w-full grid grid-cols-2 gap-3">
          <button
            onPointerDown={(e) => { e.preventDefault(); audio.unlock(); flipRef.current(2, 'L', true); }}
            onPointerUp={() => flipRef.current(2, 'L', false)}
            onPointerCancel={() => flipRef.current(2, 'L', false)}
            className="py-2.5 rounded-2xl bg-[#FF3B30] text-white font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer"
          >
            ◀ FLIP L
          </button>
          <button
            onPointerDown={(e) => { e.preventDefault(); audio.unlock(); flipRef.current(2, 'R', true); }}
            onPointerUp={() => flipRef.current(2, 'R', false)}
            onPointerCancel={() => flipRef.current(2, 'R', false)}
            className="py-2.5 rounded-2xl bg-[#FF3B30] text-white font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer"
          >
            FLIP R ▶
          </button>
        </div>
      }
      bottomControls={
        <div className="w-full grid grid-cols-2 gap-3">
          <button
            onPointerDown={(e) => { e.preventDefault(); audio.unlock(); flipRef.current(1, 'L', true); }}
            onPointerUp={() => flipRef.current(1, 'L', false)}
            onPointerCancel={() => flipRef.current(1, 'L', false)}
            className="py-2.5 rounded-2xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer"
          >
            ◀ FLIP L
          </button>
          <button
            onPointerDown={(e) => { e.preventDefault(); audio.unlock(); flipRef.current(1, 'R', true); }}
            onPointerUp={() => flipRef.current(1, 'R', false)}
            onPointerCancel={() => flipRef.current(1, 'R', false)}
            className="py-2.5 rounded-2xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer"
          >
            FLIP R ▶
          </button>
        </div>
      }
      centerContent={
        <div className="w-full h-full rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#1E1036]">
          <TwoPlayer3DCanvas
            backgroundHex={0x1e1036}
            fogHex={0x1e1036}
            camPos={[0, 14.5, 0.4]}
            lookAt={[0, 0, 0]}
            fov={44}
            shadowBounds={8}
            deps={[roundKey, mode]}
            setup={({ scene }) => {
              const burst = createBurstPool(scene, 30, 0.14);
              const table = new THREE.Mesh(
                new THREE.BoxGeometry(6.8, 0.3, 11.2),
                new THREE.MeshStandardMaterial({ map: createArenaFloorTex3D('#312e81', '#1e1b4b', 'rgba(250,204,21,0.16)', 8), roughness: 0.45 }),
              );
              table.position.y = -0.15;
              scene.add(table);

              const bumpers: [number, number][] = [[0, 0], [-1.7, -1.5], [1.7, 1.5], [-1.7, 1.5], [1.7, -1.5]];
              const bmpMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.5 });
              for (const [bx, bz] of bumpers) {
                const bm = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.4, 16), bmpMat);
                bm.position.set(bx, 0.2, bz);
                bm.castShadow = true;
                scene.add(bm);
              }

              const makeFlipper = (x: number, z: number, col: number) => {
                const m = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.3, 0.28), new THREE.MeshStandardMaterial({ color: col }));
                m.position.set(x, 0.16, z);
                scene.add(m);
                return m;
              };
              const f1L = makeFlipper(-1.35, 4.3, 0x29b6f6);
              const f1R = makeFlipper(1.35, 4.3, 0x29b6f6);
              const f2L = makeFlipper(-1.35, -4.3, 0xff3b30);
              const f2R = makeFlipper(1.35, -4.3, 0xff3b30);

              const ball = new THREE.Mesh(
                new THREE.SphereGeometry(0.28, 16, 12),
                new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.75, roughness: 0.18 }),
              );
              scene.add(ball);

              const active = { p1L: false, p1R: false, p2L: false, p2R: false };
              let bx = 0, bz = 0, bvx = 2.4, bvz = 7.2, s1 = 0, s2 = 0, done = false;
              onScoreChange(0, 0, 'First to 5 Goals');

              flipRef.current = (p, side, down) => {
                if (p === 1) {
                  if (side === 'L') active.p1L = down; else active.p1R = down;
                } else {
                  const s = flipTopPlayer ? (side === 'L' ? 'R' : 'L') : side;
                  if (s === 'L') active.p2L = down; else active.p2R = down;
                }
                if (down) audio.playUiClick();
              };

              return (dt) => {
                burst.update(dt);
                if (done) return;

                if (mode === 'vs_cpu') {
                  active.p2L = bz < -2.6 && bx < 0.4;
                  active.p2R = bz < -2.6 && bx > -0.4;
                }

                f1L.rotation.y = active.p1L ? 0.55 : -0.25;
                f1R.rotation.y = active.p1R ? -0.55 : 0.25;
                f2L.rotation.y = active.p2L ? -0.55 : 0.25;
                f2R.rotation.y = active.p2R ? 0.55 : -0.25;

                bx += bvx * dt; bz += bvz * dt;
                if (bx < -3.05) { bx = -3.05; bvx = Math.abs(bvx); audio.playBounce(); }
                if (bx > 3.05) { bx = 3.05; bvx = -Math.abs(bvx); audio.playBounce(); }

                for (const [cx, cz] of bumpers) {
                  const dx = bx - cx, dz = bz - cz, d = Math.hypot(dx, dz);
                  if (d > 0.001 && d < 0.78) {
                    const nx = dx / d, nz = dz / d;
                    bx = cx + nx * 0.8; bz = cz + nz * 0.8;
                    bvx = nx * 8.5; bvz = nz * 8.5;
                    audio.playBounce();
                    burst.spawn(bx, 0.3, bz, 0xfacc15, 8, 4);
                  }
                }

                // Flipper hits
                if (bvz > 0 && Math.abs(bz - 4.3) < 0.48 && Math.abs(bx) < 2.25) {
                  const boost = (bx < 0 && active.p1L) || (bx >= 0 && active.p1R) ? 1.45 : 0.95;
                  bvz = -Math.min(13.5, Math.abs(bvz) * boost + 1.5);
                  bvx += (bx < 0 ? 2.5 : -2.5);
                  audio.playBounce();
                } else if (bvz < 0 && Math.abs(bz - -4.3) < 0.48 && Math.abs(bx) < 2.25) {
                  const boost = (bx < 0 && active.p2L) || (bx >= 0 && active.p2R) ? 1.45 : 0.95;
                  bvz = Math.min(13.5, Math.abs(bvz) * boost + 1.5);
                  bvx += (bx < 0 ? 2.5 : -2.5);
                  audio.playBounce();
                }

                if (bz > 5.5) {
                  s2 += 1; audio.playScore(); onScoreChange(s1, s2, 'First to 5 Goals');
                  bx = 0; bz = 0; bvx = (Math.random() - 0.5) * 4; bvz = -7;
                  if (s2 >= 5) { done = true; onGameOver(2, 'Red Wins Pinball Duel!', s1, s2); }
                } else if (bz < -5.5) {
                  s1 += 1; audio.playScore(); onScoreChange(s1, s2, 'First to 5 Goals');
                  bx = 0; bz = 0; bvx = (Math.random() - 0.5) * 4; bvz = 7;
                  if (s1 >= 5) { done = true; onGameOver(1, 'Blue Wins Pinball Duel!', s1, s2); }
                }
                ball.position.set(bx, 0.28, bz);
              };
            }}
          />
        </div>
      }
    />
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// NEW 3D #12: MAGNET PUCK 3D — Klask-Style Overhead Magnet Hockey
// ─────────────────────────────────────────────────────────────────────────────
export const MagnetPuck3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const rayRef = useRef<((cx: number, cy: number, y?: number) => { x: number; z: number } | null) | null>(null);
  const tgtRef = useRef({ p1x: 0, p1z: 3.4, p2x: 0, p2z: -3.4 });
  const touches = useRef<Map<number, 1 | 2>>(new Map());

  const handlePt = (e: React.PointerEvent, down?: boolean) => {
    const pt = rayRef.current?.(e.clientX, e.clientY, 0.2);
    if (!pt) return;
    let owner = touches.current.get(e.pointerId);
    if (down && !owner) { owner = pt.z >= 0 ? 1 : 2; touches.current.set(e.pointerId, owner); }
    if (!owner) owner = pt.z >= 0 ? 1 : 2;
    if (owner === 1) {
      tgtRef.current.p1x = THREE.MathUtils.clamp(pt.x, -2.8, 2.8);
      tgtRef.current.p1z = THREE.MathUtils.clamp(pt.z, 0.6, 4.7);
    } else if (mode === 'local_2p') {
      tgtRef.current.p2x = THREE.MathUtils.clamp(pt.x, -2.8, 2.8);
      tgtRef.current.p2z = THREE.MathUtils.clamp(pt.z, -4.7, -0.6);
    }
  };

  return (
    <div
      className="relative w-full h-full max-w-2xl rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#0B1726] select-none touch-none"
      onPointerDown={(e) => { audio.unlock(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); handlePt(e, true); }}
      onPointerMove={(e) => { if (touches.current.has(e.pointerId)) handlePt(e); }}
      onPointerUp={(e) => touches.current.delete(e.pointerId)}
      onPointerCancel={(e) => touches.current.delete(e.pointerId)}
    >
      <TwoPlayer3DCanvas
        backgroundHex={0x0b1726}
        fogHex={0x0b1726}
        camPos={[0, 14.0, 0.6]}
        lookAt={[0, 0, 0]}
        fov={44}
        shadowBounds={8}
        deps={[roundKey, mode]}
        setup={({ scene, raycastFloor }) => {
          rayRef.current = raycastFloor;
          const burst = createBurstPool(scene, 28, 0.14);
          const board = new THREE.Mesh(
            new THREE.BoxGeometry(6.8, 0.3, 10.6),
            new THREE.MeshStandardMaterial({ map: createArenaFloorTex3D('#1d4ed8', '#1e40af', 'rgba(255,255,255,0.12)', 6), roughness: 0.4 }),
          );
          board.position.y = -0.15;
          scene.add(board);

          const m1 = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.45, 16), new THREE.MeshStandardMaterial({ color: 0x29b6f6 }));
          const m2 = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.45, 16), new THREE.MeshStandardMaterial({ color: 0xff3b30 }));
          const puck = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 16), new THREE.MeshStandardMaterial({ color: 0xfacc15 }));
          scene.add(m1, m2, puck);

          // 3 tiny white magnet biscuits in center that stick to strikers on close touch!
          const magnets = [-1.4, 0, 1.4].map((x) => {
            const bm = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.18, 12), new THREE.MeshStandardMaterial({ color: 0xffffff }));
            bm.position.set(x, 0.1, 0);
            scene.add(bm);
            return { x, z: 0, mesh: bm };
          });

          let p1x = 0, p1z = 3.4, p2x = 0, p2z = -3.4, bx = 0, bz = 0, bvx = 0, bvz = 0;
          let s1 = 0, s2 = 0, done = false;
          onScoreChange(0, 0, 'First to 5 · Avoid White Magnets!');

          const resetRound = () => {
            bx = 0; bz = 0; bvx = 0; bvz = 0;
            [-1.4, 0, 1.4].forEach((x, i) => { magnets[i].x = x; magnets[i].z = 0; magnets[i].mesh.position.set(x, 0.1, 0); });
          };

          return (dt, elapsed) => {
            burst.update(dt);
            if (done) return;

            const ox1 = p1x, oz1 = p1z, ox2 = p2x, oz2 = p2z;
            p1x = THREE.MathUtils.lerp(p1x, tgtRef.current.p1x, Math.min(1, dt * 18));
            p1z = THREE.MathUtils.lerp(p1z, tgtRef.current.p1z, Math.min(1, dt * 18));
            if (mode === 'vs_cpu') {
              p2x = THREE.MathUtils.damp(p2x, THREE.MathUtils.clamp(bx, -2.5, 2.5), 8.5, dt);
              p2z = THREE.MathUtils.damp(p2z, bz < 0 ? Math.max(-4.3, bz - 0.5) : -3.4, 6, dt);
            } else {
              p2x = THREE.MathUtils.lerp(p2x, tgtRef.current.p2x, Math.min(1, dt * 18));
              p2z = THREE.MathUtils.lerp(p2z, tgtRef.current.p2z, Math.min(1, dt * 18));
            }
            m1.position.set(p1x, 0.22, p1z);
            m2.position.set(p2x, 0.22, p2z);

            // Magnet biscuit attraction + penalty
            for (const mg of magnets) {
              if (Math.hypot(mg.x - p1x, mg.z - p1z) < 0.65) {
                s2 += 1; audio.playHit(); onScoreChange(s1, s2, 'Magnet Foul!'); resetRound();
                if (s2 >= 5) { done = true; onGameOver(2, 'Red Wins Magnet Puck!', s1, s2); }
                return;
              }
              if (Math.hypot(mg.x - p2x, mg.z - p2z) < 0.65) {
                s1 += 1; audio.playHit(); onScoreChange(s1, s2, 'Magnet Foul!'); resetRound();
                if (s1 >= 5) { done = true; onGameOver(1, 'Blue Wins Magnet Puck!', s1, s2); }
                return;
              }
            }

            for (const [idx, sx, sz, vx, vz] of [[1, p1x, p1z, (p1x - ox1) / Math.max(0.01, dt), (p1z - oz1) / Math.max(0.01, dt)], [2, p2x, p2z, (p2x - ox2) / Math.max(0.01, dt), (p2z - oz2) / Math.max(0.01, dt)]] as const) {
              const dx = bx - sx, dz = bz - sz, d = Math.hypot(dx, dz);
              if (d > 0.001 && d < 0.74) {
                const nx = dx / d, nz = dz / d;
                bx = sx + nx * 0.76; bz = sz + nz * 0.76;
                bvx = nx * 8 + vx * 0.5; bvz = nz * 8 + vz * 0.5;
                audio.playBounce();
                burst.spawn(bx, 0.2, bz, idx === 1 ? 0x29b6f6 : 0xff3b30, 8, 4);
              }
            }

            bx += bvx * dt; bz += bvz * dt;
            bvx *= Math.exp(-0.95 * dt); bvz *= Math.exp(-0.95 * dt);
            if (bx < -3.0) { bx = -3.0; bvx = Math.abs(bvx); }
            if (bx > 3.0) { bx = 3.0; bvx = -Math.abs(bvx); }

            if (Math.abs(bx) < 1.15 && bz < -4.9) {
              s1 += 1; audio.playScore(); onScoreChange(s1, s2, 'Goal!'); resetRound();
              if (s1 >= 5) { done = true; onGameOver(1, 'Blue Wins Magnet Puck!', s1, s2); }
            } else if (Math.abs(bx) < 1.15 && bz > 4.9) {
              s2 += 1; audio.playScore(); onScoreChange(s1, s2, 'Goal!'); resetRound();
              if (s2 >= 5) { done = true; onGameOver(2, 'Red Wins Magnet Puck!', s1, s2); }
            } else {
              if (bz < -4.95) { bz = -4.95; bvz = Math.abs(bvz); }
              if (bz > 4.95) { bz = 4.95; bvz = -Math.abs(bvz); }
            }
            puck.position.set(bx, 0.12 + Math.sin(elapsed * 4) * 0.01, bz);
          };
        }}
      />
      {flipTopPlayer && mode === 'local_2p' && (
        <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 rotate-180 text-[10px] font-display font-bold text-rose-200">
          DRAG RED STRIKER
        </div>
      )}
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// NEW 3D #13: MARBLE KNOCKOUT 3D — Slingshot Marble Arena Bumpout
// ─────────────────────────────────────────────────────────────────────────────
export const MarbleKnockout3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const joy1 = useRef({ x: 0, y: 0 });
  const joy2 = useRef({ x: 0, y: 0 });
  const dashRef = useRef<{ p1: number; p2: number }>({ p1: 0, p2: 0 });

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU MARBLE"
      topControls={
        <div className="w-full flex items-center justify-between gap-2">
          <PhoneJoystick colorHex="#FF3B30" label="ROLL" flipped={flipTopPlayer} onChange={(x, y) => { joy2.current = { x, y }; }} />
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); dashRef.current.p2 = 0.25; audio.playDash(); }} className="px-5 py-2.5 rounded-2xl bg-[#FF3B30] text-white font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">SLAM!</button>
        </div>
      }
      bottomControls={
        <div className="w-full flex items-center justify-between gap-2">
          <PhoneJoystick colorHex="#29B6F6" label="ROLL" onChange={(x, y) => { joy1.current = { x, y }; }} />
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); dashRef.current.p1 = 0.25; audio.playDash(); }} className="px-5 py-2.5 rounded-2xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">SLAM!</button>
        </div>
      }
      centerContent={
        <div className="w-full h-full rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#0B2239]">
          <TwoPlayer3DCanvas
            backgroundHex={0x0b2239}
            fogHex={0x0b2239}
            camPos={[0, 11.8, 2.2]}
            lookAt={[0, 0, 0]}
            fov={44}
            shadowBounds={6}
            deps={[roundKey, mode]}
            setup={({ scene }) => {
              const burst = createBurstPool(scene, 30, 0.14);
              const dish = new THREE.Mesh(
                new THREE.CylinderGeometry(4.2, 3.8, 0.4, 32),
                new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3 }),
              );
              dish.position.y = -0.2;
              dish.receiveShadow = true;
              const ring = new THREE.Mesh(
                new THREE.TorusGeometry(4.15, 0.1, 8, 32),
                new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.6 }),
              );
              ring.rotation.x = Math.PI / 2;
              scene.add(dish, ring);

              const m1 = new THREE.Mesh(new THREE.SphereGeometry(0.54, 20, 16), new THREE.MeshStandardMaterial({ color: 0x29b6f6, roughness: 0.14, metalness: 0.25 }));
              const m2 = new THREE.Mesh(new THREE.SphereGeometry(0.54, 20, 16), new THREE.MeshStandardMaterial({ color: 0xff3b30, roughness: 0.14, metalness: 0.25 }));
              m1.castShadow = true; m2.castShadow = true;
              scene.add(m1, m2);

              const p1 = { x: 0, z: 2.0, vx: 0, vz: 0 };
              const p2 = { x: 0, z: -2.0, vx: 0, vz: 0 };
              let s1 = 0, s2 = 0, done = false;
              onScoreChange(0, 0, 'First to 3 Knockouts');

              const reset = () => { p1.x = 0; p1.z = 2; p1.vx = 0; p1.vz = 0; p2.x = 0; p2.z = -2; p2.vx = 0; p2.vz = 0; };

              return (dt) => {
                burst.update(dt);
                if (done) return;
                dashRef.current.p1 = Math.max(0, dashRef.current.p1 - dt);
                dashRef.current.p2 = Math.max(0, dashRef.current.p2 - dt);

                const f1 = dashRef.current.p1 > 0 ? 18 : 9.5;
                p1.vx += joy1.current.x * f1 * dt; p1.vz += joy1.current.y * f1 * dt;
                let mx2 = joy2.current.x;
                let mz2 = joy2.current.y;
                if (mode === 'vs_cpu') {
                  const dx = p1.x - p2.x, dz = p1.z - p2.z, d = Math.hypot(dx, dz) || 1;
                  mx2 = dx / d; mz2 = dz / d;
                }
                const f2 = dashRef.current.p2 > 0 ? 17 : 9.0;
                p2.vx += mx2 * f2 * dt; p2.vz += mz2 * f2 * dt;

                for (const [idx, p] of [p1, p2].entries()) {
                  p.vx *= Math.exp(-1.6 * dt); p.vz *= Math.exp(-1.6 * dt);
                  p.x += p.vx * dt; p.z += p.vz * dt;
                  const mesh = idx === 0 ? m1 : m2;
                  mesh.position.set(p.x, 0.54, p.z);
                  mesh.rotation.z -= p.vx * dt; mesh.rotation.x += p.vz * dt;
                }

                const dx = p2.x - p1.x, dz = p2.z - p1.z, d = Math.hypot(dx, dz);
                if (d > 0.001 && d < 1.08) {
                  const nx = dx / d, nz = dz / d, ov = 1.08 - d;
                  p1.x -= nx * ov * 0.5; p1.z -= nz * ov * 0.5;
                  p2.x += nx * ov * 0.5; p2.z += nz * ov * 0.5;
                  const rel = (p1.vx - p2.vx) * nx + (p1.vz - p2.vz) * nz;
                  if (rel > 0) {
                    p1.vx -= rel * nx * 1.35; p1.vz -= rel * nz * 1.35;
                    p2.vx += rel * nx * 1.35; p2.vz += rel * nz * 1.35;
                  }
                  audio.playHit();
                  burst.spawn((p1.x + p2.x) * 0.5, 0.6, (p1.z + p2.z) * 0.5, 0xfacc15, 10, 5);
                }

                if (Math.hypot(p1.x, p1.z) > 4.2) {
                  s2 += 1; audio.playScore(); onScoreChange(s1, s2, 'First to 3 Knockouts');
                  if (s2 >= 3) { done = true; onGameOver(2, 'Red Wins Marble Knockout!', s1, s2); }
                  else reset();
                } else if (Math.hypot(p2.x, p2.z) > 4.2) {
                  s1 += 1; audio.playScore(); onScoreChange(s1, s2, 'First to 3 Knockouts');
                  if (s1 >= 3) { done = true; onGameOver(1, 'Blue Wins Marble Knockout!', s1, s2); }
                  else reset();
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
// NEW 3D #14: BOAT RACE 3D — 3D Tropical Speedboat Slalom Checkpoint Race
// ─────────────────────────────────────────────────────────────────────────────
export const BoatRace3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const joy1 = useRef({ x: 0, y: 0 });
  const joy2 = useRef({ x: 0, y: 0 });
  const wakeRef = useRef<{ p1: number; p2: number }>({ p1: 0, p2: 0 });

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU SKIPPER"
      topControls={
        <div className="w-full flex items-center justify-between gap-2">
          <PhoneJoystick colorHex="#FF3B30" label="STEER" flipped={flipTopPlayer} onChange={(x, y) => { joy2.current = { x, y }; }} />
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); wakeRef.current.p2 = 0.4; audio.playDash(); }} className="px-5 py-2.5 rounded-2xl bg-[#FF3B30] text-white font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">SURGE!</button>
        </div>
      }
      bottomControls={
        <div className="w-full flex items-center justify-between gap-2">
          <PhoneJoystick colorHex="#29B6F6" label="STEER" onChange={(x, y) => { joy1.current = { x, y }; }} />
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); wakeRef.current.p1 = 0.4; audio.playDash(); }} className="px-5 py-2.5 rounded-2xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">SURGE!</button>
        </div>
      }
      centerContent={
        <div className="w-full h-full rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#0284C7]">
          <TwoPlayer3DCanvas
            backgroundHex={0x0284c7}
            fogHex={0x0284c7}
            camPos={[0, 14.2, 1.0]}
            lookAt={[0, 0, 0]}
            fov={44}
            shadowBounds={8}
            deps={[roundKey, mode]}
            setup={({ scene }) => {
              const burst = createBurstPool(scene, 28, 0.14);
              const water = new THREE.Mesh(
                new THREE.PlaneGeometry(16, 20),
                new THREE.MeshStandardMaterial({ map: createArenaFloorTex3D('#0ea5e9', '#0284c7', 'rgba(255,255,255,0.12)', 10), roughness: 0.28 }),
              );
              water.rotation.x = -Math.PI / 2;
              scene.add(water);

              const makeBoat = (col: number) => {
                const g = new THREE.Group();
                const hull = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.2, 6), new THREE.MeshStandardMaterial({ color: col, roughness: 0.28 }));
                hull.rotation.z = -Math.PI / 2;
                hull.scale.set(0.7, 1, 0.55);
                g.add(hull);
                scene.add(g);
                return g;
              };
              const m1 = makeBoat(0x29b6f6);
              const m2 = makeBoat(0xff3b30);

              const buoy = new THREE.Mesh(
                new THREE.CylinderGeometry(0.45, 0.45, 0.6, 16),
                new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.5 }),
              );
              let bx = 0, bz = 0;
              buoy.position.set(bx, 0.3, bz);
              scene.add(buoy);

              const b1 = { x: -1.6, z: 3.4, yaw: Math.PI / 2 };
              const b2 = { x: 1.6, z: -3.4, yaw: -Math.PI / 2 };
              let s1 = 0, s2 = 0, done = false;
              onScoreChange(0, 0, 'First to 8 Buoys');

              const nextBuoy = () => {
                bx = (Math.random() - 0.5) * 5.2;
                bz = (Math.random() - 0.5) * 7.6;
                buoy.position.set(bx, 0.3, bz);
              };

              return (dt, elapsed) => {
                burst.update(dt);
                if (done) return;
                wakeRef.current.p1 = Math.max(0, wakeRef.current.p1 - dt);
                wakeRef.current.p2 = Math.max(0, wakeRef.current.p2 - dt);

                const sp1 = wakeRef.current.p1 > 0 ? 10.2 : 6.0;
                b1.x = THREE.MathUtils.clamp(b1.x + joy1.current.x * sp1 * dt, -3.4, 3.4);
                b1.z = THREE.MathUtils.clamp(b1.z + joy1.current.y * sp1 * dt, -4.9, 4.9);
                if (Math.hypot(joy1.current.x, joy1.current.y) > 0.12) b1.yaw = Math.atan2(-joy1.current.y, joy1.current.x);

                let mx2 = joy2.current.x;
                let mz2 = joy2.current.y;
                if (mode === 'vs_cpu') {
                  const dx = bx - b2.x, dz = bz - b2.z, d = Math.hypot(dx, dz) || 1;
                  mx2 = dx / d; mz2 = dz / d;
                }
                const sp2 = wakeRef.current.p2 > 0 ? 9.8 : 5.7;
                b2.x = THREE.MathUtils.clamp(b2.x + mx2 * sp2 * dt, -3.4, 3.4);
                b2.z = THREE.MathUtils.clamp(b2.z + mz2 * sp2 * dt, -4.9, 4.9);
                if (Math.hypot(mx2, mz2) > 0.12) b2.yaw = Math.atan2(-mz2, mx2);

                m1.position.set(b1.x, 0.2 + Math.sin(elapsed * 5) * 0.04, b1.z);
                m1.rotation.y = b1.yaw;
                m2.position.set(b2.x, 0.2 + Math.cos(elapsed * 5) * 0.04, b2.z);
                m2.rotation.y = b2.yaw;

                if (Math.hypot(b1.x - bx, b1.z - bz) < 0.95) {
                  s1 += 1; audio.playScore(); onScoreChange(s1, s2, 'First to 8 Buoys');
                  burst.spawn(bx, 0.5, bz, 0x29b6f6, 14, 5);
                  if (s1 >= 8) { done = true; onGameOver(1, 'Blue Wins Boat Race!', s1, s2); }
                  else nextBuoy();
                } else if (Math.hypot(b2.x - bx, b2.z - bz) < 0.95) {
                  s2 += 1; audio.playScore(); onScoreChange(s1, s2, 'First to 8 Buoys');
                  burst.spawn(bx, 0.5, bz, 0xff3b30, 14, 5);
                  if (s2 >= 8) { done = true; onGameOver(2, 'Red Wins Boat Race!', s1, s2); }
                  else nextBuoy();
                }
              };
            }}
          />
        </div>
      }
    />
  );
};
