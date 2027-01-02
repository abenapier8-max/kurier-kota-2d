// Lukisan 2D — gaya pasar malam (cahaya hangat, malam)
import { CFG, ROAD_COL, GROUND_COL, BLOCK_COL } from './data.js';

const P = CFG.PITCH, RW = CFG.ROAD_W;
const TAU = Math.PI * 2;

export function draw(ctx, g, view, W, H, t) {
  ctx.clearRect(0, 0, W, H);

  // latar
  ctx.fillStyle = '#0a1018';
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(view.zoom, view.zoom);
  ctx.translate(-view.camX, -view.camZ);

  const city = g.city;

  // tanah
  ctx.fillStyle = GROUND_COL;
  ctx.fillRect(-80, -80, CFG.N * P + RW + 160, CFG.N * P + RW + 160);

  // jalan
  ctx.fillStyle = ROAD_COL;
  for (let i = 0; i <= CFG.N; i++) {
    ctx.fillRect(i * P - RW / 2, -RW / 2, RW, CFG.N * P + RW);
    ctx.fillRect(-RW / 2, i * P - RW / 2, CFG.N * P + RW, RW);
  }

  // garis tengah (dashed kuning)
  ctx.strokeStyle = 'rgba(255,200,80,.55)';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([9, 9]);
  for (let i = 0; i <= CFG.N; i++) {
    ctx.beginPath();
    ctx.moveTo(i * P, -RW / 2); ctx.lineTo(i * P, CFG.N * P + RW / 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-RW / 2, i * P); ctx.lineTo(CFG.N * P + RW / 2, i * P);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // zebra cross
  ctx.fillStyle = 'rgba(230,230,220,.5)';
  for (const it of city.intersections) {
    for (let n = -3; n <= 3; n++) {
      ctx.fillRect(it.x + n * 2.2, it.z - RW / 2 - 5, 1.4, 4.5);
      ctx.fillRect(it.x + n * 2.2, it.z + RW / 2 + 1, 1.4, 4.5);
      ctx.fillRect(it.x - RW / 2 - 5, it.z + n * 2.2, 4.5, 1.4);
      ctx.fillRect(it.x + RW / 2 + 1, it.z + n * 2.2, 4.5, 1.4);
    }
  }

  // blok
  for (const b of city.blocks) {
    ctx.fillStyle = BLOCK_COL;
    ctx.fillRect(b.x, b.z, b.w, b.h);
    ctx.fillStyle = 'rgba(255,255,255,.02)';
    ctx.fillRect(b.x + 3, b.z + 3, b.w - 6, b.h - 6);
  }

  // laluan kaki lima
  ctx.strokeStyle = 'rgba(150,160,180,.25)';
  ctx.lineWidth = 1;
  for (let i = 0; i < CFG.N; i++) {
    for (let k = 0; k < CFG.N; k++) {
      const x = i * P + RW / 2, z = k * P + RW / 2, B = P - RW;
      ctx.strokeRect(x + 2, z + 2, B - 4, B - 4);
    }
  }

  // bangunan
  for (const b of city.buildings) drawBuilding(ctx, b, t);

  // rumah
  for (const h of city.houses) drawHouse(ctx, h, t);

  // stesen minyak
  for (const p of city.petrol) drawPetrol(ctx, p, t);

  // hub
  drawHub(ctx, city.hub, g, t);

  // lampu jalan
  drawLamps(ctx, t);

  // isyarat
  for (const it of city.intersections) drawSignal(ctx, it, city, t);

  // kenderaan AI
  for (const c of g.cars) drawVehicle(ctx, c, t);

  // pejalan kaki
  for (const p of g.peds) drawPed(ctx, p, t);

  // label nama NPC
  if (g.mode === 'walk') {
    ctx.font = 'bold 6px "Segoe UI",sans-serif';
    ctx.textAlign = 'center';
    for (const p of g.peds) {
      if (Math.hypot(p.x - g.player.x, p.z - g.player.z) > 40) continue;
      ctx.fillStyle = 'rgba(0,0,0,.6)';
      ctx.fillRect(p.x - 14, p.z - 20, 28, 8);
      ctx.fillStyle = '#ffe08a';
      ctx.fillText(p.name, p.x, p.z - 14);
    }
  }

  // pelanggan (roleplay) — di destinasi
  for (const c of g.customers) drawCustomer(ctx, c, t);

  // parcel di destinasi
  for (const d of g.drops) drawDrop(ctx, d, t);

  // kenderaan pemain
  if (g.mode === 'drive') drawVehicle(ctx, { ...g.active, kind: g.activeType, isPlayer: true, night: g.night || 0 }, t);
  else drawFoot(ctx, g.player, t);

  // parcel dalam tangan
  if (g.player.parcel && g.mode === 'walk') drawParcel(ctx, g.player.x, g.player.z - 8);

  // penanda destinasi
  if (g.order) drawMarker(ctx, g.order.marker.x, g.order.marker.z, t);

  // teks terapung
  for (const f of g.floaters) {
    const a = 1 - f.t / f.life;
    ctx.globalAlpha = Math.max(0, a);
    ctx.fillStyle = f.col;
    ctx.font = 'bold 15px "Segoe UI",sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(f.text, f.x, f.y - f.t * 26);
    ctx.globalAlpha = 1;
  }

  // dialog pelanggan (HTML, bukan kanvas)
  ctx.restore();

  // hujan (partikel — koordinat skrin)
  if (g.rain > 0.05) {
    ctx.strokeStyle = 'rgba(170,212,255,.35)';
    ctx.lineWidth = 1;
    const n = Math.floor(120 * g.rain);
    for (let i = 0; i < n; i++) {
      const rx = ((i * 137.5 + t * 340) % W);
      const rz = ((i * 71.3 + t * 620) % H);
      ctx.beginPath();
      ctx.moveTo(rx, rz);
      ctx.lineTo(rx - 2, rz + 9);
      ctx.stroke();
    }
  }

  // vignette + suar lampu (skrin)
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 1.1);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,.35)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBuilding(ctx, b, t) {
  ctx.fillStyle = 'rgba(0,0,0,.4)';
  roundRect(ctx, b.x - b.w / 2 + 4, b.z - b.h / 2 + 5, b.w, b.h, 5); ctx.fill();
  ctx.fillStyle = b.color;
  roundRect(ctx, b.x - b.w / 2, b.z - b.h / 2, b.w, b.h, 5); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.25)';
  roundRect(ctx, b.x - b.w / 2 + 4, b.z - b.h / 2 + 4, b.w - 8, b.h - 8, 4); ctx.fill();
  // tingkap bercahaya
  const cols = Math.max(2, Math.floor(b.w / 12));
  const rows = Math.max(2, Math.floor(b.h / 12));
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      if ((i + j) % 3 === 0) continue;
      ctx.fillStyle = `rgba(255,210,110,${0.55 + Math.sin(t * 1.5 + i + j) * 0.1})`;
      ctx.fillRect(b.x - b.w / 2 + 8 + i * 12, b.z - b.h / 2 + 8 + j * 12, 6, 5);
    }
  }
  // papan tanda
  if (b.kind === 'hub') {
    ctx.fillStyle = '#ffe08a';
    ctx.font = 'bold 12px "Segoe UI",sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HUB KURIER', b.x, b.z + 4);
  }
}

