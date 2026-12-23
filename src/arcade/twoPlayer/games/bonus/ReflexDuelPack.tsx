import React, { useCallback, useEffect, useRef, useState } from 'react';
import { TwoPlayerGameProps } from '../../TwoPlayerProps';
import { SplitPhoneFrame } from '../../components/SplitPhoneFrame';
import { FourCornerFrame } from '../../components/FourCornerFrame';

const P_SHORT = ['P1 Blue', 'P2 Red', 'P3 Green', 'P4 Yellow'];

function buildFfaPlacements(scores4: number[], pc: number) {
  const indices = Array.from({ length: pc }, (_, i) => i).sort((a, b) => scores4[b] - scores4[a]);
  return indices.map((pIdx, rank) => ({
    playerIndex: pIdx,
    placement: (rank + 1) as 1 | 2 | 3 | 4,
    score: scores4[pIdx],
  }));
}

// ==================== 5. QUICK DRAW (REACTION DUEL) ====================
export const ReactionDuel2P: React.FC<TwoPlayerGameProps> = ({
  mode,
  playerCount = 2,
  teamMode = false,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
  onMultiScoreChange,
  onMultiGameOver,
}) => {
  const WIN = 5;
  const isMulti = playerCount > 2;
  const isTeam2v2 = playerCount === 4 && teamMode;
  const [phase, setPhase] = useState<'wait' | 'draw' | 'result'>('wait');
  const [banner, setBanner] = useState('WAIT FOR GREEN...');
  const [scores, setScores] = useState({ p1: 0, p2: 0 });
  const [scores4, setScores4] = useState<[number, number, number, number]>([0, 0, 0, 0]);
  const finishedRef = useRef(false);
  const scoresRef = useRef({ p1: 0, p2: 0 });
  const scores4Ref = useRef<[number, number, number, number]>([0, 0, 0, 0]);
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
    scores4Ref.current = [0, 0, 0, 0];
    setScores({ p1: 0, p2: 0 });
    setScores4([0, 0, 0, 0]);
    onScoreChange(0, 0, `First to ${WIN}`);
    onMultiScoreChange?.([0, 0, 0, 0], `First to ${WIN}`);
    scheduleNext();
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [roundKey, onScoreChange, onMultiScoreChange, scheduleNext]);

  const awardByIdx = useCallback(
    (winnerIdx: number, msg: string, isFoul = false) => {
      if (finishedRef.current || phaseRef.current === 'result') return;
      if (timerRef.current) window.clearTimeout(timerRef.current);
      setPhase('result');
      setBanner(msg);

      if (isMulti && !isTeam2v2) {
        const next4: [number, number, number, number] = [...scores4Ref.current];
        if (isFoul) {
          // Foul subtracts 1 from the offender (min 0) instead of guessing one winner
          next4[winnerIdx] = Math.max(0, next4[winnerIdx] - 1);
        } else {
          next4[winnerIdx] += 1;
        }
        scores4Ref.current = next4;
        setScores4(next4);
        onMultiScoreChange?.([...next4], `First to ${WIN}`);
        if (next4[winnerIdx] >= WIN) {
          finishedRef.current = true;
          audio.playVictory();
          onMultiGameOver?.(buildFfaPlacements(next4, playerCount), `${P_SHORT[winnerIdx]} Fastest Draw!`);
          return;
        }
        timerRef.current = window.setTimeout(scheduleNext, 1150);
        return;
      }

      const isBlueWin = isTeam2v2
        ? winnerIdx === 0 || winnerIdx === 2
        : winnerIdx === 0;
      const ns = {
        p1: scoresRef.current.p1 + (isBlueWin ? 1 : 0),
        p2: scoresRef.current.p2 + (!isBlueWin ? 1 : 0),
      };
      scoresRef.current = ns;
      setScores(ns);
      onScoreChange(ns.p1, ns.p2, `First to ${WIN}`);
      if (ns.p1 >= WIN || ns.p2 >= WIN) {
        finishedRef.current = true;
        audio.playVictory();
        const winSide: 1 | 2 = ns.p1 >= WIN ? 1 : 2;
        const winMsg = isTeam2v2
          ? `${winSide === 1 ? 'Team Blue (P1+P3)' : 'Team Red (P2+P4)'} Fastest Draw!`
          : winSide === 1
            ? 'Blue Fastest Draw!'
            : 'Red Fastest Draw!';
        onGameOver(winSide, winMsg, ns.p1, ns.p2);
      } else {
        timerRef.current = window.setTimeout(scheduleNext, 1150);
      }
    },
    [audio, isMulti, isTeam2v2, onGameOver, onMultiGameOver, onMultiScoreChange, onScoreChange, playerCount, scheduleNext],
  );

  useEffect(() => {
    if (mode !== 'vs_cpu' || isMulti || phase !== 'draw') return;
    const id = window.setTimeout(() => {
      if (phaseRef.current === 'draw') {
        audio.playSlap();
        awardByIdx(1, `CPU DRAW! (${Math.round(performance.now() - drawAtRef.current)}ms)`);
      }
    }, 340 + Math.random() * 250);
    return () => window.clearTimeout(id);
  }, [mode, isMulti, phase, audio, awardByIdx]);

  const tapIdx = (pIdx: 0 | 1 | 2 | 3) => {
    if (finishedRef.current || phaseRef.current === 'result') return;
    if (phaseRef.current === 'wait') {
      audio.playHit();
      if (isMulti && !isTeam2v2) {
        awardByIdx(pIdx, `${P_SHORT[pIdx]} TOO EARLY! -1`, true);
      } else if (isTeam2v2) {
        const opp = pIdx === 0 || pIdx === 2 ? 1 : 0;
        awardByIdx(opp, `${P_SHORT[pIdx]} FOUL! ${opp === 0 ? 'BLUE' : 'RED'} +1`);
      } else {
        awardByIdx(pIdx === 0 ? 1 : 0, `${pIdx === 0 ? 'BLUE' : 'RED'} TOO EARLY! FOUL!`);
      }
    } else if (phaseRef.current === 'draw') {
      const ms = Math.round(performance.now() - drawAtRef.current);
      audio.playSlap();
      const label = isTeam2v2
        ? `${pIdx === 0 || pIdx === 2 ? 'BLUE' : 'RED'} (${P_SHORT[pIdx]})! ${ms}ms`
        : `${P_SHORT[pIdx]}! ${ms}ms`;
      awardByIdx(pIdx, label);
    }
  };

  if (isMulti && (playerCount === 3 || playerCount === 4)) {
    const padCls = [
      'bg-gradient-to-t from-blue-600 to-sky-400 text-zinc-950',
      'bg-gradient-to-b from-rose-500 to-red-600 text-white',
      'bg-gradient-to-t from-emerald-600 to-emerald-400 text-zinc-950',
      'bg-gradient-to-b from-amber-300 to-amber-500 text-zinc-950',
    ];
    const makePad = (idx: 0 | 1 | 2 | 3) => (
      <button
        type="button"
        onPointerDown={(e) => {
          e.preventDefault();
          tapIdx(idx);
        }}
        className={`w-full min-h-[76px] sm:min-h-[96px] rounded-2xl border-[3.5px] border-zinc-950 shadow-[0_4px_0_#111] active:scale-95 transition-transform font-display font-black text-lg sm:text-xl cursor-pointer flex flex-col items-center justify-center ${padCls[idx]}`}
      >
        <span>TAP!</span>
        <span className="text-[11px] font-mono opacity-90">
          {isTeam2v2 ? `${idx === 0 || idx === 2 ? scores.p1 : scores.p2}/${WIN}` : `${scores4[idx]}/${WIN}`}
        </span>
      </button>
    );
    return (
      <FourCornerFrame
        playerCount={playerCount}
        teamMode={isTeam2v2}
        flipTopPlayer={flipTopPlayer}
        controls={[makePad(0), makePad(1), makePad(2), makePad(3)]}
        centerContent={
          <div
            className={`w-full max-w-md py-6 px-5 rounded-3xl border-[5px] border-zinc-950 shadow-[0_7px_0_#111] text-center transition-colors flex flex-col items-center gap-3 ${
              phase === 'draw' ? 'bg-emerald-400 scale-[1.03]' : phase === 'result' ? 'bg-amber-300' : 'bg-rose-100'
            }`}
          >
            {flipTopPlayer && (
              <>
                <div className="rotate-180 font-display font-black text-xl sm:text-3xl text-zinc-950 tracking-wide">
                  {phase === 'draw' ? '⚡ DRAW!! ⚡' : banner}
                </div>
                <div className="w-3/4 h-0.5 bg-zinc-950/20 rounded-full" />
              </>
            )}
            <div className="font-display font-black text-xl sm:text-3xl text-zinc-950 tracking-wide">
              {phase === 'draw' ? '⚡ DRAW!! ⚡' : banner}
            </div>
          </div>
        }
      />
    );
  }

  return (
    <div className="w-full h-full max-w-md mx-auto flex flex-col justify-between gap-2.5 p-2 select-none">
      <button
        onPointerDown={() => mode === 'local_2p' && tapIdx(1)}
        disabled={mode === 'vs_cpu'}
        className={`flex-1 rounded-3xl border-[4px] border-zinc-950 shadow-[0_6px_0_#111111] bg-gradient-to-b from-rose-400 to-red-600 text-white font-display font-black text-2xl active:scale-95 transition-transform cursor-pointer ${
          flipTopPlayer && mode === 'local_2p' ? 'rotate-180' : ''
        }`}
      >
        {mode === 'vs_cpu' ? `CPU · ${scores.p2}/${WIN}` : `P2 RED · TAP! (${scores.p2}/${WIN})`}
      </button>

      <div
        className={`py-5 px-4 rounded-3xl border-[5px] border-zinc-950 shadow-[0_7px_0_#111111] text-center transition-colors flex flex-col items-center gap-2.5 ${
          phase === 'draw'
            ? 'bg-emerald-400 scale-[1.03]'
            : phase === 'result'
            ? 'bg-amber-300'
            : 'bg-rose-100'
        }`}
      >
        {flipTopPlayer && mode === 'local_2p' && (
          <>
            <div className="rotate-180 font-display font-black text-2xl sm:text-3xl text-zinc-950 tracking-wide">
              {phase === 'draw' ? '⚡ DRAW!! ⚡' : banner}
            </div>
            <div className="w-3/4 h-0.5 bg-zinc-950/20 rounded-full" />
          </>
        )}
        <div className="font-display font-black text-2xl sm:text-3xl text-zinc-950 tracking-wide">
          {phase === 'draw' ? '⚡ DRAW!! ⚡' : banner}
        </div>
      </div>

      <button
        onPointerDown={() => tapIdx(0)}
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
  playerCount = 2,
  teamMode = false,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
  onMultiScoreChange,
  onMultiGameOver,
}) => {
  const WIN = 7;
  const isMulti = playerCount > 2;
  const isTeam2v2 = playerCount === 4 && teamMode;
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
  const [scores4, setScores4] = useState<[number, number, number, number]>([0, 0, 0, 0]);
  const [locked, setLocked] = useState<boolean[]>([false, false, false, false]);
  const finishedRef = useRef(false);
  const scoresRef = useRef({ p1: 0, p2: 0 });
  const scores4Ref = useRef<[number, number, number, number]>([0, 0, 0, 0]);
  const timersRef = useRef<(number | null)[]>([null, null, null, null]);

  useEffect(() => {
    timersRef.current.forEach((t) => t && window.clearTimeout(t));
    timersRef.current = [null, null, null, null];
    finishedRef.current = false;
    scoresRef.current = { p1: 0, p2: 0 };
    scores4Ref.current = [0, 0, 0, 0];
    setQ(makeQ());
    setScores({ p1: 0, p2: 0 });
    setScores4([0, 0, 0, 0]);
    setLocked([false, false, false, false]);
    onScoreChange(0, 0, `First to ${WIN}`);
    onMultiScoreChange?.([0, 0, 0, 0], `First to ${WIN}`);
    return () => {
      timersRef.current.forEach((t) => t && window.clearTimeout(t));
    };
  }, [roundKey, onScoreChange, onMultiScoreChange]);

  const answerIdx = useCallback(
    (pIdx: 0 | 1 | 2 | 3, val: number) => {
      if (finishedRef.current || locked[pIdx]) return;
      if (val === q.ans) {
        audio.playCoin();
        if (isMulti && !isTeam2v2) {
          const next4: [number, number, number, number] = [...scores4Ref.current];
          next4[pIdx] += 1;
          scores4Ref.current = next4;
          setScores4(next4);
          onMultiScoreChange?.([...next4], `First to ${WIN}`);
          if (next4[pIdx] >= WIN) {
            finishedRef.current = true;
            audio.playVictory();
            onMultiGameOver?.(buildFfaPlacements(next4, playerCount), `${P_SHORT[pIdx]} Math Champion!`);
          } else {
            setLocked([false, false, false, false]);
            setQ(makeQ());
          }
          return;
        }
        const isBlue = isTeam2v2 ? pIdx === 0 || pIdx === 2 : pIdx === 0;
        const ns = {
          p1: scoresRef.current.p1 + (isBlue ? 1 : 0),
          p2: scoresRef.current.p2 + (!isBlue ? 1 : 0),
        };
        scoresRef.current = ns;
        setScores(ns);
        onScoreChange(ns.p1, ns.p2, `First to ${WIN}`);
        if (ns.p1 >= WIN || ns.p2 >= WIN) {
          finishedRef.current = true;
          audio.playVictory();
          const winSide: 1 | 2 = ns.p1 >= WIN ? 1 : 2;
          onGameOver(
            winSide,
            isTeam2v2
              ? `${winSide === 1 ? 'Team Blue (P1+P3)' : 'Team Red (P2+P4)'} Math Champions!`
              : `${winSide === 1 ? 'Blue' : 'Red'} Math Champion!`,
            ns.p1,
            ns.p2,
          );
        } else {
          setLocked([false, false, false, false]);
          setQ(makeQ());
        }
      } else {
        audio.playHit();
        setLocked((prev) => {
          const next = [...prev];
          next[pIdx] = true;
          return next;
        });
        if (timersRef.current[pIdx]) window.clearTimeout(timersRef.current[pIdx]!);
        timersRef.current[pIdx] = window.setTimeout(() => {
          setLocked((prev) => {
            const next = [...prev];
            next[pIdx] = false;
            return next;
          });
        }, 650);
      }
    },
    [audio, isMulti, isTeam2v2, locked, onGameOver, onMultiGameOver, onMultiScoreChange, onScoreChange, playerCount, q.ans],
  );

  useEffect(() => {
    if (mode !== 'vs_cpu' || isMulti || finishedRef.current) return;
    const id = window.setTimeout(() => {
      const smart = Math.random() < 0.8;
      const pick = smart ? q.ans : q.choices[Math.floor(Math.random() * q.choices.length)];
      answerIdx(1, pick);
    }, 1850 + Math.random() * 1400);
    return () => window.clearTimeout(id);
  }, [mode, isMulti, q, answerIdx]);

  if (isMulti && (playerCount === 3 || playerCount === 4)) {
    const btnCls = [
      'bg-gradient-to-b from-sky-300 to-sky-500 text-zinc-950',
      'bg-gradient-to-b from-rose-400 to-red-600 text-white',
      'bg-gradient-to-b from-emerald-300 to-emerald-500 text-zinc-950',
      'bg-gradient-to-b from-amber-300 to-amber-500 text-zinc-950',
    ];
    const pad = (idx: 0 | 1 | 2 | 3) => (
      <div className="grid grid-cols-2 gap-1.5 w-full">
        {q.choices.map((c) => (
          <button
            key={`${idx}-${c}`}
            type="button"
            disabled={locked[idx]}
            onPointerDown={(e) => {
              e.preventDefault();
              answerIdx(idx, c);
            }}
            className={`py-2.5 sm:py-3.5 rounded-xl ${btnCls[idx]} font-display font-black text-lg sm:text-xl border-[2.5px] border-zinc-950 shadow-[0_3px_0_#111] active:translate-y-0.5 disabled:opacity-40 cursor-pointer`}
          >
            {c}
          </button>
        ))}
      </div>
    );
    return (
      <FourCornerFrame
        playerCount={playerCount}
        teamMode={isTeam2v2}
        flipTopPlayer={flipTopPlayer}
        controls={[pad(0), pad(1), pad(2), pad(3)]}
        centerContent={
          <div className="w-full max-w-md py-4 px-4 rounded-3xl bg-gradient-to-br from-amber-200 to-yellow-400 border-[5px] border-zinc-950 shadow-[0_7px_0_#111] text-center flex flex-col items-center gap-2">
            {flipTopPlayer && (
              <>
                <div className="rotate-180 font-display font-black text-3xl sm:text-4xl text-zinc-950">{q.text}</div>
                <div className="w-3/4 h-0.5 bg-zinc-950/20 rounded-full" />
              </>
            )}
            <div className="font-display font-black text-3xl sm:text-4xl text-zinc-950">{q.text}</div>
          </div>
        }
      />
    );
  }

  return (
    <div className="w-full h-full max-w-md mx-auto flex flex-col justify-between p-2 gap-2.5">
      <div className={`grid grid-cols-2 gap-2.5 ${flipTopPlayer && mode === 'local_2p' ? 'rotate-180' : ''}`}>
        {mode === 'local_2p' ? (
          q.choices.map((c) => (
            <button
              key={`r-${c}`}
              onPointerDown={() => answerIdx(1, c)}
              disabled={locked[1]}
              className="py-5 rounded-2xl bg-gradient-to-b from-rose-400 to-red-600 text-white font-display font-black text-2xl border-[3px] border-zinc-950 shadow-[0_5px_0_#111111] active:translate-y-0.5 disabled:opacity-40 cursor-pointer"
            >
              {c}
            </button>
          ))
        ) : (
          <div className="col-span-2 py-4 rounded-2xl bg-rose-500 text-white font-display font-bold text-center border-[3px] border-zinc-950 shadow-[0_4px_0_#111111]">
            {locked[1] ? 'CPU MISSED! COOLDOWN...' : `CPU THINKING... (${scores.p2}/${WIN})`}
          </div>
        )}
      </div>

      <div className="py-5 px-4 rounded-3xl bg-gradient-to-br from-amber-200 to-yellow-400 border-[5px] border-zinc-950 shadow-[0_7px_0_#111111] text-center flex flex-col items-center gap-2">
        {flipTopPlayer && mode === 'local_2p' && (
          <>
            <div className="rotate-180 flex flex-col items-center">
              <div className="font-display font-black text-3xl sm:text-5xl text-zinc-950">{q.text}</div>
              {locked[1] && <div className="text-xs font-bold text-rose-700 mt-0.5">P2 WRONG! WAIT...</div>}
            </div>
            <div className="w-3/4 h-0.5 bg-zinc-950/20 rounded-full" />
          </>
        )}
        <div className="font-display font-black text-3xl sm:text-5xl text-zinc-950">{q.text}</div>
        {locked[0] && <div className="text-xs font-bold text-rose-700 mt-0.5">P1 WRONG! WAIT...</div>}
        {!(flipTopPlayer && mode === 'local_2p') && locked[1] && (
          <div className="text-xs font-bold text-rose-700 mt-0.5">P2 WRONG! WAIT...</div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {q.choices.map((c) => (
          <button
            key={`b-${c}`}
            onPointerDown={() => answerIdx(0, c)}
            disabled={locked[0]}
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
  playerCount = 2,
  teamMode = false,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
  onMultiScoreChange,
  onMultiGameOver,
}) => {
  const WIN = 7;
  const isMulti = playerCount > 2;
  const isTeam2v2 = playerCount === 4 && teamMode;
  const makeTrap = () => {
    const wordIdx = Math.floor(Math.random() * 4);
    let inkIdx = Math.floor(Math.random() * 4);
    if (inkIdx === wordIdx) inkIdx = (inkIdx + 1) % 4;
    return { word: COLOR_SET[wordIdx].name, inkIdx };
  };

  const [trap, setTrap] = useState(makeTrap);
  const [scores, setScores] = useState({ p1: 0, p2: 0 });
  const [scores4, setScores4] = useState<[number, number, number, number]>([0, 0, 0, 0]);
  const [locked, setLocked] = useState<boolean[]>([false, false, false, false]);
  const finishedRef = useRef(false);
  const scoresRef = useRef({ p1: 0, p2: 0 });
  const scores4Ref = useRef<[number, number, number, number]>([0, 0, 0, 0]);
  const timersRef = useRef<(number | null)[]>([null, null, null, null]);

  useEffect(() => {
    timersRef.current.forEach((t) => t && window.clearTimeout(t));
    timersRef.current = [null, null, null, null];
    finishedRef.current = false;
    scoresRef.current = { p1: 0, p2: 0 };
    scores4Ref.current = [0, 0, 0, 0];
    setTrap(makeTrap());
    setScores({ p1: 0, p2: 0 });
    setScores4([0, 0, 0, 0]);
    setLocked([false, false, false, false]);
    onScoreChange(0, 0, 'Tap the INK Color!');
    onMultiScoreChange?.([0, 0, 0, 0], 'Tap the INK Color!');
    return () => {
      timersRef.current.forEach((t) => t && window.clearTimeout(t));
    };
  }, [roundKey, onScoreChange, onMultiScoreChange]);

  const pickIdx = useCallback(
    (pIdx: 0 | 1 | 2 | 3, idx: number) => {
      if (finishedRef.current || locked[pIdx]) return;
      if (idx === trap.inkIdx) {
        audio.playCoin();
        if (isMulti && !isTeam2v2) {
          const next4: [number, number, number, number] = [...scores4Ref.current];
          next4[pIdx] += 1;
          scores4Ref.current = next4;
          setScores4(next4);
          onMultiScoreChange?.([...next4], `First to ${WIN}`);
          if (next4[pIdx] >= WIN) {
            finishedRef.current = true;
            audio.playVictory();
            onMultiGameOver?.(buildFfaPlacements(next4, playerCount), `${P_SHORT[pIdx]} Color Genius!`);
          } else {
            setLocked([false, false, false, false]);
            setTrap(makeTrap());
          }
          return;
        }
        const isBlue = isTeam2v2 ? pIdx === 0 || pIdx === 2 : pIdx === 0;
        const ns = {
          p1: scoresRef.current.p1 + (isBlue ? 1 : 0),
          p2: scoresRef.current.p2 + (!isBlue ? 1 : 0),
        };
        scoresRef.current = ns;
        setScores(ns);
        onScoreChange(ns.p1, ns.p2, `First to ${WIN}`);
        if (ns.p1 >= WIN || ns.p2 >= WIN) {
          finishedRef.current = true;
          audio.playVictory();
          const winSide: 1 | 2 = ns.p1 >= WIN ? 1 : 2;
          onGameOver(
            winSide,
            isTeam2v2
              ? `${winSide === 1 ? 'Team Blue (P1+P3)' : 'Team Red (P2+P4)'} Color Geniuses!`
              : `${winSide === 1 ? 'Blue' : 'Red'} Color Genius!`,
            ns.p1,
            ns.p2,
          );
        } else {
          setLocked([false, false, false, false]);
          setTrap(makeTrap());
        }
      } else {
        audio.playHit();
        setLocked((prev) => {
          const next = [...prev];
          next[pIdx] = true;
          return next;
        });
        if (timersRef.current[pIdx]) window.clearTimeout(timersRef.current[pIdx]!);
        timersRef.current[pIdx] = window.setTimeout(() => {
          setLocked((prev) => {
            const next = [...prev];
            next[pIdx] = false;
            return next;
          });
        }, 600);
      }
    },
    [audio, isMulti, isTeam2v2, locked, onGameOver, onMultiGameOver, onMultiScoreChange, onScoreChange, playerCount, trap.inkIdx],
  );

  useEffect(() => {
    if (mode !== 'vs_cpu' || isMulti || finishedRef.current) return;
    const id = window.setTimeout(() => pickIdx(1, trap.inkIdx), 1450 + Math.random() * 1100);
    return () => window.clearTimeout(id);
  }, [mode, isMulti, trap, pickIdx]);

  if (isMulti && (playerCount === 3 || playerCount === 4)) {
    const pad = (idx: 0 | 1 | 2 | 3) => (
      <div className="grid grid-cols-2 gap-1.5 w-full">
        {COLOR_SET.map((c, i) => (
          <button
            key={`${idx}-${c.name}`}
            type="button"
            disabled={locked[idx]}
            onPointerDown={(e) => {
              e.preventDefault();
              pickIdx(idx, i);
            }}
            className={`py-2.5 sm:py-3 rounded-xl ${c.cls} font-display font-black text-xs sm:text-sm border-[2.5px] border-zinc-950 shadow-[0_3px_0_#111] active:translate-y-0.5 disabled:opacity-40 cursor-pointer`}
          >
            {c.name}
          </button>
        ))}
      </div>
    );
    return (
      <FourCornerFrame
        playerCount={playerCount}
        teamMode={isTeam2v2}
        flipTopPlayer={flipTopPlayer}
        controls={[pad(0), pad(1), pad(2), pad(3)]}
        centerContent={
          <div className="w-full max-w-md py-4 px-4 rounded-3xl bg-white border-[5px] border-zinc-950 shadow-[0_7px_0_#111] text-center flex flex-col items-center gap-2">
            {flipTopPlayer && (
              <>
                <div className="rotate-180 flex flex-col items-center">
                  <div className="text-[10px] font-mono font-bold text-zinc-500 uppercase tracking-widest mb-0.5">
                    TAP THE INK COLOR (NOT WORD!)
                  </div>
                  <div className={`font-display font-black text-4xl sm:text-5xl ${COLOR_SET[trap.inkIdx].textCls}`}>
                    {trap.word}
                  </div>
                </div>
                <div className="w-3/4 h-0.5 bg-zinc-950/15 rounded-full" />
              </>
            )}
            <div className="text-[10px] font-mono font-bold text-zinc-500 uppercase tracking-widest mb-0.5">
              TAP THE INK COLOR (NOT WORD!)
            </div>
            <div className={`font-display font-black text-4xl sm:text-5xl ${COLOR_SET[trap.inkIdx].textCls}`}>
              {trap.word}
            </div>
          </div>
        }
      />
    );
  }

  return (
    <div className="w-full h-full max-w-md mx-auto flex flex-col justify-between p-2 gap-2.5">
      <div className={`grid grid-cols-2 gap-2.5 ${flipTopPlayer && mode === 'local_2p' ? 'rotate-180' : ''}`}>
        {mode === 'local_2p' ? (
          COLOR_SET.map((c, i) => (
            <button
              key={`r-${c.name}`}
              onPointerDown={() => pickIdx(1, i)}
              disabled={locked[1]}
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

      <div className="py-4 px-3 rounded-3xl bg-white border-[5px] border-zinc-950 shadow-[0_7px_0_#111111] text-center flex flex-col items-center gap-2">
        {flipTopPlayer && mode === 'local_2p' && (
          <>
            <div className="rotate-180 flex flex-col items-center">
              <div className="text-[10px] font-mono font-bold text-zinc-500 uppercase tracking-widest mb-0.5">
                TAP THE INK COLOR (NOT WORD!)
              </div>
              <div className={`font-display font-black text-4xl ${COLOR_SET[trap.inkIdx].textCls}`}>
                {trap.word}
              </div>
            </div>
            <div className="w-3/4 h-0.5 bg-zinc-950/15 rounded-full" />
          </>
        )}
        <div className="text-[10px] font-mono font-bold text-zinc-500 uppercase tracking-widest mb-0.5">
          TAP THE INK COLOR (NOT WORD!)
        </div>
        <div className={`font-display font-black text-4xl ${COLOR_SET[trap.inkIdx].textCls}`}>
          {trap.word}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {COLOR_SET.map((c, i) => (
          <button
            key={`b-${c.name}`}
            onPointerDown={() => pickIdx(0, i)}
            disabled={locked[0]}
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

      <div className="flex-1 rounded-3xl bg-gradient-to-br from-amber-100 to-orange-200 border-[5px] border-zinc-950 shadow-[0_7px_0_#111111] flex flex-col items-center justify-center gap-3 p-4">
        {flipTopPlayer && mode === 'local_2p' && (
          <div className="rotate-180 px-5 py-1.5 rounded-xl bg-zinc-950 text-amber-300 font-display font-black text-base border-2 border-amber-300">
            {reveal ?? 'PICK YOUR MOVE!'}
          </div>
        )}
        <div className="flex items-center gap-6 text-6xl">
          <span>{reveal && p1Pick !== null ? RPS_OPTS[p1Pick].icon : p1Pick !== null ? '🔒' : '❓'}</span>
          <span className="font-display font-black text-2xl text-zinc-950">VS</span>
          <span className={flipTopPlayer && mode === 'local_2p' ? 'rotate-180 inline-block' : ''}>
            {reveal && p2Pick !== null ? RPS_OPTS[p2Pick].icon : p2Pick !== null ? '🔒' : '❓'}
          </span>
        </div>
        <div className="px-5 py-1.5 rounded-xl bg-zinc-950 text-amber-300 font-display font-black text-base border-2 border-amber-300">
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
  playerCount = 2,
  teamMode = false,
  flipTopPlayer,
  audio,
  roundKey,
  onScoreChange,
  onGameOver,
  onMultiScoreChange,
  onMultiGameOver,
}) => {
  const isMulti = playerCount > 2;
  const isTeam2v2 = playerCount === 4 && teamMode;
  const WIN = isTeam2v2 ? 25 : 15;
  const [boards, setBoards] = useState<MoleType[][]>(() =>
    Array.from({ length: 4 }, () => Array(6).fill(0) as MoleType[]),
  );
  const [scores, setScores] = useState({ p1: 0, p2: 0 });
  const [scores4, setScores4] = useState<[number, number, number, number]>([0, 0, 0, 0]);
  const finishedRef = useRef(false);
  const boardsRef = useRef<MoleType[][]>(boards);
  const scoresRef = useRef({ p1: 0, p2: 0 });
  const scores4Ref = useRef<[number, number, number, number]>([0, 0, 0, 0]);
  boardsRef.current = boards;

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
    scoresRef.current = { p1: 0, p2: 0 };
    scores4Ref.current = [0, 0, 0, 0];
    setScores({ p1: 0, p2: 0 });
    setScores4([0, 0, 0, 0]);
    const initB = rollBoard();
    setBoards([initB, [...initB], [...initB], [...initB]]);
    onScoreChange(0, 0, `First to ${WIN}`);
    onMultiScoreChange?.([0, 0, 0, 0], `First to ${WIN}`);
    const id = window.setInterval(() => {
      if (finishedRef.current) return;
      const b = rollBoard();
      setBoards([b, [...b], [...b], [...b]]);
    }, 900);
    return () => window.clearInterval(id);
  }, [roundKey, WIN, onScoreChange, onMultiScoreChange]);

  const bonkIdx = useCallback(
    (pIdx: 0 | 1 | 2 | 3, idx: number) => {
      if (finishedRef.current) return;
      const curBoard = boardsRef.current[pIdx];
      const val = curBoard?.[idx];
      if (!val) return;
      const delta = val === 2 ? 3 : val === 3 ? -2 : 1;
      if (val === 3) audio.playHit();
      else audio.playCoin();

      setBoards((prev) =>
        prev.map((row, r) => (r === pIdx ? row.map((v, i) => (i === idx ? 0 : v)) : row)),
      );

      if (isMulti && !isTeam2v2) {
        const next4: [number, number, number, number] = [...scores4Ref.current];
        next4[pIdx] = Math.max(0, next4[pIdx] + delta);
        scores4Ref.current = next4;
        setScores4(next4);
        onMultiScoreChange?.([...next4], `First to ${WIN}`);
        if (next4[pIdx] >= WIN) {
          finishedRef.current = true;
          audio.playVictory();
          onMultiGameOver?.(buildFfaPlacements(next4, playerCount), `${P_SHORT[pIdx]} Bonk Champion!`);
        }
        return;
      }

      const isBlue = isTeam2v2 ? pIdx === 0 || pIdx === 2 : pIdx === 0;
      const ns = {
        p1: Math.max(0, scoresRef.current.p1 + (isBlue ? delta : 0)),
        p2: Math.max(0, scoresRef.current.p2 + (!isBlue ? delta : 0)),
      };
      scoresRef.current = ns;
      setScores(ns);
      onScoreChange(ns.p1, ns.p2, `First to ${WIN}`);
      if (ns.p1 >= WIN || ns.p2 >= WIN) {
        finishedRef.current = true;
        audio.playVictory();
        const winSide: 1 | 2 = ns.p1 >= WIN ? 1 : 2;
        onGameOver(
          winSide,
          isTeam2v2
            ? `${winSide === 1 ? 'Team Blue (P1+P3)' : 'Team Red (P2+P4)'} Bonk Champions!`
            : `${winSide === 1 ? 'Blue' : mode === 'vs_cpu' ? 'CPU' : 'Red'} Bonk Champion!`,
          ns.p1,
          ns.p2,
        );
      }
    },
    [audio, isMulti, isTeam2v2, mode, onGameOver, onMultiGameOver, onMultiScoreChange, onScoreChange, playerCount, WIN],
  );

  // Stable CPU timer (doesn't reset on player clicks!)
  useEffect(() => {
    if (mode !== 'vs_cpu' || isMulti) return;
    const id = window.setInterval(() => {
      if (finishedRef.current) return;
      const b = boardsRef.current[1];
      const gold = b.indexOf(2);
      const norm = b.indexOf(1);
      const target = gold >= 0 ? gold : norm;
      if (target >= 0 && Math.random() < 0.72) bonkIdx(1, target);
    }, 980);
    return () => window.clearInterval(id);
  }, [mode, isMulti, roundKey, bonkIdx]);

  const lawnBg = [
    'bg-gradient-to-b from-sky-400 to-emerald-500',
    'bg-gradient-to-b from-rose-400 to-emerald-600',
    'bg-gradient-to-b from-emerald-400 to-teal-600',
    'bg-gradient-to-b from-amber-300 to-emerald-600',
  ];

  const renderLawnIdx = (pIdx: 0 | 1 | 2 | 3, flipped: boolean, compact = false) => (
    <div
      className={`w-full ${compact ? 'h-full' : 'flex-1'} rounded-3xl border-[3.5px] border-zinc-950 shadow-[0_5px_0_#111] p-2 flex flex-col gap-1.5 ${
        lawnBg[pIdx]
      } ${flipped ? 'rotate-180' : ''}`}
    >
      <div className="flex items-center justify-between px-1.5 text-[11px] font-display font-bold text-white drop-shadow">
        <span>
          {!isMulti && pIdx === 1 && mode === 'vs_cpu'
            ? 'CPU LAWN'
            : `${P_SHORT[pIdx].toUpperCase()}`}
        </span>
        <span>
          {isMulti && !isTeam2v2
            ? `${scores4[pIdx]}/${WIN}`
            : `${pIdx === 0 || pIdx === 2 ? scores.p1 : scores.p2}/${WIN}`}
        </span>
      </div>
      <div className="flex-1 grid grid-cols-3 grid-rows-2 gap-1.5 sm:gap-2">
        {boards[pIdx].map((v, idx) => (
          <button
            key={idx}
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              if (!isMulti && pIdx === 1 && mode === 'vs_cpu') return;
              bonkIdx(pIdx, idx);
            }}
            className={`rounded-xl bg-amber-950 border-[3px] border-zinc-950 shadow-inner flex items-center justify-center ${
              compact ? 'text-2xl sm:text-3xl min-h-[44px]' : 'text-3xl sm:text-4xl'
            } cursor-pointer active:scale-90 transition-transform`}
          >
            {v === 1 ? '🐹' : v === 2 ? '👑' : v === 3 ? '💣' : ''}
          </button>
        ))}
      </div>
    </div>
  );

  if (isMulti && (playerCount === 3 || playerCount === 4)) {
    return (
      <div className="w-full h-full max-w-4xl flex flex-col justify-between gap-1.5 p-1.5 select-none">
        {isTeam2v2 && (
          <div className="text-center">
            <span className="px-3 py-0.5 rounded-full bg-rose-600 text-white border-2 border-zinc-950 font-display font-bold text-[10px] uppercase">
              Team Red (P2+P4) · {scores.p2}/{WIN}
            </span>
          </div>
        )}
        <div className={`flex-1 min-h-0 grid ${playerCount === 4 ? 'grid-cols-2' : 'grid-cols-1'} gap-2`}>
          {playerCount === 4 && renderLawnIdx(3, flipTopPlayer, true)}
          {renderLawnIdx(1, flipTopPlayer, true)}
        </div>
        <div className="flex items-center justify-center gap-4 text-[10px] font-mono font-bold text-amber-200 tracking-wide shrink-0">
          {flipTopPlayer && <span className="rotate-180">🐹 +1 · 👑 +3 · 💣 −2</span>}
          <span>🐹 +1 · 👑 +3 · AVOID 💣 (−2)</span>
        </div>
        <div className="flex-1 min-h-0 grid grid-cols-2 gap-2">
          {renderLawnIdx(0, false, true)}
          {renderLawnIdx(2, false, true)}
        </div>
        {isTeam2v2 && (
          <div className="text-center">
            <span className="px-3 py-0.5 rounded-full bg-sky-500 text-zinc-950 border-2 border-zinc-950 font-display font-bold text-[10px] uppercase">
              Team Blue (P1+P3) · {scores.p1}/{WIN}
            </span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="w-full h-full max-w-md mx-auto flex flex-col justify-between gap-2.5 p-2">
      {renderLawnIdx(1, flipTopPlayer && mode === 'local_2p', false)}
      <div className="flex items-center justify-center gap-3 text-[10px] font-mono font-bold text-amber-200 tracking-wide">
        {flipTopPlayer && mode === 'local_2p' && <span className="rotate-180">🐹 +1 · 👑 +3 · 💣 −2</span>}
        <span>🐹 +1 · 👑 +3 · 💣 −2</span>
      </div>
      {renderLawnIdx(0, false, false)}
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
