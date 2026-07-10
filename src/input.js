// Keyboard adapter: tracks held keys, exposes one query function.
// Game rules never read the DOM event stream directly.

const keys = Object.create(null);

const PREVENT_DEFAULT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);

export function initInput({ onAnyKey, onEnter } = {}) {
  addEventListener('keydown', e => {
    if (PREVENT_DEFAULT.has(e.code)) e.preventDefault();
    keys[e.code] = true;
    onAnyKey?.();
    if (e.code === 'Enter') onEnter?.();
  });
  addEventListener('keyup', e => { keys[e.code] = false; });
}

export const isDown = code => !!keys[code];
