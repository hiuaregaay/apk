import React, { useState } from 'react';
import { ChevronLeft, Crown, Play, Sparkles, Swords, Users } from 'lucide-react';
import {
  EQUIPMENT_CATALOG,
  cycleUnlockedAura,
  cycleUnlockedHeadgear,
  cycleUnlockedWeapon,
  getEquipmentById,
} from '../data/equipmentCatalog';
import { CHARACTERS, PLAYER_COLORS } from '../data/gamesCatalog';
import {
  CharacterId,
  DifficultyLevel,
  EquipmentItemId,
  GameCatalogEntry,
  MatchSettings,
  PlayerEquipmentLoadout,
} from '../types';
import { CharacterPreview2D } from './CharacterPreview2D';
import { GameCoverArt } from './GameCoverArt';
import { StickmanIcon } from './StickmanBadge';

interface MatchSetupModalProps {
  game: GameCatalogEntry;
  initialPlayerCount: 2 | 3 | 4;
  initialChars: CharacterId[];
  tabletopFlip: boolean;
  unlockedGear: EquipmentItemId[];
  playerLoadouts: PlayerEquipmentLoadout[];
  onUpdateLoadouts: (next: PlayerEquipmentLoadout[]) => void;
  onStartMatch: (settings: MatchSettings, chars: CharacterId[]) => void;
  onBack: () => void;
}

const SEAT_LABELS = [
  'Bottom Left',
  'Bottom Right',
  'Top Right',
  'Top Left',
];

