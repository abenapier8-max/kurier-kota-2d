// Uji notifikasi + panel tutup/buka + roleplay baru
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
await new Promise(r => setTimeout(r, 1200));

// 1) notifikasi wujud
const notif0 = await page.evaluate(() => {
  const g = window.__game.game;
  return { count: g.notifs.length, unread: g.unreadCount(), badge: document.getElementById('notifCount').textContent };
});
console.log('NOTIF awal:', JSON.stringify(notif0));

// 2) buka panel notif + tanda semua dibaca
await page.click('#notifBtn');
await new Promise(r => setTimeout(r, 400));
const notif1 = await page.evaluate(() => {
  const g = window.__game.game;
  return {
    panelVisible: !document.getElementById('notifPanel').classList.contains('hidden'),
    unread: g.unreadCount(),
    rows: document.querySelectorAll('#nlist .nrow').length,
    badgeHidden: document.getElementById('notifCount').classList.contains('hidden'),
  };
});
console.log('NOTIF panel:', JSON.stringify(notif1));

// 3) tutup panel notif (slide)
await page.evaluate(() => document.getElementById('notifToggle').click());
await new Promise(r => setTimeout(r, 300));
const collapsed1 = await page.evaluate(() => ({
  collapsed: document.getElementById('notifPanel').classList.contains('collapsed'),
  maxH: getComputedStyle(document.getElementById('notifPanel')).maxHeight,
}));
console.log('NOTIF tutup:', JSON.stringify(collapsed1));
await page.evaluate(() => document.getElementById('notifToggle').click());
await new Promise(r => setTimeout(r, 300));
const open1 = await page.evaluate(() => ({ collapsed: document.getElementById('notifPanel').classList.contains('collapsed') }));
console.log('NOTIF buka:', JSON.stringify(open1));

// 4) panel parcel & rider collapse
await page.click('#ordersToggle');
await page.click('#riderToggle');
await new Promise(r => setTimeout(r, 300));
const col2 = await page.evaluate(() => ({
  orders: document.getElementById('ordersPanel').classList.contains('collapsed'),
  riders: document.getElementById('riderPanel').classList.contains('collapsed'),
}));
console.log('PANEL tutup:', JSON.stringify(col2));
await page.click('#ordersToggle');
await page.click('#riderToggle');
await new Promise(r => setTimeout(r, 300));

// 5) roleplay baru: event types + tip + review
const rp = await page.evaluate(() => {
  const g = window.__game.game;
  const types = {};
  for (let i = 0; i < 200; i++) {
    g.pending = null;
    g.randomEvent();
    const t = g.pending ? g.pending.title : 'none';
    types[t] = (types[t] || 0) + 1;
    g.pending = null;
  }
  // assign + selesai untuk tip/review
  const p = g.parcels.find(x => x.status === 'waiting');
  const r = g.riders[0];
  g.assign(p.id, r.id);
  g.finishParcel(r, p);
  return { types, review: p.review, tip: p.tip, tips: g.tips, reviews: g.reviews.length };
});
console.log('ROLEPLAY:', JSON.stringify(rp, null, 2));

// 6) hub upgrade + latihan + advance
const upg = await page.evaluate(() => {
  const g = window.__game.game;
  g.money = 2000;
  const a = g.buyHubUpgrade('gudang');
  const b = g.buyHubUpgrade('autoSort');
  const c = g.trainRider(g.riders[0].id);
  const d = g.giveAdvance(g.riders[0].id);
  return { gudang: a, autoSort: b, latihan: c, advance: d, hub: g.hubUpgrades, speed: g.riders[0].speed, training: g.riders[0].training };
});
console.log('UPGRADE:', JSON.stringify(upg));

// 7) auto-assign berfungsi
const auto = await page.evaluate(() => {
  const g = window.__game.game;
  const before = g.parcels.filter(p => p.status === 'waiting').length;
  const n = g.autoAssign();
  const after = g.parcels.filter(p => p.status === 'waiting').length;
  return { before, after, n };
});
console.log('AUTO-ASSIGN:', JSON.stringify(auto));

await page.screenshot({ path: 'tools/shot_notif.png' });
console.log('ERRORS:', errs.length ? errs.join('\n') : 'NONE');
await browser.close();
server.close();
process.exit(errs.length ? 1 : 0);
