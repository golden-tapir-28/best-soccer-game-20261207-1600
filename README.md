# Garuda Cup — Sepak Bola 5v5

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![make.fun rank](https://make.fun/badge/best-soccer-game-20261207-1600/golden-tapir-28/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![make.fun reward](https://make.fun/badge/best-soccer-game-20261207-1600/golden-tapir-28/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

Bounty: https://make.fun/bounty/best-soccer-game-20261207-1600

Garuda FC melawan Komodo United dalam pertandingan sepak bola 5 lawan 5:
dua babak 60 detik, lapangan bergaris lengkap dengan dua gawang, papan skor
dan jam pertandingan, bola dengan fisika pantul dan gesek, kiper dan AI lawan
yang mengejar bola, menembak, dan mengumpan. Cetak gol, rayakan dengan
konfeti dan sorakan penonton, lalu lihat skor akhir dan main lagi.

## Cara main

- **WASD / tombol panah** — menggerakkan pemain yang dikendalikan (lingkar kuning).
- **Spasi** — menembak ke gawang lawan (arahkan dengan posisi mouse); tanpa bola, Spasi menerjang ke arah bola.
- **X** — mengumpan ke rekan setim yang paling maju.
- **Shift** — sprint (menguras stamina; stamina rendah = lari lebih lambat).
- **Klik di lapangan** — memerintahkan pemain yang dikendalikan berlari ke titik itu.
- **R** — main lagi setelah peluit akhir.

Kontrol otomatis berpindah ke pemain Garuda yang paling dekat dengan bola,
atau ke pembawa bola saat Garuda menguasai bola. Babak pertama 60 detik,
jeda singkat, lalu babak kedua; tim dengan gol terbanyak menang.

## Menjalankan

```sh
node serve.ts
# buka http://localhost:8080 di browser desktop
```

Game ini file statis murni (HTML/CSS/JS, tanpa library, tanpa network
request). Semua suara disintesis dengan Web Audio API, jadi tidak ada file
audio.

## Screenshot

Tiga screenshot di `screenshots/` adalah render nyata dari kode game ini,
diambil di browser dari mode deterministik:

- `1-start.jpg` — kickoff (`?shot=start&seed=1`)
- `2-play.jpg` — babak kedua sedang berjalan (`?shot=play&seed=1`)
- `3-end.jpg` — layar akhir pertandingan (`?shot=end&seed=1`)

## Struktur kode

- `game/src/main.js` — game loop dan alur pertandingan
- `game/src/match.js` — jam, babak, skor, gol, kickoff
- `game/src/pitch.js` — geometri dan gambar lapangan + gawang
- `game/src/ball.js` — fisika bola
- `game/src/players.js` — tim, formasi, stamina, AI lawan dan rekan
- `game/src/input.js` — keyboard dan mouse
- `game/src/audio.js` — suara sintetis (tendangan, peluit, sorakan)
- `game/src/render.js` — semua gambar: penonton, papan skor, pemain, menu, layar akhir
- `game/src/rng.js` — generator acak berbiji untuk mode screenshot
- `game/src/shots.js` — tiga mode deterministik untuk screenshot
- `main.ts` — program penyerahan (menyalin game + screenshot, menulis dossier.json)
- `vendor/makefun-game.ts` — library dossier dari kit, disalin apa adanya
