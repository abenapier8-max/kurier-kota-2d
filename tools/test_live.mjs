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
await page.click('#btnStart');
await new Promise(r => setTimeout(r, 2000));

// main 1 hari penuh dengan auto-agih (macam pemain rajin)
const day = await page.evaluate(() => {
  const g = window.__game.game;
  let events = 0, assigned = 0;
  for (let i = 0; i < 60 * 230; i++) {
    for (const p of g.parcels) {
      if (p.status !== 'waiting') continue;
      const r = g.riders.find(x => x.state === 'idle' && !x.dayOff);
      if (r && g.assign(p.id, r.id)) assigned++;
    }
    if (g.pending) { g.decide(0); events++; }
    g.update(1 / 60);
    if (g.showReport) break;
  }
  return { assigned, events, done: g.parcelsDone, report: g.report };
});
const live = await page.evaluate(() => ({
  frames: window.__game.frames,
  state: window.__game.state,
  yard: !!window.__game.yard,
  calls: window.__game.yard ? window.__game.yard.renderer.info.render.calls : 0,
}));
await page.screenshot({ path: 'tools/shot_live_3d.png' });
console.log(JSON.stringify({ day, live, errs }, null, 2));
await browser.close();
