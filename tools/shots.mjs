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
await page.click('#btnStart');
await new Promise(r => setTimeout(r, 600));

// setup roleplay scene: delivery done + customer + dialogue
await page.evaluate(() => {
  const g = window.__game, G = g.game;
  G.mode = 'walk';
  G.pickupReady = true;
  G.player.x = G.pickup.x; G.player.z = G.pickup.z;
  g.interact();
  g.interact();
  const d = G.order.dest.door;
  G.player.x = d.x; G.player.z = d.z;
  g.interact();
});
await new Promise(r => setTimeout(r, 400));
await page.screenshot({ path: 'tools/shot_roleplay.png' });

// upgrade panel
await page.keyboard.press('KeyG');
await new Promise(r => setTimeout(r, 500));
await page.screenshot({ path: 'tools/shot_panel.png' });

await browser.close();
server.close();
console.log('ok');
