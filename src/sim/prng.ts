export interface Prng {
  nextU32(): number;
  nextFloat(): number;
}
export function createPrng(_seed: number): Prng {
  throw new Error('not implemented');
}
