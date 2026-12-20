import React, { useCallback, useEffect, useRef, useState } from 'react';
import { TwoPlayerGameProps } from '../../TwoPlayerProps';
import { SplitPhoneFrame } from '../../components/SplitPhoneFrame';

// ==================== 5. QUICK DRAW (REACTION DUEL) ====================
export const ReactionDuel2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const WIN = 5;
  const [phase, setPhase] = useState<'wait' | 'draw' | 'result'>('wait');
  const [banner, setBanner] = useState('WAIT FOR GREEN...');
  const [scores, setScores] = useState({ p1: 0, p2: 0 });
  const finishedRef = useRef(false);
  const scoresRef = useRef({ p1: 0, p2: 0 });
  const phaseRef = useRef<'wait' | 'draw' | 'result'>('wait');
  phaseRef.current = phase;
  const drawAtRef = useRef(0);
  const timerRef = useRef<number | null>(null);

  const scheduleNext = useCallback(() => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setPhase('wait');
    setBanner('WAIT FOR GREEN...');
    const delay = 1400 + Math.random() * 2300;
    timerRef.current = window.setTimeout(() => {
      if (finishedRef.current) return;
      drawAtRef.current = performance.now();
      setPhase('draw');
      setBanner('TAP NOW!!');
      audio.playCoin();
    }, delay);
  }, [audio]);

  useEffect(() => {
    finishedRef.current = false;
    scoresRef.current = { p1: 0, p2: 0 };
    setScores({ p1: 0, p2: 0 });
    onScoreChange(0, 0, `First to ${WIN}`);
    scheduleNext();
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [roundKey, onScoreChange, scheduleNext]);

  const award = useCallback(
    (winner: 1 | 2, msg: string) => {
      if (finishedRef.current || phaseRef.current === 'result') return;
      if (timerRef.current) window.clearTimeout(timerRef.current);
      setPhase('result');
      setBanner(msg);
      const ns = {
        p1: scoresRef.current.p1 + (winner === 1 ? 1 : 0),
        p2: scoresRef.current.p2 + (winner === 2 ? 1 : 0),
      };
      scoresRef.current = ns;
      setScores(ns);
      onScoreChange(ns.p1, ns.p2, `First to ${WIN}`);
      if (ns.p1 >= WIN || ns.p2 >= WIN) {
        finishedRef.current = true;
        audio.playVictory();
        onGameOver(winner, winner === 1 ? 'Blue Fastest Draw!' : 'Red Fastest Draw!', ns.p1, ns.p2);
      } else {
        timerRef.current = window.setTimeout(scheduleNext, 1150);
      }
    },
    [audio, onGameOver, onScoreChange, scheduleNext],
  );

  useEffect(() => {
    if (mode !== 'vs_cpu' || phase !== 'draw') return;
    const id = window.setTimeout(() => {
      if (phaseRef.current === 'draw') {
        audio.playSlap();
        award(2, `CPU DRAW! (${Math.round(performance.now() - drawAtRef.current)}ms)`);
      }
    }, 340 + Math.random() * 250);
    return () => window.clearTimeout(id);
  }, [mode, phase, audio, award]);

  const tap = (player: 1 | 2) => {
    if (finishedRef.current || phaseRef.current === 'result') return;
    if (phaseRef.current === 'wait') {
      audio.playHit();
      award(player === 1 ? 2 : 1, `${player === 1 ? 'BLUE' : 'RED'} TOO EARLY! FOUL!`);
    } else if (phaseRef.current === 'draw') {
      const ms = Math.round(performance.now() - drawAtRef.current);
      audio.playSlap();
      award(player, `${player === 1 ? 'BLUE' : 'RED'} WINS! ${ms}ms`);
    }
  };

  return (
    <div className="w-full h-full max-w-md mx-auto flex flex-col justify-between gap-2.5 p-2 select-none">
      <button
        onPointerDown={() => mode === 'local_2p' && tap(2)}
        disabled={mode === 'vs_cpu'}
        className={`flex-1 rounded-3xl border-[4px] border-zinc-950 shadow-[0_6px_0_#111111] bg-gradient-to-b from-rose-400 to-red-600 text-white font-display font-black text-2xl active:scale-95 transition-transform cursor-pointer ${
          flipTopPlayer && mode === 'local_2p' ? 'rotate-180' : ''
        }`}
      >
        {mode === 'vs_cpu' ? `CPU · ${scores.p2}/${WIN}` : `P2 RED · TAP! (${scores.p2}/${WIN})`}
      </button>

      <div
        className={`py-7 px-4 rounded-3xl border-[5px] border-zinc-950 shadow-[0_7px_0_#111111] text-center transition-colors ${
          phase === 'draw'
            ? 'bg-emerald-400 scale-[1.03]'
            : phase === 'result'
            ? 'bg-amber-300'
            : 'bg-rose-100'
        }`}
      >
        <div className="font-display font-black text-3xl text-zinc-950 tracking-wide">
          {phase === 'draw' ? '⚡ DRAW!! ⚡' : banner}
        </div>
      </div>

      <button
        onPointerDown={() => tap(1)}
        className="flex-1 rounded-3xl border-[4px] border-zinc-950 shadow-[0_6px_0_#111111] bg-gradient-to-t from-blue-600 to-sky-400 text-zinc-950 font-display font-black text-2xl active:scale-95 transition-transform cursor-pointer"
      >
        P1 BLUE · TAP! ({scores.p1}/${WIN})
      </button>
    </div>
  );
};

