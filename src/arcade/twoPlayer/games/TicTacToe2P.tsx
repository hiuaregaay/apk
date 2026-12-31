import React, { useEffect, useRef, useState } from 'react';
import { TwoPlayerGameProps } from '../TwoPlayerProps';
import { SplitPhoneFrame } from '../components/SplitPhoneFrame';

type Cell = 0 | 1 | 2;
type Variant = 'fade' | 'classic3' | 'classic4';

function getWinningLine(board: Cell[], size: number): number[] | null {
  const lines: number[][] = [];
  for (let r = 0; r < size; r++) {
    lines.push(Array.from({ length: size }, (_, c) => r * size + c));
  }
  for (let c = 0; c < size; c++) {
    lines.push(Array.from({ length: size }, (_, r) => r * size + c));
  }
  lines.push(Array.from({ length: size }, (_, i) => i * size + i));
  lines.push(Array.from({ length: size }, (_, i) => i * size + (size - 1 - i)));

  for (const line of lines) {
    const first = board[line[0]];
    if (first !== 0 && line.every((idx) => board[idx] === first)) {
      return line;
    }
  }
  return null;
}

function pickBotSquare(board: Cell[], size: number): number {
  const empty = board.map((v, i) => (v === 0 ? i : -1)).filter((i) => i >= 0);
  if (empty.length === 0) return -1;

  // Win if possible
  for (const idx of empty) {
    const copy = [...board];
    copy[idx] = 2;
    if (getWinningLine(copy, size)) return idx;
  }
  // Block player win
  for (const idx of empty) {
    const copy = [...board];
    copy[idx] = 1;
    if (getWinningLine(copy, size)) return idx;
  }
  // Take center
  const center = size === 3 ? 4 : 5;
  if (board[center] === 0) return center;
  // Take corners
  const corners = size === 3 ? [0, 2, 6, 8] : [0, 3, 12, 15];
  const openCorners = corners.filter((i) => board[i] === 0);
  if (openCorners.length > 0) return openCorners[Math.floor(Math.random() * openCorners.length)];
  return empty[Math.floor(Math.random() * empty.length)];
}

