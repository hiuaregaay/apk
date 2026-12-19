import { ArcadeAudio } from '../audio/ArcadeAudio';
import { TwoPlayerOpponentMode } from '../types';

export interface TwoPlayerGameProps {
  mode: TwoPlayerOpponentMode;
  flipTopPlayer: boolean;
  audio: ArcadeAudio;
  roundKey: number;
  onScoreChange: (p1Score: number, p2Score: number, statusHint?: string) => void;
  onGameOver: (winner: 1 | 2 | 'draw', reason: string, p1Score: number, p2Score: number) => void;
}
