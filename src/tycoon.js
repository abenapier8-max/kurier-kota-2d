// Ninja Express Tycoon — simulasi (tanpa DOM)
import { CFG, VEH, RIDER_POOL, CUSTOMERS, ZONES, mulberry32, money } from './data.js';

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
    this.reviews = [];
    this.tips = 0;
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
    this.notifs = [];
    this.nextNotifId = 1;
    this.floaters = [];
    this.pending = null;
    this.awaitParcel = null;
    this.hiredPool = [];
    this.eventTimer = 0;
    this.pendingTimer = 0;
    this.rain = 0;
    this.flood = 0;
    this.eventText = '';
    this.weather = 'Cerah';
    this.hubUpgrades = { gudang: 0, autoSort: 0, rehat: 0 };
    this.hire(0);
    this.hire(1);
    this.startDay();
  }

  logMsg(t) {
    this.log.unshift({ day: this.day, text: t });
    if (this.log.length > 60) this.log.pop();
  }

  // ---------- NOTIFIKASI ----------
  notify(type, icon, title, text) {
    const n = {
      id: this.nextNotifId++, type, icon, title, text,
      day: this.day, time: this.time, read: false,
    };
    this.notifs.unshift(n);
    if (this.notifs.length > 60) this.notifs.pop();
    this.logMsg(`[${type}] ${title}`);
    return n;
  }

  unreadCount() { return this.notifs.filter(n => !n.read).length; }
  markAllRead() { for (const n of this.notifs) n.read = true; }
  markRead(id) { const n = this.notifs.find(x => x.id === id); if (n) n.read = true; }

  // ---------- RIDER ----------
  hire(poolIdx) {
    const cand = RIDER_POOL[poolIdx];
    if (!cand || this.hiredPool.includes(poolIdx)) return null;
    const r = {
      id: this.nextRiderId++, name: cand.name, speed: cand.speed, care: cand.care,
      wage: cand.wage, color: cand.color, trait: cand.trait,
      state: 'idle',            // idle | to-bike | away | back | off
      timer: 0, parcels: [], dayOff: false, morale: 80,
      slot: this.riders.length, trips: 0, training: 0,
    };
    this.hiredPool.push(poolIdx);
    this.riders.push(r);
    this.notify('rider', '👋', `${r.name} menyertai syarikat`, `Gaji ${money(r.wage)}/hari · ${r.trait}`);
    return r;
  }

  fire(id) {
    const i = this.riders.findIndex(r => r.id === id);
    if (i < 0) return false;
    const r = this.riders[i];
    for (const p of r.parcels) { p.status = 'waiting'; p.riderId = null; }
    this.riders.splice(i, 1);
    this.notify('rider', '🚪', `${r.name} dibuang kerja`, 'Parcel yang dibawa kembali ke senarai menunggu');
    return true;
  }

  trainRider(id) {
    const r = this.riders.find(x => x.id === id);
    if (!r) return false;
    if (r.training >= 3) return false;
    const cost = 120;
    if (this.money < cost) return false;
    this.money -= cost;
    r.training++;
    r.speed += 1;
    r.care = Math.min(10, r.care + 1);
    r.morale = Math.min(100, r.morale + 6);
    this.notify('rider', '🎓', `${r.name} habis latihan`, `Laju +1, jaga +1 · kos ${money(cost)}`);
    return true;
  }

  giveAdvance(id) {
    const r = this.riders.find(x => x.id === id);
    if (!r || r.advanceTaken) return false;
    const amt = r.wage;
    if (this.money < amt) return false;
    this.money -= amt;
    r.advanceTaken = true;
    r.morale = Math.min(100, r.morale + 12);
    this.notify('rider', '💵', `${r.name} terima gaji awal`, `RM${amt} · morale +12`);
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

  autoAssign() {
    if (!this.hubUpgrades.autoSort) return 0;
    let n = 0;
    for (const p of this.parcels) {
      if (p.status !== 'waiting') continue;
      const r = this.riders.find(x => x.state === 'idle' && !x.dayOff && x.parcels.length < CFG.CARRY_CAP);
      if (r && this.assign(p.id, r.id)) n++;
    }
    if (n) this.notify('sort', '⚙️', `${n} parcel diauto-agih`, 'Sistem sorting automatik');
    return n;
  }

  finishParcel(r, p) {
    p.status = 'delivered';
    r.parcels = r.parcels.filter(x => x !== p);
    r.trips++;
    // bayaran + tip
    const tipChance = 0.18 + (r.care >= 8 ? 0.12 : 0) + (r.morale > 80 ? 0.06 : 0);
    const tip = this.rng() < tipChance ? 2 + Math.floor(this.rng() * 4) : 0;
    p.tip = tip;
    this.tips += tip;
    this.dayIncome += p.fee + tip;
    this.money += p.fee + tip;
    this.parcelsDone++;
    // review bintang
    const stars = Math.max(3, Math.min(5, 3 + (r.care >= 7 ? 1 : 0) + (r.morale > 70 ? 1 : 0) + (tip ? 1 : 0)));
    p.review = stars;
    this.reviews.push(stars);
    if (this.reviews.length > 40) this.reviews.shift();
    this.reputation = Math.min(100, this.reputation + (stars === 5 ? 0.9 : 0.5));
    this.floaters.push({ text: '+' + money(p.fee + tip), t: 0, life: 1.4, color: '#7dffb0' });
    this.notify('deliver', '✅', `${p.customer} terima parcel`, `${money(p.fee)}${tip ? ` + tip ${money(tip)}` : ''} · ${'★'.repeat(stars)} · ${p.zone}`);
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
    this.flood = 0;
    this.eventText = '';
    this.weather = ['Cerah', 'Berawan', 'Panas', 'Hujan'][Math.floor(this.rng() * 4)];
    const count = CFG.PARCELS_BASE + Math.floor(this.reputation / 25) + this.hubUpgrades.gudang * 2;
    for (let i = 0; i < count; i++) {
      const zone = ZONES[Math.floor(this.rng() * ZONES.length)];
      const customer = CUSTOMERS[Math.floor(this.rng() * CUSTOMERS.length)];
      const fee = 14 + Math.floor(this.rng() * 12) + Math.floor(this.reputation / 10);
      const cod = this.rng() < 0.22;
      this.parcels.push({
        id: this.nextParcelId++, zone, customer, fee, cod,
        status: 'waiting', riderId: null, awaiting: false,
        distance: 60 + Math.floor(this.rng() * 140),
        review: 0, tip: 0,
      });
    }
    for (const r of this.riders) {
      r.state = 'idle'; r.timer = 0; r.parcels = []; r.dayOff = false; r.advanceTaken = false;
      r.morale = Math.min(100, r.morale + (this.hubUpgrades.rehat ? 8 : 3));
    }
    this.notify('day', '🌅', `Hari ${this.day} bermula`, `${this.parcels.length} parcel · cuaca ${this.weather}`);
    this.autoAssign();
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
      failed, tips: this.tips, money: Math.round(this.money),
      reputation: Math.round(this.reputation),
      avgReview: this.reviews.length ? (this.reviews.reduce((a, b) => a + b, 0) / this.reviews.length).toFixed(1) : '—',
    };
    this.over = true;
    this.notify('day', '🌙', `Hari ${this.day} tamat`, `Untung ${money(this.report.profit)} · ${this.report.done} siap · ${failed} gagal`);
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
    this.notify('fleet', v.emoji, `${v.name} dibeli`, `Kapasiti ${v.cap} parcel`);
    return true;
  }

  buyHubUpgrade(id) {
    const info = {
      gudang: { name: 'Gudang Besar', cost: 180, max: 3, desc: '+2 parcel/hari' },
      autoSort: { name: 'Auto-Sort', cost: 300, max: 1, desc: 'Auto-agih parcel ke rider sedia' },
      rehat: { name: 'Bilik Rehat', cost: 220, max: 1, desc: 'Morale rider +8 setiap hari' },
    }[id];
    if (!info) return false;
    const lvl = this.hubUpgrades[id] || 0;
    if (lvl >= info.max || this.money < info.cost) return false;
    this.money -= info.cost;
    this.hubUpgrades[id] = lvl + 1;
    this.notify('hub', '🏢', `${info.name} dibina`, info.desc);
    return true;
  }

  hubUpgradeInfo(id) {
    return {
      gudang: { name: 'Gudang Besar', cost: 180, max: 3, desc: '+2 parcel/hari' },
      autoSort: { name: 'Auto-Sort', cost: 300, max: 1, desc: 'Auto-agih parcel' },
      rehat: { name: 'Bilik Rehat', cost: 220, max: 1, desc: 'Morale rider +8/hari' },
    }[id];
  }

  // ---------- KEJADIAN ----------
  fireEvent(ev) {
    if (this.pending) return;
    this.pending = ev;
    this.pendingTimer = 0;
    this.notify('event', ev.icon || '⚠️', ev.title, ev.text);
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
    this.notify('decision', '⚖️', ev.title, opt ? opt.label : '—');
    return opt;
  }

  randomEvent() {
    if (this.pending || !this.riders.length) return;
    const roll = this.rng();
    const r = this.riders[Math.floor(this.rng() * this.riders.length)];
    const assigned = this.parcels.filter(p => p.status === 'assigned');

    if (roll < 0.14) {
      this.fireEvent({
        icon: '🏖️', title: `${r.name} minta cuti`,
        text: '"Anak saya demam, boleh saya cuti hari ini?"',
        options: [
          { label: 'Luluskan cuti', hint: 'Morale +10 · kurang seorang rider hari ini', effect: (g) => { g.releaseRider(r.parcels[0]); r.dayOff = true; r.state = 'off'; r.morale = Math.min(100, r.morale + 10); g.reputation = Math.max(0, g.reputation - 2); } },
          { label: 'Tolak — kerja dulu', hint: 'Morale −15', effect: () => { r.morale = Math.max(0, r.morale - 15); } },
        ],
      });
    } else if (roll < 0.24) {
      // rider MC
      this.fireEvent({
        icon: '🤒', title: `${r.name} demam`,
        text: 'Rider tak larat nak keluar. Nak hantar ke klinik?',
        options: [
          { label: 'Hantar klinik (RM25)', hint: 'Morale +15 · reputasi +2', effect: (g) => { g.money -= 25; r.dayOff = true; r.state = 'off'; r.morale = Math.min(100, r.morale + 15); g.reputation = Math.min(100, g.reputation + 2); } },
          { label: 'Suruh rehat rumah', hint: 'Morale +5', effect: () => { r.dayOff = true; r.state = 'off'; r.morale = Math.min(100, r.morale + 5); } },
        ],
      });
    } else if (roll < 0.36) {
      const p = assigned[0];
      if (!p) return;
      this.fireEvent({
        icon: '🏠', title: `${p.customer} tiada di rumah`,
        text: 'Rider sampai tapi tiada orang. Parcel ini macam mana?',
        options: [
          { label: 'Cuba esok', hint: 'Parcel kembali ke senarai menunggu', effect: (g) => { p.status = 'waiting'; p.riderId = null; g.releaseRider(p); } },
          { label: 'Pulangkan ke hub', hint: 'Reputasi −2', effect: (g) => { p.status = 'failed'; g.reputation = Math.max(0, g.reputation - 2); g.releaseRider(p); } },
        ],
      });
    } else if (roll < 0.44) {
      this.rain = 1;
      this.eventText = 'Hujan lebat — rider bergerak perlahan';
      this.notify('weather', '🌧️', 'Hujan lebat', 'Rider bergerak perlahan');
    } else if (roll < 0.52) {
      this.fireEvent({
        icon: '⏰', title: `${r.name} lambat`,
        text: 'Rider tersekat di jalan raya. Pelanggan mula marah.',
        options: [
          { label: 'Minta maaf + diskaun RM5', hint: 'Reputasi +2', effect: (g) => { g.money -= 5; g.reputation = Math.min(100, g.reputation + 2); } },
          { label: 'Biar je', hint: 'Reputasi −4', effect: (g) => { g.reputation = Math.max(0, g.reputation - 4); } },
        ],
      });
    } else if (roll < 0.60) {
      const p = assigned[0];
      if (!p) return;
      this.fireEvent({
        icon: '📦', title: `Parcel ${p.customer} rosak`,
        text: 'Barang pecah masa hantar. Pelanggan minta ganti.',
        options: [
          { label: 'Ganti rugi RM15', hint: 'Reputasi +3', effect: (g) => { g.money -= 15; g.reputation = Math.min(100, g.reputation + 3); } },
          { label: 'Tak layan', hint: 'Reputasi −8', effect: (g) => { g.reputation = Math.max(0, g.reputation - 8); } },
        ],
      });
    } else if (roll < 0.68) {
      const fee = 40 + Math.floor(this.rng() * 30);
      this.fireEvent({
        icon: '📄', title: 'Kontrak kilang tawaran',
        text: `Syarikat tawar ${fee} parcel — tapi mesti siap sebelum petang.`,
        options: [
          { label: 'Terima', hint: `Wang +RM${Math.round(fee * 0.3)} · reputasi +4`, effect: (g) => { g.money += Math.round(fee * 0.3); g.reputation = Math.min(100, g.reputation + 4); } },
          { label: 'Tolak', hint: 'Tiada kesan', effect: () => {} },
        ],
      });
    } else if (roll < 0.74) {
      // polis sekatan
      this.fireEvent({
        icon: '🚓', title: 'Polis sekatan jalan',
        text: 'Rider kena periksa. Lesen atau saman?',
        options: [
          { label: 'Bayar saman RM30', hint: 'Reputasi +2', effect: (g) => { g.money -= 30; g.reputation = Math.min(100, g.reputation + 2); } },
          { label: 'Lari — risalah', hint: 'Reputasi −6 · parcel lambat', effect: (g) => { g.reputation = Math.max(0, g.reputation - 6); } },
        ],
      });
    } else if (roll < 0.80) {
      // banjir
      this.flood = 1;
      this.rain = 1;
      this.eventText = 'Banjir kilat — jalan tutup';
      this.notify('weather', '🌊', 'Banjir kilat', 'Jalan tutup — parcel lambat');
    } else if (roll < 0.86) {
      // parcel hilang
      const p = assigned[0];
      if (!p) return;
      this.fireEvent({
        icon: '🔍', title: `Parcel ${p.customer} hilang`,
        text: 'Rider tak jumpa parcel. Nak siasat?',
        options: [
          { label: 'Siasat (RM20)', hint: 'Reputasi +3 · parcel jumpa', effect: (g) => { g.money -= 20; g.reputation = Math.min(100, g.reputation + 3); } },
          { label: 'Tuntut insurans', hint: 'Wang +RM10 · reputasi −3', effect: (g) => { g.money += 10; g.reputation = Math.max(0, g.reputation - 3); p.status = 'failed'; g.releaseRider(p); } },
        ],
      });
    } else if (roll < 0.92) {
      // pesaing
      this.fireEvent({
        icon: '🏪', title: 'Pesaing buka cawangan',
        text: 'Syarikat lain buka gerai sebelah. Nak turun harga?',
        options: [
          { label: 'Turun harga 10%', hint: 'Reputasi +2 · parcel +1', effect: (g) => { g.reputation = Math.min(100, g.reputation + 2); g.money -= 10; } },
          { label: 'Kekalkan harga', hint: 'Reputasi −2', effect: (g) => { g.reputation = Math.max(0, g.reputation - 2); } },
        ],
      });
    } else {
      // bonus cuaca baik
      this.notify('weather', '☀️', 'Cuaca baik', 'Rider lebih laju hari ini');
      for (const x of this.riders) x.morale = Math.min(100, x.morale + 4);
    }
  }

  // ---------- KEMASKINI ----------
  update(dt) {
    if (!this.running || this.showReport) return;
    this.time += dt;

    // rider timer
    for (const r of this.riders) {
      if (r.dayOff || r.state === 'off') continue;
      // morale & cuaca ubah kelajuan
      const speedFactor = (0.7 + r.morale / 200) * (this.rain ? 0.75 : 1) * (this.flood ? 0.6 : 1);
      if (r.state === 'to-bike') {
        r.timer -= dt;
        if (r.timer <= 0) {
          r.state = 'away';
          const p = r.parcels[0];
          r.timer = (p ? p.distance : 80) * CFG.TRAVEL_PER_UNIT / (r.speed / 7) / speedFactor + CFG.RIDE_OUT;
          r.awayParcel = p || null;
        }
      } else if (r.state === 'away') {
        r.timer -= dt;
        if (r.timer <= 0) {
          const p = r.awayParcel || r.parcels[0];
          r.awayParcel = null;
          if (p && p.status === 'assigned' && !p.awaiting) {
            if (this.rng() < 0.22 && !this.pending) {
              p.awaiting = true;
              this.awaitParcel = p;
              this.randomEvent();
            } else {
              this.finishParcel(r, p);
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

    // morale menurun perlahan bila kerja kuat
    for (const r of this.riders) {
      if (r.state === 'away') r.morale = Math.max(0, r.morale - dt * 0.4);
    }

    if (this.pending) {
      this.pendingTimer += dt;
      if (this.pendingTimer > 9) this.decide(0);
    }

    this.eventTimer += dt;
    if (this.eventTimer > 26 + this.rng() * 18 && !this.pending) {
      this.eventTimer = 0;
      this.randomEvent();
    }

    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.t += dt;
      if (f.t > f.life) this.floaters.splice(i, 1);
    }

    if (this.time >= CFG.DAY_SECONDS) this.endDay();
  }
}
