// Canyon Run — the game loop and state machine. Fixed 60 Hz steps, three
// states (start / playing / over) plus pause, scoring, lives and respawn,
// and the deterministic ?shot= path for screenshots. Exposes a read-only
// window.__game handle so the game can be driven and checked by script.

import { CONFIG, speedFactor } from './config.js';
import { createWorld } from './world.js';
import { createPlane, stepPlane } from './physics.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createParticles, createShake, createHitStop } from './particles.js';
import { drawHUD, drawTitle, drawGameOver, drawPaused } from './hud.js';
import { drawScene } from './render.js';
import { parseQuery, applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = CONFIG.width * dpr;
  canvas.height = CONFIG.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const scale = Math.min(window.innerWidth / CONFIG.width, window.innerHeight / CONFIG.height);
  canvas.style.width = Math.floor(CONFIG.width * scale) + 'px';
  canvas.style.height = Math.floor(CONFIG.height * scale) + 'px';
}

const query = parseQuery();
const world = createWorld(query.seed);

const G = {
  world,
  plane: createPlane(),
  particles: createParticles(),
  shake: createShake(),
  hitStop: createHitStop(),
  audio: createAudio(),
  state: 'start',
  score: 0,
  rings: 0,
  combo: 0,
  nextRing: 0,
  best: 0,
  messages: [],
  flash: 0,
  landed: false,
  newBest: false,
  time: 0,
  now: undefined, // frozen UI clock in ?shot= mode; live otherwise
  frozen: false,
  shotMode: Boolean(query.shot),
  lastScoreX: 0,
  shakeRoll: 0,
};

try {
  G.best = Number.parseInt(window.localStorage.getItem(CONFIG.storageKey) || '0', 10) || 0;
} catch (_) { G.best = 0; }

function saveBest() {
  try { window.localStorage.setItem(CONFIG.storageKey, String(G.best)); } catch (_) { /* no-op */ }
}

function pushMessage(text, color) {
  const at = G.now !== undefined ? G.now - 0.3 : performance.now() / 1000;
  G.messages.push({ text, color, at });
  if (G.messages.length > 3) G.messages.shift();
}

function reset() {
  G.plane = createPlane();
  G.plane.x = 0;
  G.plane.y = world.runwayFloorY(0) - 14;
  G.plane.onGround = true;
  G.score = 0;
  G.rings = 0;
  G.combo = 0;
  G.nextRing = 0;
  G.messages = [];
  G.flash = 0;
  G.landed = false;
  G.newBest = false;
  G.lastScoreX = 0;
  G.state = 'start';
}

function startGame() {
  if (G.state === 'start' || G.state === 'over') {
    if (G.state === 'over') reset();
    G.state = 'playing';
    G.audio.ensure();
  }
}

function gameOver(landed) {
  G.state = 'over';
  G.landed = landed;
  if (G.score > G.best) {
    G.best = G.score;
    G.newBest = true;
    saveBest();
  }
}

function crash() {
  const p = G.plane;
  p.lives -= 1;
  G.flash = 0.5;
  G.shake.add(1);
  G.hitStop.freeze(0.12, 0.05);
  G.audio.crash();
  G.particles.burst(p.x, p.y, '#ff7a3c', 40, 320, 1.0, 4);
  G.particles.burst(p.x, p.y, '#3a3a3a', 20, 180, 1.2, 5);
  G.combo = 0;
  if (p.lives <= 0) {
    gameOver(false);
    return;
  }
  // Respawn at the last ring passed (or the leg start), shielded.
  const rx = G.nextRing > 0 ? world.ringAt(G.nextRing - 1).x : 0;
  p.x = Math.max(0, rx - 200);
  p.y = world.gapCenter(p.x);
  p.vy = 0;
  p.speed = 300;
  p.throttle = 0.6;
  p.shield = CONFIG.respawnShieldSeconds;
  p.onGround = false;
  pushMessage(`HULL HIT — ${p.lives} ${p.lives === 1 ? 'LIFE' : 'LIVES'} LEFT`, '#ff5d5d');
}

const STEP = 1 / 60;

