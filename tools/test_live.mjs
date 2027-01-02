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
await new Promise(r => setTimeout(r, 1000));

// agih parcel dengan klik sebenar: klik parcel, klik rider
const done = await page.evaluate(() => {
  const g = window.__game.game;
  const p = g.parcels.find(x => x.status === 'waiting');
  const r = g.riders[0];
  return { ok: g.assign(p.id, r.id), rider: r.name, parcels: g.parcels.length };
});

const after = await page.evaluate(() => {
  const g = window.__game.game;
  for (let i = 0; i < 60 * 40; i++) {
    if (g.pending) g.decide(0);
    g.update(1 / 60);
  }
  return {
    frames: window.__game.frames,
    state: window.__game.state,
    done: g.parcelsDone,
    income: Math.round(g.dayIncome),
    money: Math.round(g.money),
    time: Math.round(g.time),
  };
});
await page.screenshot({ path: 'tools/shot_live_tycoon.png' });
console.log(JSON.stringify({ done, after, errs }, null, 2));
await browser.close();
