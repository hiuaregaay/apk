import React, { useCallback, useEffect, useRef, useState } from 'react';
import { TwoPlayerGameProps } from '../../TwoPlayerProps';
import { SplitPhoneFrame } from '../../components/SplitPhoneFrame';

// ==================== 1. CHECKERS 2P ====================
type ChPiece = 0 | 1 | 2 | 3 | 4; // 1=P1, 2=P2, 3=P1K, 4=P2K
interface ChMove {
  tr: number;
  tc: number;
  cap?: [number, number];
}

const getChOwner = (p: ChPiece): 0 | 1 | 2 => (p === 1 || p === 3 ? 1 : p === 2 || p === 4 ? 2 : 0);

function getPieceMoves(b: ChPiece[][], r: number, c: number, jumpsOnly = false): ChMove[] {
  const p = b[r][c];
  if (!p) return [];
  const owner = getChOwner(p);
  const isKing = p === 3 || p === 4;
  const dirs = isKing
    ? [[-1, -1], [-1, 1], [1, -1], [1, 1]]
    : owner === 1
    ? [[-1, -1], [-1, 1]]
    : [[1, -1], [1, 1]];
  const moves: ChMove[] = [];
  for (const [dr, dc] of dirs) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) continue;
    if (b[nr][nc] === 0) {
      if (!jumpsOnly) moves.push({ tr: nr, tc: nc });
    } else if (getChOwner(b[nr][nc]) !== owner) {
      const jr = nr + dr;
      const jc = nc + dc;
      if (jr >= 0 && jr < 8 && jc >= 0 && jc < 8 && b[jr][jc] === 0) {
        moves.push({ tr: jr, tc: jc, cap: [nr, nc] });
      }
    }
  }
  return moves;
}

function getAllPlayerMoves(b: ChPiece[][], player: 1 | 2): { r: number; c: number; mv: ChMove }[] {
  const jumps: { r: number; c: number; mv: ChMove }[] = [];
  const normals: { r: number; c: number; mv: ChMove }[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (getChOwner(b[r][c]) !== player) continue;
      for (const mv of getPieceMoves(b, r, c)) {
        if (mv.cap) jumps.push({ r, c, mv });
        else normals.push({ r, c, mv });
      }
    }
  }
  return jumps.length > 0 ? jumps : normals;
}

const initCheckers = (): ChPiece[][] => {
  const b: ChPiece[][] = Array.from({ length: 8 }, () => Array(8).fill(0 as ChPiece));
  for (let r = 0; r < 3; r++) for (let c = 0; c < 8; c++) if ((r + c) % 2 === 1) b[r][c] = 2;
  for (let r = 5; r < 8; r++) for (let c = 0; c < 8; c++) if ((r + c) % 2 === 1) b[r][c] = 1;
  return b;
};

const countCheckers = (b: ChPiece[][]) => {
  let p1 = 0;
  let p2 = 0;
  for (const row of b) for (const cell of row) {
    if (cell === 1 || cell === 3) p1++;
    if (cell === 2 || cell === 4) p2++;
  }
  return { p1, p2 };
};

