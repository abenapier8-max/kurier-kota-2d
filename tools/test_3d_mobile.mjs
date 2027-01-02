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
});
const page = await browser.newPage();
await page.emulate({
  viewport: { width: 844, height: 390, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
});
const errs = [];
page.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load', timeout: 90000 });
await page.waitForFunction(() => window.__game, { timeout: 60000 });
await page.click('#btnStart');
await new Promise(r => setTimeout(r, 2000));
const r = await page.evaluate(() => {
  const g = window.__game;
  return {
    state: g.state,
    frames: g.frames,
    yard: !!g.yard,
    calls: g.yard ? g.yard.renderer.info.render.calls : 0,
    tris: g.yard ? g.yard.renderer.info.render.triangles : 0,
    overflowX: document.documentElement.scrollWidth > window.innerWidth,
    canvas: [document.getElementById('game').width, document.getElementById('game').height],
  };
});
await page.screenshot({ path: 'tools/shot_3d_mobile.png' });
console.log(JSON.stringify({ ...r, errs }, null, 2));
await browser.close();
server.close();
