# Kurier Kota 2D — Gaya Pasar Malam

Simulator kurier **2D top-down** dalam browser: pandu motosikal dan van, ambil
parcel di hub, hantar ke pintu rumah pelanggan. Bandar grid 5×5 dengan jalan,
rumah, kedai, stesen minyak, lampu isyarat dan trafik AI.

**Canvas 2D + JavaScript biasa** — tiada engine 3D, tiada backend, semua fail statik.

## Main

https://abenapier8-max.github.io/kurier-kota-2d/

Atau lokal: `npx serve .` (modul ES perlukan http, bukan `file://`)

## Kawalan

| Kunci | Fungsi |
|---|---|
| W A S D / anak panah | pandu / jalan |
| E | ambil parcel, mula misi, hantar, naik kenderaan |
| Q | turun kenderaan |
| V | zum dekat / jauh |
| H | hon |
| 1 / 2 | motosikal / van |
| R | tarik kenderaan ke jalan |

Di telefon: butang sentuh muncul automatik.

## Loop permainan

1. Pergi ke gelang hijau di hub, tekan **E** untuk ambil parcel.
2. Tekan **E** lagi untuk mula misi — anak panah hijau tunjuk destinasi.
3. Pandu ke rumah, turun kenderaan (**Q**), jalan ke pintu, tekan **E** untuk hantar.
4. Bayaran ikut jarak + ketepatan masa − kerosakan kenderaan. XP naik, level naik.
5. Malam tamat (3:20) → ringkasan → malam seterusnya.

## Apa yang ada

- **Bandar grid 5×5** — jalan 18 unit, lorong, lampu jalan, zebra cross, 9 simpang
  bersinyal (hijau/kuning/merah).
- **52 rumah** dengan pintu yang boleh dicapai, **32 bangunan** (kedai, gudang, hub).
- **2 kenderaan** — motosikal (87 km/j) dan van (63 km/j); pecutan, brek, stereng,
  kerosakan, minyak.
- **Trafik AI 26 kenderaan** — kereta, van, motosikal; ikut lorong kanan, berhenti
  di lampu merah, anti-gridlock watchdog.
- **16 pejalan kaki** — berjalan di kaki lima.
- **Stesen minyak** — isi minyak automatik bila berada dalam kawasan pam.
- **Gaya pasar malam** — cahaya hangat, lampu mentol, vignette, jalan gelap.
- **PWA** — boleh dipasang di telefon, cache offline.
- **Bunyi** — Web Audio (enjin, hon, koin).

## Struktur

```
index.html      HUD, menu, skrin tamat
style.css
src/data.js     tetapan, kenderaan, warna
src/world.js    bandar: jalan, blok, rumah, collider, isyarat
src/game.js     logik: fizik, trafik, misi, minyak (tanpa DOM)
src/draw.js     lukisan Canvas 2D
src/main.js     gelung, input, HUD, kamera, audio
sw.js           service worker
tools/          ujian headless + penjana ikon
```

## Ujian

```bash
node tools/test_game.mjs   # muat, fizik, trafik, aliran misi, piksel
node tools/test_full.mjs   # soak 30s, van, naik/turun, minyak, malam tamat, telefon
```

## Had

- 2D top-down sahaja (bukan 3D).
- Bandar 5×5 (lebih kecil dari versi 3D).
- Tiada simpanan merentas sesi.
- Model kenderaan geometri ringkas (bukan sprite bertekstur).