// ==================== 6. MATH SPRINT 2P ====================
export const MathSprint2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const WIN = 7;
  const makeQ = () => {
    const a = 2 + Math.floor(Math.random() * 11);
    const b = 2 + Math.floor(Math.random() * 9);
    const ops = ['+', '×', '−'] as const;
    const op = ops[Math.floor(Math.random() * ops.length)];
    const big = Math.max(a, b);
    const small = Math.min(a, b);
    const ans = op === '+' ? a + b : op === '×' ? a * b : big - small;
    const text = op === '−' ? `${big} − ${small} = ?` : `${a} ${op} ${b} = ?`;
    const set = new Set([ans]);
    while (set.size < 4) set.add(Math.max(1, ans + (Math.floor(Math.random() * 9) - 4)));
    return { text, ans, choices: [...set].sort(() => Math.random() - 0.5) };
  };

  const [q, setQ] = useState(makeQ);
  const [scores, setScores] = useState({ p1: 0, p2: 0 });
  const [lock, setLock] = useState<1 | 2 | null>(null);
  const finishedRef = useRef(false);
  const lockTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (lockTimerRef.current) window.clearTimeout(lockTimerRef.current);
    finishedRef.current = false;
    setQ(makeQ());
    setScores({ p1: 0, p2: 0 });
    setLock(null);
    onScoreChange(0, 0, `First to ${WIN}`);
    return () => {
      if (lockTimerRef.current) window.clearTimeout(lockTimerRef.current);
    };
  }, [roundKey, onScoreChange]);

  const answer = useCallback(
    (p: 1 | 2, val: number) => {
      if (finishedRef.current || lock === p) return;
      if (val === q.ans) {
        audio.playCoin();
        const ns = { p1: scores.p1 + (p === 1 ? 1 : 0), p2: scores.p2 + (p === 2 ? 1 : 0) };
        setScores(ns);
        onScoreChange(ns.p1, ns.p2, `First to ${WIN}`);
        if (ns.p1 >= WIN || ns.p2 >= WIN) {
          finishedRef.current = true;
          audio.playVictory();
          onGameOver(p, `${p === 1 ? 'Blue' : 'Red'} Math Champion!`, ns.p1, ns.p2);
        } else {
          setLock(null);
          setQ(makeQ());
        }
      } else {
        audio.playHit();
        setLock(p);
        if (lockTimerRef.current) window.clearTimeout(lockTimerRef.current);
        lockTimerRef.current = window.setTimeout(() => setLock((l) => (l === p ? null : l)), 650);
      }
    },
    [audio, lock, onGameOver, onScoreChange, q.ans, scores],
  );

  useEffect(() => {
    if (mode !== 'vs_cpu' || finishedRef.current) return;
    const id = window.setTimeout(() => {
      const smart = Math.random() < 0.8;
      const pick = smart ? q.ans : q.choices[Math.floor(Math.random() * q.choices.length)];
      answer(2, pick);
    }, 1850 + Math.random() * 1400);
    return () => window.clearTimeout(id);
  }, [mode, q, answer]);

  return (
    <div className="w-full h-full max-w-md mx-auto flex flex-col justify-between p-2 gap-2.5">
      <div className={`grid grid-cols-2 gap-2.5 ${flipTopPlayer && mode === 'local_2p' ? 'rotate-180' : ''}`}>
        {mode === 'local_2p' ? (
          q.choices.map((c) => (
            <button
              key={`r-${c}`}
              onPointerDown={() => answer(2, c)}
              disabled={lock === 2}
              className="py-5 rounded-2xl bg-gradient-to-b from-rose-400 to-red-600 text-white font-display font-black text-2xl border-[3px] border-zinc-950 shadow-[0_5px_0_#111111] active:translate-y-0.5 disabled:opacity-40 cursor-pointer"
            >
              {c}
            </button>
          ))
        ) : (
          <div className="col-span-2 py-4 rounded-2xl bg-rose-500 text-white font-display font-bold text-center border-[3px] border-zinc-950 shadow-[0_4px_0_#111111]">
            {lock === 2 ? 'CPU MISSED! COOLDOWN...' : `CPU THINKING... (${scores.p2}/${WIN})`}
          </div>
        )}
      </div>

      <div className="py-8 rounded-3xl bg-gradient-to-br from-amber-200 to-yellow-400 border-[5px] border-zinc-950 shadow-[0_7px_0_#111111] text-center">
        <div className="font-display font-black text-4xl sm:text-5xl text-zinc-950">{q.text}</div>
        {lock === 1 && <div className="text-xs font-bold text-rose-700 mt-1">P1 WRONG! WAIT...</div>}
        {lock === 2 && <div className="text-xs font-bold text-rose-700 mt-1">P2 WRONG! WAIT...</div>}
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {q.choices.map((c) => (
          <button
            key={`b-${c}`}
            onPointerDown={() => answer(1, c)}
            disabled={lock === 1}
            className="py-5 rounded-2xl bg-gradient-to-b from-sky-300 to-sky-500 text-zinc-950 font-display font-black text-2xl border-[3px] border-zinc-950 shadow-[0_5px_0_#111111] active:translate-y-0.5 disabled:opacity-40 cursor-pointer"
          >
            {c}
          </button>
        ))}
      </div>
    </div>
  );
};

