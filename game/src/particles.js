// Canyon Run — juice: pooled particles, trauma-based screen shake and
// hit-stop. Feedback never touches the simulation: shake moves only the
// camera, hit-stop scales time, and every effect decays back to rest.

// --- Particles: one pre-allocated pool, no allocation in the hot loop. ---
export function createParticles(capacity = 240) {
  const pool = [];
  for (let i = 0; i < capacity; i++) {
    pool.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, color: '#fff', gravity: 0 });
  }
  let cursor = 0;

  return {
    spawn(x, y, opts) {
      const p = pool[cursor];
      cursor = (cursor + 1) % pool.length;
      p.active = true;
      p.x = x; p.y = y;
      p.vx = opts.vx; p.vy = opts.vy;
      p.life = p.maxLife = opts.life;
      p.size = opts.size;
      p.color = opts.color;
      p.gravity = opts.gravity ?? 0;
    },

    burst(x, y, color, count, speed, life = 0.7, size = 3) {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + Math.random() * 0.6;
        const v = speed * (0.4 + Math.random() * 0.8);
        this.spawn(x, y, {
          vx: Math.cos(a) * v, vy: Math.sin(a) * v,
          life: life * (0.6 + Math.random() * 0.7), size: size * (0.7 + Math.random() * 0.6),
          color, gravity: 140,
        });
      }
    },

    update(dt) {
      for (const p of pool) {
        if (!p.active) continue;
        p.life -= dt;
        if (p.life <= 0) { p.active = false; continue; }
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    },

    draw(ctx, camX) {
      for (const p of pool) {
        if (!p.active) continue;
        const a = Math.max(0, p.life / p.maxLife);
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        // Particles live in world space; the camera scrolls past them.
        ctx.arc(p.x - camX, p.y, p.size * (0.5 + a * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    },

    activeCount() {
      let n = 0;
      for (const p of pool) if (p.active) n++;
      return n;
    },
  };
}

// --- Screen shake: trauma^2, summed sines, decays in REAL time so it never
// freezes off-centre during a hit-stop. ---
export function createShake() {
  let trauma = 0;
  let t = 0;
  return {
    add(amount) {
      trauma = Math.min(1, trauma + amount);
    },
    update(realDt) {
      t += realDt * 30;
      if (trauma > 0) trauma = Math.max(0, trauma - 1.4 * realDt);
    },
    offset() {
      const s = trauma * trauma;
      if (s <= 0) return { x: 0, y: 0, roll: 0 };
      return {
        x: 12 * s * Math.sin(t * 1.7),
        y: 8 * s * Math.sin(t * 2.3),
        roll: 0.012 * s * Math.sin(t * 1.1),
      };
    },
    get trauma() { return trauma; },
  };
}

// --- Hit-stop: slow time briefly; only the newest freeze owns the restore,
// so overlapping hits can never leave time stuck slow. ---
export function createHitStop() {
  let scale = 1;
  let id = 0;
  let restoreAt = 0;
  return {
    freeze(durationSeconds, slow = 0.06) {
      const myId = ++id;
      scale = slow;
      restoreAt = performance.now() + durationSeconds * 1000;
      setTimeout(() => {
        if (myId === id && performance.now() >= restoreAt - 5) scale = 1;
      }, durationSeconds * 1000);
    },
    get scale() { return scale; },
  };
}
