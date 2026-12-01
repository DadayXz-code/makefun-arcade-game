// Keyboard and mouse input for STARFORGE SALVAGE. The shell polls this
// once a frame; keys are edge-triggered for actions (start, pause, mute)
// and level-triggered for steering. Mouse steering wins while the pointer
// has moved recently, then the keyboard takes over again.
export function createInput(canvas) {
  const input = {
    left: false,
    right: false,
    mouseX: null,
    mouseFreshUntil: 0,
    pressed: new Set(),
    clicked: false,
  };

  const downKeys = new Set();

  function keyName(event) {
    const k = event.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') return 'left';
    if (k === 'ArrowRight' || k === 'd' || k === 'D') return 'right';
    if (k === 'Enter' || k === ' ') return 'confirm';
    if (k === 'p' || k === 'P' || k === 'Escape') return 'pause';
    if (k === 'm' || k === 'M') return 'mute';
    return null;
  }

  window.addEventListener('keydown', (event) => {
    const name = keyName(event);
    if (name === null) return;
    if (name === 'left' || name === 'right') {
      event.preventDefault();
      downKeys.add(name);
      input.left = downKeys.has('left');
      input.right = downKeys.has('right');
    } else if (name === 'confirm') {
      event.preventDefault();
      if (!event.repeat) input.pressed.add(name);
    } else if (!event.repeat) {
      input.pressed.add(name);
    }
  });
  window.addEventListener('keyup', (event) => {
    const name = keyName(event);
    if (name === 'left' || name === 'right') {
      downKeys.delete(name);
      input.left = downKeys.has('left');
      input.right = downKeys.has('right');
    }
  });
  window.addEventListener('blur', () => {
    downKeys.clear();
    input.left = false;
    input.right = false;
  });

  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    const scale = canvas.width / rect.width;
    input.mouseX = (event.clientX - rect.left) * scale;
    input.mouseFreshUntil = performance.now() + 2500;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const scale = canvas.width / rect.width;
    input.mouseX = (event.clientX - rect.left) * scale;
    input.mouseFreshUntil = performance.now() + 2500;
    input.clicked = true;
  });

  /** The steering the world should use this frame (mouse or keyboard). */
  input.steer = function steer() {
    const mouse = performance.now() < input.mouseFreshUntil ? input.mouseX : null;
    return { left: input.left, right: input.right, mouseX: mouse };
  };

  /** True once for each press of `name` since the last poll. */
  input.takePress = function takePress(name) {
    if (input.pressed.has(name)) {
      input.pressed.delete(name);
      return true;
    }
    return false;
  };

  input.takeClick = function takeClick() {
    if (input.clicked) {
      input.clicked = false;
      return true;
    }
    return false;
  };

  input.clearActions = function clearActions() {
    input.pressed.clear();
    input.clicked = false;
  };

  return input;
}
