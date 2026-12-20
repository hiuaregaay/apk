import React, { useRef, useState } from 'react';
import * as THREE from 'three';
import { createBurstPool, createRadialShadowTexture } from '../../three/arcadeThree';
import {
  animateHeroRig3D,
  buildHeroRig3D,
  createArenaFloorTex3D,
} from '../../three/arcade3dParts';
import { DualPromptOverlay } from '../components/DualPromptOverlay';
import { SplitPhoneFrame } from '../components/SplitPhoneFrame';
import { TwoPlayerGameProps } from '../TwoPlayerProps';
import { TwoPlayer3DCanvas } from './TwoPlayer3DHost';

// ─────────────────────────────────────────────────────────────────────────────
// 8. CARROM 3D — Wooden Striker Pocket Board with Red Queen
// ─────────────────────────────────────────────────────────────────────────────
export const Carrom3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const [msg, setMsg] = useState('BLUE TURN · PULL WHITE STRIKER!');
  const rayRef = useRef<((cx: number, cy: number, y?: number) => { x: number; z: number } | null) | null>(null);
  const ctrlRef = useRef<{
    shoot: (vx: number, vz: number) => void;
    setPull: (px: number, pz: number, active: boolean) => void;
    getStriker: () => { x: number; z: number };
    canShoot: () => boolean;
    turn: () => 1 | 2;
  }>({
    shoot: () => {},
    setPull: () => {},
    getStriker: () => ({ x: 0, z: 3.1 }),
    canShoot: () => false,
    turn: () => 1,
  });
  const draggingRef = useRef(false);

  return (
    <div
      className="relative w-full h-full max-w-2xl rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#2D1A0E] select-none touch-none"
      onPointerDown={(e) => {
        audio.unlock();
        if (!ctrlRef.current.canShoot()) return;
        if (mode === 'vs_cpu' && ctrlRef.current.turn() === 2) return;
        const pt = rayRef.current?.(e.clientX, e.clientY, 0.15);
        if (!pt) return;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        draggingRef.current = true;
        ctrlRef.current.setPull(pt.x, pt.z, true);
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current) return;
        const pt = rayRef.current?.(e.clientX, e.clientY, 0.15);
        if (pt) ctrlRef.current.setPull(pt.x, pt.z, true);
      }}
      onPointerUp={(e) => {
        if (!draggingRef.current) return;
        draggingRef.current = false;
        ctrlRef.current.setPull(0, 0, false);
        const pt = rayRef.current?.(e.clientX, e.clientY, 0.15);
        if (!pt) return;
        const st = ctrlRef.current.getStriker();
        const dx = st.x - pt.x, dz = st.z - pt.z;
        const len = Math.hypot(dx, dz);
        if (len > 0.28) {
          const spd = Math.min(18, len * 6.5);
          ctrlRef.current.shoot((dx / len) * spd, (dz / len) * spd);
        }
      }}
    >
      <TwoPlayer3DCanvas
        backgroundHex={0x2d1a0e}
        fogHex={0x2d1a0e}
        camPos={[0, 12.8, 0.5]}
        lookAt={[0, 0, 0]}
        fov={44}
        shadowBounds={7}
        deps={[roundKey, mode]}
        setup={({ scene, raycastFloor }) => {
          rayRef.current = raycastFloor;
          const burst = createBurstPool(scene, 30, 0.14);

          const boardTex = createArenaFloorTex3D('#fde68a', '#fcd34d', 'rgba(146,64,14,0.12)', 6);
          const board = new THREE.Mesh(
            new THREE.BoxGeometry(8.4, 0.3, 8.4),
            new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.45 }),
          );
          board.position.y = -0.15;
          board.receiveShadow = true;
          scene.add(board);

          const frameMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.5 });
          for (const s of [-1, 1]) {
            const h = new THREE.Mesh(new THREE.BoxGeometry(9.1, 0.48, 0.45), frameMat);
            h.position.set(0, 0.12, s * 4.35);
            const v = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.48, 9.1), frameMat);
            v.position.set(s * 4.35, 0.12, 0);
            scene.add(h, v);
          }

          const pockets: [number, number][] = [[-3.75, -3.75], [3.75, -3.75], [-3.75, 3.75], [3.75, 3.75]];
          const pocketMat = new THREE.MeshBasicMaterial({ color: 0x090d16 });
          const pGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.03, 18);
          for (const [px, pz] of pockets) {
            const pm = new THREE.Mesh(pGeo, pocketMat);
            pm.position.set(px, 0.02, pz);
            scene.add(pm);
          }

          interface Coin {
            kind: 'striker' | 'queen' | 'blue' | 'red';
            x: number;
            z: number;
            vx: number;
            vz: number;
            r: number;
            alive: boolean;
            mesh: THREE.Mesh;
          }
          const coins: Coin[] = [];
          const cGeo = new THREE.CylinderGeometry(0.29, 0.29, 0.14, 16);
          const spawnCoin = (kind: Coin['kind'], x: number, z: number, col: number, r = 0.29) => {
            const mesh = new THREE.Mesh(
              kind === 'striker' ? new THREE.CylinderGeometry(0.36, 0.36, 0.18, 18) : cGeo,
              new THREE.MeshStandardMaterial({ color: col, roughness: 0.28 }),
            );
            mesh.position.set(x, 0.09, z);
            mesh.castShadow = true;
            scene.add(mesh);
            coins.push({ kind, x, z, vx: 0, vz: 0, r, alive: true, mesh });
          };

          spawnCoin('striker', 0, 2.8, 0xf8fafc, 0.36);
          spawnCoin('queen', 0, 0, 0xf43f5e);
          for (let i = 0; i < 8; i++) {
            const a = (i * Math.PI * 2) / 8;
            spawnCoin(i % 2 === 0 ? 'blue' : 'red', Math.cos(a) * 0.78, Math.sin(a) * 0.78, i % 2 === 0 ? 0x29b6f6 : 0xff3b30);
          }

          const aimBar = new THREE.Mesh(
            new THREE.BoxGeometry(0.08, 0.03, 1),
            new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
          );
          aimBar.visible = false;
          scene.add(aimBar);

          let turn: 1 | 2 = 1;
          let moving = false;
          let s1 = 0, s2 = 0, scored = false, cpuWait = 0.7, done = false;
          onScoreChange(0, 0, 'Queen +3 · Coins +1');

          const resetStriker = () => {
            const st = coins[0];
            st.x = 0;
            st.z = turn === 1 ? 2.8 : -2.8;
            st.vx = 0; st.vz = 0;
            st.mesh.position.set(st.x, 0.09, st.z);
          };

          ctrlRef.current = {
            canShoot: () => !moving && !done,
            turn: () => turn,
            getStriker: () => ({ x: coins[0].x, z: coins[0].z }),
            setPull: (px, pz, active) => {
              if (!active) { aimBar.visible = false; return; }
              const st = coins[0];
              const dx = st.x - px, dz = st.z - pz;
              const len = Math.hypot(dx, dz);
              if (len < 0.2) { aimBar.visible = false; return; }
              const ang = Math.atan2(dx, dz);
              const gLen = Math.min(3.5, len * 1.25);
              aimBar.visible = true;
              aimBar.scale.z = gLen;
              aimBar.position.set(st.x + Math.sin(ang) * gLen * 0.5, 0.05, st.z + Math.cos(ang) * gLen * 0.5);
              aimBar.rotation.y = ang;
            },
            shoot: (vx, vz) => {
              coins[0].vx = vx;
              coins[0].vz = vz;
              moving = true;
              scored = false;
              audio.playBounce();
            },
          };

          return (dt) => {
            burst.update(dt);
            if (done) return;

            if (!moving && mode === 'vs_cpu' && turn === 2) {
              cpuWait -= dt;
              if (cpuWait <= 0) {
                const target = coins.find((c) => c.alive && c.kind !== 'striker');
                if (target) {
                  const dx = target.x - coins[0].x, dz = target.z - coins[0].z;
                  const len = Math.hypot(dx, dz) || 1;
                  ctrlRef.current.shoot((dx / len) * 14, (dz / len) * 14);
                }
                cpuWait = 0.7;
              }
            }

            if (!moving) return;

            let any = false;
            for (const c of coins) {
              if (!c.alive) continue;
              c.x += c.vx * dt; c.z += c.vz * dt;
              const damp = Math.exp(-1.75 * dt);
              c.vx *= damp; c.vz *= damp;
              if (Math.hypot(c.vx, c.vz) < 0.08) { c.vx = 0; c.vz = 0; } else any = true;

              if (c.x < -3.95 + c.r) { c.x = -3.95 + c.r; c.vx = Math.abs(c.vx) * 0.85; }
              if (c.x > 3.95 - c.r) { c.x = 3.95 - c.r; c.vx = -Math.abs(c.vx) * 0.85; }
              if (c.z < -3.95 + c.r) { c.z = -3.95 + c.r; c.vz = Math.abs(c.vz) * 0.85; }
              if (c.z > 3.95 - c.r) { c.z = 3.95 - c.r; c.vz = -Math.abs(c.vz) * 0.85; }

              for (const [px, pz] of pockets) {
                if (Math.hypot(c.x - px, c.z - pz) < 0.5) {
                  if (c.kind === 'striker') {
                    resetStriker();
                    scored = false;
                    burst.spawn(px, 0.25, pz, 0xf8fafc, 8, 4);
                  } else {
                    c.alive = false;
                    c.mesh.visible = false;
                    scored = true;
                    const pts = c.kind === 'queen' ? 3 : 1;
                    if (turn === 1) s1 += pts; else s2 += pts;
                    audio.playScore();
                    onScoreChange(s1, s2, 'Queen +3 · Coins +1');
                    burst.spawn(px, 0.25, pz, c.kind === 'queen' ? 0xfacc15 : turn === 1 ? 0x29b6f6 : 0xff3b30, 14, 5);
                  }
                }
              }
              c.mesh.position.set(c.x, 0.09, c.z);
            }

            for (let i = 0; i < coins.length; i++) {
              const a = coins[i]; if (!a.alive) continue;
              for (let j = i + 1; j < coins.length; j++) {
                const b = coins[j]; if (!b.alive) continue;
                const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), minD = a.r + b.r;
                if (d > 0.001 && d < minD) {
                  const nx = dx / d, nz = dz / d, ov = minD - d;
                  a.x -= nx * ov * 0.5; a.z -= nz * ov * 0.5;
                  b.x += nx * ov * 0.5; b.z += nz * ov * 0.5;
                  const rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
                  if (rel > 0) {
                    a.vx -= rel * nx * 0.95; a.vz -= rel * nz * 0.95;
                    b.vx += rel * nx * 0.95; b.vz += rel * nz * 0.95;
                    if (rel > 1.2) audio.playBounce();
                  }
                }
              }
            }

            const remaining = coins.some((c) => c.alive && c.kind !== 'striker');
            if (!remaining) {
              done = true;
              onGameOver(s1 === s2 ? 'draw' : s1 > s2 ? 1 : 2, s1 === s2 ? 'Tie Carrom Match!' : s1 > s2 ? 'Blue Wins Carrom!' : 'Red Wins Carrom!', s1, s2);
              return;
            }
            if (!any) {
              moving = false;
              if (!scored) turn = turn === 1 ? 2 : 1;
              resetStriker();
              cpuWait = 0.7;
              setMsg(turn === 1 ? 'BLUE TURN · PULL STRIKER!' : mode === 'vs_cpu' ? 'CPU AIMING...' : 'RED TURN · PULL STRIKER!');
            }
          };
        }}
      />
      <DualPromptOverlay mode={mode} flipTopPlayer={flipTopPlayer} text={msg} variant="status" />
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 9. ARCHERY 3D — Wind-Swept Target Bow Shootout
// ─────────────────────────────────────────────────────────────────────────────
export const Archery3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const [hud, setHud] = useState({ turn: 1 as 1 | 2, wind: 0, msg: 'PULL & AIM FOR BULLSEYE!' });
  const rayRef = useRef<((cx: number, cy: number, y?: number) => { x: number; z: number } | null) | null>(null);
  const ctrlRef = useRef<{
    aim: (x: number, y: number) => void;
    fire: () => void;
    canShoot: () => boolean;
    turn: () => 1 | 2;
  }>({ aim: () => {}, fire: () => {}, canShoot: () => false, turn: () => 1 });
  const pullRef = useRef<{ x: number; z: number } | null>(null);

  return (
    <div
      className="relative w-full h-full max-w-2xl rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#0B261C] select-none touch-none"
      onPointerDown={(e) => {
        audio.unlock();
        if (!ctrlRef.current.canShoot()) return;
        if (mode === 'vs_cpu' && ctrlRef.current.turn() === 2) return;
        const pt = rayRef.current?.(e.clientX, e.clientY, 1.4);
        if (!pt) return;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        pullRef.current = pt;
      }}
      onPointerMove={(e) => {
        if (!pullRef.current) return;
        const pt = rayRef.current?.(e.clientX, e.clientY, 1.4);
        if (pt) {
          ctrlRef.current.aim((pullRef.current.x - pt.x) * 0.9, (pullRef.current.z - pt.z) * 0.9);
        }
      }}
      onPointerUp={() => {
        if (!pullRef.current) return;
        pullRef.current = null;
        ctrlRef.current.fire();
      }}
    >
      <TwoPlayer3DCanvas
        backgroundHex={0x0ea5e9}
        fogHex={0x0ea5e9}
        camPos={[0, 3.6, 8.2]}
        lookAt={[0, 1.8, -3.5]}
        fov={46}
        shadowBounds={8}
        deps={[roundKey, mode]}
        setup={({ scene, raycastFloor }) => {
          rayRef.current = raycastFloor;
          const burst = createBurstPool(scene, 30, 0.14);

          const meadowTex = createArenaFloorTex3D('#22c55e', '#16a34a', 'rgba(255,255,255,0.08)', 8);
          const ground = new THREE.Mesh(
            new THREE.PlaneGeometry(24, 24),
            new THREE.MeshStandardMaterial({ map: meadowTex, roughness: 0.8 }),
          );
          ground.rotation.x = -Math.PI / 2;
          ground.receiveShadow = true;
          scene.add(ground);

          // Target stand & 4 bullseye rings
          const stand = new THREE.Mesh(
            new THREE.CylinderGeometry(0.12, 0.16, 2.2, 10),
            new THREE.MeshStandardMaterial({ color: 0x78350f }),
          );
          stand.position.set(0, 1.1, -4.5);
          scene.add(stand);

          const ringSpecs: [number, number][] = [[1.65, 0xf8fafc], [1.22, 0x29b6f6], [0.78, 0xff3b30], [0.36, 0xfacc15]];
          ringSpecs.forEach(([r, col], idx) => {
            const disc = new THREE.Mesh(
              new THREE.CylinderGeometry(r, r, 0.08, 24),
              new THREE.MeshStandardMaterial({ color: col, roughness: 0.35 }),
            );
            disc.rotation.x = Math.PI / 2;
            disc.position.set(0, 2.1, -4.4 + idx * 0.04);
            scene.add(disc);
          });

          const aimReticle = new THREE.Mesh(
            new THREE.TorusGeometry(0.24, 0.045, 8, 20),
            new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
          );
          aimReticle.position.set(0, 2.1, -4.15);
          scene.add(aimReticle);

          const arrow = new THREE.Mesh(
            new THREE.CylinderGeometry(0.04, 0.06, 1.1, 8),
            new THREE.MeshStandardMaterial({ color: 0x29b6f6 }),
          );
          arrow.rotation.x = Math.PI / 2;
          arrow.visible = false;
          scene.add(arrow);

          let turn: 1 | 2 = 1;
          let arrows = 0;
          let s1 = 0, s2 = 0;
          let wind = (Math.random() - 0.5) * 1.4;
          let aimX = 0, aimY = 2.1;
          let flying = false;
          let ax = 0, ay = 1.6, az = 4.5, avx = 0, avy = 0;
          let cpuWait = 0.85, done = false;
          onScoreChange(0, 0, '5 Arrows Each');

          ctrlRef.current = {
            canShoot: () => !flying && !done,
            turn: () => turn,
            aim: (dx, dy) => {
              aimX = THREE.MathUtils.clamp(dx, -2.0, 2.0);
              aimY = THREE.MathUtils.clamp(2.1 + dy, 0.5, 3.8);
              aimReticle.position.set(aimX, aimY, -4.15);
            },
            fire: () => {
              flying = true;
              ax = 0; ay = 1.6; az = 4.5;
              avx = aimX * 1.35 + wind * 0.9;
              avy = (aimY - 1.6) * 1.35 + 0.35;
              arrow.visible = true;
              (arrow.material as THREE.MeshStandardMaterial).color.setHex(turn === 1 ? 0x29b6f6 : 0xff3b30);
              audio.playDash();
            },
          };

          return (dt, elapsed) => {
            burst.update(dt);
            if (done) return;

            if (!flying && mode === 'vs_cpu' && turn === 2) {
              cpuWait -= dt;
              if (cpuWait <= 0) {
                ctrlRef.current.aim(-wind * 0.45 + (Math.random() - 0.5) * 0.55, (Math.random() - 0.5) * 0.5);
                ctrlRef.current.fire();
                cpuWait = 0.9;
              }
            }

            if (!flying) {
              aimReticle.position.x = aimX + Math.sin(elapsed * 2.4) * 0.22;
              aimReticle.position.y = aimY + Math.cos(elapsed * 2.0) * 0.16;
              return;
            }

            az -= 14 * dt;
            ax += avx * dt;
            ay += avy * dt;
            avy -= 1.2 * dt;
            arrow.position.set(ax, ay, az);

            if (az <= -4.25) {
              flying = false;
              const d = Math.hypot(ax, ay - 2.1);
              const pts = d < 0.38 ? 50 : d < 0.8 ? 30 : d < 1.25 ? 20 : d < 1.68 ? 10 : 0;
              if (turn === 1) s1 += pts; else s2 += pts;
              onScoreChange(s1, s2, `${Math.floor(arrows / 2) + 1}/5 Arrows`);
              if (pts >= 30) {
                audio.playScore();
                burst.spawn(ax, ay, -4.15, 0xfacc15, 16, 5);
              } else {
                audio.playBounce();
              }
              arrows += 1;
              if (arrows >= 10) {
                done = true;
                onGameOver(s1 === s2 ? 'draw' : s1 > s2 ? 1 : 2, s1 === s2 ? 'Tie Archery!' : s1 > s2 ? 'Blue Wins Archery!' : 'Red Wins Archery!', s1, s2);
                return;
              }
              turn = turn === 1 ? 2 : 1;
              wind = (Math.random() - 0.5) * 1.6;
              aimX = 0; aimY = 2.1;
              setHud({
                turn,
                wind,
                msg: `${pts === 50 ? 'BULLSEYE +50! ' : `+${pts} `}· P${turn} AIM!`,
              });
            }
          };
        }}
      />
      <DualPromptOverlay
        mode={mode}
        flipTopPlayer={flipTopPlayer}
        text={`${hud.msg} · WIND ${hud.wind >= 0 ? `→ ${hud.wind.toFixed(1)}` : `← ${Math.abs(hud.wind).toFixed(1)}`}`}
        variant="status"
      />
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 10. NEON DARTS 3D — Two-Tap 3D Dartboard Crosshair
// ─────────────────────────────────────────────────────────────────────────────
export const NeonDarts3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const [phaseLabel, setPhaseLabel] = useState('P1: TAP TO LOCK X!');
  const tapRef = useRef<() => void>(() => {});

  return (
    <div
      className="relative w-full h-full max-w-2xl rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#0B1726] select-none touch-none"
      onPointerDown={() => { audio.unlock(); tapRef.current(); }}
    >
      <TwoPlayer3DCanvas
        backgroundHex={0x0b1726}
        fogHex={0x0b1726}
        camPos={[0, 1.9, 6.8]}
        lookAt={[0, 1.9, -2.5]}
        fov={44}
        minWorldWidth={5.6}
        shadowBounds={6}
        deps={[roundKey, mode]}
        setup={({ scene }) => {
          const burst = createBurstPool(scene, 28, 0.12);
          const board = new THREE.Mesh(
            new THREE.CylinderGeometry(2.15, 2.15, 0.2, 28),
            new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45 }),
          );
          board.rotation.x = Math.PI / 2;
          board.position.set(0, 1.9, -2.5);
          scene.add(board);

          const rings: [number, number][] = [[1.75, 0x22c55e], [1.3, 0xfef3c7], [0.85, 0xff3b30], [0.42, 0xfacc15]];
          rings.forEach(([r, col], idx) => {
            const m = new THREE.Mesh(
              new THREE.CylinderGeometry(r, r, 0.04, 28),
              new THREE.MeshStandardMaterial({ color: col, roughness: 0.3 }),
            );
            m.rotation.x = Math.PI / 2;
            m.position.set(0, 1.9, -2.38 + idx * 0.03);
            scene.add(m);
          });

          const hGuide = new THREE.Mesh(
            new THREE.BoxGeometry(0.06, 3.8, 0.04),
            new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
          );
          hGuide.position.set(0, 1.9, -2.2);
          const vGuide = new THREE.Mesh(
            new THREE.BoxGeometry(3.8, 0.06, 0.04),
            new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
          );
          vGuide.position.set(0, 1.9, -2.2);
          scene.add(hGuide, vGuide);

          const dart = new THREE.Mesh(
            new THREE.ConeGeometry(0.11, 0.75, 10),
            new THREE.MeshStandardMaterial({ color: 0x29b6f6 }),
          );
          dart.rotation.x = -Math.PI / 2;
          dart.visible = false;
          scene.add(dart);

          let turn: 1 | 2 = 1;
          let step: 'x' | 'y' | 'fly' = 'x';
          let lockX = 0, lockY = 1.9;
          let dartZ = 4.5, dartsThrown = 0, s1 = 0, s2 = 0, cpuWait = 0.65, done = false;
          onScoreChange(0, 0, '5 Darts Each');

          tapRef.current = () => {
            if (done || (mode === 'vs_cpu' && turn === 2)) return;
            if (step === 'x') {
              lockX = hGuide.position.x;
              step = 'y';
              audio.playUiClick();
              setPhaseLabel(`P${turn}: TAP TO THROW!`);
            } else if (step === 'y') {
              lockY = vGuide.position.y;
              step = 'fly';
              dartZ = 3.8;
              dart.visible = true;
              (dart.material as THREE.MeshStandardMaterial).color.setHex(turn === 1 ? 0x29b6f6 : 0xff3b30);
              audio.playDash();
            }
          };

          return (dt, elapsed) => {
            burst.update(dt);
            if (done) return;

            if (step === 'x') {
              hGuide.position.x = Math.sin(elapsed * 2.8) * 1.65;
            } else if (step === 'y') {
              vGuide.position.y = 1.9 + Math.sin(elapsed * 3.1) * 1.65;
            } else if (step === 'fly') {
              dartZ -= 18 * dt;
              dart.position.set(lockX, lockY, dartZ);
              if (dartZ <= -2.2) {
                const dist = Math.hypot(lockX, lockY - 1.9);
                const pts = dist < 0.44 ? 50 : dist < 0.88 ? 30 : dist < 1.32 ? 20 : dist < 1.78 ? 10 : 0;
                if (turn === 1) s1 += pts; else s2 += pts;
                onScoreChange(s1, s2, `${Math.floor(dartsThrown / 2) + 1}/5 Darts`);
                if (pts >= 30) { audio.playScore(); burst.spawn(lockX, lockY, -2.1, 0xfacc15, 14, 5); }
                else audio.playBounce();
                dartsThrown += 1;
                if (dartsThrown >= 10) {
                  done = true;
                  onGameOver(s1 === s2 ? 'draw' : s1 > s2 ? 1 : 2, s1 === s2 ? 'Draw Match!' : s1 > s2 ? 'Blue Wins Darts!' : 'Red Wins Darts!', s1, s2);
                  return;
                }
                turn = turn === 1 ? 2 : 1;
                step = 'x';
                cpuWait = 0.7;
                setPhaseLabel(turn === 2 && mode === 'vs_cpu' ? 'CPU AIMING...' : `P${turn}: TAP TO LOCK X!`);
              }
            }

            if (mode === 'vs_cpu' && turn === 2 && step !== 'fly') {
              cpuWait -= dt;
              if (cpuWait <= 0) {
                if (step === 'x') { lockX = (Math.random() - 0.5) * 0.9; step = 'y'; cpuWait = 0.45; }
                else { lockY = 1.9 + (Math.random() - 0.5) * 0.9; step = 'fly'; dartZ = 3.8; dart.visible = true; }
              }
            }
          };
        }}
      />
      <DualPromptOverlay mode={mode} flipTopPlayer={flipTopPlayer} text={phaseLabel} variant="status" />
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 11. KNIFE HIT 3D — Spinning 3D Wooden Log Blade Throw
// ─────────────────────────────────────────────────────────────────────────────
export const KnifeHit3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const throwRef = useRef<(p: 1 | 2) => void>(() => {});

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU THROWER"
      topControls={
        <button
          type="button"
          onPointerDown={(e) => { e.preventDefault(); audio.unlock(); throwRef.current(2); }}
          className="w-full py-2.5 rounded-2xl bg-[#FF3B30] text-white font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] active:translate-y-0.5 cursor-pointer"
        >
          THROW RED KNIFE!
        </button>
      }
      bottomControls={
        <button
          type="button"
          onPointerDown={(e) => { e.preventDefault(); audio.unlock(); throwRef.current(1); }}
          className="w-full py-2.5 rounded-2xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] active:translate-y-0.5 cursor-pointer"
        >
          THROW BLUE KNIFE!
        </button>
      }
      centerContent={
        <div className="w-full h-full rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#1E293B]">
          <TwoPlayer3DCanvas
            backgroundHex={0x1e293b}
            fogHex={0x1e293b}
            camPos={[0, 12.2, 0.5]}
            lookAt={[0, 0, 0]}
            fov={42}
            minWorldWidth={7.2}
            shadowBounds={6}
            deps={[roundKey, mode]}
            setup={({ scene }) => {
              const burst = createBurstPool(scene, 30, 0.14);
              const logGroup = new THREE.Group();
              scene.add(logGroup);

              const bark = new THREE.Mesh(
                new THREE.CylinderGeometry(1.55, 1.55, 0.9, 24),
                new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.72 }),
              );
              bark.castShadow = true;
              const innerWood = new THREE.Mesh(
                new THREE.CylinderGeometry(1.25, 1.25, 0.94, 24),
                new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.6 }),
              );
              logGroup.add(bark, innerWood);

              const apple = new THREE.Mesh(
                new THREE.SphereGeometry(0.28, 12, 10),
                new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.35 }),
              );
              let appleAngle = 0;
              apple.position.set(Math.cos(appleAngle) * 1.8, 0.15, Math.sin(appleAngle) * 1.8);
              logGroup.add(apple);

              const stuckAngles: number[] = [];
              const flying: { p: 1 | 2; z: number; mesh: THREE.Group }[] = [];
              const makeKnife = (col: number) => {
                const g = new THREE.Group();
                const blade = new THREE.Mesh(
                  new THREE.BoxGeometry(0.14, 0.12, 0.9),
                  new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.7, roughness: 0.25 }),
                );
                const hilt = new THREE.Mesh(
                  new THREE.BoxGeometry(0.24, 0.16, 0.45),
                  new THREE.MeshStandardMaterial({ color: col, roughness: 0.35 }),
                );
                hilt.position.z = 0.65;
                g.add(blade, hilt);
                return g;
              };

              let logRot = 0, s1 = 0, s2 = 0, cpuWait = 0.95, done = false;
              onScoreChange(0, 0, 'First to 12 Hits');

              throwRef.current = (p) => {
                if (done) return;
                const k = makeKnife(p === 1 ? 0x29b6f6 : 0xff3b30);
                k.position.set(0, 0.1, p === 1 ? 4.2 : -4.2);
                if (p === 2) k.rotation.y = Math.PI;
                scene.add(k);
                flying.push({ p, z: k.position.z, mesh: k });
                audio.playDash();
              };

              return (dt, elapsed) => {
                burst.update(dt);
                if (done) return;

                const spinSpd = 1.9 + Math.sin(elapsed * 0.9) * 0.7;
                logRot += spinSpd * dt;
                logGroup.rotation.y = -logRot;

                if (mode === 'vs_cpu') {
                  cpuWait -= dt;
                  if (cpuWait <= 0) {
                    throwRef.current(2);
                    cpuWait = 0.8 + Math.random() * 0.5;
                  }
                }

                for (let i = flying.length - 1; i >= 0; i--) {
                  const f = flying[i];
                  const dir = f.p === 1 ? -1 : 1;
                  f.z += dir * 18 * dt;
                  f.mesh.position.z = f.z;

                  if (Math.abs(f.z) <= 1.78) {
                    const worldAng = f.p === 1 ? Math.PI / 2 : -Math.PI / 2;
                    const localAng = Math.atan2(Math.sin(worldAng - logRot), Math.cos(worldAng - logRot));
                    const hitOther = stuckAngles.some((sa) => Math.abs(Math.atan2(Math.sin(localAng - sa), Math.cos(localAng - sa))) < 0.24);
                    if (hitOther) {
                      scene.remove(f.mesh);
                      flying.splice(i, 1);
                      audio.playHit();
                      burst.spawn(0, 0.3, f.p === 1 ? 1.7 : -1.7, 0xfacc15, 10, 4.5);
                      continue;
                    }

                    stuckAngles.push(localAng);
                    scene.remove(f.mesh);
                    const stuck = makeKnife(f.p === 1 ? 0x29b6f6 : 0xff3b30);
                    stuck.position.set(Math.cos(localAng) * 1.9, 0.1, Math.sin(localAng) * 1.9);
                    stuck.rotation.y = -localAng + Math.PI / 2;
                    logGroup.add(stuck);
                    flying.splice(i, 1);

                    let pts = 1;
                    if (Math.abs(Math.atan2(Math.sin(localAng - appleAngle), Math.cos(localAng - appleAngle))) < 0.32) {
                      pts = 2;
                      appleAngle += 2.2;
                      apple.position.set(Math.cos(appleAngle) * 1.8, 0.15, Math.sin(appleAngle) * 1.8);
                      audio.playPowerup();
                    } else {
                      audio.playScore();
                    }
                    if (f.p === 1) s1 += pts; else s2 += pts;
                    onScoreChange(s1, s2, 'First to 12 Hits');
                    burst.spawn(0, 0.3, f.p === 1 ? 1.6 : -1.6, f.p === 1 ? 0x29b6f6 : 0xff3b30, 10, 4.5);
                    if (s1 >= 12 || s2 >= 12) {
                      done = true;
                      onGameOver(s1 >= 12 ? 1 : 2, s1 >= 12 ? 'Blue Wins Knife Hit!' : 'Red Wins Knife Hit!', s1, s2);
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
// 12. SUMO RING 3D — Overhead 3D Dohyo Shove Clash
// ─────────────────────────────────────────────────────────────────────────────
export const SumoRing3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const actRef = useRef<(p: 1 | 2, kind: 'left' | 'right' | 'shove') => void>(() => {});

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU WRESTLER"
      topControls={
        <div className="w-full grid grid-cols-3 gap-2">
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); actRef.current(2, 'left'); }} className="py-2 rounded-xl bg-rose-900/70 text-white font-display font-bold text-xs border-2 border-zinc-950 cursor-pointer">◀ STEP</button>
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); actRef.current(2, 'shove'); }} className="py-2 rounded-xl bg-[#FF3B30] text-white font-display font-bold text-sm border-2 border-zinc-950 cursor-pointer">SHOVE!</button>
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); actRef.current(2, 'right'); }} className="py-2 rounded-xl bg-rose-900/70 text-white font-display font-bold text-xs border-2 border-zinc-950 cursor-pointer">STEP ▶</button>
        </div>
      }
      bottomControls={
        <div className="w-full grid grid-cols-3 gap-2">
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); actRef.current(1, 'left'); }} className="py-2 rounded-xl bg-sky-900/70 text-white font-display font-bold text-xs border-2 border-zinc-950 cursor-pointer">◀ STEP</button>
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); actRef.current(1, 'shove'); }} className="py-2 rounded-xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-sm border-2 border-zinc-950 cursor-pointer">SHOVE!</button>
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); actRef.current(1, 'right'); }} className="py-2 rounded-xl bg-sky-900/70 text-white font-display font-bold text-xs border-2 border-zinc-950 cursor-pointer">STEP ▶</button>
        </div>
      }
      centerContent={
        <div className="w-full h-full rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#2D1A0B]">
          <TwoPlayer3DCanvas
            backgroundHex={0x2d1a0b}
            fogHex={0x2d1a0b}
            camPos={[0, 11.4, 2.2]}
            lookAt={[0, 0, 0]}
            fov={44}
            shadowBounds={6}
            deps={[roundKey, mode]}
            setup={({ scene }) => {
              const burst = createBurstPool(scene, 30, 0.14);
              const shadowTex = createRadialShadowTexture(0.45);

              const dohyo = new THREE.Mesh(
                new THREE.CylinderGeometry(4.1, 4.4, 0.55, 32),
                new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.72 }),
              );
              dohyo.position.y = -0.28;
              dohyo.receiveShadow = true;
              const rope = new THREE.Mesh(
                new THREE.TorusGeometry(3.85, 0.14, 10, 32),
                new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.65 }),
              );
              rope.rotation.x = Math.PI / 2;
              rope.position.y = 0.04;
              scene.add(dohyo, rope);

              const r1 = buildHeroRig3D(0x29b6f6, 0x0284c7, 'astro_bear', shadowTex, 1.15);
              const r2 = buildHeroRig3D(0xff3b30, 0xb91c1c, 'astro_bear', shadowTex, 1.15);
              scene.add(r1.root, r2.root);

              const p1 = { x: 0, z: 1.6, vx: 0, vz: 0 };
              const p2 = { x: 0, z: -1.6, vx: 0, vz: 0 };
              let s1 = 0, s2 = 0, cpuT = 0.35, done = false;
              onScoreChange(0, 0, 'First to 3');

              const resetBout = () => {
                p1.x = 0; p1.z = 1.6; p1.vx = 0; p1.vz = 0;
                p2.x = 0; p2.z = -1.6; p2.vx = 0; p2.vz = 0;
              };

              actRef.current = (p, kind) => {
                if (done) return;
                const pl = p === 1 ? p1 : p2;
                const other = p === 1 ? p2 : p1;
                const flip = p === 2 && flipTopPlayer ? -1 : 1;
                if (kind === 'left') pl.vx -= 4.2 * flip;
                else if (kind === 'right') pl.vx += 4.2 * flip;
                else {
                  const dx = other.x - pl.x, dz = other.z - pl.z, d = Math.hypot(dx, dz) || 1;
                  pl.vx += (dx / d) * 6.8;
                  pl.vz += (dz / d) * 6.8;
                  audio.playDash();
                }
              };

              return (dt, elapsed) => {
                burst.update(dt);
                if (done) return;

                if (mode === 'vs_cpu') {
                  cpuT -= dt;
                  if (cpuT <= 0) {
                    const dx = p1.x - p2.x, dz = p1.z - p2.z, d = Math.hypot(dx, dz) || 1;
                    p2.vx += (dx / d) * 5.2; p2.vz += (dz / d) * 5.2;
                    cpuT = 0.28 + Math.random() * 0.2;
                  }
                }

                for (const pl of [p1, p2]) {
                  pl.x += pl.vx * dt; pl.z += pl.vz * dt;
                  pl.vx *= Math.exp(-5.5 * dt); pl.vz *= Math.exp(-5.5 * dt);
                }

                const dx = p2.x - p1.x, dz = p2.z - p1.z, d = Math.hypot(dx, dz);
                if (d > 0.001 && d < 1.25) {
                  const nx = dx / d, nz = dz / d, ov = 1.25 - d;
                  p1.x -= nx * ov * 0.5; p1.z -= nz * ov * 0.5;
                  p2.x += nx * ov * 0.5; p2.z += nz * ov * 0.5;
                  const f1 = Math.hypot(p1.vx, p1.vz), f2 = Math.hypot(p2.vx, p2.vz);
                  p1.vx -= nx * (3.2 + f2 * 0.95); p1.vz -= nz * (3.2 + f2 * 0.95);
                  p2.vx += nx * (3.2 + f1 * 0.95); p2.vz += nz * (3.2 + f1 * 0.95);
                  audio.playHit();
                  burst.spawn((p1.x + p2.x) * 0.5, 0.7, (p1.z + p2.z) * 0.5, 0xfacc15, 8, 4.5);
                }

                animateHeroRig3D(r1, p1.x, 0, p1.z, Math.atan2(-(p2.z - p1.z), p2.x - p1.x), Math.hypot(p1.vx, p1.vz), elapsed);
                animateHeroRig3D(r2, p2.x, 0, p2.z, Math.atan2(-(p1.z - p2.z), p1.x - p2.x), Math.hypot(p2.vx, p2.vz), elapsed);

                if (Math.hypot(p1.x, p1.z) > 3.92) {
                  s2 += 1; audio.playScore(); onScoreChange(s1, s2, 'First to 3');
                  burst.spawn(p1.x, 0.5, p1.z, 0xff3b30, 14, 5);
                  if (s2 >= 3) { done = true; onGameOver(2, 'Red Wins Sumo Ring!', s1, s2); }
                  else resetBout();
                } else if (Math.hypot(p2.x, p2.z) > 3.92) {
                  s1 += 1; audio.playScore(); onScoreChange(s1, s2, 'First to 3');
                  burst.spawn(p2.x, 0.5, p2.z, 0x29b6f6, 14, 5);
                  if (s1 >= 3) { done = true; onGameOver(1, 'Blue Wins Sumo Ring!', s1, s2); }
                  else resetBout();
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
// 13. SPINNER WAR 3D — Overhead 3D Battle Top Slingshot Bowl
// ─────────────────────────────────────────────────────────────────────────────
export const SpinnerWar3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const rayRef = useRef<((cx: number, cy: number, y?: number) => { x: number; z: number } | null) | null>(null);
  const dragsRef = useRef<Map<number, { owner: 1 | 2; px: number; pz: number }>>(new Map());
  const launchRef = useRef<{ launch: (p: 1 | 2, vx: number, vz: number) => void; pos: (p: 1 | 2) => { x: number; z: number } }>({
    launch: () => {},
    pos: () => ({ x: 0, z: 0 }),
  });

  return (
    <div
      className="relative w-full h-full max-w-2xl rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#2D1808] select-none touch-none"
      onPointerDown={(e) => {
        audio.unlock();
        const pt = rayRef.current?.(e.clientX, e.clientY, 0.2);
        if (!pt) return;
        const owner: 1 | 2 = pt.z >= 0 ? 1 : mode === 'local_2p' ? 2 : 1;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        dragsRef.current.set(e.pointerId, { owner, px: pt.x, pz: pt.z });
      }}
      onPointerMove={(e) => {
        const d = dragsRef.current.get(e.pointerId);
        if (!d) return;
        const pt = rayRef.current?.(e.clientX, e.clientY, 0.2);
        if (pt) { d.px = pt.x; d.pz = pt.z; }
      }}
      onPointerUp={(e) => {
        const d = dragsRef.current.get(e.pointerId);
        if (!d) return;
        dragsRef.current.delete(e.pointerId);
        const pos = launchRef.current.pos(d.owner);
        const dx = pos.x - d.px, dz = pos.z - d.pz;
        const len = Math.hypot(dx, dz);
        if (len > 0.3) {
          const spd = Math.min(16, len * 5.2);
          launchRef.current.launch(d.owner, (dx / len) * spd, (dz / len) * spd);
        }
      }}
    >
      <TwoPlayer3DCanvas
        backgroundHex={0x2d1808}
        fogHex={0x2d1808}
        camPos={[0, 12.2, 0.6]}
        lookAt={[0, 0, 0]}
        fov={44}
        shadowBounds={6}
        deps={[roundKey, mode]}
        setup={({ scene, raycastFloor }) => {
          rayRef.current = raycastFloor;
          const burst = createBurstPool(scene, 34, 0.14);

          const bowl = new THREE.Mesh(
            new THREE.CylinderGeometry(4.4, 3.8, 0.4, 36),
            new THREE.MeshStandardMaterial({ color: 0xfed7aa, roughness: 0.4 }),
          );
          bowl.position.y = -0.2;
          bowl.receiveShadow = true;
          const rim = new THREE.Mesh(
            new THREE.TorusGeometry(4.35, 0.18, 10, 36),
            new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.3 }),
          );
          rim.rotation.x = Math.PI / 2;
          scene.add(bowl, rim);

          const makeTop = (col: number) => {
            const g = new THREE.Group();
            const disc = new THREE.Mesh(
              new THREE.CylinderGeometry(0.66, 0.34, 0.34, 16),
              new THREE.MeshStandardMaterial({ color: col, roughness: 0.25, metalness: 0.35 }),
            );
            disc.position.y = 0.22;
            disc.castShadow = true;
            const ring = new THREE.Mesh(
              new THREE.CylinderGeometry(0.7, 0.7, 0.08, 6),
              new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.7, roughness: 0.2 }),
            );
            ring.position.y = 0.24;
            g.add(disc, ring);
            scene.add(g);
            return g;
          };
          const m1 = makeTop(0x29b6f6);
          const m2 = makeTop(0xff3b30);

          const sp1 = { x: 0, z: 2.1, vx: 0, vz: 0 };
          const sp2 = { x: 0, z: -2.1, vx: 0, vz: 0 };
          let s1 = 0, s2 = 0, cpuT = 0.75, done = false;
          onScoreChange(0, 0, 'First to 3');

          const reset = () => {
            sp1.x = 0; sp1.z = 2.1; sp1.vx = 0; sp1.vz = 0;
            sp2.x = 0; sp2.z = -2.1; sp2.vx = 0; sp2.vz = 0;
          };

          launchRef.current = {
            pos: (p) => (p === 1 ? { x: sp1.x, z: sp1.z } : { x: sp2.x, z: sp2.z }),
            launch: (p, vx, vz) => {
              const s = p === 1 ? sp1 : sp2;
              s.vx += vx; s.vz += vz;
              audio.playDash();
            },
          };

          return (dt) => {
            burst.update(dt);
            if (done) return;

            if (mode === 'vs_cpu') {
              cpuT -= dt;
              if (cpuT <= 0) {
                const dx = sp1.x - sp2.x, dz = sp1.z - sp2.z, d = Math.hypot(dx, dz) || 1;
                sp2.vx += (dx / d) * 8.5; sp2.vz += (dz / d) * 8.5;
                cpuT = 0.7 + Math.random() * 0.4;
              }
            }

            for (const [idx, s] of [sp1, sp2].entries()) {
              // Subtle bowl center gravity
              s.vx += -s.x * 1.4 * dt;
              s.vz += -s.z * 1.4 * dt;
              s.x += s.vx * dt; s.z += s.vz * dt;
              s.vx *= Math.exp(-1.35 * dt); s.vz *= Math.exp(-1.35 * dt);
              const mesh = idx === 0 ? m1 : m2;
              mesh.position.set(s.x, 0, s.z);
              mesh.rotation.y += dt * (12 + Math.hypot(s.vx, s.vz) * 1.5);
            }

            const dx = sp2.x - sp1.x, dz = sp2.z - sp1.z, d = Math.hypot(dx, dz);
            if (d > 0.001 && d < 1.38) {
              const nx = dx / d, nz = dz / d, ov = 1.38 - d;
              sp1.x -= nx * ov * 0.5; sp1.z -= nz * ov * 0.5;
              sp2.x += nx * ov * 0.5; sp2.z += nz * ov * 0.5;
              const v1 = Math.hypot(sp1.vx, sp1.vz), v2 = Math.hypot(sp2.vx, sp2.vz);
              sp1.vx -= nx * (4.8 + v2 * 1.05); sp1.vz -= nz * (4.8 + v2 * 1.05);
              sp2.vx += nx * (4.8 + v1 * 1.05); sp2.vz += nz * (4.8 + v1 * 1.05);
              audio.playHit();
              burst.spawn((sp1.x + sp2.x) * 0.5, 0.35, (sp1.z + sp2.z) * 0.5, 0xfacc15, 12, 5.5);
            }

            if (Math.hypot(sp1.x, sp1.z) > 4.35) {
              s2 += 1; audio.playScore(); onScoreChange(s1, s2, 'First to 3');
              burst.spawn(sp1.x, 0.3, sp1.z, 0xff3b30, 16, 6);
              if (s2 >= 3) { done = true; onGameOver(2, 'Red Wins Spinner War!', s1, s2); }
              else reset();
            } else if (Math.hypot(sp2.x, sp2.z) > 4.35) {
              s1 += 1; audio.playScore(); onScoreChange(s1, s2, 'First to 3');
              burst.spawn(sp2.x, 0.3, sp2.z, 0x29b6f6, 16, 6);
              if (s1 >= 3) { done = true; onGameOver(1, 'Blue Wins Spinner War!', s1, s2); }
              else reset();
            }
          };
        }}
      />
      <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-zinc-950/80 text-[10px] font-display font-bold text-amber-200">
        DRAG & RELEASE TO LAUNCH YOUR SPINNER!
      </div>
      {flipTopPlayer && mode === 'local_2p' && (
        <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 rotate-180 px-3 py-1 rounded-full bg-zinc-950/80 text-[10px] font-display font-bold text-rose-200">
          DRAG & RELEASE RED SPINNER!
        </div>
      )}
    </div>
  );
};
