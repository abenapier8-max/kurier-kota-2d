// Uji REAL: klik butang MULA dengan tetikus, bukan API dalam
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

// 1) Klik butang MULA seperti pengguna sebenar
const before = await page.evaluate(() => ({ state: window.__game.state, menuShown: document.getElementById('menu').classList.contains('show') }));
await page.click('#btnStart');
await new Promise(r => setTimeout(r, 1200));
const after = await page.evaluate(() => ({
  state: window.__game.state,
  menuShown: document.getElementById('menu').classList.contains('show'),
  hudShown: document.getElementById('hud').classList.contains('show'),
  frames: window.__game.frames,
  running: window.__game.game.running,
}));
console.log('KLIK MULA:', JSON.stringify({ before, after }));

// 2) Tekan W — motor mesti bergerak
const posBefore = await page.evaluate(() => ({ x: window.__game.game.active.x, z: window.__game.game.active.z }));
await page.keyboard.down('KeyW');
await new Promise(r => setTimeout(r, 2000));
await page.keyboard.up('KeyW');
const posAfter = await page.evaluate(() => ({
  x: window.__game.game.active.x, z: window.__game.game.active.z,
  speed: window.__game.game.active.speed,
  z0: null,
}));
const moved = Math.hypot(posAfter.x - posBefore.x, posAfter.z - posBefore.z);
console.log('TEKAN W:', JSON.stringify({ moved: +moved.toFixed(1), speed: +posAfter.speed.toFixed(2) }));

// 3) Panel naik taraf
await page.keyboard.press('KeyG');
await new Promise(r => setTimeout(r, 500));
const panel = await page.evaluate(() => ({
  visible: !document.getElementById('panel').classList.contains('hidden'),
  rows: document.querySelectorAll('#uplist .urow').length,
}));
console.log('PANEL:', JSON.stringify(panel));

// 4) Tutup panel dan cuba beli dengan duit banyak
await page.evaluate(() => { window.__game.setMoney(9999); });
const upg = await page.evaluate(() => {
  const g = window.__game;
  const r = g.game.buyUpgrade('enjin');
  return { ok: r.ok, lvl: r.lvl, cost: r.cost, money: g.game.money };
});
console.log('UPGRADE:', JSON.stringify(upg));

// 5) Klik butang malam seterusnya (simulasi tamat)
await page.evaluate(() => { const g = window.__game; g.setTime(199.95); });
await new Promise(r => setTimeout(r, 900));
const endShown = await page.evaluate(() => ({
  endVisible: !document.getElementById('end').classList.contains('hidden'),
  state: window.__game.state,
}));
console.log('TAMAT MALAM:', JSON.stringify(endShown));
if (endShown.endVisible) {
  await page.click('#btnNext');
  await new Promise(r => setTimeout(r, 600));
  const next = await page.evaluate(() => ({ state: window.__game.state, day: window.__game.game.day, endVisible: !document.getElementById('end').classList.contains('hidden') }));
  console.log('MALAM SETERUSNYA:', JSON.stringify(next));
}

await page.screenshot({ path: 'tools/shot_click.png' });
console.log('ERRORS:', errs.length ? errs.join('\n') : 'NONE');
await browser.close();
server.close();
process.exit(errs.length ? 1 : 0);
