// Logik permainan — kurier 2D gaya pasar malam (tanpa DOM)
import { CFG, VEH, NAMES, mulberry32 } from './data.js';

const P = CFG.PITCH;
const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]]; // +Z, +X, -Z, -X
const rightOf = (d) => [-d[1], d[0]];
const angDiff = (a, b) => ((a - b + Math.PI * 3) % (Math.PI * 2)) - Math.PI;

export class CourierGame {
  constructor(city, seed = 7) {
    this.city = city;
    this.rng = mulberry32(seed);
    this.reset();
  }

  reset() {
    this.day = 1;
    this.time = 0;
    this.running = false;
    this.over = false;
    this.money = 120;
    this.xp = 0;
    this.level = 1;
    this.ordersDone = 0;
    this.onTime = 0;
    this.rank = 'Rookie';

    // roleplay
    this.player = { x: 0, z: 0, yaw: 0, moving: false, parcel: false, stamina: 100, name: 'Kau' };
    this.reviews = [];       // rating bintang setiap hantaran
    this.customers = [];     // pelanggan di destinasi (roleplay)
    this.dialogue = null;    // {name, line, t}
    this.upgrades = { enjin: 0, tayar: 0, radio: 0, lampu: 0 };
    this.rain = 0;           // 0..1
    this.radio = 0;          // stesen radio 0..2
    this.npcs = [];          // NPC bernama di jalan
    this.shop = null;        // kedai makan terdekat
    this.dayEvents = [];     // kejadian harian

    // kenderaan
    const hub = this.city.hub;
    this.vehicles = {
      bike: { ...VEH.bike, x: hub.x, z: hub.z + 6, yaw: Math.PI, speed: 0, steer: 0, fuel: 1, damage: 0, indicator: 0 },
      van: { ...VEH.van, x: hub.x + 4, z: hub.z + 26, yaw: Math.PI, speed: 0, steer: 0, fuel: 1, damage: 0, indicator: 0 },
    };
    this.activeType = 'bike';
    this.mode = 'drive'; // drive | walk

    // misi
    this.order = null;      // {dest, timeLeft, dist, marker}
    this.carrying = false;
    this.pickup = { x: hub.x, z: hub.z - 6 };  // parcel di hub
    this.pickupReady = true;
    this.drops = [];        // parcel yang menunggu di destinasi
    this.floaters = [];

    // trafik
    this.cars = [];
    this.peds = [];
    this.spawnTraffic();
    this.spawnPeds();

    this.combo = 0;
    this.lastServe = -99;
  }

  // ---------- ROLEPLAY ----------
  spawnCustomer(dest) {
    const lines = {
      happy: ['Terima kasih bang!', 'Cepat betul!', 'Esok beli lagi ya', 'Parcel selamat'],
      neutral: ['Okay, terima kasih.', 'Tq ya', 'Fine, thanks.'],
      late: ['Lambat sikit...', 'Dah nak pergi kerja', 'Next time cepat ya'],
    };
    const rating = this.order ? (this.order.timeLeft > this.order.dist / 26 * 0.4 ? 5 : this.order.timeLeft > 0 ? 4 : 3) : 5;
    const key = rating >= 4 ? 'happy' : rating === 3 ? 'late' : 'neutral';
    const c = {
      name: dest.name || NAMES[Math.floor(this.rng() * NAMES.length)],
      x: dest.door.x, z: dest.door.z + 10,
      line: lines[key][Math.floor(this.rng() * lines[key].length)],
      rating, t: 0,
    };
    this.customers.push(c);
    this.dialogue = { name: c.name, line: c.line, t: 0, life: 3.2 };
    this.reviews.push(rating);
    if (this.reviews.length > 20) this.reviews.shift();
    return c;
  }

  avgRating() {
    if (!this.reviews.length) return 0;
    return this.reviews.reduce((a, b) => a + b, 0) / this.reviews.length;
  }

