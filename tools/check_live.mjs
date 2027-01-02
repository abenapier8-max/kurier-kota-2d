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
page.on('requestfailed', r => errs.push('REQFAIL ' + r.url() + ' ' + (r.failure()?.errorText || '')));

await page.goto('https://abenapier8-max.github.io/kurier-kota-2d/', { waitUntil: 'load', timeout: 90000 });
await page.waitForFunction(() => window.__game, { timeout: 60000 });
const pre = await page.evaluate(() => ({ state: window.__game.state, menuShown: document.getElementById('menu').classList.contains('show'), hud: document.getElementById('hud').classList.contains('show') }));
await page.click('#btnStart');
await new Promise(r => setTimeout(r, 2500));
const post = await page.evaluate(() => {
  const g = window.__game;
  return {
    state: g.state, frames: g.frames, yard: !!g.yard,
    canvasSize: [document.getElementById('game').width, document.getElementById('game').height],
    calls: g.yard ? g.yard.renderer.info.render.calls : 0,
    tris: g.yard ? g.yard.renderer.info.render.triangles : 0,
    hud: document.getElementById('hud').classList.contains('show'),
    menuShown: document.getElementById('menu').classList.contains('show'),
  };
});
await page.screenshot({ path: 'tools/live_check.png' });
console.log(JSON.stringify({ pre, post, errs }, null, 2));
await browser.close();