function stepOnce(dt) {
  if (G.state !== 'playing') return;
  const p = G.plane;
  const events = stepPlane(p, G.input, world, dt);

  if (events.tookOff) {
    pushMessage('AIRBORNE — FLY THE CANYON', '#7dffb0');
    G.particles.burst(p.x - 40, p.y + 16, '#cbb59a', 14, 120, 0.7, 3);
  }
  if (events.landed) {
    const bonus = CONFIG.landingBonus + CONFIG.legBonus;
    G.score += bonus;
    pushMessage(`TOUCHDOWN  +${bonus}`, '#ffc857');
    G.audio.land();
    G.particles.burst(p.x, p.y + 14, '#cbb59a', 18, 140, 0.8, 3);
  }
  if (events.hitWall) {
    crash();
    return;
  }

  // Ran off the end of a strip without lifting: the wing takes over with
  // a real climb-out, or the rising canyon floor would squeeze the plane
  // into the wall before the player can react.
  if (p.onGround && !world.isRunway(p.x)) {
    p.onGround = false;
    p.vy = -160;
    p.pitch = -0.4;
  }

  // Rings: crossing the ring's x inside its circle scores, outside breaks
  // the combo. Only the next ring can score.
  const ring = world.ringAt(G.nextRing);
  if (p.x >= ring.x) {
    if (Math.abs(p.y - ring.y) <= ring.radius + 14) {
      G.combo = Math.min(G.combo + 1, CONFIG.comboCap);
      const pts = CONFIG.ringScore * G.combo;
      G.score += pts;
      G.rings += 1;
      pushMessage(`RING  +${pts}${G.combo > 1 ? `  ×${G.combo}` : ''}`, '#ffd23e');
      G.audio.ring(G.combo);
      G.particles.burst(ring.x, ring.y, '#ffd23e', 26, 260, 0.9, 4);
      G.particles.burst(ring.x, ring.y, '#ffffff', 10, 170, 0.6, 3);
      G.hitStop.freeze(0.05, 0.1);
      G.shake.add(0.12);
    } else {
      G.combo = 0;
    }
    G.nextRing += 1;
  }

  // Distance trickles the score up so a clean flight still pays.
  const flown = Math.floor(p.x / 100) - Math.floor(G.lastScoreX / 100);
  if (flown > 0) {
    G.score += flown;
    G.lastScoreX = p.x;
  }
}

const input = createInput(canvas, {
  onAction: () => {
    if (G.shotMode) return;
    G.audio.ensure();
    startGame();
  },
  onPause: () => {
    if (G.shotMode) return;
    if (G.state === 'playing') G.state = 'paused';
    else if (G.state === 'paused') G.state = 'playing';
  },
  onMute: () => {
    G.audio.ensure();
    G.audio.toggleMute();
  },
  onRestart: () => {
    if (G.shotMode) return;
    reset();
    startGame();
  },
});
G.input = input;

// Deterministic screenshot path: set the scene, fast-forward a fixed number
// of steps, then freeze the simulation so the frame is stable.
if (G.shotMode) {
  G.now = 1.0; // frozen UI clock: messages visible, prompts blinking on
  const setup = applyShot(G, query.shot);
  if (setup.kind === 'plane') {
    for (let i = 0; i < setup.steps; i++) stepOnce(STEP);
  } else if (setup.kind === 'particles') {
    for (let i = 0; i < setup.steps; i++) G.particles.update(STEP);
  }
  G.frozen = true;
}

fitCanvas();
window.addEventListener('resize', fitCanvas);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && G.state === 'playing') G.state = 'paused';
});

// Read-only debug handle for scripted play-testing.
window.__game = {
  get state() { return G.state; },
  get score() { return G.score; },
  get rings() { return G.rings; },
  get lives() { return G.plane.lives; },
  get x() { return Math.round(G.plane.x); },
  get y() { return Math.round(G.plane.y); },
  get speed() { return Math.round(G.plane.speed); },
  get combo() { return G.combo; },
  start: () => startGame(),
  reset: () => { reset(); startGame(); },
};

let last = performance.now();
let acc = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const realDt = Math.min((now - last) / 1000, 0.1);
  last = now;

  G.shake.update(realDt);
  G.shakeRoll = G.shake.offset().roll;
  if (G.flash > 0) G.flash = Math.max(0, G.flash - realDt * 2.2);

  if (!G.frozen) {
    G.time += realDt;
    const dt = realDt * G.hitStop.scale;
    if (G.state === 'playing') {
      acc += dt;
      // Stop stepping the moment the state changes (a crash ends the run):
      // without the state check, a long frame's backlog would keep stepping
      // a crashed plane and charge it for the same wall twice.
      while (acc >= STEP && G.state === 'playing') {
        stepOnce(STEP);
        acc -= STEP;
      }
    }
    G.particles.update(dt);
    G.audio.setThrottle(G.plane.throttle, speedFactor(G.plane.speed));
  }

  drawScene(ctx, G, G.time);
  if (G.state === 'playing' || G.state === 'paused') drawHUD(ctx, G);
  if (G.state === 'start') drawTitle(ctx, G);
  if (G.state === 'over') drawGameOver(ctx, G);
  if (G.state === 'paused') drawPaused(ctx);
}

requestAnimationFrame(frame);
