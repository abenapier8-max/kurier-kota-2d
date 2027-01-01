import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const ROOT = path.resolve(process.cwd());
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  const file = path.join(ROOT, p);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(0, r));
const port = server.address().port;
const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: 'new',
  args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'],
  defaultViewport: { width: 1280, height: 720 },
});
const page = await browser.newPage();
page.on('pageerror', e => console.log('PAGEERROR', e.message));
await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.__game, { timeout: 60000 });
await page.evaluate(() => window.__game.startGame());
await new Promise(r => setTimeout(r, 1500));
const r = await page.evaluate(() => {
  const g = window.__game;
  const info = {};
  for (const id of ['menu', 'end', 'hud', 'touch', 'panel']) {
    const el = document.getElementById(id);
    if (!el) { info[id] = 'missing'; continue; }
    const cs = getComputedStyle(el);
    info[id] = { display: cs.display, opacity: cs.opacity, z: cs.zIndex, rect: el.getBoundingClientRect().toJSON() };
  }
  return {
    state: g.state, frames: g.frames, gameOver: g.game.over, time: g.game.time,
    info,
    topEl: document.elementFromPoint(640, 360)?.id || document.elementFromPoint(640, 360)?.tagName,
  };
});
console.log(JSON.stringify(r, null, 2));
await browser.close();
server.close();
