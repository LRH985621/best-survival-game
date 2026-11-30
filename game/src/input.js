// Emberfall Vale — keyboard and mouse, in world coordinates.
//
// This module only remembers what is held down and where the pointer is.
// It never decides what a press means: main.js reads the state once per
// frame and turns screen coordinates into world coordinates through the
// camera.

// The four movement directions, each with the keys that drive it.
const DIRECTIONS = [
  ['up', 'KeyW', 'ArrowUp'],
  ['down', 'KeyS', 'ArrowDown'],
  ['left', 'KeyA', 'ArrowLeft'],
  ['right', 'KeyD', 'ArrowRight'],
];

// Look up which direction a key code belongs to, if any.
function directionOf(code) {
  for (const [dir, ...codes] of DIRECTIONS) {
    if (codes.includes(code)) return dir;
  }
  return null;
}

export function createInput() {
  const state = {
    mouseDown: false,
    // Pointer in canvas (screen) coordinates.
    mouseX: 0,
    mouseY: 0,
    // Pointer in world coordinates, refreshed by main.js each frame.
    worldX: 0,
    worldY: 0,
    // One-shot presses, eaten by main.js once per frame.
    pressed: new Set(),
  };
  for (const [dir] of DIRECTIONS) state[dir] = false;
  return state;
}

export function attachInput(input, canvas) {
  function onKeyDown(e) {
    const dir = directionOf(e.code);
    if (dir) {
      input[dir] = true;
      e.preventDefault();
    }
    // Remember one-shot keys so main.js can react once per press.
    if (!e.repeat) input.pressed.add(e.code);
    if (e.code === 'Space') e.preventDefault();
  }

  function onKeyUp(e) {
    const dir = directionOf(e.code);
    if (dir) input[dir] = false;
  }

  function onBlur() {
    for (const [dir] of DIRECTIONS) input[dir] = false;
    input.mouseDown = false;
  }

  function onMouseMove(e) {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - rect.left) * canvas.width) / rect.width;
    input.mouseY = ((e.clientY - rect.top) * canvas.height) / rect.height;
  }

  function onMouseDown(e) {
    if (e.button === 0) input.mouseDown = true;
  }

  function onMouseUp(e) {
    if (e.button === 0) input.mouseDown = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

// Was this key pressed since the last frame? Eats the press.
export function wasPressed(input, code) {
  if (!input.pressed.has(code)) return false;
  input.pressed.delete(code);
  return true;
}

// Throw away any one-shot presses left over at the end of a frame.
export function endFrame(input) {
  input.pressed.clear();
}
