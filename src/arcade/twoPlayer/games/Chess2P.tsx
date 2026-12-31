import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { TwoPlayerGameProps } from '../TwoPlayerProps';
import { addStudioLightRig, createArcadeThree } from '../../three/arcadeThree';

type Color = 'w' | 'b';
type PieceKind = 'K' | 'Q' | 'R' | 'B' | 'N' | 'P';

interface Piece {
  id: number;
  color: Color;
  kind: PieceKind;
  moved?: boolean;
}

type Board = (Piece | null)[][];

interface Move {
  fr: number;
  fc: number;
  tr: number;
  tc: number;
  capture?: boolean;
  castle?: 'K' | 'Q';
}

const PIECE_VALUES: Record<PieceKind, number> = {
  P: 1,
  N: 3,
  B: 3,
  R: 5,
  Q: 9,
  K: 100,
};

let nextPieceId = 1;
function createInitialBoard(): Board {
  nextPieceId = 1;
  const back: PieceKind[] = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];
  const board: Board = Array.from({ length: 8 }, () => Array(8).fill(null));
  for (let c = 0; c < 8; c++) {
    board[0][c] = { id: nextPieceId++, color: 'b', kind: back[c], moved: false };
    board[1][c] = { id: nextPieceId++, color: 'b', kind: 'P', moved: false };
    board[6][c] = { id: nextPieceId++, color: 'w', kind: 'P', moved: false };
    board[7][c] = { id: nextPieceId++, color: 'w', kind: back[c], moved: false };
  }
  return board;
}

function cloneBoard(b: Board): Board {
  return b.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function getPseudoMoves(b: Board, r: number, c: number, includeCastle = true): Move[] {
  const p = b[r][c];
  if (!p) return [];
  const moves: Move[] = [];
  const enemy: Color = p.color === 'w' ? 'b' : 'w';

  const slide = (dirs: [number, number][]) => {
    for (const [dr, dc] of dirs) {
      let nr = r + dr;
      let nc = c + dc;
      while (inBounds(nr, nc)) {
        const t = b[nr][nc];
        if (!t) {
          moves.push({ fr: r, fc: c, tr: nr, tc: nc });
        } else {
          if (t.color === enemy) {
            moves.push({ fr: r, fc: c, tr: nr, tc: nc, capture: true });
          }
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  };

  if (p.kind === 'P') {
    const dir = p.color === 'w' ? -1 : 1;
    const startRow = p.color === 'w' ? 6 : 1;
    if (inBounds(r + dir, c) && !b[r + dir][c]) {
      moves.push({ fr: r, fc: c, tr: r + dir, tc: c });
      if (r === startRow && !b[r + dir * 2][c]) {
        moves.push({ fr: r, fc: c, tr: r + dir * 2, tc: c });
      }
    }
    for (const dc of [-1, 1]) {
      const nr = r + dir;
      const nc = c + dc;
      if (inBounds(nr, nc) && b[nr][nc]?.color === enemy) {
        moves.push({ fr: r, fc: c, tr: nr, tc: nc, capture: true });
      }
    }
  } else if (p.kind === 'N') {
    const jumps = [
      [-2, -1], [-2, 1], [-1, -2], [-1, 2],
      [1, -2], [1, 2], [2, -1], [2, 1],
    ];
    for (const [dr, dc] of jumps) {
      const nr = r + dr;
      const nc = c + dc;
      if (!inBounds(nr, nc)) continue;
      const t = b[nr][nc];
      if (!t || t.color === enemy) {
        moves.push({ fr: r, fc: c, tr: nr, tc: nc, capture: Boolean(t) });
      }
    }
  } else if (p.kind === 'B') {
    slide([[-1, -1], [-1, 1], [1, -1], [1, 1]]);
  } else if (p.kind === 'R') {
    slide([[-1, 0], [1, 0], [0, -1], [0, 1]]);
  } else if (p.kind === 'Q') {
    slide([[-1, -1], [-1, 1], [1, -1], [1, 1], [-1, 0], [1, 0], [0, -1], [0, 1]]);
  } else if (p.kind === 'K') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (!inBounds(nr, nc)) continue;
        const t = b[nr][nc];
        if (!t || t.color === enemy) {
          moves.push({ fr: r, fc: c, tr: nr, tc: nc, capture: Boolean(t) });
        }
      }
    }
    if (includeCastle && !p.moved) {
      const row = p.color === 'w' ? 7 : 0;
      if (r === row && c === 4) {
        const kr = b[row][7];
        if (kr && kr.kind === 'R' && kr.color === p.color && !kr.moved && !b[row][5] && !b[row][6]) {
          moves.push({ fr: r, fc: c, tr: row, tc: 6, castle: 'K' });
        }
        const qr = b[row][0];
        if (qr && qr.kind === 'R' && qr.color === p.color && !qr.moved && !b[row][1] && !b[row][2] && !b[row][3]) {
          moves.push({ fr: r, fc: c, tr: row, tc: 2, castle: 'Q' });
        }
      }
    }
  }
  return moves;
}

function isSquareAttacked(b: Board, tr: number, tc: number, byColor: Color): boolean {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = b[r][c];
      if (!p || p.color !== byColor) continue;
      if (p.kind === 'P') {
        const dir = byColor === 'w' ? -1 : 1;
        if (r + dir === tr && (c - 1 === tc || c + 1 === tc)) return true;
      } else {
        const ms = getPseudoMoves(b, r, c, false);
        if (ms.some((m) => m.tr === tr && m.tc === tc)) return true;
      }
    }
  }
  return false;
}

