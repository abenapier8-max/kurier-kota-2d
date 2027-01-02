// Ninja Express Tycoon — simulasi (tanpa DOM, tanpa bandar)
import { CFG, VEH, RIDER_POOL, CUSTOMERS, ZONES, mulberry32, money } from './data.js';

const HUB = { x: 0, z: 0 };

export class Tycoon {
  constructor(seed = 1234) {
    this.rng = mulberry32(seed);
    this.reset();
  }

  reset() {
    this.day = 1;
    this.time = 0;
    this.running = false;
    this.over = false;
    this.showReport = false;
    this.report = null;
    this.money = 500;
    this.reputation = 70;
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
    this.log = [];
    this.floaters = [];
    this.pending = null;
    this.awaitParcel = null;
    this.hiredPool = [];
    this.eventTimer = 0;
    this.pendingTimer = 0;
    this.rain = 0;
    this.eventText = '';
    this.hire(0);
    this.hire(1);
    this.startDay();
  }

  logMsg(t) {
    this.log.unshift({ day: this.day, text: t });
    if (this.log.length > 40) this.log.pop();
  }

  // ---------- RIDER ----------
  hire(poolIdx) {
    const cand = RIDER_POOL[poolIdx];
    if (!cand || this.hiredPool.includes(poolIdx)) return null;
    const r = {
      id: this.nextRiderId++, name: cand.name, speed: cand.speed, care: cand.care,
      wage: cand.wage, color: cand.color, trait: cand.trait,
      state: 'idle',            // idle | to-bike | away | back | off
      timer: 0, parcels: [], dayOff: false, morale: 80,
      slot: this.riders.length,
    };
    this.hiredPool.push(poolIdx);
    this.riders.push(r);
    return r;
  }

  fire(id) {
    const i = this.riders.findIndex(r => r.id === id);
    if (i < 0) return false;
    const r = this.riders[i];
    for (const p of r.parcels) { p.status = 'waiting'; p.riderId = null; }
    this.riders.splice(i, 1);
    this.logMsg(`${r.name} dibuang kerja`);
    return true;
  }

  // ---------- PARCEL ----------
  assign(parcelId, riderId) {
    const p = this.parcels.find(x => x.id === parcelId);
    const r = this.riders.find(x => x.id === riderId);
    if (!p || !r || p.status !== 'waiting' || r.dayOff || r.state === 'off') return false;
    if (r.parcels.length >= CFG.CARRY_CAP) return false;
    p.status = 'assigned';
    p.riderId = r.id;
    r.parcels.push(p);
    if (r.state === 'idle') { r.state = 'to-bike'; r.timer = CFG.WALK_TIME; }
    this.logMsg(`${r.name} ambil parcel untuk ${p.customer} (${p.zone})`);
    return true;
  }

  finishParcel(r, p) {
    p.status = 'delivered';
    r.parcels = r.parcels.filter(x => x !== p);
    this.dayIncome += p.fee;
    this.money += p.fee;
    this.parcelsDone++;
    this.reputation = Math.min(100, this.reputation + 0.6);
    this.floaters.push({ text: '+' + money(p.fee), t: 0, life: 1.4, color: '#7dffb0' });
    this.logMsg(`${p.customer} terima parcel — ${money(p.fee)}`);
  }

  releaseRider(p) {
    if (!p) return;
    const r = this.riders.find(x => x.parcels[0] === p);
    if (!r) return;
    r.parcels = [];
    r.state = 'back';
    r.timer = CFG.RIDE_BACK;
  }

