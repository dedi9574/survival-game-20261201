// Keyboard and mouse input for Wildroot. Keys are read every frame; one-shot actions
// (gather, swing, build, eat, confirm, pause) are consumed once by takeActions().
export const ACTION_NONE = 0;
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_GATHER = 4;
export const ACTION_SWING = 8;
export const ACTION_BUILD_FIRE = 16;
export const ACTION_BUILD_TRAP = 32;
export const ACTION_EAT = 64;

/** Create the input listener on the canvas. */
export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  let click = null;
  let mouse = { x: 0, y: 0 };

  function codeOf(event) {
    return event.code;
  }

  function onKeyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) pressed.add(codeOf(event));
    keys.add(codeOf(event));
  }

  function onKeyUp(event) {
    keys.delete(codeOf(event));
  }

  function onPointerDown(event) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / 1280, rect.height / 720);
    const ox = (rect.width - 1280 * scale) / 2;
    const oy = (rect.height - 720 * scale) / 2;
    mouse = { x: (event.clientX - rect.left - ox) / scale, y: (event.clientY - rect.top - oy) / scale };
    click = { ...mouse };
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);

  function down(...codes) {
    return codes.some((c) => keys.has(c));
  }

  return {
    /** Movement as a unit-ish vector {mx, my}, from WASD or the arrow keys. */
    direction() {
      let mx = 0;
      let my = 0;
      if (down('KeyA', 'ArrowLeft')) mx -= 1;
      if (down('KeyD', 'ArrowRight')) mx += 1;
      if (down('KeyW', 'ArrowUp')) my -= 1;
      if (down('KeyS', 'ArrowDown')) my += 1;
      return { mx, my };
    },
    /** One-shot actions pressed since the last call; each is consumed once. */
    takeActions() {
      let actions = ACTION_NONE;
      const take = (code, flag) => {
        if (pressed.has(code)) { actions |= flag; pressed.delete(code); }
      };
      take('Space', ACTION_CONFIRM | ACTION_SWING);
      take('Enter', ACTION_CONFIRM);
      take('KeyP', ACTION_PAUSE);
      take('Escape', ACTION_PAUSE);
      take('KeyE', ACTION_GATHER);
      take('KeyB', ACTION_BUILD_FIRE);
      take('KeyT', ACTION_BUILD_TRAP);
      take('Digit1', ACTION_EAT);
      return actions;
    },
    /** The mouse position in logical 1280x720 coordinates. */
    mouse() {
      return mouse;
    },
    /** The last click in logical coordinates, consumed once; null when none. */
    takeClick() {
      const c = click;
      click = null;
      return c;
    },
    /** True while the named key is held down. */
    held(code) {
      return keys.has(code);
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointerdown', onPointerDown);
    },
  };
}
