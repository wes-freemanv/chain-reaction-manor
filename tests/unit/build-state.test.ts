import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeGame, placeAt, SPOTS } from '../helpers/game.ts';

test('hand is empty after a successful place (feel 1)', async () => {
  const { game } = await makeGame();
  assert.equal(placeAt(game, 0, SPOTS.clear.x, SPOTS.clear.y), true);
  assert.equal(game.build.holding, null);
  assert.equal(game.build.parts.length, 1);
  assert.equal(game.build.selection, game.build.parts[0].spec.id, 'placed part is selected');
});

test('invalid place is refused, keeps the part in hand, emits placementRefused (feel 4)', async () => {
  const { game, events } = await makeGame();
  game.dispatch({ type: 'pick', slot: 0 });
  game.dispatch({ type: 'cursorMove', x: -1500, y: 980 }); // inside the ledge
  assert.equal(game.dispatch({ type: 'place' }), false);
  assert.equal(game.build.holding?.mode, 'new');
  assert.equal(game.build.parts.length, 0);
  assert.equal(game.build.trayCount('ball'), 2, 'tray untouched');
  const refused = events.filter((e) => e.name === 'placementRefused');
  assert.deepEqual(
    refused.map((e) => e.payload),
    [{ reason: 'overlap' }],
  );
});

test('drag released on an invalid spot springs back (feel 5)', async () => {
  const { game, events } = await makeGame();
  placeAt(game, 0, SPOTS.clear.x, SPOTS.clear.y);
  const original = structuredClone(game.build.parts[0].spec);
  game.dispatch({ type: 'cursorMove', x: SPOTS.clear.x + 10, y: SPOTS.clear.y + 10 });
  assert.equal(game.dispatch({ type: 'place' }), true, 'press on the part grabs it');
  assert.equal(game.build.holding?.mode, 'move');
  game.dispatch({ type: 'cursorMove', x: -1500, y: 990 }); // drag into the ledge
  assert.equal(game.dispatch({ type: 'release' }), false);
  assert.equal(game.build.holding, null);
  assert.deepEqual(game.build.parts[0].spec, original);
  assert.ok(events.some((e) => e.name === 'placementRefused'));

  // A valid drag moves it, keeping the grab offset and snapping to the grid.
  game.dispatch({ type: 'cursorMove', x: SPOTS.clear.x, y: SPOTS.clear.y });
  game.dispatch({ type: 'place' });
  game.dispatch({ type: 'cursorMove', x: SPOTS.clear.x + 290, y: SPOTS.clear.y - 210 });
  assert.equal(game.dispatch({ type: 'release' }), true);
  assert.deepEqual(
    { x: game.build.parts[0].spec.x, y: game.build.parts[0].spec.y },
    { x: SPOTS.clear.x + 300, y: SPOTS.clear.y - 200 },
  );
});

test('rotating a selected part that would overlap is refused', async () => {
  const { game } = await makeGame();
  game.dispatch({ type: 'toggleSnap', held: true }); // Shift: free placement, 1 mm resolution
  placeAt(game, 1, 0, 30); // flat plank just above the floor (plank half-height 15)
  assert.equal(game.build.parts.length, 1);
  assert.equal(game.dispatch({ type: 'rotateCoarse', dir: 1 }), false, 'would dig into floor');
  assert.equal(game.build.parts[0].spec.rot, 0);
});
