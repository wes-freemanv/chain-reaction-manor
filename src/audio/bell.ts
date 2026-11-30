// The bell's ding: a small brass bell, made in code (gameplan: procedural Web Audio, no
// files). Louder, longer and brighter the harder it is struck (user request 2026-11-30).
// Pure numbers only, so it is unit-testable in Node; sfx.ts turns them into sound.
import { BELL_STRIKE_SPEED_MPS } from '../sim/constants.ts';

/** Strike speed that rings at full volume, m/s. A golf ball off a 600 mm chute arrives at
 * roughly this speed. */
export const BELL_LOUD_MPS = 3;
/** Volume of the softest strike that still rings the bell (0–1). */
export const BELL_QUIET_GAIN = 0.18;
/** Ring time of the softest and hardest strikes, seconds (time to fade to about -60 dB). */
export const BELL_DECAY_SOFT_S = 1.2;
export const BELL_DECAY_HARD_S = 2.6;
/** Strike tone, Hz (about C6: a desk or shop-counter bell). */
export const BELL_BASE_HZ = 1046;
/**
 * Partials of a small brass bell: frequency ratio to the strike tone and relative level.
 * The non-whole-number ratios are what make it sound like a bell and not a beep.
 */
export const BELL_PARTIALS = [
  { ratio: 1, level: 1 },
  { ratio: 1.5, level: 0.35 },
  { ratio: 2.0, level: 0.55 },
  { ratio: 2.76, level: 0.4 },
  { ratio: 3.9, level: 0.25 },
  { ratio: 5.4, level: 0.15 },
] as const;

export interface BellPartial {
  freq: number;
  /** Peak level relative to the ding's gain, 0–1. */
  level: number;
  /** Fade time for this partial, seconds. Higher partials die away sooner. */
  decaySeconds: number;
}

export interface BellDing {
  /** Overall volume, 0–1. */
  gain: number;
  /** Fade time of the strike tone, seconds. */
  decaySeconds: number;
  /** How much of the upper partials sound, 0–1. */
  brightness: number;
  partials: BellPartial[];
}

/** The ding for a strike at `speedMps`. */
export function bellDing(speedMps: number): BellDing {
  const span = BELL_LOUD_MPS - BELL_STRIKE_SPEED_MPS;
  const t = Math.min(1, Math.max(0, (speedMps - BELL_STRIKE_SPEED_MPS) / span));
  const gain = BELL_QUIET_GAIN + (1 - BELL_QUIET_GAIN) * t;
  const decaySeconds = BELL_DECAY_SOFT_S + (BELL_DECAY_HARD_S - BELL_DECAY_SOFT_S) * t;
  const brightness = 0.3 + 0.7 * t;
  const partials = BELL_PARTIALS.map((p, i) => ({
    freq: BELL_BASE_HZ * p.ratio,
    level: i === 0 ? p.level : p.level * brightness,
    decaySeconds: decaySeconds / p.ratio ** 0.6,
  }));
  return { gain, decaySeconds, brightness, partials };
}
