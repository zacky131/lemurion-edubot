/**
 * Mode loaders. Explore and Assemble ship with the page; the other modes are split into their own
 * chunks and fetched the first time their tab is opened. catalog.ts MODE_ORDER decides what is shown.
 */
import type { LabMode } from '../app';
import type { ModeId } from '../types';
import { exploreMode } from './explore';
import { assembleMode } from './assemble';

export type ModeFactory = () => LabMode;

export const MODES: Partial<Record<ModeId, () => Promise<ModeFactory>>> = {
  explore: async () => exploreMode,
  assemble: async () => assembleMode,
  wire: () => import('./wire').then((m) => m.wireMode),
  code: () => import('./code').then((m) => m.codeMode),
  sensors: () => import('./sensors').then((m) => m.sensorsMode),
  schematics: () => import('./schematics').then((m) => m.schematicsMode),
  calculators: () => import('./calculators').then((m) => m.calculatorsMode),
  parts: () => import('./parts').then((m) => m.partsMode),
  find: () => import('./find').then((m) => m.findMode),
  quiz: () => import('./quiz').then((m) => m.quizMode),
  compare: () => import('./compare').then((m) => m.compareMode),
};
