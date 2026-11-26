// Canyon Run — the HUD and the screens. Instruments are drawn lit (warm
// phosphor on dark panels): altitude, speed and heading on the top bar, an
// artificial horizon, a compass tape, and the boost meter. Screens are the
// title, pause and game-over panels.

import { CONFIG } from './config.js';
import { planeReadouts } from './physics.js';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = CONFIG.hudPanel;
  ctx.strokeStyle = 'rgba(125, 255, 176, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function readout(ctx, x, y, label, value, unit, color) {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(200, 220, 200, 0.65)';
  ctx.font = '600 11px ui-monospace, Menlo, monospace';
  ctx.fillText(label, x, y);
  ctx.fillStyle = color;
  ctx.font = '700 24px ui-monospace, Menlo, monospace';
  ctx.shadowColor = color;
  ctx.shadowBlur = 8;
  ctx.fillText(value, x, y + 26);
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(200, 220, 200, 0.65)';
  ctx.font = '600 11px ui-monospace, Menlo, monospace';
  ctx.fillText(unit, x + ctx.measureText(value).width + 6, y + 26);
}

export function drawHUD(ctx, G) {
  const { plane, world } = G;
  const { altitudeFt, speedKt, heading } = planeReadouts(plane, world);

  // Top bar.
  panel(ctx, 12, 10, CONFIG.width - 24, 58);
  readout(ctx, 30, 28, 'ALTITUDE', String(altitudeFt).padStart(4, '0'), 'FT', CONFIG.hudLit);
  readout(ctx, 190, 28, 'AIRSPEED', String(speedKt).padStart(3, '0'), 'KT', CONFIG.hudLit);
  readout(ctx, 350, 28, 'HEADING', String(heading).padStart(3, '0'), '°', CONFIG.hudAmber);

  // Throttle + boost gauges.
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(200, 220, 200, 0.65)';
  ctx.font = '600 11px ui-monospace, Menlo, monospace';
  ctx.fillText('THR', 500, 28);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(500, 36, 120, 8);
  ctx.fillStyle = CONFIG.hudAmber;
  ctx.fillRect(500, 36, 120 * plane.throttle, 8);
  ctx.fillStyle = 'rgba(200, 220, 200, 0.65)';
  ctx.fillText('BOOST', 500, 60);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(560, 52, 60, 8);
  ctx.fillStyle = plane.boosting ? '#7dd3ff' : CONFIG.hudLit;
  ctx.fillRect(560, 52, 60 * plane.boost, 8);

  // Score, rings, lives — right side.
  ctx.textAlign = 'right';
  ctx.fillStyle = CONFIG.hudLit;
  ctx.font = '700 26px ui-monospace, Menlo, monospace';
  ctx.shadowColor = CONFIG.hudLit;
  ctx.shadowBlur = 8;
  ctx.fillText(String(G.score).padStart(6, '0'), CONFIG.width - 30, 42);
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(200, 220, 200, 0.65)';
  ctx.font = '600 11px ui-monospace, Menlo, monospace';
  ctx.fillText(`RINGS ${G.rings}   BEST ${G.best}`, CONFIG.width - 30, 60);
  // Lives as little plane chevrons.
  for (let i = 0; i < plane.lives; i++) {
    const lx = CONFIG.width - 220 - i * 26;
    ctx.fillStyle = CONFIG.hudAmber;
    ctx.beginPath();
    ctx.moveTo(lx, 26);
    ctx.lineTo(lx + 16, 32);
    ctx.lineTo(lx, 38);
    ctx.lineTo(lx + 5, 32);
    ctx.closePath();
    ctx.fill();
  }

  drawHorizon(ctx, G);
  drawCompass(ctx, heading);
  drawMessages(ctx, G);
}

function drawHorizon(ctx, G) {
  const cx = 86, cy = CONFIG.height - 86, r = 56;
  const pitch = -G.plane.pitch; // climb = horizon drops
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(G.shakeRoll * 0.5);
  // Sky / ground split, shifted by pitch.
  const dy = pitch * 34;
  ctx.fillStyle = '#2f6db3';
  ctx.fillRect(-r, -r + dy, r * 2, r + -dy + r);
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(-r, dy, r * 2, r * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r, dy);
  ctx.lineTo(r, dy);
  ctx.stroke();
  // Pitch ladder.
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1;
  for (const off of [-22, 22]) {
    ctx.beginPath();
    ctx.moveTo(-14, dy + off);
    ctx.lineTo(14, dy + off);
    ctx.stroke();
  }
  ctx.restore();
  // Fixed aircraft symbol + bezel.
  ctx.strokeStyle = CONFIG.hudAmber;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 16, cy); ctx.lineTo(cx + 16, cy);
  ctx.moveTo(cx, cy - 4); ctx.lineTo(cx, cy + 4);
  ctx.stroke();
  ctx.fillStyle = 'rgba(200, 220, 200, 0.65)';
  ctx.font = '600 11px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('ATTITUDE', cx, cy + r + 16);
}

