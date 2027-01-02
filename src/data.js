// Data: rider, kenderaan, tetapan tycoon
export const CFG = {
  N: 5,
  PITCH: 160,
  ROAD_W: 18,
  DAY_START: 8,       // jam 8 pagi
  DAY_END: 20,        // jam 8 malam
  DAY_SECONDS: 200,   // saat sebenar untuk satu hari
  PARCELS_BASE: 5,    // parcel sehari asas
  WAGE_BASE: 45,      // gaji harian rider
  RENT_BASE: 40,      // sewa hub sehari
  RIDER_SPEED_MULT: 3.2,
  CARRY_CAP: 4,
};

export const BRAND = 'Ninja Express';

export const VEH = {
  bike: {
    name: 'Motosikal', emoji: '🏍️', cap: 3, cost: 300, fuelRate: 1.0,
    speed: 26, len: 11, wid: 5, color: '#e8e8e8', accent: '#1f9d55',
  },
  van: {
    name: 'Van', emoji: '🚚', cap: 8, cost: 900, fuelRate: 1.6,
    speed: 20, len: 22, wid: 10, color: '#f2f2f0', accent: '#1f9d55',
  },
  truck: {
    name: 'Lori', emoji: '🚛', cap: 18, cost: 2200, fuelRate: 2.6,
    speed: 15, len: 28, wid: 12, color: '#dcdcdc', accent: '#1f9d55',
  },
};

// calon rider yang boleh diupah
export const RIDER_POOL = [
  { name: 'Pak Ali', speed: 7, care: 8, wage: 45, color: '#c0392b', trait: 'berhati-hati' },
  { name: 'Abang Jais', speed: 9, care: 5, wage: 50, color: '#2980b9', trait: 'laju' },
  { name: 'Kak Piah', speed: 6, care: 9, wage: 42, color: '#8e44ad', trait: 'kemas' },
  { name: 'Abang Man', speed: 8, care: 6, wage: 48, color: '#27ae60', trait: 'biasa' },
  { name: 'Kak Lin', speed: 7, care: 7, wage: 46, color: '#d35400', trait: 'biasa' },
  { name: 'Abang Zul', speed: 10, care: 4, wage: 55, color: '#16a085', trait: 'berani' },
  { name: 'Mak Timah', speed: 6, care: 8, wage: 40, color: '#c0392b', trait: 'sabar' },
  { name: 'Abang Lan', speed: 9, care: 6, wage: 52, color: '#2980b9', trait: 'laju' },
];

export const CUSTOMERS = ['Ali', 'Siti', 'Ahmad', 'Mei Ling', 'Raj', 'Farid', 'Nurul', 'Kumar', 'Aisyah', 'Hafiz', 'Jia Wei', 'Zainab', 'Daniel', 'Priya', 'Amir', 'Sofia'];

export const ROAD_COL = '#39414f';
export const GROUND_COL = '#2c4434';
export const BLOCK_COL = '#35415a';

export function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export function money(n) { return 'RM' + n.toFixed(2); }
