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
page.on('console', m => console.log('CONSOLE', m.type(), m.text()));
await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.__game, { timeout: 60000 });
const info = await page.evaluate(() => {
  const menu = document.getElementById('menu');
  const hud = document.getElementById('hud');
  return {
    menuDisplay: getComputedStyle(menu).display,
    menuClass: menu.className,
    hudOpacity: getComputedStyle(hud).opacity,
    state: window.__game.state,
  };
});
console.log('before', JSON.stringify(info));
await page.evaluate(() => window.__game.startGame());
await new Promise(r => setTimeout(r, 800));
const info2 = await page.evaluate(() => {
  const menu = document.getElementById('menu');
  const hud = document.getElementById('hud');
  const c = document.getElementById('game');
  return {
    menuDisplay: getComputedStyle(menu).display,
    menuClass: menu.className,
    hudOpacity: getComputedStyle(hud).opacity,
    state: window.__game.state,
    canvasW: c.width, canvasH: c.height,
    ctx: !!c.getContext('2d'),
  };
});
console.log('after', JSON.stringify(info2));
await browser.close();
server.close();