// ==================== 7. COLOR TAP (STROOP TRAP) ====================
const COLOR_SET = [
  { name: 'RED', cls: 'bg-red-500 text-white', textCls: 'text-red-500' },
  { name: 'BLUE', cls: 'bg-sky-500 text-white', textCls: 'text-sky-500' },
  { name: 'GREEN', cls: 'bg-emerald-500 text-white', textCls: 'text-emerald-500' },
  { name: 'GOLD', cls: 'bg-amber-400 text-zinc-950', textCls: 'text-amber-500' },
];

export const ColorTap2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const WIN = 7;
  const makeTrap = () => {
    const wordIdx = Math.floor(Math.random() * 4);
    let inkIdx = Math.floor(Math.random() * 4);
    if (inkIdx === wordIdx) inkIdx = (inkIdx + 1) % 4;
    return { word: COLOR_SET[wordIdx].name, inkIdx };
  };

  const [trap, setTrap] = useState(makeTrap);
  const [scores, setScores] = useState({ p1: 0, p2: 0 });
  const [lock, setLock] = useState<1 | 2 | null>(null);
  const finishedRef = useRef(false);
  const lockTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (lockTimerRef.current) window.clearTimeout(lockTimerRef.current);
    finishedRef.current = false;
    setTrap(makeTrap());
    setScores({ p1: 0, p2: 0 });
    setLock(null);
    onScoreChange(0, 0, 'Tap the INK Color!');
    return () => {
      if (lockTimerRef.current) window.clearTimeout(lockTimerRef.current);
    };
  }, [roundKey, onScoreChange]);

  const pick = useCallback(
    (p: 1 | 2, idx: number) => {
      if (finishedRef.current || lock === p) return;
      if (idx === trap.inkIdx) {
        audio.playCoin();
        const ns = { p1: scores.p1 + (p === 1 ? 1 : 0), p2: scores.p2 + (p === 2 ? 1 : 0) };
        setScores(ns);
        onScoreChange(ns.p1, ns.p2, `First to ${WIN}`);
        if (ns.p1 >= WIN || ns.p2 >= WIN) {
          finishedRef.current = true;
          audio.playVictory();
          onGameOver(p, `${p === 1 ? 'Blue' : 'Red'} Color Genius!`, ns.p1, ns.p2);
        } else {
          setLock(null);
          setTrap(makeTrap());
        }
      } else {
        audio.playHit();
        setLock(p);
        if (lockTimerRef.current) window.clearTimeout(lockTimerRef.current);
        lockTimerRef.current = window.setTimeout(() => setLock((l) => (l === p ? null : l)), 600);
      }
    },
    [audio, lock, onGameOver, onScoreChange, scores, trap.inkIdx],
  );

  useEffect(() => {
    if (mode !== 'vs_cpu' || finishedRef.current) return;
    const id = window.setTimeout(() => pick(2, trap.inkIdx), 1450 + Math.random() * 1100);
    return () => window.clearTimeout(id);
  }, [mode, trap, pick]);

  return (
    <div className="w-full h-full max-w-md mx-auto flex flex-col justify-between p-2 gap-2.5">
      <div className={`grid grid-cols-2 gap-2.5 ${flipTopPlayer && mode === 'local_2p' ? 'rotate-180' : ''}`}>
        {mode === 'local_2p' ? (
          COLOR_SET.map((c, i) => (
            <button
              key={`r-${c.name}`}
              onPointerDown={() => pick(2, i)}
              disabled={lock === 2}
              className={`py-4 rounded-2xl ${c.cls} font-display font-black text-lg border-[3px] border-zinc-950 shadow-[0_5px_0_#111111] active:translate-y-0.5 disabled:opacity-40 cursor-pointer`}
            >
              {c.name}
            </button>
          ))
        ) : (
          <div className="col-span-2 py-4 rounded-2xl bg-zinc-900 text-white font-display font-bold text-center border-[3px] border-zinc-950">
            CPU READING INK... ({scores.p2}/{WIN})
          </div>
        )}
      </div>

      <div className="py-7 rounded-3xl bg-white border-[5px] border-zinc-950 shadow-[0_7px_0_#111111] text-center">
        <div className="text-xs font-mono font-bold text-zinc-500 uppercase tracking-widest mb-1">
          TAP THE INK COLOR (NOT THE WORD!)
        </div>
        <div className={`font-display font-black text-5xl ${COLOR_SET[trap.inkIdx].textCls}`}>
          {trap.word}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {COLOR_SET.map((c, i) => (
          <button
            key={`b-${c.name}`}
            onPointerDown={() => pick(1, i)}
            disabled={lock === 1}
            className={`py-4 rounded-2xl ${c.cls} font-display font-black text-lg border-[3px] border-zinc-950 shadow-[0_5px_0_#111111] active:translate-y-0.5 disabled:opacity-40 cursor-pointer`}
          >
            {c.name}
          </button>
        ))}
      </div>
    </div>
  );
};

