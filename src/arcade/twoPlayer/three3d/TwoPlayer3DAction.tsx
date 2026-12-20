import React, { useRef } from 'react';
import * as THREE from 'three';
import { createBurstPool, createRadialShadowTexture } from '../../three/arcadeThree';
import {
  animateHeroRig3D,
  buildHeroRig3D,
  buildTankRig3D,
  createArenaFloorTex3D,
} from '../../three/arcade3dParts';
import { PhoneJoystick } from '../components/PhoneJoystick';
import { SplitPhoneFrame } from '../components/SplitPhoneFrame';
import { TwoPlayerGameProps } from '../TwoPlayerProps';
import { TwoPlayer3DCanvas } from './TwoPlayer3DHost';

// ─────────────────────────────────────────────────────────────────────────────
// 14. TANK DUEL 3D — Overhead 3D Ricochet Shell Battle
// ─────────────────────────────────────────────────────────────────────────────
export const TankDuel3D: React.FC<TwoPlayerGameProps> = ({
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
      cpuLabel="CPU TANK"
      topControls={
        <div className="w-full flex items-center justify-between gap-2">
          <PhoneJoystick colorHex="#FF3B30" label="STEER" flipped={flipTopPlayer} onChange={(x, y) => { joy2.current = { x, y }; }} />
          <button
            type="button"
            onPointerDown={(e) => { e.preventDefault(); audio.unlock(); fireRef.current(2); }}
            className="px-5 py-2.5 rounded-2xl bg-[#FF3B30] text-white font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] active:translate-y-0.5 cursor-pointer"
          >
            FIRE!
          </button>
        </div>
      }
      bottomControls={
        <div className="w-full flex items-center justify-between gap-2">
          <PhoneJoystick colorHex="#29B6F6" label="STEER" onChange={(x, y) => { joy1.current = { x, y }; }} />
          <button
            type="button"
            onPointerDown={(e) => { e.preventDefault(); audio.unlock(); fireRef.current(1); }}
            className="px-5 py-2.5 rounded-2xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] active:translate-y-0.5 cursor-pointer"
          >
            FIRE!
          </button>
        </div>
      }
      centerContent={
        <div className="w-full h-full rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#1E293B]">
          <TwoPlayer3DCanvas
            backgroundHex={0x1e293b}
            fogHex={0x1e293b}
            camPos={[0, 14.2, 1.2]}
            lookAt={[0, 0, 0]}
            fov={44}
            shadowBounds={8}
            deps={[roundKey, mode]}
            setup={({ scene }) => {
              const burst = createBurstPool(scene, 36, 0.16);
              const floorTex = createArenaFloorTex3D('#fde68a', '#fcd34d', 'rgba(120,53,15,0.12)', 8);
              const floor = new THREE.Mesh(
                new THREE.BoxGeometry(7.2, 0.3, 10.6),
                new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.72 }),
              );
              floor.position.y = -0.15;
              floor.receiveShadow = true;
              scene.add(floor);

              const blocks: { x: number; z: number; w: number; d: number }[] = [
                { x: 0, z: 0, w: 2.2, d: 0.8 },
                { x: -1.9, z: -2.2, w: 1.0, d: 1.0 },
                { x: 1.9, z: 2.2, w: 1.0, d: 1.0 },
              ];
              const wallMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.35 });
              for (const b of blocks) {
                const m = new THREE.Mesh(new THREE.BoxGeometry(b.w, 0.9, b.d), wallMat);
                m.position.set(b.x, 0.45, b.z);
                m.castShadow = true;
                m.receiveShadow = true;
                scene.add(m);
              }

              const t1Rig = buildTankRig3D(0x29b6f6, 0x0284c7);
              const t2Rig = buildTankRig3D(0xff3b30, 0xb91c1c);
              scene.add(t1Rig.root, t2Rig.root);

              const t1 = { x: 0, z: 4.0, yaw: Math.PI / 2, cd: 0 };
              const t2 = { x: 0, z: -4.0, yaw: -Math.PI / 2, cd: 0 };

              interface Shell { owner: 1 | 2; x: number; z: number; vx: number; vz: number; bounces: number; mesh: THREE.Mesh; }
              const shells: Shell[] = [];
              const shGeo = new THREE.SphereGeometry(0.18, 10, 8);
              const shMat1 = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
              const shMat2 = new THREE.MeshBasicMaterial({ color: 0xfb7185 });

              let s1 = 0, s2 = 0, cpuFire = 0.8, done = false;
              onScoreChange(0, 0, 'First to 3 KOs');

              fireRef.current = (p) => {
                if (done) return;
                const t = p === 1 ? t1 : t2;
                if (t.cd > 0) return;
                t.cd = 0.42;
                const vx = Math.cos(t.yaw) * 10.5;
                const vz = -Math.sin(t.yaw) * 10.5;
                const m = new THREE.Mesh(shGeo, p === 1 ? shMat1 : shMat2);
                m.position.set(t.x + Math.cos(t.yaw) * 0.75, 0.44, t.z - Math.sin(t.yaw) * 0.75);
                scene.add(m);
                shells.push({ owner: p, x: m.position.x, z: m.position.z, vx, vz, bounces: 2, mesh: m });
                audio.playShoot();
              };

              const pushOutBlocks = (o: { x: number; z: number }, pad: number) => {
                for (const b of blocks) {
                  const hw = b.w * 0.5 + pad, hd = b.d * 0.5 + pad;
                  if (Math.abs(o.x - b.x) < hw && Math.abs(o.z - b.z) < hd) {
                    const dx = o.x - b.x, dz = o.z - b.z;
                    if (hw - Math.abs(dx) < hd - Math.abs(dz)) o.x = b.x + Math.sign(dx || 1) * hw;
                    else o.z = b.z + Math.sign(dz || 1) * hd;
                  }
                }
              };

              return (dt, elapsed) => {
                burst.update(dt);
                if (done) return;

                t1.cd = Math.max(0, t1.cd - dt);
                t2.cd = Math.max(0, t2.cd - dt);

                const mx1 = joy1.current.x, mz1 = joy1.current.y;
                if (Math.hypot(mx1, mz1) > 0.12) {
                  t1.x = THREE.MathUtils.clamp(t1.x + mx1 * 4.5 * dt, -3.0, 3.0);
                  t1.z = THREE.MathUtils.clamp(t1.z + mz1 * 4.5 * dt, -4.6, 4.6);
                  t1.yaw = Math.atan2(-mz1, mx1);
                }

                let mx2 = joy2.current.x;
                let mz2 = joy2.current.y;
                if (mode === 'vs_cpu') {
                  const dx = t1.x - t2.x, dz = t1.z - t2.z;
                  mx2 = Math.cos(elapsed * 1.4) * 0.7;
                  mz2 = Math.sin(elapsed * 1.1) * 0.4;
                  t2.yaw = Math.atan2(-dz, dx);
                  cpuFire -= dt;
                  if (cpuFire <= 0) {
                    fireRef.current(2);
                    cpuFire = 0.85 + Math.random() * 0.5;
                  }
                } else if (Math.hypot(mx2, mz2) > 0.12) {
                  t2.yaw = Math.atan2(-mz2, mx2);
                }
                if (Math.hypot(mx2, mz2) > 0.12) {
                  t2.x = THREE.MathUtils.clamp(t2.x + mx2 * 4.3 * dt, -3.0, 3.0);
                  t2.z = THREE.MathUtils.clamp(t2.z + mz2 * 4.3 * dt, -4.6, 4.6);
                }

                pushOutBlocks(t1, 0.55);
                pushOutBlocks(t2, 0.55);
                t1Rig.root.position.set(t1.x, 0, t1.z);
                t1Rig.root.rotation.y = t1.yaw;
                t2Rig.root.position.set(t2.x, 0, t2.z);
                t2Rig.root.rotation.y = t2.yaw;

                for (let i = shells.length - 1; i >= 0; i--) {
                  const s = shells[i];
                  s.x += s.vx * dt;
                  s.z += s.vz * dt;
                  let bounced = false;
                  if (s.x < -3.35 || s.x > 3.35) { s.x = THREE.MathUtils.clamp(s.x, -3.35, 3.35); s.vx = -s.vx; bounced = true; }
                  if (s.z < -4.95 || s.z > 4.95) { s.z = THREE.MathUtils.clamp(s.z, -4.95, 4.95); s.vz = -s.vz; bounced = true; }
                  for (const b of blocks) {
                    const hw = b.w * 0.5 + 0.18, hd = b.d * 0.5 + 0.18;
                    if (Math.abs(s.x - b.x) < hw && Math.abs(s.z - b.z) < hd) {
                      if (hw - Math.abs(s.x - b.x) < hd - Math.abs(s.z - b.z)) s.vx = -s.vx;
                      else s.vz = -s.vz;
                      bounced = true;
                    }
                  }
                  if (bounced) {
                    s.bounces -= 1;
                    audio.playBounce();
                    if (s.bounces < 0) {
                      scene.remove(s.mesh);
                      shells.splice(i, 1);
                      continue;
                    }
                  }
                  s.mesh.position.set(s.x, 0.44, s.z);

                  if (s.owner !== 1 && Math.hypot(s.x - t1.x, s.z - t1.z) < 0.68) {
                    scene.remove(s.mesh); shells.splice(i, 1);
                    s2 += 1; audio.playExplosion(); onScoreChange(s1, s2, 'First to 3 KOs');
                    burst.spawn(t1.x, 0.5, t1.z, 0xff3b30, 18, 6);
                    t1.x = 0; t1.z = 4.0;
                    if (s2 >= 3) { done = true; onGameOver(2, 'Red Wins Tank Duel!', s1, s2); }
                  } else if (s.owner !== 2 && Math.hypot(s.x - t2.x, s.z - t2.z) < 0.68) {
                    scene.remove(s.mesh); shells.splice(i, 1);
                    s1 += 1; audio.playExplosion(); onScoreChange(s1, s2, 'First to 3 KOs');
                    burst.spawn(t2.x, 0.5, t2.z, 0x29b6f6, 18, 6);
                    t2.x = 0; t2.z = -4.0;
                    if (s1 >= 3) { done = true; onGameOver(1, 'Blue Wins Tank Duel!', s1, s2); }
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
// 15. SNAKES DUEL 3D — Smooth Arcade 3D Serpent Arena
// ─────────────────────────────────────────────────────────────────────────────
export const SnakesDuel3D: React.FC<TwoPlayerGameProps> = ({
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
      cpuLabel="CPU SERPENT"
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
        <div className="w-full h-full rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#0B2214]">
          <TwoPlayer3DCanvas
            backgroundHex={0x0b2214}
            fogHex={0x0b2214}
            camPos={[0, 14.5, 0.4]}
            lookAt={[0, 0, 0]}
            fov={44}
            shadowBounds={8}
            deps={[roundKey, mode]}
            setup={({ scene }) => {
              const burst = createBurstPool(scene, 28, 0.14);
              const floorTex = createArenaFloorTex3D('#14532d', '#166534', 'rgba(255,255,255,0.08)', 10);
              const floor = new THREE.Mesh(
                new THREE.BoxGeometry(8.4, 0.3, 10.6),
                new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.72 }),
              );
              floor.position.y = -0.15;
              floor.receiveShadow = true;
              scene.add(floor);

              const apple = new THREE.Mesh(
                new THREE.SphereGeometry(0.32, 12, 10),
                new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.45 }),
              );
              apple.position.set(0, 0.32, 0);
              scene.add(apple);

              const segGeo = new THREE.SphereGeometry(0.28, 10, 8);
              const mat1 = new THREE.MeshStandardMaterial({ color: 0x29b6f6, roughness: 0.3 });
              const mat2 = new THREE.MeshStandardMaterial({ color: 0xff3b30, roughness: 0.3 });

              const MAX_SEG = 26;
              const snakes = [
                {
                  x: 0, z: 3.4, ang: -Math.PI / 2, len: 8,
                  trail: [] as { x: number; z: number }[],
                  meshes: Array.from({ length: MAX_SEG }, () => {
                    const m = new THREE.Mesh(segGeo, mat1);
                    m.visible = false;
                    scene.add(m);
                    return m;
                  }),
                },
                {
                  x: 0, z: -3.4, ang: Math.PI / 2, len: 8,
                  trail: [] as { x: number; z: number }[],
                  meshes: Array.from({ length: MAX_SEG }, () => {
                    const m = new THREE.Mesh(segGeo, mat2);
                    m.visible = false;
                    scene.add(m);
                    return m;
                  }),
                },
              ];
              let s1 = 0, s2 = 0, steer1 = 0, steer2 = 0, done = false;
              onScoreChange(0, 0, 'First to 3 Rounds');

              const resetRound = () => {
                snakes[0].x = 0; snakes[0].z = 3.4; snakes[0].ang = -Math.PI / 2; snakes[0].len = 8; snakes[0].trail = [];
                snakes[1].x = 0; snakes[1].z = -3.4; snakes[1].ang = Math.PI / 2; snakes[1].len = 8; snakes[1].trail = [];
                apple.position.set((Math.random() - 0.5) * 5.2, 0.32, (Math.random() - 0.5) * 7.2);
              };
              resetRound();

              turnRef.current = (p, dir) => {
                if (p === 1) steer1 = dir;
                else steer2 = dir;
                audio.playUiClick();
              };

              return (dt) => {
                burst.update(dt);
                if (done) return;

                snakes[0].ang += steer1 * 3.4 * dt;
                steer1 *= Math.exp(-9 * dt);

                if (mode === 'vs_cpu') {
                  const sk = snakes[1];
                  const tx = Math.abs(sk.x) > 3.1 || Math.abs(sk.z) > 4.1 ? 0 : apple.position.x;
                  const tz = Math.abs(sk.x) > 3.1 || Math.abs(sk.z) > 4.1 ? 0 : apple.position.z;
                  const want = Math.atan2(tz - sk.z, tx - sk.x);
                  const diff = Math.atan2(Math.sin(want - sk.ang), Math.cos(want - sk.ang));
                  sk.ang += THREE.MathUtils.clamp(diff * 4.5, -3.2, 3.2) * dt;
                } else {
                  snakes[1].ang += steer2 * 3.4 * dt;
                  steer2 *= Math.exp(-9 * dt);
                }

                for (let idx = 0; idx < 2; idx++) {
                  const sk = snakes[idx];
                  sk.x += Math.cos(sk.ang) * 3.9 * dt;
                  sk.z += Math.sin(sk.ang) * 3.9 * dt;
                  sk.trail.unshift({ x: sk.x, z: sk.z });
                  if (sk.trail.length > MAX_SEG * 5) sk.trail.pop();

                  for (let k = 0; k < MAX_SEG; k++) {
                    const pt = sk.trail[k * 4];
                    const m = sk.meshes[k];
                    if (k < sk.len && pt) {
                      m.visible = true;
                      m.position.set(pt.x, k === 0 ? 0.34 : 0.26, pt.z);
                      m.scale.setScalar(k === 0 ? 1.25 : 0.92);
                    } else {
                      m.visible = false;
                    }
                  }

                  if (Math.hypot(sk.x - apple.position.x, sk.z - apple.position.z) < 0.72) {
                    sk.len = Math.min(MAX_SEG, sk.len + 3);
                    audio.playPowerup();
                    burst.spawn(apple.position.x, 0.4, apple.position.z, 0xfacc15, 12, 4.5);
                    apple.position.set((Math.random() - 0.5) * 6.0, 0.32, (Math.random() - 0.5) * 8.0);
                  }
                }

                // Crash detection
                let crash1 = Math.abs(snakes[0].x) > 4.0 || Math.abs(snakes[0].z) > 5.1;
                let crash2 = Math.abs(snakes[1].x) > 4.0 || Math.abs(snakes[1].z) > 5.1;
                for (let k = 4; k < snakes[1].len * 4 && k < snakes[1].trail.length; k += 2) {
                  if (Math.hypot(snakes[0].x - snakes[1].trail[k].x, snakes[0].z - snakes[1].trail[k].z) < 0.48) crash1 = true;
                }
                for (let k = 4; k < snakes[0].len * 4 && k < snakes[0].trail.length; k += 2) {
                  if (Math.hypot(snakes[1].x - snakes[0].trail[k].x, snakes[1].z - snakes[0].trail[k].z) < 0.48) crash2 = true;
                }

                if (crash1 || crash2) {
                  if (crash1 && !crash2) s2 += 1;
                  else if (crash2 && !crash1) s1 += 1;
                  audio.playHit();
                  onScoreChange(s1, s2, 'First to 3 Rounds');
                  if (s1 >= 3 || s2 >= 3) {
                    done = true;
                    onGameOver(s1 >= 3 ? 1 : 2, s1 >= 3 ? 'Blue Wins Snakes Duel!' : 'Red Wins Snakes Duel!', s1, s2);
                  } else {
                    resetRound();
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
// 16. BOMB VOLLEY 3D — Rooftop Ticking Bomb Rally
// ─────────────────────────────────────────────────────────────────────────────
export const BombVolley3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const joy1 = useRef({ x: 0, y: 0 });
  const joy2 = useRef({ x: 0, y: 0 });
  const spikeRef = useRef<(p: 1 | 2) => void>(() => {});

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU BOMBER"
      topControls={
        <div className="w-full flex items-center justify-between gap-2">
          <PhoneJoystick colorHex="#FF3B30" label="MOVE" flipped={flipTopPlayer} onChange={(x, y) => { joy2.current = { x, y }; }} />
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); spikeRef.current(2); }} className="px-5 py-2.5 rounded-2xl bg-[#FF3B30] text-white font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">SPIKE!</button>
        </div>
      }
      bottomControls={
        <div className="w-full flex items-center justify-between gap-2">
          <PhoneJoystick colorHex="#29B6F6" label="MOVE" onChange={(x, y) => { joy1.current = { x, y }; }} />
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); spikeRef.current(1); }} className="px-5 py-2.5 rounded-2xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">SPIKE!</button>
        </div>
      }
      centerContent={
        <div className="w-full h-full rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#3B0F26]">
          <TwoPlayer3DCanvas
            backgroundHex={0x3b0f26}
            fogHex={0x3b0f26}
            camPos={[0, 12.6, 1.8]}
            lookAt={[0, 0, 0]}
            fov={44}
            shadowBounds={8}
            deps={[roundKey, mode]}
            setup={({ scene }) => {
              const burst = createBurstPool(scene, 32, 0.16);
              const shadowTex = createRadialShadowTexture(0.45);
              const roofTex = createArenaFloorTex3D('#475569', '#334155', 'rgba(255,255,255,0.1)', 8);
              const roof = new THREE.Mesh(
                new THREE.BoxGeometry(7.0, 0.35, 10.6),
                new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.72 }),
              );
              roof.position.y = -0.18;
              roof.receiveShadow = true;
              const net = new THREE.Mesh(
                new THREE.BoxGeometry(7.2, 1.15, 0.16),
                new THREE.MeshStandardMaterial({ color: 0xfacc15, transparent: true, opacity: 0.85 }),
              );
              net.position.y = 0.58;
              scene.add(roof, net);

              const r1 = buildHeroRig3D(0x29b6f6, 0x0284c7, 'shadow_ninja', shadowTex, 0.9);
              const r2 = buildHeroRig3D(0xff3b30, 0xb91c1c, 'turbo_mech', shadowTex, 0.9);
              scene.add(r1.root, r2.root);

              const bombMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0xef4444, emissiveIntensity: 0.35, roughness: 0.3 });
              const bomb = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 14), bombMat);
              bomb.castShadow = true;
              scene.add(bomb);

              const ps = [{ x: 0, y: 0, z: 3.1, vy: 0 }, { x: 0, y: 0, z: -3.1, vy: 0 }];
              let bx = 0, by = 2.6, bz = 2.2, bvx = 0.4, bvy = 1.5, bvz = -2.4, fuse = 6.0;
              let s1 = 0, s2 = 0, done = false;
              onScoreChange(0, 0, 'First to 5 Points');

              spikeRef.current = (p) => {
                const pl = ps[p - 1];
                if (pl.y <= 0.05) { pl.vy = 8.4; audio.playJump(); }
              };

              const resetBomb = (side: 1 | 2) => {
                bx = 0; by = 2.8; bz = side === 1 ? 2.1 : -2.1;
                bvx = (Math.random() - 0.5) * 2; bvy = 2; bvz = side === 1 ? -3.2 : 3.2;
                fuse = 6.2;
              };

              return (dt, elapsed) => {
                burst.update(dt);
                if (done) return;

                fuse -= dt;
                bombMat.emissiveIntensity = fuse < 2 ? 0.6 + Math.abs(Math.sin(elapsed * 18)) * 1.4 : 0.3;

                ps[0].x = THREE.MathUtils.clamp(ps[0].x + joy1.current.x * 5.8 * dt, -3.0, 3.0);
                ps[0].z = THREE.MathUtils.clamp(ps[0].z + joy1.current.y * 5.8 * dt, 0.7, 4.7);

                let mx2 = joy2.current.x;
                let mz2 = joy2.current.y;
                if (mode === 'vs_cpu') {
                  mx2 = THREE.MathUtils.clamp((bx - ps[1].x) * 1.4, -1, 1);
                  mz2 = THREE.MathUtils.clamp(((bz < 0 ? bz : -2.8) - ps[1].z) * 1.4, -1, 1);
                  if (bz < -0.2 && by < 2.2 && Math.hypot(bx - ps[1].x, bz - ps[1].z) < 1.25 && ps[1].y <= 0.05) ps[1].vy = 8.2;
                }
                ps[1].x = THREE.MathUtils.clamp(ps[1].x + mx2 * 5.8 * dt, -3.0, 3.0);
                ps[1].z = THREE.MathUtils.clamp(ps[1].z + mz2 * 5.8 * dt, -4.7, -0.7);

                for (let i = 0; i < 2; i++) {
                  ps[i].y += ps[i].vy * dt; ps[i].vy -= 21 * dt;
                  if (ps[i].y <= 0) { ps[i].y = 0; ps[i].vy = 0; }
                }
                animateHeroRig3D(r1, ps[0].x, ps[0].y, ps[0].z, -Math.PI / 2, Math.hypot(joy1.current.x, joy1.current.y) * 5, elapsed);
                animateHeroRig3D(r2, ps[1].x, ps[1].y, ps[1].z, Math.PI / 2, Math.hypot(mx2, mz2) * 5, elapsed);

                bx += bvx * dt; bz += bvz * dt; by += bvy * dt; bvy -= 9.8 * dt;
                if (bx < -3.1) { bx = -3.1; bvx = Math.abs(bvx); }
                if (bx > 3.1) { bx = 3.1; bvx = -Math.abs(bvx); }
                if (bz < -4.9) { bz = -4.9; bvz = Math.abs(bvz); }
                if (bz > 4.9) { bz = 4.9; bvz = -Math.abs(bvz); }
                if (Math.abs(bz) < 0.4 && by < 1.2) { bvz = bz >= 0 ? Math.abs(bvz) : -Math.abs(bvz); bz = bz >= 0 ? 0.42 : -0.42; }

                for (let i = 0; i < 2; i++) {
                  const pl = ps[i];
                  if (Math.hypot(bx - pl.x, bz - pl.z) < 1.05 && Math.abs(by - (pl.y + 0.9)) < 1.15) {
                    bvx = THREE.MathUtils.clamp((bx - pl.x) * 3.8, -5.5, 5.5);
                    bvz = (i === 0 ? -1 : 1) * (pl.y > 0.2 ? 6.8 : 4.8);
                    bvy = 7.6;
                    audio.playBounce();
                  }
                }

                if (by <= 0.4 || fuse <= 0) {
                  if (bz >= 0) s2 += 1; else s1 += 1;
                  audio.playExplosion();
                  onScoreChange(s1, s2, 'First to 5 Points');
                  burst.spawn(bx, 0.5, bz, 0xf97316, 20, 7);
                  if (s1 >= 5 || s2 >= 5) {
                    done = true;
                    onGameOver(s1 >= 5 ? 1 : 2, s1 >= 5 ? 'Blue Wins Bomb Volley!' : 'Red Wins Bomb Volley!', s1, s2);
                  } else {
                    resetBomb(bz >= 0 ? 2 : 1);
                  }
                }
                bomb.position.set(bx, by, bz);
              };
            }}
          />
        </div>
      }
    />
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 17. TOWER STACK 3D — Dual 3D Skyscraper Crane Drop
// ─────────────────────────────────────────────────────────────────────────────
export const TowerStack3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const dropRef = useRef<(p: 1 | 2) => void>(() => {});

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU BUILDER"
      topControls={
        <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); dropRef.current(2); }} className="w-full py-2.5 rounded-2xl bg-[#FF3B30] text-white font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">
          DROP RED SLAB!
        </button>
      }
      bottomControls={
        <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); dropRef.current(1); }} className="w-full py-2.5 rounded-2xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">
          DROP BLUE SLAB!
        </button>
      }
      centerContent={
        <div className="w-full h-full rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#0B2239]">
          <TwoPlayer3DCanvas
            backgroundHex={0x0ea5e9}
            fogHex={0x0ea5e9}
            camPos={[0, 7.5, 11.2]}
            lookAt={[0, 2.5, 0]}
            fov={44}
            shadowBounds={8}
            deps={[roundKey, mode]}
            setup={({ scene, camera }) => {
              const burst = createBurstPool(scene, 30, 0.14);
              const deck = new THREE.Mesh(
                new THREE.BoxGeometry(12, 0.5, 5),
                new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 }),
              );
              deck.position.y = -0.25;
              deck.receiveShadow = true;
              scene.add(deck);

              const slabs1: { x: number; w: number; y: number }[] = [{ x: -2.4, w: 2.6, y: 0.3 }];
              const slabs2: { x: number; w: number; y: number }[] = [{ x: 2.4, w: 2.6, y: 0.3 }];
              const SLAB_H = 0.55;

              const addBlockMesh = (x: number, y: number, w: number, col: number) => {
                const m = new THREE.Mesh(
                  new THREE.BoxGeometry(w, SLAB_H, 1.8),
                  new THREE.MeshStandardMaterial({ color: col, roughness: 0.32 }),
                );
                m.position.set(x, y, 0);
                m.castShadow = true;
                m.receiveShadow = true;
                scene.add(m);
                return m;
              };
              addBlockMesh(-2.4, 0.3, 2.6, 0x0284c7);
              addBlockMesh(2.4, 0.3, 2.6, 0xb91c1c);

              const cur1 = addBlockMesh(-2.4, 0.3 + SLAB_H, 2.6, 0x38bdf8);
              const cur2 = addBlockMesh(2.4, 0.3 + SLAB_H, 2.6, 0xfb7185);
              let f1 = 1, f2 = 1, t1 = 0, t2 = 0, cpuT = 0.9, done = false;
              onScoreChange(0, 0, 'First to 12 Floors');

              dropRef.current = (p) => {
                if (done) return;
                const stack = p === 1 ? slabs1 : slabs2;
                const prev = stack[stack.length - 1];
                const cur = p === 1 ? cur1 : cur2;
                const cx = cur.position.x;
                const overlap = Math.min(cx + prev.w / 2, prev.x + prev.w / 2) - Math.max(cx - prev.w / 2, prev.x - prev.w / 2);
                if (overlap <= 0.14) {
                  audio.playHit();
                  done = true;
                  onGameOver(p === 1 ? 2 : 1, p === 1 ? 'Red Wins — Blue Toppled!' : 'Blue Wins — Red Toppled!', f1 - 1, f2 - 1);
                  return;
                }
                const perfect = Math.abs(cx - prev.x) < 0.16;
                const newW = perfect ? prev.w : overlap;
                const newX = perfect ? prev.x : (Math.max(cx - prev.w / 2, prev.x - prev.w / 2) + Math.min(cx + prev.w / 2, prev.x + prev.w / 2)) * 0.5;
                const newY = prev.y + SLAB_H;
                stack.push({ x: newX, w: newW, y: newY });
                addBlockMesh(newX, newY, newW, perfect ? 0xfacc15 : p === 1 ? 0x29b6f6 : 0xff3b30);
                burst.spawn(newX, newY + 0.3, 0, perfect ? 0xfacc15 : p === 1 ? 0x29b6f6 : 0xff3b30, 10, 4);
                audio.playScore();

                if (p === 1) {
                  f1 += 1;
                  cur1.scale.x = newW / 2.6;
                  cur1.position.y = newY + SLAB_H;
                } else {
                  f2 += 1;
                  cur2.scale.x = newW / 2.6;
                  cur2.position.y = newY + SLAB_H;
                }
                onScoreChange(f1 - 1, f2 - 1, 'First to 12 Floors');
                if (f1 - 1 >= 12 || f2 - 1 >= 12) {
                  done = true;
                  onGameOver(f1 > f2 ? 1 : 2, f1 > f2 ? 'Blue Built 12 Floors!' : 'Red Built 12 Floors!', f1 - 1, f2 - 1);
                }
              };

              return (dt) => {
                burst.update(dt);
                if (done) return;
                t1 += dt * (2.2 + f1 * 0.16);
                t2 += dt * (2.2 + f2 * 0.16);
                cur1.position.x = -2.4 + Math.sin(t1) * 1.9;
                cur2.position.x = 2.4 + Math.sin(t2 + 1.2) * 1.9;

                const maxY = Math.max(slabs1[slabs1.length - 1].y, slabs2[slabs2.length - 1].y);
                camera.position.y = THREE.MathUtils.damp(camera.position.y, 4.8 + maxY, 4, dt);
                camera.lookAt(0, maxY, 0);

                if (mode === 'vs_cpu') {
                  cpuT -= dt;
                  if (cpuT <= 0 && Math.abs(cur2.position.x - slabs2[slabs2.length - 1].x) < 0.35) {
                    dropRef.current(2);
                    cpuT = 0.75;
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
// 18. ROAD CROSS (CROSSY DASH) 3D — 3D Highway Hop Race
// ─────────────────────────────────────────────────────────────────────────────
export const RoadCross3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const hopRef = useRef<(p: 1 | 2, dir: -1 | 1) => void>(() => {});

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU RUNNER"
      topControls={
        <div className="w-full grid grid-cols-2 gap-3">
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); hopRef.current(2, -1); }} className="py-2.5 rounded-2xl bg-rose-900/70 text-white font-display font-bold text-xs border-2 border-zinc-950 cursor-pointer">▼ BACK</button>
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); hopRef.current(2, 1); }} className="py-2.5 rounded-2xl bg-[#FF3B30] text-white font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">▲ HOP!</button>
        </div>
      }
      bottomControls={
        <div className="w-full grid grid-cols-2 gap-3">
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); hopRef.current(1, -1); }} className="py-2.5 rounded-2xl bg-sky-900/70 text-white font-display font-bold text-xs border-2 border-zinc-950 cursor-pointer">▼ BACK</button>
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); hopRef.current(1, 1); }} className="py-2.5 rounded-2xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">▲ HOP!</button>
        </div>
      }
      centerContent={
        <div className="w-full h-full rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#0F2418]">
          <TwoPlayer3DCanvas
            backgroundHex={0x0f2418}
            fogHex={0x0f2418}
            camPos={[0, 14.5, 2.2]}
            lookAt={[0, 0, 0]}
            fov={44}
            shadowBounds={8}
            deps={[roundKey, mode]}
            setup={({ scene }) => {
              const burst = createBurstPool(scene, 28, 0.14);
              const shadowTex = createRadialShadowTexture(0.45);

              // Grass start/finish + 5 traffic lanes
              const grassMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.78 });
              const roadMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 });
              const startZone = new THREE.Mesh(new THREE.BoxGeometry(8, 0.25, 2), grassMat);
              startZone.position.set(0, -0.12, 4.4);
              const endZone = new THREE.Mesh(new THREE.BoxGeometry(8, 0.25, 2), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.6 }));
              endZone.position.set(0, -0.12, -4.4);
              const road = new THREE.Mesh(new THREE.BoxGeometry(8, 0.2, 7.2), roadMat);
              road.position.set(0, -0.15, 0);
              road.receiveShadow = true;
              scene.add(startZone, endZone, road);

              interface Car { laneZ: number; x: number; spd: number; w: number; mesh: THREE.Mesh; }
              const cars: Car[] = [];
              const carCols = [0xef4444, 0xfacc15, 0x38bdf8, 0xf97316, 0xa855f7];
              [-2.8, -1.4, 0, 1.4, 2.8].forEach((laneZ, idx) => {
                const dir = idx % 2 === 0 ? 1 : -1;
                const spd = dir * (2.6 + idx * 0.45);
                for (let k = 0; k < 2; k++) {
                  const w = idx % 2 === 1 ? 1.7 : 1.25;
                  const m = new THREE.Mesh(
                    new THREE.BoxGeometry(w, 0.62, 0.82),
                    new THREE.MeshStandardMaterial({ color: carCols[(idx + k) % carCols.length], roughness: 0.35 }),
                  );
                  const x = -3.8 + k * 4.4;
                  m.position.set(x, 0.31, laneZ);
                  m.castShadow = true;
                  scene.add(m);
                  cars.push({ laneZ, x, spd, w, mesh: m });
                }
              });

              const r1 = buildHeroRig3D(0x29b6f6, 0x0284c7, 'blaze_fox', shadowTex, 0.78);
              const r2 = buildHeroRig3D(0xff3b30, 0xb91c1c, 'nova_bot', shadowTex, 0.78);
              scene.add(r1.root, r2.root);

              const lanesZ = [4.2, 2.8, 1.4, 0, -1.4, -2.8, -4.2];
              let idx1 = 0, idx2 = 0, s1 = 0, s2 = 0, cpuT = 0.45, done = false;
              onScoreChange(0, 0, 'First to 3 Crossings');

              hopRef.current = (p, dir) => {
                if (done) return;
                if (p === 1) {
                  idx1 = THREE.MathUtils.clamp(idx1 + dir, 0, lanesZ.length - 1);
                  audio.playJump();
                  if (idx1 === lanesZ.length - 1) {
                    s1 += 1; idx1 = 0; audio.playScore();
                    onScoreChange(s1, s2, 'First to 3 Crossings');
                    burst.spawn(-1.4, 0.5, -4.2, 0x29b6f6, 14, 5);
                    if (s1 >= 3) { done = true; onGameOver(1, 'Blue Wins Crossy Dash!', s1, s2); }
                  }
                } else {
                  idx2 = THREE.MathUtils.clamp(idx2 + dir, 0, lanesZ.length - 1);
                  audio.playJump();
                  if (idx2 === lanesZ.length - 1) {
                    s2 += 1; idx2 = 0; audio.playScore();
                    onScoreChange(s1, s2, 'First to 3 Crossings');
                    burst.spawn(1.4, 0.5, -4.2, 0xff3b30, 14, 5);
                    if (s2 >= 3) { done = true; onGameOver(2, 'Red Wins Crossy Dash!', s1, s2); }
                  }
                }
              };

              return (dt, elapsed) => {
                burst.update(dt);
                if (done) return;

                for (const c of cars) {
                  c.x += c.spd * dt;
                  if (c.x > 4.9) c.x = -4.9;
                  if (c.x < -4.9) c.x = 4.9;
                  c.mesh.position.x = c.x;

                  if (Math.abs(c.laneZ - lanesZ[idx1]) < 0.2 && Math.abs(c.x - -1.4) < c.w * 0.5 + 0.35) {
                    idx1 = 0; audio.playHit(); burst.spawn(-1.4, 0.4, c.laneZ, 0x29b6f6, 10, 4);
                  }
                  if (Math.abs(c.laneZ - lanesZ[idx2]) < 0.2 && Math.abs(c.x - 1.4) < c.w * 0.5 + 0.35) {
                    idx2 = 0; audio.playHit(); burst.spawn(1.4, 0.4, c.laneZ, 0xff3b30, 10, 4);
                  }
                }

                if (mode === 'vs_cpu') {
                  cpuT -= dt;
                  if (cpuT <= 0) {
                    const nextZ = lanesZ[Math.min(lanesZ.length - 1, idx2 + 1)];
                    const safe = !cars.some((c) => Math.abs(c.laneZ - nextZ) < 0.2 && Math.abs(c.x - 1.4) < c.w * 0.5 + 1.0);
                    if (safe) hopRef.current(2, 1);
                    cpuT = 0.42;
                  }
                }

                animateHeroRig3D(r1, -1.4, 0, lanesZ[idx1], Math.PI / 2, 0, elapsed);
                animateHeroRig3D(r2, 1.4, 0, lanesZ[idx2], Math.PI / 2, 0, elapsed);
              };
            }}
          />
        </div>
      }
    />
  );
};
