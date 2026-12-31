import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TwoPlayerGameProps } from '../TwoPlayerProps';

const GRID_SIZE = 8;

type CellColor = {
  fill: string;
  hi: string;
  sh: string;
};

const BLOCK_PALETTE: CellColor[] = [
  { fill: '#38BDF8', hi: '#BAE6FD', sh: '#0284C7' }, // Sky
  { fill: '#FACC15', hi: '#FEF08A', sh: '#CA8A04' }, // Gold
  { fill: '#FB7185', hi: '#FECDD3', sh: '#E11D48' }, // Coral
  { fill: '#4ADE80', hi: '#BBF7D0', sh: '#16A34A' }, // Emerald
  { fill: '#C084FC', hi: '#E9D5FF', sh: '#7E22CE' }, // Violet
  { fill: '#FB923C', hi: '#FED7AA', sh: '#C2410C' }, // Tangerine
  { fill: '#2DD4BF', hi: '#99F6E4', sh: '#0F766E' }, // Teal
];

const SHAPE_DEFS: number[][][] = [
  [[0, 0]],
  [[0, 0], [0, 1]],
  [[0, 0], [1, 0]],
  [[0, 0], [0, 1], [0, 2]],
  [[0, 0], [1, 0], [2, 0]],
  [[0, 0], [0, 1], [0, 2], [0, 3]],
  [[0, 0], [1, 0], [2, 0], [3, 0]],
  [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]],
  [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]],
  [[0, 0], [0, 1], [1, 0], [1, 1]],
  [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]],
  [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [2, 1]],
  [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2]],
  [[0, 0], [1, 0], [1, 1]],
  [[0, 1], [1, 0], [1, 1]],
  [[0, 0], [0, 1], [1, 0]],
  [[0, 0], [0, 1], [1, 1]],
  [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]],
  [[0, 2], [1, 2], [2, 0], [2, 1], [2, 2]],
  [[0, 0], [0, 1], [0, 2], [1, 0], [2, 0]],
  [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]],
  [[0, 0], [1, 0], [2, 0], [2, 1]],
  [[0, 1], [1, 1], [2, 0], [2, 1]],
  [[0, 0], [0, 1], [0, 2], [1, 0]],
  [[0, 0], [0, 1], [0, 2], [1, 2]],
  [[0, 0], [0, 1], [0, 2], [1, 1]],
  [[0, 1], [1, 0], [1, 1], [1, 2]],
  [[0, 0], [1, 0], [1, 1], [2, 0]],
  [[0, 1], [1, 0], [1, 1], [2, 1]],
  [[0, 1], [0, 2], [1, 0], [1, 1]],
  [[0, 0], [0, 1], [1, 1], [1, 2]],
  [[0, 0], [1, 0], [1, 1], [2, 1]],
  [[0, 1], [1, 0], [1, 1], [2, 0]],
  [[0, 0], [1, 1]],
  [[0, 1], [1, 0]],
];

interface TrayPiece {
  uid: number;
  cells: [number, number][];
  rows: number;
  cols: number;
  colorIdx: number;
}

type GridState = number[][];

interface Callout {
  id: number;
  text: string;
  xPct: number;
  yPct: number;
  color: string;
}

function makeEmptyGrid(): GridState {
  return Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(-1));
}

let uidCounter = 1;

function createPieceFromDef(defIdx: number): TrayPiece {
  const raw = SHAPE_DEFS[defIdx];
  let maxR = 0;
  let maxC = 0;
  const cells: [number, number][] = raw.map(([r, c]) => {
    if (r > maxR) maxR = r;
    if (c > maxC) maxC = c;
    return [r, c];
  });
  return {
    uid: uidCounter++,
    cells,
    rows: maxR + 1,
    cols: maxC + 1,
    colorIdx: Math.floor(Math.random() * BLOCK_PALETTE.length),
  };
}

