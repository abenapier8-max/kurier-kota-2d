// Uji 3D tycoon: babak 3D render, klik MULA, agih parcel, rider bergerak, kejadian, laporan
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
  args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio', '--window-size=1280,720'],
  defaultViewport: { width: 1280, height: 720 },
});
const page = await browser.newPage();
const errs = [];
page.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
page.on('requestfailed', r => errs.push('REQFAIL ' + r.url()));

await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load', timeout: 90000 });
await page.waitForFunction(() => window.__game, { timeout: 60000 });

const before = await page.evaluate(() => ({ state: window.__game.state, parcels: window.__game.game.parcels.length }));
await page.click('#btnStart');
await new Promise(r => setTimeout(r, 1800));

const after = await page.evaluate(() => {
  const g = window.__game;
  return {
    state: g.state,
    frames: g.frames,
    yard: !!g.yard,
    renderer: g.yard ? { calls: g.yard.renderer.info.render.calls, tris: g.yard.renderer.info.render.triangles } : null,
    actors: g.yard ? g.yard.actors.size : 0,
    parcels: g.game.parcels.length,
    hud: document.getElementById('hud').classList.contains('show'),
  };
});
console.log('MULA:', JSON.stringify({ before, after }));

// agih parcel -> rider gerak
const moved = await page.evaluate(() => {
  const g = window.__game.game;
  const p = g.parcels.find(x => x.status === 'waiting');
  const r = g.riders[0];
  const ok = g.assign(p.id, r.id);
  const states = [];
  for (let i = 0; i < 60 * 12; i++) { if (g.pending) g.decide(0); g.update(1 / 60); states.push(r.state); }
  return { ok, rider: r.name, state: r.state, seenStates: [...new Set(states)], done: g.parcelsDone, income: Math.round(g.dayIncome) };
});
console.log('AGIH:', JSON.stringify(moved));

await new Promise(r => setTimeout(r, 800));
await page.screenshot({ path: 'tools/shot_3d.png' });

// laporan hujung hari
const rep = await page.evaluate(() => {
  const g = window.__game.game;
  g.time = 199.6;
  g.update(0.5);
  return { showReport: g.showReport, report: g.report };
});
console.log('LAPORAN:', JSON.stringify(rep));
await new Promise(r => setTimeout(r, 600));
const repUI = await page.evaluate(() => ({ state: window.__game.state, visible: !document.getElementById('report').classList.contains('hidden') }));
console.log('LAPORAN UI:', JSON.stringify(repUI));
if (repUI.visible) {
  await page.click('#btnNextDay');
  await new Promise(r => setTimeout(r, 700));
  console.log('HARI 2:', JSON.stringify(await page.evaluate(() => ({ day: window.__game.game.day, parcels: window.__game.game.parcels.length, state: window.__game.state }))));
}

console.log('ERRORS:', errs.length ? errs.join('\n') : 'NONE');
await browser.close();
server.close();
process.exit(errs.length ? 1 : 0);