export const Checkers2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const [board, setBoard] = useState<ChPiece[][]>(initCheckers);
  const [turn, setTurn] = useState<1 | 2>(1);
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [chainLock, setChainLock] = useState<[number, number] | null>(null);
  const [lastMove, setLastMove] = useState<[number, number] | null>(null);
  const [msg, setMsg] = useState('BLUE (P1) TURN · Tap a piece');
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    setBoard(initCheckers());
    setTurn(1);
    setSelected(null);
    setChainLock(null);
    setLastMove(null);
    setMsg('BLUE (P1) TURN · Tap a piece');
    setFinished(false);
    onScoreChange(12, 12, 'Jump & King!');
  }, [roundKey, onScoreChange]);

  const applyMove = useCallback(
    (b: ChPiece[][], r: number, c: number, mv: ChMove, curTurn: 1 | 2) => {
      const nb = b.map((row) => [...row]) as ChPiece[][];
      let piece = nb[r][c];
      nb[r][c] = 0;
      let promoted = false;
      if (mv.cap) {
        nb[mv.cap[0]][mv.cap[1]] = 0;
        audio.playHit();
      } else {
        audio.playWoodTap();
      }
      if (piece === 1 && mv.tr === 0) {
        piece = 3;
        promoted = true;
        audio.playPowerup();
      }
      if (piece === 2 && mv.tr === 7) {
        piece = 4;
        promoted = true;
        audio.playPowerup();
      }
      nb[mv.tr][mv.tc] = piece;
      setBoard(nb);
      setLastMove([mv.tr, mv.tc]);

      const { p1, p2 } = countCheckers(nb);

      // Multi-jump combo check (only if not just promoted)
      if (mv.cap && !promoted) {
        const moreJumps = getPieceMoves(nb, mv.tr, mv.tc, true);
        if (moreJumps.length > 0 && p1 > 0 && p2 > 0) {
          setChainLock([mv.tr, mv.tc]);
          setSelected([mv.tr, mv.tc]);
          setMsg(`${curTurn === 1 ? 'BLUE' : 'RED'} DOUBLE JUMP! Keep going!`);
          onScoreChange(p1, p2, 'Double Jump!');
          return;
        }
      }

      setChainLock(null);
      setSelected(null);

      if (p2 === 0 || p1 === 0) {
        setFinished(true);
        audio.playVictory();
        const winner: 1 | 2 = p1 > p2 ? 1 : 2;
        onScoreChange(p1, p2, 'Game Over');
        onGameOver(winner, winner === 1 ? 'Blue Sweeps the Board!' : 'Red Sweeps the Board!', p1, p2);
        return;
      }

      const nextTurn: 1 | 2 = curTurn === 1 ? 2 : 1;
      const nextAll = getAllPlayerMoves(nb, nextTurn);
      if (nextAll.length === 0) {
        setFinished(true);
        audio.playVictory();
        onScoreChange(p1, p2, 'No Moves Left!');
        onGameOver(
          curTurn,
          `${nextTurn === 1 ? 'Blue' : 'Red'} Blocked! ${curTurn === 1 ? 'Blue' : 'Red'} Wins!`,
          p1,
          p2,
        );
        return;
      }

      const mustJump = nextAll.some((m) => !!m.mv.cap);
      setTurn(nextTurn);
      setMsg(
        nextTurn === 1
          ? mustJump
            ? 'BLUE: JUMP AVAILABLE!'
            : 'BLUE (P1) TURN'
          : mode === 'vs_cpu'
          ? 'CPU (RED) THINKING...'
          : mustJump
          ? 'RED: JUMP AVAILABLE!'
          : 'RED (P2) TURN',
      );
      onScoreChange(p1, p2, nextTurn === 1 ? 'Blue Turn' : mode === 'vs_cpu' ? 'CPU Turn' : 'Red Turn');
    },
    [audio, mode, onGameOver, onScoreChange],
  );

  // Smart CPU AI
  useEffect(() => {
    if (finished || mode !== 'vs_cpu' || turn !== 2) return;
    const id = window.setTimeout(() => {
      const pool = chainLock
        ? getPieceMoves(board, chainLock[0], chainLock[1], true).map((mv) => ({
            r: chainLock[0],
            c: chainLock[1],
            mv,
          }))
        : getAllPlayerMoves(board, 2);
      if (pool.length === 0) {
        const { p1, p2 } = countCheckers(board);
        setFinished(true);
        onGameOver(1, 'Red Blocked! Blue Wins!', p1, p2);
        return;
      }
      // Prefer kings, captures, or advancing safely toward promotion row 7
      pool.sort((a, b) => {
        const scoreMove = (item: { r: number; c: number; mv: ChMove }) => {
          let sc = item.mv.cap ? 25 : 0;
          if (item.mv.tr === 7) sc += 14;
          if (item.mv.tc === 0 || item.mv.tc === 7) sc += 3;
          sc += item.mv.tr * 0.6;
          return sc + Math.random() * 2;
        };
        return scoreMove(b) - scoreMove(a);
      });
      const pick = pool[0];
      applyMove(board, pick.r, pick.c, pick.mv, 2);
    }, 460);
    return () => window.clearTimeout(id);
  }, [board, turn, mode, finished, chainLock, applyMove, onGameOver]);

  const allTurnMoves = finished ? [] : getAllPlayerMoves(board, turn);
  const mustJumpAnywhere = allTurnMoves.some((m) => !!m.mv.cap);
  const legalMoves: ChMove[] = selected
    ? chainLock
      ? getPieceMoves(board, selected[0], selected[1], true)
      : getPieceMoves(board, selected[0], selected[1], mustJumpAnywhere)
    : [];

  const handleTile = (r: number, c: number) => {
    if (finished || (mode === 'vs_cpu' && turn === 2)) return;
    if (selected) {
      const mv = legalMoves.find((m) => m.tr === r && m.tc === c);
      if (mv) {
        applyMove(board, selected[0], selected[1], mv, turn);
        return;
      }
    }
    if (chainLock) return;
    if (getChOwner(board[r][c]) === turn) {
      const pieceMoves = getPieceMoves(board, r, c, mustJumpAnywhere);
      if (pieceMoves.length > 0) {
        setSelected([r, c]);
        audio.playUiClick();
      } else if (mustJumpAnywhere) {
        setMsg('Must take the glowing jump!');
        audio.playWoodTap();
      }
    } else {
      setSelected(null);
    }
  };

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel={turn === 2 ? 'CPU THINKING...' : 'CPU WAITING'}
      topControls={
        <div className={`w-full text-center px-3 py-1.5 rounded-xl border-2 border-zinc-950 font-display font-bold text-xs ${turn === 2 ? 'bg-[#FF3B30] text-white' : 'bg-slate-800 text-slate-400'}`}>
          {turn === 2 ? msg : 'RED · WAIT FOR BLUE'}
        </div>
      }
      bottomControls={
        <div className={`w-full text-center px-3 py-1.5 rounded-xl border-2 border-zinc-950 font-display font-bold text-xs ${turn === 1 ? 'bg-[#29B6F6] text-zinc-950' : 'bg-slate-800 text-slate-400'}`}>
          {turn === 1 ? msg : 'BLUE · WAIT FOR RED'}
        </div>
      }
      centerContent={
        <div className="w-full h-full flex items-center justify-center">
          <div className="aspect-square max-h-full max-w-full w-[min(100%,460px)] rounded-3xl border-[4px] border-zinc-950 shadow-[0_6px_0_#111111] p-1.5 bg-gradient-to-b from-amber-700 to-amber-950">
            <div className="w-full h-full grid grid-cols-8 grid-rows-8 rounded-2xl overflow-hidden border-[3px] border-zinc-950">
          {board.map((row, r) =>
            row.map((cell, c) => {
              const dark = (r + c) % 2 === 1;
              const isSel = selected?.[0] === r && selected?.[1] === c;
              const isLast = lastMove?.[0] === r && lastMove?.[1] === c;
              const moveObj = legalMoves.find((m) => m.tr === r && m.tc === c);
              const isJumpSource =
                !finished &&
                !(mode === 'vs_cpu' && turn === 2) &&
                mustJumpAnywhere &&
                allTurnMoves.some((m) => m.r === r && m.c === c);

              return (
                <button
                  key={`${r}-${c}`}
                  onPointerDown={() => handleTile(r, c)}
                  className={`relative flex items-center justify-center cursor-pointer transition-colors ${
                    dark ? 'bg-amber-800' : 'bg-amber-200'
                  } ${isLast ? 'bg-yellow-500/35' : ''} ${
                    isSel ? 'ring-4 ring-inset ring-yellow-300' : ''
                  }`}
                >
                  {moveObj && (
                    <span
                      className={`rounded-full border-[2.5px] border-zinc-950 animate-pulse ${
                        moveObj.cap
                          ? 'w-7 h-7 bg-rose-400/90'
                          : 'w-4 h-4 bg-amber-300/95'
                      }`}
                    />
                  )}
                  {cell !== 0 && (
                    <span
                      className={`w-[80%] h-[80%] rounded-full border-[3px] border-zinc-950 shadow-[0_4px_0_rgba(0,0,0,0.55)] flex items-center justify-center transition-transform relative ${
                        getChOwner(cell) === 1
                          ? 'bg-gradient-to-br from-sky-200 via-sky-500 to-blue-800'
                          : 'bg-gradient-to-br from-rose-200 via-rose-500 to-red-900'
                      } ${isSel ? 'scale-110 -translate-y-0.5' : ''} ${
                        isJumpSource ? 'ring-[3px] ring-amber-300' : ''
                      }`}
                    >
                      <span className="absolute top-[14%] left-[20%] w-[32%] h-[18%] rounded-full bg-white/55 -rotate-20" />
                      {cell >= 3 ? (
                        <svg viewBox="0 0 24 24" className="w-[62%] h-[62%] drop-shadow">
                          <path
                            d="M3 18L2 8l5 4 5-7 5 7 5-4-1 10H3z"
                            fill="#FACC15"
                            stroke="#111111"
                            strokeWidth="2"
                            strokeLinejoin="round"
                          />
                        </svg>
                      ) : (
                        <span className="w-[56%] h-[56%] rounded-full border-2 border-white/30" />
                      )}
                    </span>
                  )}
                </button>
              );
            }),
          )}
            </div>
          </div>
        </div>
      }
    />
  );
};

