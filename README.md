# Ninja Express Tycoon — Syarikat Kurier 3D

Tycoon syarikat kurier dalam browser: **kau tauke**. Satu babak 3D (pekarangan
hub), upah rider, agih parcel, urus kenderaan & hub, dan hadapi hal sebenar.

**Three.js r188 (WebGL2)** — babak ringan (~7k triangle, ~200 draw calls), PWA,
tiada backend, semua fail statik.

## Main

https://abenapier8-max.github.io/kurier-kota-2d/

Atau lokal: `npx serve .`

## Cara main

1. Tekan **MULA** — pekarangan hub dimuatkan, parcel menunggu di meja sorting.
2. **Klik parcel** (panel tengah) → **klik rider** (panel kanan) untuk agih.
3. Rider jalan ke motor, naik, keluar pagar, pergi ke destinasi, balik.
4. Bila **kejadian** muncul (popup), pilih keputusan.
5. Hari tamat → **laporan untung/rugi** → tekan HARI SETERUSNYA.
6. **URUS SYARIKAT** — kenderaan, upah rider, rider, hub, log.

## Notifikasi

🔔 Butang loceng di atas kanan — ada **badge merah** bilangan belum baca.

- Setiap kejadian tercatat: parcel siap, rider cuti, hujan, keputusan, hari baru
- Klik butang → panel buka, semua ditanda dibaca
- Klik satu baris → tanda satu sahaja dibaca
- **✓** tanda semua dibaca · **▾/▸** tutup/buka panel
- Setiap baris ada masa (Hari + jam)

## Panel boleh tutup/buka

Panel **Parcel Hari Ini**, **Rider**, dan **Notifikasi** ada butang **▾ / ▸**.
Klik untuk kecilkan (max-height 44px) — skrin 3D nampak lebih luas.
Panel kekal separa lutsinar bila ditutup.

## Hal roleplay (semua)

| Kejadian | Pilihan | Kesan |
|---|---|---|
| 🏖️ Rider minta cuti | Lulus / Tolak | Morale, reputasi |
| 🤒 Rider demam | Hantar klinik RM25 / Rehat rumah | Morale, reputasi |
| 🏠 Pelanggan tiada di rumah | Cuba esok / Pulangkan | Reputasi |
| ⏰ Rider lambat | Minta maaf RM5 / Biar | Reputasi |
| 📦 Parcel rosak | Ganti RM15 / Tak layan | Reputasi |
| 📄 Kontrak kilang | Terima / Tolak | Wang, reputasi |
| 🚓 Polis sekatan | Bayar saman RM30 / Lari | Reputasi |
| 🌊 Banjir kilat | — | Jalan tutup, parcel lambat |
| 🔍 Parcel hilang | Siasat RM20 / Tuntut insurans | Wang, reputasi |
| 🏪 Pesaing buka cawangan | Turun harga / Kekalkan | Reputasi |
| ☀️ Cuaca baik | — | Morale +4 |

Kalau tak jawab dalam 9 saat, auto-pilih pilihan pertama.

## Roleplay lain

- **Tip** — pelanggan kadang-kadang bagi RM2–5 (lebih kerap kalau rider jaga)
- **Review bintang** — 3–5★ ikut rider jaga, morale, tip; purata dalam laporan
- **Morale rider** — turun bila kerja kuat, naik bila cuti/rehat/latihan
- **Gaji awal (advance)** — bagi sekali sehari, morale +12
- **Latihan rider** — RM120: laju +1, jaga +1, morale +6 (max 3×)
- **Cuaca** — Cerah / Berawan / Panas / Hujan; hujan perlahan rider 25%, banjir 40%
- **Kod (COD)** — 22% parcel ada COD (penanda dalam senarai)
- **Auto-Sort** — hub upgrade yang agih parcel baru automatik

## Hub & kenderaan

| Item | Harga | Kesan |
|---|---|---|
| Motosikal | RM300 | Kapasiti 3 |
| Van | RM900 | Kapasiti 8 |
| Lori | RM2200 | Kapasiti 18 |
| Gudang Besar | RM180 (max 3) | +2 parcel/hari |
| Auto-Sort | RM300 | Auto-agih parcel |
| Bilik Rehat | RM220 | Morale rider +8/hari |

## Ekonomi

- **Pendapatan** — RM14–26 parcel + tip
- **Kos** — gaji RM40–55, sewa RM40, minyak 12% pendapatan
- **Reputasi** — tinggi = lebih banyak parcel esok

## Struktur

```
index.html          HUD, panel, notifikasi, modals
style.css
src/data.js         tetapan, kenderaan, calon rider
src/tycoon.js       logik: rider, parcel, kejadian, notifikasi, ekonomi
src/scene3d.js      babak 3D Three.js (hub, rider, parcel, hujan, banjir)
src/main_tycoon.js  gelung, UI, butang, audio
vendor/             three.module.js + three.core.js (r188)
sw.js               service worker (PWA, network-first)
tools/              ujian headless + penjana ikon
```

## Ujian

```bash
node tools/test_3d.mjs          # 3D render, MULA, agih, laporan, hari 2
node tools/test_notif.mjs       # notifikasi, badge, panel toggle, roleplay, upgrade
node tools/test_3d_mobile.mjs   # emulasi iPhone
node tools/test_sw_update.mjs   # SW update path (lawatan 2)
```

## Had

- Model 3D geometri ringkas (bukan GLB bertekstur)
- Rider "pergi" dengan animasi keluar pagar, bukan simulasi jalan raya
- Belum ada simpanan merentas sesi
- Belum ada cawangan kedua
- "Ninja Express" jenama rekaan — bukan Ninja Van