  // ---------- HARI ----------
  startDay() {
    this.time = 0;
    this.over = false;
    this.running = true;
    this.showReport = false;
    this.report = null;
    this.pending = null;
    this.awaitParcel = null;
    this.dayIncome = 0;
    this.dayCost = 0;
    this.parcels = [];
    this.eventTimer = 0;
    this.rain = 0;
    this.eventText = '';
    const count = CFG.PARCELS_BASE + Math.floor(this.reputation / 25);
    for (let i = 0; i < count; i++) {
      const zone = ZONES[Math.floor(this.rng() * ZONES.length)];
      const customer = CUSTOMERS[Math.floor(this.rng() * CUSTOMERS.length)];
      const fee = 14 + Math.floor(this.rng() * 12) + Math.floor(this.reputation / 10);
      this.parcels.push({
        id: this.nextParcelId++, zone, customer, fee,
        status: 'waiting', riderId: null, awaiting: false,
        distance: 60 + Math.floor(this.rng() * 140),   // unit bandar
      });
    }
    for (const r of this.riders) {
      r.state = 'idle'; r.timer = 0; r.parcels = []; r.dayOff = false;
    }
    this.logMsg(`Hari ${this.day} — ${this.parcels.length} parcel masuk`);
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
    let failed = 0;
    for (const p of this.parcels) {
      if (p.status !== 'delivered') { failed++; this.parcelsFailed++; this.reputation = Math.max(0, this.reputation - 1); }
    }
    this.report = {
      day: this.day, income: Math.round(this.dayIncome), wages, rent, fuel, cost,
      profit: Math.round(this.dayIncome - cost),
      done: this.parcels.filter(p => p.status === 'delivered').length,
      failed, money: Math.round(this.money), reputation: Math.round(this.reputation),
    };
    this.over = true;
    this.logMsg(`Hari ${this.day} tamat — untung ${money(this.report.profit)}`);
  }

  nextDay() {
    this.day++;
    this.startDay();
  }

  buyVehicle(type) {
    const v = this.vehicles[type];
    if (!v || v.owned >= 1 || this.money < v.cost) return false;
    this.money -= v.cost;
    v.owned = 1;
    this.logMsg(`Beli ${v.name}`);
    return true;
  }

  // ---------- KEJADIAN ----------
  fireEvent(ev) {
    if (this.pending) return;
    this.pending = ev;
    this.pendingTimer = 0;
  }

  decide(optIdx) {
    const ev = this.pending;
    if (!ev) return null;
    const opt = ev.options[optIdx];
    this.pending = null;
    this.pendingTimer = 0;
    if (opt && opt.effect) opt.effect(this);
    if (this.awaitParcel) {
      const p = this.awaitParcel;
      this.awaitParcel = null;
      p.awaiting = false;
      const r = this.riders.find(x => x.parcels.includes(p));
      if (r && p.status === 'assigned') this.finishParcel(r, p);
    }
    this.logMsg(`Keputusan: ${ev.title} → ${opt ? opt.label : '—'}`);
    return opt;
  }

