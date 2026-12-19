import { ArcadeAudio } from '../audio/ArcadeAudio';
import {
  ArcadeHudSnapshot,
  ArcadeSettings,
  MatchSettings,
  PlayerInputState,
  PlayerProfile,
  RoundResult,
} from '../types';
import { SharedCamera } from './camera';
import { Particle25DSystem } from './canvas25d';

export interface GameContext {
  profiles: PlayerProfile[];
  match: MatchSettings;
  arcadeSettings: ArcadeSettings;
  roundNumber: number;
  roundWins: number[];
  audio: ArcadeAudio;
  camera: SharedCamera;
  particles: Particle25DSystem;
}

export interface ArcadeGameInstance {
  worldWidth: number;
  worldHeight: number;
  update: (dt: number, inputs: PlayerInputState[], viewportW: number, viewportH: number) => void;
  render: (ctx: CanvasRenderingContext2D, viewportW: number, viewportH: number) => void;
  getHudSnapshot: () => ArcadeHudSnapshot;
  isRoundOver: () => RoundResult | null;
  dispose: () => void;
}
