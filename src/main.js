// Kurier Kota 2D — gelung utama, input, HUD
import { CFG, VEH } from './data.js';
import { City } from './world.js';
import { CourierGame, money } from './game.js';
import { draw } from './draw.js';

const $ = (id) => document.getElementById(id);
const canvas = $('game');
const ctx = canvas.getContext('2d');

const city = new City(20270101);
const game = new CourierGame(city, 7);
const view = { camX: 0, camZ: 0, zoom: 1 };

let W = 0, H = 0, dpr = 1;
let state = 'menu';
let keys = {};
let touchMv = { up: false, down: false, left: false, right: false };
let last = performance.now();
let frames = 0;
let time = 0;
let hudTimer = 0;
let nightFactor = 0;

// ---------- audio ----------
const audio = {
  ctx: null,
  start() {
    if (this.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.28;
      this.master.connect(this.ctx.destination);
      // enjin
      this.osc = this.ctx.createOscillator();
      this.osc.type = 'sawtooth'; this.osc.frequency.value = 60;
      this.filter = this.ctx.createBiquadFilter();
      this.filter.type = 'lowpass'; this.filter.frequency.value = 700;
      this.gain = this.ctx.createGain(); this.gain.gain.value = 0;
      this.osc.connect(this.filter); this.filter.connect(this.gain); this.gain.connect(this.master);
      this.osc.start();
    } catch (e) { /* ignore */ }
  },
  engine(speed, throttle) {
    if (!this.ctx) return;
    const s = Math.min(1, Math.abs(speed) / 26);
    const f = 55 + s * 190 + (throttle ? 20 : 0);
    const n = this.ctx.currentTime;
    this.osc.frequency.setTargetAtTime(f, n, 0.06);
    this.filter.frequency.setTargetAtTime(400 + s * 1800, n, 0.08);
    this.gain.gain.setTargetAtTime(0.02 + s * 0.11 + (throttle ? 0.03 : 0), n, 0.1);
  },
  blip(f = 880, d = 0.12, type = 'sine', v = 0.1) {
    if (!this.ctx) return;
    const n = this.ctx.currentTime;
    const o = this.ctx.createOscillator(); o.type = type; o.frequency.value = f;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, n);
    g.gain.exponentialRampToValueAtTime(v, n + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, n + d);
    o.connect(g); g.connect(this.master);
    o.start(n); o.stop(n + d + 0.02);
  },
  horn() { this.blip(420, 0.3, 'square', 0.12); },
  coin() { this.blip(988, 0.09, 'square', 0.1); setTimeout(() => this.blip(1319, 0.16, 'square', 0.09), 70); },
  fail() { this.blip(300, 0.3, 'triangle', 0.1); },
};

// ---------- input ----------
addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  keys[e.code] = true;
  if (e.code === 'KeyE') interact();
  if (e.code === 'KeyQ') exitVehicle();
  if (e.code === 'KeyV') toggleView();
  if (e.code === 'KeyH') audio.horn();
  if (e.code === 'KeyR') respawn();
  if (e.code === 'Digit1') switchVehicle('bike');
  if (e.code === 'Digit2') switchVehicle('van');
});
addEventListener('keyup', (e) => { keys[e.code] = false; });

document.querySelectorAll('[data-mv]').forEach(el => {
  const k = el.dataset.mv;
  const on = (ev) => { ev.preventDefault(); touchMv[k] = true; el.classList.add('on'); };
  const off = (ev) => { ev.preventDefault(); touchMv[k] = false; el.classList.remove('on'); };
  el.addEventListener('pointerdown', on);
  el.addEventListener('pointerup', off);
  el.addEventListener('pointerleave', off);
  el.addEventListener('pointercancel', off);
});
$('btnE').addEventListener('pointerdown', (e) => { e.preventDefault(); interact(); });
$('btnQ').addEventListener('pointerdown', (e) => { e.preventDefault(); exitVehicle(); });

// ---------- UI ----------
function toast(msg, ms = 2200) {
  const el = $('toast');
  el.textContent = msg; el.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove('show'), ms);
}

