// Authored levels stay solvable (milestone 06). Each level file gets: no parts → no Works,
// and a known player solution → Works. Physics tuning that breaks a level fails here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseLevel } from '../../src/levels/level-io.ts';
import { makeGame } from '../helpers/game.ts';
import type { PartSpec } from '../../src/sim/parts.ts';

async function works(file: string, solution: PartSpec[]): Promise<boolean> {
  const r = parseLevel(readFileSync(new URL(`../../src/levels/${file}`, import.meta.url), 'utf8'));
  assert.ok(r.ok, r.ok ? '' : r.errors.join('; '));
  const { game } = await makeGame(r.level, { armingTicks: 0 });
  for (const spec of solution) game.build.loadPart('plank', spec);
  game.dispatch({ type: 'runPause' });
  for (let i = 0; i < 8000 && !game.ended; i++) game.tick();
  return game.ended?.works ?? false;
}

const plank = (id: number, x: number, y: number, rot: number): PartSpec => ({
  id,
  type: 'static-box',
  x,
  y,
  rot,
  hw: 400,
  hh: 15,
  mat: 'wood',
});

test('first-bell: unsolved bare, solved by two planks', async () => {
  assert.equal(await works('first-bell.level.json', []), false, 'nothing placed: no Works');
  assert.equal(
    await works('first-bell.level.json', [
      plank(1000, -1650, 1300, 355),
      plank(1001, -850, 1220, 355),
    ]),
    true,
    'two shallow planks carry the ball over the wall to the bell',
  );
});
