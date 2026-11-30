// Milestone 01's determinism fixture as a watch-only level (empty tray). Its runs must keep
// matching tests/golden/domino-run.json.
import { DOMINO_RUN } from '../sim/fixtures/domino-run.ts';
import golden from '../../tests/golden/domino-run.json';
import type { LevelDef } from './types.ts';

export const DOMINO_RUN_LEVEL: LevelDef = {
  id: 'domino-run',
  name: 'Domino run (determinism fixture)',
  parts: DOMINO_RUN,
  tray: [],
  golden: golden.hashes,
};
