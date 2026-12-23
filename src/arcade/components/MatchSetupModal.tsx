import React, { useState } from 'react';
import { ChevronLeft, Play, Users } from 'lucide-react';
import { CHARACTERS, PLAYER_COLORS } from '../data/gamesCatalog';
import { CharacterId, DifficultyLevel, GameCatalogEntry, MatchSettings } from '../types';
import { CharacterPreview2D } from './CharacterPreview2D';
import { GameCoverArt } from './GameCoverArt';

interface MatchSetupModalProps {
  game: GameCatalogEntry;
  initialPlayerCount: 2 | 3 | 4;
  initialChars: CharacterId[];
  tabletopFlip: boolean;
  onStartMatch: (settings: MatchSettings, chars: CharacterId[]) => void;
  onBack: () => void;
}

const SEAT_LABELS = [
  'Bottom Left (Near)',
  'Bottom Right (Near)',
  'Top Right (Opposite)',
  'Top Left (Opposite)',
];

export const MatchSetupModal: React.FC<MatchSetupModalProps> = ({
  game,
  initialPlayerCount,
  initialChars,
  tabletopFlip,
  onStartMatch,
  onBack,
}) => {
  const [playerCount, setPlayerCount] = useState<2 | 3 | 4>(initialPlayerCount);
  const [chars, setChars] = useState<CharacterId[]>([...initialChars]);
  const [roundsToWin, setRoundsToWin] = useState<1 | 3 | 5>(3);
  const [roundDuration, setRoundDuration] = useState<45 | 60 | 90>(game.defaultDuration);
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('normal');
  const [arenaIndex, setArenaIndex] = useState(0);
  const [scoreLimit, setScoreLimit] = useState(game.id === 'treasure_trouble' ? 35 : 0);
  const [teamMode, setTeamMode] = useState(false);
  const [coopMode, setCoopMode] = useState(Boolean(game.coopOnly));

  const cycleChar = (pIdx: number) => {
    const cur = chars[pIdx];
    const i = CHARACTERS.findIndex((c) => c.id === cur);
    const next = CHARACTERS[(i + 1) % CHARACTERS.length].id;
    const copy = [...chars];
    copy[pIdx] = next;
    setChars(copy);
  };

  return (
    <div className="fixed inset-0 z-40 bg-[#F6F2E9] tabletop-dots text-zinc-900 overflow-y-auto p-3 sm:p-8 pt-safe pb-safe">
      <div className="max-w-5xl mx-auto space-y-5 sm:space-y-6">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border-2 border-zinc-900 text-sm font-bold text-zinc-900 shadow-[0_3px_0_#18181b] active:translate-y-0.5 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back to Party Menu</span>
        </button>

        {/* Upright Game Banner */}
        <div
          className="p-5 sm:p-6 rounded-3xl border-[3px] border-zinc-900 shadow-[0_6px_0_#18181b] flex flex-col sm:flex-row sm:items-center justify-between gap-5"
          style={{ background: game.bgGradient }}
        >
          <div className="flex items-center gap-4 sm:gap-5">
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl p-1.5 bg-white border-2 border-zinc-900 shrink-0 shadow-[0_3px_0_#18181b]">
              <GameCoverArt game={game} />
            </div>
            <div>
              <div className="text-xs font-mono text-slate-200">
                {game.genre} · Top-Down 2.5D Shared Screen
              </div>
              <h1 className="font-display text-3xl sm:text-5xl font-bold text-white mt-0.5">
                {game.title}
              </h1>
              <p className="text-sm text-slate-200 mt-1 max-w-xl">{game.description}</p>
            </div>
          </div>

          <button
            onClick={() =>
              onStartMatch(
                {
                  gameId: game.id,
                  playerCount,
                  roundsToWin,
                  roundDuration,
                  scoreLimit,
                  difficulty,
                  arenaIndex,
                  teamMode: !game.coopOnly && playerCount === 4 ? teamMode : false,
                  coopMode: game.coopOnly ? true : game.supportsCoopToggle ? coopMode : false,
                },
                chars,
              )
            }
            className="px-7 py-3.5 rounded-2xl font-display font-bold text-xl tracking-wide text-zinc-950 flex items-center justify-center gap-2 border-2 border-zinc-900 shadow-[0_5px_0_#18181b] shrink-0 active:translate-y-0.5 cursor-pointer"
            style={{ backgroundColor: game.accentColor }}
          >
            <Play className="w-5 h-5 fill-current" />
            <span>Start Match</span>
          </button>
        </div>

        {/* Player Count & Animated 2.5D Fighter Selection */}
        <div className="bg-white border-[2.5px] border-zinc-900 shadow-[0_5px_0_#18181b] rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Users className="w-5 h-5 text-sky-600" />
              <h2 className="font-display text-2xl font-bold text-zinc-900">Select Fighters</h2>
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#F6F2E9] border-2 border-zinc-900 rounded-xl">
              {([2, 3, 4] as const).map((cnt) => (
                <button
                  key={cnt}
                  onClick={() => setPlayerCount(cnt)}
                  className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                    playerCount === cnt
                      ? 'bg-zinc-900 text-white'
                      : 'text-zinc-600 hover:text-zinc-950'
                  }`}
                >
                  {cnt} Players
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {Array.from({ length: playerCount }).map((_, idx) => {
              const col = PLAYER_COLORS[idx];
              const charObj = CHARACTERS.find((c) => c.id === chars[idx]) ?? CHARACTERS[0];
              return (
                <button
                  key={idx}
                  onClick={() => cycleChar(idx)}
                  className="p-3.5 sm:p-4 rounded-2xl bg-[#FAF7F0] border-2 border-zinc-900 shadow-[0_4px_0_#18181b] text-left transition-transform active:translate-y-0.5 hover:-translate-y-0.5 cursor-pointer flex flex-col gap-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="px-2 py-0.5 rounded-lg border border-zinc-900 font-display text-base font-bold text-zinc-950"
                      style={{ backgroundColor: col.hex }}
                    >
                      {col.label}
                    </span>
                    <span className="text-[11px] font-mono text-zinc-500">Tap to switch</span>
                  </div>

                  <CharacterPreview2D characterId={charObj.id} color={col} />

                  <div>
                    <div className="text-base font-bold text-zinc-900 leading-tight">{charObj.name}</div>
                    <div className="text-xs text-zinc-500">{charObj.trait}</div>
                  </div>

                  <div className="text-[11px] font-mono font-semibold text-sky-700">
                    Corner: {SEAT_LABELS[idx]}
                  </div>

                  <div className="pt-2 border-t border-zinc-900/15 text-[11px] font-mono text-zinc-500">
                    Keys: {col.keyHintMove} · {col.keyHintAct1}/{col.keyHintAct2}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Arena & Match Rules */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white border-[2.5px] border-zinc-900 shadow-[0_5px_0_#18181b] rounded-3xl p-5 space-y-4">
            <h3 className="font-display text-xl font-bold text-zinc-900">Arena Selection</h3>
            <div className="space-y-2">
              {game.arenas.map((ar, idx) => (
                <button
                  key={ar.name}
                  onClick={() => setArenaIndex(idx)}
                  className={`w-full text-left px-4 py-3 rounded-2xl border-2 transition-colors cursor-pointer ${
                    arenaIndex === idx
                      ? 'bg-amber-200 border-zinc-900 text-zinc-950 shadow-[0_3px_0_#18181b]'
                      : 'bg-[#F6F2E9] border-zinc-900/20 text-zinc-700 hover:border-zinc-900'
                  }`}
                >
                  <div className="text-sm font-bold">{ar.name}</div>
                  <div className="text-xs text-zinc-600">{ar.subtitle}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white border-[2.5px] border-zinc-900 shadow-[0_5px_0_#18181b] rounded-3xl p-5 space-y-4">
            <h3 className="font-display text-xl font-bold text-zinc-900">Match Settings</h3>

            <div className="space-y-3 text-xs">
              {!game.coopOnly && playerCount === 4 && (
                <label className="flex items-center justify-between p-3 rounded-xl bg-sky-100 border-2 border-zinc-900 cursor-pointer shadow-[0_2px_0_#18181b]">
                  <div>
                    <div className="text-zinc-950 font-bold">
                      {game.teamModeLabel ?? '2v2 Team Mode (P1+P3 vs P2+P4)'}
                    </div>
                    <div className="text-[11px] text-sky-900 font-medium">
                      Combine Team Blue (P1+P3) vs Team Red (P2+P4) scores!
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={teamMode}
                    onChange={(e) => setTeamMode(e.target.checked)}
                    className="w-5 h-5 accent-sky-600 shrink-0"
                  />
                </label>
              )}

              {game.supportsCoopToggle && (
                <label className="flex items-center justify-between p-3 rounded-xl bg-[#F6F2E9] border-2 border-zinc-900/20 cursor-pointer">
                  <span className="text-zinc-900 font-bold">{game.coopToggleLabel}</span>
                  <input
                    type="checkbox"
                    checked={coopMode}
                    onChange={(e) => setCoopMode(e.target.checked)}
                    className="w-4 h-4 accent-emerald-500"
                  />
                </label>
              )}

              <div>
                <div className="text-zinc-600 font-semibold mb-1.5">Rounds to Win Trophy</div>
                <div className="grid grid-cols-3 gap-1 p-1 bg-[#F6F2E9] border-2 border-zinc-900 rounded-xl">
                  {([1, 3, 5] as const).map((r) => (
                    <button
                      key={r}
                      onClick={() => setRoundsToWin(r)}
                      className={`py-2 font-bold rounded-lg cursor-pointer ${
                        roundsToWin === r ? 'bg-zinc-900 text-white' : 'text-zinc-600'
                      }`}
                    >
                      First to {r}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-zinc-600 font-semibold mb-1.5">Round Duration</div>
                <div className="grid grid-cols-3 gap-1 p-1 bg-[#F6F2E9] border-2 border-zinc-900 rounded-xl">
                  {([45, 60, 90] as const).map((sec) => (
                    <button
                      key={sec}
                      onClick={() => setRoundDuration(sec)}
                      className={`py-2 font-bold rounded-lg cursor-pointer ${
                        roundDuration === sec ? 'bg-zinc-900 text-white' : 'text-zinc-600'
                      }`}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-zinc-600 font-semibold mb-1.5">Hazard Intensity</div>
                <div className="grid grid-cols-3 gap-1 p-1 bg-[#F6F2E9] border-2 border-zinc-900 rounded-xl">
                  {(['chill', 'normal', 'mayhem'] as const).map((d) => (
                    <button
                      key={d}
                      onClick={() => setDifficulty(d)}
                      className={`py-2 font-bold capitalize rounded-lg cursor-pointer ${
                        difficulty === d ? 'bg-zinc-900 text-white' : 'text-zinc-600'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              {game.id === 'treasure_trouble' && (
                <div>
                  <div className="text-zinc-600 font-semibold mb-1.5">Gold Score Limit</div>
                  <div className="grid grid-cols-3 gap-1 p-1 bg-[#F6F2E9] border-2 border-zinc-900 rounded-xl">
                    {[0, 25, 35].map((lim) => (
                      <button
                        key={lim}
                        onClick={() => setScoreLimit(lim)}
                        className={`py-2 font-bold rounded-lg cursor-pointer ${
                          scoreLimit === lim ? 'bg-amber-300 text-zinc-950' : 'text-zinc-600'
                        }`}
                      >
                        {lim === 0 ? 'Timed Only' : `${lim} Gold`}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
