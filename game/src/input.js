// Keyboard and pointer input. Held keys give a movement vector; one-shot presses (start,
// pause, eat, build, feed) are queued as flags and taken once by the loop, so a press
// between two frames is never lost and never counted twice. The mouse position is reported
// in field coordinates, matching the renderer's centred, scaled playfield.
import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_EAT_BERRY = 4;
export const ACTION_EAT_MEAT = 8;
export const ACTION_BUILD_FIRE = 16;
export const ACTION_BUILD_SPIKES = 32;
export const ACTION_FEED_FIRE = 64;
export const ACTION_SWING = 128;
export const ACTION_CANCEL = 256;
export const ACTION_MUTE = 512;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(canvas) {
  const keys = { up: false, down: false, left: false, right: false };
  let actions = 0;
  let mouse = { x: FIELD.width / 2, y: FIELD.height / 2, inside: false };
  let mouseDown = false;

  function toField(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    const ox = rect.left + (rect.width - FIELD.width * scale) / 2;
    const oy = rect.top + (rect.height - FIELD.height * scale) / 2;
    return { x: (clientX - ox) / scale, y: (clientY - oy) / scale };
  }

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) keys.up = true;
    else if (DOWN.has(event.code)) keys.down = true;
    else if (LEFT.has(event.code)) keys.left = true;
    else if (RIGHT.has(event.code)) keys.right = true;
    else if (CONFIRM.has(event.code)) { if (!event.repeat) actions |= ACTION_CONFIRM; }
    else if (PAUSE.has(event.code)) { if (!event.repeat) actions |= ACTION_PAUSE; }
    else if (event.code === 'KeyQ') { if (!event.repeat) actions |= ACTION_EAT_BERRY; }
    else if (event.code === 'KeyC') { if (!event.repeat) actions |= ACTION_EAT_MEAT; }
    else if (event.code === 'Digit1') { if (!event.repeat) actions |= ACTION_BUILD_FIRE; }
    else if (event.code === 'Digit2') { if (!event.repeat) actions |= ACTION_BUILD_SPIKES; }
    else if (event.code === 'KeyF') { if (!event.repeat) actions |= ACTION_FEED_FIRE; }
    else if (event.code === 'KeyM') { if (!event.repeat) actions |= ACTION_MUTE; }
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) keys.up = false;
    else if (DOWN.has(event.code)) keys.down = false;
    else if (LEFT.has(event.code)) keys.left = false;
    else if (RIGHT.has(event.code)) keys.right = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    keys.up = false; keys.down = false; keys.left = false; keys.right = false;
    mouseDown = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    mouse = { ...toField(event.clientX, event.clientY), inside: true };
  });
  canvas.addEventListener('pointerdown', (event) => {
    mouse = { ...toField(event.clientX, event.clientY), inside: true };
    mouseDown = true;
    if (event.button === 0) actions |= ACTION_SWING;
    else if (event.button === 2) actions |= ACTION_CANCEL;
    event.preventDefault();
  });
  canvas.addEventListener('pointerup', () => { mouseDown = false; });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    /** Normalised movement vector from the held keys. */
    move() {
      const x = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      const y = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const len = Math.sqrt(x * x + y * y);
      return { x: x / len, y: y / len };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    mousePosition() {
      return mouse;
    },
    isMouseDown() {
      return mouseDown;
    },
  };
}
