import React from 'react';
import { Crown, Play, RotateCcw, Swords, Trophy, Users } from 'lucide-react';
import { PLAYER_COLORS } from '../../data/gamesCatalog';

export type MultiDuelFormat = 'bracket' | 'teams_2v2';

export interface MultiMatchSlot {
  id: string;
  label: string;
  /** 0-based player index (0=P1 Blue, 1=P2 Red, 2=P3 Green, 3=P4 Yellow) */
  bottomIdx: number;
  topIdx: number;
}

export interface MultiDuelState {
  format: MultiDuelFormat;
  playerCount: 3 | 4;
  matches: MultiMatchSlot[];
  matchIndex: number;
  /** Wins per player index (length 4) */
  wins: number[];
  /** Point differential tie-breaker per player index */
  diff: number[];
  /** Track winners of SF1 and SF2 in 4P bracket */
  sfWinners: (number | null)[];
  phase: 'intro' | 'playing' | 'between' | 'done';
  lastWinnerLabel?: string;
}

export function getPlayerColor(idx: number) {
  return PLAYER_COLORS[idx] ?? PLAYER_COLORS[0];
}

export function createInitialMultiDuelState(
  playerCount: 3 | 4,
  format?: MultiDuelFormat,
): MultiDuelState {
  if (playerCount === 3) {
    return {
      format: 'bracket',
      playerCount: 3,
      matches: [
        { id: 'r1', label: 'Match 1 of 3', bottomIdx: 0, topIdx: 1 },
        { id: 'r2', label: 'Match 2 of 3', bottomIdx: 1, topIdx: 2 },
        { id: 'r3', label: 'Match 3 of 3', bottomIdx: 2, topIdx: 0 },
      ],
      matchIndex: 0,
      wins: [0, 0, 0, 0],
      diff: [0, 0, 0, 0],
      sfWinners: [null, null],
      phase: 'intro',
    };
  }

  const effectiveFormat: MultiDuelFormat = format ?? 'teams_2v2';
  if (effectiveFormat === 'teams_2v2') {
    return {
      format: 'teams_2v2',
      playerCount: 4,
      matches: [{ id: 'team', label: '2v2 Team Duel', bottomIdx: 0, topIdx: 1 }],
      matchIndex: 0,
      wins: [0, 0, 0, 0],
      diff: [0, 0, 0, 0],
      sfWinners: [null, null],
      phase: 'intro',
    };
  }

  return {
    format: 'bracket',
    playerCount: 4,
    matches: [
      { id: 'sf1', label: 'Semifinal 1', bottomIdx: 0, topIdx: 1 },
      { id: 'sf2', label: 'Semifinal 2', bottomIdx: 2, topIdx: 3 },
      { id: 'final', label: 'Grand Final', bottomIdx: 0, topIdx: 2 },
    ],
    matchIndex: 0,
    wins: [0, 0, 0, 0],
    diff: [0, 0, 0, 0],
    sfWinners: [null, null],
    phase: 'intro',
  };
}

export function advanceMultiDuelState(
  prev: MultiDuelState,
  matchWinner: 1 | 2 | 'draw',
  p1Score: number,
  p2Score: number,
): MultiDuelState {
  const slot = prev.matches[prev.matchIndex];
  const wins = [...prev.wins];
  const diff = [...prev.diff];
  const sfWinners = [...prev.sfWinners];

  const bottomPlayer = slot.bottomIdx;
  const topPlayer = slot.topIdx;

  diff[bottomPlayer] += p1Score - p2Score;
  diff[topPlayer] += p2Score - p1Score;

  let winnerIdx: number | null = null;
  let lastWinnerLabel = 'Draw!';

  if (matchWinner === 1) {
    winnerIdx = bottomPlayer;
    wins[bottomPlayer] += 1;
    lastWinnerLabel = `${getPlayerColor(bottomPlayer).label} won!`;
  } else if (matchWinner === 2) {
    winnerIdx = topPlayer;
    wins[topPlayer] += 1;
    lastWinnerLabel = `${getPlayerColor(topPlayer).label} won!`;
  } else {
    // Draw gives both players half a point or advances bottom seat cleanly in 4P SF
    wins[bottomPlayer] += 0.5;
    wins[topPlayer] += 0.5;
    winnerIdx = p1Score >= p2Score ? bottomPlayer : topPlayer;
    lastWinnerLabel = `Draw! ${getPlayerColor(winnerIdx).label} edges tiebreak`;
  }

  const nextMatches = [...prev.matches];
  if (prev.playerCount === 4 && prev.format === 'bracket') {
    if (prev.matchIndex === 0) {
      sfWinners[0] = winnerIdx;
    } else if (prev.matchIndex === 1) {
      sfWinners[1] = winnerIdx;
      nextMatches[2] = {
        id: 'final',
        label: 'Grand Final',
        bottomIdx: sfWinners[0] ?? 0,
        topIdx: sfWinners[1] ?? 2,
      };
    }
  }

  const nextIdx = prev.matchIndex + 1;
  const done = nextIdx >= nextMatches.length;

  return {
    ...prev,
    matches: nextMatches,
    matchIndex: done ? prev.matchIndex : nextIdx,
    wins,
    diff,
    sfWinners,
    phase: done ? 'done' : 'between',
    lastWinnerLabel,
  };
}

