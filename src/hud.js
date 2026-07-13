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
  if (enabled) {
    if (GPDEBUG) console.log('[gpdebug] cursor auto-hide ARMED (idle timer started)');
    armCursorHideTimer();
  } else {
    clearTimeout(cursorHideTimer);
    setCursorStyle('', 'auto-hide disabled');
  }
}

export function wakeCursor() {
  if (!cursorAutoHide) return;
  setCursorStyle('', 'mouse wake');
  armCursorHideTimer();
}

// Live gamepad input (stick past its deadzone, any button held) is a far
// stronger "not using a mouse" signal than any mousemove filter can be: a
// DualSense's touchpad is recognized by the OS as a pointing device, and an
// actively-playing thumb can drift it by more than a few pixels — enough to
// pass a movement-magnitude filter and keep re-arming the idle timer, so the
// cursor would never actually go idle during real controller play. Forcing
// it hidden immediately on every frame of real pad input sidesteps that
// entirely: at most a single frame's flicker before the next poll re-hides it.
export function noteGamepadActive() {
  if (!cursorAutoHide) return;
  clearTimeout(cursorHideTimer);
  setCursorStyle('none', 'gamepad active');
}
