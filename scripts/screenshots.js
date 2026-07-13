// Captures the README screenshots using the game's photo mode and other
// query-param-driven states (?level / ?photo / ?freeze / ?win / ?boss), plus
// a plain default load for the main menu. Requires a server on :8642; run via
// `just screenshots`. Output goes to docs/.

const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const BASE = 'http://127.0.0.1:8642/index.html';
const DOCS = path.join(__dirname, '..', 'docs');

// photo=1 poses the wave in an arc facing the camera; capturing at
// ~1.4s keeps the threat-level banner on screen. Victory is shot on
// the level 5 theme — that is where real wins happen.
//
// menu.png loads with no photo/win/boss query so the real main menu (title,
// tagline, feature chips, GitHub link) renders — SHOW_MENU is true there, so
// the boot "THREAT LEVEL 1" announce also fires behind it and needs ~2.4s to
// fade; wait 2800ms so the shot is clean and the menu isn't dismissed.
//
// boss.png uses ?boss=1&freeze=1 to land straight in the final boss fight
// with its fire held, showing the boss and its screen-fixed HP bar. Unlike
// ?photo=1, boss mode does not pose the boss facing the camera, so this shot
// captures whatever spawn pose it lands in.
const SHOTS = [
  { file: 'menu.png',            query: '',                  wait: 2800 },
  { file: 'level-1-meadow.png',  query: '?level=1&photo=1',  wait: 1400 },
  { file: 'level-3-storm.png',   query: '?level=3&photo=1',  wait: 1400 },
  { file: 'level-5-inferno.png', query: '?level=5&photo=1',  wait: 1400 },
  { file: 'boss.png',            query: '?boss=1&freeze=1',  wait: 1600 },
  { file: 'victory.png',         query: '?level=5&win=1',    wait: 3000 },
];

(async () => {
  fs.mkdirSync(DOCS, { recursive: true });
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-angle=swiftshader', '--window-size=1280,720'],
  });
  const page = await browser.newPage();
  await page.setViewportSize({ width: 1280, height: 720 });

  for (const { file, query, wait } of SHOTS) {
    await page.goto(BASE + query, { waitUntil: 'load', timeout: 30000 });
    await new Promise(r => setTimeout(r, wait));
    await page.screenshot({ path: path.join(DOCS, file), timeout: 8000 });
    console.log('captured', file);
  }

  await browser.close();
})().catch(e => { console.error('FATAL:', e.message); process.exit(1); });
