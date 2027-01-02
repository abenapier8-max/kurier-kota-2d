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
const errs = [];
page.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.__game, { timeout: 60000 });
await page.click('#btnStart');
await new Promise(r => setTimeout(r, 600));
// agih parcel supaya rider nampak
await page.evaluate(() => {
  const g = window.__game.game;
  for (const p of g.parcels.slice(0, 4)) {
    const r = g.riders.find(x => x.state === 'idle' || x.state === 'delivering');
    if (r) g.assign(p.id, r.id);
  }
  for (let i = 0; i < 60 * 10; i++) g.update(1 / 60);
});
// paksa satu kejadian supaya popup muncul
await page.evaluate(() => {
  const g = window.__game.game;
  g.pending = null;
  g.riders[0].parcels.length || g.assign(g.parcels.find(p => p.status === 'waiting').id, g.riders[0].id);
});
await new Promise(r => setTimeout(r, 600));
await page.screenshot({ path: 'tools/shot_side.png' });

// munculkan popup kejadian
await page.evaluate(() => { const g = window.__game.game; g.randomEvent(); });
await new Promise(r => setTimeout(r, 500));
const ev = await page.evaluate(() => ({
  visible: !document.getElementById('eventmodal').classList.contains('hidden'),
  title: document.getElementById('evtitle').textContent,
  opts: document.querySelectorAll('#evopts .evopt').length,
}));
console.log('EVENT POPUP:', JSON.stringify(ev));
await page.screenshot({ path: 'tools/shot_event.png' });

await browser.close();
server.close();
console.log('ERRORS:', errs.length ? errs.join('\n') : 'NONE');
