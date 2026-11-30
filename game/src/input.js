// Emberfall Vale — input: keyboard and mouse, in world coordinates.
// Holds the keys that are down and where the mouse is; main.js turns
// screen coordinates into world coordinates through the camera.

export function createInput() {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    mouseDown: false,
    mouseX: 0, // canvas (screen) coordinates
    mouseY: 0,
    worldX: 0, // world coordinates, refreshed by main.js each frame
    worldY: 0,
    // One-shot presses, eaten by main.js once per frame.
    pressed: new Set(),
  };
}

const KEYMAP = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
};

export function attachInput(input, canvas) {
  window.addEventListener('keydown', (e) => {
    const dir = KEYMAP[e.code];
    if (dir) {
      input[dir] = true;
      e.preventDefault();
    }
    // Record one-shot keys so main.js can react once per press.
    if (!e.repeat) input.pressed.add(e.code);
    if (e.code === 'Space') e.preventDefault();
  });
  window.addEventListener('keyup', (e) => {
    const dir = KEYMAP[e.code];
    if (dir) input[dir] = false;
  });
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = false;
    input.mouseDown = false;
  });

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - rect.left) * (canvas.width / rect.width);
    input.mouseY = (e.clientY - rect.top) * (canvas.height / rect.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) input.mouseDown = true;
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) input.mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

// Was this key pressed since the last frame? Eats the press.
export function wasPressed(input, code) {
  if (input.pressed.has(code)) {
    input.pressed.delete(code);
    return true;
  }
  return false;
}

// Throw away any one-shot presses left over at the end of a frame.
export function endFrame(input) {
  input.pressed.clear();
}
