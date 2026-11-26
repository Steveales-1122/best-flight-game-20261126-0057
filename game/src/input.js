// SKYLINE RUN — keyboard and mouse input.
// Tracks held keys and one-shot presses; the game reads this, never the DOM
// events directly. Arrow keys / WASD fly, W/S (or Shift/Ctrl) work the
// throttle, C swaps chase/cockpit camera, R restarts, P pauses, M mutes.
const Input = (() => {
  const held = new Set();
  const pressed = new Set();
  let mouseDown = false;
  let mouseDX = 0;
  let mouseDY = 0;
  let anyControl = false; // true once the pilot has touched a flight control

  const FLIGHT_KEYS = new Set([
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
    'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight',
    'ControlLeft', 'ControlRight',
  ]);

  function onKeyDown(event) {
    if (event.repeat) return;
    held.add(event.code);
    pressed.add(event.code);
    if (FLIGHT_KEYS.has(event.code)) anyControl = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  }
  function onKeyUp(event) { held.delete(event.code); }
  function onMouseDown(event) { mouseDown = true; anyControl = true; }
  function onMouseUp() { mouseDown = false; }
  function onMouseMove(event) {
    if (!mouseDown) return;
    mouseDX += event.movementX || 0;
    mouseDY += event.movementY || 0;
  }
  function onBlur() { held.clear(); mouseDown = false; }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('blur', onBlur);

  return {
    isHeld(code) { return held.has(code); },
    // One-shot: true only on the frame the key went down.
    wasPressed(code) { return pressed.has(code); },
    pitchInput() {
      let v = 0;
      if (held.has('ArrowUp')) v += 1; // nose up
      if (held.has('ArrowDown')) v -= 1; // nose down
      return v;
    },
    rollInput() {
      let v = 0;
      if (held.has('ArrowLeft') || held.has('KeyA')) v += 1;
      if (held.has('ArrowRight') || held.has('KeyD')) v -= 1;
      return v;
    },
    throttleInput() {
      let v = 0;
      if (held.has('KeyW') || held.has('ShiftLeft') || held.has('ShiftRight')) v += 1;
      if (held.has('KeyS') || held.has('ControlLeft') || held.has('ControlRight')) v -= 1;
      return v;
    },
    consumeMouse() {
      const dx = mouseDX; const dy = mouseDY;
      mouseDX = 0; mouseDY = 0;
      return { dx, dy };
    },
    hasControl() { return anyControl; },
    markControl() { anyControl = true; },
    endFrame() { pressed.clear(); },
  };
})();
