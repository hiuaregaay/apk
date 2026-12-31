import React, { useEffect, useRef, useState } from 'react';
import { TwoPlayerGameProps } from '../TwoPlayerProps';
import { SplitPhoneFrame } from '../components/SplitPhoneFrame';

const COLS = 7;
const ROWS = 6;
type Cell = 0 | 1 | 2;
type Variant = 'classic' | 'popout';

function checkFour(grid: Cell[][]): [number, number][] | null {
  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const p = grid[r][c];
      if (p === 0) continue;
      for (const [dr, dc] of dirs) {
        const line: [number, number][] = [[r, c]];
        for (let k = 1; k < 4; k++) {
          const nr = r + dr * k;
          const nc = c + dc * k;
          if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS || grid[nr][nc] !== p) break;
          line.push([nr, nc]);
        }
        if (line.length === 4) return line;
      }
    }
  }
  return null;
}

function dropRow(grid: Cell[][], col: number): number {
  for (let r = ROWS - 1; r >= 0; r--) {
    if (grid[r][col] === 0) return r;
  }
  return -1;
}

function scoreWindow(grid: Cell[][], r: number, c: number, dr: number, dc: number, player: 1 | 2): number {
  const opp = player === 1 ? 2 : 1;
  let mine = 0;
  let enemy = 0;
  for (let k = 0; k < 4; k++) {
    const v = grid[r + dr * k][c + dc * k];
    if (v === player) mine++;
    else if (v === opp) enemy++;
  }
  if (mine === 4) return 10000;
  if (enemy === 4) return -9000;
  if (mine === 3 && enemy === 0) return 90;
  if (mine === 2 && enemy === 0) return 14;
  if (enemy === 3 && mine === 0) return -80;
  return 0;
}

function evaluateBoard(grid: Cell[][], player: 1 | 2): number {
  let score = 0;
  // Center column preference
  for (let r = 0; r < ROWS; r++) {
    if (grid[r][3] === player) score += 8;
  }
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (c + 3 < COLS) score += scoreWindow(grid, r, c, 0, 1, player);
      if (r + 3 < ROWS) score += scoreWindow(grid, r, c, 1, 0, player);
      if (r + 3 < ROWS && c + 3 < COLS) score += scoreWindow(grid, r, c, 1, 1, player);
      if (r + 3 < ROWS && c - 3 >= 0) score += scoreWindow(grid, r, c, 1, -1, player);
    }
  }
  return score;
}

function pickBotColumn(grid: Cell[][]): number {
  const validCols = Array.from({ length: COLS }, (_, c) => c).filter((c) => dropRow(grid, c) >= 0);
  if (validCols.length === 0) return -1;

  let bestCol = validCols[0];
  let bestScore = -Infinity;

  for (const c of validCols) {
    const r = dropRow(grid, c);
    const copy = grid.map((row) => [...row]);
    copy[r][c] = 2;
    if (checkFour(copy)) return c;

    // Immediate block check
    const blockCopy = grid.map((row) => [...row]);
    blockCopy[r][c] = 1;
    let s = evaluateBoard(copy, 2) + (checkFour(blockCopy) ? 5000 : 0);

    // Avoid giving opponent a winning reply directly above
    if (r > 0) {
      copy[r - 1][c] = 1;
      if (checkFour(copy)) s -= 4000;
    }

    if (s > bestScore) {
      bestScore = s;
      bestCol = c;
    }
  }
  return bestCol;
}

