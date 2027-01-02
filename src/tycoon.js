// Ninja Express Tycoon — simulasi syarikat kurier (tanpa DOM)
import { CFG, VEH, RIDER_POOL, CUSTOMERS, BRAND, mulberry32, money } from './data.js';

const P = CFG.PITCH;
const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const rightOf = (d) => [-d[1], d[0]];
const angDiff = (a, b) => ((a - b + Math.PI * 3) % (Math.PI * 2)) - Math.PI;

export class Tycoon {
  constructor(city, seed = 1234) {
    this.city = city;
    this.rng = mulberry32(seed);
    this.reset();
  }

  reset() {
    this.day = 1;
    this.time = 0;                 // saat dalam hari
    this.running = false;
    this.over = false;
    this.money = 500;
    this.reputation = 70;          // 0..100
    this.level = 1;
    this.parcelsDone = 0;
    this.parcelsFailed = 0;
    this.dayIncome = 0;
    this.dayCost = 0;
    this.vehicles = {
      bike: { ...VEH.bike, owned: 1 },
      van: { ...VEH.van, owned: 0 },
      truck: { ...VEH.truck, owned: 0 },
    };
    this.riders = [];
    this.nextRiderId = 1;
    this.parcels = [];
    this.nextParcelId = 1;
    this.events = [];
    this.pending = null;           // keputusan menunggu
    this.log = [];
    this.floaters = [];
    this.traffic = [];
    this.hiredPool = [];
    this.showReport = false;
    this.report = null;
    this.cars = [];
    this.peds = [];
    this.spawnCars();
    this.spawnPeds();
    this.hire(0);
    this.hire(1);
    this.startDay();
  }

  get activeVehicle() { return this.vehicles.bike; }

  logMsg(t) {
    this.log.unshift({ day: this.day, text: t });
    if (this.log.length > 40) this.log.pop();
  }

  // ---------- TRAFIK & PEJALAN ----------
  spawnCars(n = 14) {
    const kinds = ['car', 'car', 'van', 'bike'];
    for (let i = 0; i < n; i++) {
      const i0 = Math.floor(this.rng() * (CFG.N + 1));
      const k0 = Math.floor(this.rng() * (CFG.N + 1));
      const dir = Math.floor(this.rng() * 4);
      const d = DIRS[dir], r = rightOf(d);
      const B = this.city.nodePos(i0, k0);
      this.cars.push({
        kind: kinds[Math.floor(this.rng() * kinds.length)],
        nodeI: i0, nodeK: k0, dir,
        pos: { x: B.x + r[0] * 5, z: B.z + r[1] * 5 },
        yaw: Math.atan2(d[0], d[1]),
        speed: 6 + this.rng() * 4,
        len: 16, wid: 8,
        color: ['#c0392b', '#2c3e50', '#7f8c8d', '#f1c40f', '#16a085', '#8e44ad'][Math.floor(this.rng() * 6)],
        path: [], stuck: 0, ghost: 0,
      });
    }
  }

  buildNext(car) {
    const d = DIRS[car.dir], r = rightOf(d);
    const B = this.city.nodePos(car.nodeI, car.nodeK);
    const cands = [];
    for (const cd of [car.dir, (car.dir + 3) % 4, (car.dir + 1) % 4]) {
      const ni = car.nodeI + DIRS[cd][0], nk = car.nodeK + DIRS[cd][1];
      if (ni >= 0 && ni <= CFG.N && nk >= 0 && nk <= CFG.N) cands.push(cd);
    }
    if (!cands.length) {
      car.dir = (car.dir + 2) % 4;
      const u = DIRS[car.dir];
      car.path = [{ x: B.x + rightOf(u)[0] * 5 + u[0] * P, z: B.z + rightOf(u)[1] * 5 + u[1] * P }];
      car.nodeI += u[0]; car.nodeK += u[1];
      return;
    }
    let nd = cands[0];
    if (cands.length > 1) {
      const roll = this.rng();
      nd = roll < 0.55 ? car.dir : roll < 0.78 ? (car.dir + 3) % 4 : (car.dir + 1) % 4;
      if (!cands.includes(nd)) nd = cands[0];
    }
    const d2 = DIRS[nd], r2 = rightOf(d2);
    if (nd === car.dir) {
      const Nn = this.city.nodePos(car.nodeI + d2[0], car.nodeK + d2[1]);
      car.path.push({ x: Nn.x + r2[0] * 5, z: Nn.z + r2[1] * 5, turn: 0 });
    } else {
      const C = { x: B.x + r[0] * 5 + r2[0] * 5, z: B.z + r[1] * 5 + r2[1] * 5 };
      const A = { x: B.x + r[0] * 5, z: B.z + r[1] * 5 };
      const E = { x: B.x + r2[0] * 5, z: B.z + r2[1] * 5 };
      const a0 = Math.atan2(A.z - C.z, A.x - C.x);
      const a1 = Math.atan2(E.z - C.z, E.x - C.x);
      const da = angDiff(a1, a0);
      for (let s = 1; s <= 4; s++) {
        const a = a0 + da * (s / 4);
        car.path.push({ x: C.x + Math.cos(a) * 5, z: C.z + Math.sin(a) * 5, turn: 1 });
      }
    }
    car.nodeI += d2[0]; car.nodeK += d2[1]; car.dir = nd;
  }

