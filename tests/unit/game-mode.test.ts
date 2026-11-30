import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeGame, placeAt, SPOTS } from '../helpers/game.ts';
import { RUN_ARMING_TICKS } from '../../src/sim/constants.ts';

test('mode transitions and edit lock', async () => {
  const { game, events } = await makeGame();
  placeAt(game, 0, SPOTS.ballOnLedge.x, SPOTS.ballOnLedge.y);
  assert.deepEqual(game.mode, { kind: 'build' });

  // Build -> Run (arming). No physics while arming.
  assert.equal(game.dispatch({ type: 'runPause' }), true);
  assert.deepEqual(game.mode, { kind: 'run', sub: 'arming' });
  for (let i = 0; i < RUN_ARMING_TICKS - 1; i++) game.tick();
  assert.deepEqual(game.mode, { kind: 'run', sub: 'arming' });
  assert.equal(game.sim?.stepCount, 0);
  game.tick();
  assert.deepEqual(game.mode, { kind: 'run', sub: 'playing' });
  assert.equal(game.sim?.stepCount, 0, 'the tick that ends arming does not step');
  game.tick();
  assert.equal(game.sim?.stepCount, 1);

  // Edit lock: every edit action is rejected and leaves the build untouched.
  const parts = structuredClone(game.build.parts);
  const tray = game.build.trayCount('ball');
  for (const action of [
    { type: 'pick', slot: 1 },
    { type: 'place' },
    { type: 'delete' },
    { type: 'rotateCoarse', dir: 1 },
    { type: 'rotateFine', dir: -1 },
  ] as const) {
    assert.equal(game.dispatch(action), false, `${action.type} locked during run`);
  }
  assert.deepEqual(game.build.parts, parts);
  assert.equal(game.build.trayCount('ball'), tray);
  assert.equal(game.build.holding, null);

  // Playing <-> Paused. Paused does not step.
  game.dispatch({ type: 'runPause' });
  assert.deepEqual(game.mode, { kind: 'run', sub: 'paused' });
  game.tick();
  assert.equal(game.sim?.stepCount, 1);
  game.dispatch({ type: 'runPause' });
  assert.deepEqual(game.mode, { kind: 'run', sub: 'playing' });

  // Run -> Build on reset; the sim is disposed.
  assert.equal(game.dispatch({ type: 'reset' }), true);
  assert.deepEqual(game.mode, { kind: 'build' });
  assert.equal(game.sim, null);
  assert.equal(game.dispatch({ type: 'reset' }), false, 'reset in build is a no-op');

  // Space during arming skips straight to playing.
  game.dispatch({ type: 'runPause' });
  game.dispatch({ type: 'runPause' });
  assert.deepEqual(game.mode, { kind: 'run', sub: 'playing' });

  const modes = events.filter((e) => e.name === 'modeChanged').map((e) => e.payload);
  assert.deepEqual(modes.slice(0, 4), [
    { mode: 'run', sub: 'arming' },
    { mode: 'run', sub: 'playing' },
    { mode: 'run', sub: 'paused' },
    { mode: 'run', sub: 'playing' },
  ]);
  assert.equal(events.filter((e) => e.name === 'runStarted').length, 2);
});
