import React, { useState } from 'react';
import { Crown, Flame, Lock, Shield, Sliders, Sparkles, Swords, Trophy, X } from 'lucide-react';
import { EQUIPMENT_CATALOG, EquipmentItem } from '../data/equipmentCatalog';
import { PLAYER_COLORS } from '../data/gamesCatalog';
import { ArcadeStats, DailyChallengeState, DEFAULT_ARCADE_SETTINGS } from '../storage';
import {
  ArcadeSettings,
  AuraId,
  ControlSize,
  EquipmentCategory,
  EquipmentItemId,
  GraphicsQuality,
  HeadgearId,
  PlayerEquipmentLoadout,
  WeaponId,
} from '../types';
import { StickmanIcon } from './StickmanBadge';

export type SettingsModalTab = 'settings' | 'locker' | 'stats';

interface ArcadeSettingsModalProps {
  settings: ArcadeSettings;
  initialTab?: SettingsModalTab;
  unlockedGear?: EquipmentItemId[];
  playerLoadouts?: PlayerEquipmentLoadout[];
  onUpdateLoadouts?: (next: PlayerEquipmentLoadout[]) => void;
  stats?: ArcadeStats;
  dailyChallenge?: DailyChallengeState & { completedToday: boolean };
  onResetStats?: () => void;
  onUpdate: (next: ArcadeSettings) => void;
  onClose: () => void;
}

