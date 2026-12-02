import { GARAGE_TEST } from './garage-test.ts';
import { DOMINO_RUN_LEVEL } from './domino-run.ts';
import { MATERIAL_LAB } from './material-lab.ts';
import { ROOM_TEST } from './room-test.ts';
import type { LevelDef } from './types.ts';

export const LEVELS: Readonly<Record<string, LevelDef>> = {
  [GARAGE_TEST.id]: GARAGE_TEST,
  [DOMINO_RUN_LEVEL.id]: DOMINO_RUN_LEVEL,
  [MATERIAL_LAB.id]: MATERIAL_LAB,
  [ROOM_TEST.id]: ROOM_TEST,
};
export const DEFAULT_LEVEL_ID = GARAGE_TEST.id;
export type { LevelDef, TraySlot } from './types.ts';
