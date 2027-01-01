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
  defaultViewport: { width: 800, height: 600 },
});
const page = await browser.newPage();
page.on('pageerror', e => console.log('PAGEERROR', e.message));
await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.__game, { timeout: 60000 });
await page.evaluate(() => window.__game.startGame());
await new Promise(r => setTimeout(r, 500));

const r = await page.evaluate(() => {
  const g = window.__game, G = g.game;
  const out = {};
  out.state0 = g.state;
  out.mode0 = G.mode;
  out.pickup = { x: G.pickup.x, z: G.pickup.z };
  G.mode = 'walk';
  G.player.x = G.pickup.x; G.player.z = G.pickup.z;
  out.before = { pickupReady: G.pickupReady, carrying: G.carrying, order: !!G.order };
  g.interact();
  out.after1 = { pickupReady: G.pickupReady, carrying: G.carrying, order: !!G.order };
  g.interact();
  out.after2 = { pickupReady: G.pickupReady, carrying: G.carrying, order: !!G.order, dest: G.order ? { x: G.order.dest.door.x, z: G.order.dest.door.z } : null };
  return out;
});
console.log(JSON.stringify(r, null, 2));
await browser.close();
server.close();
