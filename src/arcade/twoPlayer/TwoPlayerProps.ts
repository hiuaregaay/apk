import { ArcadeAudio } from '../audio/ArcadeAudio';
import { BotDifficulty, TwoPlayerOpponentMode } from '../types';

export interface TwoPlayerGameProps {
  mode: TwoPlayerOpponentMode;
  difficulty?: BotDifficulty;
  flipTopPlayer: boolean;
  paused?: boolean;
  audio: ArcadeAudio;
  roundKey: number;
  /** Number of active players on screen (2, 3, or 4). Defaults to 2. */
  playerCount?: 2 | 3 | 4;
  /** When playerCount === 4, true = 2v2 Team Blue (P1+P3) vs Team Red (P2+P4). */
  teamMode?: boolean;
  onScoreChange: (p1Score: number, p2Score: number, statusHint?: string) => void;
  onGameOver: (winner: 1 | 2 | 'draw', reason: string, p1Score: number, p2Score: number) => void;
  /** Optional callbacks used by native simultaneous 3P/4P games */
  onMultiScoreChange?: (scores: number[], statusHint?: string) => void;
  onMultiGameOver?: (
    placements: { playerIndex: number; placement: 1 | 2 | 3 | 4; score: number }[],
    reason: string,
  ) => void;
}
