// Spectacle measures (milestone 10), taken in the sim each step so they are deterministic.
// Read-only: they query contacts and velocities but never change the world.
//   links   – a resting dynamic part set moving by contact with a moving part (once per
//             part), and a moving part's first contact with each device (bumper, chute, funnel,
//             bell, cup)
//   types   – distinct "from→to" category pairs among those links
//   airtime – seconds that moving balls spend touching nothing
import type { BuiltBody, BuiltWorld } from './build-world.ts';
import type { PartSpec } from './parts.ts';
import { touching, touchingDynamics } from './triggers.ts';
import {
  SIM_DT,
  SPECTACLE_MOVING_MPS,
  SPECTACLE_REST_MPS,
  SPECTACLE_W_AIRTIME,
  SPECTACLE_W_LINKS,
  SPECTACLE_W_TYPES,
} from './constants.ts';

export interface SpectacleScore {
  links: number;
  /** Distinct transfer types, sorted. */
  types: string[];
  /** Seconds, to the millisecond. */
  airtime: number;
  score: number;
}

const DEVICES = new Set(['bumper', 'chute', 'funnel', 'bell', 'cup']);

/** A part's category for transfer types. */
export function category(spec: PartSpec): string {
  if (spec.type === 'ball') return 'ball';
  if (spec.type === 'box') return spec.hw === 10 && spec.hh === 100 ? 'domino' : 'block';
  return spec.type === 'static-box' ? 'plank' : spec.type;
}

const speedOf = (b: BuiltBody) => {
  const v = b.body.linvel();
  return Math.sqrt(v.x * v.x + v.y * v.y);
};

export function createSpectacle(built: BuiltWorld) {
  const dynamics = built.bodies.filter((b) => b.body.isDynamic());
  const devices = built.bodies.filter((b) => DEVICES.has(b.spec.type));
  const prevSpeed = new Map<number, number>(dynamics.map((b) => [b.spec.id, speedOf(b)]));
  const activated = new Set<number>();
  const deviceHits = new Set<string>();
  const types = new Set<string>();
  let links = 0;
  let airSteps = 0;

  return {
    afterStep() {
      for (const b of dynamics) {
        const now = speedOf(b);
        const before = prevSpeed.get(b.spec.id) ?? 0;
        // A resting part set moving: credit a moving part it touches (lowest ID), if any.
        if (
          !activated.has(b.spec.id) &&
          before < SPECTACLE_REST_MPS &&
          now >= SPECTACLE_MOVING_MPS
        ) {
          activated.add(b.spec.id);
          const source = dynamics.find(
            (a) =>
              a !== b &&
              (prevSpeed.get(a.spec.id) ?? 0) >= SPECTACLE_MOVING_MPS &&
              touching(built, a.collider, b.collider),
          );
          if (source) {
            links += 1;
            types.add(`${category(source.spec)}→${category(b.spec)}`);
          }
        }
        if (now >= SPECTACLE_MOVING_MPS) activated.add(b.spec.id);
      }
      // Moving parts meeting devices.
      for (const d of devices) {
        for (const a of touchingDynamics(built, d)) {
          const key = `${a.spec.id}:${d.spec.id}`;
          if (deviceHits.has(key) || (prevSpeed.get(a.spec.id) ?? 0) < SPECTACLE_MOVING_MPS)
            continue;
          deviceHits.add(key);
          links += 1;
          types.add(`${category(a.spec)}→${category(d.spec)}`);
        }
      }
      // Airtime: moving balls touching nothing.
      for (const b of dynamics) {
        if (b.spec.type !== 'ball' || speedOf(b) < SPECTACLE_MOVING_MPS) continue;
        let free = true;
        built.world.contactPairsWith(b.collider, (other) => {
          if (free && touching(built, b.collider, other)) free = false;
        });
        if (free) airSteps += 1;
      }
      for (const b of dynamics) prevSpeed.set(b.spec.id, speedOf(b));
    },
    score(): SpectacleScore {
      const airtime = Math.round(airSteps * SIM_DT * 1000) / 1000;
      const sorted = [...types].sort();
      return {
        links,
        types: sorted,
        airtime,
        score: Math.floor(
          sorted.length * SPECTACLE_W_TYPES +
            links * SPECTACLE_W_LINKS +
            airtime * SPECTACLE_W_AIRTIME,
        ),
      };
    },
  };
}
