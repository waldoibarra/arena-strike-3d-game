// Input adapter: tracks held keys and polled gamepad state, exposes
// device-agnostic query functions. Game rules never read the DOM event
// stream or navigator.getGamepads() directly.

import { GAMEPAD } from './config.js';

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
  // A mouse click is a valid Web Audio gesture; gamepad input is not. This
  // gives a controller-only player a way to unlock sound (one click anywhere).
  addEventListener('pointerdown', () => { onAnyKey?.(); });
}

export const isDown = code => !!keys[code];

// Gamepad support (DualSense and any standard-mapping pad): polled once per
// frame from main.js's tick, since the Gamepad API has no change events.
const pad = {
  strafe: 0,   // left stick X, deadzoned
  forward: 0,  // left stick Y inverted to forward-positive, deadzoned
  turn: 0,     // right stick X, deadzoned
  fire: false, // R2 / right trigger (buttons[7])
};

// Rising-edge detection across ALL buttons rather than one fixed index:
// pad.mapping is often not 'standard' over USB (a DualSense frequently
// isn't), which shuffles button indices around, so "any newly pressed
// button" is the only mapping-agnostic way to detect a restart press.
let prevPressed = [];
let anyButton = false;
let anyButtonEdge = false;

const applyDeadzone = v => (Math.abs(v) < GAMEPAD.DEADZONE ? 0 : v);

export function pollGamepads() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const gp = pads && [...pads].find(p => p && p.connected);

  if (!gp) {
    pad.strafe = 0;
    pad.forward = 0;
    pad.turn = 0;
    pad.fire = false;
    prevPressed = [];
    anyButton = false;
    anyButtonEdge = false;
    return;
  }

  pad.strafe = applyDeadzone(gp.axes[0] ?? 0);
  pad.forward = -applyDeadzone(gp.axes[1] ?? 0);
  pad.turn = applyDeadzone(gp.axes[2] ?? 0);
  pad.fire = !!gp.buttons[7]?.pressed;

  const pressed = gp.buttons.map(b => !!b?.pressed);
  anyButtonEdge = pressed.some((p, i) => p && !prevPressed[i]);
  anyButton = pressed.some(Boolean);
  prevPressed = pressed;
}

// Self-clearing rising-edge check so main.js decides what "restart" means
// without input.js needing to know about game state or button mapping.
export function consumeAnyPadPress() {
  if (anyButtonEdge) {
    anyButtonEdge = false;
    return true;
  }
  return false;
}

export function moveAxis() {
  const kbForward = (isDown('KeyW') ? 1 : 0) - (isDown('KeyS') ? 1 : 0);
  const kbStrafe = (isDown('KeyD') ? 1 : 0) - (isDown('KeyA') ? 1 : 0);
  const forward = Math.abs(pad.forward) > Math.abs(kbForward) ? pad.forward : kbForward;
  const strafe = Math.abs(pad.strafe) > Math.abs(kbStrafe) ? pad.strafe : kbStrafe;
  return { forward, strafe };
}

export function turnAxis() {
  const kbTurn = (isDown('ArrowLeft') ? 1 : 0) - (isDown('ArrowRight') ? 1 : 0);
  const padTurn = -pad.turn * GAMEPAD.TURN_SENSITIVITY;
  return Math.abs(padTurn) > Math.abs(kbTurn) ? padTurn : kbTurn;
}

export const firing = () => isDown('Space') || pad.fire;
