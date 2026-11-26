// Canyon Run — the world. A desert canyon course built from seeded sine
// layers: the gap centre wanders, the walls close in a little every leg, and
// glowing rings hang in the gap. Everything is a pure function of (seed, x),
// so the same seed always flies the same course.

import { CONFIG } from './config.js';
import { mulberry32, range, segmentHash } from './random.js';

export function createWorld(seed) {
  const rng = mulberry32(seed);

  // Three slow sine layers make the canyon wander without ever leaving the
  // screen. Phases and amplitudes come from the seed.
  const layers = [
    { amp: range(rng, 62, 92), freq: 0.00016, phase: range(rng, 0, 6.28) },
    { amp: range(rng, 34, 56), freq: 0.00042, phase: range(rng, 0, 6.28) },
    { amp: range(rng, 15, 28), freq: 0.00110, phase: range(rng, 0, 6.28) },
  ];

  // Ring offsets are pre-rolled per ring index so a ring never sits inside a
  // wall: each offset is small relative to the gap at that point.
  const ringOffset = new Map();
  function ringOffsetAt(index) {
    if (!ringOffset.has(index)) {
      ringOffset.set(index, range(rng, -62, 62));
    }
    return ringOffset.get(index);
  }

  const world = {
    seed,

    legAt(x) {
      return Math.max(0, Math.floor(x / CONFIG.legLength));
    },

    // The leg's runway strips sit at its start and end.
    isRunway(x) {
      const inLeg = x % CONFIG.legLength;
      return inLeg < CONFIG.runwayLength || inLeg > CONFIG.legLength - CONFIG.runwayLength;
    },

    runwayFloorY(x) {
      // The strip is flat: the gap centre frozen at the leg boundary.
      const legStart = Math.floor(x / CONFIG.legLength) * CONFIG.legLength;
      return this.gapCenter(legStart) + this.gapHalf(legStart);
    },

    gapCenter(x) {
      let c = CONFIG.height * 0.48;
      for (const l of layers) c += l.amp * Math.sin(x * l.freq + l.phase);
      return Math.max(230, Math.min(490, c));
    },

    gapHalf(x) {
      const leg = this.legAt(x);
      const base = Math.max(
        CONFIG.gapHalfMin,
        CONFIG.gapHalfStart - leg * CONFIG.gapHalfPerLeg,
      );
      // Gentle local breathing so the walls never feel machined.
      return base + 13 * Math.sin(x * 0.0009 + 1.7);
    },

    wallTop(x) {
      return this.gapCenter(x) - this.gapHalf(x);
    },

    wallBottom(x) {
      return this.gapCenter(x) + this.gapHalf(x);
    },

    // Rings march down the course, one every ringSpacing px, starting a
    // little after each leg's runway so take-off is never inside a ring.
    ringIndexAt(x) {
      return Math.floor((x - 900) / CONFIG.ringSpacing);
    },

    ringAt(index) {
      const x = 900 + index * CONFIG.ringSpacing + CONFIG.ringSpacing / 2;
      const y = this.gapCenter(x) + ringOffsetAt(index);
      return { x, y, radius: CONFIG.ringRadius, index };
    },

    ringCountUpTo(x) {
      return Math.max(0, this.ringIndexAt(x) + 1);
    },

    // Deterministic decor: cacti and boulders on the rims, one per 260 px
    // segment, hashed from (seed, segment) so nothing needs storing.
    // Cacti grow ONLY from the canyon floor: a cactus on the ceiling
    // reads upside-down (it hangs like a stalactite), so ceiling
    // segments get boulders instead.
    decorAt(segment) {
      const h = segmentHash(seed, segment);
      if (h < 0.45) return null;
      const h2 = segmentHash(seed, segment + 7919);
      const kind = h2 < 0.5 ? 'cactus' : 'boulder';
      return {
        kind,
        x: segment * 260 + 30 + segmentHash(seed, segment + 31) * 200,
        side: kind === 'cactus' ? 'bottom' : (segmentHash(seed, segment + 57) < 0.5 ? 'top' : 'bottom'),
        scale: 0.7 + segmentHash(seed, segment + 91) * 0.8,
      };
    },
  };
  return world;
}
