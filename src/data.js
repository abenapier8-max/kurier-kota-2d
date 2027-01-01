// Data: tetapan dunia, kenderaan, nama
export const CFG = {
  N: 5,            // bilangan blok setiap arah
  PITCH: 160,      // jarak antara jalan
  ROAD_W: 18,      // lebar jalan
  NIGHT: 200,      // saat satu malam
  PATIENCE: 150,   // saat masa hantar
};

export const VEH = {
  bike: {
    name: 'Motosikal', emoji: '🏍️', max: 26, accel: 8, brake: 14, steer: 0.5,
    len: 11, wid: 5, fuelUse: 0.0016, color: '#e8e8e8', accent: '#1f9d55',
  },
  van: {
    name: 'Van Kurier', emoji: '🚚', max: 20, accel: 4.6, brake: 9, steer: 0.4,
    len: 22, wid: 10, fuelUse: 0.0024, color: '#f2f2f0', accent: '#1f9d55',
  },
};

export const NAMES = ['Ali', 'Siti', 'Ahmad', 'Mei Ling', 'Raj', 'Farid', 'Nurul', 'Kumar', 'Aisyah', 'Hafiz', 'Jia Wei', 'Zainab', 'Daniel', 'Priya', 'Amir', 'Sofia'];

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
