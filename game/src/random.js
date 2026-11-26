// Seeded randomness for Canyon Run. Every canyon, ring and decoration is a
// pure function of (seed, position), so a ?seed= URL reproduces the same
// course exactly — screenshots are deterministic renders, not luck.

// mulberry32: small, fast, good enough for procedural terrain.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A stable per-segment hash so decor is deterministic without storage.
export function segmentHash(seed, index) {
  let h = (seed ^ Math.imul(index + 1, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x21f0aaad) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x735a2d97) >>> 0;
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

export function range(rng, min, max) {
  return min + rng() * (max - min);
}