function drawCompass(ctx, heading) {
  const cx = CONFIG.width / 2, cy = CONFIG.height - 34;
  const w = 340;
  ctx.fillStyle = CONFIG.hudPanel;
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, cy - 20, w, 40, 8);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, cy - 20, w, 40, 8);
  ctx.clip();
  // Tape: every 10 degrees a tick, every 30 a label, centred on heading.
  for (let d = heading - 60; d <= heading + 60; d += 5) {
    const x = cx + (d - heading) * 3.2;
    const major = ((d % 30) + 360) % 30 === 0;
    ctx.strokeStyle = major ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x, cy + 12);
    ctx.lineTo(x, cy + (major ? -2 : 5));
    ctx.stroke();
    if (major) {
      ctx.fillStyle = 'rgba(220, 235, 220, 0.85)';
      ctx.font = '600 11px ui-monospace, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(String(((d % 360) + 360) % 360).padStart(3, '0'), x, cy - 6);
    }
  }
  ctx.restore();
  // Centre caret.
  ctx.fillStyle = CONFIG.hudAmber;
  ctx.beginPath();
  ctx.moveTo(cx, cy + 16);
  ctx.lineTo(cx - 6, cy + 6);
  ctx.lineTo(cx + 6, cy + 6);
  ctx.closePath();
  ctx.fill();
}

// UI clock: frozen in ?shot= mode so messages and prompts are stable,
// live otherwise.
function nowSeconds(G) {
  return G.now !== undefined ? G.now : performance.now() / 1000;
}

function drawMessages(ctx, G) {
  const now = nowSeconds(G);
  ctx.textAlign = 'center';
  G.messages.forEach((m, i) => {
    const age = now - m.at;
    if (age > 1.4) return;
    const a = age < 0.15 ? age / 0.15 : 1 - Math.max(0, (age - 0.9) / 0.5);
    ctx.globalAlpha = Math.max(0, Math.min(1, a));
    ctx.fillStyle = m.color;
    ctx.font = '800 30px Arial, sans-serif';
    ctx.shadowColor = m.color;
    ctx.shadowBlur = 14;
    ctx.fillText(m.text, CONFIG.width / 2, 150 + i * 36 - age * 12);
    ctx.shadowBlur = 0;
  });
  ctx.globalAlpha = 1;
  // Low-speed stall warning.
  if (G.state === 'playing' && G.plane.speed < 210 && !G.plane.onGround) {
    const blink = Math.sin(now * 9) > 0;
    if (blink) {
      ctx.fillStyle = CONFIG.hudRed;
      ctx.font = '800 22px Arial, sans-serif';
      ctx.fillText('STALL — THROTTLE UP', CONFIG.width / 2, 110);
    }
  }
}

export function drawTitle(ctx, G) {
  ctx.fillStyle = 'rgba(6, 10, 22, 0.45)';
  ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd9a0';
  ctx.font = '900 84px Arial, sans-serif';
  ctx.shadowColor = '#ff9d00';
  ctx.shadowBlur = 26;
  ctx.fillText('CANYON RUN', CONFIG.width / 2, 240);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#f4ead8';
  ctx.font = '600 24px Arial, sans-serif';
  ctx.fillText('Thread the rings. Mind the walls. Land the strip.', CONFIG.width / 2, 286);
  ctx.font = '500 18px Arial, sans-serif';
  ctx.fillStyle = 'rgba(244, 234, 216, 0.85)';
  ctx.fillText('↑ / W climb    ↓ / S dive    → / D throttle up    ← / A throttle down', CONFIG.width / 2, 340);
  ctx.fillText('SPACE boost    Mouse: steer    P pause    M mute    R restart', CONFIG.width / 2, 368);
  ctx.fillStyle = CONFIG.hudAmber;
  ctx.font = '700 22px ui-monospace, Menlo, monospace';
  ctx.fillText(G.best > 0 ? `BEST  ${G.best}` : 'NO FLIGHTS YET — SET THE PACE', CONFIG.width / 2, 420);
  const blink = Math.sin(nowSeconds(G) * 1000 / 350) > -0.2;
  if (blink) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 26px Arial, sans-serif';
    // Low on the lower wall, clear of the plane parked on the strip.
    ctx.fillText('PRESS SPACE OR TAP TO TAKE OFF', CONFIG.width / 2, 600);
  }
}

export function drawGameOver(ctx, G) {
  ctx.fillStyle = 'rgba(6, 10, 22, 0.55)';
  ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff8d7a';
  ctx.font = '900 64px Arial, sans-serif';
  ctx.shadowColor = '#ff5d5d';
  ctx.shadowBlur = 22;
  ctx.fillText(G.landed ? 'LEG COMPLETE' : 'CRASHED OUT', CONFIG.width / 2, 250);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#f4ead8';
  ctx.font = '700 34px ui-monospace, Menlo, monospace';
  ctx.fillText(`SCORE  ${G.score}`, CONFIG.width / 2, 320);
  ctx.font = '600 20px ui-monospace, Menlo, monospace';
  ctx.fillText(`RINGS ${G.rings}    DISTANCE ${(G.plane.x / 1000).toFixed(1)} KM    BEST ${G.best}`, CONFIG.width / 2, 360);
  if (G.newBest) {
    ctx.fillStyle = CONFIG.hudAmber;
    ctx.font = '800 26px Arial, sans-serif';
    ctx.fillText('★ NEW BEST ★', CONFIG.width / 2, 410);
  }
  const blink = Math.sin(nowSeconds(G) * 1000 / 350) > -0.2;
  if (blink) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 24px Arial, sans-serif';
    // Low on the lower wall, clear of the plane parked on the strip.
    ctx.fillText('PRESS SPACE OR TAP TO FLY AGAIN', CONFIG.width / 2, 600);
  }
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(6, 10, 22, 0.55)';
  ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 56px Arial, sans-serif';
  ctx.fillText('PAUSED', CONFIG.width / 2, CONFIG.height / 2);
  ctx.font = '500 20px Arial, sans-serif';
  ctx.fillText('P to resume', CONFIG.width / 2, CONFIG.height / 2 + 44);
}