export function computeMultiPlacements(state: MultiDuelState): {
  playerIndex: number;
  placement: 1 | 2 | 3 | 4;
  score: number;
  isWinner: boolean;
}[] {
  if (state.format === 'teams_2v2' && state.playerCount === 4) {
    // Team Blue = P1(0) & P3(2); Team Red = P2(1) & P4(3)
    const blueWon = state.wins[0] > state.wins[1];
    const tie = state.wins[0] === state.wins[1];
    return [0, 1, 2, 3].map((pIdx) => {
      const isBlue = pIdx === 0 || pIdx === 2;
      const won = tie || (isBlue ? blueWon : !blueWon);
      return {
        playerIndex: pIdx,
        placement: won ? 1 : 3,
        score: isBlue ? state.wins[0] : state.wins[1],
        isWinner: won,
      };
    });
  }

  const indices = Array.from({ length: state.playerCount }, (_, i) => i);
  const ranked = indices.sort((a, b) => {
    if (state.wins[b] !== state.wins[a]) return state.wins[b] - state.wins[a];
    return state.diff[b] - state.diff[a];
  });

  // In 4P knockout, ensure the Grand Final winner is guaranteed #1 and loser #2
  if (state.playerCount === 4 && state.format === 'bracket') {
    const finalSlot = state.matches[2];
    const fBottom = finalSlot.bottomIdx;
    const fTop = finalSlot.topIdx;
    const ordered = [
      ...ranked.filter((i) => i === fBottom || i === fTop).sort((a, b) => {
        if (state.wins[b] !== state.wins[a]) return state.wins[b] - state.wins[a];
        return state.diff[b] - state.diff[a];
      }),
      ...ranked.filter((i) => i !== fBottom && i !== fTop),
    ];
    return ordered.map((pIdx, rank) => ({
      playerIndex: pIdx,
      placement: (rank + 1) as 1 | 2 | 3 | 4,
      score: Math.round(state.wins[pIdx] * 10) / 10,
      isWinner: rank === 0,
    }));
  }

  const topWins = state.wins[ranked[0]];
  return ranked.map((pIdx, rank) => ({
    playerIndex: pIdx,
    placement: (rank + 1) as 1 | 2 | 3 | 4,
    score: Math.round(state.wins[pIdx] * 10) / 10,
    isWinner: state.wins[pIdx] === topWins && rank === 0 || (state.wins[pIdx] === topWins && state.diff[pIdx] === state.diff[ranked[0]]),
  }));
}

interface MultiDuelOverlayProps {
  gameTitle: string;
  state: MultiDuelState;
  onStartMatch: () => void;
  onSelectFormat?: (fmt: MultiDuelFormat) => void;
  onRestartTournament: () => void;
  onExit: () => void;
}

