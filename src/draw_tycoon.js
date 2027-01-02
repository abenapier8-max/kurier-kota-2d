// Lukisan 2D — mod tycoon (bandar + rider + hub)
import { CFG, ROAD_COL, GROUND_COL, BLOCK_COL } from './data.js';

const P = CFG.PITCH, RW = CFG.ROAD_W;
const TAU = Math.PI * 2;

export function drawTycoon(ctx, g, view, W, H, t) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0a1018';
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(view.zoom, view.zoom);
  ctx.translate(-view.camX, -view.camZ);

  const city = g.city;

  ctx.fillStyle = GROUND_COL;
  ctx.fillRect(-80, -80, CFG.N * P + RW + 160, CFG.N * P + RW + 160);

  ctx.fillStyle = ROAD_COL;
  for (let i = 0; i <= CFG.N; i++) {
    ctx.fillRect(i * P - RW / 2, -RW / 2, RW, CFG.N * P + RW);
    ctx.fillRect(-RW / 2, i * P - RW / 2, CFG.N * P + RW, RW);
  }

  ctx.strokeStyle = 'rgba(255,200,80,.5)';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([9, 9]);
  for (let i = 0; i <= CFG.N; i++) {
    ctx.beginPath(); ctx.moveTo(i * P, -RW / 2); ctx.lineTo(i * P, CFG.N * P + RW / 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-RW / 2, i * P); ctx.lineTo(CFG.N * P + RW / 2, i * P); ctx.stroke();
  }
  ctx.setLineDash([]);

  for (const b of city.blocks) {
    ctx.fillStyle = BLOCK_COL;
    ctx.fillRect(b.x, b.z, b.w, b.h);
  }
  for (const b of city.buildings) drawBuilding(ctx, b, t);
  for (const h of city.houses) drawHouse(ctx, h, t);
  for (const p of city.petrol) drawPetrol(ctx, p);
  drawHub(ctx, city.hub, g, t);
  drawLamps(ctx, t);
  for (const c of g.cars) drawVehicle(ctx, c);
  for (const p of g.peds) drawPed(ctx, p, t);
  for (const r of g.riders) drawRider(ctx, r, t);

  // parcel menunggu di hub
  for (const p of g.parcels) {
    if (p.status !== 'waiting') continue;
    ctx.fillStyle = '#c08a45';
    ctx.fillRect(city.hub.x - 3 + (p.id % 4) * 2, city.hub.z - 3 + (p.id % 3) * 2, 6, 6);
  }

  // penanda destinasi parcel yang sedang dihantar
  for (const r of g.riders) {
    for (const p of r.parcels) {
      ctx.strokeStyle = 'rgba(43,212,115,.6)';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(p.dest.door.x, p.dest.door.z, 13, 0, TAU); ctx.stroke();
    }
  }

  // teks terapung
  for (const f of g.floaters) {
    const a = 1 - f.t / f.life;
    ctx.globalAlpha = Math.max(0, a);
    ctx.fillStyle = f.col;
    ctx.font = 'bold 14px "Segoe UI",sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(f.text, f.x, f.y - f.t * 24);
    ctx.globalAlpha = 1;
  }

  ctx.restore();

  if (g.rain > 0.05) {
    ctx.strokeStyle = 'rgba(170,212,255,.35)';
    ctx.lineWidth = 1;
    const n = Math.floor(110 * g.rain);
    for (let i = 0; i < n; i++) {
      const rx = ((i * 137.5 + t * 340) % W);
      const rz = ((i * 71.3 + t * 620) % H);
      ctx.beginPath(); ctx.moveTo(rx, rz); ctx.lineTo(rx - 2, rz + 9); ctx.stroke();
    }
  }

  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 1.15);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,.38)');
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
  const cols = Math.max(2, Math.floor(b.w / 12));
  const rows = Math.max(2, Math.floor(b.h / 12));
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    if ((i + j) % 3 === 0) continue;
    ctx.fillStyle = `rgba(255,210,110,${0.55 + Math.sin(t * 1.5 + i + j) * 0.1})`;
    ctx.fillRect(b.x - b.w / 2 + 8 + i * 12, b.z - b.h / 2 + 8 + j * 12, 6, 5);
  }
  if (b.kind === 'hub') {
    ctx.fillStyle = '#ffe08a';
    ctx.font = 'bold 11px "Segoe UI",sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HUB', b.x, b.z + 4);
  }
}

function drawHouse(ctx, h) {
  ctx.fillStyle = 'rgba(0,0,0,.4)';
  ctx.fillRect(h.x - h.w / 2 + 3, h.z - h.h / 2 + 4, h.w, h.h);
  ctx.fillStyle = h.color;
  ctx.fillRect(h.x - h.w / 2, h.z - h.h / 2, h.w, h.h);
  ctx.fillStyle = 'rgba(0,0,0,.28)';
  ctx.beginPath();
  ctx.moveTo(h.x - h.w / 2, h.z - h.h / 2);
  ctx.lineTo(h.x + h.w / 2, h.z - h.h / 2);
  ctx.lineTo(h.x, h.z);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,215,120,.8)';
  ctx.fillRect(h.x - 6, h.z - 3, 5, 5);
  ctx.fillRect(h.x + 2, h.z - 3, 5, 5);
  ctx.fillStyle = '#1a1208';
  ctx.fillRect(h.x - 3, h.z + h.h / 2 - 5, 6, 5);
}

