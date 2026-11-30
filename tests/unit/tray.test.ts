import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeGame, placeAt } from '../helpers/game.ts';

test('tray counts follow place and delete; pick at 0 is refused', async () => {
  const { game, events } = await makeGame();
  assert.equal(game.build.trayCount('ball'), 2);
  assert.equal(placeAt(game, 0, 0, 600), true);
  assert.equal(game.build.trayCount('ball'), 1);
  assert.equal(placeAt(game, 0, 400, 600), true);
  assert.equal(game.build.trayCount('ball'), 0);

  assert.equal(game.dispatch({ type: 'pick', slot: 0 }), false, 'empty slot refused');
  assert.equal(game.build.holding, null);
  assert.deepEqual(events.at(-1), { name: 'placementRefused', payload: { reason: 'trayEmpty' } });

  // Delete the selected (last placed) ball: the count comes back, the ID is not reused.
  const deletedId = game.build.selection;
  assert.equal(game.dispatch({ type: 'delete' }), true);
  assert.equal(game.build.trayCount('ball'), 1);
  assert.equal(placeAt(game, 0, 800, 600), true);
  assert.ok(game.build.parts.every((p) => p.spec.id !== deletedId));
  assert.ok(
    game.build.parts.every((p) => p.spec.id >= 1000),
    'player IDs start at 1000',
  );
});
