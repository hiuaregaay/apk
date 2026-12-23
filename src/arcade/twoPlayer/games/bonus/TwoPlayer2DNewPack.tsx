import React, { useEffect, useRef, useState } from 'react';
import { SplitPhoneFrame } from '../../components/SplitPhoneFrame';
import { TwoPlayerGameProps } from '../../TwoPlayerProps';

// ─────────────────────────────────────────────────────────────────────────────
// NEW 2D #1: CHAIN POP 2P — Split-Portrait Fast Color Bubble Cluster Duel
// ─────────────────────────────────────────────────────────────────────────────
const BUBBLE_COLS = ['#29B6F6', '#FF3B30', '#22C55E', '#FFC107', '#A855F7'];

export const ChainPop2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const [grid, setGrid] = useState<number[]>(() => Array.from({ length: 24 }, () => Math.floor(Math.random() * 4)));
  const [targetCol, setTargetCol] = useState(0);
  const [scores, setScores] = useState({ p1: 0, p2: 0 });
  const doneRef = useRef(false);

  useEffect(() => {
    doneRef.current = false;
    setGrid(Array.from({ length: 24 }, () => Math.floor(Math.random() * 4)));
    setTargetCol(Math.floor(Math.random() * 4));
    setScores({ p1: 0, p2: 0 });
    onScoreChange(0, 0, 'First to 15 Matching Pops');
  }, [roundKey, onScoreChange]);

  const popCell = (idx: number, player: 1 | 2) => {
    if (doneRef.current) return;
    const hit = grid[idx] === targetCol;
    audio.unlock();
    if (hit) audio.playScore();
    else audio.playHit();

    setGrid((prev) => {
      const next = [...prev];
      next[idx] = Math.floor(Math.random() * BUBBLE_COLS.length);
      return next;
    });
    if (hit) setTargetCol(Math.floor(Math.random() * BUBBLE_COLS.length));

    setScores((prev) => {
      const s1 = player === 1 ? Math.max(0, prev.p1 + (hit ? 1 : -1)) : prev.p1;
      const s2 = player === 2 ? Math.max(0, prev.p2 + (hit ? 1 : -1)) : prev.p2;
      onScoreChange(s1, s2, 'First to 15');
      if (s1 >= 15 || s2 >= 15) {
        doneRef.current = true;
        onGameOver(s1 >= 15 ? 1 : 2, s1 >= 15 ? 'Blue Wins Chain Pop!' : 'Red Wins Chain Pop!', s1, s2);
      }
      return { p1: s1, p2: s2 };
    });
  };

  useEffect(() => {
    if (mode !== 'vs_cpu') return;
    const id = window.setInterval(() => {
      if (doneRef.current) return;
      const idx = grid.findIndex((c) => c === targetCol);
      if (idx >= 0) popCell(idx, 2);
    }, 950);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, targetCol, grid]);

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU POPPER"
      topControls={
        <div className="w-full flex items-center justify-between px-2 text-xs font-display font-bold text-rose-300">
          <span>RED: {scores.p2}/15</span>
          <span className="flex items-center gap-1.5">
            TARGET:
            <span className="w-5 h-5 rounded-full border-2 border-white inline-block" style={{ backgroundColor: BUBBLE_COLS[targetCol] }} />
          </span>
        </div>
      }
      bottomControls={
        <div className="w-full flex items-center justify-between px-2 text-xs font-display font-bold text-sky-300">
          <span>BLUE: {scores.p1}/15</span>
          <span className="flex items-center gap-1.5">
            TAP MATCHING COLOR:
            <span className="w-5 h-5 rounded-full border-2 border-white inline-block" style={{ backgroundColor: BUBBLE_COLS[targetCol] }} />
          </span>
        </div>
      }
      centerContent={
        <div className="w-full h-full rounded-3xl border-[4px] border-zinc-950 bg-[#131C28] p-3 flex flex-col justify-between gap-2">
          <div className={`grid grid-cols-6 gap-2 flex-1 ${flipTopPlayer && mode === 'local_2p' ? 'rotate-180' : ''}`}>
            {grid.slice(0, 12).map((colIdx, idx) => (
              <button
                key={`t-${idx}`}
                onPointerDown={() => { if (mode === 'local_2p') popCell(idx, 2); }}
                className="rounded-full border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] active:scale-90 transition-transform cursor-pointer"
                style={{ backgroundColor: BUBBLE_COLS[colIdx] }}
              />
            ))}
          </div>
          <div className="h-1 bg-white/20 rounded-full" />
          <div className="grid grid-cols-6 gap-2 flex-1">
            {grid.slice(12).map((colIdx, idx) => (
              <button
                key={`b-${idx}`}
                onPointerDown={() => popCell(idx + 12, 1)}
                className="rounded-full border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] active:scale-90 transition-transform cursor-pointer"
                style={{ backgroundColor: BUBBLE_COLS[colIdx] }}
              />
            ))}
          </div>
        </div>
      }
    />
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// NEW 2D #2: WORD BLITZ 2P — Fast First-Letter & Word Match Tap Duel
// ─────────────────────────────────────────────────────────────────────────────
const WORD_ITEMS = [
  { clue: 'CAT', opts: ['CAT', 'BAT', 'HAT', 'RAT'] },
  { clue: 'SUN', opts: ['FUN', 'SUN', 'RUN', 'BUN'] },
  { clue: 'STAR', opts: ['CARS', 'STAR', 'MARS', 'BARS'] },
  { clue: 'FIRE', opts: ['WIRE', 'TIRE', 'FIRE', 'HIRE'] },
  { clue: 'GOLD', opts: ['BOLD', 'COLD', 'FOLD', 'GOLD'] },
  { clue: 'BLUE', opts: ['GLUE', 'BLUE', 'TRUE', 'CLUE'] },
  { clue: 'JUMP', opts: ['BUMP', 'PUMP', 'LUMP', 'JUMP'] },
  { clue: 'KING', opts: ['RING', 'WING', 'KING', 'SING'] },
];

