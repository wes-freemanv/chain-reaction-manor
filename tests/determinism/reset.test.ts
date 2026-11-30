import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeGame, placeAt, SPOTS } from '../helpers/game.ts';
import { sha256Hex } from '../../src/sim/hash.ts';
import type { Game } from '../../src/game/game.ts';

async function runTo600(game: Game): Promise<string> {
  game.dispatch({ type: 'runPause' });
  while ((game.sim?.stepCount ?? 0) < 600) game.tick();
  const snap = game.sim!.snapshots.get(600);
  assert.ok(snap, 'step-600 snapshot captured');
  return sha256Hex(snap);
}

async function buildMachine() {
  const made = await makeGame();
  placeAt(made.game, 0, SPOTS.ballOnLedge.x, SPOTS.ballOnLedge.y);
  placeAt(made.game, 1, SPOTS.plankMid.x, SPOTS.plankMid.y);
  made.game.dispatch({ type: 'rotateCoarse', dir: -1 }); // ramp sloping down to the right
  assert.equal(made.game.build.parts.length, 2);
  return made;
}

test('reset replays identically', async () => {
  const { game } = await buildMachine();
  const partsBefore = structuredClone(game.build.parts);
  const first = await runTo600(game);
  game.dispatch({ type: 'reset' });
  assert.deepEqual(game.build.parts, partsBefore, 'every part back exactly where it was built');
  const second = await runTo600(game);
  assert.equal(second, first);

  // A separate Game with the same build produces the same hash too.
  const other = await buildMachine();
  assert.equal(await runTo600(other.game), first);
});