  updateTraffic(dt) {
    for (const car of this.cars) {
      if (!car.path.length) this.buildNext(car);
      const wp = car.path[0];
      const dx = wp.x - car.pos.x, dz = wp.z - car.pos.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      const targetYaw = Math.atan2(dx, dz);
      car.yaw += angDiff(targetYaw, car.yaw) * Math.min(1, dt * 5);
      let target = car.speed;
      if (wp.turn) target = Math.min(target, 4);
      for (const o of this.cars) {
        if (o === car) continue;
        const odx = o.pos.x - car.pos.x, odz = o.pos.z - car.pos.z;
        const f = odx * DIRS[car.dir][0] + odz * DIRS[car.dir][1];
        if (f > 0 && f < 12 && Math.abs(odx * -DIRS[car.dir][1] + odz * DIRS[car.dir][0]) < 3) {
          target = Math.min(target, Math.max(0, (f - 6) * 0.8));
        }
      }
      const step = Math.min(dist, target * dt + 0.001);
      car.pos.x += (dx / dist) * step;
      car.pos.z += (dz / dist) * step;
      if (dist <= step + 0.5) { car.path.shift(); if (!car.path.length) this.buildNext(car); }
    }
  }

  spawnPeds(n = 12) {
    for (let i = 0; i < n; i++) {
      const i0 = Math.floor(this.rng() * (CFG.N + 1));
      const k0 = Math.floor(this.rng() * (CFG.N + 1));
      const side = Math.floor(this.rng() * 4);
      const off = CFG.ROAD_W / 2 + 3;
      const x = side === 0 ? i0 * P + off : side === 1 ? i0 * P - off : i0 * P;
      const z = side === 2 ? k0 * P + off : side === 3 ? k0 * P - off : k0 * P;
      const p = {
        x, z, yaw: this.rng() * Math.PI * 2, target: { x, z },
        speed: 0.9 + this.rng() * 0.7, wait: 0, bob: this.rng() * 6,
        color: ['#3a6ea5', '#b5651d', '#8e44ad', '#27ae60', '#c0392b', '#34495e'][Math.floor(this.rng() * 6)],
        name: ['Pak Ali', 'Mak Timah', 'Abang Jais', 'Kak Piah', 'Pak Din', 'Mak Ngah', 'Abang Man', 'Kak Lin'][i % 8],
      };
      this.newPedTarget(p);
      this.peds.push(p);
    }
  }

  newPedTarget(p) {
    const B = this.city.bounds;
    const side = Math.floor(this.rng() * 4);
    const off = CFG.ROAD_W / 2 + 3;
    let tx = p.x, tz = p.z;
    if (side === 0) { tx = p.x + (this.rng() - 0.5) * 80; tz = p.z + 60; }
    else if (side === 1) { tx = p.x + (this.rng() - 0.5) * 80; tz = p.z - 60; }
    else if (side === 2) { tx = p.x + 60; tz = p.z + (this.rng() - 0.5) * 80; }
    else { tx = p.x - 60; tz = p.z + (this.rng() - 0.5) * 80; }
    p.target = { x: Math.min(B.max - 4, Math.max(B.min + 4, tx)), z: Math.min(B.max - 4, Math.max(B.min + 4, tz)) };
  }

