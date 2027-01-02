# Ninja Express Tycoon — Syarikat Kurier (Malaysia)

Tycoon syarikat kurier dalam browser: **kau tauke**. Upah rider, agih parcel ke
rumah pelanggan, urus kenderaan, dan hadapi hal sebenar — rider minta cuti,
pelanggan tiada di rumah, hujan, parcel rosak.

**Canvas 2D + JavaScript biasa** — tiada engine 3D, tiada backend, semua fail statik.

## Main

https://abenapier8-max.github.io/kurier-kota-2d/

Atau lokal: `npx serve .`

## Cara main

1. Tekan **MULA** — hari bermula dengan beberapa parcel menunggu di hub.
2. **Klik parcel** di panel tengah, kemudian **klik rider** di panel kanan untuk agih.
3. Rider pandu sendiri ikut jalan bandar → sampai → pelanggan terima → duit masuk.
4. Bila ada **kejadian** (kotak kuning bawah), pilih keputusan: luluskan cuti, ganti rugi, dll.
5. Hari tamat → **laporan untung/rugi** → tekan HARI SETERUSNYA.
6. Tekan **URUS SYARIKAT** untuk beli kenderaan, upah rider, buang rider, tengok log.

## Hal roleplay yang berlaku

| Kejadian | Keputusan kau |
|---|---|
| Rider minta cuti (anak demam) | Luluskan (morale naik, kurang rider) / Tolak (morale turun) |
| Pelanggan tiada di rumah | Cuba esok / Pulangkan ke hub (reputasi turun) |
| Rider lambat tersekat | Minta maaf + diskaun RM5 / Biar je (reputasi turun) |
| Parcel rosak | Ganti rugi RM15 / Tak layan (reputasi turun) |
| Hujan lebat | Rider bergerak perlahan |

Setiap kejadian ada kesan pada **wang, reputasi, dan morale rider**.

## Ekonomi

- **Pendapatan** — yuran parcel (RM14–26 + reputasi)
- **Kos** — gaji rider (RM40–55/hari), sewa hub RM40, minyak 12% pendapatan
- **Untung** — hari pertama dengan 2 rider ≈ RM10–30; naik bila tambah rider & kenderaan
- Parcel tak siap = reputasi turun, reputasi rendah = kurang parcel esok

## Rider (8 calon)

Setiap calon ada stat: **laju**, **jaga** (berhati-hati), **gaji**, **trait**
(berhati-hati / laju / kemas / sabar / berani / biasa).

## Kenderaan

| Kenderaan | Kapasiti | Harga |
|---|---|---|
| Motosikal | 3 | RM300 |
| Van | 8 | RM900 |
| Lori | 18 | RM2200 |

## Struktur

```
index.html          HUD, panel parcel, panel rider, modal urus, laporan
style.css
src/data.js         tetapan, kenderaan, calon rider, warna
src/world.js        bandar: jalan, blok, rumah, collider
src/tycoon.js       logik: rider, parcel, kejadian, ekonomi (tanpa DOM)
src/draw_tycoon.js  lukisan Canvas 2D
src/main_tycoon.js  gelung, UI, butang, audio
sw.js               service worker (PWA)
tools/              ujian headless + penjana ikon
```

## Ujian

```bash
node tools/test_tycoon.mjs   # klik MULA, agih parcel, rider gerak, kejadian, laporan, hari 2
```

## Had

- 2D top-down sahaja.
- Rider ikut laluan grid ringkas (bukan AI jalan raya penuh).
- Belum ada simpanan merentas sesi (state hilang bila refresh).
- Belum ada cawangan kedua / kontrak syarikat.
- Nama "Ninja Express" ialah jenama rekaan — bukan Ninja Van.
