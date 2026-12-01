import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeGame, placeAt, SPOTS } from '../helpers/game.ts';

test('sticky placement', async () => {
  // Milestone 08 (supersedes feel decision 1): the picked part stays in hand.
  const { game } = await makeGame();
  const b = game.build;
  game.dispatch({ type: 'pick', slot: 0 }); // ball ×2
  game.dispatch({ type: 'swapMaterial', dir: 1 }); // steel
  game.dispatch({ type: 'rotateCoarse', dir: 1 }); // 15°
  game.dispatch({ type: 'cursorMove', x: 1000, y: 800 });
  assert.equal(game.dispatch({ type: 'place' }), true);
  assert.equal(b.holding?.mode, 'new', 'still holding after a place');
  assert.deepEqual(
    b.holding?.mode === 'new' && [b.holding.kind, b.holding.mat, b.holding.rot],
    ['ball', 'steel', 15],
    'same kind, material and rotation',
  );
  game.dispatch({ type: 'cursorMove', x: 1500, y: 800 });
  assert.equal(game.dispatch({ type: 'place' }), true);
  assert.equal(b.trayCount('ball'), 0);
  assert.equal(b.holding, null, 'hand empties when the slot runs out');
  assert.equal(b.selection, b.parts[1].spec.id, 'the last placed part is selected');

  // Picking another slot switches; Esc empties the hand but keeps the selection.
  game.dispatch({ type: 'pick', slot: 3 }); // domino
  game.dispatch({ type: 'cursorMove', x: -500, y: 140 });
  game.dispatch({ type: 'place' });
  const last = b.parts.at(-1)!.spec.id;
  game.dispatch({ type: 'pick', slot: 2 }); // block
  const held = b.holding as { mode: string; kind: string } | null; // TS narrowed it to null above
  assert.equal(held?.kind, 'box', 'switched to blocks');
  game.dispatch({ type: 'cancel' });
  assert.equal(b.holding, null, 'Esc empties the hand');
  assert.equal(b.selection, last, 'and keeps the last placed part selected');
  game.dispatch({ type: 'cancel' });
  assert.equal(b.selection, null, 'a second Esc clears the selection');
});

