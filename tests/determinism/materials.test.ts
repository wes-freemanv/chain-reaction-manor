// Milestone 04: materials decide how parts slide, bounce and roll. Headless Rapier runs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initRapier } from '../../src/sim/physics.ts';
import { createSim, type Sim } from '../../src/sim/sim.ts';
import type { PartSpec } from '../../src/sim/parts.ts';
import type { MaterialId } from '../../src/sim/materials.ts';
import { sha256Hex } from '../../src/sim/hash.ts';

const R = await initRapier();

const floor = (mat: MaterialId): PartSpec => ({
  id: 1,
  type: 'static-box',
  x: 0,
  y: -50,
  rot: 0,
  hw: 20000,
  hh: 50,
  mat,
});
const ball = (id: number, mat: MaterialId, x: number, y: number, r = 40): PartSpec => ({
  id,
  type: 'ball',
  x,
  y,
  rot: 0,
  r,
  mat,
});

function stepN(sim: Sim, n: number) {
  for (let i = 0; i < n; i++) sim.step();
}
const bodyOf = (sim: Sim, id: number) => sim.readBodies().find((b) => b.id === id)!;

test('friction decides sliding', () => {
  const slid = (plankMat: MaterialId) => {
    // A 15° plank (rot 15 = counter-clockwise; it rises to the right), a wood block resting on it.
    const parts: PartSpec[] = [
      { id: 1, type: 'static-box', x: 0, y: 0, rot: 15, hw: 1500, hh: 20, mat: plankMat },
      // Local frame: block centre 70 mm above the plank centre line (20 + 50), rotated with it.
      // cos15 ≈ 0.9659, sin15 ≈ 0.2588 → offset (-18, 68).
      { id: 2, type: 'box', x: -18, y: 68, rot: 15, hw: 50, hh: 50, mat: 'wood' },
    ];
    const sim = createSim(R, parts);
    const start = bodyOf(sim, 2);
    stepN(sim, 240);
    const end = bodyOf(sim, 2);
    sim.dispose();
    return Math.hypot(end.x - start.x, end.y - start.y);
  };
  assert.ok(slid('ice') > 0.3, `slides on ice (${slid('ice')} m)`);
  assert.ok(slid('felt') < 0.01, `holds on felt (${slid('felt')} m)`);
  // Playtest 2026-11-30: "the block of wood still slides around like it's ice".
  assert.ok(slid('wood') < 0.01, `holds on wood (${slid('wood')} m)`);
  assert.ok(slid('rubber') < 0.01, `holds on rubber (${slid('rubber')} m)`);
});

/** Peak height (m) of the first rebound of a ball dropped from 1 m onto a static plank. */
function rebound(ballMat: MaterialId, plankMat: MaterialId, r = 40): number {
  const parts: PartSpec[] = [
    { id: 1, type: 'static-box', x: 0, y: -20, rot: 0, hw: 500, hh: 20, mat: plankMat },
    ball(2, ballMat, 0, 1000 + r, r),
  ];
  const sim = createSim(R, parts);
  let hitGround = false;
  let peak = 0;
  for (let i = 0; i < 600; i++) {
    sim.step();
    const b = bodyOf(sim, 2);
    if (!hitGround && b.vy > 0) hitGround = true;
    if (hitGround) {
      peak = Math.max(peak, b.y - r / 1000);
      if (b.vy < 0) break;
    }
  }
  sim.dispose();
  return peak;
}

test('bounce by material', () => {
  const wood = rebound('wood', 'steel');
  const rubber = rebound('rubber', 'steel');
  const golf = rebound('golf', 'steel', 21);
  assert.ok(rubber > wood * 1.3, `rubber ${rubber} > wood ${wood}`);
  assert.ok(golf > wood * 1.3, `golf ${golf} > wood ${wood}`);
  const onFelt = rebound('rubber', 'felt');
  assert.ok(onFelt < rubber * 0.5, `rubber on felt ${onFelt} < on steel ${rubber}`);
});

test('rolling resistance', () => {
  const travel = (floorMat: MaterialId) => {
    const sim = createSim(R, [floor(floorMat), ball(2, 'wood', 0, 40)]);
    sim.setLinvel(2, 2, 0);
    stepN(sim, 4 * 120);
    const x = bodyOf(sim, 2).x;
    sim.dispose();
    return x;
  };
  const felt = travel('felt');
  const wood = travel('wood');
  const ice = travel('ice');
  assert.ok(wood > felt * 2, `wood ${wood} m vs felt ${felt} m`);
  assert.ok(ice > wood, `ice ${ice} m vs wood ${wood} m`);
});

