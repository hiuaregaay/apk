import React, { useState } from 'react';
import {
  Bot,
  ChevronLeft,
  Compass,
  Crown,
  Flame,
  Flag,
  Palmtree,
  Play,
  RotateCcw,
  Snowflake,
  Sparkles,
  Swords,
  Trophy,
  User,
  Users,
} from 'lucide-react';
import { ArcadeAudio } from '../audio/ArcadeAudio';
import { ADVENTURE_BOARD_LIST } from '../data/adventureBoards';
import {
  EQUIPMENT_CATALOG,
  cycleUnlockedAura,
  cycleUnlockedHeadgear,
  cycleUnlockedWeapon,
  getEquipmentById,
} from '../data/equipmentCatalog';
import { PLAYER_COLORS } from '../data/gamesCatalog';
import {
  AdventureWinMode,
  BoardMapId,
  EquipmentItemId,
  PlayerEquipmentLoadout,
} from '../types';
import { StickmanIcon } from './StickmanBadge';

export interface AdventureSetupConfig {
  playerCount: 2 | 3 | 4;
  botFlags: boolean[];
  mapId: BoardMapId;
  winMode: AdventureWinMode;
  targetTrophies: 3 | 5 | 8;
  loadouts: PlayerEquipmentLoadout[];
}

interface AdventureSetupModalProps {
  audio: ArcadeAudio;
  hasSavedAdventure: boolean;
  savedSummary?: string;
  unlockedGear: EquipmentItemId[];
  playerLoadouts: PlayerEquipmentLoadout[];
  onUpdateLoadouts: (next: PlayerEquipmentLoadout[]) => void;
  onResumeSaved: () => void;
  onStartAdventure: (config: AdventureSetupConfig) => void;
  onBack: () => void;
}

const MAP_ICONS: Record<BoardMapId, React.ReactNode> = {
  grand_archipelago: <Flag className="w-7 h-7 text-[#1a1a2e]" />,
  sunny_island: <Palmtree className="w-7 h-7 text-[#1a1a2e]" />,
  volcano_lava: <Flame className="w-7 h-7 text-[#1a1a2e]" />,
  frosty_winter: <Snowflake className="w-7 h-7 text-[#1a1a2e]" />,
};

