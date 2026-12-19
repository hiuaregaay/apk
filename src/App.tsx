import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Award, Gamepad2, X } from 'lucide-react';
import { ArcadeAudio } from './arcade/audio/ArcadeAudio';
import { ArcadeLauncher } from './arcade/components/ArcadeLauncher';
import { ArcadeSettingsModal } from './arcade/components/ArcadeSettingsModal';
import { BootSplashScreen } from './arcade/components/BootSplashScreen';
import { OfflineIndicator } from './arcade/components/FullscreenInstallControls';
import { GameStage } from './arcade/components/GameStage';
import { GameTransitionCurtain, TransitionPayload } from './arcade/components/GameTransitionCurtain';
import { MatchSetupModal } from './arcade/components/MatchSetupModal';
import { PartyCupModal } from './arcade/components/PartyCupModal';
import { StartMenu } from './arcade/components/StartMenu';
import { GAMES_CATALOG, PLAYER_COLORS } from './arcade/data/gamesCatalog';
import {
  loadArcadeSettings,
  loadPlayerCharacters,
  saveArcadeSettings,
  savePlayerCharacters,
} from './arcade/storage';
import { TWO_PLAYER_GAMES } from './arcade/twoPlayer/twoPlayerCatalog';
import { TwoPlayerStage } from './arcade/twoPlayer/TwoPlayerStage';
import {
  ArcadeSettings,
  CharacterId,
  GameId,
  MatchSettings,
  PlayerProfile,
  RoundResult,
  TournamentState,
  TwoPlayerGameId,
  TwoPlayerOpponentMode,
} from './arcade/types';

function pickRandomSeven<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, Math.min(7, copy.length));
}

