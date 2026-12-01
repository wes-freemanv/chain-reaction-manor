// Milestone 03: gamepad mapping to semantic actions (pure, no Gamepad API needed).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEADZONE,
  mapPad,
  padFamily,
  radialDeadzone,
  type PadContext,
  type PadState,
} from '../../src/input/gamepad.ts';
import type { Action } from '../../src/core/actions.ts';

const B = {
  A: 0,
  B: 1,
  X: 2,
  Y: 3,
  LB: 4,
  RB: 5,
  LT: 6,
  RT: 7,
  BACK: 8,
  START: 9,
  UP: 12,
  DOWN: 13,
  LEFT: 14,
  RIGHT: 15,
};
const pad = (pressed: number[] = [], axes = [0, 0, 0, 0]): PadState => ({
  id: 'Xbox Wireless Controller (STANDARD GAMEPAD)',
  buttons: Array.from({ length: 17 }, (_, i) => (pressed.includes(i) ? 1 : 0)),
  axes,
});
const ctx = (over: Partial<PadContext> = {}): PadContext => ({
  holding: false,
  traySlot: -1,
  trayCount: 6,
  cursor: { x: 0, y: 0 },
  attachPoints: [],
  ...over,
});
const types = (a: Action[]) => a.map((x) => x.type);
/** Press `button` from rest: the actions of that one frame. */
const press = (button: number, c = ctx(), held: number[] = []) =>
  mapPad(pad(held), pad([...held, button]), c, 1 / 60).actions;

test('radial deadzone', () => {
  assert.deepEqual(radialDeadzone(0.1, 0.05), { x: 0, y: 0 }, 'inside: no motion');
  assert.deepEqual(radialDeadzone(DEADZONE * 0.99, 0), { x: 0, y: 0 });
  const full = radialDeadzone(1, 0);
  assert.ok(Math.abs(full.x - 1) < 1e-9 && full.y === 0, 'full deflection stays full');
  const half = radialDeadzone(0, (1 + DEADZONE) / 2);
  assert.ok(Math.abs(half.y - 0.5) < 1e-9, `rescaled to the full range (${half.y})`);
  const diag = radialDeadzone(0.6, 0.6);
  assert.ok(Math.abs(diag.x - diag.y) < 1e-12, 'direction preserved');
  // Stick noise inside the deadzone is not meaningful input.
  assert.equal(mapPad(pad(), pad([], [0.08, -0.1, 0.05, 0]), ctx(), 1 / 60).meaningful, false);
  assert.equal(mapPad(pad(), pad([], [0.5, 0, 0, 0]), ctx(), 1 / 60).meaningful, true);
});

test('trigger context', () => {
  // Holding a part: triggers rotate finely (LT counter-clockwise, RT clockwise).
  const held = ctx({ holding: true });
  assert.deepEqual(press(B.LT, held), [{ type: 'rotateFine', dir: 1 }]);
  assert.deepEqual(press(B.RT, held), [{ type: 'rotateFine', dir: -1 }]);
  // Not holding: a trigger is the zoom modifier: right stick Y zooms instead of panning.
  const free = mapPad(pad([B.RT]), pad([B.RT], [0, 0, 0, -1]), ctx(), 1 / 60).actions;
  assert.ok(
    free.some((a) => a.type === 'zoom' && a.delta < 0),
    'stick up zooms in',
  );
  assert.ok(!free.some((a) => a.type === 'pan'), 'no pan while the modifier is held');
  assert.ok(!free.some((a) => a.type === 'rotateFine'), 'no rotation without a part');
  // Without the modifier the right stick pans.
  const pan = mapPad(pad(), pad([], [0, 0, 1, 0]), ctx(), 1 / 60).actions;
  assert.ok(pan.some((a) => a.type === 'pan' && a.dx > 0));
});

test('button map', () => {
  assert.deepEqual(press(B.A), [{ type: 'place' }], 'A presses');
  assert.deepEqual(
    mapPad(pad([B.A]), pad(), ctx(), 1 / 60).actions,
    [{ type: 'release' }],
    'A up releases',
  );
  assert.deepEqual(
    press(B.X, ctx({ holding: true })),
    [{ type: 'swapMaterial', dir: 1 }],
    'X swaps material',
  );
  assert.deepEqual(press(B.B, ctx({ holding: true })), [{ type: 'delete' }], 'B deletes');
  assert.deepEqual(press(B.LB), [{ type: 'rotateCoarse', dir: 1 }]);
  assert.deepEqual(press(B.RB), [{ type: 'rotateCoarse', dir: -1 }]);
  assert.deepEqual(press(B.START), [{ type: 'runPause' }]);
  assert.deepEqual(press(B.BACK), [{ type: 'reset' }]);
  assert.deepEqual(press(B.Y), [{ type: 'toggleSnap', held: true }], 'Y held: free placement');
  assert.deepEqual(mapPad(pad([B.Y]), pad(), ctx(), 1 / 60).actions, [
    { type: 'toggleSnap', held: false },
  ]);
  // D-pad left/right cycles the tray, wrapping; up/down zoom.
  assert.deepEqual(press(B.RIGHT, ctx({ traySlot: -1 })), [{ type: 'pick', slot: 0 }]);
  assert.deepEqual(press(B.RIGHT, ctx({ traySlot: 5 })), [{ type: 'pick', slot: 0 }]);
  assert.deepEqual(press(B.LEFT, ctx({ traySlot: 0 })), [{ type: 'pick', slot: 5 }]);
  assert.deepEqual(types(press(B.UP)), ['zoom']);
  // Held buttons do not repeat in the pure mapper (edges only).
  assert.deepEqual(mapPad(pad([B.A]), pad([B.A]), ctx(), 1 / 60).actions, []);
  // The left stick moves the cursor.
  const move = mapPad(
    pad(),
    pad([], [1, 0, 0, 0]),
    ctx({ cursor: { x: 100, y: 200 } }),
    0.1,
  ).actions;
  const c = move.find((a) => a.type === 'cursorMove') as { x: number; y: number } | undefined;
  assert.ok(c && c.x > 100 && Math.abs(c.y - 200) < 1e-9, 'stick right moves the cursor right');
});

test('pad family from the id string', () => {
  assert.equal(padFamily('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e)'), 'xbox');
  assert.equal(
    padFamily('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)'),
    'playstation',
  );
  assert.equal(padFamily('054c-09cc-Wireless Controller'), 'playstation');
  assert.equal(padFamily('Generic USB Joystick'), 'xbox');
});

test('run timeline: triggers scrub while paused, Y toggles slow motion while running', () => {
  const paused = { ...ctx(), run: 'paused' as const };
  assert.deepEqual(mapPad(pad(), pad([B.RT]), paused, 1 / 60).actions, [
    { type: 'scrub', steps: 1 },
  ]);
  assert.deepEqual(mapPad(pad(), pad([B.LT]), paused, 1 / 60).actions, [
    { type: 'scrub', steps: -1 },
  ]);
  const playing = { ...ctx(), run: 'playing' as const };
  assert.deepEqual(mapPad(pad(), pad([B.Y]), playing, 1 / 60).actions, [{ type: 'slowmo' }]);
  assert.deepEqual(mapPad(pad(), pad([B.Y]), ctx(), 1 / 60).actions, [
    { type: 'toggleSnap', held: true },
  ]);
});
