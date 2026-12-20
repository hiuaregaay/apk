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
// 1. PING PONG 3D — Direct-touch overhead tournament table tennis
// ─────────────────────────────────────────────────────────────────────────────
export const PingPong3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const [banner, setBanner] = useState('FIRST TO 7!');
  const rayRef = useRef<((cx: number, cy: number, y?: number) => { x: number; z: number } | null) | null>(null);
  const targetRef = useRef<{ p1x: number; p1z: number; p2x: number; p2z: number }>({
    p1x: 0,
    p1z: 4.1,
    p2x: 0,
    p2z: -4.1,
  });
  const touchesRef = useRef<Map<number, 1 | 2>>(new Map());

  const handlePointer = (e: React.PointerEvent, down?: boolean) => {
    const pt = rayRef.current?.(e.clientX, e.clientY, 0.15);
    if (!pt) return;
    let owner = touchesRef.current.get(e.pointerId);
    if (down && !owner) {
      owner = pt.z >= 0 ? 1 : 2;
      touchesRef.current.set(e.pointerId, owner);
    }
    if (!owner) owner = pt.z >= 0 ? 1 : 2;
    if (owner === 1) {
      targetRef.current.p1x = THREE.MathUtils.clamp(pt.x, -2.9, 2.9);
      targetRef.current.p1z = THREE.MathUtils.clamp(pt.z, 1.0, 4.9);
    } else if (mode === 'local_2p') {
      targetRef.current.p2x = THREE.MathUtils.clamp(pt.x, -2.9, 2.9);
      targetRef.current.p2z = THREE.MathUtils.clamp(pt.z, -4.9, -1.0);
    }
  };

  return (
    <div
      className="relative w-full h-full max-w-2xl rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#0B1726] select-none touch-none"
      onPointerDown={(e) => {
        audio.unlock();
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        handlePointer(e, true);
      }}
      onPointerMove={(e) => {
        if (touchesRef.current.has(e.pointerId)) handlePointer(e, false);
      }}
      onPointerUp={(e) => touchesRef.current.delete(e.pointerId)}
      onPointerCancel={(e) => touchesRef.current.delete(e.pointerId)}
    >
      <TwoPlayer3DCanvas
        backgroundHex={0x0b1726}
        fogHex={0x0b1726}
        camPos={[0, 12.8, 0.6]}
        lookAt={[0, 0, 0]}
        fov={44}
        shadowBounds={8}
        deps={[roundKey, mode]}
        setup={({ scene, raycastFloor }) => {
          rayRef.current = raycastFloor;
          const burst = createBurstPool(scene, 30, 0.14);

          const tableTex = createArenaFloorTex3D('#059669', '#047857', 'rgba(255,255,255,0.12)', 6);
          const table = new THREE.Mesh(
            new THREE.BoxGeometry(7.2, 0.4, 11.2),
            new THREE.MeshStandardMaterial({ map: tableTex, roughness: 0.42, metalness: 0.08 }),
          );
          table.position.y = -0.2;
          table.receiveShadow = true;
          scene.add(table);

          const frameMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
          const edgeL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 11.35), frameMat);
          edgeL.position.set(-3.65, -0.18, 0);
          const edgeR = edgeL.clone();
          edgeR.position.x = 3.65;
          const centerLine = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 11.1), frameMat);
          centerLine.position.y = 0.01;
          const net = new THREE.Mesh(
            new THREE.BoxGeometry(7.5, 0.42, 0.12),
            new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5, transparent: true, opacity: 0.85 }),
          );
          net.position.y = 0.21;
          net.castShadow = true;
          scene.add(edgeL, edgeR, centerLine, net);

          const makePaddle = (col: number) => {
            const g = new THREE.Group();
            const disc = new THREE.Mesh(
              new THREE.CylinderGeometry(0.68, 0.68, 0.14, 20),
              new THREE.MeshStandardMaterial({ color: col, roughness: 0.3, metalness: 0.15 }),
            );
            disc.castShadow = true;
            const ring = new THREE.Mesh(
              new THREE.TorusGeometry(0.68, 0.055, 8, 24),
              new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 }),
            );
            ring.rotation.x = Math.PI / 2;
            const handle = new THREE.Mesh(
              new THREE.BoxGeometry(0.22, 0.12, 0.55),
              new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.6 }),
            );
            handle.position.z = col === 0x29b6f6 ? 0.78 : -0.78;
            g.add(disc, ring, handle);
            scene.add(g);
            return g;
          };
          const p1Mesh = makePaddle(0x29b6f6);
          const p2Mesh = makePaddle(0xff3b30);

          const ball = new THREE.Mesh(
            new THREE.SphereGeometry(0.24, 16, 14),
            new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xd97706, emissiveIntensity: 0.35, roughness: 0.2 }),
          );
          ball.castShadow = true;
          scene.add(ball);

          let p1x = 0, p1z = 4.1, p2x = 0, p2z = -4.1;
          let prev1x = 0, prev2x = 0;
          let bx = 0, bz = 0, by = 0.32;
          let bvx = 2.8, bvz = 7.2;
          let s1 = 0, s2 = 0;
          let pause = 0.65;
          let done = false;
          onScoreChange(0, 0, 'First to 7');

          const resetServe = (dir: number) => {
            bx = 0;
            bz = 0;
            bvx = (Math.random() - 0.5) * 4.5;
            bvz = dir * 7.2;
            pause = 0.55;
          };

          return (dt, elapsed) => {
            burst.update(dt);
            if (done) return;

            const t = targetRef.current;
            prev1x = p1x;
            prev2x = p2x;
            p1x = THREE.MathUtils.lerp(p1x, t.p1x, Math.min(1, dt * 18));
            p1z = THREE.MathUtils.lerp(p1z, t.p1z, Math.min(1, dt * 18));

            if (mode === 'vs_cpu') {
              const aimX = bvz < 0 ? bx + bvx * 0.16 : Math.sin(elapsed * 1.4) * 1.1;
              p2x = THREE.MathUtils.damp(p2x, THREE.MathUtils.clamp(aimX, -2.85, 2.85), 9.5, dt);
              p2z = THREE.MathUtils.damp(p2z, bvz < 0 && bz < -1.5 ? -3.4 : -4.2, 6, dt);
            } else {
              p2x = THREE.MathUtils.lerp(p2x, t.p2x, Math.min(1, dt * 18));
              p2z = THREE.MathUtils.lerp(p2z, t.p2z, Math.min(1, dt * 18));
            }

            p1Mesh.position.set(p1x, 0.16, p1z);
            p2Mesh.position.set(p2x, 0.16, p2z);
            p1Mesh.rotation.z = THREE.MathUtils.clamp((prev1x - p1x) * 0.8, -0.35, 0.35);
            p2Mesh.rotation.z = THREE.MathUtils.clamp((prev2x - p2x) * 0.8, -0.35, 0.35);

            if (pause > 0) {
              pause -= dt;
              if (pause <= 0) setBanner('');
              ball.position.set(bx, 0.32 + Math.abs(Math.sin(elapsed * 6)) * 0.25, bz);
              return;
            }

            bx += bvx * dt;
            bz += bvz * dt;
            by = 0.26 + Math.abs(Math.cos((bz / 5.4) * Math.PI)) * 0.62;

            if (bx < -3.35) { bx = -3.35; bvx = Math.abs(bvx); audio.playBounce(); }
            if (bx > 3.35) { bx = 3.35; bvx = -Math.abs(bvx); audio.playBounce(); }

            // Paddle collisions
            if (bvz > 0 && Math.hypot(bx - p1x, bz - p1z) < 0.92) {
              const spin = (p1x - prev1x) / Math.max(0.01, dt);
              bvx = THREE.MathUtils.clamp((bx - p1x) * 7.5 + spin * 0.28, -9.5, 9.5);
              bvz = -Math.min(14.8, Math.abs(bvz) * 1.06 + 0.55);
              bz = p1z - 0.93;
              audio.playBounce();
              burst.spawn(bx, 0.35, bz, 0x29b6f6, 8, 4.2);
            } else if (bvz < 0 && Math.hypot(bx - p2x, bz - p2z) < 0.92) {
              const spin = (p2x - prev2x) / Math.max(0.01, dt);
              bvx = THREE.MathUtils.clamp((bx - p2x) * 7.5 + spin * 0.28, -9.5, 9.5);
              bvz = Math.min(14.8, Math.abs(bvz) * 1.06 + 0.55);
              bz = p2z + 0.93;
              audio.playBounce();
              burst.spawn(bx, 0.35, bz, 0xff3b30, 8, 4.2);
            }

            if (bz > 5.85) {
              s2 += 1;
              audio.playScore();
              onScoreChange(s1, s2, 'First to 7');
              burst.spawn(bx, 0.4, 5.4, 0xff3b30, 14, 6);
              if (s2 >= 7) {
                done = true;
                onGameOver(2, mode === 'vs_cpu' ? 'CPU Wins Ping Pong!' : 'Red Wins Ping Pong!', s1, s2);
              } else {
                setBanner('RED POINT!');
                resetServe(-1);
              }
            } else if (bz < -5.85) {
              s1 += 1;
              audio.playScore();
              onScoreChange(s1, s2, 'First to 7');
              burst.spawn(bx, 0.4, -5.4, 0x29b6f6, 14, 6);
              if (s1 >= 7) {
                done = true;
                onGameOver(1, 'Blue Wins Ping Pong!', s1, s2);
              } else {
                setBanner('BLUE POINT!');
                resetServe(1);
              }
            }

            ball.position.set(bx, by, bz);
          };
        }}
      />

      {banner && (
        <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 flex justify-center">
          <span className="px-4 py-1.5 rounded-full bg-zinc-950/85 border-2 border-amber-400 font-display font-bold text-amber-300 text-sm tracking-wider shadow">
            {banner}
          </span>
        </div>
      )}
      <div className={`pointer-events-none absolute top-2 left-3 text-[10px] font-display font-bold text-rose-300 ${flipTopPlayer && mode === 'local_2p' ? 'rotate-180' : ''}`}>
        {mode === 'vs_cpu' ? 'CPU PADDLE' : 'DRAG RED SIDE'}
      </div>
      <div className="pointer-events-none absolute bottom-2 right-3 text-[10px] font-display font-bold text-sky-300">
        DRAG BLUE SIDE
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 2. POOL DUEL 3D — Tabletop Billiards with Slingshot Cue Aim
// ─────────────────────────────────────────────────────────────────────────────
export const PoolDuel3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const [hud, setHud] = useState<{ turn: 1 | 2; s1: number; s2: number; msg: string }>({
    turn: 1,
    s1: 0,
    s2: 0,
    msg: 'BLUE BREAK!',
  });
  const rayRef = useRef<((cx: number, cy: number, y?: number) => { x: number; z: number } | null) | null>(null);
  const cueStateRef = useRef<{
    dragging: boolean;
    pullX: number;
    pullZ: number;
    shoot: (vx: number, vz: number) => void;
    canShoot: () => boolean;
    getCuePos: () => { x: number; z: number };
    turn: () => 1 | 2;
  }>({
    dragging: false,
    pullX: 0,
    pullZ: 0,
    shoot: () => {},
    canShoot: () => false,
    getCuePos: () => ({ x: 0, z: 2.5 }),
    turn: () => 1,
  });

  return (
    <div
      className="relative w-full h-full max-w-2xl rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#0B1F1B] select-none touch-none"
      onPointerDown={(e) => {
        audio.unlock();
        if (!cueStateRef.current.canShoot()) return;
        if (mode === 'vs_cpu' && cueStateRef.current.turn() === 2) return;
        const pt = rayRef.current?.(e.clientX, e.clientY, 0.2);
        if (!pt) return;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        cueStateRef.current.dragging = true;
        cueStateRef.current.pullX = pt.x;
        cueStateRef.current.pullZ = pt.z;
      }}
      onPointerMove={(e) => {
        if (!cueStateRef.current.dragging) return;
        const pt = rayRef.current?.(e.clientX, e.clientY, 0.2);
        if (pt) {
          cueStateRef.current.pullX = pt.x;
          cueStateRef.current.pullZ = pt.z;
        }
      }}
      onPointerUp={() => {
        if (!cueStateRef.current.dragging) return;
        cueStateRef.current.dragging = false;
        const cue = cueStateRef.current.getCuePos();
        const dx = cue.x - cueStateRef.current.pullX;
        const dz = cue.z - cueStateRef.current.pullZ;
        const len = Math.hypot(dx, dz);
        if (len > 0.35) {
          const pwr = Math.min(18, len * 6.5);
          cueStateRef.current.shoot((dx / len) * pwr, (dz / len) * pwr);
        }
      }}
    >
      <TwoPlayer3DCanvas
        backgroundHex={0x0b1f1b}
        fogHex={0x0b1f1b}
        camPos={[0, 14.2, 0.5]}
        lookAt={[0, 0, 0]}
        fov={44}
        shadowBounds={8}
        deps={[roundKey, mode]}
        setup={({ scene, raycastFloor }) => {
          rayRef.current = raycastFloor;
          const burst = createBurstPool(scene, 32, 0.14);

          const W = 6.2, H = 10.6;
          const feltTex = createArenaFloorTex3D('#059669', '#047857', 'rgba(255,255,255,0.06)', 8);
          const felt = new THREE.Mesh(
            new THREE.BoxGeometry(W, 0.3, H),
            new THREE.MeshStandardMaterial({ map: feltTex, roughness: 0.65 }),
          );
          felt.position.y = -0.15;
          felt.receiveShadow = true;
          scene.add(felt);

          const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.48, metalness: 0.1 });
          for (const sx of [-1, 1]) {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.55, H + 0.9), woodMat);
            rail.position.set(sx * (W / 2 + 0.22), 0.12, 0);
            rail.castShadow = true;
            scene.add(rail);
          }
          for (const sz of [-1, 1]) {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(W + 0.9, 0.55, 0.45), woodMat);
            rail.position.set(0, 0.12, sz * (H / 2 + 0.22));
            rail.castShadow = true;
            scene.add(rail);
          }

          const pockets: [number, number][] = [
            [-W / 2 + 0.18, -H / 2 + 0.18],
            [W / 2 - 0.18, -H / 2 + 0.18],
            [-W / 2 + 0.15, 0],
            [W / 2 - 0.15, 0],
            [-W / 2 + 0.18, H / 2 - 0.18],
            [W / 2 - 0.18, H / 2 - 0.18],
          ];
          const pocketMat = new THREE.MeshBasicMaterial({ color: 0x050811 });
          const pocketGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.04, 18);
          for (const [px, pz] of pockets) {
            const pm = new THREE.Mesh(pocketGeo, pocketMat);
            pm.position.set(px, 0.01, pz);
            scene.add(pm);
          }

          interface PoolBall {
            id: number; // 0 cue, 1..4 blue, 5..8 red, 9 eight-ball
            x: number;
            z: number;
            vx: number;
            vz: number;
            alive: boolean;
            mesh: THREE.Mesh;
          }
          const ballGeo = new THREE.SphereGeometry(0.27, 16, 14);
          const balls: PoolBall[] = [];
          const spawnBall = (id: number, x: number, z: number, color: number) => {
            const mesh = new THREE.Mesh(
              ballGeo,
              new THREE.MeshStandardMaterial({ color, roughness: 0.18, metalness: 0.12 }),
            );
            mesh.castShadow = true;
            mesh.position.set(x, 0.27, z);
            scene.add(mesh);
            balls.push({ id, x, z, vx: 0, vz: 0, alive: true, mesh });
          };

          spawnBall(0, 0, 2.7, 0xf8fafc);
          const rackColors = [1, 5, 2, 9, 6, 3, 7, 4, 8];
          let idx = 0;
          for (let row = 0; row < 4; row++) {
            for (let c = 0; c <= row && idx < rackColors.length; c++) {
              const bx = (c - row * 0.5) * 0.58;
              const bz = -1.6 - row * 0.52;
              const id = rackColors[idx++];
              const col = id === 9 ? 0x111827 : id <= 4 ? 0x29b6f6 : 0xff3b30;
              spawnBall(id, bx, bz, col);
            }
          }

          const aimLine = new THREE.Mesh(
            new THREE.BoxGeometry(0.08, 0.02, 1),
            new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.85 }),
          );
          aimLine.visible = false;
          scene.add(aimLine);

          const cueStick = new THREE.Mesh(
            new THREE.CylinderGeometry(0.05, 0.08, 3.6, 10),
            new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.4 }),
          );
          cueStick.rotation.x = Math.PI / 2;
          cueStick.visible = false;
          scene.add(cueStick);

          let turn: 1 | 2 = 1;
          let moving = false;
          let cpuWait = 0.7;
          let scoredOwn = false;
          let scratched = false;
          let done = false;
          onScoreChange(0, 0, 'Sink all 4 balls, then 8-Ball');

          cueStateRef.current = {
            dragging: false,
            pullX: 0,
            pullZ: 0,
            canShoot: () => !moving && !done,
            getCuePos: () => ({ x: balls[0].x, z: balls[0].z }),
            turn: () => turn,
            shoot: (vx, vz) => {
              balls[0].vx = vx;
              balls[0].vz = vz;
              moving = true;
              scoredOwn = false;
              scratched = false;
              audio.playBounce();
            },
          };

          const updateScores = () => {
            const s1 = balls.filter((b) => b.id >= 1 && b.id <= 4 && !b.alive).length;
            const s2 = balls.filter((b) => b.id >= 5 && b.id <= 8 && !b.alive).length;
            onScoreChange(s1, s2, 'Sink 8-Ball to win');
            setHud({
              turn,
              s1,
              s2,
              msg: turn === 1 ? 'BLUE SHOT' : mode === 'vs_cpu' ? 'CPU AIMING...' : 'RED SHOT',
            });
            return { s1, s2 };
          };

          return (dt) => {
            burst.update(dt);
            if (done) return;

            const cue = balls[0];

            // Aim preview when idle
            if (!moving && cueStateRef.current.dragging) {
              const dx = cue.x - cueStateRef.current.pullX;
              const dz = cue.z - cueStateRef.current.pullZ;
              const len = Math.hypot(dx, dz);
              if (len > 0.25) {
                const ang = Math.atan2(dx, dz);
                const guideLen = Math.min(4.2, len * 1.4);
                aimLine.visible = true;
                aimLine.scale.z = guideLen;
                aimLine.position.set(cue.x + Math.sin(ang) * (guideLen * 0.5), 0.04, cue.z + Math.cos(ang) * (guideLen * 0.5));
                aimLine.rotation.y = ang;
                cueStick.visible = true;
                const pullBack = Math.min(2.2, len * 0.65);
                cueStick.position.set(cue.x - Math.sin(ang) * (2.2 + pullBack), 0.35, cue.z - Math.cos(ang) * (2.2 + pullBack));
                cueStick.rotation.y = ang;
              }
            } else {
              aimLine.visible = false;
              cueStick.visible = false;
            }

            if (!moving && mode === 'vs_cpu' && turn === 2) {
              cpuWait -= dt;
              if (cpuWait <= 0) {
                const targets = balls.filter((b) => b.alive && b.id >= 5 && b.id <= 8);
                const pick = targets[0] ?? balls.find((b) => b.alive && b.id === 9) ?? balls[1];
                if (pick) {
                  const dx = pick.x - cue.x;
                  const dz = pick.z - cue.z;
                  const d = Math.hypot(dx, dz) || 1;
                  cueStateRef.current.shoot((dx / d) * 14, (dz / d) * 14);
                }
                cpuWait = 0.85;
              }
            }

            if (!moving) return;

            let anyMoving = false;
            const R = 0.27;
            for (const b of balls) {
              if (!b.alive) continue;
              b.x += b.vx * dt;
              b.z += b.vz * dt;
              const damp = Math.exp(-1.55 * dt);
              b.vx *= damp;
              b.vz *= damp;
              if (Math.hypot(b.vx, b.vz) < 0.08) {
                b.vx = 0;
                b.vz = 0;
              } else {
                anyMoving = true;
              }

              if (b.x < -W / 2 + R) { b.x = -W / 2 + R; b.vx = Math.abs(b.vx) * 0.85; }
              if (b.x > W / 2 - R) { b.x = W / 2 - R; b.vx = -Math.abs(b.vx) * 0.85; }
              if (b.z < -H / 2 + R) { b.z = -H / 2 + R; b.vz = Math.abs(b.vz) * 0.85; }
              if (b.z > H / 2 - R) { b.z = H / 2 - R; b.vz = -Math.abs(b.vz) * 0.85; }

              for (const [px, pz] of pockets) {
                if (Math.hypot(b.x - px, b.z - pz) < 0.5) {
                  if (b.id === 0) {
                    scratched = true;
                    b.vx = 0;
                    b.vz = 0;
                    b.x = 0;
                    b.z = 2.6;
                    burst.spawn(px, 0.3, pz, 0xf8fafc, 10, 4);
                  } else if (b.id === 9) {
                    b.alive = false;
                    b.mesh.visible = false;
                    const ownRemaining = balls.some((o) => o.alive && (turn === 1 ? o.id <= 4 && o.id >= 1 : o.id >= 5 && o.id <= 8));
                    const { s1, s2 } = updateScores();
                    done = true;
                    const winP: 1 | 2 = ownRemaining ? (turn === 1 ? 2 : 1) : turn;
                    audio.playScore();
                    onGameOver(
                      winP,
                      ownRemaining ? 'Early 8-Ball Foul!' : winP === 1 ? 'Blue Sinks 8-Ball!' : 'Red Sinks 8-Ball!',
                      s1,
                      s2,
                    );
                    return;
                  } else {
                    b.alive = false;
                    b.mesh.visible = false;
                    if ((turn === 1 && b.id <= 4) || (turn === 2 && b.id >= 5)) scoredOwn = true;
                    audio.playScore();
                    burst.spawn(px, 0.3, pz, b.id <= 4 ? 0x29b6f6 : 0xff3b30, 14, 5);
                  }
                }
              }
            }

            // Ball-to-ball elastic collisions
            for (let i = 0; i < balls.length; i++) {
              const a = balls[i];
              if (!a.alive) continue;
              for (let j = i + 1; j < balls.length; j++) {
                const b = balls[j];
                if (!b.alive) continue;
                const dx = b.x - a.x;
                const dz = b.z - a.z;
                const dist = Math.hypot(dx, dz);
                if (dist > 0.001 && dist < R * 2) {
                  const nx = dx / dist;
                  const nz = dz / dist;
                  const ov = R * 2 - dist;
                  a.x -= nx * ov * 0.5;
                  a.z -= nz * ov * 0.5;
                  b.x += nx * ov * 0.5;
                  b.z += nz * ov * 0.5;
                  const dvx = a.vx - b.vx;
                  const dvz = a.vz - b.vz;
                  const rel = dvx * nx + dvz * nz;
                  if (rel > 0) {
                    a.vx -= rel * nx * 0.96;
                    a.vz -= rel * nz * 0.96;
                    b.vx += rel * nx * 0.96;
                    b.vz += rel * nz * 0.96;
                    if (rel > 1.2) audio.playBounce();
                  }
                }
              }
              a.mesh.position.set(a.x, R, a.z);
            }

            if (!anyMoving) {
              moving = false;
              if (!scoredOwn || scratched) turn = turn === 1 ? 2 : 1;
              cpuWait = 0.75;
              updateScores();
            }
          };
        }}
      />

      <DualPromptOverlay mode={mode} flipTopPlayer={flipTopPlayer} text={hud.msg} variant="status" />
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 3. MINI GOLF 3D — Overhead 3-Hole Bumper Putt Course
// ─────────────────────────────────────────────────────────────────────────────
export const MiniGolf3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const [banner, setBanner] = useState('DRAG BALL TO PUTT!');
  const rayRef = useRef<((cx: number, cy: number, y?: number) => { x: number; z: number } | null) | null>(null);
  const dragsRef = useRef<Map<number, { owner: 1 | 2; pullX: number; pullZ: number }>>(new Map());
  const actionsRef = useRef<{
    shoot: (p: 1 | 2, vx: number, vz: number) => void;
    getPos: (p: 1 | 2) => { x: number; z: number; moving: boolean };
  }>({
    shoot: () => {},
    getPos: () => ({ x: 0, z: 4, moving: false }),
  });

  return (
    <div
      className="relative w-full h-full max-w-2xl rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#0B2219] select-none touch-none"
      onPointerDown={(e) => {
        audio.unlock();
        const pt = rayRef.current?.(e.clientX, e.clientY, 0.2);
        if (!pt) return;
        const owner: 1 | 2 = pt.z >= 0 ? 1 : mode === 'local_2p' ? 2 : 1;
        if (actionsRef.current.getPos(owner).moving) return;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        dragsRef.current.set(e.pointerId, { owner, pullX: pt.x, pullZ: pt.z });
      }}
      onPointerMove={(e) => {
        const d = dragsRef.current.get(e.pointerId);
        if (!d) return;
        const pt = rayRef.current?.(e.clientX, e.clientY, 0.2);
        if (pt) {
          d.pullX = pt.x;
          d.pullZ = pt.z;
        }
      }}
      onPointerUp={(e) => {
        const d = dragsRef.current.get(e.pointerId);
        if (!d) return;
        dragsRef.current.delete(e.pointerId);
        const pos = actionsRef.current.getPos(d.owner);
        const dx = pos.x - d.pullX;
        const dz = pos.z - d.pullZ;
        const len = Math.hypot(dx, dz);
        if (len > 0.25) {
          const pwr = Math.min(16, len * 6);
          actionsRef.current.shoot(d.owner, (dx / len) * pwr, (dz / len) * pwr);
        }
      }}
    >
      <TwoPlayer3DCanvas
        backgroundHex={0x0b2219}
        fogHex={0x0b2219}
        camPos={[0, 14.5, 0.6]}
        lookAt={[0, 0, 0]}
        fov={44}
        shadowBounds={8}
        deps={[roundKey, mode]}
        setup={({ scene, raycastFloor }) => {
          rayRef.current = raycastFloor;
          const burst = createBurstPool(scene, 30, 0.14);

          const turfTex = createArenaFloorTex3D('#22c55e', '#16a34a', 'rgba(255,255,255,0.08)', 8);
          const turf = new THREE.Mesh(
            new THREE.BoxGeometry(6.6, 0.3, 11.2),
            new THREE.MeshStandardMaterial({ map: turfTex, roughness: 0.7 }),
          );
          turf.position.y = -0.15;
          turf.receiveShadow = true;
          scene.add(turf);

          const woodMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.45 });
          for (const sx of [-1, 1]) {
            const w = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.45, 11.4), woodMat);
            w.position.set(sx * 3.45, 0.12, 0);
            w.castShadow = true;
            scene.add(w);
          }
          for (const sz of [-1, 1]) {
            const w = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.45, 0.35), woodMat);
            w.position.set(0, 0.12, sz * 5.75);
            w.castShadow = true;
            scene.add(w);
          }

          // Hole cup & yellow flag in center
          const cup = new THREE.Mesh(
            new THREE.CylinderGeometry(0.45, 0.45, 0.03, 20),
            new THREE.MeshBasicMaterial({ color: 0x090d16 }),
          );
          cup.position.set(0, 0.02, 0);
          scene.add(cup);
          const pole = new THREE.Mesh(
            new THREE.CylinderGeometry(0.04, 0.04, 1.5, 8),
            new THREE.MeshStandardMaterial({ color: 0xf8fafc }),
          );
          pole.position.set(0, 0.75, 0);
          const flag = new THREE.Mesh(
            new THREE.BoxGeometry(0.55, 0.32, 0.06),
            new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.3 }),
          );
          flag.position.set(0.28, 1.32, 0);
          scene.add(pole, flag);

          const bumpers: { x: number; z: number; r: number; mesh: THREE.Mesh }[] = [];
          const bGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.38, 16);
          const bMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25 });
          for (const [bx, bz] of [[-1.6, -2.1], [1.6, 2.1], [-1.7, 2.0], [1.7, -2.0]] as [number, number][]) {
            const m = new THREE.Mesh(bGeo, bMat);
            m.position.set(bx, 0.19, bz);
            m.castShadow = true;
            scene.add(m);
            bumpers.push({ x: bx, z: bz, r: 0.48, mesh: m });
          }

          const makeBall = (col: number, z: number) => {
            const m = new THREE.Mesh(
              new THREE.SphereGeometry(0.24, 16, 12),
              new THREE.MeshStandardMaterial({ color: col, roughness: 0.2 }),
            );
            m.castShadow = true;
            m.position.set(0, 0.24, z);
            scene.add(m);
            return m;
          };
          const b1Mesh = makeBall(0x29b6f6, 4.4);
          const b2Mesh = makeBall(0xff3b30, -4.4);

          const balls = [
            { x: -1.1, z: 4.5, vx: 0, vz: 0, mesh: b1Mesh },
            { x: 1.1, z: -4.5, vx: 0, vz: 0, mesh: b2Mesh },
          ];
          let s1 = 0, s2 = 0, holeIdx = 0;
          let cpuTimer = 1.0;
          let done = false;
          onScoreChange(0, 0, 'First to 3 Holes');

          const resetHole = (idx: number) => {
            holeIdx = idx;
            const cupX = idx === 0 ? 0 : idx === 1 ? -1.4 : 1.4;
            cup.position.x = cupX;
            pole.position.x = cupX;
            flag.position.x = cupX + 0.28;
            balls[0].x = -1.2; balls[0].z = 4.4; balls[0].vx = 0; balls[0].vz = 0;
            balls[1].x = 1.2; balls[1].z = -4.4; balls[1].vx = 0; balls[1].vz = 0;
          };

          actionsRef.current = {
            shoot: (p, vx, vz) => {
              const b = balls[p - 1];
              b.vx = vx;
              b.vz = vz;
              audio.playBounce();
            },
            getPos: (p) => {
              const b = balls[p - 1];
              return { x: b.x, z: b.z, moving: Math.hypot(b.vx, b.vz) > 0.25 };
            },
          };

          return (dt) => {
            burst.update(dt);
            if (done) return;

            if (mode === 'vs_cpu' && Math.hypot(balls[1].vx, balls[1].vz) < 0.15) {
              cpuTimer -= dt;
              if (cpuTimer <= 0) {
                const dx = cup.position.x - balls[1].x + (Math.random() - 0.5) * 0.65;
                const dz = cup.position.z - balls[1].z;
                const d = Math.hypot(dx, dz) || 1;
                const spd = Math.min(13, d * 2.1);
                balls[1].vx = (dx / d) * spd;
                balls[1].vz = (dz / d) * spd;
                cpuTimer = 1.15;
                audio.playBounce();
              }
            }

            for (let i = 0; i < 2; i++) {
              const b = balls[i];
              b.x += b.vx * dt;
              b.z += b.vz * dt;
              const damp = Math.exp(-1.75 * dt);
              b.vx *= damp;
              b.vz *= damp;
              if (Math.hypot(b.vx, b.vz) < 0.08) { b.vx = 0; b.vz = 0; }

              if (b.x < -3.05) { b.x = -3.05; b.vx = Math.abs(b.vx) * 0.85; }
              if (b.x > 3.05) { b.x = 3.05; b.vx = -Math.abs(b.vx) * 0.85; }
              if (b.z < -5.3) { b.z = -5.3; b.vz = Math.abs(b.vz) * 0.85; }
              if (b.z > 5.3) { b.z = 5.3; b.vz = -Math.abs(b.vz) * 0.85; }

              for (const bmp of bumpers) {
                const dx = b.x - bmp.x;
                const dz = b.z - bmp.z;
                const d = Math.hypot(dx, dz);
                if (d > 0.001 && d < bmp.r + 0.24) {
                  const nx = dx / d;
                  const nz = dz / d;
                  b.x = bmp.x + nx * (bmp.r + 0.25);
                  b.z = bmp.z + nz * (bmp.r + 0.25);
                  const spd = Math.max(5.5, Math.hypot(b.vx, b.vz) * 1.15);
                  b.vx = nx * spd;
                  b.vz = nz * spd;
                  audio.playBounce();
                  burst.spawn(b.x, 0.3, b.z, 0xfacc15, 6, 3.5);
                }
              }

              if (Math.hypot(b.x - cup.position.x, b.z - cup.position.z) < 0.48) {
                if (i === 0) s1 += 1;
                else s2 += 1;
                audio.playScore();
                burst.spawn(cup.position.x, 0.3, cup.position.z, i === 0 ? 0x29b6f6 : 0xff3b30, 16, 6);
                onScoreChange(s1, s2, 'First to 3 Holes');
                if (s1 >= 3 || s2 >= 3) {
                  done = true;
                  onGameOver(s1 >= 3 ? 1 : 2, s1 >= 3 ? 'Blue Sinks 3 Holes!' : 'Red Sinks 3 Holes!', s1, s2);
                  return;
                }
                setBanner(i === 0 ? 'BLUE SUNK HOLE!' : 'RED SUNK HOLE!');
                resetHole((holeIdx + 1) % 3);
              }
              b.mesh.position.set(b.x, 0.24, b.z);
            }

            // Ball vs ball knock
            const dx = balls[1].x - balls[0].x;
            const dz = balls[1].z - balls[0].z;
            const dd = Math.hypot(dx, dz);
            if (dd > 0.001 && dd < 0.48) {
              const nx = dx / dd, nz = dz / dd;
              balls[0].x -= nx * 0.1; balls[0].z -= nz * 0.1;
              balls[1].x += nx * 0.1; balls[1].z += nz * 0.1;
              const tmpVx = balls[0].vx; const tmpVz = balls[0].vz;
              balls[0].vx = balls[1].vx; balls[0].vz = balls[1].vz;
              balls[1].vx = tmpVx; balls[1].vz = tmpVz;
              audio.playBounce();
            }
          };
        }}
      />
      <DualPromptOverlay mode={mode} flipTopPlayer={flipTopPlayer} text={banner} variant="status" />
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 4. PENALTY KICKS 3D — Live Flick-Curve Shot vs Drag Keeper
// ─────────────────────────────────────────────────────────────────────────────
export const PenaltyKicks3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const [info, setInfo] = useState('P1 STRIKES · SWIPE UP TO SHOOT!');
  const rayRef = useRef<((cx: number, cy: number, y?: number) => { x: number; z: number } | null) | null>(null);
  const ctrlRef = useRef<{
    setKeeperX: (x: number) => void;
    kick: (vx: number, vz: number) => void;
    striker: () => 1 | 2;
    phase: () => 'ready' | 'flight';
  }>({
    setKeeperX: () => {},
    kick: () => {},
    striker: () => 1,
    phase: () => 'ready',
  });
  const flickStartRef = useRef<{ x: number; z: number; t: number } | null>(null);

  return (
    <div
      className="relative w-full h-full max-w-2xl rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#0B1C14] select-none touch-none"
      onPointerDown={(e) => {
        audio.unlock();
        const pt = rayRef.current?.(e.clientX, e.clientY, 0.25);
        if (!pt) return;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        if (pt.z < -0.5) {
          if (mode === 'local_2p' || ctrlRef.current.striker() === 2) {
            ctrlRef.current.setKeeperX(pt.x);
          }
        } else if (ctrlRef.current.phase() === 'ready') {
          flickStartRef.current = { x: pt.x, z: pt.z, t: performance.now() };
        }
      }}
      onPointerMove={(e) => {
        const pt = rayRef.current?.(e.clientX, e.clientY, 0.25);
        if (!pt) return;
        if (pt.z < -0.5 && (mode === 'local_2p' || ctrlRef.current.striker() === 2)) {
          ctrlRef.current.setKeeperX(pt.x);
        }
      }}
      onPointerUp={(e) => {
        if (!flickStartRef.current) return;
        const start = flickStartRef.current;
        flickStartRef.current = null;
        const pt = rayRef.current?.(e.clientX, e.clientY, 0.25);
        if (!pt || ctrlRef.current.phase() !== 'ready') return;
        if (mode === 'vs_cpu' && ctrlRef.current.striker() === 2) return;
        const dx = pt.x - start.x;
        const dz = pt.z - start.z;
        if (dz < -0.35) {
          const dtSec = Math.max(0.08, (performance.now() - start.t) / 1000);
          const spd = Math.min(18, Math.hypot(dx, dz) / dtSec * 0.45 + 9);
          const ang = Math.atan2(dx, dz);
          ctrlRef.current.kick(Math.sin(ang) * spd, Math.cos(ang) * spd);
        }
      }}
    >
      <TwoPlayer3DCanvas
        backgroundHex={0x0b1c14}
        fogHex={0x0b1c14}
        camPos={[0, 10.5, 9.2]}
        lookAt={[0, 0.4, -1.2]}
        fov={46}
        shadowBounds={8}
        deps={[roundKey, mode]}
        setup={({ scene, raycastFloor }) => {
          rayRef.current = raycastFloor;
          const burst = createBurstPool(scene, 34, 0.15);
          const shadowTex = createRadialShadowTexture(0.45);

          const pitchTex = createArenaFloorTex3D('#22c55e', '#15803d', 'rgba(255,255,255,0.14)', 8);
          const pitch = new THREE.Mesh(
            new THREE.PlaneGeometry(11, 14),
            new THREE.MeshStandardMaterial({ map: pitchTex, roughness: 0.72 }),
          );
          pitch.rotation.x = -Math.PI / 2;
          pitch.receiveShadow = true;
          scene.add(pitch);

          // Goal posts & net box
          const postMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 });
          for (const px of [-2.8, 2.8]) {
            const p = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.1, 12), postMat);
            p.position.set(px, 1.05, -4.6);
            p.castShadow = true;
            scene.add(p);
          }
          const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 5.8, 12), postMat);
          bar.rotation.z = Math.PI / 2;
          bar.position.set(0, 2.1, -4.6);
          scene.add(bar);

          const keeperRig = buildHeroRig3D(0xff3b30, 0x991b1b, 'volt_knight', shadowTex, 0.95);
          scene.add(keeperRig.root);

          const ball = new THREE.Mesh(
            new THREE.SphereGeometry(0.32, 16, 14),
            new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 }),
          );
          ball.castShadow = true;
          scene.add(ball);

          let striker: 1 | 2 = 1;
          let phase: 'ready' | 'flight' = 'ready';
          let kx = 0, targetKx = 0;
          let bx = 0, by = 0.32, bz = 3.8, bvx = 0, bvz = 0, bvy = 0;
          let kicks = 0, s1 = 0, s2 = 0;
          let cpuDelay = 0.9;
          let done = false;
          onScoreChange(0, 0, '5 Kicks Each');

          const nextTurn = () => {
            kicks += 1;
            if (kicks >= 10 && s1 !== s2) {
              done = true;
              onGameOver(s1 > s2 ? 1 : 2, s1 > s2 ? 'Blue Wins Shootout!' : 'Red Wins Shootout!', s1, s2);
              return;
            }
            if (kicks >= 14) {
              done = true;
              onGameOver(s1 === s2 ? 'draw' : s1 > s2 ? 1 : 2, s1 === s2 ? 'Draw Shootout!' : 'Sudden Death Win!', s1, s2);
              return;
            }
            striker = striker === 1 ? 2 : 1;
            phase = 'ready';
            bx = 0; by = 0.32; bz = 3.8; bvx = 0; bvz = 0; bvy = 0;
            cpuDelay = 0.85;
            keeperRig.bodyMat.color.setHex(striker === 1 ? 0xff3b30 : 0x29b6f6);
            setInfo(striker === 1 ? 'P1 STRIKES · SWIPE TO SHOOT!' : mode === 'vs_cpu' ? 'CPU SHOOTING · DRAG KEEPER!' : 'P2 STRIKES · SWIPE TO SHOOT!');
          };

          ctrlRef.current = {
            setKeeperX: (x) => { targetKx = THREE.MathUtils.clamp(x, -2.35, 2.35); },
            kick: (vx, vz) => {
              phase = 'flight';
              bvx = THREE.MathUtils.clamp(vx, -8, 8);
              bvz = THREE.MathUtils.clamp(vz, -19, -8);
              bvy = 3.2;
              audio.playBounce();
            },
            striker: () => striker,
            phase: () => phase,
          };

          return (dt, elapsed) => {
            burst.update(dt);
            if (done) return;

            if (mode === 'vs_cpu' && striker === 1) {
              targetKx = phase === 'flight'
                ? THREE.MathUtils.clamp(bx * 0.82, -2.3, 2.3)
                : Math.sin(elapsed * 2.3) * 1.4;
            }
            if (mode === 'vs_cpu' && striker === 2 && phase === 'ready') {
              cpuDelay -= dt;
              if (cpuDelay <= 0) {
                ctrlRef.current.kick((Math.random() - 0.5) * 9.5, -14.5);
              }
            }

            const prevKx = kx;
            kx = THREE.MathUtils.damp(kx, targetKx, 12, dt);
            animateHeroRig3D(keeperRig, kx, 0, -4.15, Math.PI / 2, Math.abs(kx - prevKx) / Math.max(0.01, dt), elapsed);

            if (phase === 'flight') {
              bx += bvx * dt;
              bz += bvz * dt;
              by = Math.max(0.32, by + bvy * dt);
              bvy -= 9.5 * dt;

              // Keeper save check
              if (Math.abs(bz - -4.15) < 0.55 && Math.abs(bx - kx) < 0.85 && by < 1.85) {
                audio.playHit();
                burst.spawn(bx, by, bz, 0xfacc15, 16, 6);
                setInfo('SAVED!!');
                nextTurn();
              } else if (bz < -4.65) {
                const inside = Math.abs(bx) < 2.65 && by < 2.05;
                if (inside) {
                  if (striker === 1) s1 += 1;
                  else s2 += 1;
                  audio.playScore();
                  onScoreChange(s1, s2, `Kick ${Math.min(10, kicks + 1)}/10`);
                  burst.spawn(bx, by, -4.7, striker === 1 ? 0x29b6f6 : 0xff3b30, 18, 7);
                  setInfo('GOAL!!');
                } else {
                  audio.playBounce();
                  setInfo('WIDE!');
                }
                nextTurn();
              }
            }
            ball.position.set(bx, by, bz);
            ball.rotation.x -= dt * 8;
          };
        }}
      />
      <DualPromptOverlay mode={mode} flipTopPlayer={flipTopPlayer} text={info} variant="status" />
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 5. VOLLEYBALL 3D — Sunlit 3D Beach Net Rally with Shared-Phone Controls
// ─────────────────────────────────────────────────────────────────────────────
export const Volleyball3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const joy1 = useRef({ x: 0, y: 0 });
  const joy2 = useRef({ x: 0, y: 0 });
  const jumpRef = useRef<(p: 1 | 2) => void>(() => {});

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU SPIKER"
      topControls={
        <div className="w-full flex items-center justify-between gap-2">
          <PhoneJoystick colorHex="#FF3B30" label="MOVE" flipped={flipTopPlayer} onChange={(x, y) => { joy2.current = { x, y }; }} />
          <button
            type="button"
            onPointerDown={(e) => { e.preventDefault(); audio.unlock(); jumpRef.current(2); }}
            className="px-5 py-2.5 rounded-2xl bg-[#FF3B30] text-white font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] active:translate-y-0.5 cursor-pointer"
          >
            SPIKE!
          </button>
        </div>
      }
      bottomControls={
        <div className="w-full flex items-center justify-between gap-2">
          <PhoneJoystick colorHex="#29B6F6" label="MOVE" onChange={(x, y) => { joy1.current = { x, y }; }} />
          <button
            type="button"
            onPointerDown={(e) => { e.preventDefault(); audio.unlock(); jumpRef.current(1); }}
            className="px-5 py-2.5 rounded-2xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] active:translate-y-0.5 cursor-pointer"
          >
            SPIKE!
          </button>
        </div>
      }
      centerContent={
        <div className="w-full h-full rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#0EA5E9]">
          <TwoPlayer3DCanvas
            backgroundHex={0x0ea5e9}
            fogHex={0x0ea5e9}
            camPos={[0, 12.2, 1.8]}
            lookAt={[0, 0, 0]}
            fov={44}
            shadowBounds={8}
            deps={[roundKey, mode]}
            setup={({ scene }) => {
              const burst = createBurstPool(scene, 28, 0.14);
              const shadowTex = createRadialShadowTexture(0.45);

              const sandTex = createArenaFloorTex3D('#fde68a', '#fcd34d', 'rgba(180,83,9,0.12)', 8);
              const sand = new THREE.Mesh(
                new THREE.BoxGeometry(7.2, 0.4, 11),
                new THREE.MeshStandardMaterial({ map: sandTex, roughness: 0.78 }),
              );
              sand.position.y = -0.2;
              sand.receiveShadow = true;
              scene.add(sand);

              const net = new THREE.Mesh(
                new THREE.BoxGeometry(7.3, 1.3, 0.16),
                new THREE.MeshStandardMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.85, roughness: 0.4 }),
              );
              net.position.y = 0.65;
              net.castShadow = true;
              scene.add(net);

              const p1Rig = buildHeroRig3D(0x29b6f6, 0x0284c7, 'blaze_fox', shadowTex, 0.9);
              const p2Rig = buildHeroRig3D(0xff3b30, 0xb91c1c, 'volt_knight', shadowTex, 0.9);
              scene.add(p1Rig.root, p2Rig.root);

              const ball = new THREE.Mesh(
                new THREE.SphereGeometry(0.36, 16, 14),
                new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfacc15, emissiveIntensity: 0.18, roughness: 0.25 }),
              );
              ball.castShadow = true;
              scene.add(ball);

              const ps = [
                { x: 0, y: 0, z: 3.1, vy: 0 },
                { x: 0, y: 0, z: -3.1, vy: 0 },
              ];
              let bx = 0, by = 2.6, bz = 2.5, bvx = 0.6, bvy = 1.5, bvz = -2.5;
              let s1 = 0, s2 = 0;
              let done = false;
              onScoreChange(0, 0, 'First to 5');

              jumpRef.current = (p) => {
                const pl = ps[p - 1];
                if (pl.y <= 0.05) {
                  pl.vy = 8.4;
                  audio.playJump();
                }
              };

              const serve = (side: 1 | 2) => {
                bx = 0; by = 2.8; bz = side === 1 ? 2.4 : -2.4;
                bvx = (Math.random() - 0.5) * 2; bvy = 2.2; bvz = side === 1 ? -3.4 : 3.4;
              };

              return (dt, elapsed) => {
                burst.update(dt);
                if (done) return;

                const mx1 = joy1.current.x;
                const mz1 = joy1.current.y;
                ps[0].x = THREE.MathUtils.clamp(ps[0].x + mx1 * 5.8 * dt, -3.0, 3.0);
                ps[0].z = THREE.MathUtils.clamp(ps[0].z + mz1 * 5.8 * dt, 0.7, 4.9);

                let mx2 = 0, mz2 = 0;
                if (mode === 'vs_cpu') {
                  const tx = bz < 0 ? bx : 0;
                  const tz = bz < 0 ? Math.min(-0.8, bz) : -2.9;
                  mx2 = THREE.MathUtils.clamp((tx - ps[1].x) * 1.4, -1, 1);
                  mz2 = THREE.MathUtils.clamp((tz - ps[1].z) * 1.4, -1, 1);
                  if (bz < -0.3 && by < 2.2 && Math.hypot(bx - ps[1].x, bz - ps[1].z) < 1.3 && ps[1].y <= 0.05) {
                    ps[1].vy = 8.2;
                  }
                } else {
                  mx2 = joy2.current.x;
                  mz2 = joy2.current.y;
                }
                ps[1].x = THREE.MathUtils.clamp(ps[1].x + mx2 * 5.8 * dt, -3.0, 3.0);
                ps[1].z = THREE.MathUtils.clamp(ps[1].z + mz2 * 5.8 * dt, -4.9, -0.7);

                for (let i = 0; i < 2; i++) {
                  const pl = ps[i];
                  pl.y += pl.vy * dt;
                  pl.vy -= 21 * dt;
                  if (pl.y <= 0) { pl.y = 0; pl.vy = 0; }
                }

                animateHeroRig3D(p1Rig, ps[0].x, ps[0].y, ps[0].z, -Math.PI / 2, Math.hypot(mx1, mz1) * 5, elapsed);
                animateHeroRig3D(p2Rig, ps[1].x, ps[1].y, ps[1].z, Math.PI / 2, Math.hypot(mx2, mz2) * 5, elapsed);

                bx += bvx * dt;
                bz += bvz * dt;
                by += bvy * dt;
                bvy -= 9.8 * dt;

                if (bx < -3.2) { bx = -3.2; bvx = Math.abs(bvx); }
                if (bx > 3.2) { bx = 3.2; bvx = -Math.abs(bvx); }
                if (bz < -5.1) { bz = -5.1; bvz = Math.abs(bvz); }
                if (bz > 5.1) { bz = 5.1; bvz = -Math.abs(bvz); }

                // Net collision
                if (Math.abs(bz) < 0.42 && by < 1.35) {
                  bvz = bz >= 0 ? Math.abs(bvz) * 0.8 : -Math.abs(bvz) * 0.8;
                  bz = bz >= 0 ? 0.44 : -0.44;
                }

                // Player volley hit
                for (let i = 0; i < 2; i++) {
                  const pl = ps[i];
                  const dist = Math.hypot(bx - pl.x, bz - pl.z);
                  if (dist < 1.05 && Math.abs(by - (pl.y + 0.9)) < 1.15) {
                    const dirZ = i === 0 ? -1 : 1;
                    bvx = THREE.MathUtils.clamp((bx - pl.x) * 3.8, -5.5, 5.5);
                    bvz = dirZ * (pl.y > 0.2 ? 6.8 : 4.8);
                    bvy = pl.y > 0.2 ? 6.2 : 7.8;
                    audio.playBounce();
                    burst.spawn(bx, by, bz, i === 0 ? 0x29b6f6 : 0xff3b30, 8, 4);
                  }
                }

                if (by <= 0.36) {
                  if (bz >= 0) s2 += 1;
                  else s1 += 1;
                  audio.playScore();
                  onScoreChange(s1, s2, 'First to 5');
                  burst.spawn(bx, 0.3, bz, bz >= 0 ? 0xff3b30 : 0x29b6f6, 14, 5.5);
                  if (s1 >= 5 || s2 >= 5) {
                    done = true;
                    onGameOver(s1 >= 5 ? 1 : 2, s1 >= 5 ? 'Blue Wins Beach Volley!' : 'Red Wins Beach Volley!', s1, s2);
                  } else {
                    serve(bz >= 0 ? 2 : 1);
                  }
                }
                ball.position.set(bx, by, bz);
              };
            }}
          />
        </div>
      }
    />
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 6. ROCKET SOCCER 3D — Overhead 3D Nitro Car Arena Soccer
// ─────────────────────────────────────────────────────────────────────────────
export const RocketSoccer3D: React.FC<TwoPlayerGameProps> = ({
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
      cpuLabel="CPU ROCKET CAR"
      topControls={
        <div className="w-full flex items-center justify-between gap-2">
          <PhoneJoystick colorHex="#FF3B30" label="DRIVE" flipped={flipTopPlayer} onChange={(x, y) => { joy2.current = { x, y }; }} />
          <button
            type="button"
            onPointerDown={(e) => { e.preventDefault(); audio.unlock(); boostRef.current.p2 = 0.42; audio.playDash(); }}
            className="px-5 py-2.5 rounded-2xl bg-[#FF3B30] text-white font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] active:translate-y-0.5 cursor-pointer"
          >
            NITRO!
          </button>
        </div>
      }
      bottomControls={
        <div className="w-full flex items-center justify-between gap-2">
          <PhoneJoystick colorHex="#29B6F6" label="DRIVE" onChange={(x, y) => { joy1.current = { x, y }; }} />
          <button
            type="button"
            onPointerDown={(e) => { e.preventDefault(); audio.unlock(); boostRef.current.p1 = 0.42; audio.playDash(); }}
            className="px-5 py-2.5 rounded-2xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] active:translate-y-0.5 cursor-pointer"
          >
            NITRO!
          </button>
        </div>
      }
      centerContent={
        <div className="w-full h-full rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#0B1726]">
          <TwoPlayer3DCanvas
            backgroundHex={0x0b1726}
            fogHex={0x0b1726}
            camPos={[0, 14.5, 0.8]}
            lookAt={[0, 0, 0]}
            fov={44}
            shadowBounds={8}
            deps={[roundKey, mode]}
            setup={({ scene }) => {
              const burst = createBurstPool(scene, 36, 0.16);
              const shadowTex = createRadialShadowTexture(0.45);

              const turfTex = createArenaFloorTex3D('#16a34a', '#15803d', 'rgba(255,255,255,0.12)', 8);
              const turf = new THREE.Mesh(
                new THREE.BoxGeometry(7.2, 0.3, 11.4),
                new THREE.MeshStandardMaterial({ map: turfTex, roughness: 0.65 }),
              );
              turf.position.y = -0.15;
              turf.receiveShadow = true;
              scene.add(turf);

              // Goal frames top (Red defends) and bottom (Blue defends)
              const goalMat1 = new THREE.MeshStandardMaterial({ color: 0x29b6f6, emissive: 0x0284c7, emissiveIntensity: 0.5 });
              const goalMat2 = new THREE.MeshStandardMaterial({ color: 0xff3b30, emissive: 0xdc2626, emissiveIntensity: 0.5 });
              const g1 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.25, 0.35), goalMat1);
              g1.position.set(0, 0.12, 5.55);
              const g2 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.25, 0.35), goalMat2);
              g2.position.set(0, 0.12, -5.55);
              scene.add(g1, g2);

              const car1 = buildKartRig3D(0x29b6f6, shadowTex);
              const car2 = buildKartRig3D(0xff3b30, shadowTex);
              scene.add(car1, car2);

              const ball = new THREE.Mesh(
                new THREE.SphereGeometry(0.45, 18, 16),
                new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.22, metalness: 0.15 }),
              );
              ball.castShadow = true;
              scene.add(ball);

              const c1 = { x: 0, z: 3.6, vx: 0, vz: 0, yaw: Math.PI / 2 };
              const c2 = { x: 0, z: -3.6, vx: 0, vz: 0, yaw: -Math.PI / 2 };
              let bx = 0, bz = 0, bvx = 0, bvz = 0;
              let s1 = 0, s2 = 0;
              let done = false;
              onScoreChange(0, 0, 'First to 5 Goals');

              const resetPositions = () => {
                c1.x = 0; c1.z = 3.6; c1.vx = 0; c1.vz = 0;
                c2.x = 0; c2.z = -3.6; c2.vx = 0; c2.vz = 0;
                bx = 0; bz = 0; bvx = 0; bvz = 0;
              };

              return (dt) => {
                burst.update(dt);
                if (done) return;

                boostRef.current.p1 = Math.max(0, boostRef.current.p1 - dt);
                boostRef.current.p2 = Math.max(0, boostRef.current.p2 - dt);

                const spd1 = boostRef.current.p1 > 0 ? 11.5 : 6.6;
                c1.vx = THREE.MathUtils.lerp(c1.vx, joy1.current.x * spd1, Math.min(1, dt * 10));
                c1.vz = THREE.MathUtils.lerp(c1.vz, joy1.current.y * spd1, Math.min(1, dt * 10));

                let j2x = joy2.current.x;
                let j2z = joy2.current.y;
                if (mode === 'vs_cpu') {
                  const targetZ = bz > c2.z ? bz - 0.8 : bz - 1.4;
                  const dx = bx - c2.x;
                  const dz = targetZ - c2.z;
                  const d = Math.hypot(dx, dz) || 1;
                  j2x = dx / d;
                  j2z = dz / d;
                  if (d < 2.2 && boostRef.current.p2 <= 0 && Math.random() < dt * 1.5) boostRef.current.p2 = 0.35;
                }
                const spd2 = boostRef.current.p2 > 0 ? 11.2 : 6.4;
                c2.vx = THREE.MathUtils.lerp(c2.vx, j2x * spd2, Math.min(1, dt * 10));
                c2.vz = THREE.MathUtils.lerp(c2.vz, j2z * spd2, Math.min(1, dt * 10));

                for (const [idx, c] of [c1, c2].entries()) {
                  c.x = THREE.MathUtils.clamp(c.x + c.vx * dt, -3.05, 3.05);
                  c.z = THREE.MathUtils.clamp(c.z + c.vz * dt, -5.0, 5.0);
                  if (Math.hypot(c.vx, c.vz) > 0.3) c.yaw = Math.atan2(-c.vz, c.vx);
                  const mesh = idx === 0 ? car1 : car2;
                  mesh.position.set(c.x, 0, c.z);
                  mesh.rotation.y = c.yaw;

                  const dx = bx - c.x;
                  const dz = bz - c.z;
                  const d = Math.hypot(dx, dz);
                  if (d > 0.001 && d < 1.05) {
                    const nx = dx / d, nz = dz / d;
                    bx = c.x + nx * 1.08;
                    bz = c.z + nz * 1.08;
                    const boostBonus = (idx === 0 ? boostRef.current.p1 : boostRef.current.p2) > 0 ? 5.5 : 1.5;
                    bvx = nx * (Math.hypot(c.vx, c.vz) * 1.2 + boostBonus);
                    bvz = nz * (Math.hypot(c.vx, c.vz) * 1.2 + boostBonus);
                    audio.playBounce();
                    burst.spawn(bx, 0.4, bz, idx === 0 ? 0x29b6f6 : 0xff3b30, 8, 4);
                  }
                }

                bx += bvx * dt;
                bz += bvz * dt;
                bvx *= Math.exp(-1.15 * dt);
                bvz *= Math.exp(-1.15 * dt);
                if (bx < -3.15) { bx = -3.15; bvx = Math.abs(bvx) * 0.85; }
                if (bx > 3.15) { bx = 3.15; bvx = -Math.abs(bvx) * 0.85; }

                if (Math.abs(bx) < 1.3 && bz < -5.3) {
                  s1 += 1;
                  audio.playScore();
                  onScoreChange(s1, s2, 'First to 5 Goals');
                  burst.spawn(bx, 0.5, -5.3, 0x29b6f6, 20, 7);
                  if (s1 >= 5) { done = true; onGameOver(1, 'Blue Wins Rocket Cars!', s1, s2); }
                  else resetPositions();
                } else if (Math.abs(bx) < 1.3 && bz > 5.3) {
                  s2 += 1;
                  audio.playScore();
                  onScoreChange(s1, s2, 'First to 5 Goals');
                  burst.spawn(bx, 0.5, 5.3, 0xff3b30, 20, 7);
                  if (s2 >= 5) { done = true; onGameOver(2, 'Red Wins Rocket Cars!', s1, s2); }
                  else resetPositions();
                } else {
                  if (bz < -5.2) { bz = -5.2; bvz = Math.abs(bvz) * 0.85; }
                  if (bz > 5.2) { bz = 5.2; bvz = -Math.abs(bvz) * 0.85; }
                }
                ball.position.set(bx, 0.45, bz);
                ball.rotation.z -= bvx * dt * 1.4;
                ball.rotation.x += bvz * dt * 1.4;
              };
            }}
          />
        </div>
      }
    />
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 7. CAP SOCCER (HOCKEY FLICK) 3D — Turn-Based 3v3 Tabletop Bottlecap Flick
// ─────────────────────────────────────────────────────────────────────────────
export const HockeyFlick3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const [turnMsg, setTurnMsg] = useState('BLUE TURN · PULL ANY BLUE CAP!');
  const rayRef = useRef<((cx: number, cy: number, y?: number) => { x: number; z: number } | null) | null>(null);
  const ctrlRef = useRef<{
    pickCap: (x: number, z: number) => number;
    flickCap: (idx: number, vx: number, vz: number) => void;
    getCap: (idx: number) => { x: number; z: number };
    setPull: (idx: number, px: number, pz: number, active: boolean) => void;
    canPlay: () => boolean;
    turn: () => 1 | 2;
  }>({
    pickCap: () => -1,
    flickCap: () => {},
    getCap: () => ({ x: 0, z: 0 }),
    setPull: () => {},
    canPlay: () => false,
    turn: () => 1,
  });
  const activeDragRef = useRef<{ idx: number; px: number; pz: number } | null>(null);

  return (
    <div
      className="relative w-full h-full max-w-2xl rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#0A251B] select-none touch-none"
      onPointerDown={(e) => {
        audio.unlock();
        if (!ctrlRef.current.canPlay()) return;
        if (mode === 'vs_cpu' && ctrlRef.current.turn() === 2) return;
        const pt = rayRef.current?.(e.clientX, e.clientY, 0.2);
        if (!pt) return;
        const idx = ctrlRef.current.pickCap(pt.x, pt.z);
        if (idx >= 0) {
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          activeDragRef.current = { idx, px: pt.x, pz: pt.z };
          ctrlRef.current.setPull(idx, pt.x, pt.z, true);
        }
      }}
      onPointerMove={(e) => {
        if (!activeDragRef.current) return;
        const pt = rayRef.current?.(e.clientX, e.clientY, 0.2);
        if (pt) {
          activeDragRef.current.px = pt.x;
          activeDragRef.current.pz = pt.z;
          ctrlRef.current.setPull(activeDragRef.current.idx, pt.x, pt.z, true);
        }
      }}
      onPointerUp={() => {
        const d = activeDragRef.current;
        if (!d) return;
        activeDragRef.current = null;
        ctrlRef.current.setPull(d.idx, d.px, d.pz, false);
        const cap = ctrlRef.current.getCap(d.idx);
        const dx = cap.x - d.px;
        const dz = cap.z - d.pz;
        const len = Math.hypot(dx, dz);
        if (len > 0.25) {
          const spd = Math.min(18, len * 6.5);
          ctrlRef.current.flickCap(d.idx, (dx / len) * spd, (dz / len) * spd);
        }
      }}
    >
      <TwoPlayer3DCanvas
        backgroundHex={0x0a251b}
        fogHex={0x0a251b}
        camPos={[0, 14.2, 0.5]}
        lookAt={[0, 0, 0]}
        fov={44}
        shadowBounds={8}
        deps={[roundKey, mode]}
        setup={({ scene, raycastFloor }) => {
          rayRef.current = raycastFloor;
          const burst = createBurstPool(scene, 30, 0.14);

          const pitchTex = createArenaFloorTex3D('#16a34a', '#15803d', 'rgba(255,255,255,0.14)', 8);
          const pitch = new THREE.Mesh(
            new THREE.BoxGeometry(6.4, 0.3, 10.6),
            new THREE.MeshStandardMaterial({ map: pitchTex, roughness: 0.55 }),
          );
          pitch.position.y = -0.15;
          pitch.receiveShadow = true;
          scene.add(pitch);

          const gMat1 = new THREE.MeshStandardMaterial({ color: 0x29b6f6, emissive: 0x0284c7, emissiveIntensity: 0.4 });
          const gMat2 = new THREE.MeshStandardMaterial({ color: 0xff3b30, emissive: 0xdc2626, emissiveIntensity: 0.4 });
          const goalB = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.24, 0.3), gMat1);
          goalB.position.set(0, 0.12, 5.2);
          const goalR = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.24, 0.3), gMat2);
          goalR.position.set(0, 0.12, -5.2);
          scene.add(goalB, goalR);

          interface Disc {
            team: 0 | 1 | 2; // 0 = ball, 1 = blue, 2 = red
            x: number;
            z: number;
            vx: number;
            vz: number;
            r: number;
            mesh: THREE.Mesh;
          }
          const discs: Disc[] = [];
          const capGeo = new THREE.CylinderGeometry(0.45, 0.48, 0.24, 20);
          const ballGeo = new THREE.SphereGeometry(0.28, 16, 14);
          const blueMat = new THREE.MeshStandardMaterial({ color: 0x29b6f6, roughness: 0.25 });
          const redMat = new THREE.MeshStandardMaterial({ color: 0xff3b30, roughness: 0.25 });

          const spawnPositions: [1 | 2, number, number][] = [
            [1, -1.5, 2.8], [1, 1.5, 2.8], [1, 0, 4.1],
            [2, -1.5, -2.8], [2, 1.5, -2.8], [2, 0, -4.1],
          ];
          spawnPositions.forEach(([team, x, z]) => {
            const m = new THREE.Mesh(capGeo, team === 1 ? blueMat : redMat);
            m.position.set(x, 0.12, z);
            m.castShadow = true;
            scene.add(m);
            discs.push({ team, x, z, vx: 0, vz: 0, r: 0.46, mesh: m });
          });

          const ballMesh = new THREE.Mesh(ballGeo, new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.2 }));
          ballMesh.position.set(0, 0.28, 0);
          ballMesh.castShadow = true;
          scene.add(ballMesh);
          const ballDisc: Disc = { team: 0, x: 0, z: 0, vx: 0, vz: 0, r: 0.28, mesh: ballMesh };
          discs.push(ballDisc);

          const aimLine = new THREE.Mesh(
            new THREE.BoxGeometry(0.1, 0.03, 1),
            new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
          );
          aimLine.visible = false;
          scene.add(aimLine);

          let turn: 1 | 2 = 1;
          let moving = false;
          let s1 = 0, s2 = 0, cpuWait = 0.7;
          let done = false;
          onScoreChange(0, 0, 'First to 3 Goals');

          const resetFormation = () => {
            spawnPositions.forEach(([, x, z], i) => {
              discs[i].x = x; discs[i].z = z; discs[i].vx = 0; discs[i].vz = 0;
            });
            ballDisc.x = 0; ballDisc.z = 0; ballDisc.vx = 0; ballDisc.vz = 0;
            moving = false;
          };

          ctrlRef.current = {
            canPlay: () => !moving && !done,
            turn: () => turn,
            getCap: (i) => ({ x: discs[i].x, z: discs[i].z }),
            pickCap: (x, z) => {
              let best = -1, bestD = 1.2;
              for (let i = 0; i < 6; i++) {
                if (discs[i].team !== turn) continue;
                const d = Math.hypot(discs[i].x - x, discs[i].z - z);
                if (d < bestD) { bestD = d; best = i; }
              }
              return best;
            },
            setPull: (idx, px, pz, active) => {
              if (!active) { aimLine.visible = false; return; }
              const c = discs[idx];
              const dx = c.x - px, dz = c.z - pz;
              const len = Math.hypot(dx, dz);
              if (len < 0.2) { aimLine.visible = false; return; }
              const gLen = Math.min(3.5, len * 1.3);
              const ang = Math.atan2(dx, dz);
              aimLine.visible = true;
              aimLine.scale.z = gLen;
              aimLine.position.set(c.x + Math.sin(ang) * gLen * 0.5, 0.06, c.z + Math.cos(ang) * gLen * 0.5);
              aimLine.rotation.y = ang;
            },
            flickCap: (idx, vx, vz) => {
              discs[idx].vx = vx;
              discs[idx].vz = vz;
              moving = true;
              audio.playBounce();
            },
          };

          return (dt) => {
            burst.update(dt);
            if (done) return;

            if (!moving && mode === 'vs_cpu' && turn === 2) {
              cpuWait -= dt;
              if (cpuWait <= 0) {
                let bestIdx = 3, bestScore = 999;
                for (let i = 3; i < 6; i++) {
                  const d = Math.hypot(ballDisc.x - discs[i].x, ballDisc.z - discs[i].z);
                  if (d < bestScore) { bestScore = d; bestIdx = i; }
                }
                const dx = ballDisc.x - discs[bestIdx].x;
                const dz = ballDisc.z - discs[bestIdx].z;
                const len = Math.hypot(dx, dz) || 1;
                ctrlRef.current.flickCap(bestIdx, (dx / len) * 14, (dz / len) * 14);
                cpuWait = 0.75;
              }
            }

            if (!moving) return;

            let anyMoving = false;
            for (const d of discs) {
              d.x += d.vx * dt;
              d.z += d.vz * dt;
              const damp = Math.exp(-1.9 * dt);
              d.vx *= damp;
              d.vz *= damp;
              if (Math.hypot(d.vx, d.vz) < 0.08) { d.vx = 0; d.vz = 0; }
              else anyMoving = true;

              if (d.x < -3.0 + d.r) { d.x = -3.0 + d.r; d.vx = Math.abs(d.vx) * 0.85; }
              if (d.x > 3.0 - d.r) { d.x = 3.0 - d.r; d.vx = -Math.abs(d.vx) * 0.85; }

              if (d.team === 0 && Math.abs(d.x) < 1.15 && d.z < -5.1) {
                s1 += 1; audio.playScore(); onScoreChange(s1, s2, 'First to 3 Goals');
                burst.spawn(d.x, 0.4, -5.0, 0x29b6f6, 18, 6);
                if (s1 >= 3) { done = true; onGameOver(1, 'Blue Wins Cap Soccer!', s1, s2); }
                else { turn = 2; resetFormation(); setTurnMsg('RED TURN · PULL RED CAP!'); }
                return;
              }
              if (d.team === 0 && Math.abs(d.x) < 1.15 && d.z > 5.1) {
                s2 += 1; audio.playScore(); onScoreChange(s1, s2, 'First to 3 Goals');
                burst.spawn(d.x, 0.4, 5.0, 0xff3b30, 18, 6);
                if (s2 >= 3) { done = true; onGameOver(2, 'Red Wins Cap Soccer!', s1, s2); }
                else { turn = 1; resetFormation(); setTurnMsg('BLUE TURN · PULL BLUE CAP!'); }
                return;
              }
              if (d.z < -5.0 + d.r) { d.z = -5.0 + d.r; d.vz = Math.abs(d.vz) * 0.85; }
              if (d.z > 5.0 - d.r) { d.z = 5.0 - d.r; d.vz = -Math.abs(d.vz) * 0.85; }
              d.mesh.position.set(d.x, d.team === 0 ? 0.28 : 0.12, d.z);
            }

            for (let i = 0; i < discs.length; i++) {
              for (let j = i + 1; j < discs.length; j++) {
                const a = discs[i], b = discs[j];
                const dx = b.x - a.x, dz = b.z - a.z;
                const dist = Math.hypot(dx, dz), minD = a.r + b.r;
                if (dist > 0.001 && dist < minD) {
                  const nx = dx / dist, nz = dz / dist, ov = minD - dist;
                  a.x -= nx * ov * 0.5; a.z -= nz * ov * 0.5;
                  b.x += nx * ov * 0.5; b.z += nz * ov * 0.5;
                  const rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
                  if (rel > 0) {
                    a.vx -= rel * nx * 0.96; a.vz -= rel * nz * 0.96;
                    b.vx += rel * nx * 0.96; b.vz += rel * nz * 0.96;
                    if (rel > 1.2) audio.playBounce();
                  }
                }
              }
            }

            if (!anyMoving) {
              moving = false;
              turn = turn === 1 ? 2 : 1;
              cpuWait = 0.7;
              setTurnMsg(turn === 1 ? 'BLUE TURN · PULL BLUE CAP!' : mode === 'vs_cpu' ? 'CPU FLICKING...' : 'RED TURN · PULL RED CAP!');
            }
          };
        }}
      />
      <DualPromptOverlay mode={mode} flipTopPlayer={flipTopPlayer} text={turnMsg} variant="status" />
    </div>
  );
};
