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
await new Promise(r => setTimeout(r, 1800));

const r = await page.evaluate(() => {
  const g = window.__game.game;
  for (let i = 0; i < 60 * 60; i++) { if (g.pending) g.decide(0); g.update(1 / 60); }
  return {
    state: window.__game.state,
    yard: !!window.__game.yard,
    frames: window.__game.frames,
    notifs: g.notifs.length,
    unread: g.unreadCount(),
    tips: g.tips,
    reviews: g.reviews.length,
    hubUpgrades: g.hubUpgrades,
  };
});
await page.click('#notifBtn');
await new Promise(r => setTimeout(r, 500));
const ui = await page.evaluate(() => ({
  panelVisible: !document.getElementById('notifPanel').classList.contains('hidden'),
  rows: document.querySelectorAll('#nlist .nrow').length,
  ordersCollapsed: document.getElementById('ordersPanel').classList.contains('collapsed'),
}));
await page.click('#ordersToggle');
await new Promise(r => setTimeout(r, 300));
const col = await page.evaluate(() => document.getElementById('ordersPanel').classList.contains('collapsed'));
await page.screenshot({ path: 'tools/shot_live_notif.png' });
console.log(JSON.stringify({ r, ui, colAfterToggle: col, errs }, null, 2));
await browser.close();
