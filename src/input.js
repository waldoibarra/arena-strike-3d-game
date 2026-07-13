// Input adapter: tracks held keys and polled gamepad state, exposes
// device-agnostic query functions. Game rules never read the DOM event
// stream or navigator.getGamepads() directly.

import { GAMEPAD, CURSOR_WAKE_PX } from './config.js';

// Diagnostic aid for non-standard controller mappings (e.g. DualSense over
// USB, which often reports gamepad.mapping !== 'standard' and shuffles
// button indices around): logs which index just went down so a misfiring
// Options detector can be corrected. Cheap and inert unless the param is set.
const GPDEBUG = new URLSearchParams(location.search).get('gpdebug') === '1';

const keys = Object.create(null);

const PREVENT_DEFAULT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);

export function initInput({ onAnyKey, onEnter, onGamepadConnect, onMouseMove } = {}) {
  addEventListener('keydown', e => {
    if (PREVENT_DEFAULT.has(e.code)) e.preventDefault();
    keys[e.code] = true;
    onAnyKey?.();
    if (e.code === 'Enter') onEnter?.();
  });
  addEventListener('keyup', e => { keys[e.code] = false; });
  // A mouse click is a valid Web Audio gesture; gamepad input is not. This
  // gives a controller-only player a way to unlock sound (one click anywhere).
  // It's also the only DOM event that can legally request Pointer Lock, so
  // it doubles as the mouse-look opt-in gesture: if mouse-look is currently
  // enabled (see setMouseLook) and we aren't already locked, ask for lock.
  addEventListener('pointerdown', () => {
    onAnyKey?.();
    if (mouseLookEnabled && !document.pointerLockElement) {
      document.body.requestPointerLock();
    }
  });
  // When a controller connects, attempt the audio unlock — this is a real
  // DOM event even though browsers don't treat it as a "user gesture" for
  // Web Audio.  The silent-audio trick in unlock() bridges that gap.
  addEventListener('gamepadconnected', () => { onGamepadConnect?.(); });
  // Pointer Lock state is authoritative for whether we're allowed to trust
  // movementX as real relative motion (see mousemove below). On loss (Esc,
  // alt-tab, or main.js calling setMouseLook(false)) we don't fight the
  // browser — just drop any pending delta so a stale partial drag can't
  // leak into a future lock.
  addEventListener('pointerlockchange', () => {
    if (!document.pointerLockElement) lookDeltaX = 0;
  });
  // Two independent mouse-tracking paths live in this one listener:
  //
  // 1) Cursor auto-hide wake (always on, no Pointer Lock involved): distance
  //    is computed from clientX/clientY deltas, NOT MouseEvent's own
  //    movementX/movementY — verified directly (Playwright's WebKit, the
  //    same engine Safari ships): outside Pointer Lock, WebKit always
  //    reports movementX/movementY as 0 even while the pointer visibly
  //    moves. The per-event movement floor (CURSOR_WAKE_PX) filters out
  //    sub-pixel jitter from e.g. a DualSense touchpad the OS treats as a
  //    pointing device.
  //
  // 2) Optional mouse-look aim (opt-in, see setMouseLook/consumeLookDelta):
  //    accumulates raw movementX, but ONLY while document.pointerLockElement
  //    is set. Under Pointer Lock the cursor is hidden and confined, so
  //    movementX reports real relative motion (unlike path 1's clientX/Y,
  //    which would just pin to the screen edge). This does not replace or
  //    interact with the clientX/Y wake path above — they coexist.
  let lastMouseX = null, lastMouseY = null;
  addEventListener('mousemove', e => {
    const dist = lastMouseX === null ? 0 : Math.hypot(e.clientX - lastMouseX, e.clientY - lastMouseY);
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    if (dist >= CURSOR_WAKE_PX) {
      if (GPDEBUG) console.log(`[gpdebug] mousemove passed floor (dist=${dist.toFixed(1)}px)`);
      onMouseMove?.();
    }

    if (document.pointerLockElement) lookDeltaX += e.movementX;
  });
}