// ==================== 8. ROCK PAPER SCISSORS 2P ====================
const RPS_OPTS = [
  { id: 0, label: 'ROCK', icon: '✊' },
  { id: 1, label: 'PAPER', icon: '✋' },
  { id: 2, label: 'SCISSORS', icon: '✌️' },
];

export const RpsDuel2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const WIN = 5;
  const [p1Pick, setP1Pick] = useState<number | null>(null);
  const [p2Pick, setP2Pick] = useState<number | null>(null);
  const [reveal, setReveal] = useState<string | null>(null);
  const [scores, setScores] = useState({ p1: 0, p2: 0 });
  const finishedRef = useRef(false);
  const nextTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (nextTimerRef.current) window.clearTimeout(nextTimerRef.current);
    finishedRef.current = false;
    setP1Pick(null);
    setP2Pick(null);
    setReveal(null);
    setScores({ p1: 0, p2: 0 });
    onScoreChange(0, 0, 'Pick Secretly!');
    return () => {
      if (nextTimerRef.current) window.clearTimeout(nextTimerRef.current);
    };
  }, [roundKey, onScoreChange]);

  const resolve = useCallback(
    (a: number, b: number) => {
      let msg = 'DRAW!';
      let w: 0 | 1 | 2 = 0;
      if ((a === 0 && b === 2) || (a === 1 && b === 0) || (a === 2 && b === 1)) {
        w = 1;
        msg = 'BLUE SMASHES!';
      } else if (a !== b) {
        w = 2;
        msg = mode === 'vs_cpu' ? 'CPU SMASHES!' : 'RED SMASHES!';
      }
      setReveal(msg);
      if (w === 0) audio.playWoodTap();
      else audio.playCoin();

      const ns = { p1: scores.p1 + (w === 1 ? 1 : 0), p2: scores.p2 + (w === 2 ? 1 : 0) };
      setScores(ns);
      onScoreChange(ns.p1, ns.p2, msg);
      if (nextTimerRef.current) window.clearTimeout(nextTimerRef.current);
      nextTimerRef.current = window.setTimeout(() => {
        if (finishedRef.current) return;
        if (ns.p1 >= WIN || ns.p2 >= WIN) {
          finishedRef.current = true;
          audio.playVictory();
          onGameOver(ns.p1 > ns.p2 ? 1 : 2, `${ns.p1 > ns.p2 ? 'Blue' : 'Red'} Wins RPS!`, ns.p1, ns.p2);
        } else {
          setP1Pick(null);
          setP2Pick(null);
          setReveal(null);
        }
      }, 950);
    },
    [audio, mode, onGameOver, onScoreChange, scores],
  );

  const choose = (player: 1 | 2, id: number) => {
    if (finishedRef.current || reveal) return;
    audio.playUiClick();
    if (player === 1) {
      setP1Pick(id);
      const other = mode === 'vs_cpu' ? Math.floor(Math.random() * 3) : p2Pick;
      if (mode === 'vs_cpu') setP2Pick(other);
      if (other !== null) resolve(id, other);
    } else {
      setP2Pick(id);
      if (p1Pick !== null) resolve(p1Pick, id);
    }
  };

  return (
    <div className="w-full h-full max-w-md mx-auto flex flex-col justify-between p-2 gap-3">
      <div className={`grid grid-cols-3 gap-2.5 ${flipTopPlayer && mode === 'local_2p' ? 'rotate-180' : ''}`}>
        {mode === 'local_2p' ? (
          RPS_OPTS.map((o) => (
            <button
              key={`r-${o.id}`}
              onPointerDown={() => choose(2, o.id)}
              className={`py-4 rounded-2xl border-[3px] border-zinc-950 shadow-[0_5px_0_#111111] font-display font-bold text-2xl cursor-pointer transition-transform active:scale-95 ${
                p2Pick !== null && !reveal ? 'bg-amber-300 text-zinc-950' : 'bg-rose-500 text-white'
              }`}
            >
              {p2Pick !== null && !reveal ? 'LOCKED' : o.icon}
            </button>
          ))
        ) : (
          <div className="col-span-3 py-3.5 rounded-2xl bg-rose-500 text-white font-display font-bold text-center border-[3px] border-zinc-950 shadow-[0_4px_0_#111111]">
            CPU READY ({scores.p2}/{WIN})
          </div>
        )}
      </div>

      <div className="flex-1 rounded-3xl bg-gradient-to-br from-amber-100 to-orange-200 border-[5px] border-zinc-950 shadow-[0_7px_0_#111111] flex flex-col items-center justify-center gap-4 p-4">
        <div className="flex items-center gap-6 text-6xl">
          <span>{reveal && p1Pick !== null ? RPS_OPTS[p1Pick].icon : p1Pick !== null ? '🔒' : '❓'}</span>
          <span className="font-display font-black text-2xl text-zinc-950">VS</span>
          <span>{reveal && p2Pick !== null ? RPS_OPTS[p2Pick].icon : p2Pick !== null ? '🔒' : '❓'}</span>
        </div>
        <div className="px-5 py-2 rounded-xl bg-zinc-950 text-amber-300 font-display font-black text-lg border-2 border-amber-300">
          {reveal ?? 'PICK YOUR MOVE!'}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        {RPS_OPTS.map((o) => (
          <button
            key={`b-${o.id}`}
            onPointerDown={() => choose(1, o.id)}
            className={`py-4 rounded-2xl border-[3px] border-zinc-950 shadow-[0_5px_0_#111111] font-display font-bold text-2xl cursor-pointer transition-transform active:scale-95 ${
              p1Pick !== null && !reveal ? 'bg-amber-300 text-zinc-950' : 'bg-sky-400 text-zinc-950'
            }`}
          >
            {p1Pick !== null && !reveal ? 'LOCKED' : o.icon}
          </button>
        ))}
      </div>
    </div>
  );
};

