// Headless smoke test: loads the game, plays a few seconds of it, and
// fails on any console error. Screenshots land in test/ for eyeballing.
// Requires a server on :8642 (use `just test`); playwright bundles its
// own Chromium, so no system browser is needed.

const path = require('path');
const { chromium } = require('playwright');

const URL = 'http://127.0.0.1:8642/index.html';
const shot = name => path.join(__dirname, name);

// Screenshot capture is best-effort: on some machines, software-GL
// readback under load can stall the CDP screenshot pipeline. A stalled
// screenshot must never hang the whole run — time it out and continue.
async function safeScreenshot(page, filePath) {
  try {
    await page.screenshot({ path: filePath, timeout: 8000 });
  } catch (e) {
    console.warn('WARN: screenshot failed (' + filePath + '): ' + e.message);
  }
}

(async () => {
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-angle=swiftshader', '--window-size=1280,800'],
  });
  const page = await browser.newPage();
  await page.setViewportSize({ width: 1280, height: 800 });

  const errors = [];
  page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
  page.on('requestfailed', r => errors.push('REQFAIL: ' + r.url() + ' ' + (r.failure()?.errorText ?? 'unknown error')));

  await page.goto(URL, { waitUntil: 'load', timeout: 30000 });
  await new Promise(r => setTimeout(r, 2000));
  await safeScreenshot(page, shot('shot1_start.png'));

  // Walk forward, strafe, turn, and shoot
  await page.keyboard.down('KeyW');
  await new Promise(r => setTimeout(r, 1200));
  await page.keyboard.up('KeyW');
  await page.keyboard.down('KeyA');
  await new Promise(r => setTimeout(r, 400));
  await page.keyboard.up('KeyA');
  await page.keyboard.down('ArrowLeft');
  await new Promise(r => setTimeout(r, 500));
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.down('Space');
  await new Promise(r => setTimeout(r, 700));
  await page.keyboard.up('Space');
  await new Promise(r => setTimeout(r, 500));
  await safeScreenshot(page, shot('shot2_after_input.png'));

  // Let the bot fight us for a few seconds
  await new Promise(r => setTimeout(r, 4000));
  await safeScreenshot(page, shot('shot3_combat.png'));

  const state = await page.evaluate(() => ({
    score: document.getElementById('score').textContent,
    threat: document.getElementById('threat').textContent,
    enemiesLeft: document.getElementById('enemies-left').textContent,
    playerBar: document.getElementById('player-bar').style.width,
    canvas: !!document.querySelector('canvas'),
  }));
  await browser.close();

  console.log('STATE:', JSON.stringify(state));

  const failures = [...errors];
  if (!state.canvas) failures.push('no <canvas> rendered');
  if (!/^THREAT LEVEL \d+\/\d+$/.test(state.threat)) failures.push('threat HUD missing: ' + state.threat);
  if (!/^KILLS: \d+$/.test(state.score)) failures.push('kills HUD missing: ' + state.score);

  if (failures.length) {
    console.error('FAIL:\n' + failures.join('\n'));
    process.exit(1);
  }
  console.log('PASS');
})().catch(e => { console.error('FATAL:', e.message); process.exit(1); });