function interact() {
  if (state !== 'play') return;
  // 1) ambil parcel di hub
  if (game.pickupReady && !game.carrying && !game.order) {
    const pl = game.mode === 'drive' ? game.active : game.player;
    if (Math.hypot(pl.x - game.pickup.x, pl.z - game.pickup.z) < 14) {
      game.pickupReady = false;
      game.carrying = true;
      game.player.parcel = true;
      toast('Parcel diambil — bawa ke gelang hijau');
      audio.blip(660);
      return;
    }
  }
  // 2) mula penghantaran
  if (game.pickupReady === false && game.carrying && !game.order) {
    game.startOrder();
    toast('Misi bermula — ikut anak panah hijau');
    audio.blip(880, 0.15, 'triangle', 0.12);
    return;
  }
  // 3) sahkan penghantaran
  if (game.order && game.mode === 'walk' && game.carrying) {
    const d = game.order.dest.door;
    if (Math.hypot(game.player.x - d.x, game.player.z - d.z) < 12) {
      const r = game.deliver();
      if (r.ok) { toast(`Dihantar! +${money(r.pay)}`); audio.coin(); }
      return;
    }
  }
  // 4) turun kenderaan / naik
  if (game.mode === 'drive') exitVehicle();
  else {
    const pl = game.player;
    let best = null, bd = 16;
    for (const k in game.vehicles) {
      const v = game.vehicles[k];
      const d = Math.hypot(pl.x - v.x, pl.z - v.z);
      if (d < bd) { bd = d; best = k; }
    }
    if (best) mountVehicle(best);
  }
}

function exitVehicle() {
  if (state !== 'play' || game.mode !== 'drive') return;
  const v = game.active;
  const left = { x: Math.cos(v.yaw), z: -Math.sin(v.yaw) };
  let px = v.x + left.x * 6, pz = v.z + left.z * 6;
  if (city.collide(px, pz, 4, 4)) { px = v.x - left.x * 6; pz = v.z - left.z * 6; }
  if (city.collide(px, pz, 4, 4)) { px = v.x; pz = v.z; }
  game.player.x = px; game.player.z = pz; game.player.yaw = v.yaw;
  game.mode = 'walk';
  toast('Turun kenderaan');
}

function mountVehicle(type) {
  const v = game.vehicles[type];
  const d = Math.hypot(game.player.x - v.x, game.player.z - v.z);
  if (d > 16) { game.player.x = v.x; game.player.z = v.z; }
  game.activeType = type;
  game.mode = 'drive';
  toast('Menunggang ' + v.name);
}

function switchVehicle(type) {
  if (state !== 'play' || type === game.activeType) return;
  mountVehicle(type);
}

function respawn() {
  if (state !== 'play') return;
  if (game.mode === 'drive') {
    const v = game.active;
    const i = Math.round(v.x / CFG.PITCH), k = Math.round(v.z / CFG.PITCH);
    const cands = [[i * CFG.PITCH, v.z], [v.x, k * CFG.PITCH], [i * CFG.PITCH, k * CFG.PITCH]];
    let best = cands[0], bd = 1e9;
    for (const c of cands) { const d = Math.hypot(c[0] - v.x, c[1] - v.z); if (d < bd) { bd = d; best = c; } }
    v.x = best[0]; v.z = best[1]; v.speed = 0;
    toast('Kenderaan ditarik ke jalan');
  }
}

function toggleView() {
  view.zoom = view.zoom > 2.9 ? 2.6 : 3.6;
  toast(view.zoom > 2.9 ? 'Zum dekat' : 'Zum jauh');
}

function startGame() {
  game.reset();
  game.running = true;
  state = 'play';
  $('menu').classList.remove('show');
  $('end').classList.add('hidden');
  $('hud').classList.add('show');
  $('touch').classList.add('show');
  audio.start();
}

function nextNight() {
  game.nextNight();
  state = 'play';
  $('end').classList.add('hidden');
  $('hud').classList.add('show');
  toast('Malam ' + game.day);
}

// ---------- resize ----------
function resize() {
  W = window.innerWidth; H = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * dpr; canvas.height = H * dpr;
  canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  view.zoom = Math.max(2.4, Math.min(4.6, W / 360));
}
addEventListener('resize', resize);
resize();