// ==================== 9. WHACK-A-MOLE 2P (Dedicated Twin Lawns!) ====================
type MoleType = 0 | 1 | 2 | 3; // 0=empty, 1=mole+1, 2=crown+3, 3=bomb-2

export const WhackMole2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const WIN = 15;
  const [p1Holes, setP1Holes] = useState<MoleType[]>(Array(6).fill(0));
  const [p2Holes, setP2Holes] = useState<MoleType[]>(Array(6).fill(0));
  const [scores, setScores] = useState({ p1: 0, p2: 0 });
  const finishedRef = useRef(false);
  const p2HolesRef = useRef<MoleType[]>(Array(6).fill(0));
  p2HolesRef.current = p2Holes;

  const rollBoard = (): MoleType[] => {
    const next: MoleType[] = Array(6).fill(0);
    const cnt = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < cnt; i++) {
      const idx = Math.floor(Math.random() * 6);
      const r = Math.random();
      next[idx] = r < 0.22 ? 3 : r < 0.44 ? 2 : 1;
    }
    return next;
  };

  useEffect(() => {
    finishedRef.current = false;
    setScores({ p1: 0, p2: 0 });
    setP1Holes(rollBoard());
    setP2Holes(rollBoard());
    onScoreChange(0, 0, `First to ${WIN}`);
    const id = window.setInterval(() => {
      if (finishedRef.current) return;
      const b = rollBoard();
      setP1Holes(b);
      setP2Holes([...b]);
    }, 900);
    return () => window.clearInterval(id);
  }, [roundKey, onScoreChange]);

  const bonk = useCallback(
    (who: 1 | 2, idx: number) => {
      if (finishedRef.current) return;
      const curBoard = who === 1 ? p1Holes : p2HolesRef.current;
      const val = curBoard[idx];
      if (!val) return;
      const delta = val === 2 ? 3 : val === 3 ? -2 : 1;
      if (val === 3) audio.playHit();
      else audio.playCoin();

      if (who === 1) setP1Holes((h) => h.map((v, i) => (i === idx ? 0 : v)));
      else setP2Holes((h) => h.map((v, i) => (i === idx ? 0 : v)));

      setScores((prev) => {
        const ns = {
          p1: Math.max(0, prev.p1 + (who === 1 ? delta : 0)),
          p2: Math.max(0, prev.p2 + (who === 2 ? delta : 0)),
        };
        onScoreChange(ns.p1, ns.p2, `First to ${WIN}`);
        if (ns.p1 >= WIN || ns.p2 >= WIN) {
          finishedRef.current = true;
          audio.playVictory();
          onGameOver(who, `${who === 1 ? 'Blue' : mode === 'vs_cpu' ? 'CPU' : 'Red'} Bonk Champion!`, ns.p1, ns.p2);
        }
        return ns;
      });
    },
    [audio, mode, onGameOver, onScoreChange, p1Holes],
  );

  // Stable CPU timer (doesn't reset on player clicks!)
  useEffect(() => {
    if (mode !== 'vs_cpu') return;
    const id = window.setInterval(() => {
      if (finishedRef.current) return;
      const b = p2HolesRef.current;
      const gold = b.indexOf(2);
      const norm = b.indexOf(1);
      const target = gold >= 0 ? gold : norm;
      if (target >= 0 && Math.random() < 0.72) bonk(2, target);
    }, 980);
    return () => window.clearInterval(id);
  }, [mode, roundKey, bonk]);

  const renderLawn = (who: 1 | 2, board: MoleType[], flipped: boolean) => (
    <div
      className={`w-full flex-1 rounded-3xl border-[4px] border-zinc-950 shadow-[0_6px_0_#111111] p-2.5 flex flex-col gap-1.5 ${
        who === 1 ? 'bg-gradient-to-b from-sky-400 to-emerald-500' : 'bg-gradient-to-b from-rose-400 to-emerald-600'
      } ${flipped ? 'rotate-180' : ''}`}
    >
      <div className="flex items-center justify-between px-2 text-xs font-display font-bold text-white drop-shadow">
        <span>{who === 1 ? 'P1 BLUE LAWN' : mode === 'vs_cpu' ? 'CPU LAWN' : 'P2 RED LAWN'}</span>
        <span>{who === 1 ? scores.p1 : scores.p2}/{WIN}</span>
      </div>
      <div className="flex-1 grid grid-cols-3 grid-rows-2 gap-2.5">
        {board.map((v, idx) => (
          <button
            key={idx}
            onPointerDown={() => {
              if (who === 2 && mode === 'vs_cpu') return;
              bonk(who, idx);
            }}
            className="rounded-2xl bg-amber-950 border-[3.5px] border-zinc-950 shadow-inner flex items-center justify-center text-3xl sm:text-4xl cursor-pointer active:scale-90 transition-transform"
          >
            {v === 1 ? '🐹' : v === 2 ? '👑' : v === 3 ? '💣' : ''}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="w-full h-full max-w-md mx-auto flex flex-col justify-between gap-2.5 p-2">
      {renderLawn(2, p2Holes, flipTopPlayer && mode === 'local_2p')}
      <div className="text-center text-[11px] font-mono font-bold text-amber-200 tracking-wide">
        🐹 +1 · 👑 +3 · AVOID 💣 (−2)
      </div>
      {renderLawn(1, p1Holes, false)}
    </div>
  );
};

// ==================== 10. SIMON ECHO 2P (Clean Timeout Management!) ====================
const PAD_COLS = [
  'bg-emerald-400',
  'bg-rose-500',
  'bg-amber-300',
  'bg-sky-400',
];

export const SimonEcho2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
}) => {
  const [seq, setSeq] = useState<number[]>([]);
  const [inputIdx, setInputIdx] = useState(0);
  const [lit, setLit] = useState<number | null>(null);
  const [turn, setTurn] = useState<1 | 2>(1);
  const [showing, setShowing] = useState(true);
  const [scores, setScores] = useState({ p1: 0, p2: 0 });
  const finishedRef = useRef(false);
  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  }, []);

  const playSeq = useCallback(
    (s: number[]) => {
      clearTimers();
      setShowing(true);
      s.forEach((pad, i) => {
        const t1 = window.setTimeout(() => {
          setLit(pad);
          audio.playUiClick();
          const t2 = window.setTimeout(() => setLit(null), 260);
          timersRef.current.push(t2);
        }, 420 + i * 500);
        timersRef.current.push(t1);
      });
      const tEnd = window.setTimeout(() => setShowing(false), 420 + s.length * 500 + 200);
      timersRef.current.push(tEnd);
    },
    [audio, clearTimers],
  );

  useEffect(() => {
    clearTimers();
    finishedRef.current = false;
    const start = [Math.floor(Math.random() * 4)];
    setSeq(start);
    setInputIdx(0);
    setTurn(1);
    setScores({ p1: 0, p2: 0 });
    onScoreChange(0, 0, 'Watch Pattern!');
    playSeq(start);
    return clearTimers;
  }, [roundKey, onScoreChange, playSeq, clearTimers]);

  const tapPad = useCallback(
    (pad: number) => {
      if (finishedRef.current || showing) return;
      setLit(pad);
      const tFlash = window.setTimeout(() => setLit(null), 150);
      timersRef.current.push(tFlash);

      if (pad === seq[inputIdx]) {
        audio.playCoin();
        if (inputIdx + 1 >= seq.length) {
          const ns = {
            p1: turn === 1 ? scores.p1 + 1 : scores.p1,
            p2: turn === 2 ? scores.p2 + 1 : scores.p2,
          };
          setScores(ns);
          const nextTurn: 1 | 2 = turn === 1 ? 2 : 1;
          const nextSeq = [...seq, Math.floor(Math.random() * 4)];
          setSeq(nextSeq);
          setInputIdx(0);
          setTurn(nextTurn);
          onScoreChange(ns.p1, ns.p2, `Round ${nextSeq.length}`);
          playSeq(nextSeq);
        } else {
          setInputIdx((i) => i + 1);
        }
      } else {
        clearTimers();
        finishedRef.current = true;
        audio.playHit();
        const winner: 1 | 2 = turn === 1 ? 2 : 1;
        onGameOver(
          winner,
          `${turn === 1 ? 'Blue' : mode === 'vs_cpu' ? 'CPU' : 'Red'} Missed! ${winner === 1 ? 'Blue' : 'Red'} Wins!`,
          scores.p1,
          scores.p2,
        );
      }
    },
    [audio, clearTimers, inputIdx, mode, onGameOver, onScoreChange, playSeq, scores, seq, showing, turn],
  );

  useEffect(() => {
    if (finishedRef.current || showing || mode !== 'vs_cpu' || turn !== 2) return;
    const id = window.setTimeout(() => {
      const mistake = seq.length >= 5 && Math.random() < 0.22;
      tapPad(mistake ? (seq[inputIdx] + 1) % 4 : seq[inputIdx]);
    }, 420);
    return () => window.clearTimeout(id);
  }, [mode, showing, turn, inputIdx, seq, tapPad]);

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel={showing ? 'WATCH PATTERN!' : turn === 2 ? 'CPU REPEATING...' : 'CPU WAITING'}
      topControls={
        <div className={`w-full text-center px-3 py-1.5 rounded-xl border-2 border-zinc-950 font-display font-bold text-xs ${showing ? 'bg-amber-300 text-zinc-950' : turn === 2 ? 'bg-[#FF3B30] text-white' : 'bg-slate-800 text-slate-400'}`}>
          {showing ? '👀 WATCH PATTERN!' : turn === 2 ? `RED REPEAT (${inputIdx}/${seq.length})` : 'RED · WAIT FOR BLUE'}
        </div>
      }
      bottomControls={
        <div className={`w-full text-center px-3 py-1.5 rounded-xl border-2 border-zinc-950 font-display font-bold text-xs ${showing ? 'bg-amber-300 text-zinc-950' : turn === 1 ? 'bg-[#29B6F6] text-zinc-950' : 'bg-slate-800 text-slate-400'}`}>
          {showing ? '👀 WATCH PATTERN!' : turn === 1 ? `BLUE REPEAT (${inputIdx}/${seq.length})` : 'BLUE · WAIT FOR RED'}
        </div>
      }
      centerContent={
        <div className="w-full h-full flex items-center justify-center">
          <div className="aspect-square max-h-full max-w-full w-[min(100%,390px)] rounded-[32px] bg-zinc-900 border-[4px] border-zinc-950 shadow-[0_6px_0_#111111] p-3.5 grid grid-cols-2 gap-3.5">
            {PAD_COLS.map((cls, i) => (
              <button
                key={i}
                onPointerDown={() => {
                  if (mode === 'vs_cpu' && turn === 2) return;
                  tapPad(i);
                }}
                className={`rounded-3xl border-[4px] border-zinc-950 transition-all cursor-pointer ${cls} ${
                  lit === i
                    ? 'brightness-125 scale-105 shadow-[0_0_28px_rgba(255,255,255,0.9)]'
                    : 'opacity-80 shadow-[0_5px_0_#111111]'
                }`}
              />
            ))}
          </div>
        </div>
      }
    />
  );
};