export const MultiDuelOverlay: React.FC<MultiDuelOverlayProps> = ({
  gameTitle,
  state,
  onStartMatch,
  onSelectFormat,
  onExit,
}) => {
  const slot = state.matches[state.matchIndex];
  const bottomCol = getPlayerColor(slot.bottomIdx);
  const topCol = getPlayerColor(slot.topIdx);
  const isIntro = state.phase === 'intro';

  return (
    <div className="fixed inset-0 z-40 bg-[#232A32]/50 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="w-full max-w-md bg-white text-[#232A32] border-[4px] border-[#232A32] rounded-[30px] overflow-hidden shadow-[0_10px_0_#232A32] animate-pop-in">
        {/* Header */}
        <div className="px-5 py-4 bg-[#F5B422] text-[#232A32] border-b-[4px] border-[#232A32] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white border-[3px] border-[#232A32] shadow-[0_2px_0_#232A32] flex items-center justify-center shrink-0">
              {state.format === 'teams_2v2' ? (
                <Users className="w-5 h-5 text-[#232A32]" />
              ) : (
                <Trophy className="w-5 h-5 text-[#232A32]" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-display font-bold uppercase tracking-wider text-[#232A32]/75">
                {state.playerCount === 3
                  ? '3-Player Round-Robin'
                  : state.format === 'teams_2v2'
                    ? '4-Player 2v2 Teams'
                    : '4-Player Knockout Bracket'}
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-bold leading-none truncate">
                {gameTitle}
              </h2>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-white text-[#232A32] border-[2.5px] border-[#232A32] font-display font-bold text-xs shrink-0 shadow-[0_2px_0_#232A32]">
            {slot.label}
          </span>
        </div>

        <div className="p-5 space-y-4 bg-[#F7FAFD]">
          {state.lastWinnerLabel && !isIntro && (
            <div className="px-3 py-2 rounded-2xl bg-[#58B847]/15 border-[2.5px] border-[#58B847] text-[#232A32] text-xs font-display font-bold text-center">
              Previous result: {state.lastWinnerLabel}
            </div>
          )}

          {/* 4P Format Toggle on Intro */}
          {isIntro && state.playerCount === 4 && onSelectFormat && (
            <div className="grid grid-cols-2 gap-2 p-1.5 bg-[#EAF2FA] border-[3px] border-[#232A32] rounded-2xl">
              <button
                type="button"
                onClick={() => onSelectFormat('bracket')}
                className={`py-2 px-2 rounded-xl text-xs font-display font-bold cursor-pointer flex items-center justify-center gap-1.5 border-2 ${
                  state.format === 'bracket'
                    ? 'bg-[#F5B422] text-[#232A32] border-[#232A32] shadow-[0_2px_0_#232A32]'
                    : 'border-transparent text-slate-600 hover:text-[#232A32]'
                }`}
              >
                <Crown className="w-3.5 h-3.5" />
                <span>4P Bracket (1v1)</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectFormat('teams_2v2')}
                className={`py-2 px-2 rounded-xl text-xs font-display font-bold cursor-pointer flex items-center justify-center gap-1.5 border-2 ${
                  state.format === 'teams_2v2'
                    ? 'bg-[#1DA1E8] text-white border-[#232A32] shadow-[0_2px_0_#232A32]'
                    : 'border-transparent text-slate-600 hover:text-[#232A32]'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>2v2 Teams</span>
              </button>
            </div>
          )}

          {/* Active Matchup Card */}
          <div className="rounded-2xl bg-[#EAF2FA] border-[3px] border-[#232A32] p-4 flex items-center justify-between gap-2 shadow-[0_3px_0_#232A32]">
            <div className="flex-1 flex flex-col items-center gap-1.5">
              <span
                className="px-3 py-1.5 rounded-xl border-[3px] border-[#232A32] font-display font-black text-base sm:text-lg text-white shadow-[0_3px_0_#232A32]"
                style={{ backgroundColor: state.format === 'teams_2v2' ? '#1DA1E8' : bottomCol.hex }}
              >
                {state.format === 'teams_2v2' ? 'P1 + P3' : bottomCol.label}
              </span>
              <span className="text-[10px] font-display font-bold text-slate-600">
                {state.format === 'teams_2v2' ? 'Team Blue · Bottom' : 'Bottom Side'}
              </span>
            </div>

            <div className="flex flex-col items-center shrink-0">
              <Swords className="w-6 h-6 text-[#232A32]" />
              <span className="text-[10px] font-display font-bold text-slate-500 mt-0.5">VS</span>
            </div>

            <div className="flex-1 flex flex-col items-center gap-1.5">
              <span
                className="px-3 py-1.5 rounded-xl border-[3px] border-[#232A32] font-display font-black text-base sm:text-lg text-white shadow-[0_3px_0_#232A32]"
                style={{ backgroundColor: state.format === 'teams_2v2' ? '#F25041' : topCol.hex }}
              >
                {state.format === 'teams_2v2' ? 'P2 + P4' : topCol.label}
              </span>
              <span className="text-[10px] font-display font-bold text-slate-600">
                {state.format === 'teams_2v2' ? 'Team Red · Top' : 'Top Side'}
              </span>
            </div>
          </div>

          {/* Match List / Bracket Progress */}
          <div className="space-y-1.5">
            {state.matches.map((m, i) => {
              const b = getPlayerColor(m.bottomIdx);
              const t = getPlayerColor(m.topIdx);
              const isCurrent = i === state.matchIndex;
              const isDone = i < state.matchIndex;
              const isPendingFinal =
                state.playerCount === 4 && state.format === 'bracket' && i === 2 && state.matchIndex < 2;
              return (
                <div
                  key={m.id}
                  className={`px-3 py-2 rounded-xl border-[2.5px] text-xs flex items-center justify-between ${
                    isCurrent
                      ? 'bg-[#FFF5D6] border-[#232A32] text-[#232A32] shadow-[0_2px_0_#232A32]'
                      : isDone
                        ? 'bg-emerald-50 border-[#58B847]/60 text-slate-600'
                        : 'bg-white border-slate-300 text-slate-500'
                  }`}
                >
                  <span className="font-display font-bold">{m.label}</span>
                  {isPendingFinal ? (
                    <span className="font-display text-[11px] text-slate-500">SF1 Winner vs SF2 Winner</span>
                  ) : (
                    <span className="font-display font-bold flex items-center gap-1.5">
                      <span style={{ color: b.hex }}>{b.label}</span>
                      <span className="text-slate-400">vs</span>
                      <span style={{ color: t.hex }}>{t.label}</span>
                      {isDone && <span className="text-[#58B847] ml-1">✓</span>}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Live Wins Strip */}
          {!isIntro && (
            <div className="flex items-center justify-center gap-2 flex-wrap">
              {Array.from({ length: state.playerCount }, (_, i) => {
                const c = getPlayerColor(i);
                return (
                  <span
                    key={i}
                    className="px-2.5 py-1 rounded-full bg-white border-[2.5px] border-[#232A32] text-[11px] font-display font-bold flex items-center gap-1.5 shadow-[0_2px_0_#232A32]"
                  >
                    <span className="w-2.5 h-2.5 rounded-full border border-[#232A32]" style={{ backgroundColor: c.hex }} />
                    <span>
                      {c.label}: {Math.round(state.wins[i] * 10) / 10}W
                    </span>
                  </span>
                );
              })}
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={onExit}
              className="px-4 py-3 rounded-2xl bg-white hover:bg-slate-50 text-[#232A32] font-display font-bold text-sm border-[3px] border-[#232A32] shadow-[0_4px_0_#232A32] active:translate-y-0.5 cursor-pointer"
            >
              Menu
            </button>
            <button
              type="button"
              onClick={onStartMatch}
              className="flex-1 py-3 rounded-2xl bg-[#58B847] hover:brightness-105 text-white font-display font-bold text-lg border-[3px] border-[#232A32] shadow-[0_4px_0_#232A32] active:translate-y-0.5 flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>
                {state.format === 'teams_2v2'
                  ? 'Team Blue vs Red · Play!'
                  : `${bottomCol.label} vs ${topCol.label} · Play!`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface MultiDuelPodiumActionsProps {
  onRestart: () => void;
  onNextGame: () => void;
  onExit: () => void;
  menuLabel: string;
}

export const MultiDuelPodiumActions: React.FC<MultiDuelPodiumActionsProps> = ({
  onRestart,
  onNextGame,
  onExit,
  menuLabel,
}) => (
  <div className="space-y-2">
    <button
      type="button"
      onClick={onRestart}
      className="w-full py-3 rounded-2xl bg-[#F5B422] hover:brightness-105 text-[#232A32] font-display font-bold text-lg border-[3px] border-[#232A32] shadow-[0_4px_0_#232A32] active:translate-y-0.5 cursor-pointer flex items-center justify-center gap-2"
    >
      <RotateCcw className="w-5 h-5" />
      <span>Play Again</span>
    </button>
    <div className="grid grid-cols-2 gap-2">
      <button
        type="button"
        onClick={onNextGame}
        className="py-2.5 rounded-2xl bg-[#1DA1E8] hover:brightness-105 text-white font-display font-bold text-xs border-[3px] border-[#232A32] shadow-[0_3px_0_#232A32] cursor-pointer"
      >
        Next Game
      </button>
      <button
        type="button"
        onClick={onExit}
        className="py-2.5 rounded-2xl bg-white hover:bg-slate-50 text-[#232A32] font-display font-bold text-xs border-[3px] border-[#232A32] shadow-[0_3px_0_#232A32] cursor-pointer"
      >
        {menuLabel}
      </button>
    </div>
  </div>
);