export const TicTacToe2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const [variant, setVariant] = useState<Variant>('fade');
  const gridSize = variant === 'classic4' ? 4 : 3;
  const [board, setBoard] = useState<Cell[]>(() => Array(9).fill(0));
  const [p1Queue, setP1Queue] = useState<number[]>([]);
  const [p2Queue, setP2Queue] = useState<number[]>([]);
  const [turn, setTurn] = useState<1 | 2>(1);
  const [scores, setScores] = useState({ p1: 0, p2: 0 });
  const [winLine, setWinLine] = useState<number[] | null>(null);
  const [roundMsg, setRoundMsg] = useState<string>('Blue (X) goes first');
  const botTimer = useRef<number | null>(null);

  const WIN_SERIES = 3;

  const resetBoardOnly = (v: Variant, nextStarter: 1 | 2 = 1) => {
    const sz = v === 'classic4' ? 4 : 3;
    setBoard(Array(sz * sz).fill(0));
    setP1Queue([]);
    setP2Queue([]);
    setWinLine(null);
    setTurn(nextStarter);
    setRoundMsg(nextStarter === 1 ? 'Blue (X) Turn' : mode === 'vs_cpu' ? 'CPU (O) Thinking...' : 'Red (O) Turn');
  };

  useEffect(() => {
    if (botTimer.current) window.clearTimeout(botTimer.current);
    setScores({ p1: 0, p2: 0 });
    resetBoardOnly(variant, 1);
    onScoreChange(0, 0, 'First to 3');
    return () => {
      if (botTimer.current) window.clearTimeout(botTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundKey, mode]);

  const handlePlace = (idx: number, actor: 1 | 2) => {
    if (winLine || board[idx] !== 0) return;
    const nextBoard = [...board];
    let nextP1 = [...p1Queue];
    let nextP2 = [...p2Queue];

    // Infinity Fade twist: max 3 marks per player — oldest mark vanishes!
    if (variant === 'fade') {
      const q = actor === 1 ? nextP1 : nextP2;
      if (q.length >= 3) {
        const oldest = q.shift()!;
        nextBoard[oldest] = 0;
      }
      q.push(idx);
      if (actor === 1) nextP1 = q;
      else nextP2 = q;
    }

    nextBoard[idx] = actor;
    setBoard(nextBoard);
    setP1Queue(nextP1);
    setP2Queue(nextP2);
    audio.playWoodTap();

    const line = getWinningLine(nextBoard, gridSize);
    if (line) {
      setWinLine(line);
      audio.playGoal();
      const ns = {
        p1: actor === 1 ? scores.p1 + 1 : scores.p1,
        p2: actor === 2 ? scores.p2 + 1 : scores.p2,
      };
      setScores(ns);
      onScoreChange(ns.p1, ns.p2, 'First to 3');
      if (ns.p1 >= WIN_SERIES || ns.p2 >= WIN_SERIES) {
        setRoundMsg(actor === 1 ? 'Blue Wins the Series!' : mode === 'vs_cpu' ? 'CPU Wins!' : 'Red Wins the Series!');
        onGameOver(actor, actor === 1 ? 'Blue (X) Dominates the Grid!' : 'Red (O) Dominates the Grid!', ns.p1, ns.p2);
      } else {
        setRoundMsg(`${actor === 1 ? 'Blue (X)' : 'Red (O)'} scores! Next round...`);
        botTimer.current = window.setTimeout(() => {
          resetBoardOnly(variant, actor === 1 ? 2 : 1);
        }, 900);
      }
      return;
    }

    if (nextBoard.every((c) => c !== 0)) {
      audio.playDash();
      setRoundMsg('Draw Board! Resetting...');
      botTimer.current = window.setTimeout(() => {
        resetBoardOnly(variant, turn === 1 ? 2 : 1);
      }, 820);
      return;
    }

    const nextTurn: 1 | 2 = actor === 1 ? 2 : 1;
    setTurn(nextTurn);
    setRoundMsg(nextTurn === 1 ? 'Blue (X) Turn' : mode === 'vs_cpu' ? 'CPU (O) Thinking...' : 'Red (O) Turn');
  };

  useEffect(() => {
    if (mode === 'vs_cpu' && turn === 2 && !winLine) {
      botTimer.current = window.setTimeout(() => {
        const pick = pickBotSquare(board, gridSize);
        if (pick >= 0) handlePlace(pick, 2);
      }, 420);
      return () => {
        if (botTimer.current) window.clearTimeout(botTimer.current);
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn, mode, board, gridSize, winLine]);

  // Mark which piece will fade next!
  const expiringIdx =
    variant === 'fade'
      ? turn === 1 && p1Queue.length === 3
        ? p1Queue[0]
        : turn === 2 && p2Queue.length === 3
        ? p2Queue[0]
        : -1
      : -1;

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel={turn === 2 ? 'CPU THINKING...' : 'CPU WAITING'}
      topControls={
        <div className={`w-full text-center px-3 py-1.5 rounded-xl border-2 border-zinc-950 font-display font-bold text-xs ${turn === 2 ? 'bg-rose-500 text-white' : 'bg-slate-800 text-slate-400'}`}>
          {turn === 2 ? roundMsg : 'RED (O) · WAIT'}
        </div>
      }
      bottomControls={
        <div className={`w-full text-center px-3 py-1.5 rounded-xl border-2 border-zinc-950 font-display font-bold text-xs ${turn === 1 ? 'bg-sky-400 text-zinc-950' : 'bg-slate-800 text-slate-400'}`}>
          {turn === 1 ? roundMsg : 'BLUE (X) · WAIT'}
        </div>
      }
      centerContent={
        <div className="w-full h-full flex flex-col items-center justify-center gap-2">
          <div className="inline-flex p-0.5 rounded-xl bg-white border-[2.5px] border-[#232A32] shadow-[0_3px_0_#232A32]">
            {(
              [
                ['fade', 'Infinity 3×3'],
                ['classic3', 'Classic 3×3'],
                ['classic4', 'Pro 4×4'],
              ] as const
            ).map(([v, label]) => (
              <button
                key={v}
                onClick={() => {
                  setVariant(v);
                  resetBoardOnly(v, 1);
                }}
                className={`px-2 py-0.5 rounded-lg text-[10px] font-black cursor-pointer transition-colors ${
                  variant === v ? 'bg-[#1DA1E8] text-white' : 'text-[#232A32]/75 hover:text-[#232A32]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {variant === 'fade' && (
            <div className="text-[10px] font-bold text-[#232A32] bg-[#FFE135] border-2 border-[#232A32] px-2.5 py-0.5 rounded-full">
              Max 3 marks — faded mark vanishes next!
            </div>
          )}

          {/* Tactile Board */}
          <div
            className={`w-full max-w-[360px] aspect-square p-2.5 sm:p-3.5 rounded-3xl bg-white border-[4px] border-[#232A32] shadow-[0_6px_0_#232A32] grid gap-2 sm:gap-2.5 ${
              gridSize === 3 ? 'grid-cols-3' : 'grid-cols-4'
            }`}
          >
        {board.map((cell, idx) => {
          const isWinCell = winLine?.includes(idx);
          const isExpiring = expiringIdx === idx;
          return (
            <button
              key={idx}
              disabled={cell !== 0 || Boolean(winLine) || (mode === 'vs_cpu' && turn === 2)}
              onClick={() => handlePlace(idx, turn)}
              className={`relative rounded-2xl border-[3px] border-zinc-950 flex items-center justify-center transition-all cursor-pointer active:translate-y-0.5 ${
                isWinCell
                  ? 'bg-[#FFC107] shadow-[0_4px_0_#111111] scale-[1.03]'
                  : cell === 0
                  ? 'bg-[#FEF3C7] hover:bg-amber-200 shadow-[0_3px_0_#111111]'
                  : isExpiring
                  ? 'bg-zinc-100 border-dashed opacity-55'
                  : 'bg-white shadow-inner'
              }`}
            >
              {isExpiring && (
                <span className="absolute top-1 right-1.5 text-[9px] font-black text-rose-500">NEXT</span>
              )}
              {cell === 1 && (
                <svg viewBox="0 0 60 60" className="w-3/5 h-3/5 animate-stamp-pop">
                  <path
                    d="M12 12 L48 48 M48 12 L12 48"
                    stroke="#111111"
                    strokeWidth="15"
                    strokeLinecap="round"
                  />
                  <path
                    d="M12 12 L48 48 M48 12 L12 48"
                    stroke="#29B6F6"
                    strokeWidth="8.5"
                    strokeLinecap="round"
                  />
                </svg>
              )}
              {cell === 2 && (
                <svg viewBox="0 0 60 60" className="w-3/5 h-3/5 animate-stamp-pop">
                  <circle cx="30" cy="30" r="19" fill="none" stroke="#111111" strokeWidth="15" />
                  <circle cx="30" cy="30" r="19" fill="none" stroke="#FF3B30" strokeWidth="8.5" />
                </svg>
              )}
            </button>
          );
        })}
          </div>
        </div>
      }
    />
  );
};
