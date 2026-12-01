// Milestone 08: the director camera — master shot, action shots from several angles, cuts,
// goal close-ups and slow drift. Pure, render-only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createDirector,
  MIN_HARD_CUT_S,
  MIN_SHOT_S,
  DRIFT_MAX_MPS,
  MASTER_ESTABLISH_S,
  type DirectorOptions,
} from '../../src/render/director.ts';
import { frameBox } from '../../src/render/camera-math.ts';

const opts: DirectorOptions = {
  aspect: 16 / 9,
  bounds: { minX: -3, maxX: 3, minY: -0.5, maxY: 3 },
  minHalfHeight: 0.6,
  maxHalfHeight: 2.6,
  minSpeed: 0.05,
};
const machine = { minX: -1, maxX: 0, minY: 0, maxY: 1 }; // metres
const body = (x: number, y: number, vx = 1, vy = 0) => ({ x, y, vx, vy });
const STEP = 1 / 60;

/** Runs the director from t0 to t1 with bodies from `at(t)`; returns every cut. */
function run(
  d: ReturnType<typeof createDirector>,
  t0: number,
  t1: number,
  at: (t: number) => { x: number; y: number; vx: number; vy: number }[],
  goals: { x: number; y: number }[] = [],
) {
  const cuts: { t: number; kind: string; angle: number }[] = [];
  for (let t = t0; t < t1; t += STEP) {
    const r = d.update(t, STEP, at(t), goals);
    if (r.cut) cuts.push({ t, kind: r.shot.kind, angle: r.shot.angle });
  }
  return cuts;
}

test('master shot at run start', () => {
  const d = createDirector(opts);
  const shot = d.start(0, machine);
  assert.equal(shot.kind, 'master');
  const old = frameBox(machine.minX, machine.maxX, machine.minY, machine.maxY, {
    ...opts,
    padding: 0.4,
  });
  assert.ok(shot.target.halfHeight > old.halfHeight * 1.2, 'further back than milestone 02');
});

test('holds and cuts', () => {
  const d = createDirector(opts);
  const start = d.start(0, machine);
  // A ball rolls right at 1 m/s from x = -0.5: it reaches the frame edge, then leaves it.
  const cuts = run(d, 0, 6, (t) => [body(-0.5 + t, 0.5)]);
  assert.ok(cuts.length >= 1, 'cuts once the action leaves the frame');
  assert.ok(cuts[0].t >= MIN_HARD_CUT_S - 1e-9, `first cut at ${cuts[0].t}`);
  assert.notEqual(cuts[0].angle, start.angle, 'cuts to a different angle');
  for (let i = 1; i < cuts.length; i++) {
    assert.ok(cuts[i].t - cuts[i - 1].t >= MIN_HARD_CUT_S - 1e-9, 'no rapid-fire cuts');
    assert.notEqual(cuts[i].angle, cuts[i - 1].angle);
  }
  // Action wandering inside the frame never cuts before MIN_SHOT_S.
  const d2 = createDirector(opts);
  d2.start(0, { minX: -2, maxX: 2, minY: 0, maxY: 2 });
  const inside = run(d2, 0, MIN_SHOT_S - 0.05, (t) => [body(Math.sin(t * 3) * 0.5, 1, 1, 0)]);
  assert.deepEqual(inside, []);
});

test('frames the action, not the fastest body', () => {
  const d = createDirector(opts);
  d.start(0, { minX: -2, maxX: 2, minY: 0, maxY: 2 });
  const before = { ...d.shot.target };
  // Two bodies inside the frame, one very fast: no cut, and no lurch toward the fast one.
  const cuts = run(d, 0, 1, () => [body(-1, 1, 0.2, 0), body(1, 1, 6, 0)]);
  assert.deepEqual(cuts, []);
  assert.ok(Math.abs(d.shot.target.x - before.x) < 0.05, 'centre stays on the pair');
});

test('goal close-up', () => {
  const d = createDirector(opts);
  d.start(0, { minX: -2, maxX: 2, minY: 0, maxY: 2 });
  const bell = { x: 1.5, y: 0.1 };
  // A ball rolling toward the bell, arriving after MIN_HARD_CUT_S.
  const cuts = run(d, 0, 3, (t) => [body(-1 + t, 0.05, 1, 0)], [bell]);
  const goal = cuts.find((c) => c.kind === 'goal');
  assert.ok(goal, `a goal close-up (cuts: ${JSON.stringify(cuts)})`);
  assert.ok(d.shot.target.halfHeight < 1.2, 'the close-up is closer');
  // A ball moving away from the goal never triggers it.
  const d2 = createDirector(opts);
  d2.start(0, { minX: -2, maxX: 2, minY: 0, maxY: 2 });
  const away = run(d2, 0, 3, (t) => [body(1.2 - t * 0.3, 0.05, -0.3, 0)], [bell]);
  assert.ok(!away.some((c) => c.kind === 'goal'));
});

test('settles to master', () => {
  const d = createDirector(opts);
  d.start(0, machine);
  run(d, 0, 4, (t) => [body(-0.5 + t, 0.5)]); // action carries the camera away
  assert.notEqual(d.shot.kind, 'master');
  const cuts = run(d, 4, 6.5, () => [body(3.5, 0.5, 0, 0)]); // everything stops
  assert.equal(d.shot.kind, 'master', `back to master (cuts ${JSON.stringify(cuts)})`);
});

test('slow drift', () => {
  const d = createDirector(opts);
  d.start(0, { minX: -2, maxX: 2, minY: 0, maxY: 2 });
  let prev = { ...d.shot.target };
  for (let t = 0; t < 2; t += STEP) {
    const r = d.update(t, STEP, [body(1.2, 1.6, 3, 0)], []);
    if (!r.cut) {
      const speed = Math.hypot(r.shot.target.x - prev.x, r.shot.target.y - prev.y) / STEP;
      assert.ok(speed <= DRIFT_MAX_MPS + 1e-9, `drift ${speed} m/s`);
    }
    prev = { ...r.shot.target };
  }
});

test('establishing master, then closer coverage with fresh angles', () => {
  // A big machine: the master frames the whole board, so the action never leaves it.
  const d = createDirector(opts);
  d.start(0, { minX: -3, maxX: 3, minY: 0, maxY: 2.5 });
  const master = d.shot.target.halfHeight;
  // One ball rolling slowly along the middle shelf for 14 s.
  const cuts = run(d, 0, 14, (t) => [body(-2.5 + t * 0.3, 1.4, 0.3, 0)]);
  assert.ok(cuts.length >= 2, `cuts in a long run (${JSON.stringify(cuts)})`);
  assert.ok(cuts[0].t >= MASTER_ESTABLISH_S - 1e-9, 'the master establishes first');
  assert.equal(cuts[0].kind, 'action');
  assert.ok(d.shot.target.halfHeight < master, 'coverage is closer than the master');
  assert.ok(new Set(cuts.map((c) => c.angle)).size >= 2, 'more than one angle');
  for (let i = 1; i < cuts.length; i++)
    assert.ok(cuts[i].t - cuts[i - 1].t >= MIN_SHOT_S - 1e-9, 'unhurried cuts');
});
