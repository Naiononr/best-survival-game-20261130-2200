// Keyboard and mouse for Embervale. The input object is plain data the
// player module reads each step; the main loop turns DOM events into it.
export function createInput(canvas) {
  const input = {
    up: false,
    down: false,
    left: false,
    right: false,
    sprint: false,
    swing: false, // set on mousedown / Space, consumed by the player step
    mouseX: 0,
    mouseY: 0,
    mouseWorld: { x: 0, y: 0 },
    clicked: false, // a fresh mouse click this frame (for buttons)
    clickX: 0,
    clickY: 0,
    keys: new Set(), // currently held
    justPressed: new Set(), // edge: set on keydown, read by pressed(), cleared each frame
  };

  const KEYMAP = {
    KeyW: 'up',
    ArrowUp: 'up',
    KeyS: 'down',
    ArrowDown: 'down',
    KeyA: 'left',
    ArrowLeft: 'left',
    KeyD: 'right',
    ArrowRight: 'right',
    ShiftLeft: 'sprint',
    ShiftRight: 'sprint',
  };

  window.addEventListener('keydown', (e) => {
    if (KEYMAP[e.code]) {
      input[KEYMAP[e.code]] = true;
      e.preventDefault();
    }
    if (e.code === 'Space') {
      input.swing = true;
      e.preventDefault();
    }
    input.keys.add(e.code);
    input.justPressed.add(e.code);
  });
  window.addEventListener('keyup', (e) => {
    if (KEYMAP[e.code]) input[KEYMAP[e.code]] = false;
    input.keys.delete(e.code);
  });
  window.addEventListener('blur', () => {
    input.up = false;
    input.down = false;
    input.left = false;
    input.right = false;
    input.sprint = false;
    input.keys.clear();
    input.justPressed.clear();
  });

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - rect.left;
    input.mouseY = e.clientY - rect.top;
  });
  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - rect.left;
    input.mouseY = e.clientY - rect.top;
    if (e.button === 0) {
      input.swing = true;
      input.clicked = true;
      input.clickX = input.mouseX;
      input.clickY = input.mouseY;
    }
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return input;
}

/** True once when a key was pressed since the last frame; clears it. */
export function pressed(input, code) {
  if (input.justPressed.has(code)) {
    input.justPressed.delete(code);
    return true;
  }
  return false;
}

/** Drop every unclaimed key edge. The loop calls this once per frame, after the step. */
export function endFrame(input) {
  input.justPressed.clear();
}
