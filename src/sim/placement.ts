import type { PartSpec } from './parts.ts';
export function snapPosition(_x: number, _y: number, _snap: boolean): { x: number; y: number } {
  throw new Error('not implemented');
}
export function rotateBy(_deg: number, _delta: number): number {
  throw new Error('not implemented');
}
export function partsOverlap(_a: PartSpec, _b: PartSpec): boolean {
  throw new Error('not implemented');
}
export function pointInPart(_p: PartSpec, _x: number, _y: number): boolean {
  throw new Error('not implemented');
}
export function inBoardBounds(_p: PartSpec): boolean {
  throw new Error('not implemented');
}
