// Materials (milestone 04): friction, bounce, rolling resistance and air drag per material.
// Tuning numbers live in constants.ts (MATERIAL_TABLE). Pure data + arithmetic, no trig.
import { MATERIAL_TABLE } from './constants.ts';

export type MaterialId = keyof typeof MATERIAL_TABLE;
export type MaterialDef = (typeof MATERIAL_TABLE)[MaterialId];

export const MATERIALS: Readonly<Record<MaterialId, MaterialDef>> = MATERIAL_TABLE;

/** Stable order (never derived from object-key iteration at runtime decisions). */
export const MATERIAL_IDS: readonly MaterialId[] = [
  'wood',
  'steel',
  'rubber',
  'ice',
  'felt',
  'golf',
  'celluloid',
];

export function isMaterialId(v: unknown): v is MaterialId {
  return typeof v === 'string' && (MATERIAL_IDS as readonly string[]).includes(v);
}

/** The friction Rapier uses for a contact between two materials (Multiply rule). */
export const pairFriction = (a: MaterialId, b: MaterialId) =>
  MATERIALS[a].friction * MATERIALS[b].friction;

/** The restitution Rapier uses for a contact between two materials (Multiply rule). */
export const pairRestitution = (a: MaterialId, b: MaterialId) =>
  MATERIALS[a].restitution * MATERIALS[b].restitution;
