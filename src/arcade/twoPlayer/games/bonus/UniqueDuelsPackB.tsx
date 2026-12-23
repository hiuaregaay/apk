import React, { useEffect, useRef, useState } from 'react';
import { TwoPlayerGameProps } from '../../TwoPlayerProps';
import { SplitPhoneFrame } from '../../components/SplitPhoneFrame';
import { PhoneJoystick } from '../../components/PhoneJoystick';

/* ============================================================
   6. SHADOW HEIST (blind_spy_2p)
   Fog-of-war stealth duel — step to find keys & pulse SCAN!
   ============================================================ */
export const ShadowHeist2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const N = 7;
  const [turn, setTurn] = useState<1 | 2>(1);
  const [p1, setP1] = useState({ x: 3, y: 6 });
  const [p2, setP2] = useState({ x: 3, y: 0 });
  const [keys, setKeys] = useState<{ x: number; y: number }[]>([]);
  const [s1, setS1] = useState(0);
  const [s2, setS2] = useState(0);
  const [sonarLeft, setSonarLeft] = useState({ p1: 3, p2: 3 });
  const [revealed, setRevealed] = useState(false);
  const [ripples, setRipples] = useState<{ x: number; y: number; life: number }[]>([]);
  const [done, setDone] = useState(false);

  const spawnKeys = () => {
    const out: { x: number; y: number }[] = [];
    while (out.length < 3) {
      const kx = Math.floor(Math.random() * N);
      const ky = 1 + Math.floor(Math.random() * (N - 2));
      if (!out.some((k) => k.x === kx && k.y === ky)) out.push({ x: kx, y: ky });
    }
    return out;
  };

  useEffect(() => {
    setTurn(1);
    setP1({ x: 3, y: 6 });
    setP2({ x: 3, y: 0 });
    setKeys(spawnKeys());
    setS1(0);
    setS2(0);
    setSonarLeft({ p1: 3, p2: 3 });
    setRevealed(false);
    setRipples([]);
    setDone(false);
    onScoreChange(0, 0, 'Blue Move! Grab 3 Keys');
  }, [roundKey, onScoreChange]);

  const finishMove = (nextTurn: 1 | 2, nS1: number, nS2: number, np1: { x: number; y: number }, np2: { x: number; y: number }) => {
    onScoreChange(nS1, nS2, `${nextTurn === 1 ? 'Blue' : 'Red'} Turn!`);
    if (nS1 >= 3 || nS2 >= 3) {
      setDone(true);
      onGameOver(nS1 >= 3 ? 1 : 2, `${nS1 >= 3 ? 'Blue' : 'Red'} Escaped the Vault!`, nS1, nS2);
      return;
    }
    setTurn(nextTurn);
    if (nextTurn === 2 && mode === 'vs_cpu') {
      setTimeout(() => {
        const dirs = [[0, 1], [1, 0], [-1, 0], [0, -1]];
        const valid = dirs.map(([dx, dy]) => ({ x: np2.x + dx, y: np2.y + dy })).filter((c) => c.x >= 0 && c.x < N && c.y >= 0 && c.y < N);
        const target = valid[Math.floor(Math.random() * valid.length)];
        let nextKeys = keys;
        let ns1 = nS1;
        let ns2 = nS2;
        if (keys.some((k) => k.x === target.x && k.y === target.y)) {
          ns2++;
          audio.playCoin();
          nextKeys = keys.filter((k) => !(k.x === target.x && k.y === target.y));
          if (nextKeys.length === 0) nextKeys = spawnKeys();
          setKeys(nextKeys);
        }
        if (target.x === np1.x && target.y === np1.y && ns1 > 0) {
          ns1--; ns2++;
          audio.playHit();
        }
        setP2(target);
        setS1(ns1); setS2(ns2);
        setRipples([{ x: target.x, y: target.y, life: 1 }]);
        onScoreChange(ns1, ns2, 'Blue Turn!');
        if (ns2 >= 3) {
          setDone(true);
          onGameOver(2, 'CPU Escaped the Vault!', ns1, ns2);
        } else setTurn(1);
      }, 420);
    }
  };

  const handleTile = (tx: number, ty: number) => {
    if (done || (turn === 2 && mode === 'vs_cpu')) return;
    const cur = turn === 1 ? p1 : p2;
    const foe = turn === 1 ? p2 : p1;
    if (Math.abs(tx - cur.x) + Math.abs(ty - cur.y) !== 1) return;
    audio.unlock();
    audio.playUiClick();
    let ns1 = s1;
    let ns2 = s2;
    if (keys.some((k) => k.x === tx && k.y === ty)) {
      if (turn === 1) ns1++; else ns2++;
      audio.playCoin();
      const rem = keys.filter((k) => !(k.x === tx && k.y === ty));
      setKeys(rem.length ? rem : spawnKeys());
    }
    if (tx === foe.x && ty === foe.y) {
      audio.playHit();
      if (turn === 1 && ns2 > 0) { ns2--; ns1++; }
      else if (turn === 2 && ns1 > 0) { ns1--; ns2++; }
    }
    const np1 = turn === 1 ? { x: tx, y: ty } : p1;
    const np2 = turn === 2 ? { x: tx, y: ty } : p2;
    setP1(np1); setP2(np2);
    setS1(ns1); setS2(ns2);
    setRevealed(false);
    setRipples([{ x: tx, y: ty, life: 1 }]);
    finishMove(turn === 1 ? 2 : 1, ns1, ns2, np1, np2);
  };

  const doSonar = (p: 1 | 2) => {
    if (done || turn !== p) return;
    const k = p === 1 ? 'p1' : 'p2';
    if (sonarLeft[k] <= 0) return;
    audio.unlock();
    audio.playPowerup();
    setSonarLeft((prev) => ({ ...prev, [k]: prev[k] - 1 }));
    setRevealed(true);
    setTimeout(() => setRevealed(false), 1400);
  };

  const curPos = turn === 1 ? p1 : p2;

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU SHADOW SPY"
      topControls={
        <div className="w-full flex items-center justify-between px-1">
          <span className="font-display font-bold text-rose-400 text-sm">RED {s2}/3 KEYS</span>
          <button type="button" onPointerDown={() => doSonar(2)} className={`px-4 py-2 rounded-xl font-display font-bold text-xs border-2 border-zinc-950 cursor-pointer ${sonarLeft.p2 > 0 && turn === 2 ? 'bg-amber-400 text-zinc-950' : 'bg-slate-700 text-slate-400'}`}>
            SONAR ({sonarLeft.p2})
          </button>
        </div>
      }
      bottomControls={
        <div className="w-full flex items-center justify-between px-1">
          <span className="font-display font-bold text-sky-400 text-sm">BLUE {s1}/3 KEYS</span>
          <button type="button" onPointerDown={() => doSonar(1)} className={`px-4 py-2 rounded-xl font-display font-bold text-xs border-2 border-zinc-950 cursor-pointer ${sonarLeft.p1 > 0 && turn === 1 ? 'bg-amber-400 text-zinc-950' : 'bg-slate-700 text-slate-400'}`}>
            SONAR ({sonarLeft.p1})
          </button>
        </div>
      }
      centerContent={
        <div className="h-full max-w-full aspect-square bg-[#0B1020] rounded-3xl border-[4px] border-zinc-950 p-2 grid grid-cols-7 gap-1 shadow-[0_6px_0_#111]">
          {Array.from({ length: N * N }).map((_, idx) => {
            const x = idx % N;
            const y = Math.floor(idx / N);
            const isStep = Math.abs(x - curPos.x) + Math.abs(y - curPos.y) === 1;
            const isP1 = p1.x === x && p1.y === y;
            const isP2 = p2.x === x && p2.y === y;
            const hasKey = keys.some((k) => k.x === x && k.y === y);
            const showP1 = isP1 && (turn === 1 || revealed);
            const showP2 = isP2 && (turn === 2 || revealed);
            const isRipple = ripples.some((r) => r.x === x && r.y === y);
            return (
              <button
                key={idx}
                type="button"
                onPointerDown={(e) => { e.preventDefault(); handleTile(x, y); }}
                className={`rounded-lg border flex items-center justify-center text-base font-bold transition-colors cursor-pointer ${
                  isStep ? 'border-amber-400/80 bg-slate-800' : 'border-slate-800/80 bg-[#121A30]'
                } ${isRipple ? 'ring-2 ring-indigo-400/60' : ''}`}
              >
                {showP1 ? '🔵' : showP2 ? '🔴' : hasKey ? '🔑' : isStep ? '·' : ''}
              </button>
            );
          })}
        </div>
      }
    />
  );
};