test('ping-pong is light and draggy', () => {
  const landStep = (mat: MaterialId, r: number) => {
    const sim = createSim(R, [floor('wood'), ball(2, mat, 0, 2000 + r, r)]);
    let n = 0;
    while (bodyOf(sim, 2).y - r / 1000 > 0.005 && n < 1200) {
      sim.step();
      n++;
    }
    sim.dispose();
    return n;
  };
  const golf = landStep('golf', 21);
  const pp = landStep('celluloid', 20);
  assert.ok(pp >= golf + 3, `ping-pong lands at step ${pp}, golf at ${golf}`);

  // A rolling steel ball shoves a resting ping-pong ball far; the reverse barely moves steel.
  const shove = (moverMat: MaterialId, moverR: number, targetMat: MaterialId, targetR: number) => {
    const sim = createSim(R, [
      floor('wood'),
      ball(2, moverMat, 0, moverR, moverR),
      ball(3, targetMat, 300, targetR, targetR),
    ]);
    sim.setLinvel(2, 2, 0);
    stepN(sim, 120);
    const moved = bodyOf(sim, 3).x - 0.3;
    sim.dispose();
    return moved;
  };
  const ppMoved = shove('steel', 40, 'celluloid', 20);
  const steelMoved = shove('celluloid', 20, 'steel', 40);
  assert.ok(ppMoved > 0.5, `ping-pong shoved ${ppMoved} m`);
  assert.ok(ppMoved > steelMoved * 5, `ping-pong ${ppMoved} m vs steel ${steelMoved} m`);
});

test('a struck ping-pong ball zips away', () => {
  // Playtest 2026-11-30: "the heavier ball going into the ping-pong ball felt a little too
  // slow". A steel ball rolling at 2 m/s must send a resting ping-pong ball clearly ahead.
  // Checked 0.5 s after launch: with real friction (fixed the same day) a hollow ball loses
  // speed spinning up, so the steel ball eventually catches it.
  const sim = createSim(R, [
    floor('wood'),
    ball(2, 'steel', 0, 40),
    ball(3, 'celluloid', 300, 20, 20),
  ]);
  sim.setLinvel(2, 2, 0, -50); // rolling, as it would arrive off a ramp
  stepN(sim, 60);
  const steel = bodyOf(sim, 2);
  const pp = bodyOf(sim, 3);
  sim.dispose();
  assert.ok(pp.vx > steel.vx, `ping-pong ${pp.vx} m/s vs steel ${steel.vx} m/s at 0.5 s`);
  assert.ok(pp.x - steel.x > 0.3, `ping-pong ${pp.x - steel.x} m ahead at 0.5 s`);
});

test('sliding friction stops a pushed block', () => {
  // A wood block shoved at 2 m/s along a floor: wood stops it within ~0.5 m, ice lets it glide.
  const slide = (floorMat: MaterialId) => {
    const sim = createSim(R, [
      floor(floorMat),
      { id: 2, type: 'box', x: 0, y: 50, rot: 0, hw: 50, hh: 50, mat: 'wood' },
    ]);
    sim.setLinvel(2, 2, 0);
    stepN(sim, 240);
    const b = bodyOf(sim, 2);
    sim.dispose();
    return b.x;
  };
  const wood = slide('wood');
  const ice = slide('ice');
  assert.ok(wood < 0.7, `wood block stops after ${wood} m`);
  assert.ok(ice > 2, `ice block glides ${ice} m`);
});

test('balls roll: friction spins them up', () => {
  // A ball launched sliding on wood starts rolling (|w| r ≈ |v|) within half a second.
  const sim = createSim(R, [floor('wood'), ball(2, 'wood', 0, 40)]);
  sim.setLinvel(2, 2, 0);
  stepN(sim, 60);
  const b = bodyOf(sim, 2);
  const w = sim.angvelZ(2);
  sim.dispose();
  assert.ok(
    Math.abs(Math.abs(w) * 0.04 - Math.abs(b.vx)) < 0.05,
    `rolling: w r ${w * 0.04}, v ${b.vx}`,
  );
});

