import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { createBurstPool, createRadialShadowTexture } from '../../three/arcadeThree';
import { buildKartRig3D } from '../../three/arcade3dParts';
import { DualPromptOverlay } from '../components/DualPromptOverlay';
import { PhoneJoystick } from '../components/PhoneJoystick';
import { SplitPhoneFrame } from '../components/SplitPhoneFrame';
import { TwoPlayerGameProps } from '../TwoPlayerProps';
import { TwoPlayer3DCanvas } from './TwoPlayer3DHost';

// ─────────────────────────────────────────────────────────────────────────────
// 20. CHAIN POP 3D — 3D Glossy Color Orb Cascade (First to 15)
// ─────────────────────────────────────────────────────────────────────────────
const CHAIN_COLORS = [
  { name: 'RED', hex: '#EF4444', num: 0xef4444 },
  { name: 'BLUE', hex: '#3B82F6', num: 0x3b82f6 },
  { name: 'GREEN', hex: '#22C55E', num: 0x22c55e },
  { name: 'YELLOW', hex: '#FACC15', num: 0xfacc15 },
];

export const ChainPop3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const [targetIdx, setTargetIdx] = useState(0);
  const stateRef = useRef({ s1: 0, s2: 0, done: false, target: 0 });

  useEffect(() => {
    const t = Math.floor(Math.random() * 4);
    stateRef.current = { s1: 0, s2: 0, done: false, target: t };
    setTargetIdx(t);
    onScoreChange(0, 0, 'First to 15 Matching Pops');
  }, [roundKey, mode, onScoreChange]);

  const pop = useCallback((who: 1 | 2, cIdx: number) => {
    if (stateRef.current.done) return;
    if (cIdx === stateRef.current.target) {
      if (who === 1) stateRef.current.s1++; else stateRef.current.s2++;
      audio.playBounce();
      const nt = Math.floor(Math.random() * 4);
      stateRef.current.target = nt;
      setTargetIdx(nt);
    } else {
      if (who === 1) stateRef.current.s1 = Math.max(0, stateRef.current.s1 - 1);
      else stateRef.current.s2 = Math.max(0, stateRef.current.s2 - 1);
      audio.playHit();
    }
    const { s1, s2 } = stateRef.current;
    onScoreChange(s1, s2, 'First to 15');
    if (s1 >= 15 || s2 >= 15) {
      stateRef.current.done = true;
      onGameOver(s1 >= 15 ? 1 : 2, s1 >= 15 ? 'Blue Wins Chain Pop!' : mode === 'vs_cpu' ? 'CPU Wins Chain Pop!' : 'Red Wins Chain Pop!', s1, s2);
    }
  }, [audio, mode, onScoreChange, onGameOver]);

  useEffect(() => {
    if (mode !== 'vs_cpu' || stateRef.current.done) return;
    const t = setTimeout(() => pop(2, stateRef.current.target), 1050 + Math.random() * 450);
    return () => clearTimeout(t);
  }, [targetIdx, mode, pop]);

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU POPPER"
      topControls={
        <div className="w-full grid grid-cols-4 gap-1.5">
          {CHAIN_COLORS.map((c, idx) => (
            <button key={c.name} onPointerDown={(e) => { e.preventDefault(); audio.unlock(); pop(2, idx); }} style={{ backgroundColor: c.hex }} className="py-2.5 rounded-xl text-zinc-950 font-display font-bold text-xs border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">{c.name}</button>
          ))}
        </div>
      }
      bottomControls={
        <div className="w-full grid grid-cols-4 gap-1.5">
          {CHAIN_COLORS.map((c, idx) => (
            <button key={c.name} onPointerDown={(e) => { e.preventDefault(); audio.unlock(); pop(1, idx); }} style={{ backgroundColor: c.hex }} className="py-2.5 rounded-xl text-zinc-950 font-display font-bold text-xs border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">{c.name}</button>
          ))}
        </div>
      }
      centerContent={
        <div className="relative w-full h-full rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#0F172A]">
          <TwoPlayer3DCanvas
            backgroundHex={0x0f172a}
            fogHex={0x0f172a}
            camPos={[0, 7.2, 6.2]}
            lookAt={[0, 0.3, 0]}
            fov={42}
            shadowBounds={6}
            deps={[roundKey, mode]}
            setup={({ scene }) => {
              const orbs: THREE.Mesh[] = [];
              for (let i = 0; i < 4; i++) {
                const m = new THREE.Mesh(
                  new THREE.SphereGeometry(0.55, 16, 12),
                  new THREE.MeshStandardMaterial({ color: CHAIN_COLORS[i].num, emissive: CHAIN_COLORS[i].num, emissiveIntensity: 0.25 }),
                );
                m.position.set((i - 1.5) * 1.6, 0.55, 0);
                scene.add(m);
                orbs.push(m);
              }
              return (dt, elapsed) => {
                void dt;
                orbs.forEach((m, i) => {
                  const active = i === stateRef.current.target;
                  const s = active ? 1.48 : 0.85;
                  m.scale.setScalar(s);
                  m.position.y = active ? 1.05 + Math.sin(elapsed * 8) * 0.14 : 0.5;
                });
              };
            }}
          />
          <DualPromptOverlay
            mode={mode}
            flipTopPlayer={flipTopPlayer}
            variant="status"
            text={
              <span>
                POP: <span style={{ color: CHAIN_COLORS[targetIdx].hex }}>{CHAIN_COLORS[targetIdx].name}</span>
              </span>
            }
          />
        </div>
      }
    />
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 21. WORD BLITZ 3D — Twin Trophy Kart Word Race (First to 7)
// ─────────────────────────────────────────────────────────────────────────────
const WORD_LIST = ['BOOST', 'TURBO', 'SPARK', 'BLAZE', 'CROWN', 'ARENA', 'LASER', 'DRIFT', 'PIXEL', 'POWER', 'FLASH', 'RALLY'];

