// The Robustness seal (milestone 10): after Works, re-run the machine ROBUSTNESS_RUNS times
// headless, each with small seeded nudges to every dynamic part and every player part
// (±2% of its size in position, at least 1 mm, and ±2% density). All runs Work → sealed.
// Deterministic: the seed is fixed per level and the PRNG is integer-only.
import type { Rapier } from './physics.ts';
import type { PartSpec } from './parts.ts';
import { isDynamicType } from './parts.ts';
import { createSim } from './sim.ts';
import type { Space } from './build-world.ts';
import { createPrng, type Prng } from './prng.ts';
import { MATERIALS } from './materials.ts';
import {
  PLAYER_ID_START,
  ROBUSTNESS_JITTER,
  ROBUSTNESS_MAX_STEPS,
  ROBUSTNESS_RUNS,
} from './constants.ts';

export { ROBUSTNESS_RUNS } from './constants.ts';

export interface RobustnessResult {
  /** The machine works as built. */
  baseline: boolean;
  passed: number;
  runs: number;
  sealed: boolean;
}

/** A fixed seed per level (FNV-1a of its id). */
export function levelSeed(id: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/** Does this machine fire every goal (headless, from rest)? */
export function machineWorks(
  R: Rapier,
  parts: readonly PartSpec[],
  space: Space = '2.5d',
): boolean {
  const sim = createSim(R, parts, { space });
  const goals = sim.goalIds.length;
  const fired = new Set<number>();
  for (let i = 0; i < ROBUSTNESS_MAX_STEPS && fired.size < goals; i++) {
    sim.step();
    for (const h of sim.takeGoalHits()) fired.add(h.id);
    if (sim.allDynamicSleeping() && i > 120) break;
  }
  sim.dispose();
  return goals > 0 && fired.size === goals;
}

/** ±1 uniformly, from the PRNG. */
const signedUnit = (p: Prng) => p.nextFloat() * 2 - 1;

function nudge(spec: PartSpec, p: Prng): PartSpec {
  const size =
    spec.type === 'ball'
      ? spec.r
      : spec.type === 'box' || spec.type === 'static-box'
        ? Math.max(spec.hw, spec.hh)
        : 150;
  const offset = () => {
    const d = Math.round(signedUnit(p) * size * ROBUSTNESS_JITTER);
    return d === 0 ? (p.nextU32() & 1 ? 1 : -1) : d;
  };
  const out: PartSpec = { ...spec, x: spec.x + offset(), y: spec.y + offset() };
  if (isDynamicType(spec.type) && spec.mat) {
    const base = spec.density ?? MATERIALS[spec.mat].density;
    if (base > 0)
      out.density = Math.max(1, Math.round(base * (1 + signedUnit(p) * ROBUSTNESS_JITTER)));
  }
  return out;
}

export function checkRobustness(
  R: Rapier,
  levelParts: readonly PartSpec[],
  playerParts: readonly PartSpec[],
  seed: number,
  runs = ROBUSTNESS_RUNS,
  space: Space = '2.5d',
): RobustnessResult {
  const all = [...levelParts, ...playerParts];
  const baseline = machineWorks(R, all, space);
  let passed = 0;
  for (let i = 0; i < runs; i++) {
    const p = createPrng((seed + Math.imul(i + 1, 0x9e3779b1)) | 0);
    const nudged = all.map((s) =>
      isDynamicType(s.type) || s.id >= PLAYER_ID_START ? nudge(s, p) : s,
    );
    if (machineWorks(R, nudged, space)) passed += 1;
  }
  return { baseline, passed, runs, sealed: baseline && passed === runs };
}
