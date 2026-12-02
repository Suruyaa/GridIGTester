# IG GridLab — Instagram Feed, Carousel & Puzzle Previewer

Aplikasi web untuk mengetes tampilan postingan Instagram sebelum di-upload — mendukung **Single Post**, **Seamless Carousel**, **Puzzle Grid** (`3×1`, `3×2`, `3×3`, `3×6`, hingga `3×10`), dan **Bagikan Link Pratinjau (View-Only)** agar orang lain (klien/dosen/tim) bisa ikut melihat hasil preview langsung dari browser.

## Fitur Utama

- **Simulasi Profil Instagram Web:** Header profil yang bisa diedit (foto profil, username, bio, website, jumlah pengikut, centang biru), lengkap dengan **Light / Dark Mode**.
- **Toggle Rasio Grid (`3:4 Baru` vs `1:1 Klasik`):** Langsung cek apakah potongan puzzle aman dari crop di grid Instagram versi terbaru maupun klasik.
- **Tampilan Detail Post ala Instagram Web:** Klik foto mana saja di grid untuk membuka modal post ala Instagram Web (edge-to-edge sesuai rasio `1:1`, `4:5`, `3:4`, `1.91:1`), lengkap dengan **smooth horizontal carousel swipe** (klik panah, keyboard arrow, atau drag langsung pakai mouse/touch), edit caption, komentar mockup, tombol Like/Save interaktif, dan menu **`...`** untuk atur rasio, slide, download, atau hapus.
- **Bagikan Link Pratinjau (Mode View-Only):**
  - Klik tombol **`Bagikan`** di top bar untuk meng-publish susunan feed saat ini ke server Node.js dan mendapatkan link seperti `https://domainmu/?share=<id>`.
  - Viewer/dosen yang membuka link tersebut masuk ke **Mode Pratinjau (Read-Only)** — bisa melihat profil, toggle rasio grid `3:4`/`1:1`, toggle tema gelap/terang, serta klik foto & swipe carousel tanpa bisa mengubah atau menghapus postingan.
  - Mendukung **Update Link** jika ada revisi tanpa perlu mengganti URL yang sudah dibagikan.
- **Auto-Split & Export ZIP:**
  - **Puzzle Grid (`3×N`):** Upload 1 gambar besar, atur crop/zoom & opsi kompensasi jarak grid, lalu masukkan langsung ke feed preview atau **Download ZIP** dengan penamaan file sesuai urutan upload Instagram (`#1` kanan-bawah → `#N` kiri-atas) plus `README-urutan-upload.txt`.
  - **Seamless Carousel (`2–10 slide`):** Upload 1 gambar panorama, potong otomatis per slide, test swipe langsung di modal feed, atau download ZIP.
- **Upload Post / Carousel Satuan:** Upload 1 atau banyak gambar sekaligus (otomatis mendeteksi rasio terdekat), bisa dijadikan **1 Post Carousel** atau **Beberapa Post Terpisah** untuk potongan puzzle dari VectorCraft/Figma/Canva.
- **Drag-and-Drop Reorder & Simulasi Geser:** Drag tile untuk tukar posisi, atau klik **+ Simulasi Geser** untuk melihat efek pergeseran puzzle saat ada post baru masuk.
- **Auto-Save Lokal & Performa Ringan:** Draft editor otomatis tersimpan di **IndexedDB**, lengkap dengan auto-thumbnail (`480px`) & display copy (`1440px`) agar scroll dan animasi tetap mulus meski mengunggah banyak gambar resolusi tinggi.

## Menjalankan Lokal

```bash
npm install
npm run dev
```

*(Untuk mengetes fitur **Bagikan / Share Link** secara lokal, jalankan `npm run build && npm start` sehingga server Node.js di `http://localhost:3000` aktif melayani API share & upload.)*

## Build & Deploy ke Cloud (`cloud.uym.ac.id` — Node.js)

1. Push repository ini ke Git (GitHub / GitLab).
2. Di dashboard **cloud.uym.ac.id**, pilih Jenis Aplikasi: **Node.js**.
3. Platform akan menjalankan:
   - Build: `npm run build`
   - Start: `npm start` (menjalankan `server.mjs` yang otomatis membaca `PORT` dari environment dan bind ke `0.0.0.0`).

### Endpoint Server (`server.mjs`)

Tanpa database eksternal — `server.mjs` otomatis membuat folder `data/uploads/` dan `data/shares/` untuk fitur Bagikan:
- `POST /api/upload` — Menyimpan gambar yang di-publish ke `data/uploads/` (maks. 15 MB per file).
- `POST /api/shares` — Membuat atau memperbarui snapshot feed share (`data/shares/<id>.json`).
- `GET /api/shares/:id` — Mengambil data feed untuk tampilan View-Only (`/?share=<id>`).
- `GET /uploads/:file` — Menyajikan gambar yang dibagikan dengan cache header immutable.