/* ============================================================
   7. PRISM CHESS (laser_prism_2p)
   Rotate diagonal mirrors on a 7x7 board & zap rival's core!
   ============================================================ */
export const PrismChess2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const N = 7;
  // '/' = 1, '\' = -1, 0 = empty
  const makeBoard = () => {
    const b: number[] = Array(N * N).fill(0);
    [8, 10, 12, 16, 20, 22, 24, 26, 28, 32, 36, 38, 40].forEach((i) => {
      b[i] = Math.random() < 0.5 ? 1 : -1;
    });
    return b;
  };
  const [board, setBoard] = useState<number[]>(makeBoard);
  const [turn, setTurn] = useState<1 | 2>(1);
  const [s1, setS1] = useState(0);
  const [s2, setS2] = useState(0);
  const [beam, setBeam] = useState<{ pts: [number, number][]; p: 1 | 2 } | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    setBoard(makeBoard());
    setTurn(1);
    setS1(0); setS2(0);
    setBeam(null);
    setDone(false);
    onScoreChange(0, 0, 'Tap a Mirror to Rotate & Fire!');
  }, [roundKey, onScoreChange]);

  const traceLaser = (b: number[], p: 1 | 2) => {
    let x = 3;
    let y = p === 1 ? N - 1 : 0;
    let dx = 0;
    let dy = p === 1 ? -1 : 1;
    const pts: [number, number][] = [[x, y]];
    let hitCore = false;
    for (let step = 0; step < 30; step++) {
      x += dx; y += dy;
      if (x < 0 || x >= N || y < 0 || y >= N) break;
      pts.push([x, y]);
      if (p === 1 && x === 3 && y === 0) { hitCore = true; break; }
      if (p === 2 && x === 3 && y === N - 1) { hitCore = true; break; }
      const m = b[y * N + x];
      if (m === 1) { // '/'
        const ndx = -dy;
        const ndy = -dx;
        dx = ndx; dy = ndy;
      } else if (m === -1) { // '\'
        const ndx = dy;
        const ndy = dx;
        dx = ndx; dy = ndy;
      }
    }
    return { pts, hitCore };
  };

  const rotateAndFire = (idx: number, p: 1 | 2) => {
    if (done || board[idx] === 0) return;
    audio.unlock();
    const nb = [...board];
    nb[idx] = -nb[idx];
    setBoard(nb);
    audio.playShoot();
    const res = traceLaser(nb, p);
    setBeam({ pts: res.pts, p });
    let ns1 = s1;
    let ns2 = s2;
    if (res.hitCore) {
      if (p === 1) ns1++; else ns2++;
      setS1(ns1); setS2(ns2);
      audio.playExplosion();
      setBoard(makeBoard());
    }
    onScoreChange(ns1, ns2, res.hitCore ? 'PRISM HIT!' : `${p === 1 ? 'Red' : 'Blue'} Turn!`);
    if (ns1 >= 3 || ns2 >= 3) {
      setDone(true);
      onGameOver(ns1 >= 3 ? 1 : 2, `${ns1 >= 3 ? 'Blue' : 'Red'} Shattered the Prism!`, ns1, ns2);
      return;
    }
    const next: 1 | 2 = p === 1 ? 2 : 1;
    setTurn(next);
    if (next === 2 && mode === 'vs_cpu') {
      setTimeout(() => {
        const mirrors = nb.map((v, i) => (v !== 0 ? i : -1)).filter((i) => i >= 0);
        const pick = mirrors[Math.floor(Math.random() * mirrors.length)];
        rotateAndFire(pick, 2);
      }, 650);
    }
  };

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU PRISM MASTER"
      topControls={<div className="w-full text-center font-display font-bold text-rose-400 text-sm">{turn === 2 ? 'RED: ROTATE ANY MIRROR' : 'RED PRISM CORE'} ({s2}/3)</div>}
      bottomControls={<div className="w-full text-center font-display font-bold text-sky-400 text-sm">{turn === 1 ? 'BLUE: ROTATE ANY MIRROR' : 'BLUE PRISM CORE'} ({s1}/3)</div>}
      centerContent={
        <div className="relative h-full max-w-full aspect-square bg-[#061224] rounded-3xl border-[4px] border-zinc-950 p-2 grid grid-cols-7 gap-1 shadow-[0_6px_0_#111]">
          {board.map((m, idx) => {
            const x = idx % N;
            const y = Math.floor(idx / N);
            const isCore2 = x === 3 && y === 0;
            const isCore1 = x === 3 && y === N - 1;
            const inBeam = beam?.pts.some(([bx, by]) => bx === x && by === y);
            return (
              <button
                key={idx}
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  if (turn === 2 && mode === 'vs_cpu') return;
                  rotateAndFire(idx, turn);
                }}
                className={`rounded-lg border flex items-center justify-center text-2xl font-black cursor-pointer transition-colors ${
                  isCore2 ? 'bg-rose-600 border-white text-white'
                    : isCore1 ? 'bg-sky-500 border-white text-white'
                    : inBeam ? (beam?.p === 1 ? 'bg-sky-400/35 border-sky-300 text-cyan-200' : 'bg-rose-500/35 border-rose-300 text-rose-200')
                    : 'bg-slate-900 border-slate-700 text-cyan-300 hover:bg-slate-800'
                }`}
              >
                {isCore2 || isCore1 ? '◆' : m === 1 ? '╱' : m === -1 ? '╲' : ''}
              </button>
            );
          })}
        </div>
      }
    />
  );
};

