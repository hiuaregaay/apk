import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { createBurstPool, createRadialShadowTexture } from '../../three/arcadeThree';
import { animateHeroRig3D, buildHeroRig3D } from '../../three/arcade3dParts';
import { DualPromptOverlay } from '../components/DualPromptOverlay';
import { SplitPhoneFrame } from '../components/SplitPhoneFrame';
import { TwoPlayerGameProps } from '../TwoPlayerProps';
import { TwoPlayer3DCanvas } from './TwoPlayer3DHost';

// ─────────────────────────────────────────────────────────────────────────────
// 12. MEMORY MATCH 3D — 3D Flipping Pair Tiles on Felt Board
// ─────────────────────────────────────────────────────────────────────────────
export const MemoryMatch3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const [banner, setBanner] = useState('BLUE TURN · TAP TWO CARDS');
  const rayRef = useRef<((cx: number, cy: number, y?: number) => { x: number; z: number } | null) | null>(null);
  const tapCardRef = useRef<(idx: number) => void>(() => {});

  return (
    <div
      className="relative w-full h-full max-w-2xl rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#064E3B] select-none touch-none"
      onPointerDown={(e) => {
        audio.unlock();
        const pt = rayRef.current?.(e.clientX, e.clientY, 0.14);
        if (!pt) return;
        const c = Math.floor((pt.x + 3.4) / 1.7);
        const r = Math.floor((pt.z + 3.4) / 1.7);
        if (r >= 0 && r < 4 && c >= 0 && c < 4) tapCardRef.current(r * 4 + c);
      }}
    >
      <TwoPlayer3DCanvas
        backgroundHex={0x064e3b}
        fogHex={0x064e3b}
        camPos={[0, 12.2, 1.8]}
        lookAt={[0, 0, 0]}
        fov={42}
        minWorldWidth={9.2}
        shadowBounds={6}
        deps={[roundKey, mode]}
        setup={({ scene, raycastFloor }) => {
          rayRef.current = raycastFloor;
          const burst = createBurstPool(scene, 28, 0.14);
          const board = new THREE.Mesh(
            new THREE.BoxGeometry(7.6, 0.3, 7.6),
            new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.7 }),
          );
          board.position.y = -0.15;
          board.receiveShadow = true;
          scene.add(board);

          const colors = [0xef4444, 0x3b82f6, 0x22c55e, 0xfacc15, 0xa855f7, 0xf97316, 0xec4899, 0x06b6d4];
          const pairIds = [...Array(8).keys(), ...Array(8).keys()];
          for (let i = pairIds.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [pairIds[i], pairIds[j]] = [pairIds[j], pairIds[i]];
          }

          interface Card3D { id: number; matched: boolean; faceUp: boolean; rotX: number; group: THREE.Group; x: number; z: number; }
          const cards: Card3D[] = [];
          const tileGeo = new THREE.BoxGeometry(1.36, 0.18, 1.36);
          const backMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.35 });

          for (let i = 0; i < 16; i++) {
            const r = Math.floor(i / 4);
            const c = i % 4;
            const x = (c - 1.5) * 1.7;
            const z = (r - 1.5) * 1.7;
            const g = new THREE.Group();
            const slab = new THREE.Mesh(tileGeo, backMat);
            slab.castShadow = true;
            const gem = new THREE.Mesh(
              new THREE.OctahedronGeometry(0.38, 0),
              new THREE.MeshStandardMaterial({ color: colors[pairIds[i]], emissive: colors[pairIds[i]], emissiveIntensity: 0.25 }),
            );
            gem.position.y = -0.16;
            g.add(slab, gem);
            g.position.set(x, 0.16, z);
            scene.add(g);
            cards.push({ id: pairIds[i], matched: false, faceUp: false, rotX: 0, group: g, x, z });
          }

          let turn: 1 | 2 = 1;
          let picked: number[] = [];
          let resolveWait = 0;
          let s1 = 0; let s2 = 0;
          let cpuWait = 0.6;
          let done = false;
          const seen = new Map<number, number>();
          onScoreChange(0, 0, '8 Pairs Total');

          const pick = (idx: number) => {
            if (done || resolveWait > 0) return;
            const card = cards[idx];
            if (!card || card.matched || card.faceUp) return;
            card.faceUp = true;
            seen.set(idx, card.id);
            picked.push(idx);
            audio.playWoodTap();
            if (picked.length === 2) {
              resolveWait = 0.72;
            }
          };

          tapCardRef.current = (idx) => {
            if (mode === 'vs_cpu' && turn === 2) return;
            pick(idx);
          };

          return (dt) => {
            burst.update(dt);
            for (const c of cards) {
              const targetRot = c.faceUp || c.matched ? Math.PI : 0;
              c.rotX = THREE.MathUtils.lerp(c.rotX, targetRot, Math.min(1, dt * 14));
              c.group.rotation.x = c.rotX;
              c.group.position.y = 0.16 + Math.sin(c.rotX) * 0.45;
            }
            if (done) return;

            if (resolveWait > 0) {
              resolveWait -= dt;
              if (resolveWait <= 0 && picked.length === 2) {
                const a = cards[picked[0]];
                const b = cards[picked[1]];
                if (a.id === b.id) {
                  a.matched = b.matched = true;
                  if (turn === 1) s1++; else s2++;
                  audio.playCoin();
                  burst.spawn(a.x, 0.4, a.z, colors[a.id], 10, 4);
                  burst.spawn(b.x, 0.4, b.z, colors[b.id], 10, 4);
                  onScoreChange(s1, s2, 'PAIR MATCH! BONUS TURN');
                  setBanner(`${turn === 1 ? 'BLUE' : mode === 'vs_cpu' ? 'CPU' : 'RED'} MATCHED! GO AGAIN`);
                  if (s1 + s2 === 8) {
                    done = true;
                    const w = s1 === s2 ? 'draw' : s1 > s2 ? 1 : 2;
                    onGameOver(w, w === 'draw' ? 'Memory Tie!' : w === 1 ? 'Blue Wins Memory Match!' : mode === 'vs_cpu' ? 'CPU Wins Memory Match!' : 'Red Wins Memory Match!', s1, s2);
                  }
                } else {
                  a.faceUp = b.faceUp = false;
                  turn = turn === 1 ? 2 : 1;
                  setBanner(`${turn === 1 ? 'BLUE' : mode === 'vs_cpu' ? 'CPU' : 'RED'} TURN · PICK 2 CARDS`);
                }
                picked = [];
              }
              return;
            }

            if (mode === 'vs_cpu' && turn === 2) {
              cpuWait -= dt;
              if (cpuWait <= 0) {
                cpuWait = 0.48;
                const hidden = cards.map((c, i) => (!c.matched && !c.faceUp ? i : -1)).filter((i) => i >= 0);
                if (hidden.length > 0) {
                  if (picked.length === 1) {
                    const targetId = cards[picked[0]].id;
                    const known = hidden.find((i) => seen.get(i) === targetId);
                    pick(known ?? hidden[Math.floor(Math.random() * hidden.length)]);
                  } else {
                    pick(hidden[Math.floor(Math.random() * hidden.length)]);
                  }
                }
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
// 13. BATTLESHIP 3D — Twin 6x6 Naval Strike Radar Grids
// ─────────────────────────────────────────────────────────────────────────────
export const Battleship3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const [banner, setBanner] = useState('BLUE TURN · TAP TOP OCEAN TO FIRE!');
  const rayRef = useRef<((cx: number, cy: number, y?: number) => { x: number; z: number } | null) | null>(null);
  const tapCellRef = useRef<(board: 1 | 2, r: number, c: number) => void>(() => {});

  return (
    <div
      className="relative w-full h-full max-w-2xl rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#0B2545] select-none touch-none"
      onPointerDown={(e) => {
        audio.unlock();
        const pt = rayRef.current?.(e.clientX, e.clientY, 0.1);
        if (!pt) return;
        // Top ocean (Red's fleet, z in [-5.3, -0.3]) vs Bottom ocean (Blue's fleet, z in [0.3, 5.3])
        if (Math.abs(pt.z) < 0.25) return;
        const board: 1 | 2 = pt.z < 0 ? 2 : 1;
        const c = Math.floor((pt.x + 2.7) / 0.9);
        const localZ = board === 2 ? pt.z + 5.5 : pt.z - 0.1;
        const r = Math.floor(localZ / 0.9);
        if (r >= 0 && r < 6 && c >= 0 && c < 6) tapCellRef.current(board, r, c);
      }}
    >
      <TwoPlayer3DCanvas
        backgroundHex={0x0b2545}
        fogHex={0x0b2545}
        camPos={[0, 14.5, 1.4]}
        lookAt={[0, 0, 0]}
        fov={44}
        minWorldWidth={8.8}
        shadowBounds={8}
        deps={[roundKey, mode]}
        setup={({ scene, raycastFloor }) => {
          rayRef.current = raycastFloor;
          const burst = createBurstPool(scene, 30, 0.14);

          const makeFleet = () => {
            const cells = new Set<string>();
            const lengths = [3, 2, 2];
            for (const len of lengths) {
              for (let tries = 0; tries < 40; tries++) {
                const horiz = Math.random() < 0.5;
                const r0 = Math.floor(Math.random() * (horiz ? 6 : 7 - len));
                const c0 = Math.floor(Math.random() * (horiz ? 7 - len : 6));
                const coords: string[] = [];
                let ok = true;
                for (let k = 0; k < len; k++) {
                  const key = `${r0 + (horiz ? 0 : k)},${c0 + (horiz ? k : 0)}`;
                  if (cells.has(key)) { ok = false; break; }
                  coords.push(key);
                }
                if (ok) { coords.forEach((k) => cells.add(k)); break; }
              }
            }
            return cells;
          };

          const fleet1 = makeFleet(); // Bottom (owned by Blue, attacked by Red)
          const fleet2 = makeFleet(); // Top (owned by Red, attacked by Blue)
          const hit1 = new Set<string>();
          const hit2 = new Set<string>();
          const tried1 = new Set<string>();
          const tried2 = new Set<string>();

          const sqGeo = new THREE.BoxGeometry(0.82, 0.14, 0.82);
          const pegGeo = new THREE.SphereGeometry(0.24, 10, 8);
          const buildSea = (zOffset: number, tint: number) => {
            const cells = new Map<string, THREE.Mesh>();
            for (let r = 0; r < 6; r++) {
              for (let c = 0; c < 6; c++) {
                const x = (c - 2.5) * 0.9;
                const z = zOffset + r * 0.9 + 0.45;
                const m = new THREE.Mesh(sqGeo, new THREE.MeshStandardMaterial({ color: tint, roughness: 0.35 }));
                m.position.set(x, 0, z);
                scene.add(m);
                cells.set(`${r},${c}`, m);
              }
            }
            return cells;
          };
          const gridTop = buildSea(-5.5, 0x1e3a5f);
          const gridBot = buildSea(0.1, 0x164e63);

          let turn: 1 | 2 = 1;
          let cpuCd = 0.65;
          let done = false;
          onScoreChange(0, 0, 'Sink 7 Enemy Ship Cells');

          const shoot = (shooter: 1 | 2, r: number, c: number) => {
            if (done) return;
            const key = `${r},${c}`;
            const tried = shooter === 1 ? tried2 : tried1;
            const fleet = shooter === 1 ? fleet2 : fleet1;
            const hits = shooter === 1 ? hit2 : hit1;
            const grid = shooter === 1 ? gridTop : gridBot;
            if (tried.has(key)) return;
            tried.add(key);

            const tile = grid.get(key)!;
            const isHit = fleet.has(key);
            const peg = new THREE.Mesh(
              pegGeo,
              new THREE.MeshStandardMaterial({
                color: isHit ? 0xff3b30 : 0xe2e8f0,
                emissive: isHit ? 0xdc2626 : 0x000000,
                emissiveIntensity: 0.6,
              }),
            );
            peg.position.set(tile.position.x, 0.24, tile.position.z);
            scene.add(peg);

            if (isHit) {
              hits.add(key);
              audio.playExplosion();
              burst.spawn(tile.position.x, 0.4, tile.position.z, 0xff3b30, 14, 5);
              onScoreChange(hit2.size, hit1.size, 'DIRECT SHIP HIT!');
              if (hits.size >= fleet.size) {
                done = true;
                onGameOver(shooter, shooter === 1 ? 'Blue Sank the Fleet!' : mode === 'vs_cpu' ? 'CPU Sank Your Fleet!' : 'Red Sank the Fleet!', hit2.size, hit1.size);
                return;
              }
            } else {
              audio.playBounce();
              burst.spawn(tile.position.x, 0.3, tile.position.z, 0x38bdf8, 8, 3.5);
              turn = turn === 1 ? 2 : 1;
              setBanner(turn === 1 ? 'BLUE TURN · TAP TOP OCEAN!' : mode === 'vs_cpu' ? 'CPU AIMING...' : 'RED TURN · TAP BOTTOM OCEAN!');
            }
          };

          tapCellRef.current = (board, r, c) => {
            if (turn === 1 && board === 2) shoot(1, r, c);
            else if (turn === 2 && board === 1 && mode === 'local_2p') shoot(2, r, c);
          };

          return (dt) => {
            burst.update(dt);
            if (!done && mode === 'vs_cpu' && turn === 2) {
              cpuCd -= dt;
              if (cpuCd <= 0) {
                cpuCd = 0.55;
                const avail: [number, number][] = [];
                for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) if (!tried1.has(`${r},${c}`)) avail.push([r, c]);
                if (avail.length > 0) {
                  const [rr, cc] = avail[Math.floor(Math.random() * avail.length)];
                  shoot(2, rr, cc);
                }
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
// 14. REACTION DUEL 3D — Canyon Beacon Quick-Draw (First to 5)
// ─────────────────────────────────────────────────────────────────────────────
export const ReactionDuel3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const actRef = useRef<{ p1: boolean; p2: boolean }>({ p1: false, p2: false });
  const [signal, setSignal] = useState<'WAIT...' | 'DRAW!!'>('WAIT...');

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU GUNSLINGER"
      topControls={
        <div className="w-full flex justify-center">
          <button
            onPointerDown={(e) => { e.preventDefault(); audio.unlock(); actRef.current.p2 = true; }}
            className="w-full max-w-xs py-3 rounded-2xl bg-[#FF3B30] text-white font-display font-bold text-lg border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer"
          >
            DRAW!
          </button>
        </div>
      }
      bottomControls={
        <div className="w-full flex justify-center">
          <button
            onPointerDown={(e) => { e.preventDefault(); audio.unlock(); actRef.current.p1 = true; }}
            className="w-full max-w-xs py-3 rounded-2xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-lg border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer"
          >
            DRAW!
          </button>
        </div>
      }
      centerContent={
        <div className="relative w-full h-full rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#451A03]">
          <TwoPlayer3DCanvas
            backgroundHex={0x451a03}
            fogHex={0x451a03}
            camPos={[8.5, 7.2, 5.2]}
            lookAt={[0, 0.4, 0]}
            fov={42}
            minWorldWidth={9.8}
            shadowBounds={7}
            deps={[roundKey, mode]}
            setup={({ scene }) => {
              const burst = createBurstPool(scene, 28, 0.14);
              const shadowTex = createRadialShadowTexture(0.45);
              const floor = new THREE.Mesh(new THREE.BoxGeometry(6, 0.3, 10), new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.8 }));
              floor.position.y = -0.15;
              floor.receiveShadow = true;
              scene.add(floor);

              const beacon = new THREE.Mesh(
                new THREE.SphereGeometry(0.68, 16, 12),
                new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0xdc2626, emissiveIntensity: 0.6 }),
              );
              beacon.position.set(0, 1.35, 0);
              scene.add(beacon);

              const r1 = buildHeroRig3D(0x29b6f6, 0x0284c7, 'volt_knight', shadowTex, 1.05);
              const r2 = buildHeroRig3D(0xff3b30, 0x991b1b, 'blaze_fox', shadowTex, 1.05);
              scene.add(r1.root, r2.root);

              let armed = false;
              let timer = 1.4 + Math.random() * 2.2;
              let cpuReact = 0.28 + Math.random() * 0.22;
              let s1 = 0; let s2 = 0; let done = false;
              onScoreChange(0, 0, 'Wait for GREEN Light!');

              const resetLight = () => {
                armed = false;
                timer = 1.3 + Math.random() * 2.3;
                cpuReact = 0.25 + Math.random() * 0.24;
                setSignal('WAIT...');
                const mat = beacon.material as THREE.MeshStandardMaterial;
                mat.color.setHex(0xdc2626);
                mat.emissive.setHex(0xdc2626);
              };

              return (dt, elapsed) => {
                burst.update(dt);
                animateHeroRig3D(r1, 0, 0, 2.5, Math.PI / 2, 0, elapsed, { alive: true });
                animateHeroRig3D(r2, 0, 0, -2.5, -Math.PI / 2, 0, elapsed, { alive: true });
                if (done) return;

                if (!armed) {
                  timer -= dt;
                  if (timer <= 0) {
                    armed = true;
                    setSignal('DRAW!!');
                    const mat = beacon.material as THREE.MeshStandardMaterial;
                    mat.color.setHex(0x22c55e);
                    mat.emissive.setHex(0x22c55e);
                    audio.playPowerup();
                  }
                } else if (mode === 'vs_cpu') {
                  cpuReact -= dt;
                  if (cpuReact <= 0) actRef.current.p2 = true;
                }

                const p1Tap = actRef.current.p1; actRef.current.p1 = false;
                const p2Tap = actRef.current.p2; actRef.current.p2 = false;

                if (p1Tap) {
                  if (!armed) { s2++; audio.playHit(); onScoreChange(s1, s2, 'Blue Early Draw! +1 Red'); resetLight(); }
                  else { s1++; audio.playShoot(); burst.spawn(0, 1.0, -2.5, 0x29b6f6, 16, 6); onScoreChange(s1, s2, 'FASTEST DRAW!'); resetLight(); }
                } else if (p2Tap) {
                  if (!armed) { s1++; audio.playHit(); onScoreChange(s1, s2, 'Red Early Draw! +1 Blue'); resetLight(); }
                  else { s2++; audio.playShoot(); burst.spawn(0, 1.0, 2.5, 0xff3b30, 16, 6); onScoreChange(s1, s2, 'FASTEST DRAW!'); resetLight(); }
                }

                if (s1 >= 5 || s2 >= 5) {
                  done = true;
                  onGameOver(s1 >= 5 ? 1 : 2, s1 >= 5 ? 'Blue Fastest Draw!' : mode === 'vs_cpu' ? 'CPU Fastest Draw!' : 'Red Fastest Draw!', s1, s2);
                }
              };
            }}
          />
          <DualPromptOverlay
            mode={mode}
            flipTopPlayer={flipTopPlayer}
            text={signal}
            variant="pill"
            className={signal === 'DRAW!!' ? '!bg-emerald-400 !text-zinc-950 !border-zinc-950' : '!bg-rose-600 !text-white !border-zinc-950'}
          />
        </div>
      }
    />
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 15. MATH SPRINT 3D — 3D Stairway Race Quiz (First to 7)
// ─────────────────────────────────────────────────────────────────────────────
interface MathQ { prompt: string; opts: number[]; ans: number; }
function makeMathQ(): MathQ {
  const a = 2 + Math.floor(Math.random() * 11);
  const b = 2 + Math.floor(Math.random() * 10);
  const op = Math.random() < 0.35 ? '×' : Math.random() < 0.5 ? '+' : '-';
  const ans = op === '×' ? a * b : op === '+' ? a + b : a + b - b + (a > b ? a - b : b - a);
  const prompt = op === '×' ? `${a} × ${b}` : op === '+' ? `${a} + ${b}` : `${Math.max(a, b)} - ${Math.min(a, b)}`;
  const realAns = op === '×' ? a * b : op === '+' ? a + b : Math.max(a, b) - Math.min(a, b);
  void ans;
  const set = new Set<number>([realAns]);
  while (set.size < 3) set.add(Math.max(0, realAns + Math.floor(Math.random() * 7) - 3));
  return { prompt, opts: [...set].sort(() => Math.random() - 0.5), ans: realAns };
}

export const MathSprint3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const [q, setQ] = useState<MathQ>(() => makeMathQ());
  const scoresRef = useRef({ p1: 0, p2: 0, done: false });

  useEffect(() => {
    scoresRef.current = { p1: 0, p2: 0, done: false };
    setQ(makeMathQ());
    onScoreChange(0, 0, 'First to 7 Correct');
  }, [roundKey, mode, onScoreChange]);

  const answer = useCallback((who: 1 | 2, val: number) => {
    if (scoresRef.current.done) return;
    if (val === q.ans) {
      if (who === 1) scoresRef.current.p1++; else scoresRef.current.p2++;
      audio.playCoin();
    } else {
      if (who === 1) scoresRef.current.p1 = Math.max(0, scoresRef.current.p1 - 1);
      else scoresRef.current.p2 = Math.max(0, scoresRef.current.p2 - 1);
      audio.playHit();
    }
    const { p1, p2 } = scoresRef.current;
    onScoreChange(p1, p2, 'First to 7 Correct');
    if (p1 >= 7 || p2 >= 7) {
      scoresRef.current.done = true;
      onGameOver(p1 >= 7 ? 1 : 2, p1 >= 7 ? 'Blue Wins Math Sprint!' : mode === 'vs_cpu' ? 'CPU Wins Math Sprint!' : 'Red Wins Math Sprint!', p1, p2);
    } else {
      setQ(makeMathQ());
    }
  }, [q.ans, audio, mode, onScoreChange, onGameOver]);

  useEffect(() => {
    if (mode !== 'vs_cpu' || scoresRef.current.done) return;
    const t = setTimeout(() => answer(2, q.ans), 1750 + Math.random() * 900);
    return () => clearTimeout(t);
  }, [q, mode, answer]);

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU GENIUS"
      topControls={
        <div className="w-full flex items-center justify-center gap-2">
          {q.opts.map((opt) => (
            <button key={opt} onPointerDown={(e) => { e.preventDefault(); audio.unlock(); answer(2, opt); }} className="flex-1 max-w-[95px] py-2.5 rounded-xl bg-[#FF3B30] text-white font-display font-bold text-lg border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">{opt}</button>
          ))}
        </div>
      }
      bottomControls={
        <div className="w-full flex items-center justify-center gap-2">
          {q.opts.map((opt) => (
            <button key={opt} onPointerDown={(e) => { e.preventDefault(); audio.unlock(); answer(1, opt); }} className="flex-1 max-w-[95px] py-2.5 rounded-xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-lg border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">{opt}</button>
          ))}
        </div>
      }
      centerContent={
        <div className="relative w-full h-full rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#1E1B4B]">
          <TwoPlayer3DCanvas
            backgroundHex={0x1e1b4b}
            fogHex={0x1e1b4b}
            camPos={[9.2, 7.6, 5.2]}
            lookAt={[0, 1.1, 0]}
            fov={42}
            minWorldWidth={10.2}
            shadowBounds={8}
            deps={[roundKey, mode]}
            setup={({ scene }) => {
              const shadowTex = createRadialShadowTexture(0.45);
              for (let s = 0; s < 8; s++) {
                const st = new THREE.Mesh(
                  new THREE.BoxGeometry(1.1, 0.35 + s * 0.32, 3.6),
                  new THREE.MeshStandardMaterial({ color: s === 7 ? 0xfacc15 : s % 2 === 0 ? 0x334155 : 0x475569 }),
                );
                st.position.set(s * 1.15 - 4.0, (0.35 + s * 0.32) / 2, 0);
                scene.add(st);
              }
              const r1 = buildHeroRig3D(0x29b6f6, 0x0284c7, 'nova_bot', shadowTex, 0.9);
              const r2 = buildHeroRig3D(0xff3b30, 0x991b1b, 'turbo_mech', shadowTex, 0.9);
              scene.add(r1.root, r2.root);
              return (dt, elapsed) => {
                void dt;
                const s1 = scoresRef.current.p1;
                const s2 = scoresRef.current.p2;
                animateHeroRig3D(r1, s1 * 1.15 - 4.0, 0.35 + s1 * 0.32, 1.0, 0, 0, elapsed, { alive: true });
                animateHeroRig3D(r2, s2 * 1.15 - 4.0, 0.35 + s2 * 0.32, -1.0, 0, 0, elapsed, { alive: true });
              };
            }}
          />
          <DualPromptOverlay mode={mode} flipTopPlayer={flipTopPlayer} text={`${q.prompt} = ?`} variant="card" />
        </div>
      }
    />
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 16. COLOR TAP 3D — Stroop Neon 3D Cube (First to 8)
// ─────────────────────────────────────────────────────────────────────────────
const STROOP_PALETTE = [
  { name: 'RED', hex: '#EF4444', num: 0xef4444 },
  { name: 'BLUE', hex: '#3B82F6', num: 0x3b82f6 },
  { name: 'GREEN', hex: '#22C55E', num: 0x22c55e },
  { name: 'YELLOW', hex: '#FACC15', num: 0xfacc15 },
];

export const ColorTap3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const pickNext = () => ({
    wordIdx: Math.floor(Math.random() * 4),
    inkIdx: Math.floor(Math.random() * 4),
  });
  const [puzzle, setPuzzle] = useState(pickNext);
  const stateRef = useRef({ p1: 0, p2: 0, done: false, inkNum: STROOP_PALETTE[0].num });

  useEffect(() => {
    const nxt = pickNext();
    setPuzzle(nxt);
    stateRef.current = { p1: 0, p2: 0, done: false, inkNum: STROOP_PALETTE[nxt.inkIdx].num };
    onScoreChange(0, 0, 'Tap the INK Color · First to 8');
  }, [roundKey, mode, onScoreChange]);

  const tapColor = useCallback((who: 1 | 2, idx: number) => {
    if (stateRef.current.done) return;
    if (idx === puzzle.inkIdx) {
      if (who === 1) stateRef.current.p1++; else stateRef.current.p2++;
      audio.playCoin();
    } else {
      if (who === 1) stateRef.current.p1 = Math.max(0, stateRef.current.p1 - 1);
      else stateRef.current.p2 = Math.max(0, stateRef.current.p2 - 1);
      audio.playHit();
    }
    const { p1, p2 } = stateRef.current;
    onScoreChange(p1, p2, 'First to 8 Ink Matches');
    if (p1 >= 8 || p2 >= 8) {
      stateRef.current.done = true;
      onGameOver(p1 >= 8 ? 1 : 2, p1 >= 8 ? 'Blue Wins Color Tap!' : mode === 'vs_cpu' ? 'CPU Wins Color Tap!' : 'Red Wins Color Tap!', p1, p2);
    } else {
      const nxt = pickNext();
      stateRef.current.inkNum = STROOP_PALETTE[nxt.inkIdx].num;
      setPuzzle(nxt);
    }
  }, [puzzle.inkIdx, audio, mode, onScoreChange, onGameOver]);

  useEffect(() => {
    if (mode !== 'vs_cpu' || stateRef.current.done) return;
    const t = setTimeout(() => tapColor(2, puzzle.inkIdx), 1350 + Math.random() * 650);
    return () => clearTimeout(t);
  }, [puzzle, mode, tapColor]);

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU OPTIC"
      topControls={
        <div className="w-full grid grid-cols-4 gap-1.5">
          {STROOP_PALETTE.map((c, idx) => (
            <button key={c.name} onPointerDown={(e) => { e.preventDefault(); audio.unlock(); tapColor(2, idx); }} style={{ backgroundColor: c.hex }} className="py-2.5 rounded-xl text-zinc-950 font-display font-bold text-xs border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">{c.name}</button>
          ))}
        </div>
      }
      bottomControls={
        <div className="w-full grid grid-cols-4 gap-1.5">
          {STROOP_PALETTE.map((c, idx) => (
            <button key={c.name} onPointerDown={(e) => { e.preventDefault(); audio.unlock(); tapColor(1, idx); }} style={{ backgroundColor: c.hex }} className="py-2.5 rounded-xl text-zinc-950 font-display font-bold text-xs border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">{c.name}</button>
          ))}
        </div>
      }
      centerContent={
        <div className="relative w-full h-full rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#0B1020]">
          <TwoPlayer3DCanvas
            backgroundHex={0x0b1020}
            fogHex={0x0b1020}
            camPos={[0, 6.2, 6.5]}
            lookAt={[0, 0.4, 0]}
            fov={42}
            shadowBounds={6}
            deps={[roundKey, mode]}
            setup={({ scene }) => {
              const cube = new THREE.Mesh(
                new THREE.BoxGeometry(2.2, 2.2, 2.2),
                new THREE.MeshStandardMaterial({ color: stateRef.current.inkNum, emissive: stateRef.current.inkNum, emissiveIntensity: 0.4 }),
              );
              cube.position.y = 0.6;
              scene.add(cube);
              return (dt) => {
                cube.rotation.y += dt * 1.4;
                cube.rotation.x += dt * 0.7;
                const mat = cube.material as THREE.MeshStandardMaterial;
                mat.color.setHex(stateRef.current.inkNum);
                mat.emissive.setHex(stateRef.current.inkNum);
              };
            }}
          />
          {mode === 'local_2p' && flipTopPlayer && (
            <div className="pointer-events-none absolute inset-x-0 top-2.5 flex justify-center z-10 rotate-180">
              <div style={{ color: STROOP_PALETTE[puzzle.inkIdx].hex }} className="px-5 py-1 rounded-2xl bg-zinc-950/92 border-[3px] border-white font-display font-bold text-xl sm:text-2xl tracking-wider shadow-[0_4px_0_#111111]">
                {STROOP_PALETTE[puzzle.wordIdx].name}
              </div>
            </div>
          )}
          <div className="pointer-events-none absolute inset-x-0 bottom-2.5 flex justify-center z-10">
            <div style={{ color: STROOP_PALETTE[puzzle.inkIdx].hex }} className="px-5 py-1 rounded-2xl bg-zinc-950/92 border-[3px] border-white font-display font-bold text-xl sm:text-2xl tracking-wider shadow-[0_4px_0_#111111]">
              {STROOP_PALETTE[puzzle.wordIdx].name}
            </div>
          </div>
        </div>
      }
    />
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 17. RPS DUEL 3D — 3D Pedestal Clash (Best of 5 / First to 3)
// ─────────────────────────────────────────────────────────────────────────────
type RpsChoice = 'rock' | 'paper' | 'scissors';

export const RpsDuel3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const pickRef = useRef<{ p1: RpsChoice | null; p2: RpsChoice | null }>({ p1: null, p2: null });
  const [status, setStatus] = useState('BOTH PICK ROCK · PAPER · SCISSORS!');

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU TACTICIAN"
      topControls={
        <div className="w-full grid grid-cols-3 gap-2">
          {(['rock', 'paper', 'scissors'] as RpsChoice[]).map((c) => (
            <button key={c} onPointerDown={(e) => { e.preventDefault(); audio.unlock(); pickRef.current.p2 = c; audio.playUiClick(); }} className="py-2.5 rounded-xl bg-[#FF3B30] text-white font-display font-bold text-xs uppercase border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">{c}</button>
          ))}
        </div>
      }
      bottomControls={
        <div className="w-full grid grid-cols-3 gap-2">
          {(['rock', 'paper', 'scissors'] as RpsChoice[]).map((c) => (
            <button key={c} onPointerDown={(e) => { e.preventDefault(); audio.unlock(); pickRef.current.p1 = c; audio.playUiClick(); }} className="py-2.5 rounded-xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-xs uppercase border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">{c}</button>
          ))}
        </div>
      }
      centerContent={
        <div className="relative w-full h-full rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#1E1B4B]">
          <TwoPlayer3DCanvas
            backgroundHex={0x1e1b4b}
            fogHex={0x1e1b4b}
            camPos={[6.8, 7.6, 5.5]}
            lookAt={[0, 0.4, 0]}
            fov={42}
            shadowBounds={6}
            deps={[roundKey, mode]}
            setup={({ scene }) => {
              const burst = createBurstPool(scene, 24, 0.14);
              const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 0.45, 24), new THREE.MeshStandardMaterial({ color: 0x334155 }));
              pedestal.position.y = -0.22;
              scene.add(pedestal);

              const makeGroup = (hex: number) => {
                const g = new THREE.Group();
                const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 0), new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.7 }));
                const paper = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.14, 1.35), new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.4 }));
                const scis = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.16, 8, 12), new THREE.MeshStandardMaterial({ color: hex, metalness: 0.5 }));
                rock.visible = paper.visible = scis.visible = false;
                g.add(rock, paper, scis);
                scene.add(g);
                return { g, rock, paper, scis };
              };
              const m1 = makeGroup(0x29b6f6);
              const m2 = makeGroup(0xff3b30);
              m1.g.position.set(0, 0.65, 1.35);
              m2.g.position.set(0, 0.65, -1.35);

              let s1 = 0; let s2 = 0; let done = false; let showT = 0;
              onScoreChange(0, 0, 'First to 3 Wins');

              return (dt) => {
                burst.update(dt);
                if (done) return;
                if (showT > 0) {
                  showT -= dt;
                  if (showT <= 0) {
                    m1.rock.visible = m1.paper.visible = m1.scis.visible = false;
                    m2.rock.visible = m2.paper.visible = m2.scis.visible = false;
                    setStatus('PICK NEXT ROUND!');
                  }
                  return;
                }

                if (mode === 'vs_cpu' && pickRef.current.p1 && !pickRef.current.p2) {
                  const arr: RpsChoice[] = ['rock', 'paper', 'scissors'];
                  pickRef.current.p2 = arr[Math.floor(Math.random() * 3)];
                }

                const c1 = pickRef.current.p1;
                const c2 = pickRef.current.p2;
                if (c1 && c2) {
                  pickRef.current.p1 = null;
                  pickRef.current.p2 = null;
                  m1.rock.visible = c1 === 'rock'; m1.paper.visible = c1 === 'paper'; m1.scis.visible = c1 === 'scissors';
                  m2.rock.visible = c2 === 'rock'; m2.paper.visible = c2 === 'paper'; m2.scis.visible = c2 === 'scissors';
                  showT = 1.05;

                  if (c1 === c2) {
                    audio.playBounce();
                    setStatus(`DRAW (${c1.toUpperCase()})!`);
                  } else if (
                    (c1 === 'rock' && c2 === 'scissors') ||
                    (c1 === 'paper' && c2 === 'rock') ||
                    (c1 === 'scissors' && c2 === 'paper')
                  ) {
                    s1++; audio.playScore(); burst.spawn(0, 0.8, 0, 0x29b6f6, 14, 5);
                    setStatus(`BLUE WINS: ${c1.toUpperCase()} BEATS ${c2.toUpperCase()}!`);
                  } else {
                    s2++; audio.playScore(); burst.spawn(0, 0.8, 0, 0xff3b30, 14, 5);
                    setStatus(`RED WINS: ${c2.toUpperCase()} BEATS ${c1.toUpperCase()}!`);
                  }
                  onScoreChange(s1, s2, 'First to 3 Wins');
                  if (s1 >= 3 || s2 >= 3) {
                    done = true;
                    onGameOver(s1 >= 3 ? 1 : 2, s1 >= 3 ? 'Blue Wins RPS!' : mode === 'vs_cpu' ? 'CPU Wins RPS!' : 'Red Wins RPS!', s1, s2);
                  }
                }
              };
            }}
          />
          <DualPromptOverlay mode={mode} flipTopPlayer={flipTopPlayer} text={status} variant="status" />
        </div>
      }
    />
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 18. WHACK MOLE 3D — 3D Popping Meadow Moles (First to 15)
// ─────────────────────────────────────────────────────────────────────────────
export const WhackMole3D: React.FC<TwoPlayerGameProps> = ({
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
      className="relative w-full h-full max-w-2xl rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#14532D] select-none touch-none"
      onPointerDown={(e) => {
        audio.unlock();
        const pt = rayRef.current?.(e.clientX, e.clientY, 0.35);
        if (pt) tapAtRef.current(pt.x, pt.z);
      }}
    >
      <TwoPlayer3DCanvas
        backgroundHex={0x14532d}
        fogHex={0x14532d}
        camPos={[0, 13.6, 2.0]}
        lookAt={[0, 0, 0]}
        fov={44}
        minWorldWidth={9.2}
        shadowBounds={8}
        deps={[roundKey, mode]}
        setup={({ scene, raycastFloor }) => {
          rayRef.current = raycastFloor;
          const burst = createBurstPool(scene, 28, 0.14);
          const grass = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.25, 10.6), new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.7 }));
          grass.position.y = -0.14;
          scene.add(grass);

          interface MoleHole { owner: 1 | 2; x: number; z: number; up: number; kind: 'norm' | 'gold' | 'bomb'; mole: THREE.Mesh; }
          const holes: MoleHole[] = [];
          const holeGeo = new THREE.CylinderGeometry(0.65, 0.68, 0.08, 16);
          const holeMat = new THREE.MeshStandardMaterial({ color: 0x451a03 });
          const moleGeo = new THREE.CylinderGeometry(0.42, 0.48, 0.75, 12);

          for (const owner of [1, 2] as const) {
            for (let r = 0; r < 2; r++) {
              for (let c = 0; c < 3; c++) {
                const x = (c - 1) * 2.2;
                const z = owner === 1 ? 1.4 + r * 2.1 : -(1.4 + r * 2.1);
                const ring = new THREE.Mesh(holeGeo, holeMat);
                ring.position.set(x, 0.04, z);
                const mole = new THREE.Mesh(moleGeo, new THREE.MeshStandardMaterial({ color: 0x92400e }));
                mole.position.set(x, -0.4, z);
                scene.add(ring, mole);
                holes.push({ owner, x, z, up: 0, kind: 'norm', mole });
              }
            }
          }

          let s1 = 0; let s2 = 0; let popCd = 0.4; let cpuCd = 0.72; let done = false;
          onScoreChange(0, 0, 'Tap Moles on Your Side · First to 15!');

          const hitHole = (h: MoleHole) => {
            if (h.up <= 0 || done) return;
            h.up = 0;
            if (h.kind === 'bomb') {
              if (h.owner === 1) s1 = Math.max(0, s1 - 2); else s2 = Math.max(0, s2 - 2);
              audio.playExplosion();
              burst.spawn(h.x, 0.5, h.z, 0xef4444, 12, 4.5);
            } else {
              const pts = h.kind === 'gold' ? 3 : 1;
              if (h.owner === 1) s1 += pts; else s2 += pts;
              audio.playWoodTap();
              burst.spawn(h.x, 0.5, h.z, h.kind === 'gold' ? 0xfacc15 : 0x4ade80, 10, 4);
            }
            onScoreChange(s1, s2, 'First to 15 Bonks');
            if (s1 >= 15 || s2 >= 15) {
              done = true;
              onGameOver(s1 >= 15 ? 1 : 2, s1 >= 15 ? 'Blue Bonk Champion!' : mode === 'vs_cpu' ? 'CPU Bonk Champion!' : 'Red Bonk Champion!', s1, s2);
            }
          };

          tapAtRef.current = (tx, tz) => {
            const side: 1 | 2 = tz >= 0 ? 1 : 2;
            if (mode === 'vs_cpu' && side === 2) return;
            let best: MoleHole | null = null;
            let bd = 1.25;
            for (const h of holes) {
              if (h.owner !== side || h.up <= 0) continue;
              const d = Math.hypot(h.x - tx, h.z - tz);
              if (d < bd) { bd = d; best = h; }
            }
            if (best) hitHole(best);
          };

          return (dt) => {
            burst.update(dt);
            if (done) return;
            popCd -= dt;
            if (popCd <= 0) {
              popCd = 0.45;
              for (const owner of [1, 2] as const) {
                const down = holes.filter((h) => h.owner === owner && h.up <= 0);
                if (down.length > 0) {
                  const pick = down[Math.floor(Math.random() * down.length)];
                  pick.up = 1.15;
                  const r = Math.random();
                  pick.kind = r < 0.2 ? 'gold' : r < 0.35 ? 'bomb' : 'norm';
                  (pick.mole.material as THREE.MeshStandardMaterial).color.setHex(
                    pick.kind === 'gold' ? 0xfacc15 : pick.kind === 'bomb' ? 0x1e293b : 0x92400e,
                  );
                }
              }
            }
            for (const h of holes) {
              if (h.up > 0) h.up = Math.max(0, h.up - dt);
              h.mole.position.y = THREE.MathUtils.lerp(h.mole.position.y, h.up > 0 ? 0.35 : -0.45, Math.min(1, dt * 16));
            }
            if (mode === 'vs_cpu') {
              cpuCd -= dt;
              if (cpuCd <= 0) {
                cpuCd = 0.68;
                const upM = holes.find((h) => h.owner === 2 && h.up > 0 && h.kind !== 'bomb');
                if (upM) hitHole(upM);
              }
            }
          };
        }}
      />
      <DualPromptOverlay mode={mode} flipTopPlayer={flipTopPlayer} text="BONK MOLES ON YOUR HALF (GOLD +3 · BOMB -2)!" />
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 19. SIMON ECHO 3D — Glowing 4-Pad Arcade Memory Disc
// ─────────────────────────────────────────────────────────────────────────────
export const SimonEcho3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const [banner, setBanner] = useState('WATCH THE 3D LIGHT SEQUENCE!');
  const rayRef = useRef<((cx: number, cy: number, y?: number) => { x: number; z: number } | null) | null>(null);
  const tapPadRef = useRef<(idx: number) => void>(() => {});

  return (
    <div
      className="relative w-full h-full max-w-2xl rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#0B1020] select-none touch-none"
      onPointerDown={(e) => {
        audio.unlock();
        const pt = rayRef.current?.(e.clientX, e.clientY, 0.2);
        if (!pt) return;
        // 0: TL(-x,-z), 1: TR(+x,-z), 2: BL(-x,+z), 3: BR(+x,+z)
        const idx = (pt.z >= 0 ? 2 : 0) + (pt.x >= 0 ? 1 : 0);
        tapPadRef.current(idx);
      }}
    >
      <TwoPlayer3DCanvas
        backgroundHex={0x0b1020}
        fogHex={0x0b1020}
        camPos={[0, 11.8, 3.2]}
        lookAt={[0, 0, 0]}
        fov={42}
        minWorldWidth={8.8}
        shadowBounds={6}
        deps={[roundKey, mode]}
        setup={({ scene, raycastFloor }) => {
          rayRef.current = raycastFloor;
          const burst = createBurstPool(scene, 24, 0.14);
          const base = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.7, 0.35, 24), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
          base.position.y = -0.2;
          scene.add(base);

          const cols = [0xef4444, 0x3b82f6, 0x22c55e, 0xfacc15];
          const spots: [number, number][] = [[-1.7, -1.7], [1.7, -1.7], [-1.7, 1.7], [1.7, 1.7]];
          const pads = spots.map(([x, z], i) => {
            const m = new THREE.Mesh(
              new THREE.BoxGeometry(2.8, 0.45, 2.8),
              new THREE.MeshStandardMaterial({ color: cols[i], emissive: cols[i], emissiveIntensity: 0.14, roughness: 0.3 }),
            );
            m.position.set(x, 0.22, z);
            scene.add(m);
            return { mesh: m, flash: 0 };
          });

          const seq: number[] = [Math.floor(Math.random() * 4), Math.floor(Math.random() * 4)];
          let phase: 'show' | 'play' = 'show';
          let showIdx = 0;
          let stepIdx = 0;
          let waitT = 0.55;
          let turn: 1 | 2 = 1;
          let s1 = 0; let s2 = 0;
          let done = false;
          onScoreChange(0, 0, 'Echo the 3D Pattern!');

          const flashPad = (idx: number) => {
            pads[idx].flash = 0.38;
            audio.playCoin();
          };

          const handlePress = (idx: number) => {
            if (done || phase !== 'play') return;
            flashPad(idx);
            if (seq[stepIdx] === idx) {
              stepIdx++;
              if (stepIdx >= seq.length) {
                if (turn === 1) s1++; else s2++;
                onScoreChange(s1, s2, `Round ${seq.length}`);
                burst.spawn(0, 0.7, 0, turn === 1 ? 0x29b6f6 : 0xff3b30, 14, 5);
                if (s1 >= 4 || s2 >= 4) {
                  done = true;
                  onGameOver(s1 >= 4 ? 1 : 2, s1 >= 4 ? 'Blue Wins Simon Echo!' : mode === 'vs_cpu' ? 'CPU Wins Simon Echo!' : 'Red Wins Simon Echo!', s1, s2);
                  return;
                }
                seq.push(Math.floor(Math.random() * 4));
                turn = turn === 1 ? 2 : 1;
                phase = 'show';
                showIdx = 0;
                stepIdx = 0;
                waitT = 0.7;
                setBanner(`WATCH PATTERN FOR ${turn === 1 ? 'BLUE' : mode === 'vs_cpu' ? 'CPU' : 'RED'}!`);
              }
            } else {
              audio.playHit();
              done = true;
              const win = turn === 1 ? 2 : 1;
              onGameOver(win, `${win === 1 ? 'Blue' : mode === 'vs_cpu' ? 'CPU' : 'Red'} Wins Simon Echo!`, s1, s2);
            }
          };

          tapPadRef.current = (idx) => {
            if (mode === 'vs_cpu' && turn === 2) return;
            handlePress(idx);
          };

          return (dt) => {
            burst.update(dt);
            for (const p of pads) {
              if (p.flash > 0) p.flash = Math.max(0, p.flash - dt);
              const mat = p.mesh.material as THREE.MeshStandardMaterial;
              mat.emissiveIntensity = p.flash > 0 ? 0.95 : 0.14;
              p.mesh.position.y = p.flash > 0 ? 0.48 : 0.22;
            }
            if (done) return;

            waitT -= dt;
            if (phase === 'show' && waitT <= 0) {
              flashPad(seq[showIdx]);
              showIdx++;
              if (showIdx >= seq.length) {
                phase = 'play';
                waitT = 0.55;
                setBanner(`${turn === 1 ? 'BLUE' : mode === 'vs_cpu' ? 'CPU' : 'RED'} TURN · TAP SEQUENCE!`);
              } else {
                waitT = 0.52;
              }
            } else if (phase === 'play' && mode === 'vs_cpu' && turn === 2 && waitT <= 0) {
              waitT = 0.48;
              handlePress(seq[stepIdx]);
            }
          };
        }}
      />
      <DualPromptOverlay mode={mode} flipTopPlayer={flipTopPlayer} text={banner} variant="status" />
    </div>
  );
};
