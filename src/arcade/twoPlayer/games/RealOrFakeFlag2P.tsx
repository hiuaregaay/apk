import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, HelpCircle, SkipForward, X } from 'lucide-react';
import { TwoPlayerGameProps } from '../TwoPlayerProps';
import { SplitPhoneFrame } from '../components/SplitPhoneFrame';
import { FourCornerFrame } from '../components/FourCornerFrame';
import { VEXILLOLOGY_CASES, VexillologyCase, shuffleArr } from './flagData';

type QuizMode = 'all' | 'classic' | 'tricky';
type Phase = 'pick_mode' | 'playing' | 'reveal';

const WIN_SCORE = 7;
const PLAYER_LABELS = ['P1 Blue', 'P2 Red', 'P3 Green', 'P4 Yellow'];

const QUIZ_MODES: { id: QuizMode; label: string; emoji: string; subtitle: string; accent: string }[] = [
  { id: 'all', label: 'Full Mix', emoji: '🏁', subtitle: `All ${VEXILLOLOGY_CASES.length} flags`, accent: '#38BDF8' },
  { id: 'classic', label: 'Classic', emoji: '⭐', subtitle: 'Real vs Wild Fakes', accent: '#22C55E' },
  { id: 'tricky', label: 'Tricky', emoji: '🧠', subtitle: 'Swapped & Rare Flags', accent: '#F43F5E' },
];

function getCasesForMode(mode: QuizMode): VexillologyCase[] {
  if (mode === 'all') return VEXILLOLOGY_CASES;
  return VEXILLOLOGY_CASES.filter((c) => c.difficulty === mode);
}

