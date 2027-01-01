// Uji: muat, tiada ralat, motor bergerak, misi lengkap, trafik jalan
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
page.on('requestfailed', r => errs.push('REQFAIL ' + r.url()));

await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.__game, { timeout: 60000 });
await page.evaluate(() => window.__game.startGame());
await new Promise(r => setTimeout(r, 800));

// simulate physics: bike top speed, brake, traffic moving
const r = await page.evaluate(() => {
  const g = window.__game;
  const G = g.game;
  const city = g.city;
  // move player to road centre, heading +Z
  G.vehicles.bike.x = 0; G.vehicles.bike.z = 40; G.vehicles.bike.yaw = 0; G.vehicles.bike.speed = 0;
  G.vehicles.bike.fuel = 1;
  G.activeType = 'bike'; G.mode = 'drive';
  const dt = 1 / 60;
  let vmax = 0;
  for (let i = 0; i < 60 * 12; i++) {
    G.updateVehicle(dt, { throttle: 1, steer: 0, brake: 0 });
    vmax = Math.max(vmax, G.active.speed);
  }
  const bikePos = { x: +G.active.x.toFixed(1), z: +G.active.z.toFixed(1), speed: +G.active.speed.toFixed(2) };
  // traffic update
  for (let i = 0; i < 60 * 20; i++) G.updateTraffic(dt, i * dt);
  const moving = G.cars.filter(c => c.speed > 1).length;
  const nan = G.cars.filter(c => Number.isNaN(c.pos.x) || Number.isNaN(c.pos.z)).length;
  // mission flow: pickup -> order -> deliver
  G.mode = 'walk';
  G.pickupReady = true;
  G.player.x = G.pickup.x; G.player.z = G.pickup.z;
  g.interact();               // ambil parcel
  const carrying = G.carrying;
  g.interact();               // mula order
  const hasOrder = !!G.order;
  const door = G.order ? { ...G.order.dest.door } : null;
  G.mode = 'walk';
  G.player.x = door.x; G.player.z = door.z;
  g.interact();               // hantar
  const money = +G.money.toFixed(2);
  return {
    vmax: +vmax.toFixed(2), maxKmh: +(vmax * 3.6).toFixed(1), bikePos,
    cars: G.cars.length, carsMoving: moving, carsNaN: nan,
    peds: G.peds.length,
    houses: city.houses.length, buildings: city.buildings.length,
    colliders: city.colliders.length, signals: city.signals.size,
    carrying, hasOrder, money, ordersDone: G.ordersDone,
  };
});
console.log(JSON.stringify(r, null, 2));

const px = await page.evaluate(() => {
  const c = document.getElementById('game');
  const ctx = c.getContext('2d');
  const d = ctx.getImageData(c.width / 2 - 32, c.height / 2 - 32, 64, 64).data;
  const set = new Set();
  let sum = 0;
  for (let i = 0; i < d.length; i += 4) { set.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]); sum += d[i] + d[i + 1] + d[i + 2]; }
  return { unique: set.size, avg: +(sum / (d.length / 4) / 3).toFixed(1) };
});
console.log('pixels', JSON.stringify(px));
await page.screenshot({ path: 'tools/shot1.png' });

console.log('ERRORS:', errs.length ? errs.join('\n') : 'NONE');
await browser.close();
server.close();
process.exit(errs.length ? 1 : 0);