// ==================== 2. REVERSI (OTHELLO) 2P ====================
const REV_DIRS = [
  [-1, -1], [-1, 0], [-1, 1],
  [0, -1],           [0, 1],
  [1, -1],  [1, 0],  [1, 1],
];

const REV_WEIGHTS = [
  [100, -20, 10, 5, 5, 10, -20, 100],
  [-20, -40, -2, -2, -2, -2, -40, -20],
  [10, -2, 3, 2, 2, 3, -2, 10],
  [5, -2, 2, 1, 1, 2, -2, 5],
  [5, -2, 2, 1, 1, 2, -2, 5],
  [10, -2, 3, 2, 2, 3, -2, 10],
  [-20, -40, -2, -2, -2, -2, -40, -20],
  [100, -20, 10, 5, 5, 10, -20, 100],
];

export const Reversi2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const init = (): number[][] => {
    const b = Array.from({ length: 8 }, () => Array(8).fill(0));
    b[3][3] = 2;
    b[3][4] = 1;
    b[4][3] = 1;
    b[4][4] = 2;
    return b;
  };
  const [board, setBoard] = useState<number[][]>(init);
  const [turn, setTurn] = useState<1 | 2>(1);
  const [lastPlaced, setLastPlaced] = useState<[number, number] | null>(null);
  const [passNotice, setPassNotice] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);

  const getFlips = useCallback((b: number[][], r: number, c: number, player: 1 | 2) => {
    if (b[r][c] !== 0) return [] as [number, number][];
    const opp = player === 1 ? 2 : 1;
    const all: [number, number][] = [];
    for (const [dr, dc] of REV_DIRS) {
      let nr = r + dr;
      let nc = c + dc;
      const line: [number, number][] = [];
      while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && b[nr][nc] === opp) {
        line.push([nr, nc]);
        nr += dr;
        nc += dc;
      }
      if (line.length > 0 && nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && b[nr][nc] === player) {
        all.push(...line);
      }
    }
    return all;
  }, []);

  const getValid = useCallback(
    (b: number[][], p: 1 | 2) => {
      const res: { r: number; c: number; flips: [number, number][] }[] = [];
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        const f = getFlips(b, r, c, p);
        if (f.length > 0) res.push({ r, c, flips: f });
      }
      return res;
    },
    [getFlips],
  );

  const count = (b: number[][]) => {
    let p1 = 0;
    let p2 = 0;
    for (const row of b) for (const v of row) {
      if (v === 1) p1++;
      else if (v === 2) p2++;
    }
    return { p1, p2 };
  };

  useEffect(() => {
    setBoard(init());
    setTurn(1);
    setLastPlaced(null);
    setPassNotice(null);
    setFinished(false);
    onScoreChange(2, 2, 'Flip Rival Discs!');
  }, [roundKey, onScoreChange]);

  const place = useCallback(
    (b: number[][], r: number, c: number, flips: [number, number][], player: 1 | 2) => {
      const nb = b.map((row) => [...row]);
      nb[r][c] = player;
      for (const [fr, fc] of flips) nb[fr][fc] = player;
      setBoard(nb);
      setLastPlaced([r, c]);
      audio.playCoin();

      const { p1, p2 } = count(nb);
      const other: 1 | 2 = player === 1 ? 2 : 1;
      const otherMoves = getValid(nb, other);
      const selfMoves = getValid(nb, player);

      if (otherMoves.length === 0 && selfMoves.length === 0) {
        setFinished(true);
        setPassNotice(null);
        audio.playVictory();
        const winner: 1 | 2 | 'draw' = p1 > p2 ? 1 : p2 > p1 ? 2 : 'draw';
        onScoreChange(p1, p2, 'Game Over');
        onGameOver(winner, winner === 'draw' ? 'Tie Discs!' : `${winner === 1 ? 'Blue' : 'Red'} Owns the Board!`, p1, p2);
      } else if (otherMoves.length === 0) {
        setPassNotice(`${other === 1 ? 'BLUE' : 'RED'} has no moves — GO AGAIN!`);
        setTurn(player);
        onScoreChange(p1, p2, 'Turn Passed!');
      } else {
        setPassNotice(null);
        setTurn(other);
        onScoreChange(p1, p2, other === 1 ? 'Blue Turn' : mode === 'vs_cpu' ? 'CPU Turn' : 'Red Turn');
      }
    },
    [audio, getValid, mode, onGameOver, onScoreChange],
  );

  useEffect(() => {
    if (finished || mode !== 'vs_cpu' || turn !== 2) return;
    const id = window.setTimeout(() => {
      const val = getValid(board, 2);
      if (val.length === 0) {
        const p1Moves = getValid(board, 1);
        const { p1, p2 } = count(board);
        if (p1Moves.length === 0) {
          setFinished(true);
          onGameOver(p1 > p2 ? 1 : p2 > p1 ? 2 : 'draw', 'Game Over!', p1, p2);
        } else {
          setPassNotice('CPU had no moves — Your turn!');
          setTurn(1);
        }
        return;
      }
      val.sort((a, b) => (REV_WEIGHTS[b.r][b.c] + b.flips.length * 2) - (REV_WEIGHTS[a.r][a.c] + a.flips.length * 2));
      place(board, val[0].r, val[0].c, val[0].flips, 2);
    }, 450);
    return () => window.clearTimeout(id);
  }, [board, turn, mode, finished, getValid, place, onGameOver]);

  const valid = finished ? [] : getValid(board, turn);
  const { p1, p2 } = count(board);

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel={turn === 2 ? `CPU (${p2})` : `RED ${p2} · BLUE ${p1}`}
      topControls={
        <div className={`w-full text-center px-3 py-1.5 rounded-xl border-2 border-zinc-950 font-display font-bold text-xs ${turn === 2 ? 'bg-[#FF3B30] text-white' : 'bg-slate-800 text-slate-400'}`}>
          {turn === 2 ? (passNotice ?? `RED TURN · ${p2} vs ${p1}`) : `RED (${p2}) · WAIT`}
        </div>
      }
      bottomControls={
        <div className={`w-full text-center px-3 py-1.5 rounded-xl border-2 border-zinc-950 font-display font-bold text-xs ${turn === 1 ? 'bg-[#29B6F6] text-zinc-950' : 'bg-slate-800 text-slate-400'}`}>
          {turn === 1 ? (passNotice ?? `BLUE TURN · ${p1} vs ${p2}`) : `BLUE (${p1}) · WAIT`}
        </div>
      }
      centerContent={
        <div className="w-full h-full flex items-center justify-center">
          <div className="aspect-square max-h-full max-w-full w-[min(100%,450px)] rounded-3xl border-[4px] border-zinc-950 shadow-[0_6px_0_#111111] p-1.5 bg-gradient-to-b from-emerald-800 to-emerald-950">
            <div className="w-full h-full grid grid-cols-8 grid-rows-8 gap-1 bg-emerald-950 p-1 rounded-2xl">
          {board.map((row, r) =>
            row.map((cell, c) => {
              const mv = valid.find((v) => v.r === r && v.c === c);
              const isLast = lastPlaced?.[0] === r && lastPlaced?.[1] === c;
              return (
                <button
                  key={`${r}-${c}`}
                  onPointerDown={() => {
                    if (!mv || finished || (mode === 'vs_cpu' && turn === 2)) return;
                    place(board, r, c, mv.flips, turn);
                  }}
                  className={`relative bg-emerald-600 hover:bg-emerald-500 flex items-center justify-center rounded-md cursor-pointer transition-colors ${
                    isLast ? 'ring-2 ring-inset ring-amber-300' : ''
                  }`}
                >
                  {cell !== 0 && (
                    <span
                      className={`w-[84%] h-[84%] rounded-full border-[3px] border-zinc-950 shadow-[0_3px_0_rgba(0,0,0,0.45)] transition-all duration-200 relative ${
                        cell === 1
                          ? 'bg-gradient-to-br from-sky-200 via-sky-500 to-blue-800'
                          : 'bg-gradient-to-br from-rose-200 via-rose-500 to-red-800'
                      }`}
                    >
                      <span className="absolute top-[14%] left-[20%] w-[32%] h-[18%] rounded-full bg-white/55" />
                    </span>
                  )}
                  {mv && cell === 0 && (
                    <span className="flex items-center justify-center w-6 h-6 rounded-full bg-amber-300/90 border-2 border-zinc-950 text-[10px] font-black text-zinc-950 shadow">
                      +{mv.flips.length}
                    </span>
                  )}
                </button>
              );
            }),
          )}
            </div>
          </div>
        </div>
      }
    />
  );
};