function drawPetrol(ctx, p) {
  ctx.fillStyle = 'rgba(255,255,255,.06)';
  roundRect(ctx, p.x - 26, p.z - 16, 52, 32, 5); ctx.fill();
  ctx.fillStyle = '#ffb020';
  ctx.font = 'bold 12px "Segoe UI",sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('⛽', p.x, p.z - 20);
}

function drawHub(ctx, hub, g, t) {
  const pulse = 0.6 + Math.sin(t * 3) * 0.15;
  ctx.strokeStyle = `rgba(43,212,115,${pulse})`;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(hub.x, hub.z, 24, 0, TAU); ctx.stroke();
  ctx.fillStyle = 'rgba(43,212,115,.1)';
  ctx.beginPath(); ctx.arc(hub.x, hub.z, 24, 0, TAU); ctx.fill();
}

function drawLamps(ctx, t) {
  for (let i = 0; i <= CFG.N; i++) {
    for (let k = 0; k < CFG.N; k++) {
      const z0 = k * P + RW / 2 + 10;
      for (let z = z0; z < (k + 1) * P - RW / 2 - 6; z += 46) {
        lamp(ctx, i * P + RW / 2 + 1.5, z, t);
        lamp(ctx, i * P - RW / 2 - 1.5, z + 23, t);
      }
    }
  }
  for (let k = 0; k <= CFG.N; k++) {
    for (let i = 0; i < CFG.N; i++) {
      const x0 = i * P + RW / 2 + 10;
      for (let x = x0; x < (i + 1) * P - RW / 2 - 6; x += 46) {
        lamp(ctx, x, k * P + RW / 2 + 1.5, t);
        lamp(ctx, x + 23, k * P - RW / 2 - 1.5, t);
      }
    }
  }
}

function lamp(ctx, x, z, t) {
  const pulse = 0.85 + Math.sin(t * 1.6 + x * 0.03) * 0.08;
  const rg = ctx.createRadialGradient(x, z, 2, x, z, 34);
  rg.addColorStop(0, `rgba(255,200,90,${0.3 * pulse})`);
  rg.addColorStop(1, 'rgba(255,200,90,0)');
  ctx.fillStyle = rg;
  ctx.beginPath(); ctx.arc(x, z, 34, 0, TAU); ctx.fill();
}

function drawVehicle(ctx, v) {
  ctx.save();
  ctx.translate(v.pos ? v.pos.x : v.x, v.pos ? v.pos.z : v.z);
  ctx.rotate(-v.yaw + Math.PI);
  const len = v.len || 16, wid = v.wid || 8;
  ctx.fillStyle = 'rgba(0,0,0,.45)';
  roundRect(ctx, -wid / 2 + 1.5, -len / 2 + 2.5, wid, len, 2); ctx.fill();
  ctx.fillStyle = v.color;
  roundRect(ctx, -wid / 2, -len / 2, wid, len, 2.2); ctx.fill();
  ctx.fillStyle = 'rgba(30,45,60,.9)';
  roundRect(ctx, -wid / 2 + 1.2, len * 0.14, wid - 2.4, len * 0.16, 1); ctx.fill();
  ctx.fillStyle = '#fff6cc';
  ctx.fillRect(-wid / 2 + 0.8, len / 2 - 1.2, 1.8, 1);
  ctx.fillRect(wid / 2 - 2.6, len / 2 - 1.2, 1.8, 1);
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

function drawRider(ctx, r, t) {
  const moving = r.path.length > 0;
  const bob = moving ? Math.sin(t * 14 + r.id) * 0.5 : 0;
  ctx.save();
  ctx.translate(r.x, r.z);
  ctx.rotate(-r.yaw + Math.PI);
  ctx.fillStyle = 'rgba(0,0,0,.45)';
  ctx.beginPath(); ctx.ellipse(0, 2, 3.6, 1.8, 0, 0, TAU); ctx.fill();
  // motosikal
  ctx.fillStyle = '#1f9d55';
  roundRect(ctx, -2.6, -4.4, 5.2, 8.8, 1.6); ctx.fill();
  // kotak parcel di belakang
  ctx.fillStyle = r.carrying > 0 ? '#8c6a2f' : '#3a4a44';
  ctx.fillRect(-2.2, 2, 4.4, 2.2);
  // penunggang
  ctx.fillStyle = r.color;
  roundRect(ctx, -2, -2 + bob, 4, 4.4, 1.4); ctx.fill();
  ctx.fillStyle = '#e0b48a';
  ctx.beginPath(); ctx.arc(0, -3 + bob, 1.8, 0, TAU); ctx.fill();
  // topi keledar
  ctx.fillStyle = '#1f9d55';
  ctx.beginPath(); ctx.arc(0, -3.4 + bob, 1.9, Math.PI, 0); ctx.fill();
  // nama
  ctx.font = 'bold 5px "Segoe UI",sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,.6)';
  ctx.fillRect(-14, -12, 28, 6);
  ctx.fillStyle = '#fff';
  ctx.fillText(r.name, 0, -7.6);
  ctx.restore();

  // status emoji
  let st = '';
  if (r.state === 'off') st = '🏖';
  else if (r.state === 'delivering') st = '📦';
  else if (r.state === 'returning') st = '↩';
  if (st) {
    ctx.font = '7px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(st, r.x, r.z - 16);
  }
}
