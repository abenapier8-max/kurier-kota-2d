// Uji keadaan pengguna: profil lama (SW 2D) -> buka versi baru -> MULA mesti jalan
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

const URL = 'https://abenapier8-max.github.io/kurier-kota-2d/';
// lawatan 1: SW didaftarkan
await page.goto(URL, { waitUntil: 'load', timeout: 90000 });
await page.waitForFunction(() => window.__game, { timeout: 60000 });
await new Promise(r => setTimeout(r, 2500));
const first = await page.evaluate(() => ({
  controller: !!navigator.serviceWorker.controller,
  caches: typeof caches !== 'undefined' ? null : 'n/a',
}));
console.log('lawatan 1:', JSON.stringify(first));

// lawatan 2: macam pengguna buka semula (SW sudah kawal)
await page.goto(URL, { waitUntil: 'load', timeout: 90000 });
await page.waitForFunction(() => window.__game, { timeout: 60000 });
await new Promise(r => setTimeout(r, 1500));
const beforeClick = await page.evaluate(() => ({
  state: window.__game.state,
  controller: !!navigator.serviceWorker.controller,
}));
await page.click('#btnStart');
await new Promise(r => setTimeout(r, 2200));
const afterClick = await page.evaluate(() => {
  const g = window.__game;
  return {
    state: g.state,
    yard: !!g.yard,
    calls: g.yard ? g.yard.renderer.info.render.calls : 0,
    frames: g.frames,
    hud: document.getElementById('hud').classList.contains('show'),
    menuShown: document.getElementById('menu').classList.contains('show'),
  };
});
await page.screenshot({ path: 'tools/shot_after_sw.png' });
console.log('lawatan 2:', JSON.stringify({ beforeClick, afterClick, errs }, null, 2));
await browser.close();
