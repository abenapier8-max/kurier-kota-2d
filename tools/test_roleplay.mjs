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
await new Promise(r => setTimeout(r, 800));

const r = await page.evaluate(() => {
  const g = window.__game, G = g.game;
  const out = {};
  // 1) paksa penghantaran lengkap -> pelanggan + dialog + rating
  G.mode = 'walk';
  G.pickupReady = true;
  G.player.x = G.pickup.x; G.player.z = G.pickup.z;
  g.interact();
  g.interact();
  const door = G.order ? { ...G.order.dest.door } : null;
  G.player.x = door.x; G.player.z = door.z;
  g.interact();
  out.delivery = {
    customers: G.customers.length,
    dialogue: G.dialogue ? { name: G.dialogue.name, line: G.dialogue.line, rating: G.dialogue.rating } : null,
    reviews: G.reviews.length,
    avg: +G.avgRating().toFixed(2),
    money: +G.money.toFixed(2),
  };
  // 2) stamina turun bila berjalan
  G.mode = 'walk';
  G.player.stamina = 100;
  for (let i = 0; i < 60 * 10; i++) G.update(1 / 60, { fwd: 1, throttle: 0, steer: 0, brake: 0 }, i / 60);
  out.stamina = { afterWalk: +G.player.stamina.toFixed(1) };
  // 3) stamina pulih bila memandu
  G.mode = 'drive';
  for (let i = 0; i < 60 * 5; i++) G.update(1 / 60, { throttle: 0, steer: 0, brake: 0 }, i / 60);
  out.stamina.afterDrive = +G.player.stamina.toFixed(1);
  // 4) kejadian harian
  out.event = { text: G.eventText || null, bonus: G.eventBonus || 1 };
  // 5) radio
  g.press('KeyT');
  return out;
});
console.log(JSON.stringify(r, null, 2));

// 6) dialog NPC bila berdekatan
const npc = await page.evaluate(() => {
  const G = window.__game.game;
  G.mode = 'walk';
  G.dialogue = null;
  const p = G.peds[0];
  G.player.x = p.x; G.player.z = p.z;
  for (let i = 0; i < 120; i++) G.update(1 / 60, { fwd: 0, throttle: 0, steer: 0, brake: 0 }, i / 60);
  return G.dialogue ? { name: G.dialogue.name, line: G.dialogue.line } : null;
});
console.log('NPC dialog:', JSON.stringify(npc));
console.log('ERRORS:', errs.length ? errs.join('\n') : 'NONE');
await browser.close();
server.close();
process.exit(errs.length ? 1 : 0);
