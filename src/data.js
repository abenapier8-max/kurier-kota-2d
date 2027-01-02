// Data: tycoon syarikat kurier (babak 3D satu pekarangan)
export const CFG = {
  DAY_START: 8,
  DAY_END: 20,
  DAY_SECONDS: 200,
  PARCELS_BASE: 5,
  RENT_BASE: 40,
  CARRY_CAP: 4,
  WALK_TIME: 1.0,        // saat rider jalan ke motor
  RIDE_OUT: 1.4,         // saat motor keluar pagar
  RIDE_BACK: 1.4,
  TRAVEL_PER_UNIT: 0.055, // saat per unit jarak (simulasi)
};

export const BRAND = 'Ninja Express';

export const VEH = {
  bike: { name: 'Motosikal', emoji: '🏍️', cap: 3, cost: 300 },
  van: { name: 'Van', emoji: '🚚', cap: 8, cost: 900 },
  truck: { name: 'Lori', emoji: '🚛', cap: 18, cost: 2200 },
};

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

export const ZONES = ['A1', 'A2', 'A3', 'B1', 'B2', 'B3', 'C1', 'C2', 'C3', 'D1', 'D2', 'D3'];

export function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export function money(n) { return 'RM' + n.toFixed(2); }
