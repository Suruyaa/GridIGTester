
# IG GridLab — Instagram Feed, Carousel & Puzzle Previewer
Aplikasi web 100% client-side untuk mengetes tampilan postingan Instagram sebelum di-upload: mendukung **Single Post**, **Seamless Carousel**, dan **Puzzle Grid** (`3×1`, `3×2`, `3×3`, `3×6`, hingga `3×10`).

## Fitur Utama

- **Simulasi Profil Instagram Web:** Header profil yang bisa diedit (foto profil, username, bio, website, jumlah pengikut, centang biru), lengkap dengan **Light / Dark Mode**.
- **Toggle Rasio Grid (`3:4 Baru` vs `1:1 Klasik`):** Langsung cek apakah potongan puzzle aman dari crop di grid Instagram versi terbaru maupun klasik.
- **Tampilan Detail Post ala Instagram Web:** Klik foto mana saja di grid untuk membuka modal post lengkap dengan swipe/panah carousel, edit caption, rasio post (`1:1`, `4:5`, `3:4`, `1.91:1`), tombol Like/Save interaktif, dan navigasi antar post.
- **Auto-Split & Export ZIP:**
  - **Puzzle Grid (`3×N`):** Upload 1 gambar besar, atur crop/zoom & opsi kompensasi jarak grid, lalu masukkan langsung ke feed preview atau **Download ZIP** dengan penamaan file sesuai urutan upload Instagram (`#1` kanan-bawah → `#N` kiri-atas).
  - **Seamless Carousel (`2–10 slide`):** Upload 1 gambar panorama, potong otomatis per slide, test swipe langsung di modal feed, atau download ZIP.
- **Upload Post / Carousel Satuan:** Upload 1 atau banyak gambar (bisa dijadikan 1 post carousel atau beberapa post terpisah untuk potongan puzzle dari Figma/Canva).
- **Drag-and-Drop Reorder & Simulasi Geser:** Drag tile untuk tukar posisi, atau klik **+ Simulasi Geser** untuk melihat efek pergeseran puzzle saat ada post baru masuk.
- **Auto-Save Lokal (IndexedDB):** Semua gambar dan draft tersimpan otomatis di browser tanpa perlu login atau server backend.

## Menjalankan Lokal

```bash
npm install
npm run dev
```

## Build & Deploy ke Cloud (`cloud.uym.ac.id` — Node.js)

1. Push repository ini ke Git (GitHub / GitLab).
2. Di dashboard **cloud.uym.ac.id**, pilih Jenis Aplikasi: **Node.js**.
3. Platform akan menjalankan:
   - Build: `npm run build`
   - Start: `npm start` (menjalankan `server.mjs` yang otomatis membaca `PORT` dari environment dan bind ke `0.0.0.0`).
# GridIGTester
