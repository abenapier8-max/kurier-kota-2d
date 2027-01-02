// Uji yang memandu permainan seperti pemain: agih parcel, jawab kejadian, tunggu hantar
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
await new Promise(r => setTimeout(r, 700));

// main 1 hari penuh dengan AI auto-agih + auto-jawab
const day = await page.evaluate(() => {
  const g = window.__game.game;
  let events = 0, assigned = 0;
  for (let step = 0; step < 60 * 210; step++) {
    // agih parcel menunggu kepada rider sedia
    for (const p of g.parcels) {
      if (p.status !== 'waiting') continue;
      const r = g.riders.find(x => x.state === 'idle' && !x.dayOff);
      if (r) { if (g.assign(p.id, r.id)) assigned++; }
    }
    // jawab kejadian
    if (g.pending) { g.decide(0); events++; }
    g.update(1 / 60);
    if (g.showReport) break;
  }
  return {
    time: +g.time.toFixed(0), assigned, events,
    done: g.parcelsDone, income: +g.dayIncome.toFixed(0),
    report: g.report, reputation: Math.round(g.reputation),
    money: +g.money.toFixed(0),
  };
});
console.log(JSON.stringify(day, null, 2));

// hari seterusnya
await new Promise(r => setTimeout(r, 400));
const repVisible = await page.evaluate(() => !document.getElementById('report').classList.contains('hidden'));
console.log('laporan visible:', repVisible);
if (repVisible) {
  await page.click('#btnNextDay');
  await new Promise(r => setTimeout(r, 700));
  const d2 = await page.evaluate(() => ({ day: window.__game.game.day, parcels: window.__game.game.parcels.length, state: window.__game.state }));
  console.log('hari 2:', JSON.stringify(d2));
}

await page.screenshot({ path: 'tools/shot_tycoon.png' });
console.log('ERRORS:', errs.length ? errs.join('\n') : 'NONE');
await browser.close();
server.close();
process.exit(errs.length ? 1 : 0);
