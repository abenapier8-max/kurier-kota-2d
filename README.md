# Ninja Express Tycoon — Syarikat Kurier 3D

Tycoon syarikat kurier dalam browser: **kau tauke**. Satu babak 3D (pekarangan
hub), upah rider, agih parcel, urus kenderaan, dan hadapi hal sebenar — rider
minta cuti, pelanggan tiada di rumah, hujan, parcel rosak.

**Three.js r188 (WebGL2)** — babak ringan (~7k triangle, ~200 draw calls), PWA,
tiada backend, semua fail statik.

## Main

https://abenapier8-max.github.io/kurier-kota-2d/

Atau lokal: `npx serve .`

## Cara main

1. Tekan **MULA** — pekarangan hub dimuatkan, parcel menunggu di meja sorting.
2. **Klik parcel** (panel tengah) → **klik rider** (panel kanan) untuk agih.
3. Rider jalan ke motor, naik, keluar pagar, pergi ke destinasi, balik.
4. Bila **kejadian** muncul (popup), pilih keputusan: luluskan cuti, ganti rugi, dll.
5. Hari tamat → **laporan untung/rugi** → tekan HARI SETERUSNYA.
6. **URUS SYARIKAT** — beli kenderaan, upah rider, buang rider, tengok log.

## Babak 3D

- Bangunan hub **NINJA EXPRESS** dengan papan tanda, awning, tiang
- Meja sorting dengan longgokan parcel (bilangan ikut parcel menunggu)
- 2 rak gudang berisi kotak
- 4 slot parkir motor + 4 rider (warna berbeza setiap orang)
- Gerbang keluar dengan papan tanda **GERBANG KELUAR**
- Jalan mendatar dengan garis kuning di depan gerbang
- Lampu jalan hangat (2 titik cahaya), lampu ikut masa malam
- Hujan (partikel) bila kejadian hujan
- Kamera tetap satu angle, sedikit sway lembut

## Hal roleplay

| Kejadian | Keputusan | Kesan |
|---|---|---|
| 🏖️ Rider minta cuti | Lulus / Tolak | Morale, reputasi |
| 🏠 Pelanggan tiada di rumah | Cuba esok / Pulangkan | Reputasi |
| ⏰ Rider lambat | Minta maaf RM5 / Biar | Reputasi |
| 📦 Parcel rosak | Ganti RM15 / Tak layan | Reputasi |
| 📄 Kontrak kilang | Terima / Tolak | Wang, reputasi |
| 🌧️ Hujan lebat | — | Rider perlahan |

Kalau tak jawab dalam 9 saat, ia auto-pilih pilihan pertama.

## Ekonomi

- **Pendapatan** — yuran parcel RM14–26 + reputasi
- **Kos** — gaji rider RM40–55, sewa RM40, minyak 12% pendapatan
- **Reputasi** — tinggi = lebih banyak parcel esok

## Struktur

```
index.html          HUD, panel parcel, panel rider, modal urus, laporan
style.css
src/data.js         tetapan, kenderaan, calon rider
src/tycoon.js       logik: rider, parcel, kejadian, ekonomi (tanpa DOM)
src/scene3d.js      babak 3D Three.js (hub, rider, parcel, hujan)
src/main_tycoon.js  gelung, UI, butang, audio
vendor/             three.module.js + three.core.js (r188)
sw.js               service worker (PWA)
tools/              ujian headless + penjana ikon
```

## Ujian

```bash
node tools/test_3d.mjs          # babak 3D render, klik MULA, agih, kejadian, laporan
node tools/test_3d_mobile.mjs   # emulasi iPhone: render 3D, tiada overflow
```

## Had

- Model 3D geometri ringkas (kotak, silinder, torus) — bukan GLB bertekstur
- Rider "pergi" dengan animasi keluar pagar, bukan simulasi jalan raya penuh
- Belum ada simpanan merentas sesi
- Belum ada cawangan kedua
- "Ninja Express" jenama rekaan — bukan Ninja Van