// Mouse-look opt-in, driven by main.js from game state (playing vs.
// menu/paused/dead/won), mirroring hud.setCursorAutoHide(state === 'playing').
// Enabling only arms the *next* pointerdown to request lock — it never
// requests lock itself, since Pointer Lock requires a user gesture.
// Disabling releases an active lock immediately (e.g. on pause).
let mouseLookEnabled = false;
let lookDeltaX = 0;

export function setMouseLook(enabled) {
  mouseLookEnabled = enabled;
  if (!enabled && document.pointerLockElement) document.exitPointerLock();
}

// Self-clearing accumulator: returns the raw movementX pixels seen since the
// last call and resets to 0, so player.js can apply it once per frame
// without needing to know anything about Pointer Lock.
export function consumeLookDelta() {
  const d = lookDeltaX;
  lookDeltaX = 0;
  return d;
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

// Standard-mapping Options/Start button (buttons[9]) — used for pause.
// See the GPDEBUG note above: this index is only reliable when
// gamepad.mapping === 'standard'.
let prevOptions = false;
let optionsEdge = false;

const applyDeadzone = v => (Math.abs(v) < GAMEPAD.DEADZONE ? 0 : v);

// Sony pad detection is string-sniffed from gamepad.id — the Gamepad API
// exposes no structured vendor/product fields, just whatever the browser
// concatenates from the USB descriptor. Covers DualSense/DualShock by name
// and falls back to the Sony USB vendor ID (054c) for anything unnamed.
const PLAYSTATION_ID_RE = /dualsense|dualshock|playstation|054c/i;

// Mirrors what the HUD needs to render a "controller connected" badge;
// recomputed every poll, read via getGamepadStatus() by main.js.
let gamepadStatus = { connected: false, isPlayStation: false };

export function getGamepadStatus() {
  return gamepadStatus;
}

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
    prevOptions = false;
    optionsEdge = false;
    gamepadStatus = { connected: false, isPlayStation: false };
    return;
  }

  gamepadStatus = { connected: true, isPlayStation: PLAYSTATION_ID_RE.test(gp.id || '') };

  pad.strafe = applyDeadzone(gp.axes[0] ?? 0);
  pad.forward = -applyDeadzone(gp.axes[1] ?? 0);
  pad.turn = applyDeadzone(gp.axes[2] ?? 0);
  pad.fire = !!gp.buttons[7]?.pressed;

  const pressed = gp.buttons.map(b => !!b?.pressed);
  anyButtonEdge = pressed.some((p, i) => p && !prevPressed[i]);
  anyButton = pressed.some(Boolean);

  if (GPDEBUG) {
    pressed.forEach((p, i) => {
      if (p && !prevPressed[i]) console.log('[gpdebug] gamepad button pressed, index', i);
    });
  }

  const optionsPressed = !!gp.buttons[9]?.pressed;
  optionsEdge = optionsPressed && !prevOptions;
  prevOptions = optionsPressed;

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

// Self-clearing rising-edge check for the Options/Start button specifically
// (pause toggle), mirroring the any-button detector above.
export function consumeOptionsPress() {
  if (optionsEdge) {
    optionsEdge = false;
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

// Trigger haptic feedback on the connected gamepad (DualSense / DualShock 4).
// Silently no-ops if no pad is connected or the browser doesn't support
// the Gamepad Haptics API.
export function vibrateGamepad(intensity = 0.5, duration = 120) {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const gp = pads && [...pads].find(p => p && p.connected);
  const actuator = gp?.vibrationActuator || gp?.hapticActuators?.[0];
  if (!actuator?.playEffect) return;
  actuator.playEffect('dual-rumble', {
    startDelay: 0,
    duration,
    weakMagnitude: intensity * 0.6,
    strongMagnitude: intensity,
  }).catch(() => {});
}