function isInCheck(b: Board, color: Color): boolean {
  const enemy: Color = color === 'w' ? 'b' : 'w';
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = b[r][c];
      if (p && p.color === color && p.kind === 'K') {
        return isSquareAttacked(b, r, c, enemy);
      }
    }
  }
  return false;
}

function applyMove(b: Board, m: Move): { next: Board; captured: Piece | null } {
  const next = cloneBoard(b);
  const moving = next[m.fr][m.fc];
  const captured = next[m.tr][m.tc];
  if (!moving) return { next, captured: null };
  next[m.fr][m.fc] = null;
  moving.moved = true;
  if (moving.kind === 'P' && (m.tr === 0 || m.tr === 7)) {
    moving.kind = 'Q';
  }
  next[m.tr][m.tc] = moving;
  if (m.castle === 'K') {
    const rook = next[m.tr][7];
    next[m.tr][7] = null;
    if (rook) {
      rook.moved = true;
      next[m.tr][5] = rook;
    }
  } else if (m.castle === 'Q') {
    const rook = next[m.tr][0];
    next[m.tr][0] = null;
    if (rook) {
      rook.moved = true;
      next[m.tr][3] = rook;
    }
  }
  return { next, captured };
}

function getLegalMoves(b: Board, color: Color): Move[] {
  const enemy: Color = color === 'w' ? 'b' : 'w';
  const legal: Move[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (b[r][c]?.color !== color) continue;
      for (const m of getPseudoMoves(b, r, c, true)) {
        if (m.castle) {
          if (isInCheck(b, color)) continue;
          const passCol = m.castle === 'K' ? 5 : 3;
          if (isSquareAttacked(b, m.tr, passCol, enemy)) continue;
        }
        const { next } = applyMove(b, m);
        if (!isInCheck(next, color)) legal.push(m);
      }
    }
  }
  return legal;
}

