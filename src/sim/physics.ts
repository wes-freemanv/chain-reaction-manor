// Rapier bootstrap. sim/ must never import three (docs/tech.md rule 1).
import RAPIER from '@dimforge/rapier3d-deterministic-compat';

export type Rapier = typeof RAPIER;

let ready: Promise<Rapier> | null = null;

/** Loads the embedded WASM once. Safe to call repeatedly. */
export function initRapier(): Promise<Rapier> {
  ready ??= RAPIER.init().then(() => RAPIER);
  return ready;
}
