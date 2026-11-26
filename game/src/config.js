// Canyon Run — tuning constants. One place for every number the game
// balances on, so the flight model, the canyon and the HUD agree.
export const CONFIG = {
  // Logical playfield. The canvas is fixed at this size and scaled to fit.
  width: 1280,
  height: 720,

  // The plane sits at this screen x; the world scrolls past it.
  planeScreenX: 360,
  planeRadius: 16,

  // Flight model (arcade, fixed timestep 60 Hz).
  // Speed is px/s forward; throttle 0..1 maps to a target speed.
  minSpeed: 140,
  maxSpeed: 620,
  throttleAccel: 300, // px/s^2 toward the target speed
  drag: 0.10, // extra speed bleed per second
  climbRate: 300, // px/s of vertical speed at full pitch and full speed
  sinkRate: 150, // px/s you sink when slow (stall feel)
  speedForLift: 240, // below this the wing barely holds you
  boostMultiplier: 1.25, // Space / click boost
  boostDrain: 0.35, // boost meter drained per second while boosting
  boostRegen: 0.12, // boost meter regained per second

  // Canyon. Gap half-height shrinks a little every leg.
  gapHalfStart: 175,
  gapHalfMin: 118,
  gapHalfPerLeg: 12,
  legLength: 6500, // px of canyon per leg
  runwayLength: 700, // px of flat strip at each leg start / end
  ringSpacing: 520, // px between rings
  ringRadius: 46,
  ringScore: 10,
  comboCap: 5,
  landingBonus: 150,
  legBonus: 50,

  lives: 3,
  respawnShieldSeconds: 2.5,

  // Presentation.
  skyTop: '#1b2340',
  skyMid: '#7a4a63',
  skyHorizon: '#e8955a',
  sunColor: '#ffd9a0',
  rockFar: '#6e3f3d',
  rockMid: '#8a4a33',
  rockNear: '#a85c38',
  rockRim: '#e8a06a',
  rockDark: '#5a2e26',
  ringColor: '#ffd23e',
  ringGlow: '#ff9d00',
  hudPanel: 'rgba(8, 14, 28, 0.72)',
  hudLit: '#7dffb0',
  hudAmber: '#ffc857',
  hudRed: '#ff5d5d',

  // Readouts: px/s -> knots, px -> feet.
  pxToKnots: 0.28,
  pxToFeet: 3.0,

  storageKey: 'canyon-run-best',
};

// Derived helpers, kept here so physics, HUD and render share one truth.
export function targetSpeed(throttle) {
  return CONFIG.minSpeed + throttle * (CONFIG.maxSpeed - CONFIG.minSpeed);
}

export function speedFactor(speed) {
  return Math.max(0, Math.min(1, speed / CONFIG.maxSpeed));
}
