// Captures the README screenshots using the game's photo mode
// (?level / ?freeze / ?win query params). Requires a server on :8642;
// run via `just screenshots`. Output goes to docs/.

const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

const BASE = 'http://127.0.0.1:8642/index.html';
const DOCS = path.join(__dirname, '..', 'docs');

// photo=1 poses the wave in an arc facing the camera; capturing at
// ~1.4s keeps the threat-level banner on screen. Victory is shot on
// the level 5 theme — that is where real wins happen.
const SHOTS = [
  { file: 'level-1-meadow.png',  query: '?level=1&photo=1', wait: 1400 },
  { file: 'level-3-storm.png',   query: '?level=3&photo=1', wait: 1400 },
  { file: 'level-5-inferno.png', query: '?level=5&photo=1', wait: 1400 },
  { file: 'victory.png',         query: '?level=5&win=1',   wait: 3000 },
];

(async () => {
  fs.mkdirSync(DOCS, { recursive: true });
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,720'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 720 });

  for (const { file, query, wait } of SHOTS) {
    await page.goto(BASE + query, { waitUntil: 'load', timeout: 30000 });
    await new Promise(r => setTimeout(r, wait));
    await page.screenshot({ path: path.join(DOCS, file) });
    console.log('captured', file);
  }

  await browser.close();
})().catch(e => { console.error('FATAL:', e.message); process.exit(1); });
