// Canyon Run — one input manager for keyboard and mouse/pointer. The raw
// events become semantic actions (climb, dive, throttle, boost, pause) so the
// flight model never touches a DOM event.

export function createInput(canvas, hooks) {
  const input = {
    up: false,
    down: false,
    throttleUp: false,
    throttleDown: false,
    boost: false,
    pointerActive: false,
    pointerY: 0,
  };

  const gameKeys = new Set([
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ',
    'w', 'a', 's', 'd', 'W', 'A', 'S', 'D',
  ]);

  function keyDown(e) {
    if (gameKeys.has(e.key)) e.preventDefault();
    switch (e.key) {
      case 'ArrowUp': case 'w': case 'W': input.up = true; break;
      case 'ArrowDown': case 's': case 'S': input.down = true; break;
      case 'ArrowRight': case 'd': case 'D': input.throttleUp = true; break;
      case 'ArrowLeft': case 'a': case 'A': input.throttleDown = true; break;
      case ' ': input.boost = true; hooks.onAction(); break;
      case 'Enter': hooks.onAction(); break;
      case 'p': case 'P': hooks.onPause(); break;
      case 'm': case 'M': hooks.onMute(); break;
      case 'r': case 'R': hooks.onRestart(); break;
    }
  }

  function keyUp(e) {
    switch (e.key) {
      case 'ArrowUp': case 'w': case 'W': input.up = false; break;
      case 'ArrowDown': case 's': case 'S': input.down = false; break;
      case 'ArrowRight': case 'd': case 'D': input.throttleUp = false; break;
      case 'ArrowLeft': case 'a': case 'A': input.throttleDown = false; break;
      case ' ': input.boost = false; break;
    }
  }

  function pointerPos(e) {
    const rect = canvas.getBoundingClientRect();
    const scale = canvas.height / rect.height;
    return (e.clientY - rect.top) * scale;
  }

  function pointerDown(e) {
    e.preventDefault();
    input.pointerActive = true;
    input.pointerY = pointerPos(e);
    hooks.onAction();
    if (e.pointerId !== undefined) {
      try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* no-op */ }
    }
  }

  function pointerMove(e) {
    if (!input.pointerActive) return;
    input.pointerY = pointerPos(e);
  }

  function pointerUp() {
    input.pointerActive = false;
    input.boost = false;
  }

  // Hold the pointer to boost: press-and-hold on the right side of the
  // screen is the mouse equivalent of holding Space.
  function pointerHold(e) {
    const rect = canvas.getBoundingClientRect();
    if (e.clientX - rect.left > rect.width * 0.6) input.boost = true;
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  canvas.addEventListener('pointerdown', (e) => { pointerDown(e); pointerHold(e); });
  canvas.addEventListener('pointermove', pointerMove);
  canvas.addEventListener('pointerup', pointerUp);
  canvas.addEventListener('pointercancel', pointerUp);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return input;
}