// ==================== 3. MEMORY MATCH 2P (With Smart CPU Memory!) ====================
const MEM_ICONS = [
  { key: 'rocket', label: '🚀', bg: 'from-sky-300 to-sky-500' },
  { key: 'crown', label: '👑', bg: 'from-amber-200 to-amber-500' },
  { key: 'bolt', label: '⚡', bg: 'from-yellow-200 to-orange-400' },
  { key: 'pizza', label: '🍕', bg: 'from-orange-300 to-red-400' },
  { key: 'gem', label: '💎', bg: 'from-cyan-200 to-blue-500' },
  { key: 'star', label: '🌟', bg: 'from-yellow-200 to-amber-400' },
  { key: 'trophy', label: '🏆', bg: 'from-amber-300 to-yellow-500' },
  { key: 'flame', label: '🔥', bg: 'from-rose-300 to-red-500' },
];

export const MemoryMatch2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const makeDeck = () => {
    const arr = [...MEM_ICONS, ...MEM_ICONS];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr.map((item, id) => ({ id, ...item, matchedBy: 0 as 0 | 1 | 2 }));
  };

  const [deck, setDeck] = useState(makeDeck);
  const [flipped, setFlipped] = useState<number[]>([]);
  const [turn, setTurn] = useState<1 | 2>(1);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState('BLUE PICK 2 CARDS');
  const [scores, setScores] = useState({ p1: 0, p2: 0 });
  const finishedRef = useRef(false);
  const timeoutRef = useRef<number | null>(null);
  const seenRef = useRef<Map<number, string>>(new Map());

  useEffect(() => {
    if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    finishedRef.current = false;
    seenRef.current.clear();
    setDeck(makeDeck());
    setFlipped([]);
    setTurn(1);
    setBusy(false);
    setBanner('BLUE PICK 2 CARDS');
    setScores({ p1: 0, p2: 0 });
    onScoreChange(0, 0, 'Find Matching Pairs!');
    return () => {
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    };
  }, [roundKey, onScoreChange]);

  const flipCard = useCallback(
    (idx: number) => {
      if (finishedRef.current || busy || flipped.includes(idx) || deck[idx].matchedBy !== 0) return;
      audio.playUiClick();
      seenRef.current.set(idx, deck[idx].key);
      const nextFlip = [...flipped, idx];
      setFlipped(nextFlip);
      if (nextFlip.length === 2) {
        setBusy(true);
        const [a, b] = nextFlip;
        const match = deck[a].key === deck[b].key;
        setBanner(match ? 'MATCH! +1 GO AGAIN!' : 'NO MATCH...');
        timeoutRef.current = window.setTimeout(() => {
          if (finishedRef.current) return;
          if (match) {
            audio.playCoin();
            const nd = deck.map((c, i) => (i === a || i === b ? { ...c, matchedBy: turn } : c));
            setDeck(nd);
            const ns = {
              p1: scores.p1 + (turn === 1 ? 1 : 0),
              p2: scores.p2 + (turn === 2 ? 1 : 0),
            };
            setScores(ns);
            onScoreChange(ns.p1, ns.p2, 'Match! Bonus Turn!');
            if (ns.p1 + ns.p2 === MEM_ICONS.length) {
              finishedRef.current = true;
              audio.playVictory();
              const w: 1 | 2 | 'draw' = ns.p1 > ns.p2 ? 1 : ns.p2 > ns.p1 ? 2 : 'draw';
              onGameOver(w, w === 'draw' ? 'Tie Memory!' : `${w === 1 ? 'Blue' : 'Red'} Memory Champ!`, ns.p1, ns.p2);
            } else {
              setBanner(`${turn === 1 ? 'BLUE' : mode === 'vs_cpu' ? 'CPU' : 'RED'} GO AGAIN!`);
            }
          } else {
            const nt: 1 | 2 = turn === 1 ? 2 : 1;
            setTurn(nt);
            setBanner(nt === 1 ? 'BLUE PICK 2 CARDS' : mode === 'vs_cpu' ? 'CPU PICKING...' : 'RED PICK 2 CARDS');
            onScoreChange(scores.p1, scores.p2, nt === 1 ? 'Blue Pick' : 'Red Pick');
          }
          setFlipped([]);
          setBusy(false);
        }, 680);
      }
    },
    [audio, busy, deck, flipped, mode, onGameOver, onScoreChange, scores, turn],
  );

  // Smart CPU remembers previously seen cards (~65% accuracy so it feels fair & fun)
  useEffect(() => {
    if (finishedRef.current || mode !== 'vs_cpu' || turn !== 2 || busy) return;
    const id = window.setTimeout(() => {
      const open = deck.filter((c) => c.matchedBy === 0 && !flipped.includes(c.id));
      if (open.length === 0) return;
      if (flipped.length === 1) {
        const key = deck[flipped[0]].key;
        const matchCard = open.find((c) => c.key === key && seenRef.current.has(c.id));
        if (matchCard && Math.random() < 0.7) {
          flipCard(matchCard.id);
          return;
        }
      } else {
        // Check if CPU remembers any unmatched pair
        const byKey = new Map<string, number[]>();
        for (const c of open) {
          if (!seenRef.current.has(c.id)) continue;
          const arr = byKey.get(c.key) ?? [];
          arr.push(c.id);
          byKey.set(c.key, arr);
        }
        for (const ids of byKey.values()) {
          if (ids.length >= 2 && Math.random() < 0.65) {
            flipCard(ids[0]);
            return;
          }
        }
      }
      flipCard(open[Math.floor(Math.random() * open.length)].id);
    }, 480);
    return () => window.clearTimeout(id);
  }, [mode, turn, busy, deck, flipped, flipCard]);

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel={turn === 2 ? 'CPU PICKING...' : `SCORE ${scores.p1} - ${scores.p2}`}
      topControls={
        <div className={`w-full text-center px-3 py-1.5 rounded-xl border-2 border-zinc-950 font-display font-bold text-xs ${turn === 2 ? 'bg-[#FF3B30] text-white' : 'bg-slate-800 text-slate-400'}`}>
          {turn === 2 ? banner : `RED (${scores.p2}) · WAIT`}
        </div>
      }
      bottomControls={
        <div className={`w-full text-center px-3 py-1.5 rounded-xl border-2 border-zinc-950 font-display font-bold text-xs ${turn === 1 ? 'bg-[#29B6F6] text-zinc-950' : 'bg-slate-800 text-slate-400'}`}>
          {turn === 1 ? banner : `BLUE (${scores.p1}) · WAIT`}
        </div>
      }
      centerContent={
        <div className="w-full h-full flex items-center justify-center">
          <div className="aspect-square max-h-full max-w-full w-[min(100%,430px)] grid grid-cols-4 gap-2 p-2.5 rounded-3xl bg-gradient-to-b from-violet-800 to-purple-950 border-[4px] border-zinc-950 shadow-[0_6px_0_#111111]">
        {deck.map((c) => {
          const show = c.matchedBy !== 0 || flipped.includes(c.id);
          return (
            <button
              key={c.id}
              onPointerDown={() => {
                if (mode === 'vs_cpu' && turn === 2) return;
                flipCard(c.id);
              }}
              className={`rounded-2xl border-[3px] border-zinc-950 shadow-[0_4px_0_#111111] flex items-center justify-center text-3xl sm:text-4xl transition-all duration-200 cursor-pointer active:translate-y-0.5 relative overflow-hidden ${
                c.matchedBy === 1
                  ? 'bg-sky-300 scale-95 ring-2 ring-sky-100'
                  : c.matchedBy === 2
                  ? 'bg-rose-300 scale-95 ring-2 ring-rose-100'
                  : show
                  ? `bg-gradient-to-br ${c.bg} scale-105`
                  : 'bg-gradient-to-br from-violet-400 to-indigo-700 hover:brightness-110'
              }`}
            >
              {show ? (
                <span className="drop-shadow">{c.label}</span>
              ) : (
                <span className="text-white font-display font-black text-2xl drop-shadow">?</span>
              )}
              <span className="absolute top-1 left-1.5 right-1.5 h-2 rounded-full bg-white/25 pointer-events-none" />
            </button>
          );
        })}
          </div>
        </div>
      }
    />
  );
};

