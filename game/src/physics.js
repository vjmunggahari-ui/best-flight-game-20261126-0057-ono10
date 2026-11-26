// Canyon Run — the flight model. Arcade, not simulation: throttle sets a
// target speed, pitch sets climb, and the wing only holds you while you are
// fast. Fixed 60 Hz steps keep it deterministic.

import { CONFIG, targetSpeed, speedFactor } from './config.js';

export function createPlane() {
  return {
    x: 0, // distance flown, px (world space)
    y: CONFIG.height * 0.48, // screen-space altitude (smaller = higher)
    vy: 0,
    speed: 0,
    throttle: 0.55,
    pitch: 0, // -1 (full climb) .. 1 (full dive)
    boost: 1, // 0..1 meter
    boosting: false,
    lives: CONFIG.lives,
    shield: 0, // seconds of post-respawn invulnerability
    onGround: true, // starts parked on the runway
    grounded: true,
    crashed: false,
  };
}

// One fixed step. Returns events the main loop turns into juice + score.
export function stepPlane(plane, input, world, dt) {
  const events = { hitWall: false, tookOff: false, landed: false };

  // Throttle: Up/Right raises it, Down/Left lowers it. Mouse users get a
  // steady cruise throttle and steer with the pointer instead.
  if (input.throttleUp) plane.throttle = Math.min(1, plane.throttle + dt * 0.9);
  if (input.throttleDown) plane.throttle = Math.max(0.15, plane.throttle - dt * 0.9);

  plane.boosting = input.boost && plane.boost > 0.05 && !plane.onGround;
  if (plane.boosting) {
    plane.boost = Math.max(0, plane.boost - CONFIG.boostDrain * dt);
  } else {
    plane.boost = Math.min(1, plane.boost + CONFIG.boostRegen * dt);
  }

  // Pitch: keyboard sets it directly; the pointer steers toward its height.
  if (input.pointerActive) {
    const want = (input.pointerY - plane.y) / 120;
    plane.pitch = Math.max(-1, Math.min(1, want));
  } else if (input.up || input.down) {
    plane.pitch = input.up ? -1 : 1;
  } else {
    plane.pitch *= Math.pow(0.02, dt); // ease back to level
  }

  // Speed chases its target; boost multiplies the target.
  let target = targetSpeed(plane.throttle);
  if (plane.boosting) target *= CONFIG.boostMultiplier;
  const accel = plane.speed < target ? CONFIG.throttleAccel : CONFIG.throttleAccel * 1.6;
  plane.speed += Math.max(-accel * dt, Math.min(accel * dt, target - plane.speed));
  plane.speed -= plane.speed * CONFIG.drag * dt;
  plane.speed = Math.max(0, plane.speed);

  const lift = speedFactor(plane.speed);
  if (plane.onGround) {
    // Take-off roll: the strip holds you until the wing bites.
    plane.y = world.runwayFloorY(plane.x) - 14;
    plane.vy = 0;
    if (plane.speed > CONFIG.speedForLift && plane.pitch < -0.15) {
      plane.onGround = false;
      plane.grounded = false;
      events.tookOff = true;
    }
  } else {
    // Climb from pitch and lift, sink from gravity when slow. Pitch -1 is
    // full climb (vy negative = up the screen); at cruise speed the wing
    // holds level flight with no input, and only slow flight sinks.
    const climb = plane.pitch * CONFIG.climbRate * (0.35 + 0.65 * lift);
    const sink = Math.max(0, 0.55 - lift) * CONFIG.sinkRate * 2;
    const wantVy = climb + sink;
    plane.vy += (wantVy - plane.vy) * Math.min(1, dt * 6);
    plane.y += plane.vy * dt;
  }

  plane.x += plane.speed * dt;
  if (plane.shield > 0) plane.shield -= dt;

  // Walls: the canyon is the threat. Shielded flight forgives a scrape.
  if (!plane.onGround && plane.shield <= 0) {
    const top = world.wallTop(plane.x) + CONFIG.planeRadius * 0.7;
    const bottom = world.wallBottom(plane.x) - CONFIG.planeRadius * 0.7;
    if (plane.y < top || plane.y > bottom) {
      events.hitWall = true;
    }
  }

  // Landing: gentle touchdown inside a strip banks the leg bonus.
  if (!plane.onGround && world.isRunway(plane.x) && plane.x > CONFIG.runwayLength) {
    const floor = world.runwayFloorY(plane.x);
    if (plane.y >= floor - 30 && Math.abs(plane.vy) < 130 && plane.speed < 430) {
      plane.onGround = true;
      plane.grounded = true;
      plane.y = floor - 14;
      plane.vy = 0;
      events.landed = true;
    }
  }

  return events;
}

export function planeReadouts(plane, world) {
  const floor = world.wallBottom(plane.x);
  const altitudeFt = Math.max(0, Math.round((floor - plane.y) * CONFIG.pxToFeet));
  const speedKt = Math.round(plane.speed * CONFIG.pxToKnots);
  const heading = Math.round(90 + -plane.pitch * 9);
  return { altitudeFt, speedKt, heading };
}
