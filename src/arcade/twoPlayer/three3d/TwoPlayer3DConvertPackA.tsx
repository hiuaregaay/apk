import React, { useRef, useState } from 'react';
import * as THREE from 'three';
import { createBurstPool, createRadialShadowTexture } from '../../three/arcadeThree';
import {
  animateHeroRig3D,
  buildHeroRig3D,
  createArenaFloorTex3D,
} from '../../three/arcade3dParts';
import { DualPromptOverlay } from '../components/DualPromptOverlay';
import { PhoneJoystick } from '../components/PhoneJoystick';
import { SplitPhoneFrame } from '../components/SplitPhoneFrame';
import { TwoPlayerGameProps } from '../TwoPlayerProps';
import { TwoPlayer3DCanvas } from './TwoPlayer3DHost';

// ─────────────────────────────────────────────────────────────────────────────
// 1. TUG OF WAR 3D — Mud Pit Rope Pull (Best of 3)
// ─────────────────────────────────────────────────────────────────────────────
export const TugOfWar3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const pullRef = useRef<{ p1: number; p2: number }>({ p1: 0, p2: 0 });
  const [boutText, setBoutText] = useState('BOUT 1 OF 3 · TAP PULL FAST!');

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU ANCHOR"
      topControls={
        <div className="w-full flex items-center justify-center">
          <button
            onPointerDown={(e) => {
              e.preventDefault();
              audio.unlock();
              pullRef.current.p2 += 1;
              audio.playRopeGrunt(2);
            }}
            className="w-full max-w-xs py-3 rounded-2xl bg-[#FF3B30] hover:bg-rose-400 text-white font-display font-bold text-lg border-[3px] border-zinc-950 shadow-[0_4px_0_#111111] active:translate-y-0.5 cursor-pointer"
          >
            PULL ROPE!
          </button>
        </div>
      }
      bottomControls={
        <div className="w-full flex items-center justify-center">
          <button
            onPointerDown={(e) => {
              e.preventDefault();
              audio.unlock();
              pullRef.current.p1 += 1;
              audio.playRopeGrunt(1);
            }}
            className="w-full max-w-xs py-3 rounded-2xl bg-[#29B6F6] hover:bg-sky-300 text-zinc-950 font-display font-bold text-lg border-[3px] border-zinc-950 shadow-[0_4px_0_#111111] active:translate-y-0.5 cursor-pointer"
          >
            PULL ROPE!
          </button>
        </div>
      }
      centerContent={
        <div className="relative w-full h-full rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#2D4F1E]">
          <TwoPlayer3DCanvas
            backgroundHex={0x1b3b18}
            fogHex={0x1b3b18}
            camPos={[8.5, 9.2, 5.2]}
            lookAt={[0, 0.2, 0]}
            fov={42}
            minWorldWidth={9.8}
            shadowBounds={7}
            deps={[roundKey, mode]}
            setup={({ scene }) => {
              const burst = createBurstPool(scene, 24, 0.14);
              const shadowTex = createRadialShadowTexture(0.45);
              const grassTex = createArenaFloorTex3D('#4ade80', '#22c55e', 'rgba(255,255,255,0.1)', 8);
              const ground = new THREE.Mesh(
                new THREE.BoxGeometry(8, 0.3, 12),
                new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.72 }),
              );
              ground.position.y = -0.18;
              ground.receiveShadow = true;
              scene.add(ground);

              const mud = new THREE.Mesh(
                new THREE.CylinderGeometry(1.75, 1.85, 0.08, 22),
                new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.92 }),
              );
              mud.position.y = 0.02;
              scene.add(mud);

              const ropeGroup = new THREE.Group();
              const rope = new THREE.Mesh(
                new THREE.CylinderGeometry(0.08, 0.08, 6.4, 10),
                new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.6 }),
              );
              rope.rotation.x = Math.PI / 2;
              rope.position.y = 0.55;
              const flag = new THREE.Mesh(
                new THREE.BoxGeometry(0.28, 0.42, 0.14),
                new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.4 }),
              );
              flag.position.set(0, 0.45, 0);
              ropeGroup.add(rope, flag);
              scene.add(ropeGroup);

              const p1 = buildHeroRig3D(0x29b6f6, 0x0369a1, 'volt_knight', shadowTex, 1.0);
              const p2 = buildHeroRig3D(0xff3b30, 0x991b1b, 'blaze_fox', shadowTex, 1.0);
              scene.add(p1.root, p2.root);

              let ropeZ = 0; // +Z = P1 winning, -Z = P2 winning
              let velZ = 0;
              let s1 = 0;
              let s2 = 0;
              let bout = 1;
              let resetPause = 0;
              let cpuAccum = 0;
              let done = false;
              onScoreChange(0, 0, 'Best of 3 Bouts');

              return (dt, elapsed) => {
                burst.update(dt);
                if (done) return;
                if (resetPause > 0) {
                  resetPause -= dt;
                  return;
                }

                const p1Presses = pullRef.current.p1;
                pullRef.current.p1 = 0;
                let p2Presses = pullRef.current.p2;
                pullRef.current.p2 = 0;

                if (mode === 'vs_cpu') {
                  cpuAccum += dt * 4.4;
                  if (cpuAccum >= 1) {
                    const c = Math.floor(cpuAccum);
                    p2Presses += c;
                    cpuAccum -= c;
                  }
                }

                velZ += (p1Presses - p2Presses) * 0.72;
                velZ *= Math.pow(0.08, dt);
                ropeZ = THREE.MathUtils.clamp(ropeZ + velZ * dt, -2.8, 2.8);

                ropeGroup.position.z = ropeZ;
                animateHeroRig3D(p1, 0, 0, ropeZ + 2.45, -Math.PI / 2, Math.abs(velZ), elapsed, { alive: true });
                animateHeroRig3D(p2, 0, 0, ropeZ - 2.45, Math.PI / 2, Math.abs(velZ), elapsed, { alive: true });

                if (Math.abs(ropeZ) >= 2.25) {
                  const winner = ropeZ > 0 ? 1 : 2;
                  if (winner === 1) s1++; else s2++;
                  audio.playGoal();
                  burst.spawn(0, 0.7, ropeZ, winner === 1 ? 0x29b6f6 : 0xff3b30, 18, 6);
                  onScoreChange(s1, s2, `Bout ${bout} -> ${winner === 1 ? 'Blue' : mode === 'vs_cpu' ? 'CPU' : 'Red'}!`);
                  if (s1 >= 2 || s2 >= 2) {
                    done = true;
                    onGameOver(s1 >= 2 ? 1 : 2, s1 >= 2 ? 'Blue Wins Tug of War!' : mode === 'vs_cpu' ? 'CPU Wins Tug of War!' : 'Red Wins Tug of War!', s1, s2);
                  } else {
                    bout++;
                    ropeZ = 0;
                    velZ = 0;
                    resetPause = 0.7;
                    setBoutText(`BOUT ${bout} OF 3 · PULL!`);
                  }
                }
              };
            }}
          />
          <DualPromptOverlay mode={mode} flipTopPlayer={flipTopPlayer} text={boutText} variant="status" />
        </div>
      }
    />
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 2. SWORD DUEL 3D — Knight Bridge Combat (First to 3 Hits)
// ─────────────────────────────────────────────────────────────────────────────
export const SwordDuel3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const actRef = useRef<{ p1Strike: boolean; p1Parry: boolean; p2Strike: boolean; p2Parry: boolean }>({
    p1Strike: false, p1Parry: false, p2Strike: false, p2Parry: false,
  });

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU KNIGHT"
      topControls={
        <div className="w-full flex items-center justify-center gap-3">
          <button
            onPointerDown={(e) => { e.preventDefault(); audio.unlock(); actRef.current.p2Strike = true; }}
            className="flex-1 max-w-[150px] py-2.5 rounded-2xl bg-[#FF3B30] text-white font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer"
          >
            STRIKE!
          </button>
          <button
            onPointerDown={(e) => { e.preventDefault(); audio.unlock(); actRef.current.p2Parry = true; }}
            className="flex-1 max-w-[130px] py-2.5 rounded-2xl bg-amber-300 text-zinc-950 font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer"
          >
            PARRY
          </button>
        </div>
      }
      bottomControls={
        <div className="w-full flex items-center justify-center gap-3">
          <button
            onPointerDown={(e) => { e.preventDefault(); audio.unlock(); actRef.current.p1Strike = true; }}
            className="flex-1 max-w-[150px] py-2.5 rounded-2xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer"
          >
            STRIKE!
          </button>
          <button
            onPointerDown={(e) => { e.preventDefault(); audio.unlock(); actRef.current.p1Parry = true; }}
            className="flex-1 max-w-[130px] py-2.5 rounded-2xl bg-amber-300 text-zinc-950 font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer"
          >
            PARRY
          </button>
        </div>
      }
      centerContent={
        <div className="w-full h-full rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#1E293B]">
          <TwoPlayer3DCanvas
            backgroundHex={0x1e293b}
            fogHex={0x1e293b}
            camPos={[8.2, 8.2, 5.2]}
            lookAt={[0, 0.4, 0]}
            fov={42}
            minWorldWidth={9.8}
            shadowBounds={7}
            deps={[roundKey, mode]}
            setup={({ scene }) => {
              const burst = createBurstPool(scene, 28, 0.14);
              const shadowTex = createRadialShadowTexture(0.45);
              const deck = new THREE.Mesh(
                new THREE.BoxGeometry(5.5, 0.35, 10.5),
                new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.65 }),
              );
              deck.position.y = -0.18;
              deck.receiveShadow = true;
              scene.add(deck);

              const r1 = buildHeroRig3D(0x29b6f6, 0x0284c7, 'volt_knight', shadowTex, 1.1);
              const r2 = buildHeroRig3D(0xff3b30, 0x991b1b, 'shadow_ninja', shadowTex, 1.1);

              const swordGeo = new THREE.BoxGeometry(0.12, 0.12, 1.35);
              const sMat1 = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x0284c7, emissiveIntensity: 0.45 });
              const sMat2 = new THREE.MeshStandardMaterial({ color: 0xfca5a5, emissive: 0xdc2626, emissiveIntensity: 0.45 });
              const blade1 = new THREE.Mesh(swordGeo, sMat1);
              blade1.position.set(0.55, 0.85, -0.75);
              const blade2 = new THREE.Mesh(swordGeo, sMat2);
              blade2.position.set(-0.55, 0.85, 0.75);
              r1.root.add(blade1);
              r2.root.add(blade2);
              scene.add(r1.root, r2.root);

              let z1 = 1.75;
              let z2 = -1.75;
              let atk1 = 0; let par1 = 0; let cd1 = 0;
              let atk2 = 0; let par2 = 0; let cd2 = 0;
              let s1 = 0; let s2 = 0;
              let cpuTimer = 0.7;
              let done = false;
              onScoreChange(0, 0, 'First to 3 Sword Hits');

              return (dt, elapsed) => {
                burst.update(dt);
                if (done) return;

                cd1 = Math.max(0, cd1 - dt);
                cd2 = Math.max(0, cd2 - dt);
                atk1 = Math.max(0, atk1 - dt);
                atk2 = Math.max(0, atk2 - dt);
                par1 = Math.max(0, par1 - dt);
                par2 = Math.max(0, par2 - dt);

                if (actRef.current.p1Strike && cd1 <= 0) { atk1 = 0.25; cd1 = 0.52; audio.playDash(); }
                if (actRef.current.p1Parry && cd1 <= 0) { par1 = 0.35; cd1 = 0.6; audio.playWoodTap(); }
                if (actRef.current.p2Strike && cd2 <= 0) { atk2 = 0.25; cd2 = 0.52; audio.playDash(); }
                if (actRef.current.p2Parry && cd2 <= 0) { par2 = 0.35; cd2 = 0.6; audio.playWoodTap(); }
                actRef.current.p1Strike = actRef.current.p1Parry = actRef.current.p2Strike = actRef.current.p2Parry = false;

                if (mode === 'vs_cpu') {
                  cpuTimer -= dt;
                  if (cpuTimer <= 0 && cd2 <= 0) {
                    cpuTimer = 0.6 + Math.random() * 0.5;
                    if (atk1 > 0 && Math.random() < 0.65) { par2 = 0.35; cd2 = 0.6; audio.playWoodTap(); }
                    else { atk2 = 0.25; cd2 = 0.52; audio.playDash(); }
                  }
                }

                // Resolve clashes
                if (atk1 > 0.18 && atk1 - dt <= 0.18) {
                  if (par2 > 0) {
                    audio.playHockeyClack();
                    burst.spawn(0, 1.0, 0, 0xfacc15, 14, 5);
                    cd1 = 0.9;
                  } else {
                    s1++;
                    audio.playHit();
                    burst.spawn(0, 1.0, z2, 0x29b6f6, 16, 6);
                    onScoreChange(s1, s2, 'Direct Sword Strike!');
                    if (s1 >= 3) { done = true; onGameOver(1, 'Blue Wins Sword Duel!', s1, s2); }
                  }
                }
                if (atk2 > 0.18 && atk2 - dt <= 0.18) {
                  if (par1 > 0) {
                    audio.playHockeyClack();
                    burst.spawn(0, 1.0, 0, 0xfacc15, 14, 5);
                    cd2 = 0.9;
                  } else {
                    s2++;
                    audio.playHit();
                    burst.spawn(0, 1.0, z1, 0xff3b30, 16, 6);
                    onScoreChange(s1, s2, 'Direct Sword Strike!');
                    if (s2 >= 3) { done = true; onGameOver(2, mode === 'vs_cpu' ? 'CPU Wins Sword Duel!' : 'Red Wins Sword Duel!', s1, s2); }
                  }
                }

                z1 = THREE.MathUtils.lerp(z1, atk1 > 0 ? 0.85 : par1 > 0 ? 2.05 : 1.7, Math.min(1, dt * 14));
                z2 = THREE.MathUtils.lerp(z2, atk2 > 0 ? -0.85 : par2 > 0 ? -2.05 : -1.7, Math.min(1, dt * 14));
                blade1.rotation.y = par1 > 0 ? 1.1 : atk1 > 0 ? -0.45 : 0;
                blade2.rotation.y = par2 > 0 ? 1.1 : atk2 > 0 ? -0.45 : 0;

                animateHeroRig3D(r1, 0, 0, z1, Math.PI / 2, atk1 > 0 ? 6 : 0, elapsed, { alive: true, shielded: par1 > 0 });
                animateHeroRig3D(r2, 0, 0, z2, -Math.PI / 2, atk2 > 0 ? 6 : 0, elapsed, { alive: true, shielded: par2 > 0 });
              };
            }}
          />
        </div>
      }
    />
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 3. SLAP HANDS 3D — 3D Tabletop Slap Duel (First to 5)
// ─────────────────────────────────────────────────────────────────────────────
export const SlapHands3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const actRef = useRef<{ p1: boolean; p2: boolean }>({ p1: false, p2: false });
  const [turnLabel, setTurnLabel] = useState('BLUE ATTACKS · RED PULL BACK OR GET SLAPPED!');

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU HAND"
      topControls={
        <div className="w-full flex justify-center">
          <button
            onPointerDown={(e) => { e.preventDefault(); audio.unlock(); actRef.current.p2 = true; }}
            className="w-full max-w-xs py-3 rounded-2xl bg-[#FF3B30] text-white font-display font-bold text-base border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer"
          >
            SLAP / PULL BACK!
          </button>
        </div>
      }
      bottomControls={
        <div className="w-full flex justify-center">
          <button
            onPointerDown={(e) => { e.preventDefault(); audio.unlock(); actRef.current.p1 = true; }}
            className="w-full max-w-xs py-3 rounded-2xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-base border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer"
          >
            SLAP / PULL BACK!
          </button>
        </div>
      }
      centerContent={
        <div className="relative w-full h-full rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#451A03]">
          <TwoPlayer3DCanvas
            backgroundHex={0x3b1808}
            fogHex={0x3b1808}
            camPos={[6.8, 8.2, 4.5]}
            lookAt={[0, 0.2, 0]}
            fov={42}
            shadowBounds={6}
            deps={[roundKey, mode]}
            setup={({ scene }) => {
              const burst = createBurstPool(scene, 24, 0.14);
              const table = new THREE.Mesh(
                new THREE.BoxGeometry(6, 0.35, 9),
                new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.45 }),
              );
              table.position.y = -0.18;
              table.receiveShadow = true;
              scene.add(table);

              const makeHand = (hex: number) => {
                const g = new THREE.Group();
                const palm = new THREE.Mesh(
                  new THREE.BoxGeometry(1.15, 0.26, 1.35),
                  new THREE.MeshStandardMaterial({ color: hex, roughness: 0.3 }),
                );
                palm.castShadow = true;
                g.add(palm);
                for (let f = -1.5; f <= 1.5; f += 1) {
                  const finger = new THREE.Mesh(
                    new THREE.CapsuleGeometry(0.11, 0.55, 4, 8),
                    new THREE.MeshStandardMaterial({ color: hex, roughness: 0.3 }),
                  );
                  finger.rotation.x = Math.PI / 2;
                  finger.position.set(f * 0.28, 0, -0.82);
                  g.add(finger);
                }
                return g;
              };

              const h1 = makeHand(0x29b6f6);
              const h2 = makeHand(0xff3b30);
              h2.rotation.y = Math.PI;
              scene.add(h1, h2);

              let attacker: 1 | 2 = 1;
              let z1 = 1.65;
              let z2 = -1.65;
              let lungeT = 0;
              let dodgeT = 0;
              let s1 = 0;
              let s2 = 0;
              let cpuCd = 1.0;
              let done = false;
              onScoreChange(0, 0, 'First to 5 Slaps');

              return (dt) => {
                burst.update(dt);
                if (done) return;

                if (lungeT > 0) lungeT -= dt;
                if (dodgeT > 0) dodgeT -= dt;

                if (mode === 'vs_cpu') {
                  cpuCd -= dt;
                  if (cpuCd <= 0) {
                    cpuCd = 0.75 + Math.random() * 0.75;
                    actRef.current.p2 = true;
                  }
                }

                if (actRef.current.p1) {
                  actRef.current.p1 = false;
                  if (attacker === 1 && lungeT <= 0) {
                    lungeT = 0.3;
                    if (dodgeT > 0.05) {
                      audio.playDash();
                      attacker = 2;
                      setTurnLabel('MISSED! RED ATTACKS · BLUE DODGE!');
                    } else {
                      s1++;
                      audio.playSlap();
                      burst.spawn(0, 0.5, -0.6, 0x29b6f6, 14, 5);
                      onScoreChange(s1, s2, 'SLAP HIT!');
                      if (s1 >= 5) { done = true; onGameOver(1, 'Blue Wins Slap Hands!', s1, s2); }
                    }
                  } else if (attacker === 2 && dodgeT <= 0) {
                    dodgeT = 0.42;
                    audio.playDash();
                  }
                }

                if (actRef.current.p2) {
                  actRef.current.p2 = false;
                  if (attacker === 2 && lungeT <= 0) {
                    lungeT = 0.3;
                    if (dodgeT > 0.05) {
                      audio.playDash();
                      attacker = 1;
                      setTurnLabel('MISSED! BLUE ATTACKS · RED DODGE!');
                    } else {
                      s2++;
                      audio.playSlap();
                      burst.spawn(0, 0.5, 0.6, 0xff3b30, 14, 5);
                      onScoreChange(s1, s2, 'SLAP HIT!');
                      if (s2 >= 5) { done = true; onGameOver(2, mode === 'vs_cpu' ? 'CPU Wins Slap Hands!' : 'Red Wins Slap Hands!', s1, s2); }
                    }
                  } else if (attacker === 1 && dodgeT <= 0) {
                    dodgeT = 0.42;
                    audio.playDash();
                  }
                }

                const t1 = attacker === 1 ? (lungeT > 0 ? -0.45 : 1.35) : (dodgeT > 0 ? 3.2 : 1.35);
                const t2 = attacker === 2 ? (lungeT > 0 ? 0.45 : -1.35) : (dodgeT > 0 ? -3.2 : -1.35);
                z1 = THREE.MathUtils.lerp(z1, t1, Math.min(1, dt * 18));
                z2 = THREE.MathUtils.lerp(z2, t2, Math.min(1, dt * 18));
                h1.position.set(0, lungeT > 0 && attacker === 1 ? 0.35 : 0.16, z1);
                h2.position.set(0, lungeT > 0 && attacker === 2 ? 0.35 : 0.16, z2);
              };
            }}
          />
          <DualPromptOverlay mode={mode} flipTopPlayer={flipTopPlayer} text={turnLabel} variant="status" />
        </div>
      }
    />
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 4. FINGER JOUST 3D — Rapid Charge Lance Bridge (Best of 3)
// ─────────────────────────────────────────────────────────────────────────────
export const FingerJoust3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const tapsRef = useRef<{ p1: number; p2: number }>({ p1: 0, p2: 0 });

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU LANCER"
      topControls={
        <div className="w-full flex justify-center">
          <button
            onPointerDown={(e) => { e.preventDefault(); audio.unlock(); tapsRef.current.p2++; audio.playDash(); }}
            className="w-full max-w-xs py-3 rounded-2xl bg-[#FF3B30] text-white font-display font-bold text-lg border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer"
          >
            CHARGE LANCE!
          </button>
        </div>
      }
      bottomControls={
        <div className="w-full flex justify-center">
          <button
            onPointerDown={(e) => { e.preventDefault(); audio.unlock(); tapsRef.current.p1++; audio.playDash(); }}
            className="w-full max-w-xs py-3 rounded-2xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-lg border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer"
          >
            CHARGE LANCE!
          </button>
        </div>
      }
      centerContent={
        <div className="w-full h-full rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#1E1B4B]">
          <TwoPlayer3DCanvas
            backgroundHex={0x1e1b4b}
            fogHex={0x1e1b4b}
            camPos={[8.8, 8.8, 4.6]}
            lookAt={[0, 0.3, 0]}
            fov={42}
            minWorldWidth={9.8}
            shadowBounds={7}
            deps={[roundKey, mode]}
            setup={({ scene }) => {
              const burst = createBurstPool(scene, 28, 0.14);
              const shadowTex = createRadialShadowTexture(0.45);
              const bridge = new THREE.Mesh(
                new THREE.BoxGeometry(3.2, 0.4, 9.6),
                new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.6 }),
              );
              bridge.position.y = -0.2;
              bridge.receiveShadow = true;
              scene.add(bridge);

              const r1 = buildHeroRig3D(0x29b6f6, 0x0284c7, 'volt_knight', shadowTex, 1.0);
              const r2 = buildHeroRig3D(0xff3b30, 0x991b1b, 'turbo_mech', shadowTex, 1.0);
              const l1 = new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.8, 8), new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.6 }));
              l1.rotation.x = -Math.PI / 2;
              l1.position.set(0.4, 0.72, -0.95);
              const l2 = new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.8, 8), new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.6 }));
              l2.rotation.x = Math.PI / 2;
              l2.position.set(-0.4, 0.72, 0.95);
              r1.root.add(l1);
              r2.root.add(l2);
              scene.add(r1.root, r2.root);

              let clashZ = 0;
              let s1 = 0;
              let s2 = 0;
              let cpuAcc = 0;
              let done = false;
              onScoreChange(0, 0, 'First to 3 Bouts');

              return (dt, elapsed) => {
                burst.update(dt);
                if (done) return;
                const t1 = tapsRef.current.p1; tapsRef.current.p1 = 0;
                let t2 = tapsRef.current.p2; tapsRef.current.p2 = 0;
                if (mode === 'vs_cpu') {
                  cpuAcc += dt * 4.2;
                  if (cpuAcc >= 1) { t2 += Math.floor(cpuAcc); cpuAcc %= 1; }
                }
                clashZ = THREE.MathUtils.clamp(clashZ + (t2 - t1) * 0.34, -4.4, 4.4);
                if (t1 + t2 > 0) burst.spawn(0, 0.8, clashZ, 0xfacc15, 5, 4);

                animateHeroRig3D(r1, 0, 0, clashZ + 0.9, Math.PI / 2, 2, elapsed, { alive: true });
                animateHeroRig3D(r2, 0, 0, clashZ - 0.9, -Math.PI / 2, 2, elapsed, { alive: true });

                if (Math.abs(clashZ) >= 3.9) {
                  const win = clashZ < 0 ? 1 : 2;
                  if (win === 1) s1++; else s2++;
                  audio.playGoal();
                  burst.spawn(0, 0.9, clashZ, win === 1 ? 0x29b6f6 : 0xff3b30, 18, 6);
                  onScoreChange(s1, s2, 'KNOCKED OFF BRIDGE!');
                  if (s1 >= 3 || s2 >= 3) {
                    done = true;
                    onGameOver(s1 >= 3 ? 1 : 2, s1 >= 3 ? 'Blue Wins Finger Joust!' : mode === 'vs_cpu' ? 'CPU Wins Finger Joust!' : 'Red Wins Finger Joust!', s1, s2);
                  } else {
                    clashZ = 0;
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
// 5. BALLOON POP 3D — Shared 3D Pop Zone Arena (First to 15)
// ─────────────────────────────────────────────────────────────────────────────
export const BalloonPop3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const rayRef = useRef<((cx: number, cy: number, y?: number) => { x: number; z: number } | null) | null>(null);
  const tapAtRef = useRef<(x: number, z: number) => void>(() => {});

  return (
    <div
      className="relative w-full h-full max-w-2xl rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#0F172A] select-none touch-none"
      onPointerDown={(e) => {
        audio.unlock();
        const pt = rayRef.current?.(e.clientX, e.clientY, 0.45);
        if (pt) tapAtRef.current(pt.x, pt.z);
      }}
    >
      <TwoPlayer3DCanvas
        backgroundHex={0x0f172a}
        fogHex={0x0f172a}
        camPos={[0, 13.6, 1.4]}
        lookAt={[0, 0, 0]}
        fov={44}
        minWorldWidth={9.4}
        shadowBounds={8}
        deps={[roundKey, mode]}
        setup={({ scene, raycastFloor }) => {
          rayRef.current = raycastFloor;
          const burst = createBurstPool(scene, 36, 0.14);

          const topFloor = new THREE.Mesh(
            new THREE.BoxGeometry(8.5, 0.2, 5.2),
            new THREE.MeshStandardMaterial({ color: 0x3f1d28, roughness: 0.6 }),
          );
          topFloor.position.set(0, -0.1, -2.7);
          const botFloor = new THREE.Mesh(
            new THREE.BoxGeometry(8.5, 0.2, 5.2),
            new THREE.MeshStandardMaterial({ color: 0x0c2d48, roughness: 0.6 }),
          );
          botFloor.position.set(0, -0.1, 2.7);
          const divider = new THREE.Mesh(
            new THREE.BoxGeometry(8.6, 0.18, 0.22),
            new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.45 }),
          );
          scene.add(topFloor, botFloor, divider);

          interface Balloon { x: number; z: number; owner: 1 | 2; gold: boolean; bomb: boolean; vx: number; vz: number; mesh: THREE.Mesh; }
          const balloons: Balloon[] = [];
          const spawn = (owner: 1 | 2) => {
            const r = Math.random();
            const gold = r < 0.2;
            const bomb = !gold && r < 0.34;
            const col = bomb ? 0x1e293b : gold ? 0xfacc15 : owner === 1 ? 0x29b6f6 : 0xff3b30;
            const mesh = new THREE.Mesh(
              new THREE.SphereGeometry(gold ? 0.54 : 0.45, 14, 10),
              new THREE.MeshStandardMaterial({ color: col, emissive: bomb ? 0xdc2626 : col, emissiveIntensity: bomb ? 0.35 : 0.22, roughness: 0.25 }),
            );
            const x = (Math.random() - 0.5) * 6.4;
            const z = owner === 1 ? 0.8 + Math.random() * 3.8 : -(0.8 + Math.random() * 3.8);
            mesh.position.set(x, 0.48, z);
            mesh.castShadow = true;
            scene.add(mesh);
            balloons.push({ x, z, owner, gold, bomb, vx: (Math.random() - 0.5) * 2.4, vz: (Math.random() - 0.5) * 1.8, mesh });
          };
          for (let i = 0; i < 6; i++) { spawn(1); spawn(2); }

          let s1 = 0;
          let s2 = 0;
          let cpuCd = 0.7;
          let done = false;
          onScoreChange(0, 0, 'Tap Your Color Half · First to 15!');

          const popBalloon = (idx: number, who: 1 | 2) => {
            const b = balloons[idx];
            if (b.bomb) {
              if (who === 1) s1 = Math.max(0, s1 - 2); else s2 = Math.max(0, s2 - 2);
              audio.playExplosion();
            } else {
              const pts = b.gold ? 3 : 1;
              if (who === 1) s1 += pts; else s2 += pts;
              audio.playBounce();
            }
            burst.spawn(b.x, 0.55, b.z, b.gold ? 0xfacc15 : who === 1 ? 0x29b6f6 : 0xff3b30, 10, 4.5);
            scene.remove(b.mesh);
            balloons.splice(idx, 1);
            spawn(who);
            onScoreChange(s1, s2, 'Pop 15 Balloons First');
            if (s1 >= 15 || s2 >= 15) {
              done = true;
              onGameOver(s1 >= 15 ? 1 : 2, s1 >= 15 ? 'Blue Pops to Victory!' : mode === 'vs_cpu' ? 'CPU Pops First!' : 'Red Pops to Victory!', s1, s2);
            }
          };

          tapAtRef.current = (tx, tz) => {
            if (done) return;
            const zone: 1 | 2 = tz >= 0 ? 1 : 2;
            if (mode === 'vs_cpu' && zone === 2) return;
            let best = -1;
            let bd = 1.45;
            for (let i = 0; i < balloons.length; i++) {
              if (balloons[i].owner !== zone) continue;
              const d = Math.hypot(balloons[i].x - tx, balloons[i].z - tz);
              if (d < bd) { bd = d; best = i; }
            }
            if (best >= 0) popBalloon(best, zone);
          };

          return (dt, elapsed) => {
            burst.update(dt);
            if (done) return;
            for (const b of balloons) {
              b.x += b.vx * dt;
              b.z += b.vz * dt;
              if (Math.abs(b.x) > 3.5) b.vx *= -1;
              const zMin = b.owner === 1 ? 0.6 : -4.8;
              const zMax = b.owner === 1 ? 4.8 : -0.6;
              if (b.z < zMin || b.z > zMax) { b.z = THREE.MathUtils.clamp(b.z, zMin, zMax); b.vz *= -1; }
              b.mesh.position.set(b.x, 0.5 + Math.sin(elapsed * 4 + b.x) * 0.12, b.z);
            }
            if (mode === 'vs_cpu') {
              cpuCd -= dt;
              if (cpuCd <= 0) {
                cpuCd = 0.68;
                const idx = balloons.findIndex((b) => b.owner === 2 && !b.bomb);
                if (idx >= 0) popBalloon(idx, 2);
              }
            }
          };
        }}
      />
      <DualPromptOverlay mode={mode} flipTopPlayer={flipTopPlayer} text="TAP BALLOONS ON YOUR COLOR HALF!" />
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 6. BRICK BREAKER 3D — Twin Fortress Paddle Rally
// ─────────────────────────────────────────────────────────────────────────────
export const BrickBreaker3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const joy1 = useRef({ x: 0, y: 0 });
  const joy2 = useRef({ x: 0, y: 0 });

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU PADDLE"
      topControls={
        <div className="w-full flex items-center justify-center">
          <PhoneJoystick colorHex="#FF3B30" label="SLIDE" flipped={flipTopPlayer} onChange={(x, y) => { joy2.current = { x, y }; }} />
        </div>
      }
      bottomControls={
        <div className="w-full flex items-center justify-center">
          <PhoneJoystick colorHex="#29B6F6" label="SLIDE" onChange={(x, y) => { joy1.current = { x, y }; }} />
        </div>
      }
      centerContent={
        <div className="w-full h-full rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#0B1220]">
          <TwoPlayer3DCanvas
            backgroundHex={0x0b1220}
            fogHex={0x0b1220}
            camPos={[0, 14.5, 1.2]}
            lookAt={[0, 0, 0]}
            fov={44}
            shadowBounds={8}
            deps={[roundKey, mode]}
            setup={({ scene }) => {
              const burst = createBurstPool(scene, 32, 0.14);
              const floor = new THREE.Mesh(
                new THREE.BoxGeometry(8.4, 0.25, 11.4),
                new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 }),
              );
              floor.position.y = -0.15;
              floor.receiveShadow = true;
              scene.add(floor);

              const p1Pad = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.34, 0.42), new THREE.MeshStandardMaterial({ color: 0x29b6f6 }));
              const p2Pad = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.34, 0.42), new THREE.MeshStandardMaterial({ color: 0xff3b30 }));
              p1Pad.position.set(0, 0.2, 4.7);
              p2Pad.position.set(0, 0.2, -4.7);
              const ball = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xeab308, emissiveIntensity: 0.6 }));
              scene.add(p1Pad, p2Pad, ball);

              interface Brick { x: number; z: number; alive: boolean; mesh: THREE.Mesh }
              const bricks: Brick[] = [];
              const cols = [0xf43f5e, 0xf97316, 0xfacc15, 0x22c55e, 0x38bdf8];
              for (let r = 0; r < 2; r++) {
                for (let c = 0; c < 6; c++) {
                  const x = (c - 2.5) * 1.24;
                  const z = r === 0 ? -0.6 : 0.6;
                  const m = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.38, 0.54), new THREE.MeshStandardMaterial({ color: cols[c % cols.length] }));
                  m.position.set(x, 0.22, z);
                  m.castShadow = true;
                  scene.add(m);
                  bricks.push({ x, z, alive: true, mesh: m });
                }
              }

              let bx = 0; let bz = 2.5;
              let bvx = 4.6; let bvz = -5.6;
              let lastHitter: 1 | 2 = 1;
              let s1 = 0; let s2 = 0;
              let done = false;
              onScoreChange(0, 0, 'Smash Center Bricks!');

              return (dt) => {
                burst.update(dt);
                if (done) return;

                p1Pad.position.x = THREE.MathUtils.clamp(p1Pad.position.x + joy1.current.x * 9 * dt, -3.0, 3.0);
                let j2x = joy2.current.x;
                if (mode === 'vs_cpu') j2x = THREE.MathUtils.clamp((bx - p2Pad.position.x) * 2.2, -1, 1);
                p2Pad.position.x = THREE.MathUtils.clamp(p2Pad.position.x + j2x * 9 * dt, -3.0, 3.0);

                bx += bvx * dt;
                bz += bvz * dt;
                if (Math.abs(bx) > 3.9) { bx = Math.sign(bx) * 3.9; bvx *= -1; audio.playBounce(); }

                // Paddle bounce
                if (bvz > 0 && Math.abs(bz - 4.5) < 0.45 && Math.abs(bx - p1Pad.position.x) < 1.25) {
                  bvz = -Math.abs(bvz);
                  bvx += (bx - p1Pad.position.x) * 2.5;
                  lastHitter = 1;
                  audio.playPaddleHit();
                }
                if (bvz < 0 && Math.abs(bz + 4.5) < 0.45 && Math.abs(bx - p2Pad.position.x) < 1.25) {
                  bvz = Math.abs(bvz);
                  bvx += (bx - p2Pad.position.x) * 2.5;
                  lastHitter = 2;
                  audio.playPaddleHit();
                }

                if (bz > 5.4) { s2 += 2; bz = 0; bvz = -5.5; audio.playScore(); onScoreChange(s1, s2, 'Miss! +2 Red'); }
                if (bz < -5.4) { s1 += 2; bz = 0; bvz = 5.5; audio.playScore(); onScoreChange(s1, s2, 'Miss! +2 Blue'); }

                for (const br of bricks) {
                  if (!br.alive) continue;
                  if (Math.abs(bx - br.x) < 0.72 && Math.abs(bz - br.z) < 0.5) {
                    br.alive = false;
                    br.mesh.visible = false;
                    bvz *= -1;
                    if (lastHitter === 1) s1++; else s2++;
                    audio.playCoin();
                    burst.spawn(br.x, 0.4, br.z, 0xfacc15, 10, 4.5);
                    onScoreChange(s1, s2, `${bricks.filter((x) => x.alive).length} Bricks Left`);
                  }
                }

                ball.position.set(bx, 0.28, bz);
                if (bricks.every((b) => !b.alive) || s1 >= 10 || s2 >= 10) {
                  done = true;
                  const w = s1 === s2 ? 'draw' : s1 > s2 ? 1 : 2;
                  onGameOver(w, w === 'draw' ? 'Brick Break Tie!' : w === 1 ? 'Blue Smashed Most!' : mode === 'vs_cpu' ? 'CPU Smashed Most!' : 'Red Smashed Most!', s1, s2);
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
// 7. SPACE DUEL 3D — 3D Starfighter Arena (First to 5 Hits)
// ─────────────────────────────────────────────────────────────────────────────
export const SpaceDuel3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const joy1 = useRef({ x: 0, y: 0 });
  const joy2 = useRef({ x: 0, y: 0 });
  const fireRef = useRef<{ p1: boolean; p2: boolean }>({ p1: false, p2: false });

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU ACE"
      topControls={
        <div className="w-full flex items-center justify-between gap-2">
          <PhoneJoystick colorHex="#FF3B30" label="FLY" flipped={flipTopPlayer} onChange={(x, y) => { joy2.current = { x, y }; }} />
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); fireRef.current.p2 = true; }} className="px-5 py-2.5 rounded-2xl bg-[#FF3B30] text-white font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">FIRE!</button>
        </div>
      }
      bottomControls={
        <div className="w-full flex items-center justify-between gap-2">
          <PhoneJoystick colorHex="#29B6F6" label="FLY" onChange={(x, y) => { joy1.current = { x, y }; }} />
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); fireRef.current.p1 = true; }} className="px-5 py-2.5 rounded-2xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">FIRE!</button>
        </div>
      }
      centerContent={
        <div className="w-full h-full rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#050816]">
          <TwoPlayer3DCanvas
            backgroundHex={0x050816}
            fogHex={0x050816}
            camPos={[0, 14.5, 1.0]}
            lookAt={[0, 0, 0]}
            fov={44}
            shadowBounds={8}
            deps={[roundKey, mode]}
            setup={({ scene }) => {
              const burst = createBurstPool(scene, 30, 0.14);
              const makeShip = (hex: number) => {
                const g = new THREE.Group();
                const body = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.15, 6), new THREE.MeshStandardMaterial({ color: hex, roughness: 0.25 }));
                body.rotation.x = -Math.PI / 2;
                const wing = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 0.4), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
                wing.position.z = 0.2;
                g.add(body, wing);
                return g;
              };
              const s1Mesh = makeShip(0x29b6f6);
              const s2Mesh = makeShip(0xff3b30);
              scene.add(s1Mesh, s2Mesh);

              const asteroids: { x: number; z: number; r: number; mesh: THREE.Mesh }[] = [];
              for (const [ax, az] of [[-2.1, 0], [2.1, 0], [0, -1.6], [0, 1.6]]) {
                const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.8 }));
                m.position.set(ax, 0.4, az);
                scene.add(m);
                asteroids.push({ x: ax, z: az, r: 0.6, mesh: m });
              }

              const bullets: { x: number; z: number; vx: number; vz: number; owner: 1 | 2; mesh: THREE.Mesh }[] = [];
              const p1 = { x: 0, z: 3.8, yaw: 0 };
              const p2 = { x: 0, z: -3.8, yaw: Math.PI };
              let sc1 = 0; let sc2 = 0;
              let cpuFire = 0.8;
              let done = false;
              onScoreChange(0, 0, 'First to 5 Hits');

              const shoot = (owner: 1 | 2, x: number, z: number, yaw: number) => {
                const m = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), new THREE.MeshBasicMaterial({ color: owner === 1 ? 0x38bdf8 : 0xf43f5e }));
                scene.add(m);
                bullets.push({ x, z, vx: -Math.sin(yaw) * 11, vz: -Math.cos(yaw) * 11, owner, mesh: m });
                audio.playLaser();
              };

              return (dt) => {
                burst.update(dt);
                if (done) return;

                for (const a of asteroids) { a.mesh.rotation.y += dt; a.mesh.rotation.x += dt * 0.6; }

                p1.x = THREE.MathUtils.clamp(p1.x + joy1.current.x * 6.5 * dt, -3.6, 3.6);
                p1.z = THREE.MathUtils.clamp(p1.z + joy1.current.y * 6.5 * dt, -4.6, 4.6);
                if (Math.hypot(joy1.current.x, joy1.current.y) > 0.12) p1.yaw = Math.atan2(-joy1.current.x, -joy1.current.y);

                let j2x = joy2.current.x;
                let j2y = joy2.current.y;
                if (mode === 'vs_cpu') {
                  j2x = Math.sin(performance.now() * 0.002) * 0.85;
                  j2y = 0;
                  p2.yaw = Math.atan2(-(p1.x - p2.x), -(p1.z - p2.z));
                  cpuFire -= dt;
                  if (cpuFire <= 0) { cpuFire = 0.9; shoot(2, p2.x, p2.z, p2.yaw); }
                } else if (Math.hypot(j2x, j2y) > 0.12) {
                  p2.yaw = Math.atan2(-j2x, -j2y);
                }
                p2.x = THREE.MathUtils.clamp(p2.x + j2x * 6.5 * dt, -3.6, 3.6);
                p2.z = THREE.MathUtils.clamp(p2.z + j2y * 6.5 * dt, -4.6, 4.6);

                if (fireRef.current.p1) { fireRef.current.p1 = false; shoot(1, p1.x, p1.z, p1.yaw); }
                if (fireRef.current.p2) { fireRef.current.p2 = false; shoot(2, p2.x, p2.z, p2.yaw); }

                s1Mesh.position.set(p1.x, 0.4, p1.z); s1Mesh.rotation.y = p1.yaw;
                s2Mesh.position.set(p2.x, 0.4, p2.z); s2Mesh.rotation.y = p2.yaw;

                for (let i = bullets.length - 1; i >= 0; i--) {
                  const b = bullets[i];
                  b.x += b.vx * dt; b.z += b.vz * dt;
                  b.mesh.position.set(b.x, 0.4, b.z);
                  let remove = Math.abs(b.x) > 4.2 || Math.abs(b.z) > 5.4;
                  for (const a of asteroids) {
                    if (Math.hypot(b.x - a.x, b.z - a.z) < a.r) { remove = true; burst.spawn(b.x, 0.4, b.z, 0x94a3b8, 5, 3); }
                  }
                  if (!remove && b.owner === 1 && Math.hypot(b.x - p2.x, b.z - p2.z) < 0.72) {
                    remove = true; sc1++; audio.playHit(); burst.spawn(p2.x, 0.5, p2.z, 0x38bdf8, 14, 5); onScoreChange(sc1, sc2, 'First to 5 Hits');
                  }
                  if (!remove && b.owner === 2 && Math.hypot(b.x - p1.x, b.z - p1.z) < 0.72) {
                    remove = true; sc2++; audio.playHit(); burst.spawn(p1.x, 0.5, p1.z, 0xff3b30, 14, 5); onScoreChange(sc1, sc2, 'First to 5 Hits');
                  }
                  if (remove) { scene.remove(b.mesh); bullets.splice(i, 1); }
                }

                if (sc1 >= 5 || sc2 >= 5) {
                  done = true;
                  onGameOver(sc1 >= 5 ? 1 : 2, sc1 >= 5 ? 'Blue Wins Space Duel!' : mode === 'vs_cpu' ? 'CPU Wins Space Duel!' : 'Red Wins Space Duel!', sc1, sc2);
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
// 8. BUMPER DRAG 3D — Ring Knockout Bumpers (First to 3 KOs)
// ─────────────────────────────────────────────────────────────────────────────
export const BumperDrag3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const joy1 = useRef({ x: 0, y: 0 });
  const joy2 = useRef({ x: 0, y: 0 });
  const dashRef = useRef<{ p1: boolean; p2: boolean }>({ p1: false, p2: false });

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU SAUCER"
      topControls={
        <div className="w-full flex items-center justify-between gap-2">
          <PhoneJoystick colorHex="#FF3B30" label="STEER" flipped={flipTopPlayer} onChange={(x, y) => { joy2.current = { x, y }; }} />
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); dashRef.current.p2 = true; }} className="px-5 py-2.5 rounded-2xl bg-[#FF3B30] text-white font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">SLAM!</button>
        </div>
      }
      bottomControls={
        <div className="w-full flex items-center justify-between gap-2">
          <PhoneJoystick colorHex="#29B6F6" label="STEER" onChange={(x, y) => { joy1.current = { x, y }; }} />
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); dashRef.current.p1 = true; }} className="px-5 py-2.5 rounded-2xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">SLAM!</button>
        </div>
      }
      centerContent={
        <div className="w-full h-full rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#1E1B4B]">
          <TwoPlayer3DCanvas
            backgroundHex={0x1e1b4b}
            fogHex={0x1e1b4b}
            camPos={[0, 13.5, 2.2]}
            lookAt={[0, 0, 0]}
            fov={44}
            shadowBounds={7}
            deps={[roundKey, mode]}
            setup={({ scene }) => {
              const burst = createBurstPool(scene, 30, 0.14);
              const ring = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.7, 0.45, 28), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 }));
              ring.position.y = -0.22;
              ring.receiveShadow = true;
              const inner = new THREE.Mesh(new THREE.CylinderGeometry(4.0, 4.0, 0.47, 28), new THREE.MeshStandardMaterial({ color: 0x312e81, roughness: 0.5 }));
              inner.position.y = -0.22;
              scene.add(ring, inner);

              const p1M = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 0.45, 18), new THREE.MeshStandardMaterial({ color: 0x29b6f6, roughness: 0.25 }));
              const p2M = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 0.45, 18), new THREE.MeshStandardMaterial({ color: 0xff3b30, roughness: 0.25 }));
              scene.add(p1M, p2M);

              const a = { x: 0, z: 2.2, vx: 0, vz: 0, fx: 0, fz: -1 };
              const b = { x: 0, z: -2.2, vx: 0, vz: 0, fx: 0, fz: 1 };
              let s1 = 0; let s2 = 0; let done = false;
              onScoreChange(0, 0, 'First to 3 Knockouts');

              return (dt) => {
                burst.update(dt);
                if (done) return;

                a.vx += joy1.current.x * 22 * dt;
                a.vz += joy1.current.y * 22 * dt;
                if (Math.hypot(joy1.current.x, joy1.current.y) > 0.1) { a.fx = joy1.current.x; a.fz = joy1.current.y; }
                if (dashRef.current.p1) { dashRef.current.p1 = false; a.vx += a.fx * 10; a.vz += a.fz * 10; audio.playDash(); }

                let j2x = joy2.current.x;
                let j2y = joy2.current.y;
                if (mode === 'vs_cpu') {
                  const dx = a.x - b.x; const dz = a.z - b.z; const d = Math.hypot(dx, dz) || 1;
                  j2x = dx / d; j2y = dz / d;
                }
                b.vx += j2x * 22 * dt;
                b.vz += j2y * 22 * dt;
                if (Math.hypot(j2x, j2y) > 0.1) { b.fx = j2x; b.fz = j2y; }
                if (dashRef.current.p2) { dashRef.current.p2 = false; b.vx += b.fx * 10; b.vz += b.fz * 10; audio.playDash(); }

                const damp = Math.pow(0.18, dt);
                a.vx *= damp; a.vz *= damp; b.vx *= damp; b.vz *= damp;
                a.x += a.vx * dt; a.z += a.vz * dt; b.x += b.vx * dt; b.z += b.vz * dt;

                const d = Math.hypot(b.x - a.x, b.z - a.z);
                if (d < 1.38 && d > 0.01) {
                  const nx = (b.x - a.x) / d; const nz = (b.z - a.z) / d;
                  const rvx = a.vx - b.vx; const rvz = a.vz - b.vz;
                  const imp = Math.max(4.5, rvx * nx + rvz * nz);
                  a.vx -= nx * imp; a.vz -= nz * imp;
                  b.vx += nx * imp; b.vz += nz * imp;
                  audio.playHockeyClack();
                  burst.spawn((a.x + b.x) / 2, 0.4, (a.z + b.z) / 2, 0xfacc15, 10, 4.5);
                }

                p1M.position.set(a.x, 0.23, a.z);
                p2M.position.set(b.x, 0.23, b.z);

                const reset = () => { a.x = 0; a.z = 2.2; a.vx = 0; a.vz = 0; b.x = 0; b.z = -2.2; b.vx = 0; b.vz = 0; };
                if (Math.hypot(a.x, a.z) > 4.45) {
                  s2++; audio.playEliminate(); burst.spawn(a.x, 0.4, a.z, 0xff3b30, 14, 5); reset(); onScoreChange(s1, s2, 'KNOCKOUT!');
                } else if (Math.hypot(b.x, b.z) > 4.45) {
                  s1++; audio.playEliminate(); burst.spawn(b.x, 0.4, b.z, 0x29b6f6, 14, 5); reset(); onScoreChange(s1, s2, 'KNOCKOUT!');
                }

                if (s1 >= 3 || s2 >= 3) {
                  done = true;
                  onGameOver(s1 >= 3 ? 1 : 2, s1 >= 3 ? 'Blue Knockouts Victory!' : mode === 'vs_cpu' ? 'CPU Knockouts Victory!' : 'Red Knockouts Victory!', s1, s2);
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
// 9. LASER MAZE 3D — Bouncing Prism Beam Arena (First to 3 Hits)
// ─────────────────────────────────────────────────────────────────────────────
export const LaserMaze3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const joy1 = useRef({ x: 0, y: 0 });
  const joy2 = useRef({ x: 0, y: 0 });
  const fireRef = useRef<{ p1: boolean; p2: boolean }>({ p1: false, p2: false });

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU PRISM"
      topControls={
        <div className="w-full flex items-center justify-between gap-2">
          <PhoneJoystick colorHex="#FF3B30" label="MOVE" flipped={flipTopPlayer} onChange={(x, y) => { joy2.current = { x, y }; }} />
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); fireRef.current.p2 = true; }} className="px-5 py-2.5 rounded-2xl bg-[#FF3B30] text-white font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">ZAP!</button>
        </div>
      }
      bottomControls={
        <div className="w-full flex items-center justify-between gap-2">
          <PhoneJoystick colorHex="#29B6F6" label="MOVE" onChange={(x, y) => { joy1.current = { x, y }; }} />
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); fireRef.current.p1 = true; }} className="px-5 py-2.5 rounded-2xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">ZAP!</button>
        </div>
      }
      centerContent={
        <div className="w-full h-full rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#0B1020]">
          <TwoPlayer3DCanvas
            backgroundHex={0x0b1020}
            fogHex={0x0b1020}
            camPos={[0, 14.2, 1.4]}
            lookAt={[0, 0, 0]}
            fov={44}
            shadowBounds={8}
            deps={[roundKey, mode]}
            setup={({ scene }) => {
              const burst = createBurstPool(scene, 28, 0.14);
              const shadowTex = createRadialShadowTexture(0.45);
              const floor = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.25, 10.6), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 }));
              floor.position.y = -0.15;
              floor.receiveShadow = true;
              scene.add(floor);

              const blocks: { x: number; z: number; w: number; d: number }[] = [
                { x: -1.8, z: 0, w: 1.4, d: 0.8 },
                { x: 1.8, z: 0, w: 1.4, d: 0.8 },
                { x: 0, z: -2.0, w: 1.6, d: 0.7 },
                { x: 0, z: 2.0, w: 1.6, d: 0.7 },
              ];
              const pMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.25, roughness: 0.2 });
              for (const b of blocks) {
                const m = new THREE.Mesh(new THREE.BoxGeometry(b.w, 0.85, b.d), pMat);
                m.position.set(b.x, 0.42, b.z);
                m.castShadow = true;
                scene.add(m);
              }

              const r1 = buildHeroRig3D(0x29b6f6, 0x0369a1, 'nova_bot', shadowTex, 0.9);
              const r2 = buildHeroRig3D(0xff3b30, 0x991b1b, 'shadow_ninja', shadowTex, 0.9);
              scene.add(r1.root, r2.root);

              const p1 = { x: 0, z: 3.8, yaw: Math.PI / 2, fx: 0, fz: -1 };
              const p2 = { x: 0, z: -3.8, yaw: -Math.PI / 2, fx: 0, fz: 1 };
              const bolts: { x: number; z: number; vx: number; vz: number; owner: 1 | 2; bounces: number; mesh: THREE.Mesh }[] = [];
              let s1 = 0; let s2 = 0; let cpuCd = 1.1; let done = false;
              onScoreChange(0, 0, 'First to 3 Laser Hits');

              const fire = (owner: 1 | 2, px: number, pz: number, fx: number, fz: number) => {
                const m = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), new THREE.MeshBasicMaterial({ color: owner === 1 ? 0x38bdf8 : 0xf43f5e }));
                scene.add(m);
                bolts.push({ x: px + fx * 0.65, z: pz + fz * 0.65, vx: fx * 10.5, vz: fz * 10.5, owner, bounces: 3, mesh: m });
                audio.playLaser();
              };

              return (dt, elapsed) => {
                burst.update(dt);
                if (done) return;

                p1.x = THREE.MathUtils.clamp(p1.x + joy1.current.x * 5.2 * dt, -3.5, 3.5);
                p1.z = THREE.MathUtils.clamp(p1.z + joy1.current.y * 5.2 * dt, -4.6, 4.6);
                if (Math.hypot(joy1.current.x, joy1.current.y) > 0.12) {
                  const m = Math.hypot(joy1.current.x, joy1.current.y);
                  p1.fx = joy1.current.x / m; p1.fz = joy1.current.y / m;
                  p1.yaw = Math.atan2(-p1.fz, p1.fx);
                }

                let j2x = joy2.current.x;
                let j2y = joy2.current.y;
                if (mode === 'vs_cpu') {
                  j2x = Math.cos(elapsed * 1.4) * 0.9;
                  j2y = 0;
                  const dx = p1.x - p2.x; const dz = p1.z - p2.z; const d = Math.hypot(dx, dz) || 1;
                  p2.fx = dx / d; p2.fz = dz / d; p2.yaw = Math.atan2(-p2.fz, p2.fx);
                  cpuCd -= dt;
                  if (cpuCd <= 0) { cpuCd = 1.25; fire(2, p2.x, p2.z, p2.fx, p2.fz); }
                } else if (Math.hypot(j2x, j2y) > 0.12) {
                  const m = Math.hypot(j2x, j2y);
                  p2.fx = j2x / m; p2.fz = j2y / m;
                  p2.yaw = Math.atan2(-p2.fz, p2.fx);
                }
                p2.x = THREE.MathUtils.clamp(p2.x + j2x * 5.2 * dt, -3.5, 3.5);
                p2.z = THREE.MathUtils.clamp(p2.z + j2y * 5.2 * dt, -4.6, 4.6);

                if (fireRef.current.p1) { fireRef.current.p1 = false; fire(1, p1.x, p1.z, p1.fx, p1.fz); }
                if (fireRef.current.p2) { fireRef.current.p2 = false; fire(2, p2.x, p2.z, p2.fx, p2.fz); }

                for (const pl of [p1, p2]) {
                  for (const b of blocks) {
                    const hw = b.w / 2 + 0.42; const hd = b.d / 2 + 0.42;
                    if (Math.abs(pl.x - b.x) < hw && Math.abs(pl.z - b.z) < hd) {
                      if (hw - Math.abs(pl.x - b.x) < hd - Math.abs(pl.z - b.z)) pl.x = b.x + Math.sign(pl.x - b.x || 1) * hw;
                      else pl.z = b.z + Math.sign(pl.z - b.z || 1) * hd;
                    }
                  }
                }

                animateHeroRig3D(r1, p1.x, 0, p1.z, p1.yaw, Math.hypot(joy1.current.x, joy1.current.y) * 5, elapsed, { alive: true });
                animateHeroRig3D(r2, p2.x, 0, p2.z, p2.yaw, Math.hypot(j2x, j2y) * 5, elapsed, { alive: true });

                for (let i = bolts.length - 1; i >= 0; i--) {
                  const lt = bolts[i];
                  lt.x += lt.vx * dt; lt.z += lt.vz * dt;
                  if (Math.abs(lt.x) > 3.9) { lt.x = Math.sign(lt.x) * 3.9; lt.vx *= -1; lt.bounces--; }
                  if (Math.abs(lt.z) > 5.0) { lt.z = Math.sign(lt.z) * 5.0; lt.vz *= -1; lt.bounces--; }
                  for (const b of blocks) {
                    if (Math.abs(lt.x - b.x) < b.w / 2 + 0.15 && Math.abs(lt.z - b.z) < b.d / 2 + 0.15) {
                      if (b.w / 2 - Math.abs(lt.x - b.x) < b.d / 2 - Math.abs(lt.z - b.z)) lt.vx *= -1; else lt.vz *= -1;
                      lt.bounces--;
                    }
                  }
                  lt.mesh.position.set(lt.x, 0.45, lt.z);
                  let remove = lt.bounces < 0;
                  if (lt.owner === 1 && Math.hypot(lt.x - p2.x, lt.z - p2.z) < 0.65) { s1++; remove = true; audio.playHit(); burst.spawn(p2.x, 0.5, p2.z, 0x38bdf8, 12, 5); onScoreChange(s1, s2, 'Laser Hit!'); }
                  if (lt.owner === 2 && Math.hypot(lt.x - p1.x, lt.z - p1.z) < 0.65) { s2++; remove = true; audio.playHit(); burst.spawn(p1.x, 0.5, p1.z, 0xff3b30, 12, 5); onScoreChange(s1, s2, 'Laser Hit!'); }
                  if (remove) { scene.remove(lt.mesh); bolts.splice(i, 1); }
                }

                if (s1 >= 3 || s2 >= 3) {
                  done = true;
                  onGameOver(s1 >= 3 ? 1 : 2, s1 >= 3 ? 'Blue Wins Laser Maze!' : mode === 'vs_cpu' ? 'CPU Wins Laser Maze!' : 'Red Wins Laser Maze!', s1, s2);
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
// 10. GRAVITY DUEL 3D — Twin Gravity-Flipping Corridor Runner
// ─────────────────────────────────────────────────────────────────────────────
export const GravityDuel3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const flipRef = useRef<{ p1: boolean; p2: boolean }>({ p1: false, p2: false });

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU RUNNER"
      topControls={
        <div className="w-full flex justify-center">
          <button
            onPointerDown={(e) => { e.preventDefault(); audio.unlock(); flipRef.current.p2 = true; }}
            className="w-full max-w-xs py-3 rounded-2xl bg-[#FF3B30] text-white font-display font-bold text-base border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer"
          >
            FLIP GRAVITY!
          </button>
        </div>
      }
      bottomControls={
        <div className="w-full flex justify-center">
          <button
            onPointerDown={(e) => { e.preventDefault(); audio.unlock(); flipRef.current.p1 = true; }}
            className="w-full max-w-xs py-3 rounded-2xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-base border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer"
          >
            FLIP GRAVITY!
          </button>
        </div>
      }
      centerContent={
        <div className="w-full h-full rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#0F172A]">
          <TwoPlayer3DCanvas
            backgroundHex={0x0f172a}
            fogHex={0x0f172a}
            camPos={[0, 12.2, 6.2]}
            lookAt={[0, 0, 0]}
            fov={44}
            minWorldWidth={9.6}
            shadowBounds={8}
            deps={[roundKey, mode]}
            setup={({ scene }) => {
              const burst = createBurstPool(scene, 24, 0.14);
              const t1 = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.2, 3.2), new THREE.MeshStandardMaterial({ color: 0x0c4a6e }));
              t1.position.set(0, -0.1, 2.2);
              const t2 = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.2, 3.2), new THREE.MeshStandardMaterial({ color: 0x7f1d1d }));
              t2.position.set(0, -0.1, -2.2);
              scene.add(t1, t2);

              const r1 = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.65, 0.65), new THREE.MeshStandardMaterial({ color: 0x29b6f6 }));
              const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.65, 0.65), new THREE.MeshStandardMaterial({ color: 0xff3b30 }));
              scene.add(r1, r2);

              const hazards: { x: number; side: -1 | 1; track: 1 | 2; mesh: THREE.Mesh }[] = [];
              let p1Side: -1 | 1 = 1;
              let p2Side: -1 | 1 = 1;
              let p1Z = 2.2 + 0.95;
              let p2Z = -2.2 + 0.95;
              let s1 = 0; let s2 = 0;
              let spawnCd = 0.85;
              let done = false;
              onScoreChange(0, 0, 'Survive & Dodge Spikes · First to 12');

              return (dt) => {
                burst.update(dt);
                if (done) return;

                if (flipRef.current.p1) { flipRef.current.p1 = false; p1Side = p1Side === 1 ? -1 : 1; audio.playGravityFlip(); }
                if (flipRef.current.p2) { flipRef.current.p2 = false; p2Side = p2Side === 1 ? -1 : 1; audio.playGravityFlip(); }

                p1Z = THREE.MathUtils.lerp(p1Z, 2.2 + p1Side * 0.95, Math.min(1, dt * 15));
                p2Z = THREE.MathUtils.lerp(p2Z, -2.2 + p2Side * 0.95, Math.min(1, dt * 15));
                r1.position.set(-2.4, 0.35, p1Z);
                r2.position.set(-2.4, 0.35, p2Z);
                r1.rotation.z -= dt * 6;
                r2.rotation.z -= dt * 6;

                spawnCd -= dt;
                if (spawnCd <= 0) {
                  spawnCd = 0.88;
                  const side: -1 | 1 = Math.random() < 0.5 ? 1 : -1;
                  for (const tr of [1, 2] as const) {
                    const m = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.72, 6), new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.35 }));
                    m.position.set(4.5, 0.36, (tr === 1 ? 2.2 : -2.2) + side * 0.95);
                    scene.add(m);
                    hazards.push({ x: 4.5, side, track: tr, mesh: m });
                  }
                }

                if (mode === 'vs_cpu') {
                  const inc = hazards.find((h) => h.track === 2 && h.x > -2.5 && h.x < -0.5);
                  if (inc && inc.side === p2Side) { p2Side = p2Side === 1 ? -1 : 1; }
                }

                for (let i = hazards.length - 1; i >= 0; i--) {
                  const hz = hazards[i];
                  hz.x -= dt * 6.2;
                  hz.mesh.position.x = hz.x;
                  if (Math.abs(hz.x + 2.4) < 0.48) {
                    if (hz.track === 1 && hz.side === p1Side) {
                      s2++; audio.playHit(); burst.spawn(-2.4, 0.4, p1Z, 0xff3b30, 10, 4);
                      scene.remove(hz.mesh); hazards.splice(i, 1); onScoreChange(s1, s2, 'Spike Hit!'); continue;
                    }
                    if (hz.track === 2 && hz.side === p2Side) {
                      s1++; audio.playHit(); burst.spawn(-2.4, 0.4, p2Z, 0x29b6f6, 10, 4);
                      scene.remove(hz.mesh); hazards.splice(i, 1); onScoreChange(s1, s2, 'Spike Hit!'); continue;
                    }
                  }
                  if (hz.x < -4.6) {
                    if (hz.track === 1) s1++; else s2++;
                    onScoreChange(s1, s2, 'First to 12 Cleared');
                    scene.remove(hz.mesh); hazards.splice(i, 1);
                  }
                }

                if (s1 >= 12 || s2 >= 12) {
                  done = true;
                  onGameOver(s1 >= 12 ? 1 : 2, s1 >= 12 ? 'Blue Wins Gravity Duel!' : mode === 'vs_cpu' ? 'CPU Wins Gravity Duel!' : 'Red Wins Gravity Duel!', s1, s2);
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
// 11. PAINT DUEL 3D — 3D Ink Splash Turf War (22s Timer)
// ─────────────────────────────────────────────────────────────────────────────
export const PaintDuel3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const joy1 = useRef({ x: 0, y: 0 });
  const joy2 = useRef({ x: 0, y: 0 });
  const splashRef = useRef<{ p1: boolean; p2: boolean }>({ p1: false, p2: false });

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU PAINTER"
      topControls={
        <div className="w-full flex items-center justify-between gap-2">
          <PhoneJoystick colorHex="#FF3B30" label="PAINT" flipped={flipTopPlayer} onChange={(x, y) => { joy2.current = { x, y }; }} />
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); splashRef.current.p2 = true; }} className="px-5 py-2.5 rounded-2xl bg-[#FF3B30] text-white font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">SPLASH!</button>
        </div>
      }
      bottomControls={
        <div className="w-full flex items-center justify-between gap-2">
          <PhoneJoystick colorHex="#29B6F6" label="PAINT" onChange={(x, y) => { joy1.current = { x, y }; }} />
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); splashRef.current.p1 = true; }} className="px-5 py-2.5 rounded-2xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">SPLASH!</button>
        </div>
      }
      centerContent={
        <div className="w-full h-full rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#18181B]">
          <TwoPlayer3DCanvas
            backgroundHex={0x18181b}
            fogHex={0x18181b}
            camPos={[0, 14.5, 1.4]}
            lookAt={[0, 0, 0]}
            fov={44}
            shadowBounds={8}
            deps={[roundKey, mode]}
            setup={({ scene }) => {
              const burst = createBurstPool(scene, 30, 0.14);
              const shadowTex = createRadialShadowTexture(0.45);
              const tiles: { x: number; z: number; owner: 0 | 1 | 2; mesh: THREE.Mesh }[] = [];
              const geo = new THREE.BoxGeometry(1.06, 0.18, 1.06);
              for (let r = 0; r < 9; r++) {
                for (let c = 0; c < 7; c++) {
                  const x = (c - 3) * 1.14;
                  const z = (r - 4) * 1.14;
                  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 }));
                  m.position.set(x, -0.09, z);
                  m.receiveShadow = true;
                  scene.add(m);
                  tiles.push({ x, z, owner: 0, mesh: m });
                }
              }

              const r1 = buildHeroRig3D(0x29b6f6, 0x0369a1, 'astro_bear', shadowTex, 0.9);
              const r2 = buildHeroRig3D(0xff3b30, 0x991b1b, 'blaze_fox', shadowTex, 0.9);
              scene.add(r1.root, r2.root);

              const p1 = { x: 0, z: 3.4, yaw: Math.PI / 2, cd: 0 };
              const p2 = { x: 0, z: -3.4, yaw: -Math.PI / 2, cd: 0 };
              let timeLeft = 22;
              let done = false;
              onScoreChange(0, 0, '22s Turf War!');

              const paintArea = (px: number, pz: number, radius: number, who: 1 | 2) => {
                const hex = who === 1 ? 0x29b6f6 : 0xff3b30;
                for (const t of tiles) {
                  if (Math.hypot(t.x - px, t.z - pz) < radius && t.owner !== who) {
                    t.owner = who;
                    (t.mesh.material as THREE.MeshStandardMaterial).color.setHex(hex);
                  }
                }
              };

              return (dt, elapsed) => {
                burst.update(dt);
                if (done) return;
                timeLeft = Math.max(0, timeLeft - dt);
                p1.cd = Math.max(0, p1.cd - dt);
                p2.cd = Math.max(0, p2.cd - dt);

                p1.x = THREE.MathUtils.clamp(p1.x + joy1.current.x * 5.6 * dt, -3.5, 3.5);
                p1.z = THREE.MathUtils.clamp(p1.z + joy1.current.y * 5.6 * dt, -4.6, 4.6);
                if (Math.hypot(joy1.current.x, joy1.current.y) > 0.1) p1.yaw = Math.atan2(-joy1.current.y, joy1.current.x);
                paintArea(p1.x, p1.z, 0.85, 1);

                let j2x = joy2.current.x;
                let j2y = joy2.current.y;
                if (mode === 'vs_cpu') {
                  j2x = Math.cos(elapsed * 1.9) * 0.9;
                  j2y = Math.sin(elapsed * 1.3) * 0.9;
                }
                p2.x = THREE.MathUtils.clamp(p2.x + j2x * 5.6 * dt, -3.5, 3.5);
                p2.z = THREE.MathUtils.clamp(p2.z + j2y * 5.6 * dt, -4.6, 4.6);
                if (Math.hypot(j2x, j2y) > 0.1) p2.yaw = Math.atan2(-j2y, j2x);
                paintArea(p2.x, p2.z, 0.85, 2);

                if (splashRef.current.p1) {
                  splashRef.current.p1 = false;
                  if (p1.cd <= 0) {
                    p1.cd = 1.4;
                    paintArea(p1.x, p1.z, 2.2, 1);
                    audio.playPaintSplash();
                    burst.spawn(p1.x, 0.4, p1.z, 0x29b6f6, 16, 6);
                  }
                }
                if (splashRef.current.p2) {
                  splashRef.current.p2 = false;
                  if (p2.cd <= 0) {
                    p2.cd = 1.4;
                    paintArea(p2.x, p2.z, 2.2, 2);
                    audio.playPaintSplash();
                    burst.spawn(p2.x, 0.4, p2.z, 0xff3b30, 16, 6);
                  }
                }

                animateHeroRig3D(r1, p1.x, 0, p1.z, p1.yaw, Math.hypot(joy1.current.x, joy1.current.y) * 5, elapsed, { alive: true });
                animateHeroRig3D(r2, p2.x, 0, p2.z, p2.yaw, Math.hypot(j2x, j2y) * 5, elapsed, { alive: true });

                const s1 = tiles.filter((t) => t.owner === 1).length;
                const s2 = tiles.filter((t) => t.owner === 2).length;
                onScoreChange(s1, s2, `${Math.ceil(timeLeft)}s Left`);

                if (timeLeft <= 0) {
                  done = true;
                  const w = s1 === s2 ? 'draw' : s1 > s2 ? 1 : 2;
                  onGameOver(w, w === 'draw' ? 'Tie Paint Turf!' : w === 1 ? 'Blue Painted Most!' : mode === 'vs_cpu' ? 'CPU Painted Most!' : 'Red Painted Most!', s1, s2);
                }
              };
            }}
          />
        </div>
      }
    />
  );
};