function drawHouse(ctx, h, t) {
  ctx.fillStyle = 'rgba(0,0,0,.4)';
  ctx.fillRect(h.x - h.w / 2 + 3, h.z - h.h / 2 + 4, h.w, h.h);
  ctx.fillStyle = h.color;
  ctx.fillRect(h.x - h.w / 2, h.z - h.h / 2, h.w, h.h);
  // bumbung
  ctx.fillStyle = 'rgba(0,0,0,.28)';
  ctx.beginPath();
  ctx.moveTo(h.x - h.w / 2, h.z - h.h / 2);
  ctx.lineTo(h.x + h.w / 2, h.z - h.h / 2);
  ctx.lineTo(h.x, h.z);
  ctx.closePath(); ctx.fill();
  // tingkap
  ctx.fillStyle = 'rgba(255,215,120,.8)';
  ctx.fillRect(h.x - 6, h.z - 3, 5, 5);
  ctx.fillRect(h.x + 2, h.z - 3, 5, 5);
  // pintu
  ctx.fillStyle = '#1a1208';
  ctx.fillRect(h.x - 3, h.z + h.h / 2 - 5, 6, 5);
}

function drawPetrol(ctx, p, t) {
  // kanopi
  ctx.fillStyle = 'rgba(255,255,255,.06)';
  roundRect(ctx, p.x - 26, p.z - 16, 52, 32, 5); ctx.fill();
  ctx.strokeStyle = 'rgba(200,210,220,.3)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // papan tanda
  ctx.fillStyle = '#ffb020';
  ctx.font = 'bold 12px "Segoe UI",sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('⛽', p.x, p.z - 20);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 9px "Segoe UI",sans-serif';
  ctx.fillText('STESEN MINYAK', p.x, p.z + 26);
  // pam
  for (const ox of [-12, 12]) {
    for (const oz of [-6, 6]) {
      ctx.fillStyle = '#c0392b';
      ctx.fillRect(p.x + ox - 2, p.z + oz - 2, 4, 4);
    }
  }
}

