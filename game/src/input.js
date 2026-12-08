// input.js — keyboard and mouse, kept in one place so the game loop only
// ever asks "what is the player doing right now?".

export function makeInput(canvas) {
  const input = {
    keys: new Set(),
    // Codes pressed since the last frame was consumed: a quick tap that
    // starts and ends between two frames still counts.
    pressedCodes: new Set(),
    mouse: { x: 0, y: 0, down: false, clicked: false, clickX: 0, clickY: 0 },
    moveTarget: null, // {x, y} set by a click on the pitch
    shootAimY: null,
  };

  const codeOf = (e) => e.code;

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat && !input.keys.has(e.code)) input.pressedCodes.add(codeOf(e));
    input.keys.add(codeOf(e));
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(codeOf(e));
  });
  window.addEventListener('blur', () => input.keys.clear());

  const toCanvas = (e) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  canvas.addEventListener('mousemove', (e) => {
    const p = toCanvas(e);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = toCanvas(e);
    input.mouse.down = true;
    input.mouse.clicked = true;
    input.mouse.clickX = p.x;
    input.mouse.clickY = p.y;
  });
  window.addEventListener('mouseup', () => {
    input.mouse.down = false;
  });

  return input;
}

/** The movement vector from WASD or the arrow keys, normalised. */
export function moveVector(input) {
  let x = 0;
  let y = 0;
  if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) x -= 1;
  if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) x += 1;
  if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) y -= 1;
  if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) y += 1;
  const len = Math.hypot(x, y);
  if (len === 0) return { x: 0, y: 0 };
  return { x: x / len, y: y / len };
}

export function isSprinting(input) {
  return input.keys.has('ShiftLeft') || input.keys.has('ShiftRight');
}

/** True once for the frame the key was pressed (edge-triggered by the loop). */
export function pressed(input, code) {
  return input.keys.has(code);
}

/** Consume the edge-triggered presses recorded since the last frame. */
export function consumePressed(input) {
  const out = input.pressedCodes;
  input.pressedCodes = new Set();
  return out;
}

export function consumeClick(input) {
  if (!input.mouse.clicked) return null;
  input.mouse.clicked = false;
  return { x: input.mouse.clickX, y: input.mouse.clickY };
}
