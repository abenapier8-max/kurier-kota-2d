import puppeteer from 'puppeteer-core';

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

await page.goto('https://abenapier8-max.github.io/kurier-kota-2d/', { waitUntil: 'load', timeout: 90000 });
await page.waitForFunction(() => window.__game, { timeout: 90000 });

const before = await page.evaluate(() => ({ state: window.__game.state }));
await page.click('#btnStart');
await new Promise(r => setTimeout(r, 1200));
const after = await page.evaluate(() => ({
  state: window.__game.state,
  frames: window.__game.frames,
  running: window.__game.game.running,
  hudShown: document.getElementById('hud').classList.contains('show'),
}));

await page.keyboard.down('KeyW');
await new Promise(r => setTimeout(r, 2000));
await page.keyboard.up('KeyW');
const moved = await page.evaluate(() => ({
  speed: +window.__game.game.active.speed.toFixed(2),
  x: +window.__game.game.active.x.toFixed(1),
  z: +window.__game.game.active.z.toFixed(1),
  cars: window.__game.game.cars.length,
  moving: window.__game.game.cars.filter(c => c.speed > 1).length,
}));

await page.screenshot({ path: 'tools/shot_live.png' });
console.log(JSON.stringify({ before, after, moved, errs }, null, 2));
await browser.close();
