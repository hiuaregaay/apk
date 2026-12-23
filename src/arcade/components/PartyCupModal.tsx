import React from 'react';
import { ArrowRight, Crown, Play, RotateCcw, Shuffle, Trophy, X } from 'lucide-react';
import { GAMES_CATALOG, PLAYER_COLORS } from '../data/gamesCatalog';
import { TWO_PLAYER_GAMES } from '../twoPlayer/twoPlayerCatalog';
import { TwoPlayerCoverArt } from '../twoPlayer/TwoPlayerCoverArt';
import { GameId, TournamentState, TwoPlayerGameId } from '../types';
import { CelebrationPodium, PodiumStanding } from './CelebrationPodium';
import { GameCoverArt } from './GameCoverArt';
import { StickmanIcon } from './StickmanBadge';

interface PartyCupModalProps {
  tournament: TournamentState;
  onReroll: () => void;
  onStartNextGame: () => void;
  onNewCup: () => void;
  onExit: () => void;
}

function getPlayerLabel(idx: number, tournament: TournamentState): string {
  if (tournament.mode === '2p' && idx === 1 && tournament.opponentMode === 'vs_cpu') {
    return 'BOT';
  }
  return PLAYER_COLORS[idx]?.label ?? `P${idx + 1}`;
}

function getPlayerHex(idx: number, tournament: TournamentState): string {
  return PLAYER_COLORS[idx]?.hex ?? (idx === 0 ? '#FF3B30' : '#007AFF');
}