interface WordQ { target: string; opts: string[]; }
function nextWord(): WordQ {
  const target = WORD_LIST[Math.floor(Math.random() * WORD_LIST.length)];
  const opts = [target];
  while (opts.length < 3) {
    const cand = WORD_LIST[Math.floor(Math.random() * WORD_LIST.length)];
    if (!opts.includes(cand)) opts.push(cand);
  }
  return { target, opts: opts.sort(() => Math.random() - 0.5) };
}

export const WordBlitz3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const [wq, setWq] = useState<WordQ>(nextWord);
  const scoresRef = useRef({ s1: 0, s2: 0, done: false });

  useEffect(() => {
    scoresRef.current = { s1: 0, s2: 0, done: false };
    setWq(nextWord());
    onScoreChange(0, 0, 'First to 7 Words');
  }, [roundKey, mode, onScoreChange]);

  const pick = useCallback((who: 1 | 2, w: string) => {
    if (scoresRef.current.done) return;
    if (w === wq.target) {
      if (who === 1) scoresRef.current.s1++; else scoresRef.current.s2++;
      audio.playCoin();
    } else {
      if (who === 1) scoresRef.current.s1 = Math.max(0, scoresRef.current.s1 - 1);
      else scoresRef.current.s2 = Math.max(0, scoresRef.current.s2 - 1);
      audio.playHit();
    }
    const { s1, s2 } = scoresRef.current;
    onScoreChange(s1, s2, 'First to 7 Words');
    if (s1 >= 7 || s2 >= 7) {
      scoresRef.current.done = true;
      onGameOver(s1 >= 7 ? 1 : 2, s1 >= 7 ? 'Blue Wins Word Blitz!' : mode === 'vs_cpu' ? 'CPU Wins Word Blitz!' : 'Red Wins Word Blitz!', s1, s2);
    } else {
      setWq(nextWord());
    }
  }, [wq.target, audio, mode, onScoreChange, onGameOver]);

  useEffect(() => {
    if (mode !== 'vs_cpu' || scoresRef.current.done) return;
    const t = setTimeout(() => pick(2, wq.target), 1450 + Math.random() * 650);
    return () => clearTimeout(t);
  }, [wq, mode, pick]);

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU READER"
      topControls={
        <div className="w-full grid grid-cols-3 gap-2">
          {wq.opts.map((w) => (
            <button key={w} onPointerDown={(e) => { e.preventDefault(); audio.unlock(); pick(2, w); }} className="py-2.5 rounded-xl bg-[#FF3B30] text-white font-display font-bold text-xs border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">{w}</button>
          ))}
        </div>
      }
      bottomControls={
        <div className="w-full grid grid-cols-3 gap-2">
          {wq.opts.map((w) => (
            <button key={w} onPointerDown={(e) => { e.preventDefault(); audio.unlock(); pick(1, w); }} className="py-2.5 rounded-xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-xs border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">{w}</button>
          ))}
        </div>
      }
      centerContent={
        <div className="relative w-full h-full rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#1E1B4B]">
          <TwoPlayer3DCanvas
            backgroundHex={0x1e1b4b}
            fogHex={0x1e1b4b}
            camPos={[0, 10.2, 5.2]}
            lookAt={[0, 0.2, 0]}
            fov={42}
            minWorldWidth={8.4}
            shadowBounds={7}
            deps={[roundKey, mode]}
            setup={({ scene }) => {
              const shadowTex = createRadialShadowTexture(0.45);
              const track = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.25, 4.2), new THREE.MeshStandardMaterial({ color: 0x334155 }));
              track.position.y = -0.15;
              const finish = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.28, 4.2), new THREE.MeshStandardMaterial({ color: 0xfacc15 }));
              finish.position.set(2.6, 0.02, 0);
              scene.add(track, finish);

              const k1 = buildKartRig3D(0x29b6f6, shadowTex);
              const k2 = buildKartRig3D(0xff3b30, shadowTex);
              scene.add(k1, k2);
              return (dt) => {
                void dt;
                k1.position.set(-2.6 + (scoresRef.current.s1 / 7) * 5.2, 0.1, 1.0);
                k2.position.set(-2.6 + (scoresRef.current.s2 / 7) * 5.2, 0.1, -1.0);
              };
            }}
          />
          <DualPromptOverlay mode={mode} flipTopPlayer={flipTopPlayer} text={wq.target} variant="card" />
        </div>
      }
    />
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 22. HOOK GRAB 3D — Gold Mine Claw Dig (First to 12 Gold)
// ─────────────────────────────────────────────────────────────────────────────
export const HookGrab3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const dropRef = useRef<{ p1: boolean; p2: boolean }>({ p1: false, p2: false });

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU MINER"
      topControls={
        <div className="w-full flex justify-center">
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); dropRef.current.p2 = true; }} className="w-full max-w-xs py-3 rounded-2xl bg-[#FF3B30] text-white font-display font-bold text-base border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">DROP CLAW!</button>
        </div>
      }
      bottomControls={
        <div className="w-full flex justify-center">
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); dropRef.current.p1 = true; }} className="w-full max-w-xs py-3 rounded-2xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-base border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">DROP CLAW!</button>
        </div>
      }
      centerContent={
        <div className="w-full h-full rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#291D12]">
          <TwoPlayer3DCanvas
            backgroundHex={0x291d12}
            fogHex={0x291d12}
            camPos={[0, 14.5, 1.8]}
            lookAt={[0, 0, 0]}
            fov={44}
            shadowBounds={8}
            deps={[roundKey, mode]}
            setup={({ scene }) => {
              const burst = createBurstPool(scene, 28, 0.14);
              const cavern = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.25, 11.4), new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.9 }));
              cavern.position.y = -0.14;
              scene.add(cavern);

              const makeClaw = (hex: number) => {
                const g = new THREE.Group();
                const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.45, 12), new THREE.MeshStandardMaterial({ color: hex }));
                g.add(pod);
                scene.add(g);
                return g;
              };
              const c1M = makeClaw(0x29b6f6);
              const c2M = makeClaw(0xff3b30);

              interface Ore { x: number; z: number; val: number; mesh: THREE.Mesh }
              const ores: Ore[] = [];
              const spawnOre = () => {
                const big = Math.random() < 0.3;
                const val = big ? 3 : 1;
                const m = new THREE.Mesh(
                  new THREE.DodecahedronGeometry(big ? 0.48 : 0.32, 0),
                  new THREE.MeshStandardMaterial({ color: big ? 0x10b981 : 0xfacc15, emissive: big ? 0x047857 : 0xca8a04, emissiveIntensity: 0.35 }),
                );
                const x = (Math.random() - 0.5) * 6.4;
                const z = (Math.random() - 0.5) * 3.8;
                m.position.set(x, 0.35, z);
                scene.add(m);
                ores.push({ x, z, val, mesh: m });
              };
              for (let i = 0; i < 8; i++) spawnOre();

              const h1 = { x: 0, z: 4.5, dir: -1, state: 'idle' as 'idle' | 'extend' | 'retract', angle: 0, grabVal: 0 };
              const h2 = { x: 0, z: -4.5, dir: 1, state: 'idle' as 'idle' | 'extend' | 'retract', angle: 0, grabVal: 0 };
              let s1 = 0; let s2 = 0; let cpuWait = 0.8; let done = false;
              onScoreChange(0, 0, 'First to 12 Gold');

              return (dt) => {
                burst.update(dt);
                while (ores.length < 8) spawnOre();
                if (done) return;

                if (dropRef.current.p1) { dropRef.current.p1 = false; if (h1.state === 'idle') { h1.state = 'extend'; audio.playDash(); } }
                if (dropRef.current.p2) { dropRef.current.p2 = false; if (h2.state === 'idle') { h2.state = 'extend'; audio.playDash(); } }

                if (mode === 'vs_cpu' && h2.state === 'idle') {
                  cpuWait -= dt;
                  if (cpuWait <= 0) { cpuWait = 0.9 + Math.random() * 0.8; h2.state = 'extend'; }
                }

                const stepHook = (h: typeof h1, owner: 1 | 2, mesh: THREE.Group, baseZ: number) => {
                  if (h.state === 'idle') {
                    h.angle += dt * 1.9;
                    h.x = Math.sin(h.angle) * 2.8;
                    h.z = baseZ;
                  } else if (h.state === 'extend') {
                    h.z += h.dir * 8.2 * dt;
                    for (let i = ores.length - 1; i >= 0; i--) {
                      const o = ores[i];
                      if (Math.hypot(h.x - o.x, h.z - o.z) < 0.72) {
                        h.grabVal = o.val;
                        h.state = 'retract';
                        audio.playCoin();
                        burst.spawn(o.x, 0.4, o.z, 0xfacc15, 10, 4);
                        scene.remove(o.mesh);
                        ores.splice(i, 1);
                        break;
                      }
                    }
                    if (Math.abs(h.z) < 0.25 || (owner === 1 && h.z < -2.2) || (owner === 2 && h.z > 2.2)) {
                      h.state = 'retract';
                    }
                  } else {
                    h.z -= h.dir * 9.0 * dt;
                    if ((owner === 1 && h.z >= baseZ) || (owner === 2 && h.z <= baseZ)) {
                      h.z = baseZ;
                      if (h.grabVal > 0) {
                        if (owner === 1) s1 += h.grabVal; else s2 += h.grabVal;
                        h.grabVal = 0;
                        audio.playScore();
                        onScoreChange(s1, s2, 'First to 12 Gold');
                        if (s1 >= 12 || s2 >= 12) {
                          done = true;
                          onGameOver(s1 >= 12 ? 1 : 2, s1 >= 12 ? 'Blue Wins Gold Claw!' : mode === 'vs_cpu' ? 'CPU Wins Gold Claw!' : 'Red Wins Gold Claw!', s1, s2);
                        }
                      }
                      h.state = 'idle';
                    }
                  }
                  mesh.position.set(h.x, 0.45, h.z);
                };

                stepHook(h1, 1, c1M, 4.4);
                stepHook(h2, 2, c2M, -4.4);
              };
            }}
          />
        </div>
      }
    />
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 23. PIANO CLASH 3D — Twin 4-Lane 3D Piano Stage (First to 20 Notes)
// ─────────────────────────────────────────────────────────────────────────────
export const PianoClash3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const [lanes, setLanes] = useState({ p1: 0, p2: 1 });
  const ref = useRef({ s1: 0, s2: 0, p1Lane: 0, p2Lane: 1, done: false });

  useEffect(() => {
    const a = Math.floor(Math.random() * 4);
    const b = Math.floor(Math.random() * 4);
    ref.current = { s1: 0, s2: 0, p1Lane: a, p2Lane: b, done: false };
    setLanes({ p1: a, p2: b });
    onScoreChange(0, 0, 'First to 20 Notes');
  }, [roundKey, mode, onScoreChange]);

  const hitKey = useCallback((who: 1 | 2, lane: number) => {
    if (ref.current.done) return;
    const target = who === 1 ? ref.current.p1Lane : ref.current.p2Lane;
    if (lane === target) {
      if (who === 1) { ref.current.s1++; ref.current.p1Lane = Math.floor(Math.random() * 4); }
      else { ref.current.s2++; ref.current.p2Lane = Math.floor(Math.random() * 4); }
      audio.playCoin();
    } else {
      if (who === 1) ref.current.s1 = Math.max(0, ref.current.s1 - 1);
      else ref.current.s2 = Math.max(0, ref.current.s2 - 1);
      audio.playHit();
    }
    setLanes({ p1: ref.current.p1Lane, p2: ref.current.p2Lane });
    onScoreChange(ref.current.s1, ref.current.s2, 'First to 20 Notes');
    if (ref.current.s1 >= 20 || ref.current.s2 >= 20) {
      ref.current.done = true;
      onGameOver(ref.current.s1 >= 20 ? 1 : 2, ref.current.s1 >= 20 ? 'Blue Wins Piano Clash!' : mode === 'vs_cpu' ? 'CPU Wins Piano Clash!' : 'Red Wins Piano Clash!', ref.current.s1, ref.current.s2);
    }
  }, [audio, mode, onScoreChange, onGameOver]);

  useEffect(() => {
    if (mode !== 'vs_cpu' || ref.current.done) return;
    const t = setTimeout(() => hitKey(2, ref.current.p2Lane), 650 + Math.random() * 350);
    return () => clearTimeout(t);
  }, [lanes.p2, mode, hitKey]);

  const laneBtns = [0, 1, 2, 3];

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU PIANIST"
      topControls={
        <div className="w-full grid grid-cols-4 gap-1.5">
          {laneBtns.map((i) => (
            <button key={i} onPointerDown={(e) => { e.preventDefault(); audio.unlock(); hitKey(2, i); }} className={`py-2.5 rounded-xl font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer ${lanes.p2 === i ? 'bg-amber-300 text-zinc-950' : 'bg-[#FF3B30] text-white'}`}>♪ {i + 1}</button>
          ))}
        </div>
      }
      bottomControls={
        <div className="w-full grid grid-cols-4 gap-1.5">
          {laneBtns.map((i) => (
            <button key={i} onPointerDown={(e) => { e.preventDefault(); audio.unlock(); hitKey(1, i); }} className={`py-2.5 rounded-xl font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer ${lanes.p1 === i ? 'bg-amber-300 text-zinc-950' : 'bg-[#29B6F6] text-zinc-950'}`}>♪ {i + 1}</button>
          ))}
        </div>
      }
      centerContent={
        <div className="w-full h-full rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#0B1020]">
          <TwoPlayer3DCanvas
            backgroundHex={0x0b1020}
            fogHex={0x0b1020}
            camPos={[0, 11.5, 4.2]}
            lookAt={[0, 0, 0]}
            fov={42}
            shadowBounds={6}
            deps={[roundKey, mode]}
            setup={({ scene }) => {
              const p1Keys: THREE.Mesh[] = [];
              const p2Keys: THREE.Mesh[] = [];
              const geo = new THREE.BoxGeometry(1.3, 0.45, 2.8);
              for (let i = 0; i < 4; i++) {
                const x = (i - 1.5) * 1.55;
                const m1 = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x38bdf8 }));
                m1.position.set(x, 0.2, 2.1);
                const m2 = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xf43f5e }));
                m2.position.set(x, 0.2, -2.1);
                scene.add(m1, m2);
                p1Keys.push(m1);
                p2Keys.push(m2);
              }
              return () => {
                p1Keys.forEach((m, i) => {
                  const act = i === ref.current.p1Lane;
                  (m.material as THREE.MeshStandardMaterial).color.setHex(act ? 0xfacc15 : 0x1e293b);
                  m.position.y = act ? 0.55 : 0.15;
                });
                p2Keys.forEach((m, i) => {
                  const act = i === ref.current.p2Lane;
                  (m.material as THREE.MeshStandardMaterial).color.setHex(act ? 0xfacc15 : 0x1e293b);
                  m.position.y = act ? 0.55 : 0.15;
                });
              };
            }}
          />
        </div>
      }
    />
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 24. BOMB SWEEPER 3D — 3D 5x4 Treasure & Bomb Dig Board
// ─────────────────────────────────────────────────────────────────────────────
export const BombSweeper3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const [banner, setBanner] = useState('BLUE TURN · TAP STONE SLAB TO DIG!');
  const rayRef = useRef<((cx: number, cy: number, y?: number) => { x: number; z: number } | null) | null>(null);
  const tapSlabRef = useRef<(idx: number) => void>(() => {});

  return (
    <div
      className="relative w-full h-full max-w-2xl rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#1C1917] select-none touch-none"
      onPointerDown={(e) => {
        audio.unlock();
        const pt = rayRef.current?.(e.clientX, e.clientY, 0.15);
        if (!pt) return;
        const c = Math.floor((pt.x + 3.75) / 1.5);
        const r = Math.floor((pt.z + 3.0) / 1.5);
        if (r >= 0 && r < 4 && c >= 0 && c < 5) tapSlabRef.current(r * 5 + c);
      }}
    >
      <TwoPlayer3DCanvas
        backgroundHex={0x1c1917}
        fogHex={0x1c1917}
        camPos={[0, 12.2, 2.2]}
        lookAt={[0, 0, 0]}
        fov={42}
        minWorldWidth={9.4}
        shadowBounds={7}
        deps={[roundKey, mode]}
        setup={({ scene, raycastFloor }) => {
          rayRef.current = raycastFloor;
          const burst = createBurstPool(scene, 28, 0.14);

          const kinds: ('gem' | 'crown' | 'bomb')[] = [
            'crown', 'crown', 'crown',
            'bomb', 'bomb', 'bomb', 'bomb',
            ...Array<'gem'>(13).fill('gem'),
          ];
          for (let i = kinds.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [kinds[i], kinds[j]] = [kinds[j], kinds[i]];
          }

          const slabs: { opened: boolean; kind: 'gem' | 'crown' | 'bomb'; mesh: THREE.Mesh; reveal: THREE.Mesh }[] = [];
          const slabGeo = new THREE.BoxGeometry(1.26, 0.25, 1.26);
          for (let i = 0; i < 20; i++) {
            const r = Math.floor(i / 5);
            const c = i % 5;
            const x = (c - 2) * 1.5;
            const z = (r - 1.5) * 1.5;
            const k = kinds[i];
            const mesh = new THREE.Mesh(slabGeo, new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.7 }));
            mesh.position.set(x, 0.12, z);
            const reveal = new THREE.Mesh(
              k === 'bomb' ? new THREE.SphereGeometry(0.38, 10, 8) : new THREE.OctahedronGeometry(0.38, 0),
              new THREE.MeshStandardMaterial({
                color: k === 'crown' ? 0xfacc15 : k === 'bomb' ? 0xef4444 : 0x38bdf8,
                emissive: k === 'crown' ? 0xca8a04 : k === 'bomb' ? 0x991b1b : 0x0284c7,
                emissiveIntensity: 0.45,
              }),
            );
            reveal.position.set(x, 0.38, z);
            reveal.visible = false;
            scene.add(mesh, reveal);
            slabs.push({ opened: false, kind: k, mesh, reveal });
          }

          let turn: 1 | 2 = 1;
          let s1 = 0; let s2 = 0; let left = 20; let cpuWait = 0.6; let done = false;
          onScoreChange(0, 0, 'Dig 20 Slabs · Avoid Bombs!');

          const dig = (idx: number) => {
            if (done) return;
            const sl = slabs[idx];
            if (!sl || sl.opened) return;
            sl.opened = true;
            sl.mesh.visible = false;
            sl.reveal.visible = true;
            left--;
            if (sl.kind === 'bomb') {
              if (turn === 1) s1 = Math.max(0, s1 - 2); else s2 = Math.max(0, s2 - 2);
              audio.playExplosion();
              burst.spawn(sl.reveal.position.x, 0.5, sl.reveal.position.z, 0xef4444, 14, 5);
            } else {
              const pts = sl.kind === 'crown' ? 3 : 1;
              if (turn === 1) s1 += pts; else s2 += pts;
              audio.playCoin();
              burst.spawn(sl.reveal.position.x, 0.5, sl.reveal.position.z, sl.kind === 'crown' ? 0xfacc15 : 0x38bdf8, 10, 4.5);
            }
            onScoreChange(s1, s2, `${left} Slabs Left`);
            if (left <= 0) {
              done = true;
              const w = s1 === s2 ? 'draw' : s1 > s2 ? 1 : 2;
              onGameOver(w, w === 'draw' ? 'Tie Gem Dig!' : w === 1 ? 'Blue Wins Bomb Sweeper!' : mode === 'vs_cpu' ? 'CPU Wins Bomb Sweeper!' : 'Red Wins Bomb Sweeper!', s1, s2);
            } else {
              turn = turn === 1 ? 2 : 1;
              setBanner(`${turn === 1 ? 'BLUE' : mode === 'vs_cpu' ? 'CPU' : 'RED'} TURN · TAP A SLAB!`);
            }
          };

          tapSlabRef.current = (idx) => {
            if (mode === 'vs_cpu' && turn === 2) return;
            dig(idx);
          };

          return (dt, elapsed) => {
            burst.update(dt);
            for (const s of slabs) if (s.reveal.visible) s.reveal.rotation.y = elapsed * 2.4;
            if (!done && mode === 'vs_cpu' && turn === 2) {
              cpuWait -= dt;
              if (cpuWait <= 0) {
                cpuWait = 0.55;
                const avail = slabs.map((s, i) => (!s.opened ? i : -1)).filter((i) => i >= 0);
                if (avail.length > 0) dig(avail[Math.floor(Math.random() * avail.length)]);
              }
            }
          };
        }}
      />
      <DualPromptOverlay mode={mode} flipTopPlayer={flipTopPlayer} text={banner} variant="status" />
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 25. CANNON ANGLE 3D — 3D Fortress Parabolic Artillery (First to 3 Hits)
// ─────────────────────────────────────────────────────────────────────────────
export const CannonAngle3D: React.FC<TwoPlayerGameProps> = ({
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
      cpuLabel="CPU GUNNER"
      topControls={
        <div className="w-full flex items-center justify-between gap-2">
          <PhoneJoystick colorHex="#FF3B30" label="AIM" flipped={flipTopPlayer} onChange={(x, y) => { joy2.current = { x, y }; }} />
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); fireRef.current.p2 = true; }} className="px-5 py-2.5 rounded-2xl bg-[#FF3B30] text-white font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">FIRE!</button>
        </div>
      }
      bottomControls={
        <div className="w-full flex items-center justify-between gap-2">
          <PhoneJoystick colorHex="#29B6F6" label="AIM" onChange={(x, y) => { joy1.current = { x, y }; }} />
          <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); fireRef.current.p1 = true; }} className="px-5 py-2.5 rounded-2xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">FIRE!</button>
        </div>
      }
      centerContent={
        <div className="w-full h-full rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#1E3A5F]">
          <TwoPlayer3DCanvas
            backgroundHex={0x1e3a5f}
            fogHex={0x1e3a5f}
            camPos={[8.5, 9.2, 6.2]}
            lookAt={[0, 0.5, 0]}
            fov={44}
            shadowBounds={8}
            deps={[roundKey, mode]}
            setup={({ scene }) => {
              const burst = createBurstPool(scene, 30, 0.14);
              const floor = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.3, 11.4), new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.75 }));
              floor.position.y = -0.15;
              const hill = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.35, 1.4), new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.85 }));
              hill.position.set(0, 0.65, 0);
              scene.add(floor, hill);

              const makeFort = (hex: number, z: number) => {
                const g = new THREE.Group();
                const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.9, 1.1, 12), new THREE.MeshStandardMaterial({ color: hex }));
                tower.position.y = 0.55;
                const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.1, 10), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
                barrel.position.set(0, 1.05, z > 0 ? -0.45 : 0.45);
                barrel.rotation.x = z > 0 ? -Math.PI / 3.2 : Math.PI / 3.2;
                g.add(tower, barrel);
                g.position.set(0, 0, z);
                scene.add(g);
                return { g, barrel };
              };
              const f1 = makeFort(0x29b6f6, 4.2);
              const f2 = makeFort(0xff3b30, -4.2);

              const balls: { x: number; y: number; z: number; vx: number; vy: number; vz: number; owner: 1 | 2; mesh: THREE.Mesh }[] = [];
              let p1X = 0; let p2X = 0;
              let s1 = 0; let s2 = 0; let cpuCd = 1.4; let done = false;
              onScoreChange(0, 0, 'First to 3 Direct Hits');

              const shoot = (owner: 1 | 2, x: number, z: number, aimX: number, powerAdj: number) => {
                const m = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
                scene.add(m);
                const spd = 8.4 + powerAdj * 2.4;
                balls.push({
                  x,
                  y: 1.25,
                  z,
                  vx: aimX * 3.5,
                  vy: 6.4 + powerAdj * 1.4,
                  vz: owner === 1 ? -spd : spd,
                  owner,
                  mesh: m,
                });
                audio.playExplosion();
              };

              return (dt, elapsed) => {
                burst.update(dt);
                if (done) return;

                p1X = THREE.MathUtils.clamp(p1X + joy1.current.x * 3.2 * dt, -2.5, 2.5);
                f1.g.position.x = p1X;
                let j2x = joy2.current.x;
                if (mode === 'vs_cpu') {
                  j2x = Math.cos(elapsed * 1.1) * 0.6;
                  cpuCd -= dt;
                  if (cpuCd <= 0) {
                    cpuCd = 1.5;
                    shoot(2, p2X, -4.0, (p1X - p2X) * 0.14, 0.2);
                  }
                }
                p2X = THREE.MathUtils.clamp(p2X + j2x * 3.2 * dt, -2.5, 2.5);
                f2.g.position.x = p2X;

                if (fireRef.current.p1) { fireRef.current.p1 = false; shoot(1, p1X, 4.0, joy1.current.x, -joy1.current.y); }
                if (fireRef.current.p2) { fireRef.current.p2 = false; shoot(2, p2X, -4.0, j2x, flipTopPlayer ? joy2.current.y : -joy2.current.y); }

                for (let i = balls.length - 1; i >= 0; i--) {
                  const b = balls[i];
                  b.vy -= 12.5 * dt;
                  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
                  b.mesh.position.set(b.x, b.y, b.z);

                  const hitHill = Math.abs(b.z) < 0.75 && b.y < 1.35;
                  let hit = false;
                  if (b.owner === 1 && Math.hypot(b.x - p2X, b.z + 4.2) < 1.0 && b.y < 1.45) {
                    s1++; hit = true; audio.playExplosion(); burst.spawn(p2X, 1.0, -4.2, 0x29b6f6, 16, 6); onScoreChange(s1, s2, 'DIRECT HIT!');
                  } else if (b.owner === 2 && Math.hypot(b.x - p1X, b.z - 4.2) < 1.0 && b.y < 1.45) {
                    s2++; hit = true; audio.playExplosion(); burst.spawn(p1X, 1.0, 4.2, 0xff3b30, 16, 6); onScoreChange(s1, s2, 'DIRECT HIT!');
                  }
                  if (hit || hitHill || b.y <= 0 || Math.abs(b.z) > 6.2) {
                    if (b.y <= 0) burst.spawn(b.x, 0.2, b.z, 0xfacc15, 6, 3);
                    scene.remove(b.mesh);
                    balls.splice(i, 1);
                  }
                }

                if (s1 >= 3 || s2 >= 3) {
                  done = true;
                  onGameOver(s1 >= 3 ? 1 : 2, s1 >= 3 ? 'Blue Wins Cannon Angle!' : mode === 'vs_cpu' ? 'CPU Wins Cannon Angle!' : 'Red Wins Cannon Angle!', s1, s2);
                }
              };
            }}
          />
        </div>
      }
    />
  );
};