const PIECE_UNICODE: Record<Color, Record<PieceKind, string>> = {
  w: { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙' },
  b: { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟' },
};

const SQ = 0.92;
const BOARD_OFFSET = 3.5 * SQ;
const boardToWorldX = (c: number) => c * SQ - BOARD_OFFSET;
const boardToWorldZ = (r: number) => r * SQ - BOARD_OFFSET;

function buildSculptedPiece(kind: PieceKind, mat: THREE.Material, accentMat: THREE.Material, isWhite: boolean): THREE.Group {
  const g = new THREE.Group();

  // Shared weighted plinth base
  const basePts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.32, 0),
    new THREE.Vector2(0.32, 0.08),
    new THREE.Vector2(0.26, 0.14),
  ];

  const makeLathe = (pts: THREE.Vector2[]) => {
    const mesh = new THREE.Mesh(new THREE.LatheGeometry(pts, 18), mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  if (kind === 'P') {
    g.add(
      makeLathe([
        ...basePts,
        new THREE.Vector2(0.16, 0.34),
        new THREE.Vector2(0.11, 0.56),
        new THREE.Vector2(0.18, 0.6),
        new THREE.Vector2(0.11, 0.64),
        new THREE.Vector2(0, 0.64),
      ]),
    );
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 16), mat);
    head.position.y = 0.78;
    head.castShadow = true;
    g.add(head);
  } else if (kind === 'R') {
    g.add(
      makeLathe([
        ...basePts,
        new THREE.Vector2(0.22, 0.25),
        new THREE.Vector2(0.19, 0.74),
        new THREE.Vector2(0.26, 0.84),
        new THREE.Vector2(0.26, 0.96),
        new THREE.Vector2(0.19, 0.96),
        new THREE.Vector2(0.19, 0.9),
        new THREE.Vector2(0, 0.9),
      ]),
    );
    // 6 rook battlements
    for (let i = 0; i < 6; i++) {
      const ang = (i * Math.PI * 2) / 6;
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.08), mat);
      tooth.position.set(Math.cos(ang) * 0.22, 1.01, Math.sin(ang) * 0.22);
      tooth.rotation.y = -ang + Math.PI / 2;
      tooth.castShadow = true;
      g.add(tooth);
    }
  } else if (kind === 'N') {
    // Weighted pedestal + stylized sculpted knight head
    g.add(
      makeLathe([
        ...basePts,
        new THREE.Vector2(0.24, 0.2),
        new THREE.Vector2(0.2, 0.26),
        new THREE.Vector2(0, 0.26),
      ]),
    );
    const shape = new THREE.Shape();
    shape.moveTo(-0.18, 0.22);
    shape.lineTo(0.18, 0.22);
    shape.quadraticCurveTo(0.16, 0.56, 0.04, 0.76);
    shape.lineTo(0.26, 0.82);
    shape.lineTo(0.2, 0.95);
    shape.lineTo(-0.02, 1.08);
    shape.lineTo(-0.08, 1.2);
    shape.lineTo(-0.15, 1.06);
    shape.quadraticCurveTo(-0.26, 0.72, -0.18, 0.22);

    const extrude = new THREE.ExtrudeGeometry(shape, {
      depth: 0.2,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.03,
      bevelSegments: 2,
    });
    extrude.center();
    const horse = new THREE.Mesh(extrude, mat);
    horse.position.set(0, 0.72, 0);
    // Rotate knight toward opposing side
    horse.rotation.y = isWhite ? -Math.PI / 2 : Math.PI / 2;
    horse.castShadow = true;
    g.add(horse);

    // Subtle mane crest stripe
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.07), accentMat);
    crest.position.set(0, 0.78, isWhite ? 0.14 : -0.14);
    g.add(crest);
  } else if (kind === 'B') {
    g.add(
      makeLathe([
        ...basePts,
        new THREE.Vector2(0.2, 0.28),
        new THREE.Vector2(0.14, 0.68),
        new THREE.Vector2(0.22, 0.73),
        new THREE.Vector2(0.15, 0.78),
        new THREE.Vector2(0.19, 0.95),
        new THREE.Vector2(0.07, 1.18),
        new THREE.Vector2(0, 1.22),
      ]),
    );
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 12), accentMat);
    finial.position.y = 1.25;
    g.add(finial);
  } else if (kind === 'Q') {
    g.add(
      makeLathe([
        ...basePts,
        new THREE.Vector2(0.22, 0.34),
        new THREE.Vector2(0.14, 0.85),
        new THREE.Vector2(0.24, 0.92),
        new THREE.Vector2(0.17, 0.98),
        new THREE.Vector2(0.26, 1.18),
        new THREE.Vector2(0.14, 1.22),
        new THREE.Vector2(0.08, 1.32),
        new THREE.Vector2(0, 1.34),
      ]),
    );
    const crownRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 8, 20), accentMat);
    crownRing.position.y = 1.18;
    crownRing.rotation.x = Math.PI / 2;
    g.add(crownRing);
    const gem = new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 14), accentMat);
    gem.position.y = 1.39;
    g.add(gem);
  } else {
    // King
    g.add(
      makeLathe([
        ...basePts,
        new THREE.Vector2(0.23, 0.36),
        new THREE.Vector2(0.15, 0.95),
        new THREE.Vector2(0.25, 1.03),
        new THREE.Vector2(0.17, 1.1),
        new THREE.Vector2(0.24, 1.28),
        new THREE.Vector2(0.12, 1.35),
        new THREE.Vector2(0, 1.38),
      ]),
    );
    const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.3, 0.075), accentMat);
    vBar.position.y = 1.5;
    g.add(vBar);
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.075, 0.075), accentMat);
    hBar.position.y = 1.53;
    g.add(hBar);
  }

  // Team collar ring near base
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.024, 8, 22), accentMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.14;
  g.add(ring);

  return g;
}