export const WordBlitz2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const [idx, setIdx] = useState(0);
  const [scores, setScores] = useState({ p1: 0, p2: 0 });
  const doneRef = useRef(false);

  useEffect(() => {
    doneRef.current = false;
    setIdx(Math.floor(Math.random() * WORD_ITEMS.length));
    setScores({ p1: 0, p2: 0 });
    onScoreChange(0, 0, 'First to 7 Words');
  }, [roundKey, onScoreChange]);

  const item = WORD_ITEMS[idx % WORD_ITEMS.length];

  const pickWord = (w: string, p: 1 | 2) => {
    if (doneRef.current) return;
    audio.unlock();
    const ok = w === item.clue;
    if (ok) { audio.playScore(); setIdx((i) => i + 1 + Math.floor(Math.random() * 2)); }
    else audio.playHit();
    setScores((prev) => {
      const s1 = p === 1 ? Math.max(0, prev.p1 + (ok ? 1 : -1)) : prev.p1;
      const s2 = p === 2 ? Math.max(0, prev.p2 + (ok ? 1 : -1)) : prev.p2;
      onScoreChange(s1, s2, 'First to 7 Words');
      if (s1 >= 7 || s2 >= 7) {
        doneRef.current = true;
        onGameOver(s1 >= 7 ? 1 : 2, s1 >= 7 ? 'Blue Wins Word Blitz!' : 'Red Wins Word Blitz!', s1, s2);
      }
      return { p1: s1, p2: s2 };
    });
  };

  useEffect(() => {
    if (mode !== 'vs_cpu') return;
    const t = window.setTimeout(() => {
      if (!doneRef.current) pickWord(item.clue, 2);
    }, 1550);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, idx]);

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU READER"
      topControls={
        <div className="w-full grid grid-cols-4 gap-1.5">
          {item.opts.map((w) => (
            <button key={w} onPointerDown={() => { if (mode === 'local_2p') pickWord(w, 2); }} className="py-2 rounded-xl bg-[#FF3B30] text-white font-display font-bold text-xs border-2 border-zinc-950 cursor-pointer">
              {w}
            </button>
          ))}
        </div>
      }
      bottomControls={
        <div className="w-full grid grid-cols-4 gap-1.5">
          {item.opts.map((w) => (
            <button key={w} onPointerDown={() => pickWord(w, 1)} className="py-2 rounded-xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-xs border-2 border-zinc-950 cursor-pointer">
              {w}
            </button>
          ))}
        </div>
      }
      centerContent={
        <div className="w-full h-full rounded-3xl border-[4px] border-zinc-950 bg-[#1B2430] flex flex-col items-center justify-center gap-3 p-4">
          {mode === 'local_2p' && flipTopPlayer && (
            <>
              <div className="rotate-180 flex flex-col items-center gap-1">
                <div className="text-xs font-mono text-slate-300">TAP THE EXACT WORD! ({scores.p2} : {scores.p1})</div>
                <div className="font-display text-4xl font-black text-amber-300 tracking-widest">
                  {item.clue}
                </div>
              </div>
              <div className="w-3/4 h-0.5 bg-white/15 rounded-full" />
            </>
          )}
          <div className="text-xs font-mono text-slate-300">TAP THE EXACT WORD! ({scores.p1} : {scores.p2})</div>
          <div className="font-display text-5xl font-black text-amber-300 tracking-widest">
            {item.clue}
          </div>
        </div>
      }
    />
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// NEW 2D #3: HOOK GRAB 2P — Swinging Gold Claw Treasure Miner
// ─────────────────────────────────────────────────────────────────────────────
export const HookGrab2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fireRef = useRef<(p: 1 | 2) => void>(() => {});

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 460, H = 560;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    canvas.width = W * dpr; canvas.height = H * dpr;

    const nuggets = Array.from({ length: 12 }, (_, i) => ({
      x: 50 + (i % 6) * 72 + (Math.random() - 0.5) * 20,
      y: H * 0.34 + Math.floor(i / 6) * 165 + (Math.random() - 0.5) * 20,
      r: i % 3 === 0 ? 18 : 13,
      pts: i % 3 === 0 ? 3 : 1,
      alive: true,
    }));

    const h1 = { x: W * 0.5, y: H - 24, ang: -Math.PI / 2, len: 28, state: 'swing' as 'swing' | 'out' | 'in', grabPts: 0 };
    const h2 = { x: W * 0.5, y: 24, ang: Math.PI / 2, len: 28, state: 'swing' as 'swing' | 'out' | 'in', grabPts: 0 };
    let s1 = 0, s2 = 0, t = 0, cpuWait = 0.9, done = false;
    onScoreChange(0, 0, 'First to 12 Gold');

    fireRef.current = (p) => {
      const h = p === 1 ? h1 : h2;
      if (h.state === 'swing') { h.state = 'out'; audio.playDash(); }
    };

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now; t += dt;
      if (done) return;

      if (mode === 'vs_cpu' && h2.state === 'swing') {
        cpuWait -= dt;
        if (cpuWait <= 0) { h2.state = 'out'; cpuWait = 1.0 + Math.random() * 0.6; }
      }

      for (const [idx, h] of [h1, h2].entries()) {
        if (h.state === 'swing') {
          h.ang = (idx === 0 ? -Math.PI / 2 : Math.PI / 2) + Math.sin(t * 2.4 + idx) * 1.05;
        } else if (h.state === 'out') {
          h.len += 360 * dt;
          const tipX = h.x + Math.cos(h.ang) * h.len;
          const tipY = h.y + Math.sin(h.ang) * h.len;
          for (const n of nuggets) {
            if (n.alive && Math.hypot(tipX - n.x, tipY - n.y) < n.r + 10) {
              n.alive = false; h.grabPts = n.pts; h.state = 'in'; audio.playBounce(); break;
            }
          }
          if (tipX < 10 || tipX > W - 10 || tipY < 10 || tipY > H - 10) h.state = 'in';
        } else {
          h.len -= 310 * dt;
          if (h.len <= 28) {
            h.len = 28; h.state = 'swing';
            if (h.grabPts > 0) {
              if (idx === 0) s1 += h.grabPts; else s2 += h.grabPts;
              h.grabPts = 0; audio.playScore(); onScoreChange(s1, s2, 'First to 12 Gold');
              if (s1 >= 12 || s2 >= 12) { done = true; onGameOver(s1 >= 12 ? 1 : 2, s1 >= 12 ? 'Blue Wins Gold Claw!' : 'Red Wins Gold Claw!', s1, s2); }
            }
            if (nuggets.every((n) => !n.alive)) {
              for (const n of nuggets) n.alive = true;
            }
          }
        }
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#291D14';
      ctx.fillRect(0, 0, W, H);
      for (const n of nuggets) {
        if (!n.alive) continue;
        ctx.fillStyle = n.pts === 3 ? '#FACC15' : '#F59E0B';
        ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#111111'; ctx.lineWidth = 3; ctx.stroke();
      }
      for (const [idx, h] of [h1, h2].entries()) {
        const tx = h.x + Math.cos(h.ang) * h.len, ty = h.y + Math.sin(h.ang) * h.len;
        ctx.strokeStyle = idx === 0 ? '#29B6F6' : '#FF3B30'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.lineTo(tx, ty); ctx.stroke();
        ctx.fillStyle = h.grabPts > 0 ? '#FACC15' : '#F8FAFC';
        ctx.beginPath(); ctx.arc(tx, ty, 11, 0, Math.PI * 2); ctx.fill();
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [mode, audio, roundKey, onScoreChange, onGameOver]);

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU MINER"
      topControls={
        <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); fireRef.current(2); }} className="w-full py-2.5 rounded-2xl bg-[#FF3B30] text-white font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">DROP RED CLAW!</button>
      }
      bottomControls={
        <button onPointerDown={(e) => { e.preventDefault(); audio.unlock(); fireRef.current(1); }} className="w-full py-2.5 rounded-2xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-sm border-[3px] border-zinc-950 shadow-[0_3px_0_#111111] cursor-pointer">DROP BLUE CLAW!</button>
      }
      centerContent={
        <canvas ref={canvasRef} className="w-full h-full max-w-[460px] rounded-3xl border-[4px] border-zinc-950 shadow-[0_8px_0_#111111]" />
      }
    />
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// NEW 2D #4: PIANO CLASH 2P — Split-Portrait Rhythm Key Tapper
// ─────────────────────────────────────────────────────────────────────────────
export const PianoClash2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const [p1Lane, setP1Lane] = useState(() => Math.floor(Math.random() * 4));
  const [p2Lane, setP2Lane] = useState(() => Math.floor(Math.random() * 4));
  const [scores, setScores] = useState({ p1: 0, p2: 0 });
  const doneRef = useRef(false);

  useEffect(() => {
    doneRef.current = false;
    setScores({ p1: 0, p2: 0 });
    setP1Lane(Math.floor(Math.random() * 4));
    setP2Lane(Math.floor(Math.random() * 4));
    onScoreChange(0, 0, 'First to 20 Notes');
  }, [roundKey, onScoreChange]);

  const hitKey = (p: 1 | 2, lane: number) => {
    if (doneRef.current) return;
    audio.unlock();
    const ok = p === 1 ? lane === p1Lane : lane === p2Lane;
    if (ok) {
      audio.playUiClick();
      if (p === 1) setP1Lane((l) => (l + 1 + Math.floor(Math.random() * 3)) % 4);
      else setP2Lane((l) => (l + 1 + Math.floor(Math.random() * 3)) % 4);
    } else audio.playHit();

    setScores((prev) => {
      const s1 = p === 1 ? Math.max(0, prev.p1 + (ok ? 1 : -1)) : prev.p1;
      const s2 = p === 2 ? Math.max(0, prev.p2 + (ok ? 1 : -1)) : prev.p2;
      onScoreChange(s1, s2, 'First to 20 Notes');
      if (s1 >= 20 || s2 >= 20) {
        doneRef.current = true;
        onGameOver(s1 >= 20 ? 1 : 2, s1 >= 20 ? 'Blue Wins Piano Clash!' : 'Red Wins Piano Clash!', s1, s2);
      }
      return { p1: s1, p2: s2 };
    });
  };

  useEffect(() => {
    if (mode !== 'vs_cpu') return;
    const id = window.setInterval(() => {
      if (!doneRef.current) hitKey(2, p2Lane);
    }, 520);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, p2Lane]);

  return (
    <div className="w-full h-full max-w-2xl rounded-3xl border-[4px] border-zinc-950 bg-[#0F172A] p-3 flex flex-col justify-between gap-2 select-none">
      <div className={`grid grid-cols-4 gap-2 flex-1 ${flipTopPlayer && mode === 'local_2p' ? 'rotate-180' : ''}`}>
        {[0, 1, 2, 3].map((lane) => (
          <button
            key={`p2-${lane}`}
            onPointerDown={() => { if (mode === 'local_2p') hitKey(2, lane); }}
            className={`rounded-2xl border-[3px] border-zinc-950 font-display font-bold text-lg flex items-center justify-center cursor-pointer transition-colors ${
              lane === p2Lane ? 'bg-[#FF3B30] text-white' : 'bg-[#1E293B] text-slate-500'
            }`}
          >
            {lane === p2Lane ? '♪' : ''}
          </button>
        ))}
      </div>
      <div className="text-center font-mono text-xs font-bold text-amber-300 py-1">
        BLUE {scores.p1} — {scores.p2} RED · TAP LIT KEYS FAST!
      </div>
      <div className="grid grid-cols-4 gap-2 flex-1">
        {[0, 1, 2, 3].map((lane) => (
          <button
            key={`p1-${lane}`}
            onPointerDown={() => hitKey(1, lane)}
            className={`rounded-2xl border-[3px] border-zinc-950 font-display font-bold text-lg flex items-center justify-center cursor-pointer transition-colors ${
              lane === p1Lane ? 'bg-[#29B6F6] text-zinc-950' : 'bg-[#1E293B] text-slate-500'
            }`}
          >
            {lane === p1Lane ? '♫' : ''}
          </button>
        ))}
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// NEW 2D #5: BOMB SWEEPER 2P — Turn-Based Gem & Mine Dig Duel
// ─────────────────────────────────────────────────────────────────────────────
export const BombSweeper2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const [cells, setCells] = useState<{ kind: 'gem' | 'gold' | 'bomb'; openBy: 0 | 1 | 2 }[]>(() =>
    Array.from({ length: 20 }, (_, i) => ({ kind: i < 4 ? 'bomb' : i < 8 ? 'gold' : 'gem', openBy: 0 })),
  );
  const [turn, setTurn] = useState<1 | 2>(1);
  const [scores, setScores] = useState({ p1: 0, p2: 0 });
  const doneRef = useRef(false);

  useEffect(() => {
    doneRef.current = false;
    const deck = Array.from({ length: 20 }, (_, i) => ({
      kind: (i < 4 ? 'bomb' : i < 8 ? 'gold' : 'gem') as 'gem' | 'gold' | 'bomb',
      openBy: 0 as 0 | 1 | 2,
    }));
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    setCells(deck);
    setTurn(1);
    setScores({ p1: 0, p2: 0 });
    onScoreChange(0, 0, 'Dig Gems · Avoid Bombs!');
  }, [roundKey, onScoreChange]);

  const dig = (idx: number) => {
    if (doneRef.current || cells[idx].openBy !== 0) return;
    audio.unlock();
    const item = cells[idx];
    const nextCells = cells.map((c, i) => (i === idx ? { ...c, openBy: turn } : c));
    setCells(nextCells);

    if (item.kind === 'bomb') audio.playExplosion();
    else audio.playScore();

    const delta = item.kind === 'bomb' ? -2 : item.kind === 'gold' ? 3 : 1;
    const s1 = turn === 1 ? Math.max(0, scores.p1 + delta) : scores.p1;
    const s2 = turn === 2 ? Math.max(0, scores.p2 + delta) : scores.p2;
    setScores({ p1: s1, p2: s2 });
    onScoreChange(s1, s2, '20 Tiles');

    if (nextCells.every((c) => c.openBy !== 0)) {
      doneRef.current = true;
      onGameOver(s1 === s2 ? 'draw' : s1 > s2 ? 1 : 2, s1 === s2 ? 'Tie Gem Dig!' : s1 > s2 ? 'Blue Wins Bomb Sweeper!' : 'Red Wins Bomb Sweeper!', s1, s2);
    } else {
      setTurn(turn === 1 ? 2 : 1);
    }
  };

  useEffect(() => {
    if (mode !== 'vs_cpu' || turn !== 2 || doneRef.current) return;
    const t = window.setTimeout(() => {
      const open = cells.map((c, i) => (c.openBy === 0 ? i : -1)).filter((i) => i >= 0);
      if (open.length > 0) dig(open[Math.floor(Math.random() * open.length)]);
    }, 550);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, turn, cells]);

  return (
    <div className="w-full h-full max-w-2xl rounded-3xl border-[4px] border-zinc-950 bg-[#1B2430] p-4 flex flex-col justify-between gap-3 select-none">
      <div className={`text-center font-display font-bold text-sm ${turn === 2 ? 'text-rose-400' : 'text-sky-400'} ${flipTopPlayer && mode === 'local_2p' && turn === 2 ? 'rotate-180' : ''}`}>
        {turn === 1 ? 'BLUE TURN · TAP A TILE' : mode === 'vs_cpu' ? 'CPU DIGGING...' : 'RED TURN · TAP A TILE'}
      </div>
      <div className="grid grid-cols-5 gap-2.5 flex-1">
        {cells.map((c, idx) => (
          <button
            key={idx}
            onPointerDown={() => { if (!(mode === 'vs_cpu' && turn === 2)) dig(idx); }}
            className={`rounded-2xl border-[3px] border-zinc-950 font-display font-bold text-xl flex items-center justify-center cursor-pointer transition-transform active:scale-95 ${
              c.openBy === 0
                ? 'bg-[#334155] hover:bg-[#475569] shadow-[0_4px_0_#0f172a]'
                : c.openBy === 1
                ? 'bg-[#29B6F6]/30 border-sky-400'
                : 'bg-[#FF3B30]/30 border-rose-400'
            }`}
          >
            {c.openBy === 0 ? '?' : c.kind === 'bomb' ? '💣' : c.kind === 'gold' ? '👑' : '💎'}
          </button>
        ))}
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// NEW 2D #6: CANNON ANGLE 2P — Turn-Based Parabolic Wind Artillery
// ─────────────────────────────────────────────────────────────────────────────
export const CannonAngle2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fireHoldRef = useRef<(p: 1 | 2, down: boolean) => void>(() => {});
  const [turnUi, setTurnUi] = useState<1 | 2>(1);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 460, H = 560;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    canvas.width = W * dpr; canvas.height = H * dpr;

    let turn: 1 | 2 = 1;
    let charging = false, power = 0.25, flying = false;
    let sx = 0, sy = 0, svx = 0, svy = 0, wind = (Math.random() - 0.5) * 80;
    let s1 = 0, s2 = 0, cpuWait = 0.9, done = false;
    onScoreChange(0, 0, 'First to 3 Direct Hits');

    const launch = (pwr: number) => {
      flying = true; charging = false;
      sx = W / 2; sy = turn === 1 ? H - 55 : 55;
      const spd = 220 + pwr * 420;
      const dir = turn === 1 ? -1 : 1;
      svx = Math.sin(power * 2.2 - 1.1) * 190;
      svy = dir * spd;
      audio.playShoot();
    };

    fireHoldRef.current = (p, down) => {
      if (done || flying || p !== turn) return;
      if (down) charging = true;
      else if (charging) launch(power);
    };

    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      if (done) return;

      if (charging) {
        power = 0.25 + Math.abs(Math.sin(now * 0.003)) * 0.75;
      }
      if (!flying && mode === 'vs_cpu' && turn === 2) {
        cpuWait -= dt;
        if (cpuWait <= 0) {
          power = 0.48 + Math.random() * 0.25;
          launch(power);
          cpuWait = 1.0;
        }
      }
      if (flying) {
        svx += wind * dt;
        sx += svx * dt; sy += svy * dt;
        if (sx < 14 || sx > W - 14) { sx = Math.max(14, Math.min(W - 14, sx)); svx = -svx; audio.playBounce(); }
        // Center boulder shield
        if (Math.hypot(sx - W / 2, sy - H / 2) < 36) {
          svy = -svy; audio.playBounce();
        }
        if (turn === 1 && Math.hypot(sx - W / 2, sy - 42) < 34) {
          s1 += 1; audio.playExplosion(); onScoreChange(s1, s2, 'First to 3 Hits');
          flying = false; turn = 2; setTurnUi(2);
          if (s1 >= 3) { done = true; onGameOver(1, 'Blue Wins Cannon Angle!', s1, s2); }
        } else if (turn === 2 && Math.hypot(sx - W / 2, sy - (H - 42)) < 34) {
          s2 += 1; audio.playExplosion(); onScoreChange(s1, s2, 'First to 3 Hits');
          flying = false; turn = 1; setTurnUi(1);
          if (s2 >= 3) { done = true; onGameOver(2, 'Red Wins Cannon Angle!', s1, s2); }
        } else if (sy < 0 || sy > H) {
          flying = false; turn = turn === 1 ? 2 : 1; setTurnUi(turn);
          wind = (Math.random() - 0.5) * 90;
        }
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#64748B';
      ctx.beginPath(); ctx.arc(W / 2, H / 2, 28, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FF3B30'; ctx.beginPath(); ctx.arc(W / 2, 42, 22, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#29B6F6'; ctx.beginPath(); ctx.arc(W / 2, H - 42, 22, 0, Math.PI * 2); ctx.fill();
      if (charging) {
        ctx.fillStyle = '#FACC15';
        ctx.fillRect(W / 2 - 50, turn === 1 ? H - 84 : 76, 100 * power, 8);
      }
      if (flying) {
        ctx.fillStyle = '#FACC15';
        ctx.beginPath(); ctx.arc(sx, sy, 9, 0, Math.PI * 2); ctx.fill();
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [mode, audio, roundKey, onScoreChange, onGameOver]);

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU ARTILLERY"
      topControls={
        <button
          onPointerDown={(e) => { e.preventDefault(); audio.unlock(); fireHoldRef.current(2, true); }}
          onPointerUp={() => fireHoldRef.current(2, false)}
          className={`w-full py-2.5 rounded-2xl font-display font-bold text-sm border-[3px] border-zinc-950 cursor-pointer ${turnUi === 2 ? 'bg-[#FF3B30] text-white' : 'bg-zinc-700 text-zinc-400'}`}
        >
          HOLD & RELEASE FIRE!
        </button>
      }
      bottomControls={
        <button
          onPointerDown={(e) => { e.preventDefault(); audio.unlock(); fireHoldRef.current(1, true); }}
          onPointerUp={() => fireHoldRef.current(1, false)}
          className={`w-full py-2.5 rounded-2xl font-display font-bold text-sm border-[3px] border-zinc-950 cursor-pointer ${turnUi === 1 ? 'bg-[#29B6F6] text-zinc-950' : 'bg-zinc-700 text-zinc-400'}`}
        >
          HOLD & RELEASE FIRE!
        </button>
      }
      centerContent={
        <canvas ref={canvasRef} className="w-full h-full max-w-[460px] rounded-3xl border-[4px] border-zinc-950 shadow-[0_8px_0_#111111]" />
      }
    />
  );
};