export const AdventureSetupModal: React.FC<AdventureSetupModalProps> = ({
  audio,
  hasSavedAdventure,
  savedSummary,
  unlockedGear,
  playerLoadouts,
  onUpdateLoadouts,
  onResumeSaved,
  onStartAdventure,
  onBack,
}) => {
  const [playerCount, setPlayerCount] = useState<2 | 3 | 4>(4);
  const [botFlags, setBotFlags] = useState<boolean[]>([false, false, true, true]);
  const [mapId, setMapId] = useState<BoardMapId>('grand_archipelago');
  const [winMode, setWinMode] = useState<AdventureWinMode>('race_to_end');
  const [targetTrophies, setTargetTrophies] = useState<3 | 5 | 8>(5);

  const cycleGear = (idx: number, slot: 'headgear' | 'aura' | 'weapon') => {
    audio.unlock();
    audio.playUiClick();
    const next = playerLoadouts.map((l, i) => {
      if (i !== idx) return l;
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

  const toggleSlotBot = (idx: number) => {
    audio.unlock();
    audio.playUiClick();
    setBotFlags((prev) => {
      const next = [...prev];
      const proposingBot = !next[idx];
      next[idx] = proposingBot;
      // Guarantee at least 1 Human player among active slots
      const activeHumans = next.slice(0, playerCount).filter((isBot) => !isBot).length;
      if (activeHumans === 0) {
        return prev;
      }
      return next;
    });
  };

  const handlePlayerCount = (cnt: 2 | 3 | 4) => {
    audio.unlock();
    audio.playUiClick();
    setPlayerCount(cnt);
    setBotFlags((prev) => {
      const next = [...prev];
      const activeHumans = next.slice(0, cnt).filter((b) => !b).length;
      if (activeHumans === 0) {
        next[0] = false;
      }
      return next;
    });
  };

  return (
    <div className="fixed inset-0 z-40 bg-[#1D2B3E] text-white overflow-y-auto p-3 sm:p-8 landscape:px-safe short-landscape:py-2.5 pt-safe pb-safe">
      <div
        className="fixed inset-0 pointer-events-none opacity-15"
        style={{
          backgroundImage: 'radial-gradient(#ffffff 1.4px, transparent 1.4px)',
          backgroundSize: '24px 24px',
        }}
        aria-hidden="true"
      />

      <div className="relative z-10 max-w-5xl mx-auto space-y-5 short-landscape:space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={() => {
              audio.playUiClick();
              onBack();
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-2xl bg-white hover:bg-amber-100 border-[3.5px] border-[#1a1a2e] text-sm font-display font-bold text-[#1a1a2e] shadow-[0_5px_0_#1a1a2e] active:translate-y-1 transition-transform cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4 stroke-[3]" />
            <span>Back to Arcade</span>
          </button>

          {hasSavedAdventure && (
            <button
              onClick={() => {
                audio.unlock();
                audio.playPowerup();
                onResumeSaved();
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-2xl bg-[#007AFF] hover:bg-sky-500 border-[3.5px] border-[#1a1a2e] text-sm font-display font-bold text-white shadow-[0_5px_0_#1a1a2e] active:translate-y-1 transition-transform cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Resume Saved Board{savedSummary ? ` (${savedSummary})` : ''}</span>
            </button>
          )}
        </div>

        {/* Hero Stickman Adventure Header */}
        <div className="relative overflow-hidden rounded-3xl short-landscape:rounded-2xl border-[4px] border-[#1a1a2e] bg-gradient-to-r from-[#FF3B30] via-[#FF9500] to-[#FFCC00] p-5 sm:p-6 short-landscape:p-3.5 shadow-[0_6px_0_#1a1a2e] flex flex-col landscape:flex-row sm:flex-row landscape:items-center sm:items-center justify-between gap-4 short-landscape:gap-3">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white border-[3.5px] border-[#1a1a2e] shadow-[0_5px_0_#1a1a2e] flex items-center justify-center shrink-0">
              <Compass className="w-10 h-10 text-[#FF3B30]" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#1a1a2e] text-[#FFCC00] text-xs font-display font-bold uppercase tracking-wider">
                <span>Board Mode Setup</span>
              </div>
              <h1 className="font-display text-3xl sm:text-5xl font-bold text-white comic-text-shadow leading-none mt-1">
                ADVENTURE MODE
              </h1>
              <p className="text-xs sm:text-sm font-bold text-[#1a1a2e] mt-1">
                Spin 1–9, battle in party mini-games, and unlock weapons in 1st & 2nd place!
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              audio.unlock();
              audio.playPowerup();
              onStartAdventure({
                playerCount,
                botFlags: botFlags.slice(0, playerCount),
                mapId,
                winMode,
                targetTrophies,
                loadouts: playerLoadouts.slice(0, playerCount),
              });
            }}
            className="relative overflow-hidden px-8 py-4 min-h-[56px] rounded-2xl bg-[#34C759] hover:bg-emerald-400 text-[#1a1a2e] font-display font-bold text-2xl border-[4px] border-[#1a1a2e] shadow-[0_6px_0_#1a1a2e] active:translate-y-1 transition-transform flex items-center justify-center gap-2.5 shrink-0 cursor-pointer"
          >
            <span className="absolute inset-0 gloss-icon-sheen pointer-events-none" />
            <Play className="w-6 h-6 fill-current relative z-10" />
            <span className="relative z-10">PLAY</span>
          </button>
        </div>

        {/* Section 1: Players & Human/Bot Slots */}
        <section className="bg-[#FFFDF7] text-[#1a1a2e] border-[4px] border-[#1a1a2e] shadow-[0_6px_0_#1a1a2e] rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-[#FF3B30] border-[3px] border-[#1a1a2e] flex items-center justify-center text-white shadow-[0_3px_0_#1a1a2e]">
                <Users className="w-5 h-5" />
              </span>
              <div>
                <h2 className="font-display text-2xl font-bold leading-none">Players & AI Bots</h2>
                <p className="text-xs font-semibold text-zinc-500 mt-0.5">
                  Tap any slot to switch HUMAN / BOT · Equip Hats, Wings & Weapons below
                </p>
              </div>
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
                    onClick={() => handlePlayerCount(cnt)}
                    className={`px-4 py-2 min-h-[42px] rounded-xl font-display font-bold text-sm transition-all cursor-pointer ${
                      playerCount === cnt
                        ? 'bg-[#FFCC00] text-[#1a1a2e] border-2 border-[#1a1a2e] shadow-[0_3px_0_#1a1a2e]'
                        : 'text-zinc-700 border-2 border-transparent'
                    }`}
                  >
                    {cnt} Players
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 landscape:grid-cols-4 lg:grid-cols-4 gap-3.5 short-landscape:gap-2.5">
            {Array.from({ length: playerCount }).map((_, idx) => {
              const col = PLAYER_COLORS[idx];
              const isBot = botFlags[idx];
              const isOnlyHuman =
                !isBot && botFlags.slice(0, playerCount).filter((b) => !b).length === 1;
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
                  className="relative overflow-hidden p-3.5 rounded-2xl border-[3.5px] border-[#1a1a2e] shadow-[0_5px_0_#1a1a2e] flex flex-col items-center gap-2"
                  style={{ backgroundColor: col.hex }}
                >
                  <div className="absolute inset-0 gloss-icon-sheen pointer-events-none" />

                  <button
                    type="button"
                    onClick={() => toggleSlotBot(idx)}
                    disabled={isOnlyHuman}
                    className={`relative z-10 w-full flex flex-col items-center gap-2 text-left transition-transform ${
                      isOnlyHuman
                        ? 'cursor-default'
                        : 'active:translate-y-0.5 cursor-pointer'
                    }`}
                  >
                    <div className="w-full flex items-center justify-between gap-1">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#1a1a2e] text-white font-display font-bold text-xs inline-flex items-center gap-1">
                        <span>{col.label}</span>
                        <span className="text-[10px] text-[#FFCC00] font-mono">
                          {playerCount === 2 && idx === 1 ? '↗TR' : ['↙BL', '↘BR', '↗TR', '↖TL'][idx]}
                        </span>
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full border-2 border-[#1a1a2e] font-display font-bold text-[11px] flex items-center gap-1 ${
                          isBot ? 'bg-slate-900 text-[#38BDF8]' : 'bg-white text-[#1a1a2e]'
                        }`}
                      >
                        {isBot ? <Bot className="w-3.5 h-3.5" /> : <User className="w-3.5 h-3.5" />}
                        <span>{isBot ? 'BOT' : 'HUMAN'}</span>
                      </span>
                    </div>

                    <div className="w-20 h-20 rounded-2xl bg-white/95 border-[3px] border-[#1a1a2e] flex items-center justify-center shadow-[0_4px_0_#1a1a2e]">
                      <StickmanIcon
                        color={col.hex}
                        size={58}
                        pose={isBot ? 'idle' : 'cheer'}
                        isBot={isBot}
                        headgear={loadout.headgear}
                        aura={loadout.aura}
                        weapon={loadout.weapon}
                      />
                    </div>

                    <div
                      className="text-[11px] font-display font-bold text-center"
                      style={{ color: idx === 3 ? '#1a1a2e' : '#FFFFFF' }}
                    >
                      {isBot
                        ? 'Auto AI (Tap Swap)'
                        : isOnlyHuman
                          ? 'Human (Required)'
                          : 'Tap Icon to Swap BOT'}
                    </div>
                  </button>

                  {/* Stickman Gear Loadout Controls (Hat / Back / Weapon) */}
                  <div className="relative z-10 w-full grid grid-cols-2 gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => cycleGear(idx, 'headgear')}
                      className="px-2 py-1.5 rounded-xl bg-white/95 hover:bg-[#FFCC00] border-2 border-[#1a1a2e] text-[10px] font-display font-bold text-[#1a1a2e] shadow-[0_2px_0_#1a1a2e] active:translate-y-0.5 cursor-pointer flex items-center justify-center gap-1 truncate"
                      title="Cycle Headgear"
                    >
                      <Crown className="w-3 h-3 shrink-0 text-[#D97706]" />
                      <span className="truncate">{hatItem ? hatItem.name : 'No Hat'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => cycleGear(idx, 'aura')}
                      className="px-2 py-1.5 rounded-xl bg-white/95 hover:bg-[#FFCC00] border-2 border-[#1a1a2e] text-[10px] font-display font-bold text-[#1a1a2e] shadow-[0_2px_0_#1a1a2e] active:translate-y-0.5 cursor-pointer flex items-center justify-center gap-1 truncate"
                      title="Cycle Back/Aura"
                    >
                      <Sparkles className="w-3 h-3 shrink-0 text-[#007AFF]" />
                      <span className="truncate">{auraItem ? auraItem.name : 'No Back'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => cycleGear(idx, 'weapon')}
                      className="col-span-2 px-2 py-1.5 rounded-xl bg-white/95 hover:bg-[#FFCC00] border-2 border-[#1a1a2e] text-[10px] font-display font-bold text-[#1a1a2e] shadow-[0_2px_0_#1a1a2e] active:translate-y-0.5 cursor-pointer flex items-center justify-center gap-1 truncate"
                      title="Cycle Weapon"
                    >
                      <Swords className="w-3 h-3 shrink-0 text-[#FF3B30]" />
                      <span className="truncate">{weaponItem ? weaponItem.name : 'No Weapon'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Section 2: Board Map & Adventure Mode (Trophy Hunt vs Race to the End) */}
        <div className="grid grid-cols-1 landscape:grid-cols-3 lg:grid-cols-3 gap-4 short-landscape:gap-3">
          <section className="landscape:col-span-2 lg:col-span-2 bg-[#FFFDF7] text-[#1a1a2e] border-[4px] border-[#1a1a2e] shadow-[0_6px_0_#1a1a2e] rounded-3xl p-5 short-landscape:p-3.5 space-y-4 short-landscape:space-y-2.5">
            <h2 className="font-display text-2xl font-bold">Choose Board Map</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {ADVENTURE_BOARD_LIST.map((board) => {
                const selected = mapId === board.id;
                const portalCount = board.nodes.filter((n) => n.kind === 'warp').length;
                return (
                  <button
                    key={board.id}
                    onClick={() => {
                      audio.unlock();
                      audio.playUiClick();
                      setMapId(board.id);
                    }}
                    className={`relative overflow-hidden rounded-2xl border-[3.5px] border-[#1a1a2e] p-4 text-left transition-all active:translate-y-1 cursor-pointer flex flex-col justify-between gap-2.5 ${
                      selected
                        ? 'ring-4 ring-[#FFCC00] shadow-[0_6px_0_#1a1a2e] -translate-y-0.5'
                        : 'opacity-85 hover:opacity-100 shadow-[0_4px_0_#1a1a2e]'
                    }`}
                    style={{ background: board.cardBg }}
                  >
                    <div className="flex items-center justify-between">
                      <div className="w-11 h-11 rounded-2xl bg-white border-[3px] border-[#1a1a2e] flex items-center justify-center shadow-[0_3px_0_#1a1a2e]">
                        {MAP_ICONS[board.id]}
                      </div>
                      <div className="flex items-center gap-1.5">
                        {board.id === 'grand_archipelago' && (
                          <span className="px-2 py-0.5 rounded-full bg-[#FF3B30] text-white border-2 border-[#1a1a2e] font-display font-bold text-[10px]">
                            MEGA MAP
                          </span>
                        )}
                        {selected && (
                          <span className="px-2.5 py-0.5 rounded-full bg-[#FFCC00] text-[#1a1a2e] border-2 border-[#1a1a2e] font-display font-bold text-[10px]">
                            SELECTED
                          </span>
                        )}
                      </div>
                    </div>

                    <div>
                      <div className="font-display text-xl font-bold text-white comic-text-shadow leading-tight">
                        {board.name}
                      </div>
                      <div className="text-[11px] font-bold text-white/95 mt-0.5">
                        {board.subtitle}
                      </div>
                      <div className="text-[11px] font-semibold text-white/85 mt-1 leading-snug">
                        {board.tagline}
                      </div>
                    </div>

                    <div className="text-[10px] font-mono font-bold text-white bg-[#1a1a2e]/70 rounded-xl px-2.5 py-1 w-fit">
                      {board.nodes.length} Tiles · {portalCount} Portals · {board.bridges.length} Bridges
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="bg-[#FFFDF7] text-[#1a1a2e] border-[4px] border-[#1a1a2e] shadow-[0_6px_0_#1a1a2e] rounded-3xl p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3.5">
              <div className="flex items-center gap-2">
                {winMode === 'race_to_end' ? (
                  <Flag className="w-6 h-6 text-[#FF3B30]" />
                ) : (
                  <Trophy className="w-6 h-6 text-[#FF9500]" />
                )}
                <h2 className="font-display text-2xl font-bold">Win Mode</h2>
              </div>

              {/* Race vs Trophy Hunt Mode Toggle */}
              <div className="grid grid-cols-2 gap-2 p-1.5 bg-[#E2E8F0] border-[3px] border-[#1a1a2e] rounded-2xl">
                <button
                  type="button"
                  onClick={() => {
                    audio.unlock();
                    audio.playUiClick();
                    setWinMode('race_to_end');
                  }}
                  className={`py-2.5 px-2 rounded-xl font-display font-bold text-xs flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                    winMode === 'race_to_end'
                      ? 'bg-[#FF3B30] text-white border-2 border-[#1a1a2e] shadow-[0_3px_0_#1a1a2e]'
                      : 'text-zinc-700 border-2 border-transparent'
                  }`}
                >
                  <Flag className="w-4 h-4" />
                  <span>Race to Finish</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    audio.unlock();
                    audio.playUiClick();
                    setWinMode('trophy_hunt');
                  }}
                  className={`py-2.5 px-2 rounded-xl font-display font-bold text-xs flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                    winMode === 'trophy_hunt'
                      ? 'bg-[#FFCC00] text-[#1a1a2e] border-2 border-[#1a1a2e] shadow-[0_3px_0_#1a1a2e]'
                      : 'text-zinc-700 border-2 border-transparent'
                  }`}
                >
                  <Trophy className="w-4 h-4" />
                  <span>Trophy Hunt</span>
                </button>
              </div>

              {winMode === 'trophy_hunt' ? (
                <div className="space-y-2">
                  <div className="text-xs font-display font-bold text-zinc-700">
                    Target Trophies to Win
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    {([3, 5, 8] as const).map((goal) => {
                      const active = targetTrophies === goal;
                      return (
                        <button
                          key={goal}
                          onClick={() => {
                            audio.unlock();
                            audio.playUiClick();
                            setTargetTrophies(goal);
                          }}
                          className={`py-3.5 rounded-2xl border-[3.5px] border-[#1a1a2e] flex flex-col items-center justify-center gap-1 transition-all active:translate-y-1 cursor-pointer ${
                            active
                              ? 'bg-[#FFCC00] text-[#1a1a2e] shadow-[0_5px_0_#1a1a2e]'
                              : 'bg-white text-zinc-700 shadow-[0_3px_0_#1a1a2e]'
                          }`}
                        >
                          <span className="font-display text-2xl font-bold leading-none">{goal}</span>
                          <span className="text-[11px] font-display font-bold">
                            {goal === 3 ? 'Quick' : goal === 5 ? 'Classic' : 'Marathon'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-2xl bg-amber-50 border-[3px] border-[#1a1a2e] text-xs space-y-1.5">
                  <div className="font-display font-bold text-sm text-[#FF3B30]">
                    Race to the End Rules
                  </div>
                  <p className="font-semibold text-zinc-700 leading-snug">
                    Sprint across bridges, shortcuts & portals! First Stickman to reach the checkered{' '}
                    <strong>FINISH</strong> pedestal wins 1st Place!
                  </p>
                </div>
              )}
            </div>

            <div className="p-3.5 rounded-2xl bg-[#1E2936] text-white border-[3px] border-[#1a1a2e] text-xs space-y-1">
              <div className="font-display font-bold text-[#FFCC00]">Adventure Rules</div>
              <div>
                • <strong>1–9 Wheel Spin:</strong> Opening roll-off sets Turn Order, then spin 1–9 each turn!
              </div>
              {winMode === 'race_to_end' ? (
                <div>
                  • Spend <strong>10 Coins</strong> at green Boost Shops for <strong>+3 Steps</strong>!
                </div>
              ) : (
                <div>
                  • Trophy Pedestal costs <strong>15 Coins</strong> and relocates after purchase.
                </div>
              )}
              <div>
                • <strong>1st & 2nd Place Humans</strong> win unlockable Weapons & Gear!
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