/* ============================================================
   8. PIPE PANIC (pipe_panic_2p)
   Head-to-head rotating pipe flow puzzle race!
   ============================================================ */
// Bitmask connections: 1=N, 2=E, 4=S, 8=W
const rotMask = (m: number) => ((m & 8) ? 1 : 0) | ((m << 1) & 14);
const PIPE_N = 4;

export const PipePanic2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  // Deterministic solvable 4x4 layout rotated randomly
  const makePipes = () => {
    // Base path: (0,0)->(1,0)->(1,1)->(2,1)->(2,2)->(3,2)->(3,3)
    const base = [
      2 | 4, 8 | 4, 1 | 2, 4 | 8,
      1 | 4, 1 | 2, 8 | 4, 1 | 4,
      2 | 4, 8 | 2, 1 | 2, 8 | 4,
      1 | 2, 8 | 2, 8 | 1, 1 | 8,
    ];
    return base.map((m) => {
      const r = 1 + Math.floor(Math.random() * 3);
      let cur = m;
      for (let i = 0; i < r; i++) cur = rotMask(cur);
      return cur;
    });
  };

  const [b1, setB1] = useState<number[]>(makePipes);
  const [b2, setB2] = useState<number[]>(makePipes);
  const [w1, setW1] = useState(0);
  const [w2, setW2] = useState(0);
  const [done, setDone] = useState(false);

  const flood = (b: number[]) => {
    const wet = new Set<number>([0]);
    const q = [0];
    while (q.length) {
      const idx = q.shift()!;
      const x = idx % PIPE_N;
      const y = Math.floor(idx / PIPE_N);
      const m = b[idx];
      const checks: [number, number, number, number][] = [
        [0, -1, 1, 4], [1, 0, 2, 8], [0, 1, 4, 1], [-1, 0, 8, 2],
      ];
      for (const [dx, dy, bit, opp] of checks) {
        if (!(m & bit)) continue;
        const nx = x + dx; const ny = y + dy;
        if (nx < 0 || nx >= PIPE_N || ny < 0 || ny >= PIPE_N) continue;
        const nIdx = ny * PIPE_N + nx;
        if (!wet.has(nIdx) && (b[nIdx] & opp)) {
          wet.add(nIdx);
          q.push(nIdx);
        }
      }
    }
    return wet;
  };

  useEffect(() => {
    setB1(makePipes());
    setB2(makePipes());
    setW1(0); setW2(0);
    setDone(false);
    onScoreChange(0, 0, 'Connect Top-Left to Bottom-Right!');
  }, [roundKey, onScoreChange]);

  const b2Ref = useRef(b2);
  const w1Ref = useRef(w1);
  const w2Ref = useRef(w2);
  b2Ref.current = b2;
  w1Ref.current = w1;
  w2Ref.current = w2;

  useEffect(() => {
    if (mode !== 'vs_cpu' || done) return;
    const id = setInterval(() => {
      const next = [...b2Ref.current];
      const idx = Math.floor(Math.random() * 16);
      next[idx] = rotMask(next[idx]);
      if (flood(next).has(15)) {
        const nw = w2Ref.current + 1;
        const cw1 = w1Ref.current;
        setW2(nw);
        audio.playScore();
        onScoreChange(cw1, nw, 'CPU Completed Pipe!');
        if (nw >= 2) {
          setDone(true);
          setB2(next);
          onGameOver(2, 'CPU Flooded First!', cw1, nw);
        } else {
          setB1(makePipes());
          setB2(makePipes());
        }
      } else {
        setB2(next);
      }
    }, 950);
    return () => clearInterval(id);
  }, [mode, done, audio, onScoreChange, onGameOver]);

  const spin = (p: 1 | 2, idx: number) => {
    if (done || (p === 2 && mode === 'vs_cpu')) return;
    audio.unlock();
    audio.playUiClick();
    if (p === 1) {
      const next = [...b1];
      next[idx] = rotMask(next[idx]);
      setB1(next);
      if (flood(next).has(15)) {
        const nw = w1 + 1;
        setW1(nw);
        audio.playScore();
        onScoreChange(nw, w2, 'Blue Pipe Connected!');
        if (nw >= 2) { setDone(true); onGameOver(1, 'Blue Won Pipe Panic!', nw, w2); }
        else { setB1(makePipes()); setB2(makePipes()); }
      }
    } else {
      const next = [...b2];
      next[idx] = rotMask(next[idx]);
      setB2(next);
      if (flood(next).has(15)) {
        const nw = w2 + 1;
        setW2(nw);
        audio.playScore();
        onScoreChange(w1, nw, 'Red Pipe Connected!');
        if (nw >= 2) { setDone(true); onGameOver(2, 'Red Won Pipe Panic!', w1, nw); }
        else { setB1(makePipes()); setB2(makePipes()); }
      }
    }
  };

  const renderGrid = (b: number[], p: 1 | 2, flip: boolean) => {
    const wet = flood(b);
    const col = p === 1 ? '#38BDF8' : '#FB7185';
    return (
      <div className={`grid grid-cols-4 gap-1 p-2 rounded-2xl bg-[#0F172A] border-[3px] ${p === 1 ? 'border-sky-400' : 'border-rose-500'} ${flip ? 'rotate-180' : ''}`}>
        {b.map((m, idx) => {
          const isWet = wet.has(idx);
          return (
            <button
              key={idx}
              type="button"
              onPointerDown={(e) => { e.preventDefault(); spin(p, idx); }}
              className={`relative w-14 h-14 sm:w-16 sm:h-16 rounded-xl border-2 cursor-pointer ${
                idx === 0 ? 'border-amber-400 bg-slate-800' : idx === 15 ? 'border-emerald-400 bg-slate-800' : 'border-slate-700 bg-slate-900'
              }`}
            >
              <svg viewBox="0 0 60 60" className="w-full h-full">
                {Boolean(m & 1) && <line x1="30" y1="30" x2="30" y2="0" stroke={isWet ? col : '#64748B'} strokeWidth="14" />}
                {Boolean(m & 2) && <line x1="30" y1="30" x2="60" y2="30" stroke={isWet ? col : '#64748B'} strokeWidth="14" />}
                {Boolean(m & 4) && <line x1="30" y1="30" x2="30" y2="60" stroke={isWet ? col : '#64748B'} strokeWidth="14" />}
                {Boolean(m & 8) && <line x1="30" y1="30" x2="0" y2="30" stroke={isWet ? col : '#64748B'} strokeWidth="14" />}
                <circle cx="30" cy="30" r="8" fill={isWet ? col : '#64748B'} />
              </svg>
              {idx === 0 && <span className="absolute top-0.5 left-1 text-[8px] font-bold text-amber-300">IN</span>}
              {idx === 15 && <span className="absolute bottom-0.5 right-1 text-[8px] font-bold text-emerald-300">OUT</span>}
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <div className="w-full h-full flex flex-col items-center justify-around gap-2 p-2">
      {renderGrid(b2, 2, mode === 'local_2p' && flipTopPlayer)}
      <div className="text-xs font-mono text-amber-300 font-bold">RED {w2} — BEST OF 3 — BLUE {w1}</div>
      {renderGrid(b1, 1, false)}
    </div>
  );
};

/* ============================================================
   9. PAPER CUT (territory_slice_2p)
   Draw loops to capture territory & slice rival's open trail!
   ============================================================ */
export const PaperCut2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const joy1 = useRef({ x: 0, y: -1 });
  const joy2 = useRef({ x: 0, y: 1 });
  const modeRef = useRef(mode);
  const audioRef = useRef(audio);
  const onScoreRef = useRef(onScoreChange);
  const onGameOverRef = useRef(onGameOver);
  modeRef.current = mode;
  audioRef.current = audio;
  onScoreRef.current = onScoreChange;
  onGameOverRef.current = onGameOver;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const G = 24;
    const C = 18;
    const W = G * C;
    const H = G * C;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.15);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 0 empty, 1 p1 turf, 2 p2 turf, 3 p1 trail, 4 p2 trail
    const grid = new Uint8Array(G * G);
    for (let y = G - 5; y < G - 1; y++) for (let x = 10; x < 14; x++) grid[y * G + x] = 1;
    for (let y = 1; y < 5; y++) for (let x = 10; x < 14; x++) grid[y * G + x] = 2;

    const p1 = { x: 11, y: G - 3, dx: 0, dy: -1, out: false };
    const p2 = { x: 12, y: 2, dx: 0, dy: 1, out: false };
    let tickAcc = 0;
    let done = false;

    const convertTrail = (p: 1 | 2) => {
      const trailVal = p === 1 ? 3 : 4;
      for (let i = 0; i < grid.length; i++) if (grid[i] === trailVal) grid[i] = p;
      // Simple flood fill from outer edges to mark outside
      const outside = new Uint8Array(G * G);
      const q: number[] = [];
      for (let x = 0; x < G; x++) {
        if (grid[x] !== p) { outside[x] = 1; q.push(x); }
        const bot = (G - 1) * G + x;
        if (grid[bot] !== p) { outside[bot] = 1; q.push(bot); }
      }
      for (let y = 1; y < G - 1; y++) {
        const l = y * G; const r = y * G + G - 1;
        if (grid[l] !== p) { outside[l] = 1; q.push(l); }
        if (grid[r] !== p) { outside[r] = 1; q.push(r); }
      }
      while (q.length) {
        const idx = q.pop()!;
        const x = idx % G; const y = Math.floor(idx / G);
        for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
          if (nx < 0 || nx >= G || ny < 0 || ny >= G) continue;
          const ni = ny * G + nx;
          if (!outside[ni] && grid[ni] !== p) { outside[ni] = 1; q.push(ni); }
        }
      }
      for (let i = 0; i < grid.length; i++) if (!outside[i]) grid[i] = p;
      audioRef.current.playCoin();
    };

    const pickDir = (jx: number, jy: number, curDx: number, curDy: number) => {
      if (Math.hypot(jx, jy) < 0.25) return [curDx, curDy];
      if (Math.abs(jx) > Math.abs(jy)) {
        const ndx = jx > 0 ? 1 : -1;
        return ndx === -curDx ? [curDx, curDy] : [ndx, 0];
      }
      const ndy = jy > 0 ? 1 : -1;
      return ndy === -curDy ? [curDx, curDy] : [0, ndy];
    };

    let last = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      tickAcc += dt;

      if (!done && tickAcc >= 0.145) {
        tickAcc = 0;
        [p1.dx, p1.dy] = pickDir(joy1.current.x, joy1.current.y, p1.dx, p1.dy);
        if (modeRef.current === 'vs_cpu') {
          if (p2.x <= 1) p2.dx = 1;
          else if (p2.x >= G - 2) p2.dx = -1;
          if (Math.random() < 0.24) {
            const opts: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
            const ok = opts.filter(([dx, dy]) => !(dx === -p2.dx && dy === -p2.dy) && p2.x + dx >= 0 && p2.x + dx < G && p2.y + dy >= 0 && p2.y + dy < G);
            if (ok.length) [p2.dx, p2.dy] = ok[Math.floor(Math.random() * ok.length)];
          }
        } else {
          [p2.dx, p2.dy] = pickDir(joy2.current.x, joy2.current.y, p2.dx, p2.dy);
        }

        const stepPlayer = (pl: typeof p1, p: 1 | 2) => {
          const foeTrail = p === 1 ? 4 : 3;
          const myTrail = p === 1 ? 3 : 4;
          pl.x = Math.max(0, Math.min(G - 1, pl.x + pl.dx));
          pl.y = Math.max(0, Math.min(G - 1, pl.y + pl.dy));
          const cell = grid[pl.y * G + pl.x];
          if (cell === foeTrail) {
            done = true;
            audioRef.current.playExplosion();
            onGameOverRef.current(p, `${p === 1 ? 'Blue' : 'Red'} Sliced the Trail!`, 1, 0);
            return;
          }
          if (cell === p) {
            if (pl.out) { convertTrail(p); pl.out = false; }
          } else if (cell !== myTrail) {
            grid[pl.y * G + pl.x] = myTrail;
            pl.out = true;
          }
        };
        stepPlayer(p1, 1);
        if (!done) stepPlayer(p2, 2);

        if (!done) {
          let c1 = 0; let c2 = 0;
          for (let i = 0; i < grid.length; i++) {
            if (grid[i] === 1) c1++; else if (grid[i] === 2) c2++;
          }
          const pct1 = Math.round((c1 / (G * G)) * 100);
          const pct2 = Math.round((c2 / (G * G)) * 100);
          onScoreRef.current(pct1, pct2, 'Capture 60% Turf or Slice Trail!');
          if (pct1 >= 60 || pct2 >= 60) {
            done = true;
            onGameOverRef.current(pct1 >= 60 ? 1 : 2, `${pct1 >= 60 ? 'Blue' : 'Red'} Conquered the Map!`, pct1, pct2);
          }
        }
      }

      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, W, H);
      for (let y = 0; y < G; y++) {
        for (let x = 0; x < G; x++) {
          const v = grid[y * G + x];
          if (v === 1) ctx.fillStyle = '#0284C7';
          else if (v === 2) ctx.fillStyle = '#DC2626';
          else if (v === 3) ctx.fillStyle = '#7DD3FC';
          else if (v === 4) ctx.fillStyle = '#FCA5A5';
          else ctx.fillStyle = (x + y) % 2 === 0 ? '#1E293B' : '#182234';
          ctx.fillRect(x * C, y * C, C - 1, C - 1);
        }
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(p1.x * C + 2, p1.y * C + 2, C - 5, C - 5);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(p2.x * C + 2, p2.y * C + 2, C - 5, C - 5);

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [roundKey]);

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU PAPER BOT"
      topControls={<div className="w-full flex justify-center"><PhoneJoystick colorHex="#FF3B30" label="STEER" flipped={flipTopPlayer} onChange={(x, y) => { if (Math.hypot(x, y) > 0.25) joy2.current = { x, y }; }} /></div>}
      bottomControls={<div className="w-full flex justify-center"><PhoneJoystick colorHex="#29B6F6" label="STEER" onChange={(x, y) => { if (Math.hypot(x, y) > 0.25) joy1.current = { x, y }; }} /></div>}
      centerContent={<canvas ref={canvasRef} className="h-full max-w-full aspect-square rounded-3xl border-[4px] border-zinc-950 shadow-[0_6px_0_#111]" />}
    />
  );
};

