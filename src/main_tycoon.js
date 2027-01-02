// Ninja Express Tycoon — gelung utama, UI, input (babak 3D)
import { CFG, VEH, RIDER_POOL, money } from './data.js';
import { Tycoon } from './tycoon.js';
import { Yard3D } from './scene3d.js';

const $ = (id) => document.getElementById(id);
const canvas = $('game');

const game = new Tycoon(1234);
let yard = null;
let state = 'menu';
let last = performance.now();
let frames = 0;
let time = 0;
let hudTimer = 0;
let selectedParcel = null;
let tab = 'fleet';
let modalOpen = false;

// ---------- audio ----------
const audio = {
  ctx: null,
  start() {
    if (this.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.25;
      this.master.connect(this.ctx.destination);
    } catch (e) { /* ignore */ }
  },
  blip(f = 880, d = 0.12, v = 0.1) {
    if (!this.ctx) return;
    const n = this.ctx.currentTime;
    const o = this.ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, n);
    g.gain.exponentialRampToValueAtTime(v, n + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, n + d);
    o.connect(g); g.connect(this.master);
    o.start(n); o.stop(n + d + 0.02);
  },
  coin() { this.blip(988, 0.09, 0.1); setTimeout(() => this.blip(1319, 0.16, 0.09), 70); },
};

function toast(msg, ms = 2200) {
  const el = $('toast');
  el.textContent = msg; el.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove('show'), ms);
}

// ---------- UI: parcel ----------
function renderParcels() {
  const host = $('plist');
  host.innerHTML = '';
  $('pcount').textContent = game.parcels.length;
  for (const p of game.parcels) {
    const d = document.createElement('div');
    d.className = 'prow' + (selectedParcel === p.id ? ' sel' : '');
    d.innerHTML = `<span class="st ${p.status}">${p.status === 'waiting' ? 'menunggu' : p.status === 'assigned' ? 'dihantar' : p.status === 'delivered' ? 'siap' : 'gagal'}</span><span>${p.customer}</span><span style="color:var(--dim);font-size:10px">${p.zone}</span><span class="fee">${money(p.fee)}</span>`;
    d.addEventListener('click', () => {
      if (p.status !== 'waiting') return;
      selectedParcel = selectedParcel === p.id ? null : p.id;
      renderParcels();
      if (selectedParcel) toast('Pilih rider di panel kanan');
    });
    host.appendChild(d);
  }
}

function renderRiders() {
  const host = $('rlist');
  host.innerHTML = '';
  $('ridertxt').textContent = game.riders.length;
  for (const r of game.riders) {
    const d = document.createElement('div');
    d.className = 'rrow';
    const st = r.state === 'off' ? 'cuti' : r.state === 'away' ? 'dalam perjalanan' : r.state === 'to-bike' ? 'ambil' : r.state === 'back' ? 'balik' : 'sedia';
    d.innerHTML = `<span class="nm" style="color:${r.color}">${r.name}</span><span class="sts">${st}</span><span class="mor">♥${Math.round(r.morale)}</span>`;
    d.addEventListener('click', () => {
      if (!selectedParcel) { toast('Pilih parcel dulu'); return; }
      const ok = game.assign(selectedParcel, r.id);
      if (ok) { audio.blip(660); selectedParcel = null; renderParcels(); toast(`${r.name} dihantar`); }
      else toast(r.state !== 'idle' ? `${r.name} sedang sibuk` : 'Tak boleh agih');
    });
    host.appendChild(d);
  }
}

// ---------- UI: modal urus ----------
function openManage(t = null) {
  modalOpen = true;
  $('manage').classList.remove('hidden');
  if (t) tab = t;
  renderManage();
}
function closeManage() {
  modalOpen = false;
  $('manage').classList.add('hidden');
}