function drawHub(ctx, hub, g, t) {
  // gelang hijau hub
  const pulse = 0.6 + Math.sin(t * 3) * 0.15;
  ctx.strokeStyle = `rgba(43,212,115,${pulse})`;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(hub.x, hub.z, 18, 0, TAU); ctx.stroke();
  ctx.fillStyle = 'rgba(43,212,115,.12)';
  ctx.beginPath(); ctx.arc(hub.x, hub.z, 18, 0, TAU); ctx.fill();
  // parcel pickup
  if (g.pickupReady) drawParcel(ctx, g.pickup.x, g.pickup.z);
}

function drawLamps(ctx, t) {
  for (let i = 0; i <= CFG.N; i++) {
    for (let k = 0; k < CFG.N; k++) {
      const z0 = k * P + RW / 2 + 10;
      for (let z = z0; z < (k + 1) * P - RW / 2 - 6; z += 46) {
        for (const [lx, lz] of [[i * P + RW / 2 + 1.5, z], [i * P - RW / 2 - 1.5, z + 23]]) {
          drawLamp(ctx, lx, lz, t);
        }
      }
    }
  }
  // lampu tepi jalan mendatar
  for (let k = 0; k <= CFG.N; k++) {
    for (let i = 0; i < CFG.N; i++) {
      const x0 = i * P + RW / 2 + 10;
      for (let x = x0; x < (i + 1) * P - RW / 2 - 6; x += 46) {
        for (const [lx, lz] of [[x, k * P + RW / 2 + 1.5], [x + 23, k * P - RW / 2 - 1.5]]) {
          drawLamp(ctx, lx, lz, t);
        }
      }
    }
  }
}

