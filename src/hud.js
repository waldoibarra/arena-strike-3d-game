// The only module that touches the DOM. Game rules report state changes
// here; this module decides how they look.

const playerBar = document.getElementById('player-bar');
const playerShield = document.getElementById('player-shield');
const scoreEl = document.getElementById('score');
const flashEl = document.getElementById('damage-flash');
const messageEl = document.getElementById('message');
const hintEl = document.getElementById('controls-hint');

setTimeout(() => { hintEl.style.opacity = '0'; }, 6000);

export function updateBars(playerFrac, shieldFrac) {
  playerBar.style.width = Math.max(0, playerFrac * 100) + '%';
  playerShield.style.width = Math.max(0, shieldFrac * 100) + '%';
}

export function setKills(n) {
  scoreEl.textContent = 'KILLS: ' + n;
}

const threatEl = document.getElementById('threat');

export function setThreat(level, maxLevel) {
  threatEl.textContent = `THREAT LEVEL ${level}/${maxLevel}`;
  // Yellow at level 1, sliding to pure red at the final level
  const hue = 55 * (1 - (level - 1) / (maxLevel - 1));
  threatEl.style.color = `hsl(${hue}, 100%, 60%)`;
}

const enemiesLeftEl = document.getElementById('enemies-left');

export function setEnemyCount(alive) {
  enemiesLeftEl.textContent = `ENEMIES LEFT: ${alive}`;
}

export function flashDamage() {
  flashEl.style.transition = 'none';
  flashEl.style.opacity = '1';
  void flashEl.offsetWidth; // force reflow so the browser paints opacity:1 first
  flashEl.style.transition = 'opacity 0.4s ease';
  flashEl.style.opacity = '0';
}

const announceEl = document.getElementById('announce');

// Big center-screen banner that fades in and out (wave changes).
export function announce(text) {
  announceEl.textContent = text;
  announceEl.classList.remove('show');
  void announceEl.offsetWidth; // restart the CSS animation
  announceEl.classList.add('show');
}

const countdownEl = document.getElementById('countdown');

// Inter-level breather shown between waves — hideCountdown() runs the
// instant the next wave spawns, whether by timeout or by grabbing the
// dropped weapon early (see main.js's tick()).
export function setCountdown(seconds) {
  countdownEl.textContent = `NEXT LEVEL IN ${seconds}`;
  countdownEl.style.display = 'block';
}

export function hideCountdown() {
  countdownEl.style.display = 'none';
}

const victoryEl = document.getElementById('victory');

export function showGameOver() {
  messageEl.querySelector('h1').textContent = 'YOU DIED';
  messageEl.style.display = 'flex';
}

export function showVictory(kills) {
  victoryEl.querySelector('p').textContent =
    `Arena cleared — ${kills} bots destroyed. Press ENTER to play again`;
  victoryEl.classList.add('show');
}

export function hideOverlays() {
  messageEl.style.display = 'none';
  victoryEl.classList.remove('show');
}

const crosshairEl = document.getElementById('crosshair');

// Toggles a red-highlight class when the aim aid detects a live enemy
// within the lock cone (see config.js AIM) — a visual cue only.
export function setCrosshairTarget(on) {
  crosshairEl.classList.toggle('locked', on);
}

const menuEl = document.getElementById('menu');

export function showMenu() {
  menuEl.style.display = 'flex';
}

export function hideMenu() {
  menuEl.style.display = 'none';
}

const pauseEl = document.getElementById('pause');

export function showPause() {
  pauseEl.style.display = 'block';
}

export function hidePause() {
  pauseEl.style.display = 'none';
}

const bossBarWrapEl = document.getElementById('boss-bar-wrap');
const bossBarEl = document.getElementById('boss-bar');
const bossNameEl = document.getElementById('boss-name');

// Huge, screen-fixed bar for the final boss fight — deliberately not a
// 3D sprite over its head, since the boss itself is huge and its head
// isn't reliably on-screen during the fight.
export function showBossBar(name) {
  bossNameEl.textContent = name;
  bossBarWrapEl.classList.add('show');
}

export function hideBossBar() {
  bossBarWrapEl.classList.remove('show');
}

export function setBossHealth(frac) {
  bossBarEl.style.width = Math.max(0, frac * 100) + '%';
}

const soundHintEl = document.getElementById('sound-hint');

// Small, auto-dismissing nudge shown while the AudioContext is still
// suspended (no gesture yet) — hidden the instant a real one arrives.
export function showSoundHint() {
  soundHintEl.style.display = 'block';
}

