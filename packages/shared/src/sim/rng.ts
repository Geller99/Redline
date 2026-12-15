// packages/shared/src/sim/rng.ts

const FNV_OFFSET = 2166136261;
const FNV_PRIME = 16777619;
const LCG_MULTIPLIER = 1664525;
const LCG_INCREMENT = 1013904223;
const UINT32_RANGE = 4294967296; // 2^32

export const createRng = (seed: string): (() => number) => {
  let h = FNV_OFFSET;

  for (const char of seed) {
    h = Math.imul(h ^ char.charCodeAt(0), FNV_PRIME);
  }

  return () => {
    h = (Math.imul(h, LCG_MULTIPLIER) + LCG_INCREMENT) >>> 0;
    return h / UINT32_RANGE;
  };
};