// ---------- minimap ----------
const mm = $('minimap');
const mctx = mm.getContext('2d');
function drawMinimap() {
  const mw = mm.clientWidth, mh = mm.clientHeight;
  const B = city.bounds;
  const sc = mw / (B.max - B.min);
  mctx.clearRect(0, 0, mw, mh);
  mctx.fillStyle = 'rgba(10,16,24,.85)';
  mctx.fillRect(0, 0, mw, mh);
  // jalan
  mctx.strokeStyle = 'rgba(120,140,150,.7)';
  mctx.lineWidth = Math.max(1.5, CFG.ROAD_W * sc);
  for (let i = 0; i <= CFG.N; i++) {
    const p = (i * CFG.PITCH - B.min) * sc;
    mctx.beginPath(); mctx.moveTo(p, 0); mctx.lineTo(p, mh); mctx.stroke();
    mctx.beginPath(); mctx.moveTo(0, p); mctx.lineTo(mw, p); mctx.stroke();
  }
  // hub
  mctx.fillStyle = '#1f9d55';
  mctx.fillRect((city.hub.x - B.min) * sc - 3, (city.hub.z - B.min) * sc - 3, 6, 6);
  // destinasi
  if (game.order) {
    mctx.fillStyle = '#00ff88';
    mctx.beginPath();
    mctx.arc((game.order.marker.x - B.min) * sc, (game.order.marker.z - B.min) * sc, 3.5, 0, 7);
    mctx.fill();
  }
  // pemain
  const pl = game.mode === 'drive' ? game.active : game.player;
  mctx.save();
  mctx.translate((pl.x - B.min) * sc, (pl.z - B.min) * sc);
  mctx.rotate(-(pl.yaw || 0));
  mctx.fillStyle = '#fff';
  mctx.beginPath(); mctx.moveTo(0, -6); mctx.lineTo(4, 5); mctx.lineTo(-4, 5); mctx.closePath(); mctx.fill();
  mctx.restore();
}

// ---------- arrow ----------
const arr = $('arrow');
const actx = arr.getContext('2d');
function drawArrow() {
  const aw = arr.clientWidth, ah = arr.clientHeight;
  actx.clearRect(0, 0, aw, ah);
  let tx, tz;
  if (game.order) { tx = game.order.marker.x; tz = game.order.marker.z; }
  else if (game.pickupReady) { tx = game.pickup.x; tz = game.pickup.z; }
  else { tx = game.pickup.x; tz = game.pickup.z; }
  const pl = game.mode === 'drive' ? game.active : game.player;
  const dx = tx - pl.x, dz = tz - pl.z;
  const dist = Math.hypot(dx, dz);
  const yaw = pl.yaw || 0;
  const ang = Math.atan2(dx, dz) - yaw;
  actx.save();
  actx.translate(aw / 2, ah / 2);
  actx.rotate(-ang);
  actx.fillStyle = game.order ? '#00ff88' : '#1f9d55';
  actx.beginPath();
  actx.moveTo(0, -ah * 0.4);
  actx.lineTo(aw * 0.28, ah * 0.16);
  actx.lineTo(0, 0);
  actx.lineTo(-aw * 0.28, ah * 0.16);
  actx.closePath(); actx.fill();
  actx.restore();
  $('arrowDist').textContent = Math.round(dist) + ' m';
}

