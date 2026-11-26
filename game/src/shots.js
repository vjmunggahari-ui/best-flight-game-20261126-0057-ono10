// Canyon Run — deterministic screenshot scenes. A ?shot= URL renders one
// exact moment of the game (title, mid-flight, ring pass, landing) with a
// fixed ?seed=, so screenshots are real renders of the game's own code and
// reproducible. The main loop fast-forwards a fixed number of steps at load,
// then freezes the simulation so the frame is stable.

import { CONFIG } from './config.js';

export function parseQuery() {
  const q = new URLSearchParams(window.location.search);
  return {
    shot: q.get('shot') || null,
    seed: Number.parseInt(q.get('seed') || '7', 10) || 7,
  };
}

// Set up the scene, then return how the loop should fast-forward before
// freezing: { kind: 'plane' } steps the flight model, { kind: 'particles' }
// pre-ages a burst in place, { kind: 'none' } is already settled.
// Start/end are already settled; play gets 45 steps (0.75 s) of flight;
// ring gets 45 steps of particle spread with the plane held in the ring.
export function applyShot(G, shot) {
  const { plane, world } = G;

  if (shot === 'start') {
    G.state = 'start';
    plane.x = 120;
    plane.y = world.runwayFloorY(plane.x) - 14;
    plane.speed = 0;
    plane.throttle = 0.4;
    plane.onGround = true;
    G.score = 0;
    G.rings = 0;
    G.nextRing = 0;
    return { kind: 'none', steps: 0 };
  }

  if (shot === 'play') {
    G.state = 'playing';
    // Mid-leg-1, cruise speed, two rings ahead in frame.
    const ring = world.ringAt(3);
    plane.x = ring.x - 400;
    plane.y = world.gapCenter(plane.x) - 20;
    plane.speed = 430;
    plane.throttle = 0.72;
    plane.pitch = -0.12;
    plane.onGround = false;
    G.score = 120;
    G.rings = 3;
    G.combo = 2;
    G.nextRing = 3;
    return { kind: 'plane', steps: 45 };
  }

  if (shot === 'ring') {
    G.state = 'playing';
    const ring = world.ringAt(4);
    plane.x = ring.x - 6;
    plane.y = ring.y;
    plane.speed = 470;
    plane.throttle = 0.8;
    plane.pitch = -0.6; // hard climb through the ring: a visible nose-up pose
    plane.boosting = true; // boost flame + contrails in the frame
    plane.boost = 0.8;
    plane.onGround = false;
    G.score = 240;
    G.rings = 4;
    G.combo = 3;
    G.nextRing = 4; // this ring stays drawn: the plane sits inside its glow
    G.messages.push({ text: 'RING  +30  ×3', color: '#ffd23e', at: (G.now ?? 1) - 0.3 });
    G.particles.burst(ring.x, ring.y, '#ffd23e', 34, 300, 0.9, 4);
    G.particles.burst(ring.x, ring.y, '#ffffff', 16, 200, 0.6, 3);
    return { kind: 'particles', steps: 45 };
  }

  if (shot === 'end') {
    G.state = 'over';
    G.landed = true;
    const stripX = CONFIG.legLength - 320;
    plane.x = stripX;
    plane.y = world.runwayFloorY(stripX) - 14;
    plane.speed = 0;
    plane.throttle = 0.2;
    plane.onGround = true;
    G.score = 580;
    G.rings = 14;
    G.combo = 0;
    G.nextRing = 15;
    G.best = 580;
    G.newBest = true;
    return { kind: 'none', steps: 0 };
  }

  return { kind: 'none', steps: 0 };
}
