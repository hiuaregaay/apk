import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, Crown, Play, RotateCcw, Shuffle, SlidersHorizontal, Trophy, X } from 'lucide-react';
import { GAMES_CATALOG, PLAYER_COLORS } from '../data/gamesCatalog';
import { TWO_PLAYER_GAMES } from '../twoPlayer/twoPlayerCatalog';
import { TwoPlayerCoverArt } from '../twoPlayer/TwoPlayerCoverArt';
import { GameId, TournamentState, TwoPlayerGameId } from '../types';
import { CelebrationPodium, PodiumStanding } from './CelebrationPodium';
import { GameCoverArt } from './GameCoverArt';
import { StickmanIcon } from './StickmanBadge';

interface PartyCupModalProps {
  tournament: TournamentState;
  onReroll: (length?: 3 | 5 | 7) => void;
  onUpdateQueue?: (queue: (GameId | TwoPlayerGameId)[]) => void;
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
  return PLAYER_COLORS[idx]?.hex ?? (idx === 0 ? '#F25041' : '#1DA1E8');
}

export const PartyCupModal: React.FC<PartyCupModalProps> = ({
  tournament,
  onReroll,
  onUpdateQueue,
  onStartNextGame,
  onNewCup,
  onExit,
}) => {
  const [editingSlot, setEditingSlot] = useState<number | null>(null);
  const [showBuilder, setShowBuilder] = useState(false);

  const cupLength = tournament.queue.length;

  const pool = useMemo(() => {
    if (tournament.mode === '2p') {
      return TWO_PLAYER_GAMES.map((g) => ({ id: g.id as GameId | TwoPlayerGameId, title: g.title }));
    }
    return GAMES_CATALOG.map((g) => ({ id: g.id as GameId | TwoPlayerGameId, title: g.title }));
  }, [tournament.mode]);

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

  const handleSetLength = (len: 3 | 5 | 7) => {
    setEditingSlot(null);
    if (onUpdateQueue) {
      if (len < tournament.queue.length) {
        onUpdateQueue(tournament.queue.slice(0, len));
      } else if (len > tournament.queue.length) {
        const used = new Set(tournament.queue);
        const extras = pool
          .map((p) => p.id)
          .filter((id) => !used.has(id))
          .sort(() => Math.random() - 0.5)
          .slice(0, len - tournament.queue.length);
        onUpdateQueue([...tournament.queue, ...extras]);
      }
      return;
    }
    onReroll(len);
  };

  const handlePickGameForSlot = (gameId: GameId | TwoPlayerGameId) => {
    if (editingSlot === null || !onUpdateQueue) return;
    const next = [...tournament.queue];
    const existingIdx = next.indexOf(gameId);
    if (existingIdx !== -1 && existingIdx !== editingSlot) {
      // Swap positions cleanly so playlists stay duplicate-free
      next[existingIdx] = next[editingSlot];
    }
    next[editingSlot] = gameId;
    onUpdateQueue(next);
    setEditingSlot(null);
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
        badgeText={`${cupLength}-Game ${tournament.mode === '2p' ? '2P' : `${tournament.playerCount}P`} Cup Champion`}
        title={title}
        subtitle={`Completed all ${cupLength} games · Final score: ${maxScore} pts`}
        standings={standings}
        isGrandFinale
        actions={
          <div className="space-y-2.5">
            <button
              onClick={onNewCup}
              className="w-full py-3.5 min-h-[48px] rounded-2xl bg-[#F5B422] hover:brightness-105 text-[#232A32] font-display font-bold text-lg ink-btn flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-5 h-5" />
              <span>Play New Party Cup</span>
            </button>
            <button
              onClick={onExit}
              className="w-full py-3 min-h-[44px] rounded-2xl bg-white hover:bg-[#EAF2FA] text-[#232A32] font-display font-bold text-sm ink-soft-btn cursor-pointer"
            >
              Back to Menu
            </button>
          </div>
        }
      />
    );
  }

  // ===================== PHASE 1: TOURNAMENT LINEUP INTRO & CUSTOM BUILDER =====================
  if (tournament.phase === 'intro') {
    return (
      <div className="fixed inset-0 z-50 bg-[#1B222A]/65 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
        <div className="w-full max-w-2xl bg-white text-[#232A32] border-[4px] border-[#232A32] rounded-[28px] overflow-hidden shadow-[0_10px_0_rgba(21,26,32,0.3)] animate-pop-in max-h-[92dvh] flex flex-col">
          {/* Bright Bold-Ink Header */}
          <div className="px-5 sm:px-6 py-4 bg-[#F5B422] text-[#232A32] border-b-[3.5px] border-[#232A32] flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-white border-[3px] border-[#232A32] flex items-center justify-center shadow-[0_3px_0_#232A32] shrink-0">
                <Trophy className="w-6 h-6 text-[#232A32]" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-2xl sm:text-3xl font-bold leading-none truncate">
                  Party Cup · {cupLength} Games
                </h2>
                <p className="text-xs font-bold text-[#232A32]/80 mt-0.5 truncate">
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
              className="w-10 h-10 rounded-full bg-white hover:bg-[#EAF2FA] text-[#232A32] border-[2.5px] border-[#232A32] shadow-[0_2px_0_#232A32] active:translate-y-0.5 flex items-center justify-center cursor-pointer shrink-0"
              aria-label="Exit Party Cup"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-4 sm:p-6 space-y-4 overflow-y-auto">
            {/* Compact Length Selector + Customize Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1 p-1 bg-[#EAF2FA] border-[2.5px] border-[#232A32] rounded-xl">
                {([3, 5, 7] as const).map((len) => (
                  <button
                    key={len}
                    type="button"
                    onClick={() => handleSetLength(len)}
                    className={`px-3 py-1 rounded-lg font-display font-bold text-xs cursor-pointer transition-colors ${
                      cupLength === len
                        ? 'bg-[#232A32] text-white'
                        : 'text-[#5A6674] hover:text-[#232A32]'
                    }`}
                  >
                    {len} Games
                  </button>
                ))}
              </div>

              {onUpdateQueue && (
                <button
                  type="button"
                  onClick={() => {
                    setShowBuilder((v) => !v);
                    setEditingSlot(null);
                  }}
                  className={`px-3 py-1.5 rounded-xl border-[2.5px] border-[#232A32] font-display font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors ${
                    showBuilder
                      ? 'bg-[#1DA1E8] text-white shadow-[0_2px_0_#232A32]'
                      : 'bg-white text-[#232A32] hover:bg-[#EAF2FA]'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>{showBuilder ? 'Done Editing' : 'Customize Playlist'}</span>
                </button>
              )}
            </div>

            {/* Lineup Cards (Tap any slot to swap when customizing) */}
            <div
              className={`grid gap-2.5 sm:gap-3 ${
                cupLength <= 3
                  ? 'grid-cols-3'
                  : cupLength === 5
                    ? 'grid-cols-3 sm:grid-cols-5'
                    : 'grid-cols-3 sm:grid-cols-4 md:grid-cols-7'
              }`}
            >
              {tournament.queue.map((gid, idx) => {
                const isEditing = editingSlot === idx;
                return (
                  <button
                    type="button"
                    key={`${gid}-${idx}`}
                    onClick={() => {
                      if (!onUpdateQueue) return;
                      setShowBuilder(true);
                      setEditingSlot(isEditing ? null : idx);
                    }}
                    className={`flex flex-col items-center gap-1.5 animate-tile-enter text-center ${
                      onUpdateQueue ? 'cursor-pointer' : 'cursor-default'
                    }`}
                    style={{ animationDelay: `${idx * 45}ms` }}
                  >
                    <div
                      className={`relative w-full aspect-square rounded-2xl border-[3px] bg-white overflow-hidden transition-transform ${
                        isEditing
                          ? 'border-[#1DA1E8] ring-4 ring-[#1DA1E8]/35 scale-105 shadow-[0_5px_0_#1DA1E8]'
                          : 'border-[#232A32] shadow-[0_4px_0_#232A32] hover:-translate-y-0.5'
                      }`}
                    >
                      {renderGameIcon(gid)}
                      <span className="absolute top-1 left-1 w-5 h-5 rounded-md bg-[#232A32] text-[#F5B422] font-display font-bold text-[11px] flex items-center justify-center">
                        {idx + 1}
                      </span>
                      {showBuilder && (
                        <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-white/95 border border-[#232A32] font-display font-bold text-[9px] text-[#232A32]">
                          {isEditing ? 'PICK' : 'SWAP'}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-display font-bold leading-tight text-[#232A32] line-clamp-2">
                      {getGameTitle(gid)}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Inline Game Picker Drawer (only shown while customizing a slot) */}
            {showBuilder && onUpdateQueue && (
              <div className="rounded-2xl bg-[#F5F9FC] border-[3px] border-[#232A32] p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-display text-xs font-bold text-[#232A32] uppercase tracking-wide">
                    {editingSlot !== null
                      ? `Pick Game for Slot #${editingSlot + 1}`
                      : 'Tap a game card above to swap it'}
                  </div>
                  {editingSlot !== null && (
                    <button
                      type="button"
                      onClick={() => setEditingSlot(null)}
                      className="text-[11px] font-display font-bold text-[#5A6674] hover:text-[#232A32] cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                </div>
                {editingSlot !== null && (
                  <div className="max-h-36 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 gap-1.5 pr-1">
                    {pool.map((item) => {
                      const inQueue = tournament.queue.includes(item.id);
                      const isCurrent = tournament.queue[editingSlot] === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handlePickGameForSlot(item.id)}
                          className={`px-2.5 py-2 rounded-xl border-2 text-left text-xs font-display font-bold flex items-center justify-between gap-1 cursor-pointer transition-colors ${
                            isCurrent
                              ? 'bg-[#1DA1E8] text-white border-[#232A32]'
                              : inQueue
                                ? 'bg-[#FFF3CD] text-[#232A32] border-[#F5B422]'
                                : 'bg-white text-[#232A32] border-[#D3E0EC] hover:border-[#232A32]'
                          }`}
                        >
                          <span className="truncate">{item.title}</span>
                          {inQueue && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Player Badges Row */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              {Array.from({ length: tournament.playerCount }).map((_, idx) => {
                const hex = getPlayerHex(idx, tournament);
                const isBot = tournament.mode === '2p' && idx === 1 && tournament.opponentMode === 'vs_cpu';
                return (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border-[2.5px] border-[#232A32] font-display font-bold text-xs shadow-[0_2px_0_#232A32]"
                    style={{ backgroundColor: hex, color: idx === 3 ? '#232A32' : '#FFFFFF' }}
                  >
                    <StickmanIcon color={idx === 3 ? '#232A32' : '#FFFFFF'} size={18} isBot={isBot} />
                    <span>{getPlayerLabel(idx, tournament)} · 0 pts</span>
                  </span>
                );
              })}
            </div>

            {/* Actions */}
            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                onClick={() => {
                  setEditingSlot(null);
                  onReroll(cupLength as 3 | 5 | 7);
                }}
                className="sm:w-auto px-5 py-3.5 min-h-[48px] rounded-2xl bg-[#EAF2FA] hover:brightness-95 text-[#232A32] font-display font-bold text-base ink-btn flex items-center justify-center gap-2 cursor-pointer"
              >
                <Shuffle className="w-5 h-5" />
                <span>Shuffle {cupLength}</span>
              </button>
              <button
                onClick={onStartNextGame}
                className="relative overflow-hidden flex-1 py-3.5 min-h-[48px] rounded-2xl bg-[#58B847] hover:brightness-105 text-white font-display font-bold text-lg ink-btn flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>PLAY Game 1 of {cupLength}</span>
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
    <div className="fixed inset-0 z-50 bg-[#1B222A]/65 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="w-full max-w-lg bg-white text-[#232A32] border-[4px] border-[#232A32] rounded-[28px] overflow-hidden shadow-[0_10px_0_rgba(21,26,32,0.3)] animate-pop-in">
        {/* Progress Header */}
        <div className="px-6 py-4 bg-[#EAF2FA] text-[#232A32] border-b-[3.5px] border-[#232A32] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-mono font-bold text-[#1DA1E8] uppercase tracking-wider">
              Game {tournament.history.length} of {cupLength} Complete
            </div>
            <h2 className="font-display text-2xl font-bold leading-tight truncate">
              {lastEntry ? lastEntry.summary : 'Standings'}
            </h2>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {tournament.queue.map((_, i) => (
              <span
                key={i}
                className={`w-2.5 h-2.5 rounded-full border-2 border-[#232A32] ${
                  i < tournament.history.length
                    ? 'bg-[#58B847]'
                    : i === tournament.currentIndex
                      ? 'bg-[#F5B422] scale-125'
                      : 'bg-white'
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
                className={`flex items-center gap-3 p-2.5 rounded-2xl border-[3px] border-[#232A32] ${
                  rankIdx === 0 ? 'bg-[#FFF3CD] shadow-[0_3px_0_#232A32]' : 'bg-[#F7FAFD]'
                }`}
              >
                <span className="w-6 text-center font-display font-bold text-lg text-[#232A32]">
                  {rankIdx === 0 ? (
                    <Crown className="w-5 h-5 fill-[#F5B422] text-[#232A32] mx-auto" />
                  ) : (
                    rankIdx + 1
                  )}
                </span>
                <span
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border-2 border-[#232A32] font-display font-bold text-xs min-w-[56px] justify-center"
                  style={{ backgroundColor: row.hex, color: row.idx === 3 ? '#232A32' : '#FFFFFF' }}
                >
                  <StickmanIcon color={row.idx === 3 ? '#232A32' : '#FFFFFF'} size={15} isBot={row.isBot} />
                  <span>{row.label}</span>
                </span>
                <div className="flex-1 h-4 bg-white border-2 border-[#232A32] rounded-full overflow-hidden">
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
                    <span className="px-1.5 py-0.5 rounded-md bg-[#58B847] text-white font-mono text-[11px] font-bold border border-[#232A32]">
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
          <div className="mt-2 p-3 rounded-2xl bg-[#EAF2FA] text-[#232A32] border-[3px] border-[#232A32] shadow-[0_3px_0_#232A32] flex items-center gap-3.5">
            <div className="w-14 h-14 rounded-2xl border-[3px] border-[#232A32] bg-white overflow-hidden shrink-0">
              {renderGameIcon(nextGameId)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-mono font-bold text-[#1DA1E8] uppercase">
                Up Next · Game {tournament.currentIndex + 1} of {cupLength}
              </div>
              <div className="font-display text-xl font-bold truncate">
                {getGameTitle(nextGameId)}
              </div>
            </div>
          </div>

          <div className="flex gap-2.5 pt-1">
            <button
              onClick={onExit}
              className="px-4 py-3 min-h-[48px] rounded-2xl bg-white hover:bg-[#EAF2FA] text-[#232A32] font-display font-bold text-sm ink-soft-btn cursor-pointer"
            >
              Quit Cup
            </button>
            <button
              onClick={onStartNextGame}
              className="relative overflow-hidden flex-1 py-3 min-h-[48px] rounded-2xl bg-[#1DA1E8] hover:brightness-105 text-white font-display font-bold text-lg ink-btn flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Play Game {tournament.currentIndex + 1}</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