// ---------- loop ----------
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  time += dt;
  frames++;
  window.__err = window.__err || [];

  if (state === 'play') {
    const input = {
      throttle: (keys.KeyW || keys.ArrowUp || touchMv.up) ? 1 : 0,
      brake: (keys.KeyS || keys.ArrowDown || touchMv.down) ? 1 : 0,
      steer: ((keys.KeyD || keys.ArrowRight || touchMv.right) ? 1 : 0) - ((keys.KeyA || keys.ArrowLeft || touchMv.left) ? 1 : 0),
      fwd: (keys.KeyW || keys.ArrowUp || touchMv.up) ? 1 : 0,
      back: (keys.KeyS || keys.ArrowDown || touchMv.down) ? 1 : 0,
      left: (keys.KeyA || keys.ArrowLeft || touchMv.left) ? 1 : 0,
      right: (keys.KeyD || keys.ArrowRight || touchMv.right) ? 1 : 0,
    };
    game.update(dt, input, time);

    // kamera ikut pemain
    const pl = game.mode === 'drive' ? game.active : game.player;
    const targetX = pl.x + Math.sin(pl.yaw || 0) * 20;
    const targetZ = pl.z + Math.cos(pl.yaw || 0) * 20;
    view.camX += (targetX - view.camX) * Math.min(1, dt * 4);
    view.camZ += (targetZ - view.camZ) * Math.min(1, dt * 4);

    // HUD
    hudTimer -= dt;
    if (hudTimer <= 0) {
      hudTimer = 0.12;
      $('daytxt').textContent = 'Malam ' + game.day;
      const hh = 18 + game.time / CFG.NIGHT * 6;
      $('clocktxt').textContent = `${Math.floor(hh)}:${String(Math.floor((hh % 1) * 60)).padStart(2, '0')}`;
      $('moneytxt').textContent = money(game.money);
      $('lvltxt').textContent = 'Lv ' + game.level + ' · ' + game.rank;
      $('xptxt').textContent = game.xp + '/100';
      $('xpbar').style.width = game.xp + '%';
      $('orderstxt').textContent = game.ordersDone;
      $('spd').textContent = Math.round(Math.abs(game.mode === 'drive' ? game.active.speed : 0) * 3.6);
      $('speedbar').style.width = Math.min(100, Math.abs(game.mode === 'drive' ? game.active.speed : 0) / 26 * 100) + '%';
      $('fuelbar').style.width = (game.active.fuel * 100) + '%';
      $('fuelbar').className = 'fill fuel' + (game.active.fuel < 0.2 ? ' low' : '');
      $('dmgbar').style.width = (game.active.damage * 100) + '%';
      $('vehname').textContent = game.mode === 'drive' ? game.active.name : 'Berjalan kaki';
      // panel misi
      if (game.order) {
        $('orderTitle').textContent = 'Hantar parcel ke rumah ini';
        const d = game.order.dest.door;
        $('orderAddr').textContent = `Pintu ${Math.round(Math.hypot(d.x - pl.x, d.z - pl.z))} m · ${game.order.dest.color}`;
        $('orderTime').textContent = `${Math.floor(game.order.timeLeft / 60)}:${String(Math.floor(game.order.timeLeft % 60)).padStart(2, '0')}`;
      } else if (game.pickupReady) {
        $('orderTitle').textContent = 'Ambil parcel di hub';
        $('orderAddr').textContent = 'Tekan E untuk ambil parcel';
        $('orderTime').textContent = '—';
      } else if (game.carrying) {
        $('orderTitle').textContent = 'Mula penghantaran';
        $('orderAddr').textContent = 'Tekan E untuk mula';
        $('orderTime').textContent = '—';
      } else {
        $('orderTitle').textContent = 'Tiada misi';
        $('orderAddr').textContent = 'Ambil parcel di hub';
        $('orderTime').textContent = '—';
      }
      drawMinimap();
      drawArrow();
      audio.engine(game.mode === 'drive' ? game.active.speed : 0, input.throttle);
    }

    if (game.over) {
      state = 'end';
      $('hud').classList.remove('show');
      $('end').classList.remove('hidden');
      $('endsummary').innerHTML = `Malam ${game.day} tamat<br>Pendapatan: <b>${money(game.earnedTonight || 0)}</b><br>Hantaran: <b>${game.ordersDone}</b><br>Wang: <b>${money(game.money)}</b>`;
    }
  }

  draw(ctx, game, view, W, H, time);
}
window.__game = {
  city, game, view,
  get state() { return state; },
  get frames() { return frames; },
  startGame, nextNight, interact, exitVehicle, mountVehicle, switchVehicle,
  press(k) { keys[k] = true; }, release(k) { keys[k] = false; },
  setTime(v) { game.time = v; },
  setMoney(v) { game.money = v; },
};

requestAnimationFrame(frame);