function renderManage() {
  document.querySelectorAll('.mtab').forEach(b => b.classList.toggle('on', b.dataset.mt === tab));
  const host = $('mbody');
  host.innerHTML = '';
  if (tab === 'fleet') {
    for (const key of ['bike', 'van', 'truck']) {
      const v = game.vehicles[key];
      const row = document.createElement('div');
      row.className = 'frow';
      row.innerHTML = `<div class="fn"><b>${v.emoji} ${v.name}</b><span>Kapasiti ${v.cap} · ${money(v.cost)}</span></div>`;
      if (v.owned) {
        const s = document.createElement('span'); s.className = 'own'; s.textContent = 'DIMILIKI'; row.appendChild(s);
      } else {
        const b = document.createElement('button');
        b.textContent = money(v.cost);
        b.disabled = game.money < v.cost;
        b.addEventListener('click', () => {
          if (game.buyVehicle(key)) { audio.coin(); toast(v.name + ' dibeli'); renderManage(); }
          else toast('Wang tak cukup');
        });
        row.appendChild(b);
      }
      host.appendChild(row);
    }
  } else if (tab === 'hire') {
    RIDER_POOL.forEach((c, i) => {
      if (game.hiredPool.includes(i)) return;
      const row = document.createElement('div');
      row.className = 'frow';
      row.innerHTML = `<div class="fn"><b>${c.name}</b><span>Laju ${c.speed} · Jaga ${c.care} · Gaji ${money(c.wage)}/hari · ${c.trait}</span></div>`;
      const b = document.createElement('button');
      b.textContent = 'UPAH';
      b.addEventListener('click', () => {
        const r = game.hire(i);
        if (r) { audio.blip(700); toast(`${r.name} diupah`); renderManage(); renderRiders(); }
      });
      row.appendChild(b);
      host.appendChild(row);
    });
  } else if (tab === 'riders') {
    for (const r of game.riders) {
      const row = document.createElement('div');
      row.className = 'frow';
      row.innerHTML = `<div class="fn"><b>${r.name}</b><span>Laju ${r.speed} · Jaga ${r.care} · Gaji ${money(r.wage)} · Morale ${Math.round(r.morale)} · ${r.trait} · ${r.trips} trip</span></div>`;
      const tr = document.createElement('button');
      tr.textContent = r.training >= 3 ? 'LATIHAN MAX' : 'LATIH RM120';
      tr.disabled = r.training >= 3 || game.money < 120;
      tr.style.background = '#2980b9'; tr.style.color = '#fff';
      tr.addEventListener('click', () => {
        if (game.trainRider(r.id)) { audio.coin(); toast(`${r.name} habis latihan`); renderManage(); renderRiders(); }
        else toast('Wang tak cukup / latihan penuh');
      });
      row.appendChild(tr);
      const ad = document.createElement('button');
      ad.textContent = r.advanceTaken ? 'DAH' : 'ADV';
      ad.disabled = !!r.advanceTaken || game.money < r.wage;
      ad.style.background = '#8e44ad'; ad.style.color = '#fff';
      ad.addEventListener('click', () => {
        if (game.giveAdvance(r.id)) { audio.coin(); toast(`Gaji awal ${r.name}`); renderManage(); renderRiders(); }
      });
      row.appendChild(ad);
      const b = document.createElement('button');
      b.textContent = 'BUANG';
      b.style.background = '#c0392b'; b.style.color = '#fff';
      b.addEventListener('click', () => {
        game.fire(r.id); toast(`${r.name} dibuang`); renderManage(); renderRiders();
      });
      row.appendChild(b);
      host.appendChild(row);
    }
  } else if (tab === 'hub') {
    for (const id of ['gudang', 'autoSort', 'rehat']) {
      const info = game.hubUpgradeInfo(id);
      const lvl = game.hubUpgrades[id] || 0;
      const maxed = lvl >= info.max;
      const row = document.createElement('div');
      row.className = 'frow';
      row.innerHTML = `<div class="fn"><b>${info.name} <span style="color:var(--grn)">Lv ${lvl}/${info.max}</span></b><span>${info.desc}</span></div>`;
      const b = document.createElement('button');
      b.textContent = maxed ? 'MAX' : money(info.cost);
      b.disabled = maxed || game.money < info.cost;
      b.addEventListener('click', () => {
        if (game.buyHubUpgrade(id)) { audio.coin(); toast(`${info.name} dibina`); renderManage(); }
        else toast('Wang tak cukup');
      });
      row.appendChild(b);
      host.appendChild(row);
    }
  } else if (tab === 'log') {
    for (const l of game.log) {
      const d = document.createElement('div');
      d.className = 'lrow';
      d.textContent = `Hari ${l.day} — ${l.text}`;
      host.appendChild(d);
    }
  }
}