// ==================== 4. SEA BATTLE (BATTLESHIP) 2P (Real Fleet Ships!) ====================
interface OceanState {
  ships: number[][]; // 0 = water, >0 = ship ID
  shots: (0 | 1 | 2)[][]; // 0 = fog, 1 = miss, 2 = hit
  shipSizes: Record<number, number>;
}

const makeFleetOcean = (): OceanState => {
  const N = 6;
  const ships = Array.from({ length: N }, () => Array(N).fill(0));
  const shots = Array.from({ length: N }, () => Array(N).fill(0 as 0 | 1 | 2));
  const sizes = [3, 2, 2, 2]; // 9 total ship cells
  const shipSizes: Record<number, number> = {};

  sizes.forEach((len, idx) => {
    const id = idx + 1;
    shipSizes[id] = len;
    let placed = false;
    while (!placed) {
      const horiz = Math.random() < 0.5;
      const r = Math.floor(Math.random() * (horiz ? N : N - len + 1));
      const c = Math.floor(Math.random() * (horiz ? N - len + 1 : N));
      let clear = true;
      for (let k = 0; k < len; k++) {
        const rr = r + (horiz ? 0 : k);
        const cc = c + (horiz ? k : 0);
        if (ships[rr][cc] !== 0) {
          clear = false;
          break;
        }
      }
      if (clear) {
        for (let k = 0; k < len; k++) {
          ships[r + (horiz ? 0 : k)][c + (horiz ? k : 0)] = id;
        }
        placed = true;
      }
    }
  });

  return { ships, shots, shipSizes };
};