export function hideSoundHint() {
  soundHintEl.style.display = 'none';
}

const muteBtnEl = document.getElementById('mute-btn');

// Owns the button element/icon; audio is main.js's job (callback pattern,
// same as onEnemyHit/onPlayerHit). onToggle is called on every click with
// no arguments — main.js decides what "toggle" means for its own state.
export function initMuteButton(onToggle) {
  setMuteIcon(false);
  muteBtnEl.addEventListener('click', onToggle);
}

export function setMuteIcon(muted) {
  muteBtnEl.textContent = muted ? '\u{1F507}' : '\u{1F50A}'; // 🔇 / 🔊
}

export function setMuteButtonVisible(visible) {
  muteBtnEl.style.display = visible ? '' : 'none';
}

// Auto-hides the OS mouse cursor after a period of no movement — there is
// no clickable in-game UI, so an idle cursor sitting over the crosshair is
// just clutter. Armed/disarmed by main.js via setCursorAutoHide(state ===
// 'playing'); wakeCursor() is wired from input.js's raw mousemove listener.
const CURSOR_IDLE_MS = 2000;
let cursorAutoHide = false;
let cursorHideTimer = null;

// Reuses the same ?gpdebug=1 flag input.js logs button indices under: this
// bug (cursor still showing sometimes on Safari during controller play) has
// taken several rounds to track down blind, so logging every real
// hide/show transition lets it be diagnosed from an actual repro instead of
// guessed at again.
const GPDEBUG = new URLSearchParams(location.search).get('gpdebug') === '1';
let lastLoggedCursor = null;
function setCursorStyle(value, reason) {
  document.body.style.cursor = value;
  if (GPDEBUG && value !== lastLoggedCursor) {
    console.log(`[gpdebug] cursor -> ${value === 'none' ? 'HIDDEN' : 'shown'} (${reason})`);
    lastLoggedCursor = value;
  }
}

function armCursorHideTimer() {
  clearTimeout(cursorHideTimer);
  cursorHideTimer = setTimeout(() => setCursorStyle('none', 'idle timer'), CURSOR_IDLE_MS);
}

export function setCursorAutoHide(enabled) {
  if (enabled === cursorAutoHide) return;
  cursorAutoHide = enabled;
  if (enabled) armCursorHideTimer();
  else {
    clearTimeout(cursorHideTimer);
    setCursorStyle('', 'auto-hide disabled');
  }
}

export function wakeCursor() {
  if (!cursorAutoHide) return;
  setCursorStyle('', 'mouse wake');
  armCursorHideTimer();
}

const controllerIndicatorEl = document.getElementById('controller-indicator');

// main.js calls this every tick with input.js's getGamepadStatus() — track
// the last-rendered state so a steady "still connected" every frame doesn't
// keep re-touching the DOM (style/text writes are cheap but pointless if
// nothing changed).
let lastControllerKey = 'hidden';

export function setControllerIndicator({ connected, isPlayStation }) {
  const key = connected ? (isPlayStation ? 'ps' : 'generic') : 'hidden';
  if (key === lastControllerKey) return;
  lastControllerKey = key;
  if (key === 'hidden') {
    controllerIndicatorEl.style.display = 'none';
  } else {
    controllerIndicatorEl.textContent = isPlayStation
      ? '\u{1F3AE} PlayStation controller connected'
      : '\u{1F3AE} Controller connected';
    controllerIndicatorEl.style.display = 'block';
  }
}

// Forces the indicator hidden regardless of the last-rendered state —
// used by main.js to suppress it outright in photo/win/boss screenshot
// modes, where it never calls setControllerIndicator at all.
export function hideControllerIndicator() {
  lastControllerKey = 'hidden';
  controllerIndicatorEl.style.display = 'none';
}

const browserNoticeEl = document.getElementById('browser-notice');

// Small, non-blocking banner shown at menu time when platform.js's
// detectPlatform() reports a non-Chromium browser (Firefox/Zen/Safari):
// the silent-audio unlock trick in audio.js needs Chromium to work, so
// those browsers get a soft nudge rather than broken audio with no
// explanation.
export function showBrowserNotice() {
  browserNoticeEl.style.display = 'block';
}

const mobileNoticeEl = document.getElementById('mobile-notice');

// Prominent overlay shown at menu time when detectPlatform() reports a
// mobile device — there's no keyboard, so a mobile visitor can't actually
// play; this replaces silent confusion with a clear "wrong device" message.
export function showMobileNotice() {
  mobileNoticeEl.style.display = 'flex';
}
