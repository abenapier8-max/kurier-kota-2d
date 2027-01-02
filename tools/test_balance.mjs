// Uji keseimbangan ekonomi: main 5 hari berturut-turut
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
await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.__game, { timeout: 60000 });
await page.click('#btnStart');
await new Promise(r => setTimeout(r, 600));

const res = await page.evaluate(() => {
  const g = window.__game.game;
  const days = [];
  for (let d = 0; d < 5; d++) {
    for (let step = 0; step < 60 * 230; step++) {
      for (const p of g.parcels) {
        if (p.status !== 'waiting') continue;
        const r = g.riders.find(x => x.state === 'idle' || (x.state === 'delivering' && x.parcels.length < 2));
        if (r && !r.dayOff) g.assign(p.id, r.id);
      }
      if (g.pending) g.decide(0);
      g.update(1 / 60);
      if (g.showReport) break;
    }
    days.push({ day: g.day, money: Math.round(g.money), profit: g.report ? g.report.profit : null, done: g.report ? g.report.done : 0, failed: g.report ? g.report.failed : 0, rep: Math.round(g.reputation) });
    if (d < 4) g.nextDay();
  }
  return days;
});
console.log(JSON.stringify(res, null, 2));
console.log('ERRORS:', errs.length ? errs.join('\n') : 'NONE');
await browser.close();
server.close();
process.exit(errs.length ? 1 : 0);