test('invalid place is refused, keeps the part in hand, emits placementRefused (feel 4)', async () => {
  const { game, events } = await makeGame();
  game.dispatch({ type: 'pick', slot: 0 });
  // Inside the right end wall: no surface snap can lift it out (the ledge no longer works,
  // because a part dipped into a surface is now lifted onto it).
  game.dispatch({ type: 'cursorMove', x: 2980, y: 1000 });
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
  game.dispatch({ type: 'cursorMove', x: 2980, y: 990 }); // drag into the end wall
  assert.equal(game.dispatch({ type: 'release' }), false);
  assert.equal(game.build.holding, null);
  assert.deepEqual(game.build.parts[0].spec, original);
  assert.ok(events.some((e) => e.name === 'placementRefused'));

  // A valid drag moves it, keeping the grab offset and snapping to the grid.
  game.dispatch({ type: 'cursorMove', x: SPOTS.clear.x, y: SPOTS.clear.y });
  game.dispatch({ type: 'place' });
  // 10 mm grid since playtest 2026-11-30 (was 100 mm).
  game.dispatch({ type: 'cursorMove', x: SPOTS.clear.x + 293, y: SPOTS.clear.y - 207 });
  assert.equal(game.dispatch({ type: 'release' }), true);
  assert.deepEqual(
    { x: game.build.parts[0].spec.x, y: game.build.parts[0].spec.y },
    { x: SPOTS.clear.x + 290, y: SPOTS.clear.y - 210 },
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

test('material swap', async () => {
  const { game, events } = await makeGame();
  const b = game.build;
  // Held ball: wood -> steel -> rubber -> wood, and back with dir -1.
  game.dispatch({ type: 'pick', slot: 0 });
  const heldMat = () => (b.holding?.mode === 'new' ? b.holding.mat : null);
  assert.equal(heldMat(), 'wood', 'balls start wood');
  const seq = [1, 1, 1, -1].map((dir) => {
    assert.equal(game.dispatch({ type: 'swapMaterial', dir: dir as 1 | -1 }), true);
    return heldMat();
  });
  assert.deepEqual(seq, ['steel', 'rubber', 'wood', 'rubber']);
  assert.equal(b.ghost()?.mat, 'rubber', 'ghost carries the material');

  // Placed parts keep it, and a selected part can be swapped.
  game.dispatch({ type: 'cursorMove', x: SPOTS.clear.x, y: SPOTS.clear.y });
  game.dispatch({ type: 'place' });
  assert.equal(b.parts[0].spec.mat, 'rubber');
  game.dispatch({ type: 'cancel' }); // sticky placement (milestone 08): Esc empties the hand
  game.dispatch({ type: 'swapMaterial', dir: 1 });
  assert.equal(b.parts[0].spec.mat, 'wood');

  // Fixed-material kinds refuse with fixedMaterial.
  const golfSlot = game.level.tray.findIndex((s) => s.kind === 'golf-ball');
  assert.ok(golfSlot >= 0, 'garage-test tray has golf balls');
  game.dispatch({ type: 'pick', slot: golfSlot });
  assert.equal(game.dispatch({ type: 'swapMaterial', dir: 1 }), false);
  assert.deepEqual(events.at(-1), {
    name: 'placementRefused',
    payload: { reason: 'fixedMaterial' },
  });
  game.dispatch({ type: 'cancel' });

  // Survives Run -> Reset; locked during Run.
  game.dispatch({ type: 'cursorMove', x: SPOTS.clear.x, y: SPOTS.clear.y });
  game.dispatch({ type: 'place' }); // select the ball again
  game.dispatch({ type: 'release' });
  const before = structuredClone(b.parts);
  game.dispatch({ type: 'runPause' });
  assert.equal(game.dispatch({ type: 'swapMaterial', dir: 1 }), false, 'locked in run');
  for (let i = 0; i < 120; i++) game.tick();
  game.dispatch({ type: 'reset' });
  assert.deepEqual(b.parts, before);
});

test('tray-slot material allowlist', async () => {
  const { GARAGE_TEST } = await import('../../src/levels/garage-test.ts');
  const level = {
    ...GARAGE_TEST,
    tray: [{ kind: 'plank' as const, count: 1, materials: ['ice', 'felt'] as const }],
  };
  const { game } = await makeGame(level);
  game.dispatch({ type: 'pick', slot: 0 });
  const mat = () => (game.build.holding?.mode === 'new' ? game.build.holding.mat : null);
  assert.equal(mat(), 'ice', 'starts at the first allowed material');
  game.dispatch({ type: 'swapMaterial', dir: 1 });
  assert.equal(mat(), 'felt');
  game.dispatch({ type: 'swapMaterial', dir: 1 });
  assert.equal(mat(), 'ice');
});

test('surface snap: loose parts settle onto the surface below', async () => {
  // Playtest 2026-11-30: "the dominoes just fall over because they drop".
  const { game } = await makeGame();
  const b = game.build;
  // Domino (hh 100) held 37 mm above the floor (top at y = 0): it rests on the floor.
  game.dispatch({ type: 'pick', slot: 3 });
  game.dispatch({ type: 'cursorMove', x: 500, y: 137 });
  const g = b.ghost()!;
  assert.ok(g.y >= 100 && g.y <= 101, `domino rests on the floor (y ${g.y})`);
  game.dispatch({ type: 'place' });
  assert.ok(b.parts[0].spec.y >= 100 && b.parts[0].spec.y <= 101, 'placed where the ghost showed');

  // Above the 5° ledge (top surface around y ≈ 1000 at x = -1500), a block settles onto it.
  game.dispatch({ type: 'pick', slot: 2 });
  game.dispatch({ type: 'cursorMove', x: -1500, y: 1150 });
  const onLedge = b.ghost()!;
  assert.ok(onLedge.y < 1150 && onLedge.y > 1040, `block settles on the ledge (y ${onLedge.y})`);
  assert.equal(b.ghostValid(), true);

  // Far above anything (beyond the snap range), parts stay where the cursor is, to be dropped.
  game.dispatch({ type: 'cursorMove', x: 500, y: 1500 });
  assert.equal(b.ghost()!.y, 1500);

  // Fixed parts (planks) never snap: they can float to make ramps.
  game.dispatch({ type: 'pick', slot: 1 });
  game.dispatch({ type: 'cursorMove', x: 500, y: 60 });
  assert.equal(b.ghost()!.y, 60);
});
