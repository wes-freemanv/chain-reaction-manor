// Seeded PRNG (sfc32). 32-bit integer ops only, so every JS engine yields the same sequence.
// All randomness in sim/ (e.g. Robustness jitter) must come from here.

export interface Prng {
  /** Next unsigned 32-bit integer. */
  nextU32(): number;
  /** Next float in [0, 1): nextU32() / 2^32 (exact, power-of-two division). */
  nextFloat(): number;
}

const WARMUP = 12;

export function createPrng(seed: number): Prng {
  let a = 0x9e3779b9 | 0;
  let b = seed | 0;
  let c = 0x243f6a88 | 0;
  let d = 1;

  const nextU32 = () => {
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return t >>> 0;
  };
  for (let i = 0; i < WARMUP; i++) nextU32();

  return { nextU32, nextFloat: () => nextU32() / 4294967296 };
}