export const ConnectFour2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const [variant, setVariant] = useState<Variant>('popout');
  const [grid, setGrid] = useState<Cell[][]>(() =>
    Array.from({ length: ROWS }, () => Array(COLS).fill(0)),
  );
  const [turn, setTurn] = useState<1 | 2>(1);
  const [hoverCol, setHoverCol] = useState<number | null>(null);
  const [winCells, setWinCells] = useState<[number, number][] | null>(null);
  const [lastDrop, setLastDrop] = useState<[number, number] | null>(null);
  const [moveCount, setMoveCount] = useState(0);
  const [bombCharges, setBombCharges] = useState<[number, number]>([1, 1]);
  const [bombArmed, setBombArmed] = useState(false);
  const botRef = useRef<number | null>(null);

  useEffect(() => {
    if (botRef.current) window.clearTimeout(botRef.current);
    setGrid(Array.from({ length: ROWS }, () => Array(COLS).fill(0)));
    setTurn(1);
    setWinCells(null);
    setLastDrop(null);
    setMoveCount(0);
    setBombCharges([1, 1]);
    setBombArmed(false);
    onScoreChange(0, 0, variant === 'popout' ? 'Pop-Out + Bomb!' : '4 in a Row');
    return () => {
      if (botRef.current) window.clearTimeout(botRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundKey, mode, variant]);

  const finishIfWin = (next: Cell[][], actor: 1 | 2): boolean => {
    const win = checkFour(next);
    if (win) {
      setWinCells(win);
      audio.playVictory();
      onScoreChange(actor === 1 ? 1 : 0, actor === 2 ? 1 : 0, '4 Connected!');
      onGameOver(
        actor,
        actor === 1
          ? 'Blue Connects 4!'
          : mode === 'vs_cpu'
          ? 'CPU Connects 4!'
          : 'Red Connects 4!',
        actor === 1 ? 1 : 0,
        actor === 2 ? 1 : 0,
      );
      return true;
    }
    return false;
  };

  const handleDrop = (col: number, actor: 1 | 2) => {
    if (winCells) return;
    const r = dropRow(grid, col);
    if (r < 0) return;

    const next = grid.map((row) => [...row]);

    // Power-Bomb clears the 3 discs beneath drop point!
    if (bombArmed && bombCharges[actor - 1] > 0) {
      audio.playExplosion();
      for (let rr = r; rr < Math.min(ROWS, r + 2); rr++) {
        for (let cc = Math.max(0, col - 1); cc <= Math.min(COLS - 1, col + 1); cc++) {
          next[rr][cc] = 0;
        }
      }
      // Collapse gravity after blast
      for (let cc = 0; cc < COLS; cc++) {
        const colVals: Cell[] = [];
        for (let rr = ROWS - 1; rr >= 0; rr--) {
          if (next[rr][cc] !== 0) colVals.push(next[rr][cc]);
        }
        for (let rr = ROWS - 1; rr >= 0; rr--) {
          next[rr][cc] = colVals[ROWS - 1 - rr] ?? 0;
        }
      }
      setGrid(next);
      setBombArmed(false);
      setBombCharges((prev) => (actor === 1 ? [prev[0] - 1, prev[1]] : [prev[0], prev[1] - 1]));
      setMoveCount((m) => m + 1);
      if (!finishIfWin(next, actor)) setTurn(actor === 1 ? 2 : 1);
      return;
    }

    next[r][col] = actor;
    setGrid(next);
    setLastDrop([r, col]);
    setMoveCount((m) => m + 1);
    audio.playWoodTap();

    if (finishIfWin(next, actor)) return;

    if (next[0].every((c) => c !== 0)) {
      audio.playDash();
      onGameOver('draw', 'Board Full — Draw!', 0, 0);
      return;
    }

    setTurn(actor === 1 ? 2 : 1);
  };

  const handlePopOut = (col: number) => {
    if (winCells || grid[ROWS - 1][col] !== turn) return;
    const next = grid.map((row) => [...row]);
    for (let r = ROWS - 1; r > 0; r--) {
      next[r][col] = next[r - 1][col];
    }
    next[0][col] = 0;
    setGrid(next);
    setLastDrop(null);
    setMoveCount((m) => m + 1);
    audio.playGravityFlip();
    if (finishIfWin(next, turn)) return;
    const opp: 1 | 2 = turn === 1 ? 2 : 1;
    if (finishIfWin(next, opp)) return;
    setTurn(opp);
  };

  useEffect(() => {
    if (mode === 'vs_cpu' && turn === 2 && !winCells) {
      botRef.current = window.setTimeout(() => {
        const col = pickBotColumn(grid);
        if (col >= 0) handleDrop(col, 2);
      }, 460);
      return () => {
        if (botRef.current) window.clearTimeout(botRef.current);
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn, mode, winCells, grid]);

  const renderTurnBar = (who: 1 | 2) => {
    const active = turn === who;
    const canBomb = variant === 'popout' && !winCells && active && !(mode === 'vs_cpu' && who === 2) && bombCharges[who - 1] > 0;
    return (
      <div className="w-full flex items-center justify-between gap-2">
        <div
          className={`flex-1 text-center px-3 py-1.5 rounded-xl border-[2.5px] border-[#232A32] shadow-[0_2px_0_#232A32] font-display font-bold text-xs ${
            active ? (who === 1 ? 'bg-[#1DA1E8] text-white' : 'bg-[#F25041] text-white') : 'bg-[#EAF2FA] text-[#232A32]/65'
          }`}
        >
          {winCells ? '4 in a Row!' : active ? `${who === 1 ? 'BLUE' : 'RED'} TURN · M${moveCount + 1}` : `${who === 1 ? 'BLUE' : 'RED'} · WAIT`}
        </div>
        {canBomb && (
          <button
            onClick={() => {
              setBombArmed((a) => !a);
              audio.playUiClick();
            }}
            className={`px-3 py-1.5 rounded-xl border-[2.5px] border-[#232A32] shadow-[0_2px_0_#232A32] text-[11px] font-black cursor-pointer shrink-0 ${
              bombArmed ? 'bg-[#F25041] text-white' : 'bg-[#F5B422] text-[#232A32]'
            }`}
          >
            {bombArmed ? 'TAP COL!' : `BOMB ×${bombCharges[who - 1]}`}
          </button>
        )}
      </div>
    );
  };

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel={turn === 2 ? 'CPU THINKING...' : 'CPU WAITING'}
      topControls={renderTurnBar(2)}
      bottomControls={renderTurnBar(1)}
      centerContent={
        <div className="w-full h-full flex flex-col items-center justify-center gap-1.5">
          <div className="inline-flex p-0.5 rounded-xl bg-white border-[2.5px] border-[#232A32] shadow-[0_3px_0_#232A32]">
            {(['popout', 'classic'] as const).map((v) => (
              <button
                key={v}
                onClick={() => setVariant(v)}
                className={`px-2.5 py-0.5 rounded-lg text-[10px] font-black cursor-pointer transition-colors ${
                  variant === v ? 'bg-[#1DA1E8] text-white' : 'text-[#232A32]/75 hover:text-[#232A32]'
                }`}
              >
                {v === 'popout' ? 'Pop-Out + Bomb' : 'Classic'}
              </button>
            ))}
          </div>

          {/* Cobalt Vertical Rack */}
          <div className="w-full max-w-[430px] p-2 sm:p-2.5 rounded-3xl bg-[#1DA1E8] border-[4px] border-[#232A32] shadow-[0_6px_0_#232A32]">
            <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
          {Array.from({ length: COLS }, (_, c) => {
            const full = grid[0][c] !== 0;
            const landing = dropRow(grid, c);
            const canPop = variant === 'popout' && grid[ROWS - 1][c] === turn && !winCells && !(mode === 'vs_cpu' && turn === 2);
            return (
              <div
                key={c}
                className="flex flex-col gap-1.5"
                onMouseEnter={() => setHoverCol(c)}
                onMouseLeave={() => setHoverCol(null)}
              >
                <button
                  disabled={full || Boolean(winCells) || (mode === 'vs_cpu' && turn === 2)}
                  onClick={() => handleDrop(c, turn)}
                  className="flex flex-col gap-1.5 sm:gap-2 group cursor-pointer disabled:cursor-not-allowed focus:outline-none"
                  aria-label={`Drop disc in column ${c + 1}`}
                >
                  <div
                    className={`h-5 rounded-full border-2 border-zinc-900 flex items-center justify-center text-[10px] font-black transition-transform ${
                      full
                        ? 'bg-blue-900 text-blue-400 opacity-50'
                        : bombArmed
                        ? 'bg-amber-400 text-zinc-950 animate-pulse'
                        : turn === 1
                        ? 'bg-sky-300 text-zinc-900 group-hover:translate-y-0.5'
                        : 'bg-rose-400 text-white group-hover:translate-y-0.5'
                    }`}
                  >
                    {bombArmed ? '✦' : '▼'}
                  </div>

                  {Array.from({ length: ROWS }, (_, r) => {
                    const val = grid[r][c];
                    const isWin = winCells?.some(([wr, wc]) => wr === r && wc === c);
                    const isNew = lastDrop?.[0] === r && lastDrop?.[1] === c;
                    const isGhost = hoverCol === c && landing === r && val === 0 && !winCells;
                    return (
                      <div
                        key={r}
                        className={`relative aspect-square w-full rounded-full border-[3px] border-zinc-950 transition-all duration-150 ${
                          val === 1
                            ? 'bg-[#29B6F6] shadow-[inset_0_-4px_0_#0284c7]'
                            : val === 2
                            ? 'bg-[#FF3B30] shadow-[inset_0_-4px_0_#b91c1c]'
                            : isGhost
                            ? bombArmed
                              ? 'bg-amber-400/70'
                              : turn === 1
                              ? 'bg-sky-400/45'
                              : 'bg-rose-400/45'
                            : 'bg-[#17202B] shadow-inner'
                        } ${isWin ? 'ring-4 ring-[#FFC107] scale-105 animate-pulse-badge' : ''} ${
                          isNew ? 'animate-disc-drop' : ''
                        }`}
                      >
                        {val !== 0 && (
                          <span className="absolute top-[16%] left-[20%] w-[28%] h-[18%] rounded-full bg-white/55 -rotate-12" />
                        )}
                      </div>
                    );
                  })}
                </button>

                {variant === 'popout' && (
                  <button
                    disabled={!canPop}
                    onClick={() => handlePopOut(c)}
                    className={`h-5 rounded-lg border-2 border-zinc-950 text-[9px] font-black transition-all ${
                      canPop
                        ? 'bg-amber-300 hover:bg-amber-200 text-zinc-950 cursor-pointer'
                        : 'bg-blue-900/50 text-blue-300/40 cursor-not-allowed'
                    }`}
                    title="Pop out your bottom disc"
                  >
                    POP
                  </button>
                )}
              </div>
            );
          })}
            </div>
          </div>
        </div>
      }
    />
  );
};
