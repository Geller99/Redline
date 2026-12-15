export const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

// A random number between min and max, from a seeded generator.
export const between = (rng: () => number, min: number, max: number): number =>
  min + rng() * (max - min);