export const ArcadeSettingsModal: React.FC<ArcadeSettingsModalProps> = ({
  settings,
  initialTab = 'settings',
  unlockedGear = [],
  playerLoadouts = [],
  onUpdateLoadouts,
  stats,
  dailyChallenge,
  onResetStats,
  onUpdate,
  onClose,
}) => {
  const [tab, setTab] = useState<SettingsModalTab>(initialTab);
  const [lockerPlayer, setLockerPlayer] = useState<0 | 1 | 2 | 3>(0);
  const [lockerCat, setLockerCat] = useState<EquipmentCategory>('headgear');

  const update = (patch: Partial<ArcadeSettings>) => {
    onUpdate({ ...settings, ...patch });
  };

  const activeLoadout: PlayerEquipmentLoadout = playerLoadouts[lockerPlayer] ?? {
    headgear: 'none',
    aura: 'none',
    weapon: 'none',
  };

  const unlockedSet = new Set<string>(unlockedGear);

  const handleEquip = (item: EquipmentItem | null) => {
    if (!onUpdateLoadouts || playerLoadouts.length < 4) return;
    if (item && !unlockedSet.has(item.id)) return;
    const next = playerLoadouts.map((l, idx) => {
      if (idx !== lockerPlayer) return l;
      if (lockerCat === 'headgear') {
        return { ...l, headgear: (item?.id ?? 'none') as HeadgearId };
      }
      if (lockerCat === 'aura') {
        return { ...l, aura: (item?.id ?? 'none') as AuraId };
      }
      return { ...l, weapon: (item?.id ?? 'none') as WeaponId };
    });
    onUpdateLoadouts(next);
  };

  const currentEquippedId =
    lockerCat === 'headgear'
      ? activeLoadout.headgear
      : lockerCat === 'aura'
        ? activeLoadout.aura
        : (activeLoadout.weapon ?? 'none');

  const catItems = EQUIPMENT_CATALOG.filter((item) => item.category === lockerCat);
  const activeColor = PLAYER_COLORS[lockerPlayer] ?? PLAYER_COLORS[0];

  return (
    <div className="fixed inset-0 z-50 bg-[#1B222A]/65 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border-[4px] border-[#232A32] rounded-[26px] shadow-[0_8px_0_rgba(21,26,32,0.3)] overflow-hidden max-h-[90dvh] flex flex-col text-[#232A32] animate-pop-in">
        {/* Clean Light Header */}
        <div className="px-5 pt-4 pb-3 bg-[#EAF2FA] border-b-[3px] border-[#232A32] shrink-0 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-full bg-[#7A8C9E] border-[2.5px] border-[#232A32] flex items-center justify-center text-white">
                {tab === 'locker' ? (
                  <Crown className="w-4 h-4 text-[#FFE135]" />
                ) : tab === 'stats' ? (
                  <Trophy className="w-4 h-4 text-[#FFE135]" />
                ) : (
                  <Sliders className="w-4 h-4" />
                )}
              </span>
              <h2 className="font-display text-2xl font-bold text-[#232A32] tracking-tight uppercase">
                {tab === 'locker' ? 'Locker' : tab === 'stats' ? 'Stats' : 'Settings'}
              </h2>
            </div>
            <button
              onClick={onClose}
              className="w-9 h-9 flex items-center justify-center text-[#232A32] bg-white hover:bg-slate-100 border-[2.5px] border-[#232A32] rounded-full shadow-[0_2px_0_#232A32] active:translate-y-0.5 cursor-pointer"
              aria-label="Close Menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Compact Integrated Tabs (Zero extra top-level menus!) */}
          <div className="grid grid-cols-3 gap-1 p-1 bg-white border-[2.5px] border-[#232A32] rounded-xl">
            {(
              [
                { id: 'settings', label: 'Settings' },
                { id: 'locker', label: `Locker (${unlockedGear.length})` },
                { id: 'stats', label: 'Stats' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`py-1.5 rounded-lg font-display font-bold text-xs cursor-pointer transition-colors ${
                  tab === t.id
                    ? 'bg-[#232A32] text-white'
                    : 'text-[#5A6674] hover:text-[#232A32]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* BODY */}
        <div className="p-5 sm:p-6 space-y-5 text-sm overflow-y-auto flex-1">
          {tab === 'settings' && (
            <>
              {/* Audio Sliders */}
              <div className="space-y-3.5 pb-4 border-b-2 border-[#E5ECF2]">
                <div className="font-display text-xs font-bold uppercase tracking-wider text-[#7A8C9E]">
                  Audio
                </div>
                {(
                  [
                    ['masterVolume', 'Master Volume'],
                    ['musicVolume', 'Arcade Music'],
                    ['sfxVolume', 'Sound Effects'],
                  ] as const
                ).map(([field, label]) => (
                  <label key={field} className="flex items-center justify-between gap-3">
                    <span className="w-28 text-[#232A32] font-semibold">{label}</span>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.02}
                      value={settings[field]}
                      onChange={(e) => update({ [field]: parseFloat(e.target.value) })}
                      className="flex-1 ink-slider"
                    />
                    <span className="w-10 text-right font-mono font-bold text-xs tabular-nums text-[#5A6674]">
                      {Math.round(settings[field] * 100)}%
                    </span>
                  </label>
                ))}

                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => update({ muted: !settings.muted })}
                    className={`py-2.5 px-3 rounded-xl border-[2.5px] border-[#232A32] font-display font-bold text-xs cursor-pointer transition-colors ${
                      settings.muted
                        ? 'bg-[#F25041] text-white shadow-[0_3px_0_#232A32]'
                        : 'bg-[#F2F6FA] text-[#232A32]'
                    }`}
                  >
                    {settings.muted ? 'Sound: OFF' : 'Sound: ON'}
                  </button>
                  <button
                    type="button"
                    onClick={() => update({ screenShake: !settings.screenShake })}
                    className={`py-2.5 px-3 rounded-xl border-[2.5px] border-[#232A32] font-display font-bold text-xs cursor-pointer transition-colors ${
                      settings.screenShake
                        ? 'bg-[#58B847] text-white shadow-[0_3px_0_#232A32]'
                        : 'bg-[#F2F6FA] text-[#232A32]'
                    }`}
                  >
                    {settings.screenShake ? 'Shake: ON' : 'Shake: OFF'}
                  </button>
                </div>
              </div>

              {/* Controls & Tabletop Mode */}
              <div className="space-y-3.5 pb-4 border-b-2 border-[#E5ECF2]">
                <div className="font-display text-xs font-bold uppercase tracking-wider text-[#7A8C9E]">
                  Controls & Layout
                </div>

                <button
                  type="button"
                  onClick={() =>
                    update({ tabletopFlipTopPlayers: !settings.tabletopFlipTopPlayers })
                  }
                  className={`w-full flex items-center justify-between gap-3 p-3 rounded-2xl border-[2.5px] border-[#232A32] cursor-pointer text-left transition-colors ${
                    settings.tabletopFlipTopPlayers
                      ? 'bg-[#EAF5FF] shadow-[0_3px_0_#1DA1E8]'
                      : 'bg-[#F7FAFD]'
                  }`}
                >
                  <div>
                    <div className="font-display font-bold text-[#232A32]">
                      Flip Top Player (180°)
                    </div>
                    <div className="text-[11px] text-[#5A6674]">
                      For face-to-face play across one phone or tablet
                    </div>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full border-2 border-[#232A32] font-display font-bold text-[11px] shrink-0 ${
                      settings.tabletopFlipTopPlayers
                        ? 'bg-[#1DA1E8] text-white'
                        : 'bg-white text-[#5A6674]'
                    }`}
                  >
                    {settings.tabletopFlipTopPlayers ? 'ON' : 'OFF'}
                  </span>
                </button>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-[#232A32] font-semibold">Joystick Size</span>
                  <div className="flex p-1 bg-[#EAF2FA] border-[2.5px] border-[#232A32] rounded-xl">
                    {(['compact', 'medium', 'large'] as ControlSize[]).map((sz) => (
                      <button
                        key={sz}
                        onClick={() => update({ joystickSize: sz })}
                        className={`px-3 py-1 text-xs font-display font-bold capitalize rounded-lg cursor-pointer ${
                          settings.joystickSize === sz
                            ? 'bg-[#232A32] text-white'
                            : 'text-[#5A6674] hover:text-[#232A32]'
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-[#232A32] font-semibold">Touch Pads</span>
                  <div className="flex p-1 bg-[#EAF2FA] border-[2.5px] border-[#232A32] rounded-xl">
                    {(['auto', 'always', 'off'] as const).map((mode) => (
                      <button
                        key={mode}
                        onClick={() => update({ showTouchControls: mode })}
                        className={`px-3 py-1 text-xs font-display font-bold capitalize rounded-lg cursor-pointer ${
                          settings.showTouchControls === mode
                            ? 'bg-[#232A32] text-white'
                            : 'text-[#5A6674] hover:text-[#232A32]'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Graphics */}
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#232A32] font-semibold">Graphics</span>
                <div className="flex p-1 bg-[#EAF2FA] border-[2.5px] border-[#232A32] rounded-xl">
                  {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                    <button
                      key={q}
                      onClick={() => update({ graphicsQuality: q })}
                      className={`px-3 py-1 text-xs font-display font-bold capitalize rounded-lg cursor-pointer ${
                        settings.graphicsQuality === q
                          ? 'bg-[#232A32] text-white'
                          : 'text-[#5A6674] hover:text-[#232A32]'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === 'locker' && (
            <div className="space-y-4">
              {/* Player Selector */}
              <div className="grid grid-cols-4 gap-1.5">
                {([0, 1, 2, 3] as const).map((pIdx) => {
                  const col = PLAYER_COLORS[pIdx];
                  const active = lockerPlayer === pIdx;
                  return (
                    <button
                      key={pIdx}
                      type="button"
                      onClick={() => setLockerPlayer(pIdx)}
                      className={`py-2 rounded-xl border-[2.5px] font-display font-bold text-xs cursor-pointer transition-transform ${
                        active
                          ? 'border-[#232A32] shadow-[0_3px_0_#232A32] -translate-y-0.5'
                          : 'border-[#D3E0EC] opacity-75 hover:opacity-100'
                      }`}
                      style={{
                        backgroundColor: col.hex,
                        color: pIdx === 3 ? '#232A32' : '#FFFFFF',
                      }}
                    >
                      {col.label}
                    </button>
                  );
                })}
              </div>

              {/* Live Stickman Preview */}
              <div className="flex items-center gap-4 p-3.5 rounded-2xl bg-[#F5F9FC] border-[3px] border-[#232A32]">
                <div
                  className="w-20 h-20 rounded-2xl border-[3px] border-[#232A32] flex items-center justify-center shrink-0 shadow-[0_3px_0_#232A32]"
                  style={{ backgroundColor: activeColor.hex }}
                >
                  <StickmanIcon
                    color="#FFFFFF"
                    size={56}
                    pose="cheer"
                    headgear={activeLoadout.headgear}
                    aura={activeLoadout.aura}
                    weapon={activeLoadout.weapon}
                  />
                </div>
                <div className="min-w-0">
                  <div className="font-display font-bold text-lg text-[#232A32] leading-tight">
                    {activeColor.label} Fighter
                  </div>
                  <div className="text-xs font-semibold text-[#5A6674] mt-0.5">
                    {unlockedGear.length} / {EQUIPMENT_CATALOG.length} gear unlocked
                  </div>
                  <div className="text-[11px] font-bold text-[#1DA1E8] mt-1">
                    Win 1st or 2nd in Adventure to unlock more!
                  </div>
                </div>
              </div>

              {/* Slot Category Tabs */}
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'headgear', label: 'Hats', icon: <Crown className="w-3.5 h-3.5" /> },
                    { id: 'aura', label: 'Back', icon: <Sparkles className="w-3.5 h-3.5" /> },
                    { id: 'weapon', label: 'Weapon', icon: <Swords className="w-3.5 h-3.5" /> },
                  ] as const
                ).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setLockerCat(c.id)}
                    className={`py-2 px-2 rounded-xl border-[2.5px] font-display font-bold text-xs flex items-center justify-center gap-1 cursor-pointer ${
                      lockerCat === c.id
                        ? 'bg-[#F5B422] text-[#232A32] border-[#232A32] shadow-[0_2px_0_#232A32]'
                        : 'bg-white text-[#5A6674] border-[#D3E0EC] hover:border-[#232A32]'
                    }`}
                  >
                    {c.icon}
                    <span>{c.label}</span>
                  </button>
                ))}
              </div>

              {/* Equipment Grid */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleEquip(null)}
                  className={`p-2.5 rounded-xl border-[2.5px] text-left cursor-pointer transition-colors ${
                    currentEquippedId === 'none'
                      ? 'bg-[#EAF5FF] border-[#1DA1E8] shadow-[0_2px_0_#1DA1E8]'
                      : 'bg-white border-[#D3E0EC] hover:border-[#232A32]'
                  }`}
                >
                  <div className="font-display font-bold text-xs text-[#232A32]">None</div>
                  <div className="text-[10px] text-[#5A6674]">Classic clean look</div>
                </button>
                {catItems.map((item) => {
                  const unlocked = unlockedSet.has(item.id);
                  const equipped = currentEquippedId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => handleEquip(item)}
                      className={`p-2.5 rounded-xl border-[2.5px] text-left transition-colors relative ${
                        !unlocked
                          ? 'bg-[#F2F6FA] border-[#E2ECF5] opacity-60 cursor-not-allowed'
                          : equipped
                            ? 'bg-[#FFF3CD] border-[#232A32] shadow-[0_2px_0_#232A32] cursor-pointer'
                            : 'bg-white border-[#D3E0EC] hover:border-[#232A32] cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-display font-bold text-xs text-[#232A32] truncate">
                          {item.name}
                        </span>
                        {!unlocked ? (
                          <Lock className="w-3.5 h-3.5 text-[#7A8C9E] shrink-0" />
                        ) : equipped ? (
                          <Shield className="w-3.5 h-3.5 text-[#58B847] shrink-0" />
                        ) : null}
                      </div>
                      <div className="text-[10px] font-bold text-[#7A8C9E] mt-0.5 truncate">
                        {item.rarity}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'stats' && (
            <div className="space-y-4">
              {dailyChallenge && (
                <div className="p-3 rounded-2xl border-[3px] border-[#232A32] bg-gradient-to-r from-[#E0F2FE] via-[#F5FAFF] to-[#FEF3C7] shadow-[0_3px_0_rgba(35,42,50,0.14)] flex items-center justify-between gap-2">
                  <div>
                    <div className="font-display font-bold text-xs uppercase tracking-wide text-[#232A32]">
                      Daily Party Streak
                    </div>
                    <div className="text-[11px] font-semibold text-[#5A6674]">
                      Best {dailyChallenge.bestStreak}d · {dailyChallenge.totalDailyCrowns} daily{' '}
                      {dailyChallenge.totalDailyCrowns === 1 ? 'crown' : 'crowns'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="px-2.5 py-1 rounded-xl bg-white border-2 border-[#232A32] font-display font-bold text-xs text-[#232A32] inline-flex items-center gap-1">
                      <Flame className="w-3.5 h-3.5 text-[#F25041] fill-[#F25041]" />
                      {dailyChallenge.streak}d
                    </span>
                    <span
                      className={`px-2.5 py-1 rounded-xl border-2 border-[#232A32] font-display font-bold text-xs ${
                        dailyChallenge.completedToday
                          ? 'bg-[#58B847] text-white'
                          : 'bg-[#F5B422] text-[#232A32]'
                      }`}
                    >
                      {dailyChallenge.completedToday ? 'Done' : 'Open'}
                    </span>
                  </div>
                </div>
              )}

              {/* P1-P4 Crown & Streak Board */}
              <div className="grid grid-cols-2 gap-2.5">
                {([0, 1, 2, 3] as const).map((pIdx) => {
                  const col = PLAYER_COLORS[pIdx];
                  const wins = stats?.wins[pIdx] ?? 0;
                  const crowns = stats?.crowns[pIdx] ?? 0;
                  const streak = stats?.currentStreak[pIdx] ?? 0;
                  const best = stats?.bestStreak[pIdx] ?? 0;
                  return (
                    <div
                      key={pIdx}
                      className="p-3 rounded-2xl border-[3px] border-[#232A32] bg-[#F7FAFD] shadow-[0_3px_0_rgba(35,42,50,0.12)] space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className="px-2 py-0.5 rounded-full border-2 border-[#232A32] font-display font-bold text-[11px]"
                          style={{
                            backgroundColor: col.hex,
                            color: pIdx === 3 ? '#232A32' : '#FFFFFF',
                          }}
                        >
                          {col.label}
                        </span>
                        <span className="inline-flex items-center gap-1 font-display font-bold text-xs text-[#232A32]">
                          <Crown className="w-3.5 h-3.5 fill-[#F5B422] text-[#232A32]" />
                          {crowns}
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between">
                        <span className="font-display text-2xl font-bold text-[#232A32] tabular-nums">
                          {wins}
                        </span>
                        <span className="text-[11px] font-bold text-[#5A6674]">wins</span>
                      </div>
                      <div className="flex items-center justify-between text-[10.5px] font-bold text-[#5A6674]">
                        <span className="inline-flex items-center gap-0.5">
                          <Flame className={`w-3 h-3 ${streak >= 2 ? 'text-[#F25041]' : 'text-[#9FB0C2]'}`} />
                          {streak} streak
                        </span>
                        <span>best {best}</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Recent Match History */}
              <div className="space-y-2">
                <div className="font-display text-xs font-bold uppercase tracking-wider text-[#7A8C9E]">
                  Recent Matches
                </div>
                {stats && stats.history.length > 0 ? (
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                    {stats.history.map((h) => (
                      <div
                        key={h.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#F5F9FC] border-2 border-[#E2ECF5]"
                      >
                        <div className="min-w-0">
                          <div className="font-display font-bold text-xs text-[#232A32] truncate">
                            {h.title}
                          </div>
                          <div className="text-[10px] font-semibold text-[#7A8C9E]">
                            {h.modeLabel}
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-[#58B847] text-white font-display font-bold text-[10.5px] border border-[#232A32] shrink-0">
                          {h.winnerLabel}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 rounded-2xl bg-[#F5F9FC] border-2 border-dashed border-[#CBD8E6] text-center text-xs font-semibold text-[#7A8C9E]">
                    Play a duel, Party Cup, or Adventure board to track wins, crowns, and streaks!
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-[#EAF2FA] border-t-[3px] border-[#232A32] flex items-center justify-between gap-3 shrink-0">
          {tab === 'settings' ? (
            <button
              onClick={() => onUpdate({ ...DEFAULT_ARCADE_SETTINGS })}
              className="text-xs font-display font-bold text-[#5A6674] hover:text-[#232A32] cursor-pointer"
            >
              Reset
            </button>
          ) : tab === 'stats' && onResetStats ? (
            <button
              onClick={onResetStats}
              className="text-xs font-display font-bold text-[#F25041] hover:brightness-90 cursor-pointer"
            >
              Clear Stats
            </button>
          ) : (
            <span className="text-xs font-display font-bold text-[#7A8C9E]">
              Auto-saved
            </span>
          )}
          <button
            onClick={onClose}
            className="px-8 py-2.5 bg-[#F27154] hover:brightness-105 text-white text-base font-display font-bold rounded-full ink-btn cursor-pointer"
          >
            Back
          </button>
        </div>
      </div>
    </div>
  );
};
