// Milestone 11: scrubbing shows the exact past; resuming replays then continues identically;
// events fire once.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initRapier } from '../../src/sim/physics.ts';
import { createSim } from '../../src/sim/sim.ts';
import { sha256Hex } from '../../src/sim/hash.ts';
import { makeGame, placeAt, SPOTS } from '../helpers/game.ts';
import type { LevelDef } from '../../src/levels/types.ts';

const R = await initRapier();

test('scrub and resume', async () => {
  const { game } = await makeGame(undefined, { armingTicks: 0, checkpoints: [600] });
  placeAt(game, 0, SPOTS.ballOnLedge.x, SPOTS.ballOnLedge.y);
  placeAt(game, 1, SPOTS.plankMid.x, SPOTS.plankMid.y);
  game.dispatch({ type: 'runPause' });
  for (let i = 0; i < 400; i++) game.tick();
  // Scrub to step 150: exactly a fresh run's state at step 150.
  game.dispatch({ type: 'scrubTo', step: 150 });
  const fresh = createSim(R, game.build.allParts());
  for (let i = 0; i < 150; i++) fresh.step();
  const want = fresh.readBodies().filter((b) => b.dynamic);
  fresh.dispose();
  const got = game.bodiesAt(150).filter((b) => b.dynamic);
  for (let i = 0; i < want.length; i++) {
    assert.ok(
      Math.abs(got[i].x - want[i].x) < 1e-6 && Math.abs(got[i].y - want[i].y) < 1e-6,
      `body ${want[i].id} at step 150`,
    );
  }
  // Resume: replays 150 → 400 from the recording, then simulates on to 600.
  game.dispatch({ type: 'runPause' });
  let ticks = 0;
  while (game.frontier < 600 && ticks++ < 2000) game.tick();
  assert.equal(game.playhead, 600);
  const resumed = await sha256Hex(game.sim!.snapshots.get(600)!);

  // An uninterrupted run gives the same step-600 hash.
  const other = await makeGame(undefined, { armingTicks: 0, checkpoints: [600] });
  placeAt(other.game, 0, SPOTS.ballOnLedge.x, SPOTS.ballOnLedge.y);
  placeAt(other.game, 1, SPOTS.plankMid.x, SPOTS.plankMid.y);
  other.game.dispatch({ type: 'runPause' });
  while (other.game.frontier < 600) other.game.tick();
  assert.equal(await sha256Hex(other.game.sim!.snapshots.get(600)!), resumed);
});

test('events fire once', async () => {
  const level: LevelDef = {
    id: 't',
    name: 't',
    parts: [
      { id: 1, type: 'static-box', x: 0, y: -50, rot: 0, hw: 3000, hh: 50, mat: 'wood' },
      { id: 2, type: 'bell', x: 0, y: 90, rot: 0, mat: 'steel' },
      { id: 3, type: 'ball', x: 0, y: 700, rot: 0, r: 40, mat: 'steel' },
    ],
    tray: [],
  };
  const { game, events } = await makeGame(level, { armingTicks: 0 });
  game.dispatch({ type: 'runPause' });
  for (let i = 0; i < 240; i++) game.tick();
  const count = (n: string) => events.filter((e) => e.name === n).length;
  const goals = count('goalHit');
  const strikes = count('bellStruck');
  assert.equal(goals, 1);
  assert.ok(strikes >= 1);
  game.dispatch({ type: 'scrubTo', step: 0 });
  game.dispatch({ type: 'runPause' });
  for (let i = 0; i < 240; i++) game.tick();
  assert.equal(count('goalHit'), goals, 'replaying past the bell does not re-fire the goal');
  assert.equal(count('bellStruck'), strikes, 'or re-ring it');
});