export const PartyCupModal: React.FC<PartyCupModalProps> = ({
  tournament,
  onReroll,
  onStartNextGame,
  onNewCup,
  onExit,
}) => {
  const renderGameIcon = (id: GameId | TwoPlayerGameId) => {
    const duel = TWO_PLAYER_GAMES.find((x) => x.id === id);
    if (duel) return <TwoPlayerCoverArt game={duel} />;
    const arena = GAMES_CATALOG.find((x) => x.id === id);
    if (arena) return <GameCoverArt game={arena} />;
    return null;
  };

  const getGameTitle = (id: GameId | TwoPlayerGameId): string => {
    return (
      TWO_PLAYER_GAMES.find((x) => x.id === id)?.title ??
      GAMES_CATALOG.find((x) => x.id === id)?.title ??
      String(id)
    );
  };

  // ===================== PHASE 4: GRAND FINALE PODIUM =====================
  if (tournament.phase === 'podium') {
    const maxScore = Math.max(...tournament.scores);
    const standings: PodiumStanding[] = tournament.scores.map((score, idx) => ({
      playerIndex: idx,
      label: getPlayerLabel(idx, tournament),
      hex: getPlayerHex(idx, tournament),
      score,
      scoreUnit: 'pts',
      isBot: tournament.mode === '2p' && idx === 1 && tournament.opponentMode === 'vs_cpu',
      isWinner: score === maxScore,
    }));

    const winners = standings.filter((s) => s.isWinner);
    const title =
      winners.length > 1
        ? `It's a Tie! ${winners.map((w) => w.label).join(' & ')}`
        : `${winners[0].label} Wins the Party Cup!`;

    return (
      <CelebrationPodium
        badgeText={`7-Game ${tournament.mode === '2p' ? '2P' : `${tournament.playerCount}P`} Cup Champion`}
        title={title}
        subtitle={`Completed all 7 random games · Final score: ${maxScore} pts`}
        standings={standings}
        isGrandFinale
        actions={
          <div className="space-y-2.5">
            <button
              onClick={onNewCup}
              className="w-full py-3.5 min-h-[48px] rounded-2xl bg-[#FFCC00] hover:bg-amber-300 text-[#1a1a2e] font-display font-bold text-lg border-[3.5px] border-[#1a1a2e] shadow-[0_5px_0_#1a1a2e] active:translate-y-1 transition-transform flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-5 h-5" />
              <span>Play New 7-Game Cup</span>
            </button>
            <button
              onClick={onExit}
              className="w-full py-3 min-h-[44px] rounded-2xl bg-white hover:bg-zinc-100 text-[#1a1a2e] font-display font-bold text-sm border-[3px] border-[#1a1a2e] shadow-[0_4px_0_#1a1a2e] active:translate-y-1 transition-transform cursor-pointer"
            >
              Back to Menu
            </button>
          </div>
        }
      />
    );
  }

  // ===================== PHASE 1: TOURNAMENT LINEUP INTRO =====================
  if (tournament.phase === 'intro') {
    return (
      <div className="fixed inset-0 z-50 bg-[#0F172A]/85 flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
        <div className="w-full max-w-2xl bg-[#1E2936] text-white border-[4px] border-[#1a1a2e] rounded-3xl overflow-hidden shadow-[0_8px_0_#1a1a2e] animate-pop-in">
          {/* Header */}
          <div className="px-5 sm:px-7 py-4 bg-[#FFCC00] text-[#1a1a2e] border-b-[4px] border-[#1a1a2e] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-white border-[3px] border-[#1a1a2e] flex items-center justify-center shadow-[0_4px_0_#1a1a2e]">
                <Trophy className="w-6 h-6 text-[#1a1a2e]" />
              </div>
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold leading-none">
                  Party Cup · 7 Random Games
                </h2>
                <p className="text-xs font-bold text-amber-950 mt-0.5">
                  {tournament.mode === '2p'
                    ? tournament.opponentMode === 'vs_cpu'
                      ? 'P1 vs BOT · Win each duel for +1 pt'
                      : 'P1 vs P2 · Win each duel for +1 pt'
                    : `${tournament.playerCount} Players · 1st: 3pts · 2nd: 2pts · 3rd: 1pt`}
                </p>
              </div>
            </div>
            <button
              onClick={onExit}
              className="p-2.5 min-w-[44px] min-h-[44px] rounded-2xl bg-white text-[#1a1a2e] border-[3px] border-[#1a1a2e] shadow-[0_3px_0_#1a1a2e] active:translate-y-1 flex items-center justify-center cursor-pointer"
              aria-label="Exit Party Cup"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* 7 Randomly Picked Game Cards */}
          <div className="p-5 sm:p-6 space-y-5">
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-7 gap-2.5 sm:gap-3">
              {tournament.queue.map((gid, idx) => (
                <div
                  key={`${gid}-${idx}`}
                  className="flex flex-col items-center gap-1.5 animate-tile-enter"
                  style={{ animationDelay: `${idx * 55}ms` }}
                >
                  <div className="relative w-full aspect-square rounded-2xl border-[3px] border-white bg-white shadow-[0_5px_0_#1a1a2e] overflow-hidden">
                    {renderGameIcon(gid)}
                    <span className="absolute top-1 left-1 w-5 h-5 rounded-md bg-[#1a1a2e] text-[#FFCC00] font-display font-bold text-[11px] flex items-center justify-center">
                      {idx + 1}
                    </span>
                  </div>
                  <div className="text-[11px] font-display font-bold text-center leading-tight text-slate-100 line-clamp-2">
                    {getGameTitle(gid)}
                  </div>
                </div>
              ))}
            </div>

            {/* Stickman Player Badges Row */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              {Array.from({ length: tournament.playerCount }).map((_, idx) => {
                const hex = getPlayerHex(idx, tournament);
                const isBot = tournament.mode === '2p' && idx === 1 && tournament.opponentMode === 'vs_cpu';
                return (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border-[2.5px] border-[#1a1a2e] font-display font-bold text-xs shadow-[0_3px_0_#1a1a2e]"
                    style={{ backgroundColor: hex, color: idx === 3 ? '#1a1a2e' : '#FFFFFF' }}
                  >
                    <StickmanIcon color={idx === 3 ? '#1a1a2e' : '#FFFFFF'} size={18} isBot={isBot} />
                    <span>{getPlayerLabel(idx, tournament)} · 0 pts</span>
                  </span>
                );
              })}
            </div>

            {/* Actions */}
            <div className="flex flex-col sm:flex-row gap-3">
              <button
                onClick={onReroll}
                className="sm:w-auto px-5 py-3.5 min-h-[48px] rounded-2xl bg-white hover:bg-slate-100 text-[#1a1a2e] font-display font-bold text-base border-[3.5px] border-[#1a1a2e] shadow-[0_5px_0_#1a1a2e] active:translate-y-1 transition-transform flex items-center justify-center gap-2 cursor-pointer"
              >
                <Shuffle className="w-5 h-5" />
                <span>Re-roll 7</span>
              </button>
              <button
                onClick={onStartNextGame}
                className="relative overflow-hidden flex-1 py-3.5 min-h-[48px] rounded-2xl bg-[#34C759] hover:bg-emerald-400 text-[#1a1a2e] font-display font-bold text-lg border-[3.5px] border-[#1a1a2e] shadow-[0_5px_0_#1a1a2e] active:translate-y-1 transition-transform flex items-center justify-center gap-2 cursor-pointer"
              >
                <span className="absolute inset-0 gloss-icon-sheen pointer-events-none" />
                <Play className="w-5 h-5 fill-current relative z-10" />
                <span className="relative z-10">PLAY Game 1 of 7</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ===================== PHASE 3: BETWEEN-GAME STANDINGS =====================
  const lastEntry = tournament.history[tournament.history.length - 1];
  const nextGameId = tournament.queue[tournament.currentIndex];
  const ranked = tournament.scores
    .map((score, idx) => ({
      idx,
      score,
      delta: lastEntry?.pointsAwarded[idx] ?? 0,
      label: getPlayerLabel(idx, tournament),
      hex: getPlayerHex(idx, tournament),
      isBot: tournament.mode === '2p' && idx === 1 && tournament.opponentMode === 'vs_cpu',
    }))
    .sort((a, b) => b.score - a.score);
  const topScore = Math.max(1, ranked[0]?.score ?? 1);

  return (
    <div className="fixed inset-0 z-50 bg-[#0F172A]/85 flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="w-full max-w-lg bg-[#FFFDF7] text-[#1a1a2e] border-[4px] border-[#1a1a2e] rounded-3xl overflow-hidden shadow-[0_8px_0_#1a1a2e] animate-pop-in">
        {/* Progress Header */}
        <div className="px-6 py-4 bg-[#1E2936] text-white border-b-[4px] border-[#1a1a2e] flex items-center justify-between">
          <div>
            <div className="text-[11px] font-mono font-bold text-[#FFCC00] uppercase tracking-wider">
              Game {tournament.history.length} of 7 Complete
            </div>
            <h2 className="font-display text-2xl font-bold leading-tight">
              {lastEntry ? lastEntry.summary : 'Standings'}
            </h2>
          </div>
          <div className="flex items-center gap-1">
            {tournament.queue.map((_, i) => (
              <span
                key={i}
                className={`w-2.5 h-2.5 rounded-full border border-[#1a1a2e] ${
                  i < tournament.history.length
                    ? 'bg-[#34C759]'
                    : i === tournament.currentIndex
                    ? 'bg-[#FFCC00] scale-125'
                    : 'bg-slate-600'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Cumulative Standings */}
        <div className="p-5 space-y-3">
          <div className="space-y-2">
            {ranked.map((row, rankIdx) => (
              <div
                key={row.idx}
                className={`flex items-center gap-3 p-2.5 rounded-2xl border-[3px] border-[#1a1a2e] ${
                  rankIdx === 0 ? 'bg-amber-100 shadow-[0_4px_0_#1a1a2e]' : 'bg-white'
                }`}
              >
                <span className="w-6 text-center font-display font-bold text-lg text-zinc-700">
                  {rankIdx === 0 ? (
                    <Crown className="w-5 h-5 fill-[#FFCC00] text-[#1a1a2e] mx-auto" />
                  ) : (
                    rankIdx + 1
                  )}
                </span>
                <span
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border-2 border-[#1a1a2e] font-display font-bold text-xs min-w-[56px] justify-center"
                  style={{ backgroundColor: row.hex, color: row.idx === 3 ? '#1a1a2e' : '#FFFFFF' }}
                >
                  <StickmanIcon color={row.idx === 3 ? '#1a1a2e' : '#FFFFFF'} size={15} isBot={row.isBot} />
                  <span>{row.label}</span>
                </span>
                <div className="flex-1 h-4 bg-slate-100 border-2 border-[#1a1a2e] rounded-full overflow-hidden">
                  <div
                    className="h-full transition-all duration-500 rounded-full"
                    style={{
                      width: `${Math.max(10, (row.score / topScore) * 100)}%`,
                      backgroundColor: row.hex,
                    }}
                  />
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {row.delta > 0 && (
                    <span className="px-1.5 py-0.5 rounded-md bg-[#34C759] text-[#1a1a2e] font-mono text-[11px] font-bold border border-[#1a1a2e]">
                      +{row.delta}
                    </span>
                  )}
                  <span className="font-display font-bold text-lg tabular-nums w-8 text-right">
                    {row.score}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Up Next Game Card */}
          <div className="mt-2 p-3 rounded-2xl bg-[#1E2936] text-white border-[3px] border-[#1a1a2e] shadow-[0_4px_0_#1a1a2e] flex items-center gap-3.5">
            <div className="w-14 h-14 rounded-2xl border-[3px] border-white bg-white overflow-hidden shrink-0">
              {renderGameIcon(nextGameId)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-mono font-bold text-[#FFCC00] uppercase">
                Up Next · Game {tournament.currentIndex + 1} of 7
              </div>
              <div className="font-display text-xl font-bold truncate">
                {getGameTitle(nextGameId)}
              </div>
            </div>
          </div>

          <div className="flex gap-2.5 pt-1">
            <button
              onClick={onExit}
              className="px-4 py-3 min-h-[48px] rounded-2xl bg-slate-100 hover:bg-slate-200 text-[#1a1a2e] font-display font-bold text-sm border-[3px] border-[#1a1a2e] shadow-[0_4px_0_#1a1a2e] active:translate-y-1 transition-transform cursor-pointer"
            >
              Quit Cup
            </button>
            <button
              onClick={onStartNextGame}
              className="relative overflow-hidden flex-1 py-3 min-h-[48px] rounded-2xl bg-[#007AFF] hover:bg-sky-500 text-white font-display font-bold text-lg border-[3px] border-[#1a1a2e] shadow-[0_5px_0_#1a1a2e] active:translate-y-1 transition-transform flex items-center justify-center gap-2 cursor-pointer"
            >
              <span className="absolute inset-0 gloss-icon-sheen pointer-events-none" />
              <span className="relative z-10">Play Game {tournament.currentIndex + 1}</span>
              <ArrowRight className="w-5 h-5 relative z-10" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