export const RealOrFakeFlag2P: React.FC<TwoPlayerGameProps> = ({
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

  const [phase, setPhase] = useState<Phase>('pick_mode');
  const [quizMode, setQuizMode] = useState<QuizMode>('all');
  const [currentCase, setCurrentCase] = useState<VexillologyCase | null>(null);
  const [roundNum, setRoundNum] = useState(0);
  const [scores, setScores] = useState({ p1: 0, p2: 0 });
  const [scores4, setScores4] = useState<[number, number, number, number]>([0, 0, 0, 0]);
  const [locked4, setLocked4] = useState<[boolean, boolean, boolean, boolean]>([
    false,
    false,
    false,
    false,
  ]);
  const [picked4, setPicked4] = useState<
    [boolean | null, boolean | null, boolean | null, boolean | null]
  >([null, null, null, null]);
  const [revealWinnerIdx, setRevealWinnerIdx] = useState<number | 'none' | null>(null);

  const poolRef = useRef<VexillologyCase[]>(VEXILLOLOGY_CASES);
  const deckRef = useRef<VexillologyCase[]>([]);
  const nextTimerRef = useRef<number | null>(null);
  const cpuTimerRef = useRef<number | null>(null);
  const scoresRef = useRef({ p1: 0, p2: 0 });
  const scores4Ref = useRef<[number, number, number, number]>([0, 0, 0, 0]);
  const locked4Ref = useRef<[boolean, boolean, boolean, boolean]>([false, false, false, false]);
  const phaseRef = useRef<Phase>('pick_mode');
  const currentRef = useRef<VexillologyCase | null>(null);
  const doneRef = useRef(false);
  const modeRef = useRef(mode);
  const playerCountRef = useRef(playerCount);
  const isTeam2v2Ref = useRef(isTeam2v2);
  const audioRef = useRef(audio);
  const onScoreRef = useRef(onScoreChange);
  const onGameOverRef = useRef(onGameOver);
  const onMultiScoreRef = useRef(onMultiScoreChange);
  const onMultiGameOverRef = useRef(onMultiGameOver);

  modeRef.current = mode;
  playerCountRef.current = playerCount;
  isTeam2v2Ref.current = isTeam2v2;
  audioRef.current = audio;
  onScoreRef.current = onScoreChange;
  onGameOverRef.current = onGameOver;
  onMultiScoreRef.current = onMultiScoreChange;
  onMultiGameOverRef.current = onMultiGameOver;
  scoresRef.current = scores;
  scores4Ref.current = scores4;
  locked4Ref.current = locked4;
  phaseRef.current = phase;
  currentRef.current = currentCase;

  const activeModeMeta = QUIZ_MODES.find((m) => m.id === quizMode) ?? QUIZ_MODES[0];

  const clearTimers = useCallback(() => {
    if (nextTimerRef.current !== null) {
      window.clearTimeout(nextTimerRef.current);
      nextTimerRef.current = null;
    }
    if (cpuTimerRef.current !== null) {
      window.clearTimeout(cpuTimerRef.current);
      cpuTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearTimers();
    };
  }, [clearTimers]);

  useEffect(() => {
    clearTimers();
    doneRef.current = false;
    deckRef.current = [];
    setScores({ p1: 0, p2: 0 });
    scoresRef.current = { p1: 0, p2: 0 };
    setScores4([0, 0, 0, 0]);
    scores4Ref.current = [0, 0, 0, 0];
    setRoundNum(0);
    setLocked4([false, false, false, false]);
    locked4Ref.current = [false, false, false, false];
    setPicked4([null, null, null, null]);
    setRevealWinnerIdx(null);
    setCurrentCase(null);
    setPhase('pick_mode');
    onScoreRef.current(0, 0, `Real or Fake? First to ${WIN_SCORE}`);
    onMultiScoreRef.current?.([0, 0, 0, 0], `Real or Fake? First to ${WIN_SCORE}`);
  }, [roundKey, clearTimers]);

  const startRound = useCallback(
    (freshPool?: VexillologyCase[]) => {
      if (doneRef.current) return;
      clearTimers();
      const pool = freshPool ?? poolRef.current;
      if (deckRef.current.length === 0) {
        deckRef.current = shuffleArr(pool);
      }
      const nextCase = deckRef.current.pop()!;

      setCurrentCase(nextCase);
      currentRef.current = nextCase;
      setRoundNum((r) => r + 1);
      setLocked4([false, false, false, false]);
      locked4Ref.current = [false, false, false, false];
      setPicked4([null, null, null, null]);
      setRevealWinnerIdx(null);
      setPhase('playing');
      onScoreRef.current(scoresRef.current.p1, scoresRef.current.p2, 'Is This Flag REAL or FAKE?');
      onMultiScoreRef.current?.([...scores4Ref.current], 'Is This Flag REAL or FAKE?');

      if (modeRef.current === 'vs_cpu' && playerCountRef.current === 2) {
        const delayMs = 1800 + Math.random() * 2200;
        cpuTimerRef.current = window.setTimeout(() => {
          if (phaseRef.current !== 'playing' || doneRef.current || locked4Ref.current[1]) return;
          const isRight = Math.random() < 0.72;
          handleGuessByIdx(1, isRight ? nextCase.isReal : !nextCase.isReal);
        }, delayMs);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [clearTimers],
  );

  const revealAndAdvance = useCallback(
    (
      winnerIdx: number | 'none',
      newScores: { p1: number; p2: number },
      newScores4: [number, number, number, number],
    ) => {
      clearTimers();
      setRevealWinnerIdx(winnerIdx);
      setPhase('reveal');

      const pc = playerCountRef.current;
      const team2v2 = isTeam2v2Ref.current;

      let hint = 'Everyone missed!';
      if (winnerIdx !== 'none') {
        if (team2v2) {
          const isBlue = winnerIdx === 0 || winnerIdx === 2;
          hint = `${isBlue ? 'Team Blue' : 'Team Red'} (${PLAYER_LABELS[winnerIdx]}) +1!`;
        } else if (pc > 2) {
          hint = `${PLAYER_LABELS[winnerIdx]} +1!`;
        } else {
          hint =
            winnerIdx === 0
              ? 'Blue +1!'
              : `${modeRef.current === 'vs_cpu' ? 'CPU' : 'Red'} +1!`;
        }
      }

      onScoreRef.current(newScores.p1, newScores.p2, hint);
      if (pc > 2 && !team2v2) {
        onMultiScoreRef.current?.([...newScores4], hint);
      }

      nextTimerRef.current = window.setTimeout(() => {
        if (pc > 2 && !team2v2) {
          const reached = newScores4.slice(0, pc).some((s) => s >= WIN_SCORE);
          if (reached) {
            doneRef.current = true;
            const indices = Array.from({ length: pc }, (_, i) => i).sort(
              (a, b) => newScores4[b] - newScores4[a],
            );
            const placements = indices.map((pIdx, rank) => ({
              playerIndex: pIdx,
              placement: (rank + 1) as 1 | 2 | 3 | 4,
              score: newScores4[pIdx],
            }));
            const champ = PLAYER_LABELS[indices[0]];
            onMultiGameOverRef.current?.(placements, `${champ} Is the Vexillology Pro!`);
            return;
          }
          startRound();
          return;
        }

        if (newScores.p1 >= WIN_SCORE || newScores.p2 >= WIN_SCORE) {
          doneRef.current = true;
          const finalWinner: 1 | 2 = newScores.p1 >= WIN_SCORE ? 1 : 2;
          const msg = team2v2
            ? `${finalWinner === 1 ? 'Team Blue (P1+P3)' : 'Team Red (P2+P4)'} Vexillology Pros!`
            : `${finalWinner === 1 ? 'Blue' : modeRef.current === 'vs_cpu' ? 'CPU' : 'Red'} Is the Vexillology Pro!`;
          onGameOverRef.current(finalWinner, msg, newScores.p1, newScores.p2);
        } else {
          startRound();
        }
      }, 2500);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [clearTimers, startRound],
  );

  const handleGuessByIdx = useCallback(
    (pIdx: 0 | 1 | 2 | 3, guessedReal: boolean) => {
      if (phaseRef.current !== 'playing' || doneRef.current) return;
      if (locked4Ref.current[pIdx]) return;
      const cur = currentRef.current;
      if (!cur) return;

      audioRef.current.unlock();
      setPicked4((prev) => {
        const next: [boolean | null, boolean | null, boolean | null, boolean | null] = [...prev];
        next[pIdx] = guessedReal;
        return next;
      });

      if (guessedReal === cur.isReal) {
        audioRef.current.playPowerup();
        const isBlueSide = isTeam2v2Ref.current ? pIdx === 0 || pIdx === 2 : pIdx === 0;
        const nextScores = {
          p1: scoresRef.current.p1 + (isBlueSide ? 1 : 0),
          p2: scoresRef.current.p2 + (!isBlueSide ? 1 : 0),
        };
        const nextScores4: [number, number, number, number] = [...scores4Ref.current];
        nextScores4[pIdx] += 1;
        setScores(nextScores);
        scoresRef.current = nextScores;
        setScores4(nextScores4);
        scores4Ref.current = nextScores4;
        revealAndAdvance(pIdx, nextScores, nextScores4);
      } else {
        audioRef.current.playHit();
        const nextLocked: [boolean, boolean, boolean, boolean] = [...locked4Ref.current];
        nextLocked[pIdx] = true;
        locked4Ref.current = nextLocked;
        setLocked4(nextLocked);
        const allLocked = nextLocked.slice(0, playerCountRef.current).every(Boolean);
        if (allLocked) {
          revealAndAdvance('none', scoresRef.current, scores4Ref.current);
        }
      }
    },
    [revealAndAdvance],
  );

  const handleSelectMode = (nextMode: QuizMode) => {
    audioRef.current.unlock();
    audioRef.current.playUiClick();
    const pool = getCasesForMode(nextMode);
    setQuizMode(nextMode);
    poolRef.current = pool;
    deckRef.current = shuffleArr(pool);
    setScores({ p1: 0, p2: 0 });
    scoresRef.current = { p1: 0, p2: 0 };
    setScores4([0, 0, 0, 0]);
    scores4Ref.current = [0, 0, 0, 0];
    setRoundNum(0);
    startRound(pool);
  };

  if (phase === 'pick_mode') {
    return (
      <div className="w-full h-full flex items-center justify-center p-2.5 sm:p-4 overflow-hidden">
        <div className="w-full max-w-lg max-h-full flex flex-col rounded-[28px] bg-white border-[4px] border-[#232A32] shadow-[0_8px_0_#232A32] p-4 sm:p-5 text-center gap-4 overflow-hidden">
          <div className="flex items-center gap-3 text-left shrink-0">
            <div className="w-12 h-12 rounded-2xl bg-[#58B847] border-[3px] border-[#232A32] shadow-[0_3px_0_#232A32] flex items-center justify-center shrink-0">
              <HelpCircle className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="font-display font-black text-lg sm:text-2xl text-[#232A32] leading-none">
                Real or Fake Flag
              </h2>
              <p className="text-[11px] font-display font-bold text-[#F5B422] mt-1">
                Vexillology Quiz · 100% Offline · First to {WIN_SCORE}
                {isTeam2v2 ? ' · 2v2 Teams' : isMulti ? ` · ${playerCount}P Live FFA` : ''}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {QUIZ_MODES.map((m) => {
              const count = getCasesForMode(m.id).length;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleSelectMode(m.id)}
                  className="py-4 px-3 rounded-2xl bg-[#F7FAFD] hover:bg-[#EAF2FA] border-[3px] border-[#232A32] shadow-[0_4px_0_#232A32] active:translate-y-0.5 flex flex-col items-center gap-1 cursor-pointer relative overflow-hidden"
                >
                  <span
                    className="absolute top-0 inset-x-0 h-1.5"
                    style={{ backgroundColor: m.accent }}
                  />
                  <span className="text-3xl leading-none mt-1">{m.emoji}</span>
                  <span className="font-display font-bold text-sm text-[#232A32] leading-tight mt-0.5">
                    {m.label}
                  </span>
                  <span className="text-[10px] font-display font-bold text-slate-500">
                    {m.subtitle} ({count})
                  </span>
                </button>
              );
            })}
          </div>

          <p className="text-[10px] font-medium text-slate-500 shrink-0">
            Spot real country flags from clever fakes, swapped stripes, and color traps!
          </p>
        </div>
      </div>
    );
  }

  const renderButtons = (pIdx: 0 | 1 | 2 | 3, compact = false) => {
    const isLocked = locked4[pIdx];
    const myPick = picked4[pIdx];
    const revealed = phase === 'reveal';

    const styleFor = (btnIsReal: boolean) => {
      const didPick = myPick === btnIsReal;
      const isAnswer = currentCase && currentCase.isReal === btnIsReal;
      if (revealed) {
        if (isAnswer) {
          return btnIsReal
            ? 'bg-emerald-400 text-zinc-950 border-zinc-950 ring-2 ring-white'
            : 'bg-rose-500 text-white border-zinc-950 ring-2 ring-white';
        }
        return didPick
          ? 'bg-zinc-700 text-slate-300 border-zinc-950 opacity-70'
          : 'bg-slate-800/80 text-slate-500 border-slate-700 opacity-45';
      }
      if (isLocked) {
        return didPick
          ? 'bg-rose-950/90 text-rose-300 border-rose-500/70'
          : 'bg-slate-800/70 text-slate-400 border-slate-700 opacity-55';
      }
      return btnIsReal
        ? 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950 border-zinc-950'
        : 'bg-rose-500 hover:bg-rose-400 text-white border-zinc-950';
    };

    return (
      <div className={`w-full grid grid-cols-2 ${compact ? 'gap-1.5' : 'gap-2.5 sm:gap-3'}`}>
        <button
          type="button"
          disabled={phase !== 'playing' || isLocked}
          onPointerDown={(e) => {
            e.preventDefault();
            handleGuessByIdx(pIdx, true);
          }}
          className={`${
            compact ? 'min-h-[46px] text-xs px-2' : 'min-h-[58px] sm:min-h-[66px] text-base sm:text-lg px-4'
          } rounded-2xl border-[3px] shadow-[0_3px_0_#111] active:translate-y-0.5 font-display font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-default transition-colors ${styleFor(true)}`}
        >
          <Check className={compact ? 'w-4 h-4 stroke-[3]' : 'w-5 h-5 sm:w-6 sm:h-6 stroke-[3]'} />
          <span>REAL</span>
        </button>
        <button
          type="button"
          disabled={phase !== 'playing' || isLocked}
          onPointerDown={(e) => {
            e.preventDefault();
            handleGuessByIdx(pIdx, false);
          }}
          className={`${
            compact ? 'min-h-[46px] text-xs px-2' : 'min-h-[58px] sm:min-h-[66px] text-base sm:text-lg px-4'
          } rounded-2xl border-[3px] shadow-[0_3px_0_#111] active:translate-y-0.5 font-display font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-default transition-colors ${styleFor(false)}`}
        >
          <X className={compact ? 'w-4 h-4 stroke-[3]' : 'w-5 h-5 sm:w-6 sm:h-6 stroke-[3]'} />
          <span>FAKE</span>
        </button>
      </div>
    );
  };

  const revealWinnerSide: 1 | 2 | null =
    revealWinnerIdx === null || revealWinnerIdx === 'none'
      ? null
      : isTeam2v2
        ? revealWinnerIdx === 0 || revealWinnerIdx === 2
          ? 1
          : 2
        : revealWinnerIdx === 0
          ? 1
          : 2;

  const showDual = (isMulti || mode === 'local_2p') && flipTopPlayer;

  const renderFlagQuizHalf = (flipped: boolean) => (
    <div
      className={`flex-1 min-h-0 w-full flex flex-col items-center justify-center gap-1 sm:gap-1.5 px-2 py-1 overflow-hidden ${
        flipped ? 'rotate-180' : ''
      }`}
    >
      {/* Big Crisp Offline SVG Flag — oriented right-side-up for THIS player! */}
      {currentCase && (
        <div
          className={`relative min-h-0 ${
            showDual
              ? 'flex-1 max-h-[145px] sm:max-h-[195px] [@media(max-height:720px)]:max-h-[108px] aspect-[3/2] max-w-[92%]'
              : isMulti
                ? 'w-[190px] h-[126px] sm:w-[280px] sm:h-[186px]'
                : 'w-[228px] h-[152px] sm:w-[330px] sm:h-[220px]'
          } rounded-xl sm:rounded-2xl bg-[#0B111A] border-[3px] sm:border-[4px] border-zinc-950 shadow-[0_4px_14px_rgba(0,0,0,0.55)] p-1.5 flex items-center justify-center overflow-hidden`}
        >
          <div className="w-full h-full flex items-center justify-center rounded-md sm:rounded-lg overflow-hidden">
            {currentCase.render()}
          </div>
        </div>
      )}

      {/* Reveal Fact / Prompt */}
      {phase === 'reveal' && currentCase ? (
        <div className="shrink-0 text-center px-2.5 py-1 rounded-xl bg-black/55 border border-white/15 z-10 max-w-sm leading-tight">
          <div className="flex items-center justify-center gap-1.5 mb-0.5">
            <span
              className={`px-1.5 py-0.5 rounded font-display font-black text-[9px] sm:text-[10px] uppercase border border-zinc-950 ${
                currentCase.isReal ? 'bg-emerald-400 text-zinc-950' : 'bg-rose-500 text-white'
              }`}
            >
              {currentCase.isReal ? 'REAL FLAG!' : 'FAKE FLAG!'}
            </span>
            <span
              className={`font-display font-black text-[10px] sm:text-[11px] uppercase ${
                revealWinnerIdx === 'none' || revealWinnerIdx === null
                  ? 'text-amber-300'
                  : isTeam2v2
                    ? revealWinnerSide === 1
                      ? 'text-sky-400'
                      : 'text-rose-400'
                    : revealWinnerIdx === 0
                      ? 'text-sky-400'
                      : revealWinnerIdx === 1
                        ? 'text-rose-400'
                        : revealWinnerIdx === 2
                          ? 'text-emerald-400'
                          : 'text-amber-300'
              }`}
            >
              {revealWinnerIdx === 'none' || revealWinnerIdx === null
                ? 'NO POINT'
                : isTeam2v2
                  ? `${revealWinnerSide === 1 ? 'TEAM BLUE' : 'TEAM RED'} +1`
                  : isMulti
                    ? `${PLAYER_LABELS[revealWinnerIdx]} +1`
                    : revealWinnerSide === 1
                      ? 'BLUE +1'
                      : `${mode === 'vs_cpu' ? 'CPU' : 'RED'} +1`}
            </span>
          </div>
          <div className="font-display font-bold text-xs sm:text-sm text-white leading-tight">
            {currentCase.label}
          </div>
          <p className="text-[9px] sm:text-[10px] text-slate-200 leading-snug line-clamp-2">
            {currentCase.explanation}
          </p>
        </div>
      ) : (
        <div className="shrink-0 text-center z-10 leading-tight">
          {!isMulti && (locked4[0] || locked4[1]) ? (
            <div className="text-[10px] sm:text-[11px] font-mono text-amber-300 font-bold">
              {locked4[0] && !locked4[1]
                ? 'Blue guessed wrong — Red can steal!'
                : `${mode === 'vs_cpu' ? 'CPU' : 'Red'} guessed wrong — Blue can steal!`}
            </div>
          ) : (
            <div className="font-display font-bold text-[11px] sm:text-xs text-white/90">
              {activeModeMeta.emoji} Real Country Flag or Fake?
            </div>
          )}
        </div>
      )}
    </div>
  );

  const centerToolbar = (
    <div className="shrink-0 w-full flex items-center justify-center gap-1.5 px-2 py-1 bg-black/35 border-y border-white/15 text-[10px] sm:text-[11px] font-mono text-slate-200 z-10">
      <span className="px-2 py-0.5 rounded-lg bg-white/10 border border-white/15 font-bold tabular-nums">
        RD {roundNum} · First to {WIN_SCORE}
      </span>
      <button
        type="button"
        onClick={() => {
          clearTimers();
          setPhase('pick_mode');
        }}
        className="px-2 py-0.5 rounded-lg bg-white/15 hover:bg-white/25 border border-white/20 text-[10px] font-bold cursor-pointer"
      >
        Modes
      </button>
      {phase === 'playing' && (
        <button
          type="button"
          onClick={() => revealAndAdvance('none', scoresRef.current, scores4Ref.current)}
          className="px-2 py-0.5 rounded-lg bg-white/15 hover:bg-white/25 border border-white/20 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
        >
          <SkipForward className="w-3 h-3" />
          <span>Skip</span>
        </button>
      )}
    </div>
  );

  const centerArena = (
    <div className="w-full h-full flex flex-col items-stretch justify-between bg-gradient-to-b from-[#FFF5D6] via-[#EAF2FA] to-[#FFE8E5] rounded-[28px] border-[4px] border-[#232A32] shadow-[0_6px_0_#232A32] relative overflow-hidden text-[#232A32]">
      {showDual ? (
        <>
          {renderFlagQuizHalf(true)}
          {centerToolbar}
          {renderFlagQuizHalf(false)}
        </>
      ) : (
        <>
          {centerToolbar}
          {renderFlagQuizHalf(false)}
        </>
      )}
    </div>
  );

  if (isMulti && (playerCount === 3 || playerCount === 4)) {
    const cornerLabel = (idx: 0 | 1 | 2 | 3) => (
      <div className="flex items-center justify-between text-[9px] font-mono text-slate-300 px-0.5">
        <span>{locked4[idx] ? 'LOCKED!' : 'REAL OR FAKE?'}</span>
        <span className="font-bold text-white">
          {isTeam2v2
            ? `${idx === 0 || idx === 2 ? scores.p1 : scores.p2}/${WIN_SCORE}`
            : `${scores4[idx]}/${WIN_SCORE}`}
        </span>
      </div>
    );
    return (
      <FourCornerFrame
        playerCount={playerCount}
        teamMode={isTeam2v2}
        flipTopPlayer={flipTopPlayer}
        controls={[
          <div key="p1" className="w-full space-y-1">
            {cornerLabel(0)}
            {renderButtons(0, true)}
          </div>,
          <div key="p2" className="w-full space-y-1">
            {cornerLabel(1)}
            {renderButtons(1, playerCount === 4)}
          </div>,
          <div key="p3" className="w-full space-y-1">
            {cornerLabel(2)}
            {renderButtons(2, true)}
          </div>,
          <div key="p4" className="w-full space-y-1">
            {cornerLabel(3)}
            {renderButtons(3, true)}
          </div>,
        ]}
        centerContent={centerArena}
      />
    );
  }

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel={`CPU EXPERT · ${locked4[1] ? 'MISSED!' : 'INSPECTING...'}`}
      topControls={renderButtons(1, false)}
      bottomControls={renderButtons(0, false)}
      centerContent={centerArena}
    />
  );
};