// ---------- UI: notifikasi ----------
let notifOpen = true;
function renderNotifs() {
  const n = game.unreadCount();
  $('notifCount').textContent = n;
  $('notifCount').classList.toggle('hidden', n === 0);
  const host = $('nlist');
  host.innerHTML = '';
  if (!game.notifs.length) {
    host.innerHTML = '<div class="nrow"><span class="nx">Belum ada notifikasi</span></div>';
    return;
  }
  for (const it of game.notifs) {
    const d = document.createElement('div');
    d.className = 'nrow' + (it.read ? '' : ' unread');
    d.innerHTML = `<span class="ni">${it.icon}</span><span class="nb"><span class="nt">${it.title}</span><br><span class="nx">${it.text}</span></span><span class="ntime">H${it.day} ${Math.floor(it.time / CFG.DAY_SECONDS * 12 + 8)}:${String(Math.floor((it.time / CFG.DAY_SECONDS * 12 + 8) % 1 * 60)).padStart(2, '0')}</span>`;
    d.addEventListener('click', () => { game.markRead(it.id); renderNotifs(); });
    host.appendChild(d);
  }
}

// ---------- panel tutup/buka ----------
function togglePanel(el) {
  const collapsed = el.classList.toggle('collapsed');
  const btn = el.querySelector('.panelbtn');
  if (btn) btn.textContent = collapsed ? '▸' : '▾';
  return collapsed;
}

// ---------- UI: kejadian (popup tycoon) ----------
let evShown = null;
function renderEvent() {
  const ev = game.pending;
  if (!ev) { $('eventmodal').classList.add('hidden'); evShown = null; return; }
  if (evShown === ev) return;
  evShown = ev;
  $('eventmodal').classList.remove('hidden');
  $('evicon').textContent = ev.icon || '📦';
  $('evtitle').textContent = ev.title;
  $('evtext').textContent = ev.text;
  const host = $('evopts');
  host.innerHTML = '';
  ev.options.forEach((opt, i) => {
    const b = document.createElement('button');
    b.className = 'evopt';
    b.innerHTML = `<span class="evlabel">${opt.label}</span><span class="evhint">${opt.hint || ''}</span>`;
    b.addEventListener('click', () => {
      game.decide(i);
      audio.blip(520);
      $('eventmodal').classList.add('hidden');
      evShown = null;
      renderParcels(); renderRiders();
    });
    host.appendChild(b);
  });
}

// ---------- UI: laporan ----------
function renderReport() {
  const r = game.report;
  if (!r) return;
  $('report').classList.remove('hidden');
  $('rbody').innerHTML = `
  Hari <b>${r.day}</b><br>
  Pendapatan: <b>${money(r.income)}</b><br>
  Tip: <b>${money(r.tips || 0)}</b><br>
  Gaji rider: <span class="neg">-${money(r.wages)}</span><br>
  Sewa hub: <span class="neg">-${money(r.rent)}</span><br>
  Minyak: <span class="neg">-${money(r.fuel)}</span><br>
  <b>Untung: <span class="${r.profit >= 0 ? 'pos' : 'neg'}">${money(r.profit)}</span></b><br>
  Parcel siap: <b>${r.done}</b> · gagal: <b>${r.failed}</b><br>
  Review purata: <b>★ ${r.avgReview || '—'}</b><br>
  Reputasi: <b>${r.reputation}</b> · Wang: <b>${money(r.money)}</b>
  `;
}

