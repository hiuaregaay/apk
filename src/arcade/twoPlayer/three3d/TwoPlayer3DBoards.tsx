import React, { useRef, useState } from 'react';
import * as THREE from 'three';
import { createBurstPool } from '../../three/arcadeThree';
import { DualPromptOverlay } from '../components/DualPromptOverlay';
import { TwoPlayerGameProps } from '../TwoPlayerProps';
import { TwoPlayer3DCanvas } from './TwoPlayer3DHost';

// ─────────────────────────────────────────────────────────────────────────────
// 19. CHECKERS 3D — Sculpted 8x8 Wooden Checkerboard with Crowned Kings
// ─────────────────────────────────────────────────────────────────────────────
export const Checkers3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const [status, setStatus] = useState('BLUE TURN · TAP PIECE');
  const rayRef = useRef<((cx: number, cy: number, y?: number) => { x: number; z: number } | null) | null>(null);
  const tapCellRef = useRef<(r: number, c: number) => void>(() => {});

  return (
    <div
      className="relative w-full h-full max-w-2xl rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#2D1A0B] select-none touch-none"
      onPointerDown={(e) => {
        audio.unlock();
        const pt = rayRef.current?.(e.clientX, e.clientY, 0.08);
        if (!pt) return;
        const c = Math.floor(pt.x + 4);
        const r = Math.floor(pt.z + 4);
        if (r >= 0 && r < 8 && c >= 0 && c < 8) tapCellRef.current(r, c);
      }}
    >
      <TwoPlayer3DCanvas
        backgroundHex={0x1b1008}
        fogHex={0x1b1008}
        camPos={[0, 12.2, 2.2]}
        lookAt={[0, 0, 0]}
        fov={42}
        minWorldWidth={10.0}
        shadowBounds={6}
        deps={[roundKey, mode]}
        setup={({ scene, raycastFloor }) => {
          rayRef.current = raycastFloor;
          const burst = createBurstPool(scene, 24, 0.14);

          const base = new THREE.Mesh(
            new THREE.BoxGeometry(8.8, 0.42, 8.8),
            new THREE.MeshStandardMaterial({ color: 0x3b1d0a, roughness: 0.55 }),
          );
          base.position.y = -0.22;
          base.receiveShadow = true;
          scene.add(base);

          const lightMat = new THREE.MeshStandardMaterial({ color: 0xf6ebd8, roughness: 0.55 });
          const darkMat = new THREE.MeshStandardMaterial({ color: 0x6b3719, roughness: 0.6 });
          const sqGeo = new THREE.BoxGeometry(0.98, 0.08, 0.98);
          for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
              const m = new THREE.Mesh(sqGeo, (r + c) % 2 === 1 ? darkMat : lightMat);
              m.position.set(c - 3.5, 0, r - 3.5);
              m.receiveShadow = true;
              scene.add(m);
            }
          }

          interface Piece { p: 1 | 2; king: boolean; }
          const board: (Piece | null)[][] = Array.from({ length: 8 }, () => Array(8).fill(null));
          for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
              if ((r + c) % 2 === 1) {
                if (r < 3) board[r][c] = { p: 2, king: false };
                else if (r > 4) board[r][c] = { p: 1, king: false };
              }
            }
          }

          const pieceGroup = new THREE.Group();
          const hlGroup = new THREE.Group();
          scene.add(pieceGroup, hlGroup);
          const cylGeo = new THREE.CylinderGeometry(0.36, 0.38, 0.2, 20);
          const crownGeo = new THREE.CylinderGeometry(0.18, 0.22, 0.16, 12);
          const blueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.38, metalness: 0.08 });
          const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.38, metalness: 0.08 });
          const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.45 });
          const hlGeo = new THREE.RingGeometry(0.24, 0.38, 20);
          const hlMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide });

          interface Move { fr: number; fc: number; tr: number; tc: number; capR?: number; capC?: number; }
          let turn: 1 | 2 = 1;
          let sel: [number, number] | null = null;
          let done = false;
          let cpuWait = 0.55;

          const getMovesFor = (r: number, c: number): Move[] => {
            const pc = board[r][c];
            if (!pc) return [];
            const dirs = pc.king ? [-1, 1] : pc.p === 1 ? [-1] : [1];
            const out: Move[] = [];
            for (const dr of dirs) {
              for (const dc of [-1, 1]) {
                const nr = r + dr, nc = c + dc;
                if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
                  if (!board[nr][nc]) out.push({ fr: r, fc: c, tr: nr, tc: nc });
                  else if (board[nr][nc]!.p !== pc.p) {
                    const jr = nr + dr, jc = nc + dc;
                    if (jr >= 0 && jr < 8 && jc >= 0 && jc < 8 && !board[jr][jc]) {
                      out.push({ fr: r, fc: c, tr: jr, tc: jc, capR: nr, capC: nc });
                    }
                  }
                }
              }
            }
            return out;
          };

          const allMoves = (p: 1 | 2): Move[] => {
            const list: Move[] = [];
            for (let r = 0; r < 8; r++) {
              for (let c = 0; c < 8; c++) {
                if (board[r][c]?.p === p) list.push(...getMovesFor(r, c));
              }
            }
            const caps = list.filter((m) => m.capR !== undefined);
            return caps.length > 0 ? caps : list;
          };

          const syncVisuals = () => {
            while (pieceGroup.children.length > 0) pieceGroup.remove(pieceGroup.children[0]);
            while (hlGroup.children.length > 0) hlGroup.remove(hlGroup.children[0]);
            let c1 = 0, c2 = 0;
            for (let r = 0; r < 8; r++) {
              for (let c = 0; c < 8; c++) {
                const pc = board[r][c];
                if (!pc) continue;
                if (pc.p === 1) c1 += 1; else c2 += 1;
                const m = new THREE.Mesh(cylGeo, pc.p === 1 ? blueMat : redMat);
                m.position.set(c - 3.5, sel && sel[0] === r && sel[1] === c ? 0.25 : 0.12, r - 3.5);
                m.castShadow = true;
                pieceGroup.add(m);
                if (pc.king) {
                  const k = new THREE.Mesh(crownGeo, goldMat);
                  k.position.set(m.position.x, m.position.y + 0.15, m.position.z);
                  pieceGroup.add(k);
                }
              }
            }
            if (sel) {
              const valid = allMoves(turn).filter((m) => m.fr === sel![0] && m.fc === sel![1]);
              for (const m of valid) {
                const ring = new THREE.Mesh(hlGeo, hlMat);
                ring.rotation.x = -Math.PI / 2;
                ring.position.set(m.tc - 3.5, 0.06, m.tr - 3.5);
                hlGroup.add(ring);
              }
            }
            onScoreChange(12 - c2, 12 - c1, 'Captures');
          };

          const applyMove = (m: Move) => {
            const pc = board[m.fr][m.fc]!;
            board[m.fr][m.fc] = null;
            board[m.tr][m.tc] = pc;
            if (m.capR !== undefined && m.capC !== undefined) {
              board[m.capR][m.capC] = null;
              burst.spawn(m.capC - 3.5, 0.25, m.capR - 3.5, 0xfacc15, 12, 4.5);
              audio.playScore();
            } else {
              audio.playUiClick();
            }
            if ((pc.p === 1 && m.tr === 0) || (pc.p === 2 && m.tr === 7)) pc.king = true;
            sel = null;
            turn = turn === 1 ? 2 : 1;
            syncVisuals();

            const nextMoves = allMoves(turn);
            if (nextMoves.length === 0) {
              done = true;
              let p1Left = 0, p2Left = 0;
              for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
                if (board[r][c]?.p === 1) p1Left += 1;
                if (board[r][c]?.p === 2) p2Left += 1;
              }
              const winP: 1 | 2 = turn === 1 ? 2 : 1;
              onGameOver(winP, winP === 1 ? 'Blue Wins Checkers!' : 'Red Wins Checkers!', 12 - p2Left, 12 - p1Left);
            } else {
              cpuWait = 0.5;
              setStatus(turn === 1 ? 'BLUE TURN' : mode === 'vs_cpu' ? 'CPU THINKING...' : 'RED TURN');
            }
          };

          tapCellRef.current = (r, c) => {
            if (done || (mode === 'vs_cpu' && turn === 2)) return;
            const legal = allMoves(turn);
            if (sel) {
              const hit = legal.find((m) => m.fr === sel![0] && m.fc === sel![1] && m.tr === r && m.tc === c);
              if (hit) { applyMove(hit); return; }
            }
            if (board[r][c]?.p === turn && legal.some((m) => m.fr === r && m.fc === c)) {
              sel = [r, c];
              audio.playUiClick();
              syncVisuals();
            }
          };

          syncVisuals();

          return (dt) => {
            burst.update(dt);
            if (!done && mode === 'vs_cpu' && turn === 2) {
              cpuWait -= dt;
              if (cpuWait <= 0) {
                const moves = allMoves(2);
                if (moves.length > 0) applyMove(moves[Math.floor(Math.random() * moves.length)]);
              }
            }
          };
        }}
      />
      <DualPromptOverlay mode={mode} flipTopPlayer={flipTopPlayer} text={status} variant="status" />
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 20. REVERSI 3D — Sculpted 8x8 Disc-Flipping Territory Duel
// ─────────────────────────────────────────────────────────────────────────────
export const Reversi3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const [status, setStatus] = useState('BLUE TURN · TAP GLOWING DOT');
  const rayRef = useRef<((cx: number, cy: number, y?: number) => { x: number; z: number } | null) | null>(null);
  const tapCellRef = useRef<(r: number, c: number) => void>(() => {});

  return (
    <div
      className="relative w-full h-full max-w-2xl rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#06281E] select-none touch-none"
      onPointerDown={(e) => {
        audio.unlock();
        const pt = rayRef.current?.(e.clientX, e.clientY, 0.08);
        if (!pt) return;
        const c = Math.floor(pt.x + 4);
        const r = Math.floor(pt.z + 4);
        if (r >= 0 && r < 8 && c >= 0 && c < 8) tapCellRef.current(r, c);
      }}
    >
      <TwoPlayer3DCanvas
        backgroundHex={0x06281e}
        fogHex={0x06281e}
        camPos={[0, 12.2, 2.0]}
        lookAt={[0, 0, 0]}
        fov={42}
        minWorldWidth={10.0}
        shadowBounds={6}
        deps={[roundKey, mode]}
        setup={({ scene, raycastFloor }) => {
          rayRef.current = raycastFloor;
          const burst = createBurstPool(scene, 24, 0.14);
          const base = new THREE.Mesh(
            new THREE.BoxGeometry(8.5, 0.4, 8.5),
            new THREE.MeshStandardMaterial({ color: 0x047857, roughness: 0.45 }),
          );
          base.position.y = -0.22;
          base.receiveShadow = true;
          scene.add(base);

          const tileGeo = new THREE.BoxGeometry(0.92, 0.06, 0.92);
          const tMatA = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.45 });
          const tMatB = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.45 });
          for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
              const t = new THREE.Mesh(tileGeo, (r + c) % 2 === 0 ? tMatA : tMatB);
              t.position.set(c - 3.5, 0, r - 3.5);
              t.receiveShadow = true;
              scene.add(t);
            }
          }

          const board: (0 | 1 | 2)[][] = Array.from({ length: 8 }, () => Array(8).fill(0));
          board[3][3] = 2; board[4][4] = 2;
          board[3][4] = 1; board[4][3] = 1;

          const discs = new THREE.Group();
          const hints = new THREE.Group();
          scene.add(discs, hints);
          const discGeo = new THREE.CylinderGeometry(0.37, 0.37, 0.14, 18);
          const blueMat = new THREE.MeshStandardMaterial({ color: 0x29b6f6, roughness: 0.25 });
          const redMat = new THREE.MeshStandardMaterial({ color: 0xff3b30, roughness: 0.25 });
          const dotGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.04, 12);
          const dotMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

          const DIRS = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
          const getFlips = (r: number, c: number, p: 1 | 2): [number, number][] => {
            if (board[r][c] !== 0) return [];
            const all: [number, number][] = [];
            for (const [dr, dc] of DIRS) {
              const line: [number, number][] = [];
              let nr = r + dr, nc = c + dc;
              while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr][nc] === (p === 1 ? 2 : 1)) {
                line.push([nr, nc]);
                nr += dr; nc += dc;
              }
              if (line.length > 0 && nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr][nc] === p) {
                all.push(...line);
              }
            }
            return all;
          };

          const validMoves = (p: 1 | 2) => {
            const out: { r: number; c: number; flips: [number, number][] }[] = [];
            for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
              const flips = getFlips(r, c, p);
              if (flips.length > 0) out.push({ r, c, flips });
            }
            return out;
          };

          let turn: 1 | 2 = 1;
          let cpuWait = 0.55;
          let done = false;

          const sync = () => {
            while (discs.children.length > 0) discs.remove(discs.children[0]);
            while (hints.children.length > 0) hints.remove(hints.children[0]);
            let s1 = 0, s2 = 0;
            for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
              if (board[r][c] === 0) continue;
              if (board[r][c] === 1) s1 += 1; else s2 += 1;
              const m = new THREE.Mesh(discGeo, board[r][c] === 1 ? blueMat : redMat);
              m.position.set(c - 3.5, 0.1, r - 3.5);
              m.castShadow = true;
              discs.add(m);
            }
            for (const mv of validMoves(turn)) {
              const d = new THREE.Mesh(dotGeo, dotMat);
              d.position.set(mv.c - 3.5, 0.05, mv.r - 3.5);
              hints.add(d);
            }
            onScoreChange(s1, s2, 'Most Discs Wins');
            return { s1, s2 };
          };

          const playCell = (r: number, c: number) => {
            const flips = getFlips(r, c, turn);
            if (flips.length === 0) return;
            board[r][c] = turn;
            for (const [fr, fc] of flips) board[fr][fc] = turn;
            burst.spawn(c - 3.5, 0.25, r - 3.5, turn === 1 ? 0x29b6f6 : 0xff3b30, 10, 4);
            audio.playScore();

            let next: 1 | 2 = turn === 1 ? 2 : 1;
            if (validMoves(next).length === 0) {
              next = turn;
              if (validMoves(next).length === 0) {
                const { s1, s2 } = sync();
                done = true;
                onGameOver(s1 === s2 ? 'draw' : s1 > s2 ? 1 : 2, s1 === s2 ? 'Draw Reversi!' : s1 > s2 ? 'Blue Wins Reversi!' : 'Red Wins Reversi!', s1, s2);
                return;
              }
            }
            turn = next;
            cpuWait = 0.5;
            sync();
            setStatus(turn === 1 ? 'BLUE TURN' : mode === 'vs_cpu' ? 'CPU THINKING...' : 'RED TURN');
          };

          tapCellRef.current = (r, c) => {
            if (!done && !(mode === 'vs_cpu' && turn === 2)) playCell(r, c);
          };
          sync();

          return (dt) => {
            burst.update(dt);
            if (!done && mode === 'vs_cpu' && turn === 2) {
              cpuWait -= dt;
              if (cpuWait <= 0) {
                const mvs = validMoves(2).sort((a, b) => b.flips.length - a.flips.length);
                if (mvs[0]) playCell(mvs[0].r, mvs[0].c);
              }
            }
          };
        }}
      />
      <DualPromptOverlay mode={mode} flipTopPlayer={flipTopPlayer} text={status} variant="status" />
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 21. CONNECT FOUR 3D — Gravity-Dropping 7x6 Standing 3D Rack
// ─────────────────────────────────────────────────────────────────────────────
export const ConnectFour3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const [msg, setMsg] = useState('BLUE TURN · TAP ANY COLUMN');
  const rayRef = useRef<((cx: number, cy: number, y?: number) => { x: number; z: number } | null) | null>(null);
  const dropColRef = useRef<(col: number) => void>(() => {});

  return (
    <div
      className="relative w-full h-full max-w-2xl rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#0B1C3A] select-none touch-none"
      onPointerDown={(e) => {
        audio.unlock();
        const pt = rayRef.current?.(e.clientX, e.clientY, 0.2);
        if (!pt) return;
        const col = Math.round(pt.x + 3);
        if (col >= 0 && col < 7) dropColRef.current(col);
      }}
    >
      <TwoPlayer3DCanvas
        backgroundHex={0x0b1c3a}
        fogHex={0x0b1c3a}
        camPos={[0, 8.8, 7.6]}
        lookAt={[0, 2.1, 0]}
        fov={44}
        minWorldWidth={9.4}
        shadowBounds={8}
        deps={[roundKey, mode]}
        setup={({ scene, raycastFloor }) => {
          rayRef.current = raycastFloor;
          const burst = createBurstPool(scene, 28, 0.14);

          const rack = new THREE.Mesh(
            new THREE.BoxGeometry(7.6, 6.4, 0.48),
            new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.35 }),
          );
          rack.position.set(0, 3.2, -0.35);
          rack.castShadow = true;
          scene.add(rack);

          const base = new THREE.Mesh(
            new THREE.BoxGeometry(8.4, 0.4, 2.0),
            new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.5 }),
          );
          base.position.set(0, 0, 0);
          base.receiveShadow = true;
          scene.add(base);

          const grid: (0 | 1 | 2)[][] = Array.from({ length: 6 }, () => Array(7).fill(0));
          const discGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.55, 18);
          discGeo.rotateX(Math.PI / 2);
          const mat1 = new THREE.MeshStandardMaterial({ color: 0x29b6f6, roughness: 0.25 });
          const mat2 = new THREE.MeshStandardMaterial({ color: 0xff3b30, roughness: 0.25 });
          const slotMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
          for (let r = 0; r < 6; r++) {
            for (let c = 0; c < 7; c++) {
              const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.52, 16), slotMat);
              hole.rotation.x = Math.PI / 2;
              hole.position.set(c - 3, r + 0.65, -0.35);
              scene.add(hole);
            }
          }

          const falling: { mesh: THREE.Mesh; targetY: number; vy: number }[] = [];
          let turn: 1 | 2 = 1;
          let moves = 0, cpuWait = 0.55, done = false;
          onScoreChange(0, 0, 'Connect 4 in a Row');

          const checkWin = (p: 1 | 2) => {
            for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) {
              if (grid[r][c] !== p) continue;
              for (const [dr, dc] of [[0,1],[1,0],[1,1],[1,-1]]) {
                let k = 1;
                while (k < 4) {
                  const nr = r + dr * k, nc = c + dc * k;
                  if (nr < 0 || nr >= 6 || nc < 0 || nc >= 7 || grid[nr][nc] !== p) break;
                  k++;
                }
                if (k === 4) return true;
              }
            }
            return false;
          };

          dropColRef.current = (col) => {
            if (done || (mode === 'vs_cpu' && turn === 2)) return;
            let row = -1;
            for (let r = 0; r < 6; r++) { if (grid[r][col] === 0) { row = r; break; } }
            if (row < 0) return;

            grid[row][col] = turn;
            moves += 1;
            const m = new THREE.Mesh(discGeo, turn === 1 ? mat1 : mat2);
            m.position.set(col - 3, 6.8, -0.32);
            scene.add(m);
            falling.push({ mesh: m, targetY: row + 0.65, vy: 0 });
            audio.playBounce();

            if (checkWin(turn)) {
              done = true;
              const s1 = turn === 1 ? 1 : 0, s2 = turn === 2 ? 1 : 0;
              onScoreChange(s1, s2, '4 in a Row!');
              burst.spawn(col - 3, row + 0.65, 0.2, turn === 1 ? 0x29b6f6 : 0xff3b30, 18, 6);
              audio.playScore();
              onGameOver(turn, turn === 1 ? 'Blue Connects Four!' : 'Red Connects Four!', s1, s2);
              return;
            }
            if (moves >= 42) {
              done = true;
              onGameOver('draw', 'Draw Connect Four!', 1, 1);
              return;
            }
            turn = turn === 1 ? 2 : 1;
            cpuWait = 0.5;
            setMsg(turn === 1 ? 'BLUE TURN · TAP COLUMN' : mode === 'vs_cpu' ? 'CPU DROPPING...' : 'RED TURN · TAP COLUMN');
          };

          return (dt) => {
            burst.update(dt);
            for (const f of falling) {
              if (f.mesh.position.y > f.targetY) {
                f.vy += 28 * dt;
                f.mesh.position.y = Math.max(f.targetY, f.mesh.position.y - f.vy * dt);
              }
            }
            if (!done && mode === 'vs_cpu' && turn === 2) {
              cpuWait -= dt;
              if (cpuWait <= 0) {
                const openCols = [0,1,2,3,4,5,6].filter((c) => grid[5][c] === 0);
                if (openCols.length > 0) {
                  const pick = openCols[Math.floor(Math.random() * openCols.length)];
                  let row = 0;
                  for (let r = 0; r < 6; r++) { if (grid[r][pick] === 0) { row = r; break; } }
                  grid[row][pick] = 2; moves += 1;
                  const m = new THREE.Mesh(discGeo, mat2);
                  m.position.set(pick - 3, 6.8, -0.32);
                  scene.add(m);
                  falling.push({ mesh: m, targetY: row + 0.65, vy: 0 });
                  audio.playBounce();
                  if (checkWin(2)) {
                    done = true;
                    onScoreChange(0, 1, '4 in a Row!');
                    onGameOver(2, 'CPU Connects Four!', 0, 1);
                  } else if (moves >= 42) {
                    done = true;
                    onGameOver('draw', 'Draw Connect Four!', 1, 1);
                  } else {
                    turn = 1;
                    setMsg('BLUE TURN · TAP COLUMN');
                  }
                }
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
// 22. TIC TAC TOE 3D — Sculpted 3x3 Tabletop Best-of-5 Duel
// ─────────────────────────────────────────────────────────────────────────────
export const TicTacToe3D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const [msg, setMsg] = useState('BLUE X TURN · TAP TILE');
  const rayRef = useRef<((cx: number, cy: number, y?: number) => { x: number; z: number } | null) | null>(null);
  const tapRef = useRef<(r: number, c: number) => void>(() => {});

  return (
    <div
      className="relative w-full h-full max-w-2xl rounded-3xl overflow-hidden border-[4px] border-zinc-950 shadow-[0_8px_0_#111111] bg-[#2D1436] select-none touch-none"
      onPointerDown={(e) => {
        audio.unlock();
        const pt = rayRef.current?.(e.clientX, e.clientY, 0.1);
        if (!pt) return;
        const c = Math.round(pt.x / 2.2 + 1);
        const r = Math.round(pt.z / 2.2 + 1);
        if (r >= 0 && r < 3 && c >= 0 && c < 3) tapRef.current(r, c);
      }}
    >
      <TwoPlayer3DCanvas
        backgroundHex={0x2d1436}
        fogHex={0x2d1436}
        camPos={[0, 10.6, 2.2]}
        lookAt={[0, 0, 0]}
        fov={42}
        minWorldWidth={8.8}
        shadowBounds={6}
        deps={[roundKey, mode]}
        setup={({ scene, raycastFloor }) => {
          rayRef.current = raycastFloor;
          const burst = createBurstPool(scene, 24, 0.15);

          const tray = new THREE.Mesh(
            new THREE.BoxGeometry(7.2, 0.38, 7.2),
            new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.4 }),
          );
          tray.position.y = -0.2;
          tray.receiveShadow = true;
          scene.add(tray);

          const tileGeo = new THREE.BoxGeometry(1.9, 0.12, 1.9);
          const tileMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
          for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
            const tile = new THREE.Mesh(tileGeo, tileMat);
            tile.position.set((c - 1) * 2.2, 0.04, (r - 1) * 2.2);
            tile.receiveShadow = true;
            scene.add(tile);
          }

          const pieces = new THREE.Group();
          scene.add(pieces);
          const blueMat = new THREE.MeshStandardMaterial({ color: 0x29b6f6, roughness: 0.25 });
          const redMat = new THREE.MeshStandardMaterial({ color: 0xff3b30, roughness: 0.25 });

          const makeX = () => {
            const g = new THREE.Group();
            const b1 = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.26, 0.26), blueMat);
            b1.rotation.y = Math.PI / 4;
            const b2 = b1.clone();
            b2.rotation.y = -Math.PI / 4;
            g.add(b1, b2);
            return g;
          };
          const makeO = () => {
            const m = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.15, 10, 24), redMat);
            m.rotation.x = Math.PI / 2;
            return m;
          };

          let grid: (0 | 1 | 2)[][] = Array.from({ length: 3 }, () => [0, 0, 0]);
          let turn: 1 | 2 = 1;
          let s1 = 0, s2 = 0, cpuWait = 0.45, pause = 0, done = false;
          onScoreChange(0, 0, 'First to 3 Wins (Best of 5)');

          const checkWinner = (): 0 | 1 | 2 | 'draw' => {
            for (let i = 0; i < 3; i++) {
              if (grid[i][0] && grid[i][0] === grid[i][1] && grid[i][1] === grid[i][2]) return grid[i][0];
              if (grid[0][i] && grid[0][i] === grid[1][i] && grid[1][i] === grid[2][i]) return grid[0][i];
            }
            if (grid[0][0] && grid[0][0] === grid[1][1] && grid[1][1] === grid[2][2]) return grid[0][0];
            if (grid[0][2] && grid[0][2] === grid[1][1] && grid[1][1] === grid[2][0]) return grid[0][2];
            if (grid.every((row) => row.every((v) => v !== 0))) return 'draw';
            return 0;
          };

          const clearRound = () => {
            grid = Array.from({ length: 3 }, () => [0, 0, 0]);
            while (pieces.children.length > 0) pieces.remove(pieces.children[0]);
            turn = (s1 + s2) % 2 === 0 ? 1 : 2;
            setMsg(turn === 1 ? 'BLUE X TURN' : mode === 'vs_cpu' ? 'CPU O THINKING...' : 'RED O TURN');
          };

          const place = (r: number, c: number) => {
            if (grid[r][c] !== 0 || pause > 0 || done) return;
            grid[r][c] = turn;
            const mark = turn === 1 ? makeX() : makeO();
            mark.position.set((c - 1) * 2.2, 0.25, (r - 1) * 2.2);
            pieces.add(mark);
            audio.playUiClick();
            burst.spawn((c - 1) * 2.2, 0.3, (r - 1) * 2.2, turn === 1 ? 0x29b6f6 : 0xff3b30, 8, 4);

            const res = checkWinner();
            if (res !== 0) {
              if (res === 1) s1 += 1;
              else if (res === 2) s2 += 1;
              onScoreChange(s1, s2, 'Best of 5');
              audio.playScore();
              if (s1 >= 3 || s2 >= 3) {
                done = true;
                onGameOver(s1 >= 3 ? 1 : 2, s1 >= 3 ? 'Blue Wins Tic Tac Toe!' : 'Red Wins Tic Tac Toe!', s1, s2);
              } else {
                pause = 0.7;
                setMsg(res === 'draw' ? 'DRAW ROUND!' : res === 1 ? 'BLUE TAKES ROUND!' : 'RED TAKES ROUND!');
              }
              return;
            }
            turn = turn === 1 ? 2 : 1;
            cpuWait = 0.42;
            setMsg(turn === 1 ? 'BLUE X TURN' : mode === 'vs_cpu' ? 'CPU O THINKING...' : 'RED O TURN');
          };

          tapRef.current = (r, c) => {
            if (!(mode === 'vs_cpu' && turn === 2)) place(r, c);
          };

          return (dt) => {
            burst.update(dt);
            if (done) return;
            if (pause > 0) {
              pause -= dt;
              if (pause <= 0) clearRound();
              return;
            }
            if (mode === 'vs_cpu' && turn === 2) {
              cpuWait -= dt;
              if (cpuWait <= 0) {
                const open: [number, number][] = [];
                for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) if (grid[r][c] === 0) open.push([r, c]);
                if (open.length > 0) {
                  const pick = open[Math.floor(Math.random() * open.length)];
                  place(pick[0], pick[1]);
                }
              }
            }
          };
        }}
      />
      <DualPromptOverlay mode={mode} flipTopPlayer={flipTopPlayer} text={msg} variant="status" />
    </div>
  );
};
