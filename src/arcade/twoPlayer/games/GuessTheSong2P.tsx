import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Disc3,
  Music2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  SkipForward,
  WifiOff,
} from 'lucide-react';
import { TwoPlayerGameProps } from '../TwoPlayerProps';
import { SplitPhoneFrame } from '../components/SplitPhoneFrame';
import { FourCornerFrame } from '../components/FourCornerFrame';
import {
  DeezerTrack,
  PackTab,
  SONG_PACKS,
  SongPack,
  clearPlayedKeys,
  dedupeTracks,
  fetchTracksFromUrls,
  getPlayedCounts,
  loadPlayedKeys,
  savePlayedKeys,
  searchCustomPack,
  shuffle,
  trackDedupeKey,
} from './guessSongPacks';

const WIN_SCORE = 5;
const PREVIEW_SECONDS = 30;
const FIRST_WAVE_SIZE = 5;

const TABS: Array<{ id: PackTab; label: string }> = [
  { id: 'genres', label: 'Genres (12)' },
  { id: 'eras', label: 'Eras (6)' },
  { id: 'artists', label: 'Artists (24)' },
];

type Phase = 'pick_genre' | 'loading' | 'error' | 'playing' | 'reveal';

export const GuessTheSong2P: React.FC<TwoPlayerGameProps> = ({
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
  const [activeTab, setActiveTab] = useState<PackTab>('genres');
  const [searchQuery, setSearchQuery] = useState('');
  const [genre, setGenre] = useState<SongPack>(SONG_PACKS[0]);
  const [phase, setPhase] = useState<Phase>('pick_genre');
  const [errorMsg, setErrorMsg] = useState('');
  const [poolSize, setPoolSize] = useState(0);
  const [playedCounts, setPlayedCounts] = useState<Record<string, number>>(() => getPlayedCounts());
  const [currentTrack, setCurrentTrack] = useState<DeezerTrack | null>(null);
  const [choices, setChoices] = useState<DeezerTrack[]>([]);
  const [roundNum, setRoundNum] = useState(0);
  const [scores, setScores] = useState({ p1: 0, p2: 0 });
  const [scores4, setScores4] = useState<[number, number, number, number]>([0, 0, 0, 0]);
  const [locked4, setLocked4] = useState<[boolean, boolean, boolean, boolean]>([false, false, false, false]);
  const [picked4, setPicked4] = useState<[number | null, number | null, number | null, number | null]>([
    null,
    null,
    null,
    null,
  ]);
  const [revealWinnerIdx, setRevealWinnerIdx] = useState<number | 'none' | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [needsTapToPlay, setNeedsTapToPlay] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  const poolRef = useRef<DeezerTrack[]>([]);
  const usedKeysRef = useRef<Set<string>>(new Set());
  const recentDistractorsRef = useRef<Set<string>>(new Set());
  const activePackIdRef = useRef<string>(SONG_PACKS[0].id);
  const loadTokenRef = useRef(0);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const nextTimerRef = useRef<number | null>(null);
  const cpuTimerRef = useRef<number | null>(null);
  const scoresRef = useRef({ p1: 0, p2: 0 });
  const scores4Ref = useRef<[number, number, number, number]>([0, 0, 0, 0]);
  const locked4Ref = useRef<[boolean, boolean, boolean, boolean]>([false, false, false, false]);
  const phaseRef = useRef<Phase>('pick_genre');
  const currentRef = useRef<DeezerTrack | null>(null);
  const choicesRef = useRef<DeezerTrack[]>([]);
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
  currentRef.current = currentTrack;
  choicesRef.current = choices;

  const lockedOut = { p1: locked4[0], p2: locked4[1] };
  const revealWinner: 1 | 2 | 'none' | null =
    revealWinnerIdx === null
      ? null
      : revealWinnerIdx === 'none'
        ? 'none'
        : isTeam2v2
          ? revealWinnerIdx === 0 || revealWinnerIdx === 2
            ? 1
            : 2
          : revealWinnerIdx === 0
            ? 1
            : 2;

  const visiblePacks = useMemo(
    () => SONG_PACKS.filter((p) => p.tab === activeTab),
    [activeTab],
  );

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

  const stopPreview = useCallback(() => {
    const el = audioElRef.current;
    if (el) {
      el.pause();
      el.currentTime = 0;
    }
    setIsPlaying(false);
  }, []);

  // Create persistent audio element once (no crossOrigin so Deezer CDN streams cleanly everywhere)
  useEffect(() => {
    const el = new Audio();
    el.preload = 'auto';
    audioElRef.current = el;

    const onPlay = () => {
      setIsPlaying(true);
      setNeedsTapToPlay(false);
    };
    const onPause = () => setIsPlaying(false);
    const onTime = () => setElapsed(Math.min(PREVIEW_SECONDS, el.currentTime || 0));
    const onEnd = () => {
      setIsPlaying(false);
      setElapsed(PREVIEW_SECONDS);
    };

    el.addEventListener('play', onPlay);
    el.addEventListener('pause', onPause);
    el.addEventListener('timeupdate', onTime);
    el.addEventListener('ended', onEnd);

    return () => {
      loadTokenRef.current += 1;
      clearTimers();
      el.removeEventListener('play', onPlay);
      el.removeEventListener('pause', onPause);
      el.removeEventListener('timeupdate', onTime);
      el.removeEventListener('ended', onEnd);
      el.pause();
      el.src = '';
    };
  }, [clearTimers]);

  // Reset match state on restart / roundKey change (keeps played song history so rematches don't repeat!)
  useEffect(() => {
    clearTimers();
    stopPreview();
    loadTokenRef.current += 1;
    doneRef.current = false;
    setScores({ p1: 0, p2: 0 });
    setScores4([0, 0, 0, 0]);
    scores4Ref.current = [0, 0, 0, 0];
    setRoundNum(0);
    setLocked4([false, false, false, false]);
    locked4Ref.current = [false, false, false, false];
    setPicked4([null, null, null, null]);
    setRevealWinnerIdx(null);
    setCurrentTrack(null);
    setChoices([]);
    setElapsed(0);
    setNeedsTapToPlay(false);
    setPlayedCounts(getPlayedCounts());
    setPhase('pick_genre');
    onScoreRef.current(0, 0, 'Online · Pick a Pack or Search!');
    onMultiScoreRef.current?.([0, 0, 0, 0], 'Online · Pick a Pack or Search!');
  }, [roundKey, clearTimers, stopPreview]);

  const startRound = useCallback(
    (freshPool?: DeezerTrack[]) => {
      if (doneRef.current) return;
      clearTimers();
      const pool = freshPool ?? poolRef.current;
      if (pool.length < 3) return;

      const packId = activePackIdRef.current;
      let available = pool.filter((t) => !usedKeysRef.current.has(trackDedupeKey(t)));
      if (available.length === 0) {
        // Every song in this massive pool has been played — reshuffle!
        usedKeysRef.current.clear();
        clearPlayedKeys(packId);
        available = [...pool];
      }

      const target = available[Math.floor(Math.random() * available.length)];
      const targetKey = trackDedupeKey(target);
      usedKeysRef.current.add(targetKey);
      savePlayedKeys(packId, usedKeysRef.current);
      setPlayedCounts((prev) => ({ ...prev, [packId]: usedKeysRef.current.size }));

      // Prefer distractors we haven't just shown to keep choices feeling fresh
      const nonTarget = pool.filter((t) => trackDedupeKey(t) !== targetKey);
      const freshDistractors = shuffle(
        nonTarget.filter((t) => !recentDistractorsRef.current.has(trackDedupeKey(t))),
      );
      const fallbackDistractors = shuffle(
        nonTarget.filter((t) => recentDistractorsRef.current.has(trackDedupeKey(t))),
      );
      const distractors = [...freshDistractors, ...fallbackDistractors].slice(0, 2);

      // Keep rolling window of last 8 distractors
      if (recentDistractorsRef.current.size > 10) {
        recentDistractorsRef.current.clear();
      }
      for (const d of distractors) {
        recentDistractorsRef.current.add(trackDedupeKey(d));
      }

      const options = shuffle([target, ...distractors]);

      setCurrentTrack(target);
      setChoices(options);
      setRoundNum((r) => r + 1);
      setLocked4([false, false, false, false]);
      locked4Ref.current = [false, false, false, false];
      setPicked4([null, null, null, null]);
      setRevealWinnerIdx(null);
      setElapsed(0);
      setPhase('playing');
      onScoreRef.current(scoresRef.current.p1, scoresRef.current.p2, 'Listen & Guess from 3 Choices!');
      onMultiScoreRef.current?.([...scores4Ref.current], 'Listen & Guess from 3 Choices!');

      const el = audioElRef.current;
      if (el) {
        el.pause();
        el.src = target.preview;
        el.currentTime = 0;
        el.play()
          .then(() => {
            setIsPlaying(true);
            setNeedsTapToPlay(false);
          })
          .catch(() => {
            setIsPlaying(false);
            setNeedsTapToPlay(true);
          });
      }

      if (modeRef.current === 'vs_cpu' && playerCountRef.current === 2) {
        const delayMs = 3800 + Math.random() * 6800;
        cpuTimerRef.current = window.setTimeout(() => {
          if (phaseRef.current !== 'playing' || doneRef.current || locked4Ref.current[1]) return;
          const isRight = Math.random() < 0.72;
          const choice = isRight
            ? target
            : options.find((o) => o.id !== target.id) ?? options[0];
          handleGuessByIdx(1, choice.id);
        }, delayMs);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [clearTimers],
  );

  const PLAYER_LABELS = ['P1 Blue', 'P2 Red', 'P3 Green', 'P4 Yellow'];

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

      let hint = 'Time / All Missed!';
      if (winnerIdx !== 'none') {
        if (team2v2) {
          const isBlue = winnerIdx === 0 || winnerIdx === 2;
          hint = `${isBlue ? 'Team Blue' : 'Team Red'} (${PLAYER_LABELS[winnerIdx]}) +1!`;
        } else if (pc > 2) {
          hint = `${PLAYER_LABELS[winnerIdx]} Guessed Right! +1`;
        } else {
          hint =
            winnerIdx === 0
              ? 'Blue Guessed Right! +1'
              : `${modeRef.current === 'vs_cpu' ? 'CPU' : 'Red'} Guessed Right! +1`;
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
            stopPreview();
            const indices = Array.from({ length: pc }, (_, i) => i).sort(
              (a, b) => newScores4[b] - newScores4[a],
            );
            const placements = indices.map((pIdx, rank) => ({
              playerIndex: pIdx,
              placement: (rank + 1) as 1 | 2 | 3 | 4,
              score: newScores4[pIdx],
            }));
            const champ = PLAYER_LABELS[indices[0]];
            onMultiGameOverRef.current?.(placements, `${champ} Is the Music Master!`);
            return;
          }
          startRound();
          return;
        }

        if (newScores.p1 >= WIN_SCORE || newScores.p2 >= WIN_SCORE) {
          doneRef.current = true;
          stopPreview();
          const finalWinner: 1 | 2 = newScores.p1 >= WIN_SCORE ? 1 : 2;
          const msg = team2v2
            ? `${finalWinner === 1 ? 'Team Blue (P1+P3)' : 'Team Red (P2+P4)'} Music Masters!`
            : `${finalWinner === 1 ? 'Blue' : modeRef.current === 'vs_cpu' ? 'CPU' : 'Red'} Is the Music Master!`;
          onGameOverRef.current(finalWinner, msg, newScores.p1, newScores.p2);
        } else {
          startRound();
        }
      }, 2400);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [clearTimers, startRound, stopPreview],
  );

  const handleGuessByIdx = useCallback(
    (pIdx: 0 | 1 | 2 | 3, trackId: number) => {
      if (phaseRef.current !== 'playing' || doneRef.current) return;
      if (locked4Ref.current[pIdx]) return;
      const target = currentRef.current;
      if (!target) return;

      audioRef.current.unlock();
      setPicked4((prev) => {
        const next: [number | null, number | null, number | null, number | null] = [...prev];
        next[pIdx] = trackId;
        return next;
      });

      if (trackId === target.id) {
        audioRef.current.playPowerup();
        const isBlueSide = isTeam2v2Ref.current
          ? pIdx === 0 || pIdx === 2
          : pIdx === 0;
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
        const pc = playerCountRef.current;
        const allLocked = nextLocked.slice(0, pc).every(Boolean);
        if (allLocked) {
          revealAndAdvance('none', scoresRef.current, scores4Ref.current);
        }
      }
    },
    [revealAndAdvance],
  );

  // Trigger reveal automatically when 30s preview finishes
  useEffect(() => {
    if (phase === 'playing' && elapsed >= PREVIEW_SECONDS - 0.15 && !doneRef.current) {
      revealAndAdvance('none', scoresRef.current, scores4Ref.current);
    }
  }, [elapsed, phase, revealAndAdvance]);

  const beginWithPool = useCallback(
    (pack: SongPack, tracks: DeezerTrack[]) => {
      activePackIdRef.current = pack.id;
      poolRef.current = tracks;
      setPoolSize(tracks.length);
      usedKeysRef.current = loadPlayedKeys(pack.id);
      recentDistractorsRef.current.clear();
      setScores({ p1: 0, p2: 0 });
      scoresRef.current = { p1: 0, p2: 0 };
      setScores4([0, 0, 0, 0]);
      scores4Ref.current = [0, 0, 0, 0];
      setRoundNum(0);
      startRound(tracks);
    },
    [startRound],
  );

  const loadPackAndStart = async (pack: SongPack) => {
    audioRef.current.unlock();
    audioRef.current.playUiClick();
    const myToken = ++loadTokenRef.current;

    setGenre(pack);
    setPhase('loading');
    setErrorMsg('');
    setPoolSize(0);
    onScoreRef.current(0, 0, `Loading ${pack.label} from Deezer...`);

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setErrorMsg('You appear to be offline. Guess the Song needs an internet connection to stream free 30-second Deezer previews.');
      setPhase('error');
      return;
    }

    try {
      const orderedUrls = pack.shuffleUrls ? shuffle(pack.urls) : [...pack.urls];
      const firstBatch = orderedUrls.slice(0, FIRST_WAVE_SIZE);
      const restBatch = orderedUrls.slice(FIRST_WAVE_SIZE);

      const tracks = await fetchTracksFromUrls(firstBatch);
      if (myToken !== loadTokenRef.current) return;

      if (tracks.length < 3) {
        throw new Error('Not enough playable song previews found for this pack.');
      }

      beginWithPool(pack, tracks);

      // Silently expand pool with remaining URLs in the background so songs never run dry!
      if (restBatch.length > 0) {
        void fetchTracksFromUrls(restBatch).then((extra) => {
          if (myToken !== loadTokenRef.current || extra.length === 0) return;
          const merged = dedupeTracks([...poolRef.current, ...extra]);
          poolRef.current = merged;
          setPoolSize(merged.length);
        });
      }
    } catch (err) {
      if (myToken !== loadTokenRef.current) return;
      setErrorMsg(err instanceof Error ? err.message : 'Could not load songs from Deezer.');
      setPhase('error');
      onScoreRef.current(0, 0, 'Online Connection Required');
    }
  };

  const handleCustomSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) return;

    audioRef.current.unlock();
    audioRef.current.playUiClick();
    const myToken = ++loadTokenRef.current;

    const tempPack: SongPack = {
      id: `custom_${trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
      tab: 'artists',
      label: trimmed,
      emoji: '🔎',
      subtitle: 'Custom Search',
      accent: '#A855F7',
      urls: [],
    };
    setGenre(tempPack);
    setPhase('loading');
    setErrorMsg('');
    setPoolSize(0);
    onScoreRef.current(0, 0, `Searching "${trimmed}" on Deezer...`);

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setErrorMsg('You appear to be offline. Connect to the internet to search Deezer previews.');
      setPhase('error');
      return;
    }

    try {
      const { tracks, displayTitle } = await searchCustomPack(trimmed);
      if (myToken !== loadTokenRef.current) return;

      if (tracks.length < 3) {
        throw new Error(`Found fewer than 3 playable previews for "${trimmed}". Try another artist or genre.`);
      }
      const finalPack: SongPack = { ...tempPack, label: displayTitle };
      setGenre(finalPack);
      beginWithPool(finalPack, tracks);
    } catch (err) {
      if (myToken !== loadTokenRef.current) return;
      setErrorMsg(err instanceof Error ? err.message : 'Could not search Deezer right now.');
      setPhase('error');
    }
  };

  const handleResetHistory = () => {
    audioRef.current.playUiClick();
    clearPlayedKeys();
    usedKeysRef.current.clear();
    setPlayedCounts({});
  };

  const togglePlayback = () => {
    const el = audioElRef.current;
    if (!el || !currentTrack) return;
    audioRef.current.unlock();
    if (el.paused) {
      el.play()
        .then(() => {
          setIsPlaying(true);
          setNeedsTapToPlay(false);
        })
        .catch(() => setNeedsTapToPlay(true));
    } else {
      el.pause();
      setIsPlaying(false);
    }
  };

  const totalPlayedCount = useMemo(
    () => Object.values(playedCounts).reduce((sum, n) => sum + n, 0),
    [playedCounts],
  );

  const CORNER_BTNS = [
    'bg-sky-500/90 hover:bg-sky-400 text-zinc-950 border-zinc-950',
    'bg-rose-500/90 hover:bg-rose-400 text-white border-zinc-950',
    'bg-emerald-500/90 hover:bg-emerald-400 text-zinc-950 border-zinc-950',
    'bg-amber-400/90 hover:bg-amber-300 text-zinc-950 border-zinc-950',
  ];

  const renderChoicesByIdx = (pIdx: 0 | 1 | 2 | 3, compact = false) => {
    const isLocked = locked4[pIdx];
    const myPick = picked4[pIdx];

    return (
      <div className={`w-full ${compact ? 'flex flex-col gap-1' : 'grid grid-cols-3 gap-1.5 sm:gap-2'}`}>
        {choices.map((opt, idx) => {
          const isCorrect = currentTrack && opt.id === currentTrack.id;
          const didPick = myPick === opt.id;
          const revealed = phase === 'reveal';

          let cls = CORNER_BTNS[pIdx];
          if (revealed) {
            if (isCorrect) {
              cls = 'bg-emerald-400 text-zinc-950 border-zinc-950 ring-2 ring-white';
            } else if (didPick) {
              cls = 'bg-zinc-700 text-rose-300 border-zinc-950 opacity-75';
            } else {
              cls = 'bg-slate-800/80 text-slate-400 border-slate-700 opacity-55';
            }
          } else if (isLocked) {
            cls = didPick
              ? 'bg-rose-950/90 text-rose-300 border-rose-500/70'
              : 'bg-slate-800/70 text-slate-400 border-slate-700 opacity-60';
          }

          return (
            <button
              key={`${pIdx}-${opt.id}-${idx}`}
              type="button"
              disabled={phase !== 'playing' || isLocked}
              onPointerDown={(e) => {
                e.preventDefault();
                handleGuessByIdx(pIdx, opt.id);
              }}
              className={`${
                compact ? 'min-h-[36px] px-2 py-1 text-left items-start' : 'min-h-[62px] sm:min-h-[70px] px-1.5 py-1.5 items-center text-center'
              } rounded-xl border-[2.5px] shadow-[0_2px_0_#111] active:translate-y-0.5 flex flex-col justify-center leading-tight cursor-pointer disabled:cursor-default transition-colors ${cls}`}
            >
              <span className={`font-display font-bold ${compact ? 'text-[10px] line-clamp-1' : 'text-[11px] sm:text-xs line-clamp-2'} w-full`}>
                {opt.title}
              </span>
              <span className={`text-[9px] opacity-85 line-clamp-1 w-full ${compact ? '' : 'sm:text-[10px] mt-0.5'}`}>
                {opt.artist}
              </span>
            </button>
          );
        })}
      </div>
    );
  };

  if (phase === 'pick_genre' || phase === 'loading' || phase === 'error') {
    return (
      <div className="w-full h-full flex items-center justify-center p-2.5 sm:p-3 overflow-hidden">
        <div className="w-full max-w-lg max-h-full flex flex-col rounded-[28px] bg-white border-[4px] border-[#232A32] shadow-[0_8px_0_#232A32] p-4 sm:p-5 text-center gap-3 overflow-hidden text-[#232A32]">
          {/* Header */}
          <div className="flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 text-left">
              <div className="w-11 h-11 rounded-2xl bg-[#9333EA] border-[3px] border-[#232A32] shadow-[0_3px_0_#232A32] flex items-center justify-center shrink-0">
                <Music2 className="w-6 h-6 text-white" />
              </div>
              <div>
                <h2 className="font-display font-black text-lg sm:text-xl text-[#232A32] leading-none">
                  Guess the Song
                </h2>
                <p className="text-[10px] font-display font-bold text-[#9333EA] mt-1">
                  ONLINE · 30s Previews · First to {WIN_SCORE}
                </p>
              </div>
            </div>
            {totalPlayedCount > 0 && phase === 'pick_genre' && (
              <button
                type="button"
                onClick={handleResetHistory}
                title="Reset played songs history so all songs can appear again"
                className="px-2.5 py-1.5 rounded-full bg-[#EAF2FA] hover:bg-slate-200 border-2 border-[#232A32] text-[10px] font-display font-bold text-[#232A32] flex items-center gap-1 cursor-pointer shrink-0 shadow-[0_2px_0_#232A32]"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset ({totalPlayedCount})</span>
              </button>
            )}
          </div>

          {/* Custom Search Bar */}
          <form onSubmit={handleCustomSearch} className="flex gap-1.5 shrink-0">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search any artist, era, or genre..."
                disabled={phase === 'loading'}
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#0B111A] border-[2.5px] border-zinc-950 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
              />
            </div>
            <button
              type="submit"
              disabled={phase === 'loading' || !searchQuery.trim()}
              className="px-3.5 py-2 rounded-xl bg-[#FFC107] hover:bg-amber-300 disabled:opacity-45 text-zinc-950 font-display font-bold text-xs border-[2.5px] border-zinc-950 shadow-[0_3px_0_#111] active:translate-y-0.5 cursor-pointer shrink-0"
            >
              Play
            </button>
          </form>

          {phase === 'loading' && (
            <div className="py-10 flex flex-col items-center gap-3">
              <Disc3 className="w-12 h-12 text-sky-400 animate-spin" />
              <div className="font-display font-bold text-sm text-white">
                Loading {genre.label} previews...
              </div>
              <div className="text-[11px] font-mono text-slate-400">
                Pulling big non-repeating track pool from Deezer
              </div>
            </div>
          )}

          {phase === 'error' && (
            <div className="rounded-2xl bg-rose-950/70 border-2 border-rose-500/80 p-4 space-y-3 shrink-0">
              <div className="flex items-center justify-center gap-2 text-rose-300 font-display font-bold text-sm">
                <WifiOff className="w-5 h-5" />
                <span>Can’t Load Songs</span>
              </div>
              <p className="text-xs text-rose-100/90 leading-relaxed">{errorMsg}</p>
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => (genre.id.startsWith('custom_') ? handleCustomSearch() : loadPackAndStart(genre))}
                  className="px-4 py-2 rounded-xl bg-[#FFC107] hover:bg-amber-300 text-zinc-950 font-display font-bold text-xs border-[2.5px] border-zinc-950 shadow-[0_3px_0_#111] cursor-pointer inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPhase('pick_genre')}
                  className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-display font-bold text-xs border-[2px] border-white/20 cursor-pointer"
                >
                  Back
                </button>
              </div>
            </div>
          )}

          {/* Category Tabs */}
          {phase !== 'loading' && (
            <>
              <div className="grid grid-cols-3 gap-1.5 bg-[#0B111A] p-1 rounded-2xl border-[2.5px] border-zinc-950 shrink-0">
                {TABS.map((t) => {
                  const active = activeTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        audioRef.current.playUiClick();
                        setActiveTab(t.id);
                      }}
                      className={`py-1.5 px-2 rounded-xl font-display font-bold text-[11px] sm:text-xs transition-colors cursor-pointer ${
                        active
                          ? 'bg-gradient-to-r from-violet-500 to-fuchsia-500 text-white shadow-[0_2px_0_#111]'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>

              {/* Scrollable Pack Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 overflow-y-auto pr-0.5 pb-1 min-h-0 flex-1">
                {visiblePacks.map((pack) => {
                  const played = playedCounts[pack.id] ?? 0;
                  return (
                    <button
                      key={pack.id}
                      type="button"
                      onClick={() => loadPackAndStart(pack)}
                      className="py-2.5 px-2 rounded-2xl bg-[#F7FAFD] hover:bg-[#EAF2FA] border-[3px] border-[#232A32] shadow-[0_3px_0_#232A32] active:translate-y-0.5 flex flex-col items-center gap-0.5 cursor-pointer relative overflow-hidden"
                    >
                      <span
                        className="absolute top-0 inset-x-0 h-1.5"
                        style={{ backgroundColor: pack.accent ?? '#A855F7' }}
                      />
                      <span className="text-xl leading-none mt-1">{pack.emoji}</span>
                      <span className="font-display font-bold text-xs text-[#232A32] leading-tight mt-0.5">
                        {pack.label}
                      </span>
                      <span className="text-[9px] font-display font-bold text-slate-500 truncate max-w-full">
                        {played > 0 ? `${played} played` : pack.subtitle ?? 'Deezer Hits'}
                      </span>
                    </button>
                  );
                })}
              </div>

              <p className="text-[10px] text-slate-500 shrink-0">
                Played songs are saved so rematches keep serving fresh tracks · No downloads needed.
              </p>
            </>
          )}
        </div>
      </div>
    );
  }

  const remaining = Math.max(0, Math.ceil(PREVIEW_SECONDS - elapsed));
  const progress = Math.min(1, elapsed / PREVIEW_SECONDS);

  const showDual = (isMulti || mode === 'local_2p') && flipTopPlayer;

  const renderSongHalf = (flipped: boolean) => (
    <div
      className={`flex-1 min-h-0 w-full flex flex-col items-center justify-center gap-1 sm:gap-1.5 px-2 py-1 overflow-hidden ${
        flipped ? 'rotate-180' : ''
      }`}
    >
      {/* Mystery Spinning Vinyl / Revealed Album Cover */}
      <div
        className={`relative shrink-0 flex items-center justify-center ${
          showDual
            ? isMulti
              ? 'w-16 h-16 sm:w-24 sm:h-24'
              : 'w-20 h-20 sm:w-28 sm:h-28'
            : isMulti
              ? 'w-24 h-24 sm:w-36 sm:h-36'
              : 'w-32 h-32 sm:w-44 sm:h-44'
        }`}
      >
        <svg viewBox="0 0 120 120" className="absolute inset-0 w-full h-full -rotate-90">
          <circle cx="60" cy="60" r="56" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="6" />
          <circle
            cx="60"
            cy="60"
            r="56"
            fill="none"
            stroke={phase === 'reveal' ? '#4ADE80' : '#FACC15'}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={2 * Math.PI * 56}
            strokeDashoffset={2 * Math.PI * 56 * progress}
          />
        </svg>

        {phase === 'reveal' && currentTrack?.cover ? (
          <img
            src={currentTrack.cover}
            alt={currentTrack.title}
            referrerPolicy="no-referrer"
            className={`${
              showDual
                ? isMulti
                  ? 'w-12 h-12 sm:w-20 sm:h-20'
                  : 'w-16 h-16 sm:w-22 sm:h-22'
                : isMulti
                  ? 'w-20 h-20 sm:w-28 sm:h-28'
                  : 'w-24 h-24 sm:w-36 sm:h-36'
            } rounded-xl sm:rounded-2xl object-cover border-[3px] border-white shadow-[0_4px_14px_rgba(0,0,0,0.6)]`}
          />
        ) : (
          <div
            className={`${
              showDual
                ? isMulti
                  ? 'w-12 h-12 sm:w-20 sm:h-20'
                  : 'w-16 h-16 sm:w-22 sm:h-22'
                : isMulti
                  ? 'w-20 h-20 sm:w-28 sm:h-28'
                  : 'w-24 h-24 sm:w-36 sm:h-36'
            } rounded-full bg-zinc-950 border-[3px] border-slate-700 flex items-center justify-center shadow-[0_4px_14px_rgba(0,0,0,0.6)] ${
              isPlaying ? 'animate-spin' : ''
            }`}
            style={{ animationDuration: '4.5s' }}
          >
            <div className="w-2/3 h-2/3 rounded-full border-2 border-white/10 flex items-center justify-center">
              <div className="w-2/3 h-2/3 rounded-full bg-gradient-to-br from-fuchsia-500 via-amber-400 to-sky-400 border-[2px] border-zinc-950 flex items-center justify-center">
                <span className={`font-display font-black ${showDual ? 'text-xs sm:text-base' : 'text-lg sm:text-2xl'} text-zinc-950`}>
                  ?
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Live Status / Song Reveal */}
      {phase === 'reveal' && currentTrack ? (
        <div className="text-center px-2 z-10 max-w-full leading-tight">
          <div
            className={`font-display font-black text-[10px] sm:text-xs uppercase tracking-wider ${
              revealWinnerIdx === 'none' || revealWinnerIdx === null
                ? 'text-amber-300'
                : isTeam2v2
                  ? revealWinnerIdx === 0 || revealWinnerIdx === 2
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
                ? `${revealWinnerIdx === 0 || revealWinnerIdx === 2 ? 'TEAM BLUE' : 'TEAM RED'} (${PLAYER_LABELS[revealWinnerIdx]}) +1!`
                : isMulti
                  ? `${PLAYER_LABELS[revealWinnerIdx]} +1 POINT!`
                  : revealWinner === 1
                    ? 'BLUE +1 POINT!'
                    : `${mode === 'vs_cpu' ? 'CPU' : 'RED'} +1 POINT!`}
          </div>
          <div className="font-display font-bold text-xs sm:text-base text-white leading-tight truncate max-w-[260px] sm:max-w-sm">
            {currentTrack.title}
          </div>
          <div className="text-[10px] sm:text-xs text-slate-300 truncate max-w-[260px] sm:max-w-sm">
            {currentTrack.artist}
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-0.5 z-10 text-center">
          <div className="text-[10px] sm:text-[11px] font-mono text-slate-200 font-bold">
            {genre.emoji} {genre.label} · RD {roundNum} · {remaining}s
          </div>
          {!isMulti && (lockedOut.p1 || lockedOut.p2) && (
            <div className="text-[10px] sm:text-[11px] font-mono text-amber-300 font-bold">
              {lockedOut.p1 && !lockedOut.p2
                ? 'Blue missed — Red can steal!'
                : `${mode === 'vs_cpu' ? 'CPU' : 'Red'} missed — Blue can steal!`}
            </div>
          )}
        </div>
      )}

      {/* Subtle Animated Equalizer Bars */}
      {!showDual && (
        <div className="flex items-end gap-1 h-3.5 opacity-80">
          {[0.4, 0.9, 0.6, 1, 0.5, 0.85, 0.45, 0.75, 0.55].map((h, i) => (
            <div
              key={i}
              className={`w-1.5 rounded-full transition-all duration-150 ${
                isPlaying ? 'bg-gradient-to-t from-sky-400 to-fuchsia-400 animate-pulse' : 'bg-slate-600'
              }`}
              style={{
                height: isPlaying ? `${Math.round(h * 14)}px` : '4px',
                animationDelay: `${i * 90}ms`,
              }}
            />
          ))}
        </div>
      )}
    </div>
  );

  const centerControls = (
    <div className="shrink-0 w-full flex items-center justify-center flex-wrap gap-1.5 px-2 py-1 bg-black/40 border-y border-white/15 text-[10px] sm:text-[11px] font-mono text-slate-200 z-10">
      {needsTapToPlay ? (
        <button
          type="button"
          onClick={togglePlayback}
          className="px-3 py-1 rounded-xl bg-[#FFC107] hover:bg-amber-300 text-zinc-950 font-display font-bold text-xs border-2 border-zinc-950 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Play className="w-3.5 h-3.5 fill-zinc-950" />
          <span>Tap to Play!</span>
        </button>
      ) : (
        <>
          <button
            type="button"
            onClick={togglePlayback}
            className="px-2.5 py-0.5 rounded-lg bg-white/15 hover:bg-white/25 border border-white/20 text-white font-display font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer"
          >
            {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>
          <button
            type="button"
            onClick={() => revealAndAdvance('none', scoresRef.current, scores4Ref.current)}
            className="px-2.5 py-0.5 rounded-lg bg-white/15 hover:bg-white/25 border border-white/20 text-white font-display font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer"
          >
            <SkipForward className="w-3 h-3" />
            <span>Skip</span>
          </button>
        </>
      )}
      {poolSize > 0 && (
        <span className="px-1.5 py-0.5 rounded-lg bg-emerald-500/20 border border-emerald-400/35 text-emerald-300 font-bold tabular-nums text-[9px] sm:text-[10px]">
          {poolSize} songs
        </span>
      )}
      <button
        type="button"
        onClick={() => {
          loadTokenRef.current += 1;
          clearTimers();
          stopPreview();
          setPhase('pick_genre');
        }}
        className="px-2 py-0.5 rounded-lg bg-white/15 hover:bg-white/25 border border-white/20 text-[10px] font-bold cursor-pointer"
      >
        Packs
      </button>
    </div>
  );

  const centerDeck = (
    <div className="w-full h-full flex flex-col items-stretch justify-between bg-gradient-to-b from-[#EDE9FE] via-[#EAF2FA] to-[#E0F2FE] rounded-[28px] border-[4px] border-[#232A32] shadow-[0_6px_0_#232A32] relative overflow-hidden text-[#232A32]">
      {showDual ? (
        <>
          {renderSongHalf(true)}
          {centerControls}
          {renderSongHalf(false)}
        </>
      ) : (
        <>
          {centerControls}
          {renderSongHalf(false)}
        </>
      )}
    </div>
  );

  if (isMulti && (playerCount === 3 || playerCount === 4)) {
    const cornerLabel = (idx: 0 | 1 | 2 | 3) => (
      <div className="flex items-center justify-between text-[9px] font-mono text-slate-300 px-0.5">
        <span>{locked4[idx] ? 'LOCKED!' : 'PICK SONG'}</span>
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
            {renderChoicesByIdx(0, true)}
          </div>,
          <div key="p2" className="w-full space-y-1">
            {cornerLabel(1)}
            {renderChoicesByIdx(1, playerCount === 4)}
          </div>,
          <div key="p3" className="w-full space-y-1">
            {cornerLabel(2)}
            {renderChoicesByIdx(2, true)}
          </div>,
          <div key="p4" className="w-full space-y-1">
            {cornerLabel(3)}
            {renderChoicesByIdx(3, true)}
          </div>,
        ]}
        centerContent={centerDeck}
      />
    );
  }

  return (
    <SplitPhoneFrame
      mode={mode}
      flipTopPlayer={flipTopPlayer}
      cpuLabel={`CPU DJ · ${lockedOut.p2 ? 'MISSED!' : 'LISTENING...'}`}
      topControls={renderChoicesByIdx(1, false)}
      bottomControls={renderChoicesByIdx(0, false)}
      centerContent={centerDeck}
    />
  );
};
