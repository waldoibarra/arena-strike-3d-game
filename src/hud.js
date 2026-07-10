// The only module that touches the DOM. Game rules report state changes
// here; this module decides how they look.

const playerBar = document.getElementById('player-bar');
const enemyBar = document.getElementById('enemy-bar');
const scoreEl = document.getElementById('score');
const flashEl = document.getElementById('damage-flash');
const messageEl = document.getElementById('message');
const hintEl = document.getElementById('controls-hint');

setTimeout(() => { hintEl.style.opacity = '0'; }, 6000);

export function updateBars(playerFrac, enemyFrac) {
  playerBar.style.width = Math.max(0, playerFrac * 100) + '%';
  enemyBar.style.width = Math.max(0, enemyFrac * 100) + '%';
}

export function setKills(n) {
  scoreEl.textContent = 'KILLS: ' + n;
}

const threatEl = document.getElementById('threat');

export function setThreat(level) {
  threatEl.textContent = 'THREAT LEVEL ' + level;
  // Yellow at level 1, sliding to pure red as the threat climbs
  const hue = Math.max(0, 55 - (level - 1) * 8);
  threatEl.style.color = `hsl(${hue}, 100%, 60%)`;
}

export function flashDamage() {
  flashEl.style.transition = 'none';
  flashEl.style.opacity = '1';
  requestAnimationFrame(() => {
    flashEl.style.transition = 'opacity 0.4s ease';
    flashEl.style.opacity = '0';
  });
}

export function showGameOver() {
  messageEl.querySelector('h1').textContent = 'YOU DIED';
  messageEl.style.display = 'block';
}

export function hideGameOver() {
  messageEl.style.display = 'none';
}
