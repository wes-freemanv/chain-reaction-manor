import { GARAGE_TEST } from './garage-test.ts';
import { DOMINO_RUN_LEVEL } from './domino-run.ts';
import type { LevelDef } from './types.ts';

export const LEVELS: Readonly<Record<string, LevelDef>> = {
  [GARAGE_TEST.id]: GARAGE_TEST,
  [DOMINO_RUN_LEVEL.id]: DOMINO_RUN_LEVEL,
};
export const DEFAULT_LEVEL_ID = GARAGE_TEST.id;
export type { LevelDef, TraySlot } from './types.ts';