// ---------- butang ----------
$('btnStart').addEventListener('click', startGame);
$('btnNextDay').addEventListener('click', nextDay);
$('btnManage').addEventListener('click', () => openManage('fleet'));
$('mclose').addEventListener('click', closeManage);
$('btnM').addEventListener('pointerdown', (e) => { e.preventDefault(); openManage('fleet'); });
// notifikasi
$('notifBtn').addEventListener('click', () => {
  const p = $('notifPanel');
  p.classList.toggle('hidden');
  if (!p.classList.contains('hidden')) { game.markAllRead(); renderNotifs(); }
});
$('notifReadAll').addEventListener('click', (e) => { e.stopPropagation(); game.markAllRead(); renderNotifs(); });
$('notifToggle').addEventListener('click', (e) => { e.stopPropagation(); togglePanel($('notifPanel')); });
$('ordersToggle').addEventListener('click', () => togglePanel($('ordersPanel')));
$('riderToggle').addEventListener('click', () => togglePanel($('riderPanel')));
$('btnReload').addEventListener('click', async () => {
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map(r => r.unregister()));
    }
    if (window.caches) {
      const keys = await caches.keys();
      await Promise.all(keys.map(k => caches.delete(k)));
    }
  } catch (e) { /* ignore */ }
  location.reload();
});
document.querySelectorAll('.mtab').forEach(b => b.addEventListener('click', () => { tab = b.dataset.mt; renderManage(); }));

function startGame() {
  if (!yard) {
    try {
      yard = new Yard3D(canvas);
      yard.resize(window.innerWidth, window.innerHeight);
    } catch (err) {
      console.error('3D gagal:', err);
      $('verline').textContent = 'WebGL tidak tersedia — cuba Chrome/Safari terkini';
      toast('WebGL tidak disokong pada pelayar ini');
      return;
    }
  }
  game.reset();
  state = 'play';
  $('menu').classList.remove('show');
  $('hud').classList.add('show');
  $('touch').classList.add('show');
  audio.start();
  renderParcels(); renderRiders(); renderNotifs();
  toast('Hari 1 bermula — agih parcel');
}

function nextDay() {
  $('report').classList.add('hidden');
  game.nextDay();
  state = 'play';
  renderParcels(); renderRiders();
  toast(`Hari ${game.day} — ${game.parcels.length} parcel`);
}

// ---------- resize ----------
addEventListener('resize', () => { if (yard) yard.resize(window.innerWidth, window.innerHeight); });

// ---------- loop ----------
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  time += dt;
  frames++;

  if (state === 'play') {
    if (!game.showReport) game.update(dt);
    hudTimer -= dt;
    if (hudTimer <= 0) {
      hudTimer = 0.15;
      $('daytxt').textContent = 'Hari ' + game.day;
      const hh = CFG.DAY_START + (game.time / CFG.DAY_SECONDS) * (CFG.DAY_END - CFG.DAY_START);
      $('clocktxt').textContent = `${String(Math.floor(hh)).padStart(2, '0')}:${String(Math.floor((hh % 1) * 60)).padStart(2, '0')}`;
      $('moneytxt').textContent = money(game.money);
      $('reptxt').textContent = Math.round(game.reputation);
      $('repbar').style.width = game.reputation + '%';
      $('donetxt').textContent = game.parcelsDone;
      $('weathertxt').textContent = game.weather + (game.rain ? ' 🌧' : '') + (game.flood ? ' 🌊' : '');
      renderParcels(); renderRiders(); renderEvent(); renderNotifs();
    }
    if (game.showReport) {
      state = 'report';
      renderReport();
    }
  }

  if (yard) {
    yard.update(dt, game, time);
    yard.render();
  }
}

window.__game = {
  game, audio,
  get yard() { return yard; },
  get state() { return state; },
  get frames() { return frames; },
  startGame, nextDay, openManage, closeManage,
};

if ('serviceWorker' in navigator) {
  addEventListener('load', () => {
    // Kalau halaman ini sudah dikawal SW lama, kita perlu muat semula sekali
    // bila SW baru ambil alih. Kalau tiada SW lama, JANGAN reload (elak reset).
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('./sw.js').then((reg) => {
      reg.update().catch(() => {});
      if (reg.waiting) reg.waiting.postMessage('skip-waiting');
      reg.addEventListener('updatefound', () => {
        const sw = reg.installing;
        if (!sw) return;
        sw.addEventListener('statechange', () => {
          if (sw.state === 'installed' && navigator.serviceWorker.controller) sw.postMessage('skip-waiting');
        });
      });
    }).catch(() => {});
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloaded) return;
      reloaded = true;
      location.reload();
    });
  });
}

requestAnimationFrame(frame);
