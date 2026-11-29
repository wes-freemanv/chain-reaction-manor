import type { Rapier } from './physics.ts';
import type { PartSpec, PartType } from './parts.ts';
export interface BodyState { id: number; type: PartType; dynamic: boolean; x: number; y: number; z: number; qx: number; qy: number; qz: number; qw: number }
export interface Sim {
  stepCount: number;
  readonly snapshots: ReadonlyMap<number, Uint8Array>;
  step(): void;
  rebuild(): void;
  readBodies(): BodyState[];
  dispose(): void;
}
export function createSim(_R: Rapier, _parts: readonly PartSpec[], _opts: { checkpoints: readonly number[] }): Sim {
  throw new Error('not implemented');
}
