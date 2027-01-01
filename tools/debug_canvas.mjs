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
page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('CONSOLE', m.type(), m.text()); });
await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.__game, { timeout: 60000 });
await page.evaluate(() => window.__game.startGame());
await new Promise(r => setTimeout(r, 1500));
const r = await page.evaluate(() => {
  const g = window.__game;
  const c = document.getElementById('game');
  const ctx = c.getContext('2d');
  // draw once manually and inspect
  const img = ctx.getImageData(0, 0, c.width, c.height).data;
  let nonBlack = 0, total = img.length / 4;
  for (let i = 0; i < img.length; i += 4) if (img[i] + img[i + 1] + img[i + 2] > 20) nonBlack++;
  return {
    frames: g.frames,
    nonBlackPct: +(nonBlack / total * 100).toFixed(1),
    view: g.view,
    active: { x: g.game.active.x, z: g.game.active.z },
    canvasSize: [c.width, c.height],
  };
});
console.log(JSON.stringify(r, null, 2));
await page.screenshot({ path: 'tools/shot_dbg.png' });
await browser.close();
server.close();
