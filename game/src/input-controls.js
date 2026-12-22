// Input: keyboard (WASD / arrows, Shift or Space to drift, E for item,
// P pause, R restart, M mute) plus the on-screen mouse pads from index.html.
// Held controls are level-triggered; one-shot actions are edge-triggered
// flags the main loop consumes each frame.

const KEY_BINDINGS = {
  ArrowUp: 'gas',
  KeyW: 'gas',
  ArrowDown: 'brake',
  KeyS: 'brake',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ShiftLeft: 'drift',
  ShiftRight: 'drift',
  Space: 'drift',
};

export function createInput(canvas) {
  const input = {
    gas: false,
    brake: false,
    left: false,
    right: false,
    drift: false,
    itemPressed: false,
    pausePressed: false,
    restartPressed: false,
    mutePressed: false,
    confirmPressed: false,
    pointer: null, // { x, y } in canvas coordinates, set on click
    anyInteraction: false,
  };

  function markInteraction() {
    input.anyInteraction = true;
  }

  window.addEventListener('keydown', (event) => {
    markInteraction();
    const held = KEY_BINDINGS[event.code];
    if (held) {
      input[held] = true;
      event.preventDefault();
      return;
    }
    if (event.repeat) return;
    if (event.code === 'KeyE' || event.code === 'Enter' || event.code === 'KeyF') {
      input.itemPressed = true;
      input.confirmPressed = true;
    }
    if (event.code === 'KeyP' || event.code === 'Escape') input.pausePressed = true;
    if (event.code === 'KeyR') input.restartPressed = true;
    if (event.code === 'KeyM') input.mutePressed = true;
  });

  window.addEventListener('keyup', (event) => {
    const held = KEY_BINDINGS[event.code];
    if (held) input[held] = false;
  });

  window.addEventListener('blur', () => {
    input.gas = false;
    input.brake = false;
    input.left = false;
    input.right = false;
    input.drift = false;
  });

  // Mouse pads: hold-to-drive buttons mirroring the keyboard.
  document.querySelectorAll('[data-hold]').forEach((button) => {
    const action = button.getAttribute('data-hold');
    const press = (event) => {
      event.preventDefault();
      markInteraction();
      input[action] = true;
      button.classList.add('held');
    };
    const release = () => {
      input[action] = false;
      button.classList.remove('held');
    };
    button.addEventListener('pointerdown', press);
    button.addEventListener('pointerup', release);
    button.addEventListener('pointerleave', release);
    button.addEventListener('pointercancel', release);
  });
  document.querySelectorAll('[data-press]').forEach((button) => {
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      markInteraction();
      if (button.getAttribute('data-press') === 'item') {
        input.itemPressed = true;
        input.confirmPressed = true;
      }
      button.classList.add('held');
      setTimeout(() => button.classList.remove('held'), 160);
    });
  });

  canvas.addEventListener('pointerdown', (event) => {
    markInteraction();
    const rect = canvas.getBoundingClientRect();
    input.pointer = {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
    input.confirmPressed = true;
  });

  return input;
}

// Called by the main loop after it has read the edge-triggered flags.
export function consumeOneShotInput(input) {
  input.itemPressed = false;
  input.pausePressed = false;
  input.restartPressed = false;
  input.mutePressed = false;
  input.confirmPressed = false;
  input.pointer = null;
}

export function steerAxis(input) {
  return (input.right ? 1 : 0) - (input.left ? 1 : 0);
}
