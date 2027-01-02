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
// agih beberapa parcel supaya rider nampak bergerak
await page.evaluate(() => {
  const g = window.__game.game;
  for (let i = 0; i < 4; i++) {
    const p = g.parcels.find(x => x.status === 'waiting');
    const r = g.riders.find(x => x.state === 'idle' || x.state === 'delivering');
    if (p && r) g.assign(p.id, r.id);
  }
  for (let i = 0; i < 60 * 12; i++) g.update(1 / 60);
});
await new Promise(r => setTimeout(r, 700));
await page.screenshot({ path: 'tools/shot_tycoon.png' });
await page.click('#btnManage');
await new Promise(r => setTimeout(r, 500));
await page.screenshot({ path: 'tools/shot_manage.png' });
await browser.close();
server.close();
console.log('ok');