/* ============================================================
   10. CROWN BID (auction_bluff_2p)
   Secret simultaneous gem-bidding bluff game!
   ============================================================ */
export const CrownBid2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const CRATES = [4, 7, -3, 10, 5, 8, 6];
  const [round, setRound] = useState(0);
  const [gems, setGems] = useState({ p1: 100, p2: 100 });
  const [pts, setPts] = useState({ p1: 0, p2: 0 });
  const [bid1, setBid1] = useState(10);
  const [bid2, setBid2] = useState(10);
  const [lock1, setLock1] = useState(false);
  const [lock2, setLock2] = useState(false);
  const [reveal, setReveal] = useState<string | null>(null);

  useEffect(() => {
    setRound(0);
    setGems({ p1: 100, p2: 100 });
    setPts({ p1: 0, p2: 0 });
    setBid1(10); setBid2(10);
    setLock1(false); setLock2(false);
    setReveal(null);
    onScoreChange(0, 0, 'Crate 1/7 · Secret Bid!');
  }, [roundKey, onScoreChange]);

  const resolve = (b1: number, b2: number) => {
    const val = CRATES[round];
    let ng1 = gems.p1; let ng2 = gems.p2;
    let np1 = pts.p1; let np2 = pts.p2;
    let msg = `TIE! Both bid ${b1}`;
    if (b1 > b2) { ng1 -= b1; np1 += val; msg = `BLUE WINS (${b1} vs ${b2})! ${val > 0 ? `+${val}` : val} PTS`; }
    else if (b2 > b1) { ng2 -= b2; np2 += val; msg = `RED WINS (${b2} vs ${b1})! ${val > 0 ? `+${val}` : val} PTS`; }
    setGems({ p1: ng1, p2: ng2 });
    setPts({ p1: np1, p2: np2 });
    setReveal(msg);
    audio.playScore();
    onScoreChange(np1, np2, msg);

    setTimeout(() => {
      if (round + 1 >= CRATES.length) {
        const w: 1 | 2 | 'draw' = np1 > np2 ? 1 : np2 > np1 ? 2 : 'draw';
        onGameOver(w, w === 'draw' ? 'Tie Bluff Match!' : `${w === 1 ? 'Blue' : 'Red'} Out-Bluffed the Rival!`, np1, np2);
      } else {
        setRound((r) => r + 1);
        setBid1(Math.min(10, ng1));
        setBid2(Math.min(10, ng2));
        setLock1(false);
        setLock2(false);
        setReveal(null);
      }
    }, 1500);
  };

  const lockBid = (p: 1 | 2) => {
    audio.unlock();
    audio.playUiClick();
    if (p === 1 && !lock1 && !reveal) {
      setLock1(true);
      if (mode === 'vs_cpu') {
        const cpuBid = Math.min(gems.p2, CRATES[round] < 0 ? 0 : Math.floor(Math.random() * 24) + 5);
        setBid2(cpuBid);
        setLock2(true);
        resolve(bid1, cpuBid);
      } else if (lock2) resolve(bid1, bid2);
    } else if (p === 2 && !lock2 && !reveal) {
      setLock2(true);
      if (lock1) resolve(bid1, bid2);
    }
  };

  const curVal = CRATES[round] ?? 0;

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel="CPU CARD SHARK"
      topControls={
        <div className="w-full flex items-center justify-between gap-2">
          <span className="font-mono text-xs text-rose-300 font-bold">💎{gems.p2}</span>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={() => setBid2((v) => Math.max(0, v - 5))} className="px-3 py-2 rounded-xl bg-slate-700 text-white font-bold cursor-pointer">−5</button>
            <span className="w-12 text-center font-display font-bold text-lg text-white">{lock2 && !reveal ? '🔒' : bid2}</span>
            <button type="button" onClick={() => setBid2((v) => Math.min(gems.p2, v + 5))} className="px-3 py-2 rounded-xl bg-slate-700 text-white font-bold cursor-pointer">+5</button>
          </div>
          <button type="button" onClick={() => lockBid(2)} disabled={lock2} className="px-4 py-2 rounded-xl bg-[#FF3B30] text-white font-display font-bold text-xs border-2 border-zinc-950 cursor-pointer disabled:opacity-50">
            {lock2 ? 'LOCKED' : 'LOCK'}
          </button>
        </div>
      }
      bottomControls={
        <div className="w-full flex items-center justify-between gap-2">
          <span className="font-mono text-xs text-sky-300 font-bold">💎{gems.p1}</span>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={() => setBid1((v) => Math.max(0, v - 5))} className="px-3 py-2 rounded-xl bg-slate-700 text-white font-bold cursor-pointer">−5</button>
            <span className="w-12 text-center font-display font-bold text-lg text-white">{lock1 && !reveal ? '🔒' : bid1}</span>
            <button type="button" onClick={() => setBid1((v) => Math.min(gems.p1, v + 5))} className="px-3 py-2 rounded-xl bg-slate-700 text-white font-bold cursor-pointer">+5</button>
          </div>
          <button type="button" onClick={() => lockBid(1)} disabled={lock1} className="px-4 py-2 rounded-xl bg-[#29B6F6] text-zinc-950 font-display font-bold text-xs border-2 border-zinc-950 cursor-pointer disabled:opacity-50">
            {lock1 ? 'LOCKED' : 'LOCK'}
          </button>
        </div>
      }
      centerContent={
        <div className="flex flex-col items-center justify-center gap-2.5 p-4 rounded-3xl bg-[#1E1B4B] border-[4px] border-zinc-950 shadow-[0_8px_0_#111] w-72 text-center">
          {mode === 'local_2p' && flipTopPlayer && (
            <>
              <div className="rotate-180 flex flex-col items-center gap-1">
                <div className="text-[10px] font-mono text-indigo-300 font-bold">CRATE {round + 1} OF {CRATES.length}</div>
                <div className="font-display font-bold text-xs text-white min-h-[1.8rem]">
                  {reveal ?? (curVal < 0 ? 'CURSED CRATE! Bid low!' : 'Lock secret bids simultaneously!')}
                </div>
              </div>
              <div className="w-3/4 h-0.5 bg-white/15 rounded-full" />
            </>
          )}
          <div className="text-xs font-mono text-indigo-300 font-bold">CRATE {round + 1} OF {CRATES.length}</div>
          <div className={`w-24 h-24 rounded-3xl border-[4px] border-zinc-950 flex flex-col items-center justify-center shadow-[0_5px_0_#111] ${curVal >= 0 ? 'bg-amber-400 text-zinc-950' : 'bg-rose-600 text-white'}`}>
            <span className="text-3xl">{curVal >= 0 ? '👑' : '💀'}</span>
            <span className="font-display font-black text-2xl">{curVal >= 0 ? `+${curVal}` : curVal}</span>
          </div>
          <div className="font-display font-bold text-xs text-white min-h-[1.8rem]">
            {reveal ?? (curVal < 0 ? 'CURSED CRATE! Bid low!' : 'Lock secret bids simultaneously!')}
          </div>
        </div>
      }
    />
  );
};
