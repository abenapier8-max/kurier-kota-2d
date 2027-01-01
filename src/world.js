// Dunia bandar grid 2D — jalan, blok, rumah, collider
import { CFG, ROAD_COL, GROUND_COL, BLOCK_COL, mulberry32 } from './data.js';

const P = CFG.PITCH, RW = CFG.ROAD_W;

export class City {
  constructor(seed = 20270101) {
    this.rng = mulberry32(seed);
    this.houses = [];      // {x,z,w,h,door:{x,z},taken,rot,color}
    this.buildings = [];   // {x,z,w,h,kind}
    this.colliders = [];   // AABB
    this.blocks = [];      // {i,k,x,z,w,h,type}
    this.hub = null;
    this.petrol = [];
    this.intersections = [];
    this.signals = new Set();
    this.build();
  }

  build() {
    const N = CFG.N, B = P - RW;
    this.bounds = { min: -RW / 2, max: N * P + RW / 2 };
    const rnd = this.rng;

    for (let i = 0; i < N; i++) {
      for (let k = 0; k < N; k++) {
        const x = i * P + RW / 2, z = k * P + RW / 2;
        const central = i >= 1 && i <= 3 && k >= 1 && k <= 3;
        const industrial = ['4_4', '4_3', '3_4'].includes(i + '_' + k);
        const hubBlock = i === 1 && k === 1;
        const petrolBlock = (i === 3 && k === 1) || (i === 1 && k === 3);
        let type = 'residential';
        if (hubBlock) type = 'hub';
        else if (petrolBlock) type = 'petrol';
        else if (industrial) type = 'industrial';
        else if (central) type = 'commercial';
        this.blocks.push({ i, k, x, z, w: B, h: B, type });

        if (type === 'hub') { this.hubBlock(x, z, B); continue; }
        if (type === 'petrol') { this.petrolBlock(x, z, B); continue; }
        if (type === 'industrial') { this.industrialBlock(x, z, B); continue; }
        if (type === 'commercial') { this.commercialBlock(x, z, B); continue; }
        this.residentialBlock(x, z, B);
      }
    }

    // simpang bersinyal setiap 2
    for (let i = 0; i <= N; i += 2) {
      for (let k = 0; k <= N; k += 2) {
        this.intersections.push({ i, k, x: i * P, z: k * P });
        this.signals.add(i + '_' + k);
      }
    }
  }

  addCol(x, z, w, h) { this.colliders.push({ x1: x - w / 2, z1: z - h / 2, x2: x + w / 2, z2: z + h / 2 }); }

  residentialBlock(x, z, B) {
    const rnd = this.rng;
    const cols = ['#8c3b2e', '#6b4f8c', '#2f6b5a', '#8c6a2f', '#3a4f8c'];
    const spots = [[0.26, 0.26], [0.74, 0.26], [0.26, 0.74], [0.74, 0.74]];
    for (const [ox, oz] of spots) {
      const w = 34 + rnd() * 10, h = 26 + rnd() * 8;
      const hx = x + B * ox + (rnd() - 0.5) * 8;
      const hz = z + B * oz + (rnd() - 0.5) * 8;
      const rot = rnd() < 0.5 ? 0 : Math.PI;
      this.houses.push({
        x: hx, z: hz, w, h, rot,
        door: { x: hx, z: hz + (rot ? -h / 2 - 8 : h / 2 + 8) },
        color: cols[Math.floor(rnd() * cols.length)], taken: false,
      });
      this.addCol(hx, hz, w, h);
    }
  }

  commercialBlock(x, z, B) {
    const rnd = this.rng;
    const cols = ['#2f6b8c', '#8c2f4a', '#2f8c5a', '#8c6a2f'];
    for (const [ox, oz] of [[0.3, 0.3], [0.72, 0.32], [0.3, 0.74], [0.72, 0.74]]) {
      const w = 56 + rnd() * 14, h = 44 + rnd() * 12;
      const bx = x + B * ox, bz = z + B * oz;
      this.buildings.push({ x: bx, z: bz, w, h, kind: 'shop', color: cols[Math.floor(rnd() * cols.length)] });
      this.addCol(bx, bz, w, h);
    }
  }

  industrialBlock(x, z, B) {
    const rnd = this.rng;
    this.buildings.push({ x: x + B * 0.34, z: z + B * 0.5, w: 86, h: 76, kind: 'warehouse', color: '#4a5566' });
    this.addCol(x + B * 0.34, z + B * 0.5, 86, 76);
    this.buildings.push({ x: x + B * 0.78, z: z + B * 0.3, w: 40, h: 32, kind: 'shop', color: '#5a6478' });
    this.addCol(x + B * 0.78, z + B * 0.3, 40, 32);
  }

  hubBlock(x, z, B) {
    const hx = x + B * 0.32, hz = z + B * 0.38;
    this.buildings.push({ x: hx, z: hz, w: 96, h: 70, kind: 'hub', color: '#1f9d55' });
    this.addCol(hx, hz, 96, 70);
    this.buildings.push({ x: x + B * 0.78, z: z + B * 0.24, w: 40, h: 28, kind: 'shop', color: '#2f8c5a' });
    this.addCol(x + B * 0.78, z + B * 0.24, 40, 28);
    // titik ambil parcel di tepi jalan (boleh dicapai)
    const roadX = x + B + RW / 2;
    this.hub = { x: roadX, z: z + B * 0.62, hx, hz };
  }

  petrolBlock(x, z, B) {
    const px = x + B * 0.5, pz = z + B * 0.5;
    this.petrol.push({ x: px, z: pz, r: 34 });
    // pam
    for (const ox of [-12, 12]) {
      this.addCol(px + ox, pz - 6, 8, 6);
      this.addCol(px + ox, pz + 6, 8, 6);
    }
  }

  // ---- laluan AI ----
  nodePos(i, k) { return { x: i * P, z: k * P }; }

  collide(x, z, w, h) {
    const B = this.bounds;
    if (x < B.min - 6 || x > B.max + 6 || z < B.min - 6 || z > B.max + 6) return true;
    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      if (x > c.x1 - w / 2 && x < c.x2 + w / 2 && z > c.z1 - h / 2 && z < c.z2 + h / 2) return true;
    }
    return false;
  }

  circleCollide(x, z, r) {
    const B = this.bounds;
    if (x < B.min || x > B.max || z < B.min || z > B.max) return true;
    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      const cx = Math.max(c.x1, Math.min(x, c.x2));
      const cz = Math.max(c.z1, Math.min(z, c.z2));
      const dx = x - cx, dz = z - cz;
      if (dx * dx + dz * dz < r * r) return true;
    }
    return false;
  }

  inPetrol(x, z) {
    for (const p of this.petrol) if (Math.hypot(x - p.x, z - p.z) < p.r) return true;
    return false;
  }

  // isyarat: 'green' | 'yellow' | 'red' | 'none'
  light(i, k, axis, t) {
    if (!this.signals.has(i + '_' + k)) return 'none';
    const ph = ((t + i * 9 + k * 13) % 26 + 26) % 26;
    if (axis === 'z') {
      if (ph < 10) return 'green';
      if (ph < 12) return 'yellow';
      return 'red';
    }
    if (ph < 13) return 'red';
    if (ph < 23) return 'green';
    if (ph < 25) return 'yellow';
    return 'red';
  }

  pickDestination() {
    const pool = this.houses.filter(h => !h.taken);
    if (!pool.length) { this.houses.forEach(h => h.taken = false); return this.pickDestination(); }
    const h = pool[Math.floor(this.rng() * pool.length)];
    h.taken = true;
    return h;
  }
}
