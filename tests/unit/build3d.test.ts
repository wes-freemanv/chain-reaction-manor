// Milestone 12: building in a 3D room. Parts drop onto the surface under the cursor; lift,
// yaw and tilt; bounds; grabbing. Uses the room-test level (table top at y = 740 mm).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeGame } from '../helpers/game.ts';
import { ROOM_TEST, TABLE_TOP_MM } from '../../src/levels/room-test.ts';

const slot = (kind: string) => ROOM_TEST.tray.findIndex((s) => s.kind === kind);
const at = (x: number, z: number) => ({ type: 'cursorMove' as const, x, y: 0, z });

test('a ball held over the table rests on it; over the floor it rests on the floor', async () => {
  const { game } = await makeGame(ROOM_TEST);
  game.dispatch({ type: 'pick', slot: slot('ball') });
  game.dispatch(at(200, 100));
  let g = game.build.ghost()!;
  assert.equal(g.z, 100);
  const bottom = g.y - (g as { r: number }).r;
  assert.ok(bottom >= TABLE_TOP_MM && bottom <= TABLE_TOP_MM + 2, `on the table: ${bottom}`);
  game.dispatch(at(1500, 1000));
  g = game.build.ghost()!;
  const floorBottom = g.y - (g as { r: number }).r;
  assert.ok(floorBottom >= 0 && floorBottom <= 2, `on the floor: ${floorBottom}`);
  assert.ok(game.dispatch({ type: 'place' }), 'placed on the floor');
  assert.equal(game.build.parts[0].spec.z, 1000);
});

test('a block over another block stacks on top', async () => {
  const { game } = await makeGame(ROOM_TEST);
  game.dispatch({ type: 'pick', slot: slot('box') });
  game.dispatch(at(-300, 200));
  assert.ok(game.dispatch({ type: 'place' }));
  const first = game.build.parts[0].spec as { y: number; hh: number };
  const g = game.build.ghost()! as { y: number; hh: number };
  const gap = g.y - g.hh - (first.y + first.hh);
  assert.ok(gap >= 0 && gap <= 2, `stacked (gap ${gap} mm)`);
  assert.ok(game.dispatch({ type: 'place' }), 'the stacked block is valid');
});

test('lift raises the part in hand; Q/E turn it (yaw), Z/C tilt it', async () => {
  const { game } = await makeGame(ROOM_TEST);
  game.dispatch({ type: 'pick', slot: slot('plank') });
  game.dispatch(at(0, 0));
  const y0 = game.build.ghost()!.y;
  game.dispatch({ type: 'lift', dir: 1 });
  game.dispatch({ type: 'lift', dir: 1 });
  assert.equal(game.build.ghost()!.y, y0 + 20, 'two lift steps of 10 mm');
  game.dispatch({ type: 'rotateCoarse', dir: 1 });
  let g = game.build.ghost()!;
  assert.equal(g.yaw, 15);
  assert.equal(g.rot, 0);
  game.dispatch({ type: 'tilt', dir: -1 });
  g = game.build.ghost()!;
  assert.equal(g.yaw, 15);
  assert.equal(g.rot, 355, 'tilt steps are 5° (15° ramps were too steep to steer a ball)');
  game.dispatch({ type: 'lift', dir: -1 });
  game.dispatch({ type: 'lift', dir: -1 });
  game.dispatch({ type: 'lift', dir: -1 });
  assert.ok(game.build.ghostValid(), 'a tilted plank still lands on the table');
});

test('spots outside the room are refused; the part under the cursor can be grabbed', async () => {
  const { game, events } = await makeGame(ROOM_TEST);
  game.dispatch({ type: 'pick', slot: slot('ball') });
  game.dispatch(at(ROOM_TEST.room!.maxX + 200, 0));
  assert.equal(game.dispatch({ type: 'place' }), false);
  assert.deepEqual(events.at(-1), { name: 'placementRefused', payload: { reason: 'outOfBounds' } });
  game.dispatch(at(300, -200));
  assert.ok(game.dispatch({ type: 'place' }));
  game.dispatch({ type: 'cancel' });
  const id = game.build.parts[0].spec.id;
  game.dispatch(at(305, -195));
  assert.equal(game.build.hover, id, 'hover finds the ball from above');
  game.dispatch({ type: 'place' });
  assert.equal(game.build.holding?.mode, 'move');
  game.dispatch(at(505, -195));
  game.dispatch({ type: 'release' });
  assert.equal(game.build.parts[0].spec.x, 500, 'moved 200 mm along x');
  assert.equal(game.build.parts[0].spec.z, -200);
});

test('the test room is solvable: one ramp steers the shelf ball into the bell', async () => {
  const { game, events } = await makeGame(ROOM_TEST, { armingTicks: 0 });
  game.dispatch({ type: 'pick', slot: slot('plank') });
  for (let i = 0; i < 3; i++) game.dispatch({ type: 'rotateCoarse', dir: -1 }); // yaw 315
  game.dispatch({ type: 'tilt', dir: -1 }); // 5°, low end toward the bell
  game.dispatch(at(400, -300));
  assert.ok(game.dispatch({ type: 'place' }), 'the ramp lands on the table');
  game.dispatch({ type: 'cancel' });
  game.dispatch({ type: 'runPause' });
  for (let i = 0; i < 1200 && !events.some((e) => e.name === 'goalHit'); i++) game.tick();
  assert.ok(
    events.some((e) => e.name === 'goalHit'),
    'the bell rings',
  );
});