type CamPreset = '3d' | 'top' | 'side';

const CAM_POSITIONS: Record<CamPreset, [number, number, number]> = {
  '3d': [0, 8.6, 8.2],
  top: [0, 12.6, 0.6],
  side: [9.4, 6.2, 2.2],
};

export const Chess2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const [board, setBoard] = useState<Board>(() => createInitialBoard());
  const [turn, setTurn] = useState<Color>('w');
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [lastMove, setLastMove] = useState<{ fr: number; fc: number; tr: number; tc: number } | null>(null);
  const [capturedByW, setCapturedByW] = useState<Piece[]>([]);
  const [capturedByB, setCapturedByB] = useState<Piece[]>([]);
  const [status, setStatus] = useState<string>('Blue (White) to move');
  const [camPreset, setCamPreset] = useState<CamPreset>('3d');

  const mountRef = useRef<HTMLDivElement>(null);
  const botRef = useRef<number | null>(null);

  const legalMoves = useMemo(() => getLegalMoves(board, turn), [board, turn]);
  const selectedMoves = useMemo(() => {
    if (!selected) return [];
    return legalMoves.filter((m) => m.fr === selected[0] && m.fc === selected[1]);
  }, [legalMoves, selected]);

  // Refs synced to Three.js scene loop
  const stateRef = useRef({
    board,
    selected,
    selectedMoves,
    lastMove,
    camPreset,
    handleSquare: (_r: number, _c: number) => {},
  });

  useEffect(() => {
    if (botRef.current) window.clearTimeout(botRef.current);
    setBoard(createInitialBoard());
    setTurn('w');
    setSelected(null);
    setLastMove(null);
    setCapturedByW([]);
    setCapturedByB([]);
    setStatus('Blue (White) to move');
    onScoreChange(0, 0, '3D Chess');
    return () => {
      if (botRef.current) window.clearTimeout(botRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundKey, mode]);

  const executeMove = (m: Move, curTurn: Color, curBoard: Board, curW: Piece[], curB: Piece[]) => {
    const { next, captured } = applyMove(curBoard, m);
    const nw = captured && curTurn === 'w' ? [...curW, captured] : curW;
    const nb = captured && curTurn === 'b' ? [...curB, captured] : curB;

    if (captured) audio.playHit();
    else audio.playWoodTap();

    setBoard(next);
    setCapturedByW(nw);
    setCapturedByB(nb);
    setSelected(null);
    setLastMove({ fr: m.fr, fc: m.fc, tr: m.tr, tc: m.tc });

    const p1Mat = nw.reduce((sum, p) => sum + PIECE_VALUES[p.kind], 0);
    const p2Mat = nb.reduce((sum, p) => sum + PIECE_VALUES[p.kind], 0);

    const nextTurn: Color = curTurn === 'w' ? 'b' : 'w';
    const nextLegal = getLegalMoves(next, nextTurn);
    const checked = isInCheck(next, nextTurn);

    if (nextLegal.length === 0) {
      if (checked) {
        audio.playVictory();
        const winner = curTurn === 'w' ? 1 : 2;
        setStatus(winner === 1 ? 'Checkmate! Blue Wins!' : 'Checkmate! Red Wins!');
        onScoreChange(winner === 1 ? 1 : 0, winner === 2 ? 1 : 0, 'Checkmate');
        onGameOver(
          winner,
          winner === 1 ? 'Checkmate! Blue Takes the King!' : 'Checkmate! Red Takes the King!',
          p1Mat + 10,
          p2Mat + (winner === 2 ? 10 : 0),
        );
      } else {
        audio.playDash();
        setStatus('Stalemate — Draw!');
        onScoreChange(p1Mat, p2Mat, 'Stalemate');
        onGameOver('draw', 'Stalemate! Neither King Can Move', p1Mat, p2Mat);
      }
      return;
    }

    onScoreChange(p1Mat, p2Mat, checked ? 'CHECK!' : nextTurn === 'w' ? 'Blue Turn' : 'Red Turn');
    setTurn(nextTurn);
    setStatus(
      checked
        ? `${nextTurn === 'w' ? 'Blue' : 'Red'} King in CHECK!`
        : nextTurn === 'w'
        ? 'Blue (White) to move'
        : mode === 'vs_cpu'
        ? 'CPU (Red) thinking...'
        : 'Red (Black) to move',
    );
  };

  useEffect(() => {
    if (mode === 'vs_cpu' && turn === 'b' && legalMoves.length > 0) {
      botRef.current = window.setTimeout(() => {
        let best = legalMoves[0];
        let bestScore = -9999;
        for (const m of legalMoves) {
          const { next, captured } = applyMove(board, m);
          let sc = Math.random() * 0.4;
          if (captured) sc += PIECE_VALUES[captured.kind] * 10;
          if (isInCheck(next, 'w')) sc += 4;
          if (m.tr >= 2 && m.tr <= 5 && m.tc >= 2 && m.tc <= 5) sc += 0.9;
          const movingKind = board[m.fr][m.fc]?.kind;
          if (movingKind && isSquareAttacked(next, m.tr, m.tc, 'w')) {
            sc -= PIECE_VALUES[movingKind] * 4.5;
          }
          if (sc > bestScore) {
            bestScore = sc;
            best = m;
          }
        }
        executeMove(best, 'b', board, capturedByW, capturedByB);
      }, 480);
      return () => {
        if (botRef.current) window.clearTimeout(botRef.current);
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn, mode, legalMoves]);

  const handleSquareClick = (r: number, c: number) => {
    if (mode === 'vs_cpu' && turn === 'b') return;
    const matchMove = selectedMoves.find((m) => m.tr === r && m.tc === c);
    if (matchMove) {
      executeMove(matchMove, turn, board, capturedByW, capturedByB);
      return;
    }
    const piece = board[r][c];
    if (piece && piece.color === turn) {
      setSelected([r, c]);
      audio.playUiClick();
    } else {
      setSelected(null);
    }
  };

  stateRef.current = {
    board,
    selected,
    selectedMoves,
    lastMove,
    camPreset,
    handleSquare: handleSquareClick,
  };

  // Dedicated Three.js Scene Effect (mounted once, reacts via stateRef)
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const handle = createArcadeThree(mount, 0x131d2e, 0x131d2e, { maxDpr: 1.5 });
    const { scene, renderer } = handle;

    const camera = new THREE.PerspectiveCamera(42, Math.max(1, mount.clientWidth) / Math.max(1, mount.clientHeight), 0.1, 60);
    const getScaledCam = (preset: CamPreset, aspect: number): [number, number, number] => {
      const base = CAM_POSITIONS[preset];
      const baseDist = Math.hypot(base[0], base[1], base[2]);
      const halfTan = Math.tan(THREE.MathUtils.degToRad(42) * 0.5);
      const minDist = (9.2 * 0.5) / (halfTan * Math.max(0.36, aspect));
      const widthScale = baseDist > 0 ? Math.max(1.0, minDist / baseDist) : 1.0;
      const portraitScale = aspect < 0.9 ? Math.min(2.35, 1.05 / Math.max(0.42, aspect)) : 1.0;
      const scale = Math.max(widthScale, portraitScale);
      return [base[0] * scale, base[1] * scale, base[2] * scale];
    };
    const initCam = getScaledCam('3d', camera.aspect);
    camera.position.set(...initCam);
    camera.lookAt(0, 0.2, 0);

    addStudioLightRig(scene, {
      keyPos: [8, 15, 10],
      keyColor: 0xfff7e6,
      keyIntensity: 2.1,
      shadowBounds: 7,
      hemiSky: 0xdbeafe,
      hemiGround: 0x292524,
      rimColor: 0x38bdf8,
    });

    // Studio table surface
    const table = new THREE.Mesh(
      new THREE.CylinderGeometry(9.5, 10, 0.4, 48),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.18 }),
    );
    table.position.y = -0.68;
    table.receiveShadow = true;
    scene.add(table);

    // Sculpted Walnut & Brass pedestal
    const frameW = SQ * 8 + 0.85;
    const baseWood = new THREE.Mesh(
      new THREE.BoxGeometry(frameW, 0.48, frameW),
      new THREE.MeshStandardMaterial({ color: 0x5c2d16, roughness: 0.44, metalness: 0.12 }),
    );
    baseWood.position.y = -0.26;
    baseWood.receiveShadow = true;
    baseWood.castShadow = true;
    scene.add(baseWood);

    const brassTrim = new THREE.Mesh(
      new THREE.BoxGeometry(frameW + 0.12, 0.12, frameW + 0.12),
      new THREE.MeshStandardMaterial({ color: 0xd4a017, roughness: 0.26, metalness: 0.86 }),
    );
    brassTrim.position.y = -0.05;
    scene.add(brassTrim);

    // 64 individual clickable squares
    const lightMat = new THREE.MeshStandardMaterial({ color: 0xfaf3e3, roughness: 0.24, metalness: 0.06 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x3b2c5e, roughness: 0.26, metalness: 0.1 });
    const lastLightMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.24, metalness: 0.08 });
    const lastDarkMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.24, metalness: 0.08 });

    const squareMeshes: THREE.Mesh[][] = [];
    const clickTargets: THREE.Object3D[] = [];
    const sqGeo = new THREE.BoxGeometry(SQ, 0.08, SQ);

    for (let r = 0; r < 8; r++) {
      squareMeshes[r] = [];
      for (let c = 0; c < 8; c++) {
        const isDark = (r + c) % 2 === 1;
        const m = new THREE.Mesh(sqGeo, isDark ? darkMat : lightMat);
        m.position.set(boardToWorldX(c), 0.01, boardToWorldZ(r));
        m.receiveShadow = true;
        m.userData = { r, c };
        scene.add(m);
        squareMeshes[r][c] = m;
        clickTargets.push(m);
      }
    }

    // Selection glow ring & move indicator group
    const selectRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.41, 0.05, 10, 32),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.8, roughness: 0.2 }),
    );
    selectRing.rotation.x = Math.PI / 2;
    selectRing.position.y = 0.08;
    selectRing.visible = false;
    scene.add(selectRing);

    const indicatorGroup = new THREE.Group();
    scene.add(indicatorGroup);
    const moveDotGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.03, 20);
    const moveDotMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.65, transparent: true, opacity: 0.9 });
    const capRingGeo = new THREE.TorusGeometry(0.39, 0.055, 8, 28);
    const capRingMat = new THREE.MeshStandardMaterial({ color: 0xff3b30, emissive: 0xdc2626, emissiveIntensity: 0.75 });

    // Piece materials
    const whitePieceMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.18,
      metalness: 0.1,
    });
    const whiteAccentMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.24, metalness: 0.65 });

    const blackPieceMat = new THREE.MeshStandardMaterial({
      color: 0x1f2937,
      roughness: 0.18,
      metalness: 0.24,
    });
    const blackAccentMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.24, metalness: 0.7 });

    // Piece registry keyed by unique piece id (for smooth hopping transitions!)
    interface PieceActor {
      id: number;
      kind: PieceKind;
      color: Color;
      mesh: THREE.Group;
      startX: number;
      startZ: number;
      targetX: number;
      targetZ: number;
      hopProgress: number; // 0..1
    }
    const actors = new Map<number, PieceActor>();

    // Raycasting on pointer tap
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const onPointerDown = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(clickTargets, false);
      if (hits.length > 0) {
        const { r, c } = hits[0].object.userData as { r: number; c: number };
        stateRef.current.handleSquare(r, c);
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);

    const ro = new ResizeObserver(() => {
      handle.resize(mount.clientWidth, mount.clientHeight, camera);
    });
    ro.observe(mount);

    let lastIndicatorsKey = '';

    const stopLoop = handle.startLoop((dt) => {
      const { board: curBoard, selected: curSel, selectedMoves: curMoves, lastMove: curLast, camPreset: preset } = stateRef.current;

      // Update square highlight materials
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const isDark = (r + c) % 2 === 1;
          const isLast =
            curLast &&
            ((curLast.fr === r && curLast.fc === c) || (curLast.tr === r && curLast.tc === c));
          squareMeshes[r][c].material = isLast
            ? isDark
              ? lastDarkMat
              : lastLightMat
            : isDark
            ? darkMat
            : lightMat;
        }
      }

      // Sync piece actors
      const aliveIds = new Set<number>();
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = curBoard[r][c];
          if (!p) continue;
          aliveIds.add(p.id);
          const tx = boardToWorldX(c);
          const tz = boardToWorldZ(r);
          let actor = actors.get(p.id);
          if (!actor || actor.kind !== p.kind) {
            if (actor) scene.remove(actor.mesh);
            const mesh = buildSculptedPiece(
              p.kind,
              p.color === 'w' ? whitePieceMat : blackPieceMat,
              p.color === 'w' ? whiteAccentMat : blackAccentMat,
              p.color === 'w',
            );
            mesh.position.set(tx, 0.05, tz);
            scene.add(mesh);
            actor = { id: p.id, kind: p.kind, color: p.color, mesh, startX: tx, startZ: tz, targetX: tx, targetZ: tz, hopProgress: 1 };
            actors.set(p.id, actor);
          } else if (Math.abs(actor.targetX - tx) > 0.01 || Math.abs(actor.targetZ - tz) > 0.01) {
            actor.startX = actor.mesh.position.x;
            actor.startZ = actor.mesh.position.z;
            actor.targetX = tx;
            actor.targetZ = tz;
            actor.hopProgress = 0;
          }
        }
      }

      // Remove captured pieces
      for (const [id, actor] of actors.entries()) {
        if (!aliveIds.has(id)) {
          scene.remove(actor.mesh);
          actors.delete(id);
        } else if (actor.hopProgress < 1) {
          actor.hopProgress = Math.min(1, actor.hopProgress + dt * 3.8);
          const t = actor.hopProgress;
          const ease = 1 - Math.pow(1 - t, 3);
          actor.mesh.position.x = THREE.MathUtils.lerp(actor.startX, actor.targetX, ease);
          actor.mesh.position.z = THREE.MathUtils.lerp(actor.startZ, actor.targetZ, ease);
          actor.mesh.position.y = 0.05 + Math.sin(t * Math.PI) * 0.85;
        } else {
          const isSel = curSel && Math.abs(boardToWorldX(curSel[1]) - actor.targetX) < 0.1 && Math.abs(boardToWorldZ(curSel[0]) - actor.targetZ) < 0.1;
          actor.mesh.position.y = THREE.MathUtils.damp(actor.mesh.position.y, isSel ? 0.34 : 0.05, 10, dt);
        }
      }

      // Selection ring
      if (curSel) {
        selectRing.visible = true;
        selectRing.position.x = boardToWorldX(curSel[1]);
        selectRing.position.z = boardToWorldZ(curSel[0]);
      } else {
        selectRing.visible = false;
      }

      // Move indicators (rebuild only when selection moves change)
      const indKey = curMoves.map((m) => `${m.tr},${m.tc},${m.capture ? 1 : 0}`).join('|');
      if (indKey !== lastIndicatorsKey) {
        lastIndicatorsKey = indKey;
        while (indicatorGroup.children.length > 0) {
          indicatorGroup.remove(indicatorGroup.children[0]);
        }
        for (const m of curMoves) {
          if (m.capture) {
            const ring = new THREE.Mesh(capRingGeo, capRingMat);
            ring.rotation.x = Math.PI / 2;
            ring.position.set(boardToWorldX(m.tc), 0.08, boardToWorldZ(m.tr));
            indicatorGroup.add(ring);
          } else {
            const dot = new THREE.Mesh(moveDotGeo, moveDotMat);
            dot.position.set(boardToWorldX(m.tc), 0.07, boardToWorldZ(m.tr));
            indicatorGroup.add(dot);
          }
        }
      }

      // Smooth damped camera preset glide with portrait horizontal width fit
      const targetPos = getScaledCam(preset, camera.aspect);
      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetPos[0], 5.5, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetPos[1], 5.5, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, targetPos[2], 5.5, dt);
      camera.lookAt(0, 0.15, 0);
    }, camera);

    return () => {
      stopLoop();
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      handle.dispose();
    };
  }, [roundKey]);

  return (
    <div className="relative w-full h-full overflow-hidden rounded-[26px] border-[4px] border-[#232A32] shadow-[0_8px_0_#232A32] bg-[#DCE8F3] select-none">
      {/* Isolated WebGL mount */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full cursor-pointer" />

      {/* Top Captured Tray & Turn Status */}
      <div
        className={`pointer-events-none absolute top-3 inset-x-3 flex items-center justify-between gap-2 px-3 py-1.5 rounded-2xl bg-[#FFFFFF]/95 border-[3px] border-[#232A32] shadow-[0_4px_0_#232A32] ${
          flipTopPlayer && mode === 'local_2p' ? 'rotate-180' : ''
        }`}
      >
        <div className="flex items-center gap-1 min-h-[20px] flex-wrap text-base text-[#232A32]">
          <span className="text-[11px] font-display font-bold text-[#F25041] mr-1">RED</span>
          {capturedByB.map((p, i) => (
            <span key={i} className="leading-none">{PIECE_UNICODE[p.color][p.kind]}</span>
          ))}
        </div>
        <span className={`text-xs font-display font-bold ${turn === 'b' ? 'text-[#F25041]' : 'text-[#1DA1E8]'}`}>
          {status}
        </span>
      </div>

      {/* Bottom Dock: Blue Status + Captured + Camera View Switcher */}
      <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 w-[min(480px,95%)] flex items-center justify-between gap-2 px-3 py-1.5 rounded-2xl bg-[#FFFFFF]/95 border-[3px] border-[#232A32] shadow-[0_5px_0_#232A32]">
        <div className="flex items-center gap-1.5 min-h-[20px] flex-wrap text-sm text-[#232A32]">
          <span className="text-[11px] font-display font-bold text-[#1DA1E8]">BLUE</span>
          {turn === 'w' && <span className="px-1.5 py-0.5 rounded bg-[#1DA1E8] border-2 border-[#232A32] text-white text-[10px] font-display font-bold">{status}</span>}
          {capturedByW.map((p, i) => (
            <span key={i} className="leading-none">{PIECE_UNICODE[p.color][p.kind]}</span>
          ))}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {([
            ['3d', '3D'],
            ['top', 'Top'],
            ['side', 'Side'],
          ] as [CamPreset, string][]).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setCamPreset(id);
                audio.playUiClick();
              }}
              className={`px-2.5 py-1 rounded-lg border-[2.5px] border-[#232A32] text-[11px] font-display font-bold cursor-pointer transition-colors ${
                camPreset === id ? 'bg-[#F5B422] text-[#232A32]' : 'bg-[#EAF2FA] text-[#232A32] hover:bg-[#DCE8F3]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
