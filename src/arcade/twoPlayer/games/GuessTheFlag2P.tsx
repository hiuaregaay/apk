import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Flag, SkipForward } from 'lucide-react';
import { TwoPlayerGameProps } from '../TwoPlayerProps';
import { SplitPhoneFrame } from '../components/SplitPhoneFrame';
import { FourCornerFrame } from '../components/FourCornerFrame';
import {
  FLAG_COUNTRIES,
  FLAG_PACKS,
  FlagCountry,
  FlagRegion,
  FlagImage,
  shuffleArr,
} from './flagData';

const WIN_SCORE = 7;
const PLAYER_LABELS = ['P1 Blue', 'P2 Red', 'P3 Green', 'P4 Yellow'];

type Phase = 'pick_pack' | 'playing' | 'reveal';

function getCountriesForPack(packId: FlagRegion): FlagCountry[] {
  if (packId === 'all') return FLAG_COUNTRIES;
  if (packId === 'easy') return FLAG_COUNTRIES.filter((c) => c.easy);
  return FLAG_COUNTRIES.filter((c) => c.region === packId);
}

export const GuessTheFlag2P: React.FC<TwoPlayerGameProps> = ({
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

  const [phase, setPhase] = useState<Phase>('pick_pack');
  const [packId, setPackId] = useState<FlagRegion>('all');
  const [target, setTarget] = useState<FlagCountry | null>(null);
  const [choices, setChoices] = useState<FlagCountry[]>([]);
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
    [string | null, string | null, string | null, string | null]
  >([null, null, null, null]);
  const [revealWinnerIdx, setRevealWinnerIdx] = useState<number | 'none' | null>(null);

  const poolRef = useRef<FlagCountry[]>(FLAG_COUNTRIES);
  const usedCodesRef = useRef<Set<string>>(new Set());
  const nextTimerRef = useRef<number | null>(null);
  const cpuTimerRef = useRef<number | null>(null);
  const scoresRef = useRef({ p1: 0, p2: 0 });
  const scores4Ref = useRef<[number, number, number, number]>([0, 0, 0, 0]);
  const locked4Ref = useRef<[boolean, boolean, boolean, boolean]>([false, false, false, false]);
  const phaseRef = useRef<Phase>('pick_pack');
  const targetRef = useRef<FlagCountry | null>(null);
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
  targetRef.current = target;

  const activePack = FLAG_PACKS.find((p) => p.id === packId) ?? FLAG_PACKS[0];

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
    usedCodesRef.current.clear();
    setScores({ p1: 0, p2: 0 });
    scoresRef.current = { p1: 0, p2: 0 };
    setScores4([0, 0, 0, 0]);
    scores4Ref.current = [0, 0, 0, 0];
    setRoundNum(0);
    setLocked4([false, false, false, false]);
    locked4Ref.current = [false, false, false, false];
    setPicked4([null, null, null, null]);
    setRevealWinnerIdx(null);
    setTarget(null);
    setChoices([]);
    setPhase('pick_pack');
    onScoreRef.current(0, 0, `Pick a Region · First to ${WIN_SCORE}`);
    onMultiScoreRef.current?.([0, 0, 0, 0], `Pick a Region · First to ${WIN_SCORE}`);
  }, [roundKey, clearTimers]);

  const startRound = useCallback(
    (freshPool?: FlagCountry[]) => {
      if (doneRef.current) return;
      clearTimers();
      const pool = freshPool ?? poolRef.current;
      if (pool.length < 4) return;

      let available = pool.filter((c) => !usedCodesRef.current.has(c.code));
      if (available.length === 0) {
        usedCodesRef.current.clear();
        available = [...pool];
      }

      const nextTarget = available[Math.floor(Math.random() * available.length)];
      usedCodesRef.current.add(nextTarget.code);

      // Prefer distractors from the same region for a fun challenge
      const sameRegion = shuffleArr(
        FLAG_COUNTRIES.filter((c) => c.code !== nextTarget.code && c.region === nextTarget.region),
      );
      const otherPool = shuffleArr(
        pool.filter((c) => c.code !== nextTarget.code && c.region !== nextTarget.region),
      );
      const fallback = shuffleArr(
        FLAG_COUNTRIES.filter((c) => c.code !== nextTarget.code),
      );
      const seen = new Set<string>([nextTarget.code]);
      const distractors: FlagCountry[] = [];
      for (const candidate of [...(pool.length >= 4 ? pool.filter((c) => c.code !== nextTarget.code).sort(() => Math.random() - 0.5) : sameRegion), ...sameRegion, ...otherPool, ...fallback]) {
        if (distractors.length >= 3) break;
        if (!seen.has(candidate.code)) {
          seen.add(candidate.code);
          distractors.push(candidate);
        }
      }

      const opts = shuffleArr([nextTarget, ...distractors]);

      setTarget(nextTarget);
      targetRef.current = nextTarget;
      setChoices(opts);
      setRoundNum((r) => r + 1);
      setLocked4([false, false, false, false]);
      locked4Ref.current = [false, false, false, false];
      setPicked4([null, null, null, null]);
      setRevealWinnerIdx(null);
      setPhase('playing');
      onScoreRef.current(scoresRef.current.p1, scoresRef.current.p2, 'Tap the Matching Country!');
      onMultiScoreRef.current?.([...scores4Ref.current], 'Tap the Matching Country!');

      if (modeRef.current === 'vs_cpu' && playerCountRef.current === 2) {
        const delayMs = 2000 + Math.random() * 2200;
        cpuTimerRef.current = window.setTimeout(() => {
          if (phaseRef.current !== 'playing' || doneRef.current || locked4Ref.current[1]) return;
          const isRight = Math.random() < 0.72;
          const pick = isRight
            ? nextTarget
            : opts.find((o) => o.code !== nextTarget.code) ?? opts[0];
          handleGuessByIdx(1, pick.code);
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

      let hint = 'No one got it!';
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
            onMultiGameOverRef.current?.(placements, `${champ} Is the Flag Champion!`);
            return;
          }
          startRound();
          return;
        }

        if (newScores.p1 >= WIN_SCORE || newScores.p2 >= WIN_SCORE) {
          doneRef.current = true;
          const finalWinner: 1 | 2 = newScores.p1 >= WIN_SCORE ? 1 : 2;
          const msg = team2v2
            ? `${finalWinner === 1 ? 'Team Blue (P1+P3)' : 'Team Red (P2+P4)'} Flag Champions!`
            : `${finalWinner === 1 ? 'Blue' : modeRef.current === 'vs_cpu' ? 'CPU' : 'Red'} Is the Flag Champion!`;
          onGameOverRef.current(finalWinner, msg, newScores.p1, newScores.p2);
        } else {
          startRound();
        }
      }, 2000);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [clearTimers, startRound],
  );

  const handleGuessByIdx = useCallback(
    (pIdx: 0 | 1 | 2 | 3, code: string) => {
      if (phaseRef.current !== 'playing' || doneRef.current) return;
      if (locked4Ref.current[pIdx]) return;
      const cur = targetRef.current;
      if (!cur) return;

      audioRef.current.unlock();
      setPicked4((prev) => {
        const next: [string | null, string | null, string | null, string | null] = [...prev];
        next[pIdx] = code;
        return next;
      });

      if (code === cur.code) {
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

  const handlePickPack = (id: FlagRegion) => {
    audioRef.current.unlock();
    audioRef.current.playUiClick();
    const pool = getCountriesForPack(id);
    setPackId(id);
    poolRef.current = pool;
    usedCodesRef.current.clear();
    setScores({ p1: 0, p2: 0 });
    scoresRef.current = { p1: 0, p2: 0 };
    setScores4([0, 0, 0, 0]);
    scores4Ref.current = [0, 0, 0, 0];
    setRoundNum(0);
    startRound(pool);
  };

  if (phase === 'pick_pack') {
    return (
      <div className="w-full h-full flex items-center justify-center p-2.5 sm:p-4 overflow-hidden">
        <div className="w-full max-w-lg max-h-full flex flex-col rounded-[28px] bg-white border-[4px] border-[#232A32] shadow-[0_8px_0_#232A32] p-4 sm:p-5 text-center gap-3.5 overflow-hidden">
          <div className="flex items-center gap-3 text-left shrink-0">
            <div className="w-12 h-12 rounded-2xl bg-[#1DA1E8] border-[3px] border-[#232A32] shadow-[0_3px_0_#232A32] flex items-center justify-center shrink-0">
              <Flag className="w-6 h-6 text-white fill-white/25" />
            </div>
            <div>
              <h2 className="font-display font-black text-xl sm:text-2xl text-[#232A32] leading-none">
                Guess the Flag
              </h2>
              <p className="text-[11px] font-display font-bold text-[#1DA1E8] mt-1">
                {FLAG_COUNTRIES.length} Countries · First to {WIN_SCORE}
                {isTeam2v2 ? ' · 2v2 Teams' : isMulti ? ` · ${playerCount}P Live FFA` : ''}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 overflow-y-auto pr-0.5 pb-1 min-h-0 flex-1">
            {FLAG_PACKS.map((pack) => {
              const count = getCountriesForPack(pack.id).length;
              return (
                <button
                  key={pack.id}
                  type="button"
                  onClick={() => handlePickPack(pack.id)}
                  className="py-3 px-2 rounded-2xl bg-[#F7FAFD] hover:bg-[#EAF2FA] border-[3px] border-[#232A32] shadow-[0_3px_0_#232A32] active:translate-y-0.5 flex flex-col items-center gap-1 cursor-pointer relative overflow-hidden"
                >
                  <span
                    className="absolute top-0 inset-x-0 h-1.5"
                    style={{ backgroundColor: pack.accent }}
                  />
                  <span className="text-2xl leading-none mt-1">{pack.emoji}</span>
                  <span className="font-display font-bold text-xs sm:text-sm text-[#232A32] leading-tight">
                    {pack.label}
                  </span>
                  <span className="text-[10px] font-display font-bold text-slate-500">{count} flags</span>
                </button>
              );
            })}
          </div>

          <p className="text-[10px] font-medium text-slate-500 shrink-0">
            Wrong guesses lock you out for the round — rivals can steal the point!
          </p>
        </div>
      </div>
    );
  }

  const CORNER_BTNS = [
    'bg-sky-500/95 hover:bg-sky-400 text-zinc-950 border-zinc-950',
    'bg-rose-500/95 hover:bg-rose-400 text-white border-zinc-950',
    'bg-emerald-500/95 hover:bg-emerald-400 text-zinc-950 border-zinc-950',
    'bg-amber-400/95 hover:bg-amber-300 text-zinc-950 border-zinc-950',
  ];

  const renderChoices = (pIdx: 0 | 1 | 2 | 3, compact = false) => {
    const isLocked = locked4[pIdx];
    const myPick = picked4[pIdx];

    return (
      <div className={`w-full grid grid-cols-2 ${compact ? 'gap-1' : 'gap-1.5 sm:gap-2'}`}>
        {choices.map((opt) => {
          const isCorrect = target && opt.code === target.code;
          const didPick = myPick === opt.code;
          const revealed = phase === 'reveal';

          let cls = CORNER_BTNS[pIdx];
          if (revealed) {
            if (isCorrect) {
              cls = 'bg-emerald-400 text-zinc-950 border-zinc-950 ring-2 ring-white';
            } else if (didPick) {
              cls = 'bg-zinc-700 text-rose-300 border-zinc-950 opacity-75';
            } else {
              cls = 'bg-slate-800/80 text-slate-400 border-slate-700 opacity-50';
            }
          } else if (isLocked) {
            cls = didPick
              ? 'bg-rose-950/90 text-rose-300 border-rose-500/70'
              : 'bg-slate-800/70 text-slate-400 border-slate-700 opacity-60';
          }

          return (
            <button
              key={`${pIdx}-${opt.code}`}
              type="button"
              disabled={phase !== 'playing' || isLocked}
              onPointerDown={(e) => {
                e.preventDefault();
                handleGuessByIdx(pIdx, opt.code);
              }}
              className={`${
                compact ? 'min-h-[38px] px-1.5 py-1 text-[10px]' : 'min-h-[50px] sm:min-h-[56px] px-2 py-1.5 text-xs sm:text-sm'
              } rounded-xl border-[2.5px] shadow-[0_2px_0_#111] active:translate-y-0.5 flex items-center justify-center text-center font-display font-bold leading-tight cursor-pointer disabled:cursor-default transition-colors ${cls}`}
            >
              <span className="line-clamp-2">{opt.name}</span>
            </button>
          );
        })}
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

  const renderFlagView = (flipped: boolean) => (
    <div
      className={`flex-1 min-h-0 w-full flex flex-col items-center justify-center gap-1 sm:gap-1.5 px-2 py-1 overflow-hidden ${
        flipped ? 'rotate-180' : ''
      }`}
    >
      {/* Crisp Flag Display Frame — scales cleanly inside each half */}
      {target && (
        <div
          className={`relative min-h-0 ${
            showDual
              ? 'flex-1 max-h-[145px] sm:max-h-[195px] [@media(max-height:720px)]:max-h-[108px] aspect-[3/2] max-w-[92%]'
              : isMulti
                ? 'w-[190px] h-[126px] sm:w-[280px] sm:h-[186px]'
                : 'w-[228px] h-[152px] sm:w-[320px] sm:h-[212px]'
          } rounded-xl sm:rounded-2xl bg-[#0B111A] border-[3px] sm:border-[4px] border-zinc-950 shadow-[0_4px_14px_rgba(0,0,0,0.5)] p-1.5 flex items-center justify-center`}
        >
          <FlagImage
            key={`${flipped ? 'top' : 'bot'}-${target.code}`}
            code={target.code}
            alt="Mystery Country Flag"
            className="w-full h-full rounded-md sm:rounded-lg drop-shadow-md"
          />
        </div>
      )}

      {/* Reveal / Status Banner */}
      {phase === 'reveal' && target ? (
        <div className="shrink-0 text-center px-2.5 py-1 rounded-xl bg-black/50 border border-white/15 z-10 max-w-full leading-tight">
          <div
            className={`font-display font-black text-[10px] sm:text-xs uppercase tracking-wider ${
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
              ? 'ANSWER REVEALED'
              : isTeam2v2
                ? `${revealWinnerSide === 1 ? 'TEAM BLUE' : 'TEAM RED'} (${PLAYER_LABELS[revealWinnerIdx]}) +1!`
                : isMulti
                  ? `${PLAYER_LABELS[revealWinnerIdx]} +1 POINT!`
                  : revealWinnerSide === 1
                    ? 'BLUE +1 POINT!'
                    : `${mode === 'vs_cpu' ? 'CPU' : 'RED'} +1 POINT!`}
          </div>
          <div className="font-display font-bold text-sm sm:text-base text-white leading-tight truncate max-w-[280px] sm:max-w-sm">
            {target.name}
          </div>
          <div className="text-[10px] sm:text-[11px] font-mono text-emerald-300 truncate max-w-[280px] sm:max-w-sm">
            Capital: {target.capital}
          </div>
        </div>
      ) : (
        <div className="shrink-0 text-center z-10">
          {!isMulti && (locked4[0] || locked4[1]) ? (
            <div className="text-[10px] sm:text-[11px] font-mono text-amber-300 font-bold">
              {locked4[0] && !locked4[1]
                ? 'Blue missed — Red can steal!'
                : `${mode === 'vs_cpu' ? 'CPU' : 'Red'} missed — Blue can steal!`}
            </div>
          ) : (
            <div className="text-[10px] sm:text-[11px] font-mono text-slate-300 font-bold">
              {activePack.emoji} {activePack.label} · Which country is this?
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
          setPhase('pick_pack');
        }}
        className="px-2 py-0.5 rounded-lg bg-white/15 hover:bg-white/25 border border-white/20 text-[10px] font-bold cursor-pointer"
      >
        Regions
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
    <div className="w-full h-full flex flex-col items-stretch justify-between bg-gradient-to-b from-[#DCE8F3] via-[#EAF2FA] to-[#E3F5E1] rounded-[28px] border-[4px] border-[#232A32] shadow-[0_6px_0_#232A32] relative overflow-hidden text-[#232A32]">
      {showDual ? (
        <>
          {renderFlagView(true)}
          {centerToolbar}
          {renderFlagView(false)}
        </>
      ) : (
        <>
          {centerToolbar}
          {renderFlagView(false)}
        </>
      )}
    </div>
  );

  if (isMulti && (playerCount === 3 || playerCount === 4)) {
    const cornerLabel = (idx: 0 | 1 | 2 | 3) => (
      <div className="flex items-center justify-between text-[9px] font-mono text-slate-300 px-0.5">
        <span>{locked4[idx] ? 'LOCKED!' : 'PICK FLAG'}</span>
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
            {renderChoices(0, true)}
          </div>,
          <div key="p2" className="w-full space-y-1">
            {cornerLabel(1)}
            {renderChoices(1, playerCount === 4)}
          </div>,
          <div key="p3" className="w-full space-y-1">
            {cornerLabel(2)}
            {renderChoices(2, true)}
          </div>,
          <div key="p4" className="w-full space-y-1">
            {cornerLabel(3)}
            {renderChoices(3, true)}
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
      cpuLabel={`CPU GEO · ${locked4[1] ? 'MISSED!' : 'SCANNING...'}`}
      topControls={renderChoices(1, false)}
      bottomControls={renderChoices(0, false)}
      centerContent={centerArena}
    />
  );
};