function drawLamp(ctx, x, z, t) {
  const pulse = 0.85 + Math.sin(t * 1.6 + x * 0.03) * 0.08;
  const rg = ctx.createRadialGradient(x, z, 2, x, z, 34);
  rg.addColorStop(0, `rgba(255,200,90,${0.3 * pulse})`);
  rg.addColorStop(1, 'rgba(255,200,90,0)');
  ctx.fillStyle = rg;
  ctx.beginPath(); ctx.arc(x, z, 34, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffe08a';
  ctx.beginPath(); ctx.arc(x, z, 2.2, 0, TAU); ctx.fill();
}

function drawSignal(ctx, it, city, t) {
  const zs = city.light(it.i, it.k, 'z', t);
  const xs = city.light(it.i, it.k, 'x', t);
  for (const [cx, cz] of [[-1, -1], [1, 1]]) {
    const px = it.x + cx * (RW / 2 + 2.5);
    const pz = it.z + cz * (RW / 2 + 2.5);
    ctx.fillStyle = '#1a1d24';
    ctx.fillRect(px - 2, pz - 2, 4, 4);
    const zc = zs === 'green' ? '#2bd473' : zs === 'yellow' ? '#ffc93c' : '#ff5d5d';
    const xc = xs === 'green' ? '#2bd473' : xs === 'yellow' ? '#ffc93c' : '#ff5d5d';
    ctx.fillStyle = zc;
    ctx.beginPath(); ctx.arc(px, pz - 1.2, 1.4, 0, TAU); ctx.fill();
    ctx.fillStyle = xc;
    ctx.beginPath(); ctx.arc(px, pz + 1.2, 1.4, 0, TAU); ctx.fill();
  }
}

function drawVehicle(ctx, v, t) {
  ctx.save();
  ctx.translate(v.pos ? v.pos.x : v.x, v.pos ? v.pos.z : v.z);
  ctx.rotate(-v.yaw + Math.PI);
  const len = v.len || 16, wid = v.wid || 8;
  const kind = v.kind || 'car';
  // bayang
  ctx.fillStyle = 'rgba(0,0,0,.45)';
  roundRect(ctx, -wid / 2 + 1.5, -len / 2 + 2.5, wid, len, 2); ctx.fill();

  if (kind === 'bike') {
    ctx.fillStyle = v.color || '#e8e8e8';
    roundRect(ctx, -wid / 2, -len / 2, wid, len * 0.7, 1.6); ctx.fill();
    // kotak penghantaran
    ctx.fillStyle = v.isPlayer ? '#1f9d55' : '#8c6a2f';
    ctx.fillRect(-wid / 2 + 0.5, -len / 2 + 0.5, wid - 1, len * 0.32);
    ctx.fillStyle = '#151515';
    ctx.beginPath(); ctx.arc(0, len * 0.24, 1.3, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -len * 0.1, 1.3, 0, TAU); ctx.fill();
  } else {
    ctx.fillStyle = v.color || '#f2f2f0';
    roundRect(ctx, -wid / 2, -len / 2, wid, len, 2.4); ctx.fill();
    if (v.isPlayer) {
      ctx.fillStyle = '#1f9d55';
      ctx.fillRect(-wid / 2, -len * 0.12, wid, len * 0.16);
      ctx.fillRect(-wid / 2, len * 0.12, wid, len * 0.07);
    }
    // cermin depan
    ctx.fillStyle = 'rgba(30,45,60,.9)';
    roundRect(ctx, -wid / 2 + 1.2, len * 0.16, wid - 2.4, len * 0.14, 1); ctx.fill();
    // lampu depan
    ctx.fillStyle = '#fff6cc';
    ctx.fillRect(-wid / 2 + 0.8, len / 2 - 1.2, 1.8, 1);
    ctx.fillRect(wid / 2 - 2.6, len / 2 - 1.2, 1.8, 1);
    // lampu belakang
    ctx.fillStyle = '#ff3b3b';
    ctx.fillRect(-wid / 2 + 0.8, -len / 2 + 0.4, 1.8, 0.9);
    ctx.fillRect(wid / 2 - 2.6, -len / 2 + 0.4, 1.8, 0.9);
    // tayar
    ctx.fillStyle = '#101114';
    ctx.fillRect(-wid / 2 - 0.6, len * 0.2, 1.2, len * 0.16);
    ctx.fillRect(wid / 2 - 0.6, len * 0.2, 1.2, len * 0.16);
    ctx.fillRect(-wid / 2 - 0.6, -len * 0.34, 1.2, len * 0.16);
    ctx.fillRect(wid / 2 - 0.6, -len * 0.34, 1.2, len * 0.16);
  }
  // lampu hadapan menyala (sorotan) — lebih luas waktu gelap
  if (v.isPlayer) {
    const glow = 0.16 + (v.night || 0) * 0.14;
    const gx = 0, gz = len / 2;
    const grad = ctx.createLinearGradient(0, gz, 0, gz + 40);
    grad.addColorStop(0, `rgba(255,240,180,${glow})`);
    grad.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-wid / 2, gz); ctx.lineTo(wid / 2, gz);
    ctx.lineTo(wid * 1.6, gz + 40); ctx.lineTo(-wid * 1.6, gz + 40);
    ctx.closePath(); ctx.fill();
    // lampu depan
    ctx.fillStyle = 'rgba(255,246,204,.9)';
    ctx.beginPath(); ctx.arc(0, gz, 1.2, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function drawPed(ctx, p, t) {
  const bob = Math.sin(p.bob) * 0.8;
  ctx.save();
  ctx.translate(p.x, p.z);
  ctx.rotate(-p.yaw + Math.PI);
  ctx.fillStyle = 'rgba(0,0,0,.4)';
  ctx.beginPath(); ctx.ellipse(0, 1.5, 3, 1.6, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = p.color;
  roundRect(ctx, -2.4, -2.4, 4.8, 5.2, 1.6); ctx.fill();
  ctx.fillStyle = '#e0b48a';
  ctx.beginPath(); ctx.arc(0, -3.4 + bob, 2, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawCustomer(ctx, c, t) {
  const bob = Math.sin(t * 3 + c.x) * 0.6;
  ctx.save();
  ctx.translate(c.x, c.z);
  ctx.fillStyle = 'rgba(0,0,0,.4)';
  ctx.beginPath(); ctx.ellipse(0, 1.5, 3, 1.6, 0, 0, TAU); ctx.fill();
  // badan
  ctx.fillStyle = ['#c0392b', '#2980b9', '#8e44ad', '#27ae60'][Math.floor(c.x) % 4];
  roundRect(ctx, -2.6, -2.6 + bob, 5.2, 5.6, 1.6); ctx.fill();
  // kepala
  ctx.fillStyle = '#e0b48a';
  ctx.beginPath(); ctx.arc(0, -3.6 + bob, 2.1, 0, TAU); ctx.fill();
  // rambut
  ctx.fillStyle = '#2a2018';
  ctx.beginPath(); ctx.arc(0, -4.2 + bob, 2.1, Math.PI, 0); ctx.fill();
  // gelembung dialog
  ctx.fillStyle = '#fff';
  roundRect(ctx, -6, -12, 12, 6, 2); ctx.fill();
  ctx.fillStyle = '#1a1a1a';
  ctx.font = 'bold 5px "Segoe UI",sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('...', 0, -7.5);
  ctx.restore();
}

function drawDialogue(ctx, d, W, H) {
  const w = Math.min(420, W * 0.6), h = 64;
  const x = (W - w) / 2, y = H - h - 90;
  const a = Math.min(1, (d.life - d.t) * 2, d.t * 6);
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(8,12,20,.92)';
  roundRect(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,200,90,.75)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#ffd35c';
  ctx.font = 'bold 13px "Segoe UI",sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(d.name + ' ' + '★'.repeat(d.rating), x + 14, y + 22);
  ctx.fillStyle = '#e8eef4';
  ctx.font = '13px "Segoe UI",sans-serif';
  ctx.fillText('"' + d.line + '"', x + 14, y + 46);
  ctx.globalAlpha = 1;
}

function drawFoot(ctx, p, t) {
  const bob = p.moving ? Math.sin(t * 10) * 0.8 : 0;
  ctx.save();
  ctx.translate(p.x, p.z);
  ctx.rotate(-p.yaw + Math.PI);
  ctx.fillStyle = 'rgba(0,0,0,.45)';
  ctx.beginPath(); ctx.ellipse(0, 1.5, 3.4, 1.8, 0, 0, TAU); ctx.fill();
  // badan
  ctx.fillStyle = '#1f9d55';
  roundRect(ctx, -2.8, -2.8 + bob, 5.6, 6, 1.8); ctx.fill();
  // topi
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, -2.2, -5.4 + bob, 4.4, 2.2, 1); ctx.fill();
  // kepala
  ctx.fillStyle = '#d9a06e';
  ctx.beginPath(); ctx.arc(0, -3.6 + bob, 2.2, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawParcel(ctx, x, z) {
  ctx.fillStyle = '#c08a45';
  roundRect(ctx, x - 3.5, z - 3.5, 7, 7, 1); ctx.fill();
  ctx.fillStyle = '#f0d9a8';
  ctx.fillRect(x - 3.5, z - 0.6, 7, 1.2);
  ctx.fillRect(x - 0.6, z - 3.5, 1.2, 7);
}

function drawDrop(ctx, d, t) {
  if (!d.delivered) return;
  drawParcel(ctx, d.x, d.z);
  const pulse = 0.5 + Math.sin(t * 4) * 0.2;
  ctx.strokeStyle = `rgba(43,212,115,${pulse})`;
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(d.x, d.z, 10, 0, TAU); ctx.stroke();
}

function drawMarker(ctx, x, z, t) {
  const pulse = 0.55 + Math.sin(t * 4) * 0.25;
  ctx.strokeStyle = `rgba(43,212,115,${pulse})`;
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(x, z, 16 + Math.sin(t * 4) * 2, 0, TAU); ctx.stroke();
  ctx.fillStyle = `rgba(43,212,115,${0.08 + pulse * 0.06})`;
  ctx.beginPath(); ctx.arc(x, z, 16, 0, TAU); ctx.fill();
  // anak panah kecil
  ctx.fillStyle = '#2bd473';
  ctx.beginPath();
  ctx.moveTo(x, z - 22);
  ctx.lineTo(x + 5, z - 15);
  ctx.lineTo(x - 5, z - 15);
  ctx.closePath(); ctx.fill();
}