test('material bodies stay on the board plane', () => {
  const sim = createSim(R, [
    floor('wood'),
    { id: 2, type: 'static-box', x: 0, y: 300, rot: 340, hw: 600, hh: 20, mat: 'steel' },
    ball(3, 'rubber', -400, 600),
    { id: 4, type: 'box', x: 200, y: 100, rot: 0, hw: 10, hh: 100, mat: 'wood' },
    { id: 5, type: 'box', x: 250, y: 600, rot: 30, hw: 50, hh: 50, mat: 'wood' },
    ball(6, 'celluloid', 100, 900, 20),
  ]);
  for (let i = 0; i < 600; i++) {
    sim.step();
    for (const b of sim.readBodies()) {
      assert.equal(b.z, 0, `body ${b.id} left the plane at step ${i}`);
      assert.ok(Math.abs(b.qx) < 1e-9 && Math.abs(b.qy) < 1e-9, `body ${b.id} tilted at ${i}`);
    }
  }
  sim.dispose();
});

test('material runs are deterministic', async () => {
  const parts: PartSpec[] = [
    floor('felt'),
    { id: 2, type: 'static-box', x: -600, y: 500, rot: 340, hw: 600, hh: 20, mat: 'ice' },
    ball(10, 'rubber', -1000, 900),
    ball(11, 'golf', -900, 1000, 21),
    ball(12, 'celluloid', -800, 1100, 20),
    { id: 20, type: 'box', x: 300, y: 100, rot: 0, hw: 10, hh: 100, mat: 'wood' },
  ];
  const hashAt600 = async () => {
    const sim = createSim(R, parts, { checkpoints: [600] });
    stepN(sim, 600);
    const h = await sha256Hex(sim.snapshots.get(600)!);
    sim.dispose();
    return h;
  };
  assert.equal(await hashAt600(), await hashAt600());
});

test('sanded wood: balls roll freely, driven by gravity', () => {
  // Playtest 2026-12-01: "imagine each wooden part has been smoothly sanded. The balls should
  // roll with little to no resistance; account for gravity."
  // Flat: a wood ball rolling at 1 m/s on wood keeps almost all of its speed for 2 s.
  const flat = createSim(R, [floor('wood'), ball(2, 'wood', 0, 40)]);
  flat.setLinvel(2, 1, 0, -25); // rolling: w = -v / r
  stepN(flat, 240);
  const v = bodyOf(flat, 2).vx;
  flat.dispose();
  assert.ok(v > 0.93, `still rolling at ${v} m/s after 2 s`);

  // Slope: down a 10° wood plank a solid ball gains speed at about (5/7) g sin 10° ≈ 1.22 m/s².
  const ramp = createSim(R, [
    { id: 1, type: 'static-box', x: 0, y: 0, rot: 350, hw: 3000, hh: 20, mat: 'wood' },
    // cos10 ≈ 0.985, sin10 ≈ 0.174: 60 mm above the plank's centre line along its normal.
    { id: 2, type: 'ball', x: -1490, y: 322, rot: 0, r: 40, mat: 'wood' },
  ]);
  stepN(ramp, 120);
  const b = bodyOf(ramp, 2);
  ramp.dispose();
  const speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
  assert.ok(speed > 1.1 && speed < 1.35, `after 1 s down 10°: ${speed} m/s (expect ≈1.22)`);

  // Felt still stops a ball quickly.
  const felt = createSim(R, [floor('felt'), ball(2, 'wood', 0, 40)]);
  felt.setLinvel(2, 2, 0, -50);
  stepN(felt, 600);
  const x = bodyOf(felt, 2).x;
  felt.dispose();
  assert.ok(x < 2, `felt stops a 2 m/s ball within 2 m (${x} m)`);
});

test('slow balls keep rolling (no sleeping), and runs still settle', () => {
  // Playtest 2026-12-01: a slowly rolling ball froze short of the bell: Rapier put it to sleep
  // while crawling. A wood ball rolling at 0.1 m/s on sanded wood must roll its full distance.
  const sim = createSim(R, [floor('wood'), ball(2, 'wood', 0, 40)]);
  sim.setLinvel(2, 0.1, 0, -2.5);
  stepN(sim, 2 * 120);
  assert.equal(sim.allDynamicSleeping(), false, 'a rolling ball is not settled');
  stepN(sim, 4 * 120);
  // Free roll: v² / (2 c_rr g) = 0.01 / (2 × 0.002 × 9.81) ≈ 0.255 m.
  const x = bodyOf(sim, 2).x;
  assert.ok(x > 0.24, `rolled its full distance: ${x} m (free roll ≈ 0.255 m)`);
  // Once it really stops, the run settles (well before the 60 s cap).
  let settledAt = -1;
  for (let i = 0; i < 20 * 120 && settledAt < 0; i++) {
    sim.step();
    if (sim.allDynamicSleeping()) settledAt = i;
  }
  sim.dispose();
  assert.ok(settledAt >= 0, 'the run settles once everything is still');
});