  buyUpgrade(id) {
    const costs = { enjin: 60, tayar: 45, radio: 40, lampu: 35 };
    const lvl = this.upgrades[id] || 0;
    const cost = costs[id] * Math.pow(1.6, lvl);
    if (lvl >= 3 || this.money < cost) return { ok: false, cost, lvl };
    this.money -= cost;
    this.upgrades[id] = lvl + 1;
    if (id === 'enjin') { this.vehicles.bike.max *= 1.06; this.vehicles.van.max *= 1.06; }
    if (id === 'tayar') { this.vehicles.bike.accel *= 1.08; this.vehicles.van.accel *= 1.08; }
    this.floaters.push({ x: this.player.x, y: this.player.z - 40, text: id.toUpperCase() + ' Lv' + (lvl + 1), col: '#ffd35c', t: 0, life: 1.6 });
    return { ok: true, cost, lvl: lvl + 1 };
  }

  upgradeCost(id) {
    const costs = { enjin: 60, tayar: 45, radio: 40, lampu: 35 };
    return costs[id] * Math.pow(1.6, this.upgrades[id] || 0);
  }

  get active() { return this.vehicles[this.activeType]; }

  // ---------- TRAFIK ----------
  spawnTraffic(n = 26) {
    const kinds = ['car', 'car', 'car', 'van', 'bike'];
    for (let i = 0; i < n; i++) {
      const i0 = Math.floor(this.rng() * (CFG.N + 1));
      const k0 = Math.floor(this.rng() * (CFG.N + 1));
      const dir = Math.floor(this.rng() * 4);
      const kind = kinds[Math.floor(this.rng() * kinds.length)];
      const d = DIRS[dir], r = rightOf(d);
      const B = this.city.nodePos(i0, k0);
      this.cars.push({
        kind, nodeI: i0, nodeK: k0, dir,
        path: [{ x: B.x + r[0] * 5, z: B.z + r[1] * 5 }],
        pos: { x: B.x + r[0] * 5, z: B.z + r[1] * 5 },
        yaw: Math.atan2(d[0], d[1]),
        speed: 0, maxSpeed: 8 + this.rng() * 5,
        len: kind === 'van' ? 20 : kind === 'bike' ? 9 : 16,
        wid: kind === 'van' ? 9 : kind === 'bike' ? 5 : 8,
        color: ['#c0392b', '#2c3e50', '#7f8c8d', '#f1c40f', '#16a085', '#8e44ad'][Math.floor(this.rng() * 6)],
        stuck: 0, ghost: 0,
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
      for (let s = 1; s <= 5; s++) {
        const a = a0 + da * (s / 5);
        car.path.push({ x: C.x + Math.cos(a) * 5, z: C.z + Math.sin(a) * 5, turn: 1 });
      }
    }
    car.nodeI += d2[0]; car.nodeK += d2[1]; car.dir = nd;
  }

  updateTraffic(dt, t) {
    for (const car of this.cars) {
      if (!car.path.length) this.buildNext(car);
      const wp = car.path[0];
      const dx = wp.x - car.pos.x, dz = wp.z - car.pos.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      const targetYaw = Math.atan2(dx, dz);
      car.yaw += angDiff(targetYaw, car.yaw) * Math.min(1, dt * 6);

      let target = car.maxSpeed;
      if (wp.turn || car.path.length > 1) target = Math.min(target, 4.2);
      const d = DIRS[car.dir];
      const axis = d[0] !== 0 ? 'x' : 'z';
      const light = this.city.light(car.nodeI, car.nodeK, axis, t);
      if (car.ghost <= 0) {
        if ((light === 'red' || light === 'yellow') && dist < 16 && dist > 2) {
          target = Math.min(target, Math.max(0, (dist - 6) * 0.6));
        }
        for (const o of this.cars) {
          if (o === car) continue;
          const odx = o.pos.x - car.pos.x, odz = o.pos.z - car.pos.z;
          const f = odx * d[0] + odz * d[1];
          if (f > 0 && f < 14) {
            const side = Math.abs(odx * -d[1] + odz * d[0]);
            if (side < 3) target = Math.min(target, Math.max(0, (f - 6) * 0.8));
          }
        }
        const pl = this.mode === 'drive' ? this.active : this.player;
        const odx = pl.x - car.pos.x, odz = pl.z - car.pos.z;
        const f = odx * d[0] + odz * d[1];
        if (f > 0 && f < 13 && Math.abs(odx * -d[1] + odz * d[0]) < 2.5) target = Math.min(target, Math.max(0, (f - 5) * 0.8));
      }
      const acc = target > car.speed ? 3.5 : 8;
      car.speed += Math.sign(target - car.speed) * Math.min(Math.abs(target - car.speed), acc * dt);
      const step = Math.min(dist, car.speed * dt + 0.001);
      car.pos.x += (dx / dist) * step;
      car.pos.z += (dz / dist) * step;
      if (dist <= step + 0.5) { car.path.shift(); if (!car.path.length) this.buildNext(car); }

      if (target < 0.5 && car.speed < 0.3) {
        car.stuck += dt;
        if (car.stuck > 7) { car.ghost = 3; car.stuck = 0; }
      } else car.stuck = Math.max(0, car.stuck - dt * 0.5);
      if (car.ghost > 0) car.ghost -= dt;
    }
  }

  // ---------- PEJALAN KAKI ----------
  spawnPeds(n = 16) {
    const NAMES = ['Pak Ali', 'Mak Timah', 'Abang Jais', 'Kak Piah', 'Pak Din', 'Mak Ngah', 'Abang Man', 'Kak Lin', 'Pak Long', 'Mak Su', 'Pak Ngah', 'Abang Zul', 'Kak Ani', 'Pak Mat', 'Mak Jah', 'Abang Lan'];
    for (let i = 0; i < n; i++) {
      const i0 = Math.floor(this.rng() * (CFG.N + 1));
      const k0 = Math.floor(this.rng() * (CFG.N + 1));
      const side = Math.floor(this.rng() * 4);
      const off = RW_OFF();
      const x = side === 0 ? i0 * P + off : side === 1 ? i0 * P - off : i0 * P;
      const z = side === 2 ? k0 * P + off : side === 3 ? k0 * P - off : k0 * P;
      const p = {
        x, z, yaw: this.rng() * Math.PI * 2, target: { x, z },
        speed: 0.9 + this.rng() * 0.7, wait: 0, bob: this.rng() * 6,
        color: ['#3a6ea5', '#b5651d', '#8e44ad', '#27ae60', '#c0392b', '#34495e'][Math.floor(this.rng() * 6)],
        name: NAMES[i % NAMES.length],
      };
      this.newPedTarget(p);
      this.peds.push(p);
    }
  }

  newPedTarget(p) {
    const B = this.city.bounds;
    const side = Math.floor(this.rng() * 4);
    const off = RW_OFF();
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

  // ---------- KENDERAAN PEMAAIN ----------
  updateVehicle(dt, input) {
    const v = this.active;
    const steerTarget = (input.steer || 0) * v.steer;
    v.steer += (steerTarget - v.steer) * Math.min(1, dt * 7);

    let accel = 0;
    if (input.throttle > 0 && v.fuel > 0) {
      const frac = Math.min(1, Math.max(0, v.speed) / v.max);
      accel += v.accel * input.throttle * (1 - frac) * (1 - frac * 0.25);
      v.fuel = Math.max(0, v.fuel - v.fuelUse * dt * (0.4 + Math.abs(input.throttle)));
    }
    if (input.brake > 0) {
      if (v.speed > 0.2) accel -= v.brake * input.brake;
      else accel -= v.accel * 0.3 * input.brake;
    }
    accel -= 0.00018 * v.speed * Math.abs(v.speed) + 0.05 * Math.sign(v.speed);
    v.speed += accel * dt;
    if (v.speed > v.max) v.speed = v.max;
    if (v.speed < -v.max * 0.32) v.speed = -v.max * 0.32;
    if (Math.abs(v.speed) < 0.02 && input.throttle === 0) v.speed = 0;

    // pusing (model kereta: kadar pusing ikut kelajuan)
    const turn = (v.speed / (v.len * 0.9)) * Math.tan(v.steer);
    const damp = 1 / (1 + Math.abs(v.speed) * 0.03);
    v.yaw += turn * dt * damp;

    const nx = v.x + Math.sin(v.yaw) * v.speed * dt;
    const nz = v.z + Math.cos(v.yaw) * v.speed * dt;
    const hit = this.city.collide(nx, nz, v.wid, v.len);
    if (hit) {
      if (!this.city.collide(nx, v.z, v.wid, v.len)) v.x = nx;
      else if (!this.city.collide(v.x, nz, v.wid, v.len)) v.z = nz;
      v.speed *= -0.25;
      v.damage = Math.min(1, v.damage + Math.min(0.05, Math.abs(v.speed) * 0.004));
    } else { v.x = nx; v.z = nz; }

    // signal
    v.indicator = input.steer > 0.1 ? 1 : input.steer < -0.1 ? -1 : 0;
  }

  // ---------- PEMAAIN BERJALAN ----------
  updatePlayerFoot(dt, input) {
    const p = this.player;
    const sp = 8.5;
    let mx = (input.right || 0) - (input.left || 0);
    let mz = (input.back || 0) - (input.fwd || 0);
    const len = Math.hypot(mx, mz);
    p.moving = len > 0.01;
    if (p.moving) {
      mx /= len; mz /= len;
      const nx = p.x + mx * sp * dt;
      const nz = p.z + mz * sp * dt;
      if (!this.city.circleCollide(nx, p.z, 2.5)) p.x = nx;
      if (!this.city.circleCollide(p.x, nz, 2.5)) p.z = nz;
      const ty = Math.atan2(mx, mz);
      p.yaw += angDiff(ty, p.yaw) * Math.min(1, dt * 9);
    }
    const B = this.city.bounds;
    p.x = Math.min(B.max - 2, Math.max(B.min + 2, p.x));
    p.z = Math.min(B.max - 2, Math.max(B.min + 2, p.z));
  }

  // ---------- MISI ----------
  startOrder() {
    const dest = this.city.pickDestination();
    dest.name = NAMES[Math.floor(this.rng() * NAMES.length)];
    const from = this.mode === 'drive' ? this.active : this.player;
    const dist = Math.hypot(dest.door.x - from.x, dest.door.z - from.z);
    this.order = { dest, timeLeft: CFG.PATIENCE, dist, marker: { x: dest.door.x, z: dest.door.z } };
    this.carrying = true;
    this.player.parcel = true;
    this.drops.push({ x: dest.door.x, z: dest.door.z, delivered: false });
    return this.order;
  }

  deliver() {
    if (!this.order) return { ok: false, why: 'no-order' };
    const o = this.order;
    const late = o.timeLeft <= 0 ? -6 : 0;
    const dmgPen = Math.round(this.active.damage * 18);
    const pay = Math.max(6, 20 + Math.round(o.dist * 0.06) + late - dmgPen);
    this.money += pay;
    this.earnedTonight = (this.earnedTonight || 0) + pay;
    this.ordersDone++;
    if (late === 0) this.onTime++;
    this.xp += 28;
    while (this.xp >= 100) { this.xp -= 100; this.level++; }
    this.rank = this.level < 3 ? 'Rookie' : this.level < 6 ? 'Penghantar' : this.level < 10 ? 'Ketua Kurier' : 'Legenda';
    this.carrying = false;
    this.player.parcel = false;
    const d = this.drops[this.drops.length - 1];
    if (d) d.delivered = true;
    this.spawnCustomer(o.dest);
    this.floaters.push({ x: o.dest.door.x, y: o.dest.door.z - 30, text: '+' + money(pay), col: '#7dffb0', t: 0, life: 1.4 });
    this.order = null;
    for (const k in this.vehicles) this.vehicles[k].damage = 0;
    return { ok: true, pay, late };
  }

  // ---------- LOOP ----------
  update(dt, input, t) {
    if (!this.running || this.over) return;
    this.time += dt;

    if (this.mode === 'drive') this.updateVehicle(dt, input);
    else this.updatePlayerFoot(dt, input);

    this.updateTraffic(dt, t);
    this.updatePeds(dt);

    // pengisian minyak
    const pl = this.mode === 'drive' ? this.active : this.player;
    const inPetrol = this.city.inPetrol(pl.x, pl.z);
    if (inPetrol && this.mode === 'drive' && this.active.fuel < 1) {
      this.active.fuel = Math.min(1, this.active.fuel + dt * 0.06);
    }

    // masa misi
    if (this.order) {
      this.order.timeLeft -= dt;
      if (this.order.timeLeft <= 0) {
        this.failOrder('Masa tamat');
      }
    }

    // teks terapung
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.t += dt;
      if (f.t > f.life) this.floaters.splice(i, 1);
    }

    // roleplay: pelanggan + dialog + stamina
    for (let i = this.customers.length - 1; i >= 0; i--) {
      const c = this.customers[i];
      c.t += dt;
      if (c.t > 6) this.customers.splice(i, 1);
    }
    if (this.dialogue) {
      this.dialogue.t += dt;
      if (this.dialogue.t > this.dialogue.life) this.dialogue = null;
    }
    // stamina turun bila berjalan, pulih bila memandu
    if (this.mode === 'walk' && this.player.moving) this.player.stamina = Math.max(0, this.player.stamina - dt * 2.2);
    else if (this.mode === 'drive') this.player.stamina = Math.min(100, this.player.stamina + dt * 6);
    else this.player.stamina = Math.min(100, this.player.stamina + dt * 3);

    // kejadian harian: 1 kejadian setiap malam
    if (!this.dayEvents.length && this.time > 2) {
      const evs = [
        { id: 'hujan', text: 'Hujan rezeki — parcel basah, hati-hati' },
        { id: 'cuti', text: 'Hujung minggu — lebih ramai pelanggan' },
        { id: 'pesta', text: 'Pesta kampung — orang berkumpul' },
        { id: 'biasa', text: 'Malam biasa — tiada kejadian' },
      ];
      const ev = evs[Math.floor(this.rng() * evs.length)];
      this.dayEvents.push(ev);
      this.eventText = ev.text;
      if (ev.id === 'cuti') this.eventBonus = 1.2;
      else if (ev.id === 'pesta') this.eventBonus = 1.1;
      else this.eventBonus = 1;
      if (ev.id === 'hujan') this.rainTarget = 1; else this.rainTarget = 0;
    }
    // hujan lembut masuk/keluar
    if (this.rainTarget === undefined) this.rainTarget = 0;
    this.rain += (this.rainTarget - this.rain) * Math.min(1, dt * 0.5);
    // dialog NPC bila pemain berdekatan (berjalan)
    if (this.mode === 'walk' && !this.dialogue) {
      for (const p of this.peds) {
        if (Math.hypot(p.x - this.player.x, p.z - this.player.z) < 14 && p.speed > 0) {
          const lines = ['Kerja lagi bang?', 'Parcel saya dah sampai ke?', 'Hati-hati jalan raya', 'Selamat malam', 'Cepat betul abang ni'];
          this.dialogue = { name: p.name, line: lines[Math.floor(this.rng() * lines.length)], t: 0, life: 2.6 };
          p.speed = 0;
          break;
        }
      }
    }

    // kitaran malam: 0 = awal malam, 1 = lewat malam
    this.night = Math.min(1, this.time / CFG.NIGHT);
    // masa malam
    if (this.time >= CFG.NIGHT) { this.over = true; this.running = false; }
  }
  failOrder(reason) {
    this.order = null;
    this.carrying = false;
    this.player.parcel = false;
    this.lostTonight = (this.lostTonight || 0) + 1;
    this.floaters.push({ x: this.player.x, y: this.player.z - 30, text: 'GAGAL: ' + reason, col: '#ff6b6b', t: 0, life: 1.8 });
  }

  buyFuel() {
    const v = this.active;
    if (v.fuel >= 0.999) return { ok: false, why: 'full' };
    const cost = Math.ceil((1 - v.fuel) * 30);
    if (this.money < cost) return { ok: false, why: 'poor', cost };
    this.money -= cost;
    v.fuel = 1;
    return { ok: true, cost };
  }

  nextNight() {
    this.day++;
    this.time = 0;
    this.over = false;
    this.running = true;
    this.lostTonight = 0;
    this.order = null;
    this.carrying = false;
    this.player.parcel = false;
    this.drops = [];
    this.combo = 0;
  }
}

function RW_OFF() { return CFG.ROAD_W / 2 + 3; }

export function money(n) { return 'RM' + n.toFixed(2); }
