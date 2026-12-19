/** Implemented modes. catalog.ts MODE_ORDER decides which ones are shown. */
import type { LabMode } from '../app';
import type { ModeId } from '../types';
import { exploreMode } from './explore';
import { assembleMode } from './assemble';

export const MODES: Partial<Record<ModeId, () => LabMode>> = {
  explore: exploreMode,
  assemble: assembleMode,
};