  randomEvent() {
    if (this.pending || !this.riders.length) return;
    const roll = this.rng();
    const r = this.riders[Math.floor(this.rng() * this.riders.length)];
    if (roll < 0.18) {
      this.fireEvent({
        icon: '🏖️', title: `${r.name} minta cuti`,
        text: '"Anak saya demam, boleh saya cuti hari ini?"',
        options: [
          { label: 'Luluskan cuti', hint: 'Morale +10 · kurang seorang rider hari ini', effect: (g) => { g.releaseRider(r.parcels[0]); r.dayOff = true; r.state = 'off'; r.morale = Math.min(100, r.morale + 10); g.reputation = Math.max(0, g.reputation - 2); } },
          { label: 'Tolak — kerja dulu', hint: 'Morale −15', effect: () => { r.morale = Math.max(0, r.morale - 15); } },
        ],
      });
    } else if (roll < 0.34) {
      const p = this.parcels.find(x => x.status === 'assigned');
      if (!p) return;
      this.fireEvent({
        icon: '🏠', title: `${p.customer} tiada di rumah`,
        text: 'Rider sampai tapi tiada orang. Parcel ini macam mana?',
        options: [
          { label: 'Cuba esok', hint: 'Parcel kembali ke senarai menunggu', effect: (g) => { p.status = 'waiting'; p.riderId = null; g.releaseRider(p); } },
          { label: 'Pulangkan ke hub', hint: 'Reputasi −2', effect: (g) => { p.status = 'failed'; g.reputation = Math.max(0, g.reputation - 2); g.releaseRider(p); } },
        ],
      });
    } else if (roll < 0.46) {
      this.rain = 1;
      this.eventText = 'Hujan lebat — rider bergerak perlahan';
      this.logMsg(this.eventText);
    } else if (roll < 0.58) {
      this.fireEvent({
        icon: '⏰', title: `${r.name} lambat`,
        text: 'Rider tersekat di jalan raya. Pelanggan mula marah.',
        options: [
          { label: 'Minta maaf + diskaun RM5', hint: 'Reputasi +2', effect: (g) => { g.money -= 5; g.reputation = Math.min(100, g.reputation + 2); } },
          { label: 'Biar je', hint: 'Reputasi −4', effect: (g) => { g.reputation = Math.max(0, g.reputation - 4); } },
        ],
      });
    } else if (roll < 0.70) {
      const p = this.parcels.find(x => x.status === 'assigned');
      if (!p) return;
      this.fireEvent({
        icon: '📦', title: `Parcel ${p.customer} rosak`,
        text: 'Barang pecah masa hantar. Pelanggan minta ganti.',
        options: [
          { label: 'Ganti rugi RM15', hint: 'Reputasi +3', effect: (g) => { g.money -= 15; g.reputation = Math.min(100, g.reputation + 3); } },
          { label: 'Tak layan', hint: 'Reputasi −8', effect: (g) => { g.reputation = Math.max(0, g.reputation - 8); } },
        ],
      });
    } else {
      // tawaran kontrak
      const fee = 40 + Math.floor(this.rng() * 30);
      this.fireEvent({
        icon: '📄', title: 'Kontrak kilang tawaran',
        text: `Syarikat tawar ${fee} parcel — tapi mesti siap sebelum petang.`,
        options: [
          { label: 'Terima', hint: `Wang +RM${Math.round(fee * 0.3)} · reputasi +4`, effect: (g) => { g.money += Math.round(fee * 0.3); g.reputation = Math.min(100, g.reputation + 4); } },
          { label: 'Tolak', hint: 'Tiada kesan', effect: () => {} },
        ],
      });
    }
  }

  // ---------- KEMASKINI ----------
  update(dt) {
    if (!this.running || this.showReport) return;
    this.time += dt;

    // rider timer
    for (const r of this.riders) {
      if (r.dayOff || r.state === 'off') continue;
      if (r.state === 'to-bike') {
        r.timer -= dt;
        if (r.timer <= 0) {
          r.state = 'away';
          const p = r.parcels[0];
          r.timer = (p ? p.distance : 80) * CFG.TRAVEL_PER_UNIT / (r.speed / 7) + CFG.RIDE_OUT;
          r.awayParcel = p || null;
        }
      } else if (r.state === 'away') {
        r.timer -= dt;
        if (r.timer <= 0) {
          const p = r.awayParcel || r.parcels[0];
          r.awayParcel = null;
          if (p) {
            if (p.status === 'assigned' && !p.awaiting) {
              if (this.rng() < 0.22 && !this.pending) {
                p.awaiting = true;
                this.awaitParcel = p;
                this.randomEvent();
              } else {
                this.finishParcel(r, p);
              }
            }
          }
          r.state = 'back';
          r.timer = CFG.RIDE_BACK;
        }
      } else if (r.state === 'back') {
        r.timer -= dt;
        if (r.timer <= 0) {
          if (r.parcels.length && r.parcels[0].status === 'assigned' && !r.parcels[0].awaiting) {
            r.state = 'to-bike';
            r.timer = CFG.WALK_TIME;
          } else {
            r.state = 'idle';
            r.timer = 0;
          }
        }
      }
    }

    // kejadian tak dijawab
    if (this.pending) {
      this.pendingTimer += dt;
      if (this.pendingTimer > 9) this.decide(0);
    }

    // kejadian rawak
    this.eventTimer += dt;
    if (this.eventTimer > 30 + this.rng() * 20 && !this.pending) {
      this.eventTimer = 0;
      this.randomEvent();
    }

    // teks terapung
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.t += dt;
      if (f.t > f.life) this.floaters.splice(i, 1);
    }

    if (this.time >= CFG.DAY_SECONDS) this.endDay();
  }
}