export default function App() {
  const audioRef = useRef<ArcadeAudio | null>(null);
  if (!audioRef.current) {
    audioRef.current = new ArcadeAudio();
  }
  const audio = audioRef.current;

  const [arcadeSettings, setArcadeSettings] = useState<ArcadeSettings>(() => loadArcadeSettings());
  const [playerChars, setPlayerChars] = useState<CharacterId[]>(() => loadPlayerCharacters());
  const [playerCount, setPlayerCount] = useState<2 | 3 | 4>(2);
  const [twoPlayerOpponent, setTwoPlayerOpponent] = useState<TwoPlayerOpponentMode>('local_2p');

  const [booting, setBooting] = useState(true);
  const [transition, setTransition] = useState<TransitionPayload | null>(null);
  const transitionTimers = useRef<number[]>([]);

  const [screen, setScreen] = useState<'menu' | 'hub'>('menu');
  const [activeTwoPlayerGameId, setActiveTwoPlayerGameId] = useState<TwoPlayerGameId | null>(null);
  const [setupGameId, setSetupGameId] = useState<GameId | null>(null);
  const [activeMatch, setActiveMatch] = useState<MatchSettings | null>(null);
  const [tournament, setTournament] = useState<TournamentState | null>(null);

  const [showSettings, setShowSettings] = useState(false);
  const [showCredits, setShowCredits] = useState(false);

  const runTransition = useCallback(
    (title: string, subtitle: string, accent: string, swap: () => void, holdMs = 360) => {
      transitionTimers.current.forEach((id) => window.clearTimeout(id));
      transitionTimers.current = [];
      setTransition({ title, subtitle, accent, phase: 'closing' });

      const t1 = window.setTimeout(() => {
        swap();
        setTransition({ title, subtitle, accent, phase: 'hold' });
      }, 270);

      const t2 = window.setTimeout(() => {
        setTransition({ title, subtitle, accent, phase: 'opening' });
      }, 270 + holdMs);

      const t3 = window.setTimeout(() => {
        setTransition(null);
      }, 270 + holdMs + 300);

      transitionTimers.current = [t1, t2, t3];
    },
    [],
  );

  useEffect(() => {
    audio.applySettings(arcadeSettings);
  }, [audio, arcadeSettings]);

  useEffect(() => {
    return () => {
      transitionTimers.current.forEach((id) => window.clearTimeout(id));
      audio.dispose();
    };
  }, [audio]);

  const handleUpdateSettings = useCallback(
    (next: ArcadeSettings) => {
      setArcadeSettings(next);
      saveArcadeSettings(next);
      audio.applySettings(next);
    },
    [audio],
  );

  const handleToggleMute = useCallback(() => {
    audio.unlock();
    handleUpdateSettings({ ...arcadeSettings, muted: !arcadeSettings.muted });
  }, [audio, arcadeSettings, handleUpdateSettings]);

  const handleEnterMode = useCallback(
    (count: 2 | 3 | 4, opponent?: TwoPlayerOpponentMode) => {
      audio.unlock();
      audio.playPowerup();
      const label = count === 2 ? (opponent === 'vs_cpu' ? '1P VS BOT' : '2P DUELS') : `${count}P PARTY ARENAS`;
      const accent = count === 2 ? '#29B6F6' : count === 3 ? '#22C55E' : '#FFC107';
      runTransition(label, count === 2 ? '40 Tabletop & Touch Games' : '40 Shared-Screen Arenas', accent, () => {
        setPlayerCount(count);
        if (opponent) setTwoPlayerOpponent(opponent);
        setScreen('hub');
      }, 240);
    },
    [audio, runTransition],
  );

  const handleStartPartyCup = useCallback(
    (count: 2 | 3 | 4, opponent?: TwoPlayerOpponentMode) => {
      audio.unlock();
      audio.playPowerup();
      setPlayerCount(count);
      const mode: '2p' | 'party' = count === 2 ? '2p' : 'party';
      const opp = opponent ?? twoPlayerOpponent;
      if (opponent) setTwoPlayerOpponent(opponent);
      const queue =
        mode === '2p'
          ? pickRandomSeven(TWO_PLAYER_GAMES.map((g) => g.id))
          : pickRandomSeven(GAMES_CATALOG.map((g) => g.id));

      setActiveMatch(null);
      setActiveTwoPlayerGameId(null);
      setSetupGameId(null);
      setTournament({
        active: true,
        mode,
        playerCount: count,
        opponentMode: opp,
        queue,
        currentIndex: 0,
        scores: Array.from({ length: count }, () => 0),
        history: [],
        phase: 'intro',
      });
    },
    [audio, twoPlayerOpponent],
  );

  const handleRerollCup = useCallback(() => {
    audio.playUiClick();
    setTournament((prev) => {
      if (!prev) return null;
      const queue =
        prev.mode === '2p'
          ? pickRandomSeven(TWO_PLAYER_GAMES.map((g) => g.id))
          : pickRandomSeven(GAMES_CATALOG.map((g) => g.id));
      return { ...prev, queue };
    });
  }, [audio]);

  const handleStartNextCupGame = useCallback(() => {
    audio.unlock();
    audio.playPowerup();
    if (!tournament) return;
    const nextId = tournament.queue[tournament.currentIndex];
    const is2P = tournament.mode === '2p';
    const nextTitle = is2P
      ? TWO_PLAYER_GAMES.find((g) => g.id === nextId)?.title ?? 'Next Duel'
      : GAMES_CATALOG.find((g) => g.id === nextId)?.title ?? 'Next Arena';
    runTransition(
      nextTitle,
      `Party Cup Round ${tournament.currentIndex + 1} / ${tournament.queue.length}`,
      '#FFC107',
      () => {
        setTournament((prev) => {
          if (!prev) return null;
          if (prev.mode === '2p') {
            setActiveMatch(null);
            setActiveTwoPlayerGameId(nextId as TwoPlayerGameId);
          } else {
            const meta = GAMES_CATALOG.find((g) => g.id === nextId) ?? GAMES_CATALOG[0];
            setActiveTwoPlayerGameId(null);
            setActiveMatch({
              gameId: nextId as GameId,
              playerCount: prev.playerCount,
              roundsToWin: 1,
              roundDuration: meta.defaultDuration,
              scoreLimit: 5,
              difficulty: 'normal',
              arenaIndex: Math.floor(Math.random() * meta.arenas.length),
            });
          }
          return { ...prev, phase: 'playing' };
        });
      },
      380,
    );
  }, [audio, tournament, runTransition]);

  const handleCup2PGameComplete = useCallback(
    (winner: 1 | 2 | 'draw', reason: string) => {
      setActiveTwoPlayerGameId(null);
      setTournament((prev) => {
        if (!prev) return null;
        const gameId = prev.queue[prev.currentIndex];
        const gameTitle = TWO_PLAYER_GAMES.find((g) => g.id === gameId)?.title ?? String(gameId);
        const pointsAwarded =
          winner === 1 ? [1, 0] : winner === 2 ? [0, 1] : [1, 1];
        const winners = winner === 1 ? [0] : winner === 2 ? [1] : [0, 1];
        const nextScores = prev.scores.map((s, i) => s + (pointsAwarded[i] ?? 0));
        const nextIndex = prev.currentIndex + 1;
        const done = nextIndex >= prev.queue.length;
        if (done) audio.playCupFanfare();

        return {
          ...prev,
          scores: nextScores,
          currentIndex: nextIndex,
          history: [
            ...prev.history,
            {
              roundIndex: prev.currentIndex,
              gameId,
              gameTitle,
              winners,
              pointsAwarded,
              summary: reason,
            },
          ],
          phase: done ? 'podium' : 'standings',
        };
      });
    },
    [audio],
  );

  const handleCupPartyGameComplete = useCallback(
    (result: RoundResult) => {
      setActiveMatch(null);
      setTournament((prev) => {
        if (!prev) return null;
        const gameId = prev.queue[prev.currentIndex];
        const gameTitle = GAMES_CATALOG.find((g) => g.id === gameId)?.title ?? String(gameId);
        const pointsAwarded = Array.from({ length: prev.playerCount }, () => 0);

        result.entries.forEach((entry) => {
          const pts =
            entry.placement === 1 ? 3 : entry.placement === 2 ? 2 : entry.placement === 3 ? 1 : 0;
          pointsAwarded[entry.playerIndex] = pts;
        });

        const nextScores = prev.scores.map((s, i) => s + (pointsAwarded[i] ?? 0));
        const nextIndex = prev.currentIndex + 1;
        const done = nextIndex >= prev.queue.length;
        if (done) audio.playCupFanfare();

        return {
          ...prev,
          scores: nextScores,
          currentIndex: nextIndex,
          history: [
            ...prev.history,
            {
              roundIndex: prev.currentIndex,
              gameId,
              gameTitle,
              winners: result.winnerIndices,
              pointsAwarded,
              summary: result.reason,
            },
          ],
          phase: done ? 'podium' : 'standings',
        };
      });
    },
    [audio],
  );

  const handleExitCup = useCallback(() => {
    audio.playUiClick();
    audio.setTheme('lobby', false);
    setTournament(null);
    setActiveMatch(null);
    setActiveTwoPlayerGameId(null);
  }, [audio]);

  const handleSelectTwoPlayerGame = useCallback(
    (gameId: TwoPlayerGameId) => {
      audio.unlock();
      audio.playPowerup();
      const meta = TWO_PLAYER_GAMES.find((g) => g.id === gameId);
      runTransition(
        meta?.title ?? '2P Duel',
        twoPlayerOpponent === 'vs_cpu' ? '1P vs Bot · Loading Arena' : '2-Player Duel · Loading Arena',
        '#29B6F6',
        () => setActiveTwoPlayerGameId(gameId),
        340,
      );
    },
    [audio, twoPlayerOpponent, runTransition],
  );

  const handleSelectPartyGame = useCallback(
    (gameId: GameId) => {
      audio.unlock();
      audio.playUiClick();
      audio.setTheme('lobby', true);
      setSetupGameId(gameId);
    },
    [audio],
  );

  const handleStartMatch = useCallback(
    (settings: MatchSettings, chars: CharacterId[]) => {
      audio.unlock();
      audio.playPowerup();
      const meta = GAMES_CATALOG.find((g) => g.id === settings.gameId);
      runTransition(
        meta?.title ?? 'Party Arena',
        `${settings.playerCount}-Player Match · Get Ready!`,
        settings.playerCount === 3 ? '#22C55E' : '#FFC107',
        () => {
          setPlayerCount(settings.playerCount);
          setPlayerChars(chars);
          savePlayerCharacters(chars);
          setSetupGameId(null);
          setActiveMatch(settings);
        },
        360,
      );
    },
    [audio, runTransition],
  );

  const handleExitToLauncher = useCallback(() => {
    audio.playUiClick();
    audio.setTheme('lobby', false);
    runTransition(
      'DUELBOX',
      'Back to Arcade Hub',
      '#FF3B30',
      () => {
        setActiveMatch(null);
        setActiveTwoPlayerGameId(null);
        setTournament(null);
      },
      220,
    );
  }, [audio, runTransition]);

  const profiles: PlayerProfile[] = useMemo(() => {
    const count = activeMatch ? activeMatch.playerCount : playerCount;
    return Array.from({ length: count }).map((_, idx) => ({
      index: idx,
      characterId: playerChars[idx] ?? 'volt_knight',
      color: PLAYER_COLORS[idx],
    }));
  }, [activeMatch, playerCount, playerChars]);

  const setupGame = setupGameId ? GAMES_CATALOG.find((g) => g.id === setupGameId) ?? null : null;
  const cupProgress =
    tournament && tournament.phase === 'playing'
      ? { current: tournament.currentIndex + 1, total: tournament.queue.length }
      : undefined;

  return (
    <div className="relative w-full h-full bg-[#182230] text-white overflow-hidden select-none">
      {/* Starting Menu Title Screen */}
      {!activeMatch && !activeTwoPlayerGameId && !tournament && screen === 'menu' && (
        <StartMenu
          muted={arcadeSettings.muted}
          twoPlayerCount={TWO_PLAYER_GAMES.length}
          partyGameCount={GAMES_CATALOG.length}
          onToggleMute={handleToggleMute}
          onOpenSettings={() => {
            audio.unlock();
            audio.playUiClick();
            setShowSettings(true);
          }}
          onEnterMode={handleEnterMode}
          onStartPartyCup={handleStartPartyCup}
        />
      )}

      {/* 2P Challenge & 3P/4P Party Hub */}
      {!activeMatch && !activeTwoPlayerGameId && !tournament && screen === 'hub' && (
        <ArcadeLauncher
          playerCount={playerCount}
          onChangePlayerCount={(cnt) => {
            audio.unlock();
            audio.playUiClick();
            setPlayerCount(cnt);
          }}
          twoPlayerOpponent={twoPlayerOpponent}
          onChangeTwoPlayerOpponent={(mode) => {
            audio.unlock();
            audio.playUiClick();
            setTwoPlayerOpponent(mode);
          }}
          arcadeSettings={arcadeSettings}
          onToggleMute={handleToggleMute}
          onSelectTwoPlayerGame={handleSelectTwoPlayerGame}
          onSelectPartyGame={handleSelectPartyGame}
          onStartPartyCup={handleStartPartyCup}
          onBackToMenu={() => {
            audio.playUiClick();
            runTransition('DUELBOX', 'Main Menu', '#FFC107', () => setScreen('menu'), 180);
          }}
          onOpenSettings={() => {
            audio.unlock();
            audio.playUiClick();
            setShowSettings(true);
          }}
          onOpenCredits={() => {
            audio.unlock();
            audio.playUiClick();
            setShowCredits(true);
          }}
        />
      )}

      {/* Active 2-Player Game */}
      {activeTwoPlayerGameId && !activeMatch && (
        <TwoPlayerStage
          gameId={activeTwoPlayerGameId}
          initialOpponentMode={tournament ? tournament.opponentMode : twoPlayerOpponent}
          flipTopDefault={arcadeSettings.tabletopFlipTopPlayers}
          muted={arcadeSettings.muted}
          audio={audio}
          cupProgress={cupProgress}
          onTournamentGameComplete={tournament ? handleCup2PGameComplete : undefined}
          onToggleMute={handleToggleMute}
          onSelectAnotherGame={(nextId) => setActiveTwoPlayerGameId(nextId)}
          onExit={handleExitToLauncher}
        />
      )}

      {/* Match Setup Modal (Standalone 3-4P Games) */}
      {setupGame && !activeMatch && !activeTwoPlayerGameId && (
        <MatchSetupModal
          game={setupGame}
          initialPlayerCount={playerCount === 2 ? 3 : playerCount}
          initialChars={playerChars}
          tabletopFlip={arcadeSettings.tabletopFlipTopPlayers}
          onStartMatch={handleStartMatch}
          onBack={() => {
            audio.playUiClick();
            setSetupGameId(null);
          }}
        />
      )}

      {/* Active 3-4P Party Arena */}
      {activeMatch && (
        <GameStage
          match={activeMatch}
          profiles={profiles}
          arcadeSettings={arcadeSettings}
          audio={audio}
          cupProgress={cupProgress}
          onTournamentGameComplete={tournament ? handleCupPartyGameComplete : undefined}
          onToggleMute={handleToggleMute}
          onOpenSettings={() => {
            audio.playUiClick();
            setShowSettings(true);
          }}
          onExitToLauncher={handleExitToLauncher}
        />
      )}

      {/* Party Cup Tournament Modal (Intro / Standings / Winner Podium) */}
      {tournament && tournament.phase !== 'playing' && (
        <PartyCupModal
          tournament={tournament}
          onReroll={handleRerollCup}
          onStartNextGame={handleStartNextCupGame}
          onNewCup={() =>
            handleStartPartyCup(
              tournament.playerCount,
              tournament.mode === '2p' ? tournament.opponentMode : undefined,
            )
          }
          onExit={handleExitCup}
        />
      )}

      {showSettings && (
        <ArcadeSettingsModal
          settings={arcadeSettings}
          onUpdate={handleUpdateSettings}
          onClose={() => {
            audio.playUiClick();
            setShowSettings(false);
          }}
        />
      )}

      {showCredits && (
        <div className="fixed inset-0 z-50 bg-zinc-950/60 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border-[3px] border-zinc-900 rounded-3xl overflow-hidden shadow-[0_8px_0_#18181b] text-zinc-900 animate-pop-in">
            <div className="flex items-center justify-between px-6 py-4 border-b-2 border-zinc-900 bg-[#F6F2E9]">
              <div className="flex items-center gap-2.5">
                <Award className="w-5 h-5 text-amber-600" />
                <h2 className="font-display text-2xl font-bold text-zinc-900">
                  DUELBOX Collection
                </h2>
              </div>
              <button
                onClick={() => setShowCredits(false)}
                className="p-2 text-zinc-700 hover:text-zinc-950 bg-white border-2 border-zinc-900 rounded-xl cursor-pointer"
                aria-label="Close Credits"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm text-zinc-700 leading-relaxed">
              <div className="flex items-start gap-3">
                <Gamepad2 className="w-5 h-5 text-sky-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-zinc-950">
                    2-Player Duels ({TWO_PLAYER_GAMES.length} Games)
                  </div>
                  <p className="text-xs text-zinc-600 mt-0.5">
                    Ping Pong · Air Hockey · Tug of War · Chess · Tic Tac Toe · Connect Four ·
                    Spinner War · Sumo Ring · Snakes Duel · Pool / Billiards · Penalty Kicks ·
                    Sword Duel · Mini Golf · Knife Hit · Slap Hands · Basketball 2P · Tank Duel ·
                    Bowling Alley · Neon Darts · Finger Joust
                  </p>
                </div>
              </div>
              <div className="border-t border-zinc-900/15 pt-3 space-y-1.5 text-xs text-zinc-600">
                <p>
                  <strong className="text-zinc-900">
                    3–4 Player Party Arenas ({GAMES_CATALOG.length} Games):
                  </strong>{' '}
                  Chaos Arena, Bomb Panic, Color Rush, Gravity Chaos, Treasure Trouble, Slimeball
                  Scramble, Pizza Panic, Crystal Heist, Bug Bash, Magnet Mayhem, Lava Laps, Ghost
                  Grab, Tiny Tank Tactics, Wacky Workshop, Hot Potato, Crown Capture, Meteor
                  Dodge, Coin Rush, and Laser Tag.
                </p>
                <p>
                  <strong className="text-zinc-900">Party Cup Mode:</strong> Plays 7 unique random
                  games back-to-back with live cumulative standings and crowns the overall winner
                  with a confetti podium celebration.
                </p>
              </div>
            </div>
            <div className="px-6 py-3.5 bg-[#F6F2E9] border-t-2 border-zinc-900 flex justify-end">
              <button
                onClick={() => setShowCredits(false)}
                className="px-5 py-2 bg-sky-400 hover:bg-sky-300 text-zinc-950 text-sm font-display font-bold rounded-xl border-2 border-zinc-900 shadow-[0_3px_0_#18181b] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Boot Splash Loader & Global Open/Close Curtain */}
      {booting && <BootSplashScreen onComplete={() => setBooting(false)} />}
      <GameTransitionCurtain transition={transition} />
      <OfflineIndicator />
    </div>
  );
}
