import { scoreArtwork } from '../../domain/scoring/score';
import { clearArtwork, interpretUtterance } from './interpreter';
import type { GameDeps } from './types';

export const defaultDeps: GameDeps = {
  interpret: interpretUtterance,
  clear: clearArtwork,
  score: (stage, artwork) => scoreArtwork(stage.shapes, artwork.shapes),
};