const TOTAL_SHIP_CELLS = 9;

export const Battleship2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const N = 6;
  const [p1Ocean, setP1Ocean] = useState<OceanState>(makeFleetOcean);
  const [p2Ocean, setP2Ocean] = useState<OceanState>(makeFleetOcean);
  const [turn, setTurn] = useState<1 | 2>(1);
  const [status, setStatus] = useState('BLUE: FIRE ON RED FLEET!');
  const [finished, setFinished] = useState(false);

  const countHits = (o: OceanState) => o.shots.flat().filter((x) => x === 2).length;

  useEffect(() => {
    setP1Ocean(makeFleetOcean());
    setP2Ocean(makeFleetOcean());
    setTurn(1);
    setStatus('BLUE: FIRE ON RED FLEET!');
    setFinished(false);
    onScoreChange(0, 0, 'Sink 4 Ships (9 Hits)');
  }, [roundKey, onScoreChange]);

  const fire = useCallback(
    (shooter: 1 | 2, r: number, c: number) => {
      if (finished) return;
      const target = shooter === 1 ? p2Ocean : p1Ocean;
      if (target.shots[r][c] !== 0) return;

      const shipId = target.ships[r][c];
      const isHit = shipId > 0;
      const nextShots = target.shots.map((row) => [...row]);
      nextShots[r][c] = isHit ? 2 : 1;
      const updated: OceanState = { ...target, shots: nextShots };
      if (shooter === 1) setP2Ocean(updated);
      else setP1Ocean(updated);

      const s1 = shooter === 1 ? countHits(updated) : countHits(p2Ocean);
      const s2 = shooter === 2 ? countHits(updated) : countHits(p1Ocean);

      if (isHit) {
        // Check if this ship just sank!
        let shipHits = 0;
        for (let rr = 0; rr < N; rr++) {
          for (let cc = 0; cc < N; cc++) {
            if (target.ships[rr][cc] === shipId && nextShots[rr][cc] === 2) shipHits++;
          }
        }
        const sunk = shipHits >= target.shipSizes[shipId];
        audio.playHit();
        if (sunk) audio.playExplosion();
        const tag = `${shooter === 1 ? 'BLUE' : mode === 'vs_cpu' ? 'CPU' : 'RED'} ${sunk ? 'SUNK A SHIP!!' : 'HIT! FIRE AGAIN!'}`;
        setStatus(tag);
        onScoreChange(s1, s2, sunk ? 'Ship Sunk!' : 'Direct Hit!');
        if (s1 >= TOTAL_SHIP_CELLS || s2 >= TOTAL_SHIP_CELLS) {
          setFinished(true);
          audio.playVictory();
          onGameOver(shooter, `${shooter === 1 ? 'Blue' : mode === 'vs_cpu' ? 'CPU' : 'Red'} Sinks the Fleet!`, s1, s2);
        }
      } else {
        audio.playWoodTap();
        const nt: 1 | 2 = shooter === 1 ? 2 : 1;
        setTurn(nt);
        setStatus(
          nt === 1
            ? 'SPLASH! BLUE TURN TO FIRE'
            : mode === 'vs_cpu'
            ? 'SPLASH! CPU TARGETING...'
            : 'SPLASH! RED TURN TO FIRE',
        );
        onScoreChange(s1, s2, nt === 1 ? 'Blue Turn' : mode === 'vs_cpu' ? 'CPU Turn' : 'Red Turn');
      }
    },
    [audio, finished, mode, onGameOver, onScoreChange, p1Ocean, p2Ocean],
  );

  // Smart target-hunting CPU
  useEffect(() => {
    if (finished || mode !== 'vs_cpu' || turn !== 2) return;
    const id = window.setTimeout(() => {
      const adjTargets: [number, number][] = [];
      const open: [number, number][] = [];
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          if (p1Ocean.shots[r][c] === 0) {
            open.push([r, c]);
            const nearHit = [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dr, dc]) => {
              const nr = r + dr;
              const nc = c + dc;
              return nr >= 0 && nr < N && nc >= 0 && nc < N && p1Ocean.shots[nr][nc] === 2;
            });
            if (nearHit) adjTargets.push([r, c]);
          }
        }
      }
      const pool = adjTargets.length > 0 ? adjTargets : open;
      if (pool.length === 0) return;
      const [r, c] = pool[Math.floor(Math.random() * pool.length)];
      fire(2, r, c);
    }, 520);
    return () => window.clearTimeout(id);
  }, [finished, mode, turn, p1Ocean, fire]);

  const activeOcean = turn === 1 ? p2Ocean : p1Ocean;

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel={`CPU HITS ${countHits(p1Ocean)}/${TOTAL_SHIP_CELLS}`}
      topControls={
        <div className={`w-full text-center px-3 py-1.5 rounded-xl border-2 border-zinc-950 font-display font-bold text-xs ${turn === 2 ? 'bg-[#FF3B30] text-white' : 'bg-slate-800 text-slate-400'}`}>
          {turn === 2 ? `${status} (${countHits(p1Ocean)}/${TOTAL_SHIP_CELLS})` : `RED HITS: ${countHits(p1Ocean)}/${TOTAL_SHIP_CELLS}`}
        </div>
      }
      bottomControls={
        <div className={`w-full text-center px-3 py-1.5 rounded-xl border-2 border-zinc-950 font-display font-bold text-xs ${turn === 1 ? 'bg-[#29B6F6] text-zinc-950' : 'bg-slate-800 text-slate-400'}`}>
          {turn === 1 ? `${status} (${countHits(p2Ocean)}/${TOTAL_SHIP_CELLS})` : `BLUE HITS: ${countHits(p2Ocean)}/${TOTAL_SHIP_CELLS}`}
        </div>
      }
      centerContent={
        <div className="w-full h-full flex items-center justify-center">
          <div className="aspect-square max-h-full max-w-full w-[min(100%,420px)] rounded-3xl bg-gradient-to-br from-sky-600 via-blue-800 to-slate-900 border-[4px] border-zinc-950 shadow-[0_6px_0_#111111] p-2 grid grid-cols-6 gap-1.5">
            {activeOcean.shots.map((row, r) =>
              row.map((st, c) => (
                <button
                  key={`${r}-${c}`}
                  onPointerDown={() => {
                    if (mode === 'vs_cpu' && turn === 2) return;
                    fire(turn, r, c);
                  }}
                  className={`rounded-xl border-[2.5px] border-zinc-950 flex items-center justify-center text-xl font-black transition-all active:scale-95 cursor-pointer ${
                    st === 2
                      ? 'bg-gradient-to-br from-yellow-300 via-orange-500 to-red-700 text-zinc-950 shadow-inner'
                      : st === 1
                      ? 'bg-sky-200/40 text-white'
                      : 'bg-sky-400/35 hover:bg-sky-300/60'
                  }`}
                >
                  {st === 2 ? '💥' : st === 1 ? '○' : ''}
                </button>
              )),
            )}
          </div>
        </div>
      }
    />
  );
};
