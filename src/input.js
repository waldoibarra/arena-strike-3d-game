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
  addEventListener('pointerdown', () => { onAnyKey?.(); });
  // When a controller connects, attempt the audio unlock — this is a real
  // DOM event even though browsers don't treat it as a "user gesture" for
  // Web Audio.  The silent-audio trick in unlock() bridges that gap.
  addEventListener('gamepadconnected', () => { onGamepadConnect?.(); });
  // The game never reads mouse position/motion for aiming (that's WASD +
  // arrows/right-stick) — this only feeds hud.js's cursor auto-hide. The
  // per-event movement floor (CURSOR_WAKE_PX) filters out sub-pixel jitter
  // from e.g. a DualSense touchpad the OS treats as a pointing device.
  //
  // Distance is computed from clientX/clientY deltas, NOT MouseEvent's own
  // movementX/movementY — verified directly (Playwright's WebKit, the same
  // engine Safari ships): outside Pointer Lock, WebKit always reports
  // movementX/movementY as 0 even while the pointer visibly moves. This
  // game never engages Pointer Lock, so on Safari that field was always
  // zero — the wake-on-real-mouse-movement path was silently dead there.
  let lastMouseX = null, lastMouseY = null;
  addEventListener('mousemove', e => {
    const dist = lastMouseX === null ? 0 : Math.hypot(e.clientX - lastMouseX, e.clientY - lastMouseY);
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    if (dist >= CURSOR_WAKE_PX) {
      if (GPDEBUG) console.log(`[gpdebug] mousemove passed floor (dist=${dist.toFixed(1)}px, gamepadActive=${gamepadActive()})`);
      onMouseMove?.();
    }
  });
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

let loggedGamepadInfo = false; // GPDEBUG: log each pad's mapping/axes/buttons once, the first time it's seen
let lastLoggedActive = null;   // GPDEBUG: only log gamepadActive() on the frame it actually flips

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
    return;
  }

  if (GPDEBUG && !loggedGamepadInfo) {
    loggedGamepadInfo = true;
    console.log(`[gpdebug] gamepad seen: id="${gp.id}" mapping="${gp.mapping}" axes=${gp.axes.length} buttons=${gp.buttons.length}`);
  }

  pad.strafe = applyDeadzone(gp.axes[0] ?? 0);
  pad.forward = -applyDeadzone(gp.axes[1] ?? 0);
  pad.turn = applyDeadzone(gp.axes[2] ?? 0);
  pad.fire = !!gp.buttons[7]?.pressed;

  const pressed = gp.buttons.map(b => !!b?.pressed);
  anyButtonEdge = pressed.some((p, i) => p && !prevPressed[i]);
  anyButton = pressed.some(Boolean);
  if (anyButton || pad.strafe !== 0 || pad.forward !== 0 || pad.turn !== 0) {
    lastGamepadActiveAt = performance.now();
  }

  if (GPDEBUG) {
    pressed.forEach((p, i) => {
      if (p && !prevPressed[i]) console.log('[gpdebug] gamepad button pressed, index', i);
    });
    const active = gamepadActive();
    if (active !== lastLoggedActive) {
      lastLoggedActive = active;
      console.log(`[gpdebug] gamepadActive -> ${active} (strafe=${pad.strafe.toFixed(2)} forward=${pad.forward.toFixed(2)} turn=${pad.turn.toFixed(2)} anyButton=${anyButton})`);
    }
  }

  const optionsPressed = !!gp.buttons[9]?.pressed;
  optionsEdge = optionsPressed && !prevOptions;
  prevOptions = optionsPressed;

  prevPressed = pressed;
}

// True while the connected pad has any live input (stick past its deadzone,
// or any button held), or had some within the last GAMEPAD_ACTIVE_GRACE_MS —
// a much stronger signal that the player is using the controller (not a
// mouse) than filtering mousemove events ever can be. See hud.js's
// noteGamepadActive(), which force-hides the cursor on this signal instead
// of waiting on a mouse-idle timer that touchpad-as-mouse jitter can keep
// resetting.
//
// Confirmed via a real ?gpdebug=1 trace (DualSense, Safari, standard
// mapping): normal, brief pauses in stick/button input during otherwise-
// active play — easing off after a shot, a beat between deliberate moves —
// routinely exceed a couple hundred ms. A player's hand naturally rests
// near/on a trackpad while holding a controller, so any incidental contact
// during exactly one of those ordinary gaps slipped through as a genuine
// "not using the gamepad" reading and woke the cursor, which then only
// re-hid once the stick moved again — read by the player as "flickers
// back on during controller play." Matching this to the same timescale as
// the mouse-idle-hide window (CURSOR_IDLE_MS in hud.js) bridges normal
// in-play pauses while still feeling responsive if the controller is set
// down for the mouse.
const GAMEPAD_ACTIVE_GRACE_MS = 2000;
let lastGamepadActiveAt = -Infinity;

export function gamepadActive() {
  return performance.now() - lastGamepadActiveAt < GAMEPAD_ACTIVE_GRACE_MS;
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