function canPlace(grid: GridState, piece: TrayPiece, baseR: number, baseC: number): boolean {
  for (const [dr, dc] of piece.cells) {
    const r = baseR + dr;
    const c = baseC + dc;
    if (r < 0 || r >= GRID_SIZE || c < 0 || c >= GRID_SIZE) return false;
    if (grid[r][c] !== -1) return false;
  }
  return true;
}

function pieceHasAnyFit(grid: GridState, piece: TrayPiece): boolean {
  for (let r = 0; r <= GRID_SIZE - piece.rows; r++) {
    for (let c = 0; c <= GRID_SIZE - piece.cols; c++) {
      if (canPlace(grid, piece, r, c)) return true;
    }
  }
  return false;
}

function generateTray(): TrayPiece[] {
  const picks: TrayPiece[] = [];
  for (let i = 0; i < 3; i++) {
    picks.push(createPieceFromDef(Math.floor(Math.random() * SHAPE_DEFS.length)));
  }
  return picks;
}

function findClearedLines(grid: GridState): { rows: number[]; cols: number[] } {
  const rows: number[] = [];
  const cols: number[] = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    if (grid[r].every((v) => v !== -1)) rows.push(r);
  }
  for (let c = 0; c < GRID_SIZE; c++) {
    let full = true;
    for (let r = 0; r < GRID_SIZE; r++) {
      if (grid[r][c] === -1) {
        full = false;
        break;
      }
    }
    if (full) cols.push(c);
  }
  return { rows, cols };
}

function evaluateBoardForCpu(grid: GridState, piece: TrayPiece, baseR: number, baseC: number): number {
  const copy = grid.map((row) => [...row]);
  for (const [dr, dc] of piece.cells) {
    copy[baseR + dr][baseC + dc] = piece.colorIdx;
  }
  const { rows, cols } = findClearedLines(copy);
  const lineCount = rows.length + cols.length;
  for (const r of rows) {
    for (let c = 0; c < GRID_SIZE; c++) copy[r][c] = -1;
  }
  for (const c of cols) {
    for (let r = 0; r < GRID_SIZE; r++) copy[r][c] = -1;
  }
  let empty = 0;
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (copy[r][c] === -1) empty++;
    }
  }
  // Survival AI: favor clearing space, filling big awkward pieces safely, and leaving fewer isolated holes
  return lineCount * 60 + piece.cells.length * 4 + empty * 0.5 + Math.random() * 2;
}

const PieceMiniSvg: React.FC<{ piece: TrayPiece; cellPx: number; dimmed?: boolean }> = ({
  piece,
  cellPx,
  dimmed,
}) => {
  const pal = BLOCK_PALETTE[piece.colorIdx];
  const gap = Math.max(1.5, cellPx * 0.08);
  const w = piece.cols * cellPx;
  const h = piece.rows * cellPx;
  const rad = Math.max(3, cellPx * 0.22);

  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      className={dimmed ? 'opacity-35 grayscale' : 'opacity-100'}
    >
      {piece.cells.map(([r, c], i) => {
        const x = c * cellPx + gap * 0.5;
        const y = r * cellPx + gap * 0.5;
        const s = cellPx - gap;
        return (
          <g key={i}>
            <rect x={x} y={y} width={s} height={s} rx={rad} fill={pal.sh} stroke="#111111" strokeWidth="2" />
            <rect x={x + 1} y={y + 1} width={s - 2} height={s * 0.78} rx={Math.max(2, rad - 1)} fill={pal.fill} />
            <rect
              x={x + s * 0.16}
              y={y + s * 0.14}
              width={s * 0.62}
              height={Math.max(2, s * 0.18)}
              rx={2}
              fill={pal.hi}
              opacity="0.72"
            />
          </g>
        );
      })}
    </svg>
  );
};