  updatePeds(dt) {
    for (const p of this.peds) {
      if (p.wait > 0) { p.wait -= dt; continue; }
      const dx = p.target.x - p.x, dz = p.target.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d < 2) { p.wait = 1 + this.rng() * 4; this.newPedTarget(p); continue; }
      p.x += (dx / d) * p.speed * dt;
      p.z += (dz / d) * p.speed * dt;
      p.yaw = Math.atan2(dx, dz);
      p.bob += dt * 8;
    }
  }

  // ---------- RIDER ----------
  hire(poolIdx) {
    const t = RIDER_POOL.find((r, i) => i === poolIdx && !this.hiredPool.includes(i));
    const cand = RIDER_POOL[poolIdx];
    if (!cand || this.hiredPool.includes(poolIdx)) return null;
    const hub = this.city.hub;
    const r = {
      id: this.nextRiderId++, name: cand.name, speed: cand.speed, care: cand.care,
      wage: cand.wage, color: cand.color, trait: cand.trait,
      x: hub.x + (this.riders.length % 2 ? 8 : -8), z: hub.z + 10,
      yaw: 0, state: 'idle', morale: 80, parcels: [], path: [], carrying: 0,
      dayOff: false, breakTimer: 0,
    };
    this.hiredPool.push(poolIdx);
    this.riders.push(r);
    return r;
  }

  fire(riderId) {
    const i = this.riders.findIndex(r => r.id === riderId);
    if (i < 0) return false;
    const r = this.riders[i];
    for (const p of r.parcels) p.status = 'waiting';
    this.riders.splice(i, 1);
    this.logMsg(`${r.name} dibuang kerja`);
    return true;
  }

  // laluan ringkas: ikut grid jalan
  route(from, to) {
    const B = this.city.bounds;
    const gx = (v) => Math.round(v / P) * P;
    const pts = [];
    const ix = gx(from.x), iz = gx(from.z);
    pts.push({ x: ix, z: from.z });
    pts.push({ x: ix, z: iz });
    pts.push({ x: gx(to.x), z: iz });
    pts.push({ x: gx(to.x), z: to.z });
    pts.push({ x: to.x, z: to.z });
    return pts;
  }

  assign(parcelId, riderId) {
    const p = this.parcels.find(x => x.id === parcelId);
    const r = this.riders.find(x => x.id === riderId);
    if (!p || !r || p.status !== 'waiting' || r.dayOff || r.state === 'off' || r.state === 'break') return false;
    if (r.parcels.length >= CFG.CARRY_CAP) return false;
    p.status = 'assigned';
    p.riderId = r.id;
    r.parcels.push(p);
    if (r.state !== 'delivering') {
      r.state = 'delivering';
      r.path = this.route({ x: r.x, z: r.z }, p.dest.door);
    }
    this.logMsg(`${r.name} dihantar ke ${p.customer} (${p.zone})`);
    return true;
  }

  moveRider(r, dt) {
    if (!r.path.length) return true; // sampai
    const wp = r.path[0];
    const dx = wp.x - r.x, dz = wp.z - r.z;
    const dist = Math.hypot(dx, dz) || 0.001;
    const sp = r.speed * CFG.RIDER_SPEED_MULT;
    const step = Math.min(dist, sp * dt);
    r.x += (dx / dist) * step;
    r.z += (dz / dist) * step;
    r.yaw = Math.atan2(dx, dz);
    if (dist <= step + 0.6) r.path.shift();
    return r.path.length === 0;
  }

  // ---------- HARI ----------
  startDay() {
    this.time = 0;
    this.over = false;
    this.running = true;
    this.parcels = [];
    this.dayIncome = 0;
    this.dayCost = 0;
    this.pending = null;
    this.showReport = false;
    this.report = null;
    const count = CFG.PARCELS_BASE + Math.floor(this.reputation / 25);
    for (let i = 0; i < count; i++) {
      const dest = this.city.pickDestination();
      dest.name = CUSTOMERS[Math.floor(this.rng() * CUSTOMERS.length)];
      const fee = 14 + Math.floor(this.rng() * 12) + Math.floor(this.reputation / 10);
      this.parcels.push({
        id: this.nextParcelId++, dest, customer: dest.name,
        zone: 'ABCD'[Math.floor(this.rng() * 4)] + (1 + Math.floor(this.rng() * 5)),
        fee, status: 'waiting', riderId: null, age: 0,
      });
    }
    for (const r of this.riders) {
      r.state = 'idle'; r.parcels = []; r.path = []; r.dayOff = false; r.carrying = 0;
    }
    this.logMsg(`Hari ${this.day} — ${this.parcels.length} parcel masuk`);
  }

  finishParcel(r, p) {
    p.status = 'delivered';
    r.parcels = r.parcels.filter(x => x !== p);
    this.dayIncome += p.fee;
    this.money += p.fee;
    this.parcelsDone++;
    this.reputation = Math.min(100, this.reputation + 0.6);
    this.floaters.push({ x: p.dest.door.x, y: p.dest.door.z - 20, text: '+' + money(p.fee), col: '#7dffb0', t: 0, life: 1.3 });
    this.logMsg(`${p.customer} terima parcel — ${money(p.fee)}`);
    // jika masih ada parcel lain, pergi ke yang seterusnya
    if (r.parcels.length) {
      r.state = 'delivering';
      r.path = this.route({ x: r.x, z: r.z }, r.parcels[0].dest.door);
    } else {
      r.state = 'returning';
      r.path = this.route({ x: r.x, z: r.z }, { x: this.city.hub.x, z: this.city.hub.z });
    }
  }

  releaseRider(p) {
    if (!p) return;
    const r = this.riders.find(x => x.parcels[0] === p);
    if (!r) return;
    r.parcels = [];
    r.state = 'returning';
    r.path = this.route({ x: r.x, z: r.z }, { x: this.city.hub.x, z: this.city.hub.z });
  }

  // ---------- KEPUTUSAN / KEJADIAN ----------
  fireEvent(ev) {
    if (this.pending) return;
    this.pending = ev;
  }

  decide(optIdx) {
    const ev = this.pending;
    if (!ev) return null;
    const opt = ev.options[optIdx];
    this.pending = null;
    this.pendingTimer = 0;
    if (opt && opt.effect) opt.effect(this);
    // selesaikan parcel yang menunggu keputusan
    if (this.awaitParcel) {
      const p = this.awaitParcel;
      this.awaitParcel = null;
      p.awaiting = false;
      const r = this.riders.find(x => x.parcels[0] === p);
      if (r && p.status === 'assigned') this.finishParcel(r, p);
    }
    this.logMsg(`Keputusan: ${ev.title} → ${opt ? opt.label : '—'}`);
    return opt;
  }

  randomEvent() {
    if (this.pending) return;
    const roll = this.rng();
    const r = this.riders[Math.floor(this.rng() * this.riders.length)];
    if (!r) return;
    if (roll < 0.18) {
      // rider minta cuti
      this.fireEvent({
        icon: '🏖️',
        title: `${r.name} minta cuti`,
        text: `"Anak saya demam, boleh saya cuti hari ini?"`,
        options: [
          { label: 'Luluskan cuti', hint: 'Morale +10 · kurang seorang rider hari ini', effect: (g) => { g.releaseRider(r.parcels[0]); r.dayOff = true; r.state = 'off'; r.morale = Math.min(100, r.morale + 10); g.reputation = Math.max(0, g.reputation - 2); } },
          { label: 'Tolak — kerja dulu', hint: 'Morale −15', effect: (g) => { r.morale = Math.max(0, r.morale - 15); } },
        ],
      });
    } else if (roll < 0.32) {
      // pelanggan tiada di rumah
      const p = this.parcels.find(x => x.status === 'assigned');
      if (!p) return;
      this.fireEvent({
        icon: '🏠',
        title: `${p.customer} tiada di rumah`,
        text: `Rider sampai tapi tiada orang. Parcel ini macam mana?`,
        options: [
          { label: 'Cuba esok', hint: 'Parcel kembali ke senarai menunggu', effect: (g) => { p.status = 'waiting'; p.riderId = null; g.releaseRider(p); } },
          { label: 'Pulangkan ke hub', hint: 'Reputasi −2', effect: (g) => { p.status = 'failed'; g.reputation = Math.max(0, g.reputation - 2); g.releaseRider(p); } },
        ],
      });
    } else if (roll < 0.44) {
      // hujan lebat
      this.rain = 1;
      this.logMsg('Hujan lebat — rider bergerak perlahan');
    } else if (roll < 0.54) {
      // rider lambat
      this.fireEvent({
        icon: '⏰',
        title: `${r.name} lambat`,
        text: `Rider tersekat di jalan raya. Pelanggan mula marah.`,
        options: [
          { label: 'Minta maaf + diskaun RM5', hint: 'Reputasi +2', effect: (g) => { g.money -= 5; g.reputation = Math.min(100, g.reputation + 2); } },
          { label: 'Biar je', hint: 'Reputasi −4', effect: (g) => { g.reputation = Math.max(0, g.reputation - 4); } },
        ],
      });
    } else if (roll < 0.62) {
      // parcel rosak
      const p = this.parcels.find(x => x.status === 'assigned');
      if (!p) return;
      this.fireEvent({
        icon: '📦',
        title: `Parcel ${p.customer} rosak`,
        text: `Barang pecah masa hantar. Pelanggan minta ganti.`,
        options: [
          { label: 'Ganti rugi RM15', hint: 'Reputasi +3', effect: (g) => { g.money -= 15; g.reputation = Math.min(100, g.reputation + 3); } },
          { label: 'Tak layan', hint: 'Reputasi −8', effect: (g) => { g.reputation = Math.max(0, g.reputation - 8); } },
        ],
      });
    }
  }

  // ---------- KEMASKINI ----------
  update(dt) {
    if (!this.running || this.showReport) return;
    this.time += dt;
    this.updateTraffic(dt);
    this.updatePeds(dt);

    // rider bergerak + hantar
    for (const r of this.riders) {
      if (r.dayOff || r.state === 'off') continue;
      if (r.state === 'delivering' && r.parcels.length) {
        const p = r.parcels[0];
        if (p.awaiting) continue;             // tunggu keputusan pemain
        const arrived = this.moveRider(r, dt);
        if (arrived) {
          if (this.rng() < 0.22 && !this.pending) {
            p.awaiting = true;
            this.awaitParcel = p;
            this.randomEvent();
          } else {
            this.finishParcel(r, p);
          }
        }
      } else if (r.state === 'returning') {
        const back = this.moveRider(r, dt);
        if (back) { r.state = 'idle'; r.path = []; }
      }
    }

    // kejadian yang tak dijawab dalam 9 saat -> auto pilih pilihan pertama
    if (this.pending) {
      this.pendingTimer = (this.pendingTimer || 0) + dt;
      if (this.pendingTimer > 9) this.decide(0);
    } else this.pendingTimer = 0;

    // kejadian rawak setiap ~20–35 saat
    this.eventTimer = (this.eventTimer || 0) + dt;
    if (this.eventTimer > 30 + this.rng() * 20 && !this.pending) {
      this.eventTimer = 0;
      this.randomEvent();
    }

    // tamat hari
    if (this.time >= CFG.DAY_SECONDS) this.endDay();
  }

  endDay() {
    this.running = false;
    this.showReport = true;
    const wages = this.riders.reduce((a, r) => a + (r.dayOff ? 0 : r.wage), 0);
    const rent = CFG.RENT_BASE;
    const fuel = Math.round(this.dayIncome * 0.12);
    const cost = wages + rent + fuel;
    this.money -= cost;
    this.dayCost = cost;
    // gagal hantar
    let failed = 0;
    for (const p of this.parcels) {
      if (p.status !== 'delivered') { failed++; this.parcelsFailed++; this.reputation = Math.max(0, this.reputation - 1); }
    }
    this.report = {
      day: this.day, income: Math.round(this.dayIncome), wages, rent, fuel, cost,
      profit: Math.round(this.dayIncome - cost), done: this.parcels.filter(p => p.status === 'delivered').length,
      failed, money: Math.round(this.money), reputation: Math.round(this.reputation),
    };
    this.over = true;
    this.logMsg(`Hari ${this.day} tamat — untung ${money(this.report.profit)}`);
  }

  nextDay() {
    this.day++;
    this.showReport = false;
    this.report = null;
    this.rain = 0;
    this.startDay();
  }

  buyVehicle(type) {
    const v = this.vehicles[type];
    if (!v || v.owned >= 1) return false;
    if (this.money < v.cost) return false;
    this.money -= v.cost;
    v.owned = 1;
    this.logMsg(`Beli ${v.name}`);
    return true;
  }
}
