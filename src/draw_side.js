// Lukisan 2D — PANDANGAN TEPI (side view) gaya tycoon pasar malam
import { CFG } from './data.js';

const TAU = Math.PI * 2;

export function drawSide(ctx, g, view, W, H, t) {
  const groundY = H * 0.80;
  const scale = Math.max(0.8, Math.min(1.8, W / 1100));
  const originX = (W - 809 * scale) / 2;
  const sx = (x) => originX + x * scale;
  const depth = (z) => (808 - z) * 0.22 * scale;   // z kecil = jauh = atas skrin
  const sy = (z) => groundY - depth(z);

  // ---------- langit malam ----------
  const sky = ctx.createLinearGradient(0, 0, 0, groundY);
  sky.addColorStop(0, '#0a1424');
  sky.addColorStop(0.55, '#122036');
  sky.addColorStop(1, '#1b2b3f');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // bulan + bintang
  ctx.fillStyle = 'rgba(255,240,200,.85)';
  ctx.beginPath(); ctx.arc(W * 0.82, H * 0.14, 22, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.55)';
  for (let i = 0; i < 40; i++) {
    const x = (i * 137.5) % W;
    const y = ((i * 71.3) % (H * 0.3));
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  // ---------- siluet bandar jauh ----------
  ctx.fillStyle = 'rgba(20,32,50,.9)';
  for (let i = 0; i < 26; i++) {
    const x = (i * 67) % W;
    const w = 30 + (i * 13) % 40;
    const h = 40 + (i * 29) % 110;
    ctx.fillRect(x, groundY - 40 - h, w, h);
  }

  // ---------- jalan (band mendatar) ----------
  ctx.fillStyle = '#2a3242';
  ctx.fillRect(0, groundY - 26, W, 52);
  ctx.fillStyle = '#3b4558';
  ctx.fillRect(0, groundY - 22, W, 44);
  // garis jalan
  ctx.strokeStyle = 'rgba(255,200,80,.5)';
  ctx.lineWidth = 2;
  ctx.setLineDash([18, 16]);
  ctx.beginPath(); ctx.moveTo(0, groundY); ctx.lineTo(W, groundY); ctx.stroke();
  ctx.setLineDash([]);

  // ---------- bangunan (facade) ----------
  const items = [];
  for (const b of g.city.buildings) items.push({ kind: 'b', x: b.x, z: b.z, o: b });
  for (const h of g.city.houses) items.push({ kind: 'h', x: h.x, z: h.z, o: h });
  items.sort((a, b) => a.z - b.z);

  for (const it of items) {
    if (it.kind === 'b') drawFacade(ctx, sx(it.x), sy(it.z), it.o.w * scale * 0.9, it.o.h * 2.4 * scale, it.o.color, it.o.kind, t, scale);
    else drawHouseFacade(ctx, sx(it.x), sy(it.z), it.o.w * scale * 0.9, it.o.h * 1.5 * scale, it.o.color, t, scale);
  }

  // ---------- hub (pejabat) ----------
  drawHubSide(ctx, sx(g.city.hub.x), sy(g.city.hub.z), scale, t);

  // ---------- parcel menunggu ----------
  for (const p of g.parcels) {
    if (p.status !== 'waiting') continue;
    const bx = sx(g.city.hub.x) + ((p.id % 5) - 2) * 9 * scale;
    const by = sy(g.city.hub.z) - 10 * scale - (p.id % 3) * 7 * scale;
    ctx.fillStyle = '#c08a45';
    ctx.fillRect(bx - 5 * scale, by - 6 * scale, 10 * scale, 8 * scale);
    ctx.fillStyle = '#f0d9a8';
    ctx.fillRect(bx - 5 * scale, by - 4 * scale, 10 * scale, 1.4 * scale);
  }

  // ---------- penanda destinasi ----------
  for (const r of g.riders) {
    for (const p of r.parcels) {
      const mx = sx(p.dest.door.x);
      const my = groundY - 46 * scale;
      const pulse = 0.5 + Math.sin(t * 4) * 0.25;
      ctx.strokeStyle = `rgba(43,212,115,${pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(mx, my, 10 * scale, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#2bd473';
      ctx.beginPath();
      ctx.moveTo(mx, my - 16 * scale); ctx.lineTo(mx + 6 * scale, my - 8 * scale); ctx.lineTo(mx - 6 * scale, my - 8 * scale);
      ctx.closePath(); ctx.fill();
    }
  }

  // ---------- pejalan kaki ----------
  const peds = g.peds.map(p => ({ z: p.z, p })).sort((a, b) => a.z - b.z);
  for (const { p } of peds) drawChar(ctx, sx(p.x), sy(p.z), p.color, 0.8, t, p.yaw, p.name);

  // ---------- rider ----------
  const riders = g.riders.map(r => ({ z: r.z, r })).sort((a, b) => a.z - b.z);
  for (const { r } of riders) drawRiderSide(ctx, sx(r.x), sy(r.z), r, scale, t);

  // ---------- teks terapung ----------
  for (const f of g.floaters) {
    const a = 1 - f.t / f.life;
    ctx.globalAlpha = Math.max(0, a);
    ctx.fillStyle = f.col;
    ctx.font = `bold ${Math.round(14 * Math.min(1.4, scale))}px "Segoe UI",sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(f.text, sx(f.x), sy(f.y) - f.t * 26);
    ctx.globalAlpha = 1;
  }

  // ---------- hujan ----------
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

  // vignette
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 1.15);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,.4)');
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

// facade bangunan (pandangan tepi)
function drawFacade(ctx, cx, by, w, h, color, kind, t, scale) {
  const x = cx - w / 2;
  const y = by - h;
  ctx.fillStyle = 'rgba(0,0,0,.45)';
  ctx.fillRect(x + 3, y + 4, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(0,0,0,.22)';
  ctx.fillRect(x, y, w, 5);
  // tingkap
  const cols = Math.max(2, Math.floor(w / (14 * scale)));
  const rows = Math.max(2, Math.floor(h / (16 * scale)));
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    if ((i + j) % 3 === 0) continue;
    ctx.fillStyle = `rgba(255,210,110,${0.55 + Math.sin(t * 1.5 + i + j) * 0.12})`;
    ctx.fillRect(x + 8 + i * 14 * scale, y + 12 + j * 16 * scale, 7 * scale, 8 * scale);
  }
  if (kind === 'hub') {
    ctx.fillStyle = '#1f9d55';
    ctx.fillRect(x + w * 0.1, y - 12 * scale, w * 0.8, 14 * scale);
    ctx.fillStyle = '#eafff0';
    ctx.font = `bold ${Math.round(11 * scale)}px "Segoe UI",sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('NINJA EXPRESS', cx, y - 2 * scale);
  }
  // pintu
  ctx.fillStyle = '#1a1208';
  ctx.fillRect(cx - 7 * scale, by - 22 * scale, 14 * scale, 22 * scale);
}

function drawHouseFacade(ctx, cx, by, w, h, color, t, scale) {
  const x = cx - w / 2;
  const y = by - h;
  ctx.fillStyle = 'rgba(0,0,0,.42)';
  ctx.fillRect(x + 3, y + 4, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
  // bumbung segi tiga
  ctx.fillStyle = '#5a3a2a';
  ctx.beginPath();
  ctx.moveTo(x - 4, y);
  ctx.lineTo(cx, y - 16 * scale);
  ctx.lineTo(x + w + 4, y);
  ctx.closePath();
  ctx.fill();
  // tingkap
  ctx.fillStyle = `rgba(255,215,120,${0.7 + Math.sin(t * 2 + cx) * 0.15})`;
  ctx.fillRect(cx - 10 * scale, y + h * 0.25, 7 * scale, 8 * scale);
  ctx.fillRect(cx + 3 * scale, y + h * 0.25, 7 * scale, 8 * scale);
  // pintu
  ctx.fillStyle = '#1a1208';
  ctx.fillRect(cx - 5 * scale, by - 16 * scale, 10 * scale, 16 * scale);
}

function drawHubSide(ctx, cx, by, scale, t) {
  const w = 150 * scale;
  const h = 70 * scale;
  const x = cx - w / 2;
  const y = by - h;
  ctx.fillStyle = 'rgba(0,0,0,.5)';
  ctx.fillRect(x + 4, y + 5, w, h);
  ctx.fillStyle = '#2f3b4d';
  ctx.fillRect(x, y, w, h);
  // papan tanda hijau
  ctx.fillStyle = '#1f9d55';
  ctx.fillRect(x + 8 * scale, y - 14 * scale, w - 16 * scale, 18 * scale);
  ctx.fillStyle = '#eafff0';
  ctx.font = `bold ${Math.round(12 * scale)}px "Segoe UI",sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('NINJA EXPRESS · HUB', cx, y - 2 * scale);
  // tingkap
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = `rgba(255,210,110,${0.6 + Math.sin(t * 2 + i) * 0.15})`;
    ctx.fillRect(x + 14 * scale + i * 30 * scale, y + 16 * scale, 20 * scale, 16 * scale);
  }
  // pintu
  ctx.fillStyle = '#101820';
  ctx.fillRect(cx - 16 * scale, by - 30 * scale, 32 * scale, 30 * scale);
  // gelang hijau
  const pulse = 0.55 + Math.sin(t * 3) * 0.2;
  ctx.strokeStyle = `rgba(43,212,115,${pulse})`;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(cx, by + 4, 46 * scale, 12 * scale, 0, 0, TAU); ctx.stroke();
}

// karakter ringkas pandangan tepi
function drawChar(ctx, x, y, color, size, t, yaw, name) {
  const s = size;
  ctx.fillStyle = 'rgba(0,0,0,.4)';
  ctx.beginPath(); ctx.ellipse(x, y + 2 * s, 7 * s, 3 * s, 0, 0, TAU); ctx.fill();
  // badan
  ctx.fillStyle = color;
  ctx.fillRect(x - 5 * s, y - 18 * s, 10 * s, 18 * s);
  // kepala
  ctx.fillStyle = '#e0b48a';
  ctx.beginPath(); ctx.arc(x, y - 22 * s, 5 * s, 0, TAU); ctx.fill();
  // rambut/topi
  ctx.fillStyle = '#2a2018';
  ctx.beginPath(); ctx.arc(x, y - 24 * s, 5 * s, Math.PI, 0); ctx.fill();
}

function drawRiderSide(ctx, x, y, r, scale, t) {
  const moving = r.path.length > 0;
  const bob = moving ? Math.sin(t * 16 + r.id) * 1.6 : 0;
  const s = scale;
  // bayang
  ctx.fillStyle = 'rgba(0,0,0,.45)';
  ctx.beginPath(); ctx.ellipse(x, y + 2 * s, 14 * s, 4 * s, 0, 0, TAU); ctx.fill();

  // motosikal (roda + badan)
  ctx.fillStyle = '#1f9d55';
  roundRect(ctx, x - 14 * s, y - 14 * s + bob, 28 * s, 8 * s, 3 * s); ctx.fill();
  ctx.fillStyle = '#14181c';
  ctx.beginPath(); ctx.arc(x - 11 * s, y - 4 * s, 5 * s, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 11 * s, y - 4 * s, 5 * s, 0, TAU); ctx.fill();

  // kotak parcel di belakang
  ctx.fillStyle = r.carrying > 0 || r.parcels.length ? '#8c6a2f' : '#3a4a44';
  ctx.fillRect(x - 18 * s, y - 26 * s + bob, 12 * s, 12 * s);
  ctx.fillStyle = '#c9a25c';
  ctx.fillRect(x - 18 * s, y - 20 * s + bob, 12 * s, 2 * s);

  // penunggang
  ctx.fillStyle = r.color;
  ctx.fillRect(x - 5 * s, y - 30 * s + bob, 10 * s, 18 * s);
  ctx.fillStyle = '#e0b48a';
  ctx.beginPath(); ctx.arc(x, y - 34 * s + bob, 5 * s, 0, TAU); ctx.fill();
  // topi keledar hijau
  ctx.fillStyle = '#1f9d55';
  ctx.beginPath(); ctx.arc(x, y - 36 * s + bob, 5.5 * s, Math.PI, 0); ctx.fill();
  ctx.fillRect(x - 5.5 * s, y - 36 * s + bob, 11 * s, 3 * s);

  // status emoji
  let st = '';
  if (r.state === 'off') st = '🏖';
  else if (r.state === 'delivering') st = '📦';
  else if (r.state === 'returning') st = '↩';
  if (st) {
    ctx.font = `${Math.round(11 * s)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(st, x, y - 44 * s + bob);
  }

  // nama
  ctx.font = `bold ${Math.round(9 * s)}px "Segoe UI",sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,.65)';
  const tw = ctx.measureText(r.name).width + 10;
  ctx.fillRect(x - tw / 2, y - 56 * s + bob, tw, 12 * s);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(r.name, x, y - 46 * s + bob);
}