export const BlockBlast2D: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);

  const [grid, setGrid] = useState<GridState>(() => makeEmptyGrid());
  const [tray, setTray] = useState<(TrayPiece | null)[]>(() => generateTray());
  const [turn, setTurn] = useState<1 | 2>(1);
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [drag, setDrag] = useState<{
    slot: number;
    localX: number;
    localY: number;
    isTouch: boolean;
    hoverR: number | null;
    hoverC: number | null;
    valid: boolean;
  } | null>(null);
  const [flashCells, setFlashCells] = useState<Set<string>>(() => new Set());
  const [callout, setCallout] = useState<Callout | null>(null);
  const [cpuHint, setCpuHint] = useState<{ slot: number; r: number; c: number } | null>(null);
  const [done, setDone] = useState(false);
  const [banner, setBanner] = useState('BLUE TURN · PLACE A BLOCK');

  const stateRef = useRef({ grid, tray, turn, done });
  stateRef.current = { grid, tray, turn, done };

  const isBoardRotated = mode === 'local_2p' && flipTopPlayer && turn === 2;
  const isBoardRotatedRef = useRef(isBoardRotated);
  isBoardRotatedRef.current = isBoardRotated;

  const timersRef = useRef<number[]>([]);
  const popIdRef = useRef(1);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    clearTimers();
    setGrid(makeEmptyGrid());
    setTray(generateTray());
    setTurn(1);
    setSelectedSlot(null);
    setDrag(null);
    setFlashCells(new Set());
    setCallout(null);
    setCpuHint(null);
    setDone(false);
    setBanner('BLUE TURN · PLACE A BLOCK');
    onScoreChange(0, 0, 'Survival · First Stuck Loses');
    return clearTimers;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundKey, mode]);

  const clientToLocal = useCallback((el: HTMLElement, clientX: number, clientY: number) => {
    const rect = el.getBoundingClientRect();
    if (isBoardRotatedRef.current) {
      return { x: rect.right - clientX, y: rect.bottom - clientY };
    }
    return { x: clientX - rect.left, y: clientY - rect.top };
  }, []);

  const computeDropCell = useCallback(
    (piece: TrayPiece, clientX: number, clientY: number, isTouch: boolean) => {
      const board = boardRef.current;
      if (!board) return { r: null as number | null, c: null as number | null, valid: false };
      const rect = board.getBoundingClientRect();
      const cellSize = rect.width / GRID_SIZE;
      const liftY = isTouch ? cellSize * (piece.rows * 0.65 + 1.0) : 0;
      const localX = isBoardRotatedRef.current ? rect.right - clientX : clientX - rect.left;
      const localY = (isBoardRotatedRef.current ? rect.bottom - clientY : clientY - rect.top) - liftY;
      const rawC = Math.round(localX / cellSize - piece.cols * 0.5);
      const rawR = Math.round(localY / cellSize - piece.rows * 0.5);

      if (rawR < -1 || rawC < -1 || rawR > GRID_SIZE - piece.rows + 1 || rawC > GRID_SIZE - piece.cols + 1) {
        return { r: null as number | null, c: null as number | null, valid: false };
      }
      const r = Math.max(0, Math.min(GRID_SIZE - piece.rows, rawR));
      const c = Math.max(0, Math.min(GRID_SIZE - piece.cols, rawC));
      return { r, c, valid: canPlace(stateRef.current.grid, piece, r, c) };
    },
    [],
  );

  const [boardPx, setBoardPx] = useState(320);
  useEffect(() => {
    const el = boardRef.current;
    if (!el) return;
    const update = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 40) setBoardPx(w);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const boardCellPx = Math.max(24, boardPx / GRID_SIZE);

  const executePlace = useCallback(
    (slot: number, baseR: number, baseC: number) => {
      const st = stateRef.current;
      if (st.done) return;
      const piece = st.tray[slot];
      if (!piece || !canPlace(st.grid, piece, baseR, baseC)) return;

      const nextGrid = st.grid.map((row) => [...row]);
      for (const [dr, dc] of piece.cells) {
        nextGrid[baseR + dr][baseC + dc] = piece.colorIdx;
      }

      const { rows, cols } = findClearedLines(nextGrid);
      const lineCount = rows.length + cols.length;

      if (lineCount > 0) {
        const flashSet = new Set<string>();
        for (const r of rows) for (let c = 0; c < GRID_SIZE; c++) flashSet.add(`${r},${c}`);
        for (const c of cols) for (let r = 0; r < GRID_SIZE; r++) flashSet.add(`${r},${c}`);
        setFlashCells(flashSet);
        audio.playCoin();
        if (lineCount >= 2) audio.playPowerup();

        const label =
          lineCount >= 4 ? 'MEGA BLAST!' : lineCount === 3 ? 'TRIPLE!' : lineCount === 2 ? 'DOUBLE!' : 'CLEAR!';
        const id = popIdRef.current++;
        setCallout({
          id,
          text: label,
          xPct: Math.max(22, Math.min(78, ((baseC + piece.cols * 0.5) / GRID_SIZE) * 100)),
          yPct: Math.max(18, Math.min(82, ((baseR + piece.rows * 0.5) / GRID_SIZE) * 100)),
          color: lineCount >= 2 ? '#FACC15' : '#FFFFFF',
        });

        const tClear = window.setTimeout(() => setFlashCells(new Set()), 200);
        const tPop = window.setTimeout(() => setCallout((prev) => (prev?.id === id ? null : prev)), 720);
        timersRef.current.push(tClear, tPop);

        for (const r of rows) for (let c = 0; c < GRID_SIZE; c++) nextGrid[r][c] = -1;
        for (const c of cols) for (let r = 0; r < GRID_SIZE; r++) nextGrid[r][c] = -1;
      } else {
        audio.playUiClick();
      }

      let nextTray: (TrayPiece | null)[] = st.tray.map((p, idx) => (idx === slot ? null : p));
      if (nextTray.every((p) => p === null)) {
        nextTray = generateTray();
      }

      setGrid(nextGrid);
      setTray(nextTray);
      setSelectedSlot(null);
      setDrag(null);
      setCpuHint(null);

      // Next player's turn: check if they have ANY legal move left!
      const nextTurn: 1 | 2 = st.turn === 1 ? 2 : 1;
      const nextPlayerCanMove = nextTray.some((p) => p !== null && pieceHasAnyFit(nextGrid, p));

      if (!nextPlayerCanMove) {
        // The player whose turn is next is STUCK and loses immediately!
        const loser = nextTurn;
        const winner: 1 | 2 = st.turn;
        setDone(true);
        audio.playExplosion();
        const loserLabel = loser === 1 ? 'BLUE' : mode === 'vs_cpu' ? 'CPU' : 'RED';
        const winnerLabel = winner === 1 ? 'BLUE' : mode === 'vs_cpu' ? 'CPU' : 'RED';
        setBanner(`${loserLabel} IS STUCK · ${winnerLabel} WINS!`);
        onScoreChange(winner === 1 ? 1 : 0, winner === 2 ? 1 : 0, `${loserLabel} ran out of moves!`);
        const tEnd = window.setTimeout(() => {
          audio.playVictory();
          onGameOver(
            winner,
            `${loserLabel} Stuck — ${winnerLabel} Wins!`,
            winner === 1 ? 1 : 0,
            winner === 2 ? 1 : 0,
          );
        }, 650);
        timersRef.current.push(tEnd);
        return;
      }

      setTurn(nextTurn);
      setBanner(
        nextTurn === 1
          ? 'BLUE TURN · PLACE A BLOCK'
          : mode === 'vs_cpu'
            ? 'CPU THINKING...'
            : 'RED TURN · PLACE A BLOCK',
      );
    },
    [audio, mode, onGameOver, onScoreChange],
  );

  // CPU turn
  useEffect(() => {
    if (mode !== 'vs_cpu' || turn !== 2 || done) return;
    const tThink = window.setTimeout(() => {
      const st = stateRef.current;
      if (st.done || st.turn !== 2) return;
      let best: { slot: number; r: number; c: number; val: number } | null = null;
      for (let slot = 0; slot < st.tray.length; slot++) {
        const piece = st.tray[slot];
        if (!piece) continue;
        for (let r = 0; r <= GRID_SIZE - piece.rows; r++) {
          for (let c = 0; c <= GRID_SIZE - piece.cols; c++) {
            if (!canPlace(st.grid, piece, r, c)) continue;
            const val = evaluateBoardForCpu(st.grid, piece, r, c);
            if (!best || val > best.val) {
              best = { slot, r, c, val };
            }
          }
        }
      }
      if (!best) return;
      const chosen = best;
      setCpuHint({ slot: chosen.slot, r: chosen.r, c: chosen.c });
      const tDrop = window.setTimeout(() => {
        executePlace(chosen.slot, chosen.r, chosen.c);
      }, 300);
      timersRef.current.push(tDrop);
    }, 360);
    timersRef.current.push(tThink);
    return () => window.clearTimeout(tThink);
  }, [mode, turn, done, tray, executePlace]);

  const preview = useMemo(() => {
    const activeCells = new Set<string>();
    const clearRows = new Set<number>();
    const clearCols = new Set<number>();
    let colorIdx = 0;
    let valid = false;

    const src =
      drag && drag.hoverR !== null && drag.hoverC !== null
        ? { slot: drag.slot, r: drag.hoverR, c: drag.hoverC, isValid: drag.valid }
        : cpuHint
          ? { slot: cpuHint.slot, r: cpuHint.r, c: cpuHint.c, isValid: true }
          : null;

    if (src) {
      const piece = tray[src.slot];
      if (piece) {
        colorIdx = piece.colorIdx;
        valid = src.isValid;
        for (const [dr, dc] of piece.cells) activeCells.add(`${src.r + dr},${src.c + dc}`);
        if (src.isValid) {
          const sim = grid.map((row) => [...row]);
          for (const [dr, dc] of piece.cells) sim[src.r + dr][src.c + dc] = piece.colorIdx;
          const { rows, cols } = findClearedLines(sim);
          rows.forEach((r) => clearRows.add(r));
          cols.forEach((c) => clearCols.add(c));
        }
      }
    }
    return { activeCells, clearRows, clearCols, colorIdx, valid };
  }, [drag, cpuHint, tray, grid]);

  const fitMap = useMemo(() => tray.map((p) => (p ? pieceHasAnyFit(grid, p) : false)), [tray, grid]);

  useEffect(() => {
    if (!drag) return;
    const onMove = (e: PointerEvent) => {
      const root = rootRef.current;
      const piece = stateRef.current.tray[drag.slot];
      if (!root || !piece) return;
      const local = clientToLocal(root, e.clientX, e.clientY);
      const drop = computeDropCell(piece, e.clientX, e.clientY, e.pointerType === 'touch');
      setDrag({
        slot: drag.slot,
        localX: local.x,
        localY: local.y,
        isTouch: e.pointerType === 'touch',
        hoverR: drop.r,
        hoverC: drop.c,
        valid: drop.valid,
      });
    };
    const onUp = (e: PointerEvent) => {
      const piece = stateRef.current.tray[drag.slot];
      if (piece) {
        const drop = computeDropCell(piece, e.clientX, e.clientY, e.pointerType === 'touch');
        if (drop.valid && drop.r !== null && drop.c !== null) {
          executePlace(drag.slot, drop.r, drop.c);
          return;
        }
      }
      setSelectedSlot(drag.slot);
      setDrag(null);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [drag?.slot, clientToLocal, computeDropCell, executePlace]); // eslint-disable-line react-hooks/exhaustive-deps

  const activeTurnReady = !done && !(mode === 'vs_cpu' && turn === 2);

  const handleTrayPointerDown = (slot: number, e: React.PointerEvent<HTMLButtonElement>) => {
    if (!activeTurnReady) return;
    const piece = tray[slot];
    if (!piece || !fitMap[slot]) return;
    e.preventDefault();
    e.stopPropagation();
    audio.unlock();
    audio.playUiClick();
    const root = rootRef.current;
    if (!root) return;
    const isTouch = e.pointerType === 'touch';
    const local = clientToLocal(root, e.clientX, e.clientY);
    const drop = computeDropCell(piece, e.clientX, e.clientY, isTouch);
    setSelectedSlot(slot);
    setDrag({
      slot,
      localX: local.x,
      localY: local.y,
      isTouch,
      hoverR: drop.r,
      hoverC: drop.c,
      valid: drop.valid,
    });
  };

  const handleCellTap = (r: number, c: number) => {
    if (!activeTurnReady || selectedSlot === null) return;
    const piece = tray[selectedSlot];
    if (!piece) return;
    const tryCoords: [number, number][] = [
      [r - Math.floor(piece.rows * 0.5), c - Math.floor(piece.cols * 0.5)],
      [r, c],
      [Math.max(0, Math.min(GRID_SIZE - piece.rows, r)), Math.max(0, Math.min(GRID_SIZE - piece.cols, c))],
    ];
    for (const [tr, tc] of tryCoords) {
      if (canPlace(grid, piece, tr, tc)) {
        executePlace(selectedSlot, tr, tc);
        return;
      }
    }
  };

  const draggedPiece = drag ? tray[drag.slot] : null;
  const p1Active = turn === 1;

  return (
    <div
      className="relative w-full h-full overflow-hidden select-none touch-none"
      style={{
        background: 'radial-gradient(circle at 50% 25%, #4A6CF7 0%, #2C3E8C 52%, #1B2552 100%)',
      }}
    >
      <div
        ref={rootRef}
        className={`relative w-full h-full flex flex-col items-center justify-between px-2.5 sm:px-4 py-2 sm:py-3 transition-transform duration-300 ease-in-out ${
          isBoardRotated ? 'rotate-180' : 'rotate-0'
        }`}
      >
        {/* Minimal Turn & Survival Banner — zero points */}
        <div className="w-full max-w-md flex flex-col items-center gap-1 shrink-0">
          <div className="px-2.5 py-0.5 rounded-full bg-[#17224A]/90 border-2 border-zinc-950 text-[10px] font-display font-bold text-amber-300 tracking-wide">
            SURVIVAL · FIRST STUCK LOSES
          </div>
          <div
            className={`px-4 py-1 rounded-full border-[2.5px] border-zinc-950 shadow-[0_3px_0_#0A0F1F] text-xs font-display font-bold tracking-wide ${
              p1Active ? 'bg-[#29B6F6] text-zinc-950' : 'bg-[#FF3B30] text-white'
            }`}
          >
            {banner}
          </div>
        </div>

        {/* Fast 8x8 Block Blast Board (zero heavy transition-all / ping animations) */}
        <div className="relative w-full max-w-[390px] sm:max-w-[430px] aspect-square shrink my-auto flex items-center justify-center">
          <div
            ref={boardRef}
            className="relative w-full h-full grid grid-cols-8 grid-rows-8 gap-[3px] p-2 rounded-[22px] bg-[#162044] border-[4px] border-zinc-950 shadow-[0_8px_0_#0C1228]"
          >
            {grid.map((row, r) =>
              row.map((val, c) => {
                const key = `${r},${c}`;
                const isFlashing = flashCells.has(key);
                const isPreviewCell = preview.activeCells.has(key);
                const willClearLine = preview.clearRows.has(r) || preview.clearCols.has(c);

                const pal =
                  val !== -1
                    ? BLOCK_PALETTE[val % BLOCK_PALETTE.length]
                    : isPreviewCell
                      ? BLOCK_PALETTE[preview.colorIdx % BLOCK_PALETTE.length]
                      : null;

                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleCellTap(r, c)}
                    className="relative rounded-[7px] sm:rounded-[9px] cursor-pointer"
                    style={
                      isFlashing
                        ? {
                            background: '#FEF08A',
                            border: '2px solid #FFFFFF',
                            transform: 'scale(1.06)',
                          }
                        : pal
                          ? val !== -1
                            ? {
                                backgroundColor: willClearLine ? '#FEF08A' : pal.fill,
                                boxShadow: willClearLine
                                  ? `inset 0 -4px 0 ${pal.sh}, inset 0 2px 0 #FFFFFF`
                                  : `inset 0 -4px 0 ${pal.sh}, inset 0 2px 0 ${pal.hi}`,
                                border: '2px solid #0B1024',
                              }
                            : {
                                backgroundColor: preview.valid ? pal.fill : '#EF4444',
                                opacity: preview.valid ? 0.55 : 0.42,
                                border: preview.valid ? '2px dashed #FFFFFF' : '2px dashed #FECACA',
                              }
                          : {
                              backgroundColor: willClearLine ? 'rgba(250, 204, 21, 0.28)' : '#233262',
                              border: '1px solid rgba(255,255,255,0.04)',
                            }
                    }
                    aria-label={`Cell ${r + 1},${c + 1}`}
                  >
                    {val !== -1 && !isFlashing && (
                      <span
                        className="pointer-events-none absolute top-[14%] left-[15%] w-[62%] h-[18%] rounded-full opacity-65"
                        style={{ backgroundColor: willClearLine ? '#FFFFFF' : pal?.hi }}
                      />
                    )}
                  </button>
                );
              }),
            )}

            {/* Clear Callout Popup */}
            {callout && (
              <div
                className="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-1/2 font-display font-bold text-xl sm:text-2xl whitespace-nowrap drop-shadow-[0_3px_0_#0A0F1F]"
                style={{ left: `${callout.xPct}%`, top: `${callout.yPct}%`, color: callout.color }}
              >
                {callout.text}
              </div>
            )}
          </div>
        </div>

        {/* 3-Piece Polyomino Tray */}
        <div
          className={`w-full max-w-[430px] shrink-0 grid grid-cols-3 gap-2 sm:gap-2.5 p-2 rounded-[22px] bg-[#162044]/95 border-[3.5px] border-zinc-950 shadow-[0_6px_0_#0C1228] ${
            activeTurnReady ? 'opacity-100' : 'opacity-65'
          }`}
        >
          {tray.map((piece, slot) => {
            const isDraggingThis = drag?.slot === slot;
            const isSelected = selectedSlot === slot && !isDraggingThis;
            const fits = piece ? fitMap[slot] : false;
            const maxDim = piece ? Math.max(piece.rows, piece.cols) : 3;
            const miniPx = Math.min(20, Math.floor(68 / Math.max(2, maxDim)));

            return (
              <button
                key={slot}
                type="button"
                onPointerDown={(e) => handleTrayPointerDown(slot, e)}
                disabled={!piece || !fits || !activeTurnReady}
                className={`relative h-[86px] sm:h-[96px] rounded-2xl flex items-center justify-center ${
                  piece && fits && activeTurnReady ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'
                } ${
                  isSelected
                    ? 'bg-[#29B6F6]/30 border-[3px] border-[#FACC15]'
                    : cpuHint?.slot === slot
                      ? 'bg-[#FF3B30]/35 border-[3px] border-[#FF3B30]'
                      : 'bg-[#DCE8F3] border-[2.5px] border-[#232A32] shadow-[0_2px_0_#232A32]'
                }`}
                aria-label={piece ? `Block piece ${slot + 1}` : 'Empty slot'}
              >
                {piece && !isDraggingThis && (
                  <PieceMiniSvg piece={piece} cellPx={miniPx} dimmed={!fits} />
                )}
                {piece && !fits && (
                  <span className="absolute bottom-1 px-1.5 py-0.5 rounded bg-[#F25041] border-2 border-[#232A32] text-[9px] font-display font-bold text-white">
                    NO FIT
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {drag && draggedPiece && (
          <div
            className="pointer-events-none absolute z-50 -translate-x-1/2 -translate-y-1/2"
            style={{
              left: `${drag.localX}px`,
              top: `${drag.localY - (drag.isTouch ? boardCellPx * (draggedPiece.rows * 0.65 + 1.0) : 0)}px`,
            }}
          >
            <PieceMiniSvg piece={draggedPiece} cellPx={Math.max(24, boardCellPx * 0.94)} />
          </div>
        )}
      </div>
    </div>
  );
};