export const MatchSetupModal: React.FC<MatchSetupModalProps> = ({
  game,
  initialPlayerCount,
  initialChars,
  tabletopFlip: _tabletopFlip,
  unlockedGear,
  playerLoadouts,
  onUpdateLoadouts,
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

  const cycleGear = (pIdx: number, slot: 'headgear' | 'aura' | 'weapon') => {
    const next = playerLoadouts.map((l, i) => {
      if (i !== pIdx) return l;
      if (slot === 'headgear') {
        return { ...l, headgear: cycleUnlockedHeadgear(l.headgear, unlockedGear) };
      }
      if (slot === 'aura') {
        return { ...l, aura: cycleUnlockedAura(l.aura, unlockedGear) };
      }
      return { ...l, weapon: cycleUnlockedWeapon(l.weapon ?? 'none', unlockedGear) };
    });
    onUpdateLoadouts(next);
  };

  return (
    <div className="fixed inset-0 z-40 bg-[#1D2B3E] text-white overflow-y-auto p-3 sm:p-8 landscape:px-safe short-landscape:py-2.5 pt-safe pb-safe">
      {/* Subtle Stickman Party Dot Pattern */}
      <div
        className="fixed inset-0 pointer-events-none opacity-15"
        style={{
          backgroundImage: 'radial-gradient(#ffffff 1.4px, transparent 1.4px)',
          backgroundSize: '24px 24px',
        }}
        aria-hidden="true"
      />
      <div className="relative z-10 max-w-5xl mx-auto space-y-5 sm:space-y-6 short-landscape:space-y-3">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-2xl bg-white hover:bg-amber-100 border-[3px] border-[#1a1a2e] text-sm font-display font-bold text-[#1a1a2e] shadow-[0_5px_0_#1a1a2e] active:translate-y-1 transition-transform cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4 stroke-[3]" />
          <span>Back to Party Menu</span>
        </button>

        {/* Glossy Stickman Party Game Banner */}
        <div
          className="relative overflow-hidden p-5 sm:p-6 short-landscape:p-3.5 rounded-3xl short-landscape:rounded-2xl border-[4px] border-[#1a1a2e] shadow-[0_6px_0_#1a1a2e] flex flex-col landscape:flex-row sm:flex-row landscape:items-center sm:items-center justify-between gap-5 short-landscape:gap-3"
          style={{ background: game.bgGradient }}
        >
          <div className="flex items-center gap-4 sm:gap-5">
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl p-1.5 bg-white border-[3.5px] border-[#1a1a2e] shrink-0 shadow-[0_5px_0_#1a1a2e]">
              <GameCoverArt game={game} />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#1a1a2e]/75 text-[11px] font-mono font-bold text-[#FFCC00]">
                {game.genre} · Top-Down Party Arena
              </div>
              <h1 className="font-display text-3xl sm:text-5xl font-bold text-white comic-text-shadow mt-1 leading-none">
                {game.title}
              </h1>
              <p className="text-sm text-slate-100 font-medium mt-1.5 max-w-xl">{game.description}</p>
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
            className="relative overflow-hidden px-8 py-4 min-h-[56px] rounded-2xl font-display font-bold text-2xl tracking-wide text-[#1a1a2e] bg-[#34C759] hover:bg-emerald-400 flex items-center justify-center gap-2.5 border-[4px] border-[#1a1a2e] shadow-[0_6px_0_#1a1a2e] shrink-0 active:translate-y-1 transition-transform cursor-pointer"
          >
            <span className="absolute inset-0 gloss-icon-sheen pointer-events-none" />
            <Play className="w-6 h-6 fill-current relative z-10" />
            <span className="relative z-10">PLAY</span>
          </button>
        </div>

        {/* Player Count & Stickman Fighter Selection */}
        <div className="bg-[#FFFDF7] text-[#1a1a2e] border-[4px] border-[#1a1a2e] shadow-[0_6px_0_#1a1a2e] rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-[#007AFF] border-[3px] border-[#1a1a2e] flex items-center justify-center text-white shadow-[0_3px_0_#1a1a2e]">
                <Users className="w-5 h-5" />
              </span>
              <h2 className="font-display text-2xl font-bold text-[#1a1a2e]">Select Fighters</h2>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="px-3 py-1.5 rounded-xl bg-[#FEF3C7] border-[2.5px] border-[#1a1a2e] text-xs font-display font-bold text-[#1a1a2e] shadow-[0_2px_0_#1a1a2e] flex items-center gap-1.5">
                <Crown className="w-3.5 h-3.5 text-[#D97706]" />
                <span>
                  Gear: {unlockedGear.length}/{EQUIPMENT_CATALOG.length} Unlocked
                </span>
              </div>
              <div className="flex items-center gap-1.5 p-1.5 bg-[#E2E8F0] border-[3px] border-[#1a1a2e] rounded-2xl">
                {([2, 3, 4] as const).map((cnt) => (
                  <button
                    key={cnt}
                    onClick={() => setPlayerCount(cnt)}
                    className={`px-4 py-2 min-h-[40px] text-xs sm:text-sm font-display font-bold rounded-xl transition-all cursor-pointer ${
                      playerCount === cnt
                        ? 'bg-[#FFCC00] text-[#1a1a2e] border-2 border-[#1a1a2e] shadow-[0_3px_0_#1a1a2e]'
                        : 'text-zinc-600 hover:text-[#1a1a2e] border-2 border-transparent'
                    }`}
                  >
                    {cnt} Players
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 landscape:grid-cols-4 lg:grid-cols-4 gap-3 sm:gap-4 short-landscape:gap-2.5">
            {Array.from({ length: playerCount }).map((_, idx) => {
              const col = PLAYER_COLORS[idx];
              const charObj = CHARACTERS.find((c) => c.id === chars[idx]) ?? CHARACTERS[0];
              const loadout = playerLoadouts[idx] ?? {
                headgear: 'none',
                aura: 'none',
                weapon: 'none',
              };
              const hatItem = getEquipmentById(loadout.headgear);
              const auraItem = getEquipmentById(loadout.aura);
              const weaponItem = getEquipmentById(loadout.weapon);
              return (
                <div
                  key={idx}
                  className="p-3.5 sm:p-4 rounded-2xl bg-white border-[3.5px] border-[#1a1a2e] shadow-[0_5px_0_#1a1a2e] flex flex-col gap-2.5"
                >
                  <button
                    type="button"
                    onClick={() => cycleChar(idx)}
                    className="text-left transition-transform active:translate-y-0.5 cursor-pointer flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border-[2.5px] border-[#1a1a2e] font-display text-sm font-bold text-white shadow-[0_2px_0_#1a1a2e]"
                        style={{ backgroundColor: col.hex, color: idx === 3 ? '#1a1a2e' : '#FFFFFF' }}
                      >
                        <StickmanIcon
                          color={idx === 3 ? '#1a1a2e' : '#FFFFFF'}
                          size={22}
                          headgear={loadout.headgear}
                          aura={loadout.aura}
                          weapon={loadout.weapon}
                        />
                        <span>{col.label}</span>
                      </span>
                      <span className="text-[11px] font-mono font-bold text-zinc-500">Tap swap</span>
                    </div>

                    <CharacterPreview2D characterId={charObj.id} color={col} />

                    <div>
                      <div className="font-display text-base font-bold text-[#1a1a2e] leading-tight">{charObj.name}</div>
                      <div className="text-xs font-semibold text-zinc-500">{charObj.trait}</div>
                    </div>
                  </button>

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => cycleGear(idx, 'headgear')}
                      className="px-2 py-1.5 rounded-xl bg-amber-50 hover:bg-[#FFCC00] border-2 border-[#1a1a2e] text-[10px] font-display font-bold text-[#1a1a2e] shadow-[0_2px_0_#1a1a2e] active:translate-y-0.5 cursor-pointer flex items-center justify-center gap-1 truncate"
                      title="Cycle Headgear"
                    >
                      <Crown className="w-3 h-3 shrink-0 text-[#D97706]" />
                      <span className="truncate">{hatItem ? hatItem.name : 'No Hat'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => cycleGear(idx, 'aura')}
                      className="px-2 py-1.5 rounded-xl bg-sky-50 hover:bg-[#FFCC00] border-2 border-[#1a1a2e] text-[10px] font-display font-bold text-[#1a1a2e] shadow-[0_2px_0_#1a1a2e] active:translate-y-0.5 cursor-pointer flex items-center justify-center gap-1 truncate"
                      title="Cycle Back/Aura"
                    >
                      <Sparkles className="w-3 h-3 shrink-0 text-[#007AFF]" />
                      <span className="truncate">{auraItem ? auraItem.name : 'No Back'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => cycleGear(idx, 'weapon')}
                      className="col-span-2 px-2 py-1.5 rounded-xl bg-rose-50 hover:bg-[#FFCC00] border-2 border-[#1a1a2e] text-[10px] font-display font-bold text-[#1a1a2e] shadow-[0_2px_0_#1a1a2e] active:translate-y-0.5 cursor-pointer flex items-center justify-center gap-1 truncate"
                      title="Cycle Weapon"
                    >
                      <Swords className="w-3 h-3 shrink-0 text-[#FF3B30]" />
                      <span className="truncate">{weaponItem ? weaponItem.name : 'No Weapon'}</span>
                    </button>
                  </div>

                  <div className="text-[11px] font-mono font-bold text-[#007AFF]">
                    Seat: {playerCount === 2 && idx === 1 ? '↗ Top Right' : `${['↙', '↘', '↗', '↖'][idx]} ${SEAT_LABELS[idx]}`}
                  </div>

                  <div className="pt-2 border-t-2 border-zinc-900/10 text-[11px] font-mono text-zinc-600">
                    {col.keyHintMove} · {col.keyHintAct1}/{col.keyHintAct2}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Arena & Match Rules */}
        <div className="grid grid-cols-1 landscape:grid-cols-2 md:grid-cols-2 gap-4 short-landscape:gap-3">
          <div className="bg-[#FFFDF7] text-[#1a1a2e] border-[4px] border-[#1a1a2e] shadow-[0_6px_0_#1a1a2e] rounded-3xl p-5 space-y-4">
            <h3 className="font-display text-xl font-bold text-[#1a1a2e]">Arena Selection</h3>
            <div className="space-y-2.5">
              {game.arenas.map((ar, idx) => (
                <button
                  key={ar.name}
                  onClick={() => setArenaIndex(idx)}
                  className={`w-full text-left px-4 py-3.5 min-h-[48px] rounded-2xl border-[3px] transition-all active:translate-y-0.5 cursor-pointer ${
                    arenaIndex === idx
                      ? 'bg-[#FFCC00] border-[#1a1a2e] text-[#1a1a2e] shadow-[0_4px_0_#1a1a2e]'
                      : 'bg-white border-zinc-900/20 text-zinc-700 hover:border-[#1a1a2e]'
                  }`}
                >
                  <div className="font-display text-base font-bold">{ar.name}</div>
                  <div className="text-xs font-medium text-zinc-700">{ar.subtitle}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="bg-[#FFFDF7] text-[#1a1a2e] border-[4px] border-[#1a1a2e] shadow-[0_6px_0_#1a1a2e] rounded-3xl p-5 space-y-4">
            <h3 className="font-display text-xl font-bold text-[#1a1a2e]">Match Settings</h3>

            <div className="space-y-3 text-xs">
              {!game.coopOnly && playerCount === 4 && (
                <label className="flex items-center justify-between p-3.5 rounded-2xl bg-sky-100 border-[3px] border-[#1a1a2e] cursor-pointer shadow-[0_3px_0_#1a1a2e]">
                  <div>
                    <div className="text-[#1a1a2e] font-display font-bold text-sm">
                      {game.teamModeLabel ?? '2v2 Team Mode (P1+P3 vs P2+P4)'}
                    </div>
                    <div className="text-[11px] text-sky-900 font-semibold">
                      Combine Team Red+Green vs Team Blue+Yellow scores!
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={teamMode}
                    onChange={(e) => setTeamMode(e.target.checked)}
                    className="w-5 h-5 accent-[#007AFF] shrink-0"
                  />
                </label>
              )}

              {game.supportsCoopToggle && (
                <label className="flex items-center justify-between p-3.5 rounded-2xl bg-emerald-50 border-[3px] border-[#1a1a2e]/30 cursor-pointer">
                  <span className="text-[#1a1a2e] font-display font-bold text-sm">{game.coopToggleLabel}</span>
                  <input
                    type="checkbox"
                    checked={coopMode}
                    onChange={(e) => setCoopMode(e.target.checked)}
                    className="w-5 h-5 accent-[#34C759]"
                  />
                </label>
              )}

              <div>
                <div className="text-zinc-600 font-display font-bold text-xs mb-1.5">Rounds to Win Trophy</div>
                <div className="grid grid-cols-3 gap-1.5 p-1.5 bg-[#E2E8F0] border-[3px] border-[#1a1a2e] rounded-2xl">
                  {([1, 3, 5] as const).map((r) => (
                    <button
                      key={r}
                      onClick={() => setRoundsToWin(r)}
                      className={`py-2.5 font-display font-bold rounded-xl cursor-pointer transition-all ${
                        roundsToWin === r
                          ? 'bg-[#007AFF] text-white border-2 border-[#1a1a2e] shadow-[0_2px_0_#1a1a2e]'
                          : 'text-zinc-700 border-2 border-transparent'
                      }`}
                    >
                      First to {r}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-zinc-600 font-display font-bold text-xs mb-1.5">Round Duration</div>
                <div className="grid grid-cols-3 gap-1.5 p-1.5 bg-[#E2E8F0] border-[3px] border-[#1a1a2e] rounded-2xl">
                  {([45, 60, 90] as const).map((sec) => (
                    <button
                      key={sec}
                      onClick={() => setRoundDuration(sec)}
                      className={`py-2.5 font-display font-bold rounded-xl cursor-pointer transition-all ${
                        roundDuration === sec
                          ? 'bg-[#34C759] text-[#1a1a2e] border-2 border-[#1a1a2e] shadow-[0_2px_0_#1a1a2e]'
                          : 'text-zinc-700 border-2 border-transparent'
                      }`}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-zinc-600 font-display font-bold text-xs mb-1.5">Hazard Intensity</div>
                <div className="grid grid-cols-3 gap-1.5 p-1.5 bg-[#E2E8F0] border-[3px] border-[#1a1a2e] rounded-2xl">
                  {(['chill', 'normal', 'mayhem'] as const).map((d) => (
                    <button
                      key={d}
                      onClick={() => setDifficulty(d)}
                      className={`py-2.5 font-display font-bold capitalize rounded-xl cursor-pointer transition-all ${
                        difficulty === d
                          ? 'bg-[#FF3B30] text-white border-2 border-[#1a1a2e] shadow-[0_2px_0_#1a1a2e]'
                          : 'text-zinc-700 border-2 border-transparent'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              {game.id === 'treasure_trouble' && (
                <div>
                  <div className="text-zinc-600 font-display font-bold text-xs mb-1.5">Gold Score Limit</div>
                  <div className="grid grid-cols-3 gap-1.5 p-1.5 bg-[#E2E8F0] border-[3px] border-[#1a1a2e] rounded-2xl">
                    {[0, 25, 35].map((lim) => (
                      <button
                        key={lim}
                        onClick={() => setScoreLimit(lim)}
                        className={`py-2.5 font-display font-bold rounded-xl cursor-pointer transition-all ${
                          scoreLimit === lim
                            ? 'bg-[#FFCC00] text-[#1a1a2e] border-2 border-[#1a1a2e] shadow-[0_2px_0_#1a1a2e]'
                            : 'text-zinc-700 border-2 border-transparent'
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
