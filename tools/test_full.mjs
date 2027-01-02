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
  defaultViewport: { width: 800, height: 600 },
});
const page = await browser.newPage();
const errs = [];
page.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.__game, { timeout: 60000 });
await page.click('#btnStart');
await new Promise(r => setTimeout(r, 400));

const r = await page.evaluate(() => {
  const g = window.__game, G = g.game, city = g.city;
  const out = {};
  // 60s soak with random input
  G.running = true;
  let seed = 999; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  let nan = false;
  for (let i = 0; i < 60 * 30; i++) {
    const input = { throttle: rnd() < 0.7 ? 1 : 0, brake: rnd() < 0.15 ? 1 : 0, steer: rnd() < 0.3 ? (rnd() < 0.5 ? 1 : -1) : 0, fwd: rnd() < 0.7 ? 1 : 0, back: rnd() < 0.2 ? 1 : 0, left: rnd() < 0.15 ? 1 : 0, right: rnd() < 0.15 ? 1 : 0 };
    G.update(1 / 60, input, i / 60);
    if (Number.isNaN(G.active.x) || Number.isNaN(G.active.z) || Number.isNaN(G.player.x)) { nan = true; break; }
  }
  out.soak = { nan, cars: G.cars.length, moving: G.cars.filter(c => c.speed > 1).length, stuck: G.cars.filter(c => c.speed < 0.05).length, time: +G.time.toFixed(1), over: G.over };
  // van physics
  G.activeType = 'van'; G.vehicles.van.x = 0; G.vehicles.van.z = 40; G.vehicles.van.yaw = 0; G.vehicles.van.speed = 0;
  let vmax = 0;
  for (let i = 0; i < 60 * 12; i++) { G.updateVehicle(1 / 60, { throttle: 1, steer: 0, brake: 0 }); vmax = Math.max(vmax, G.active.speed); }
  out.van = { maxKmh: +(vmax * 3.6).toFixed(1), fuel: +G.active.fuel.toFixed(3) };
  // walk + mount + exit (jauh dari hub supaya E tak ambil parcel)
  G.mode = 'walk';
  G.player.x = G.active.x + 40; G.player.z = G.active.z;
  G.active.x = G.player.x; G.active.z = G.player.z;
  G.pickupReady = false;
  g.interact();
  out.mountAfterE = G.mode;
  g.exitVehicle();
  out.exitAfterQ = G.mode;
  // petrol refill
  G.mode = 'drive'; G.activeType = 'bike'; G.active.fuel = 0.5;
  const p = city.petrol[0];
  G.active.x = p.x; G.active.z = p.z;
  for (let i = 0; i < 60 * 12; i++) G.update(1 / 60, { throttle: 0, steer: 0, brake: 0 }, i / 60);
  out.petrol = { fuelAfter: +G.active.fuel.toFixed(3), inPetrol: city.inPetrol(p.x, p.z) };
  // night end flow
  G.time = 199.9; G.update(0.2, { throttle: 0, steer: 0, brake: 0 }, 200);
  out.night = { over: G.over };
  return out;
});
console.log(JSON.stringify(r, null, 2));

// mobile
const page2 = await browser.newPage();
await page2.emulate({ viewport: { width: 844, height: 390, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' });
page2.on('pageerror', e => errs.push('M-PAGEERROR ' + e.message));
await page2.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load', timeout: 60000 });
await page2.waitForFunction(() => window.__game, { timeout: 60000 });
await page2.evaluate(() => window.__game.startGame());
await new Promise(r => setTimeout(r, 800));
const box = await page2.evaluate(() => {
  const b = document.querySelector('[data-mv="up"]').getBoundingClientRect();
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
});
await page2.touchscreen.touchStart(box.x, box.y);
await new Promise(r => setTimeout(r, 1500));
await page2.touchscreen.touchEnd();
const m = await page2.evaluate(() => {
  const g = window.__game;
  return { speed: +g.game.active.speed.toFixed(2), touchVisible: getComputedStyle(document.getElementById('touch')).display, overflowX: document.documentElement.scrollWidth > window.innerWidth, zoom: g.view.zoom };
});
console.log('mobile', JSON.stringify(m));
await page2.screenshot({ path: 'tools/shot_mobile.png' });
console.log('ERRORS:', errs.length ? errs.join('\n') : 'NONE');
await browser.close();
server.close();
process.exit(errs.length ? 1 : 0);
