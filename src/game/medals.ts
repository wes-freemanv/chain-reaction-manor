// Medals (milestone 10): part costs and the Elegance / Spectacle rules. Pure.
import { PART_COSTS } from '../sim/constants.ts';
import type { PartKind } from '../sim/catalog.ts';

export interface MedalTargets {
  /** Elegance budget: the player's total part cost must not exceed it. */
  elegance: number;
  /** Spectacle threshold: the run's Spectacle score must reach it. */
  spectacle: number;
}

export interface Medals {
  works: boolean;
  elegance: boolean;
  spectacle: boolean;
}

export const partCost = (kind: PartKind): number => PART_COSTS[kind];

export const buildCost = (parts: readonly { kind: PartKind }[]): number =>
  parts.reduce((sum, p) => sum + partCost(p.kind), 0);

export function evaluateMedals(run: {
  works: boolean;
  cost: number;
  spectacle: number;
  targets?: MedalTargets;
}): Medals {
  const t = run.targets;
  return {
    works: run.works,
    elegance: run.works && !!t && run.cost <= t.elegance,
    spectacle: run.works && !!t && run.spectacle >= t.spectacle,
  };
}
