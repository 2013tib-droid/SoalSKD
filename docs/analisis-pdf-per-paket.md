# Analisis: PDF per paket (dev dulu, baru produksi)

Dibuat 2026-12-05. Status 2026-12-06: **kode selesai** dengan saran bagian 6 (tambahan, `soalskd-dev`, p01 belum).
**Pemilik menolak backend dev terpisah** (2026-12-06): dev tetap GitHub Pages `/development/main/`.
Pilihan A di bagian 3 dan langkah 2 di bagian 5 tidak dipakai; urutan ke produksi ada di `docs/langkah-berikutnya.md`.

## 1. Maksud fitur

Sekarang pembeli bundel mendapat **satu ebook gabungan per edisi**, yaitu Edisi 1 (p02–p04) dan
Edisi 2 (p05–p07). Ukurannya ±446 dan ±479 halaman. Usulan: pembeli juga bisa mengunduh
**PDF tiap paket** (Latihan SKD 2, 3, 4, …), masing-masing ±150 halaman.

Analisis ini **tidak** membahas penjualan paket satuan. Harga dan isi bundel tetap.

## 2. Keadaan sekarang (dari kode)

| Bagian | Sekarang | File |
|---|---|---|
| Pembuat PDF | Sudah bisa satu paket atau gabungan (`--judul`, `--keluar`) | `ebook/buat-ebook.mjs` |
| Unggah | Hanya `edisi-1` / `edisi-2` → `gs://…/ebook/edisi-n.pdf` | `tools/unggah-ebook.sh` |
| Hak unduh | Punya minimal 1 paket dari bundel edisi + perangkat terdaftar | `functions/src/produk.ts` (`punyaEdisi`), `functions/src/index.ts` (`unduhEbook`) |
| Storage | Ditolak untuk semua client, unduh lewat signed URL 10 menit | `storage.rules` |
| UI | Baris "Ebook PDF Edisi n" di kartu "Paket saya" (/try-out) + kartu di /akun | `web/src/components/beranda/kartu-ebook.tsx` |
| Cermin web | `EBOOK_EDISI`, `edisiMilik` | `web/src/config/akses.ts`, `web/src/config/produk.ts` |
| Tes | Emulator: hak edisi, rules Storage, perangkat | `functions/test/uji.mjs` |

Pembuat PDF sudah siap. Yang perlu ditambah adalah jalur unggah, hak per paket, function, dan UI.

## 3. Lingkungan dev: masalah utama

| Lingkungan | Isi | Bisa menguji PDF per paket? |
|---|---|---|
| GitHub Pages `/development/` | Build statis, login dan Firebase mati, baris ebook dibuang dari bundel | **Tidak** |
| Emulator (`cd functions && npm run uji`) | Logika hak, rules, signed URL tiruan | Ya, otomatis, tapi tanpa tampilan di HP |
| Produksi | App Hosting `soalskd-web` (branch `produksi`) + functions/Storage `soalskd-id` | Ya, tapi ini langsung ke pembeli |

Artinya saat ini **belum ada dev yang punya login**, padahal fitur ini hanya terlihat oleh akun
yang memiliki paket. Supaya alurnya bisa "dev dulu, baru prod", perlu dev dengan login.

### Pilihan

**A. Backend App Hosting kedua `soalskd-dev` di proyek yang sama (disarankan)**
- Live branch = branch utama (`claude/skd-stan-resource-analysis-c10e5n`). Setiap merge langsung
  ter-build ke URL `soalskd-dev--soalskd-id.asia-southeast1.hosted.app`.
- Memakai Auth, Firestore, Storage, dan functions yang **sama** dengan produksi. Akun pemilik yang
  sudah punya paket langsung bisa dipakai untuk mengecek.
- Pengaturan khusus dev ada di `web/apphosting.dev.yaml` (nama environment `dev` di setelan
  backend): `noindex`, dan pembelian dimatikan di dev supaya tidak ada transaksi sungguhan dari
  situs uji. Teks layar tetap sama dengan produksi, sesuai keputusan "dev = produksi".
- Langkah pemilik, sekali saja (±30 menit): buat backend di Console (root `web`, region
  `asia-southeast1`), isi nama environment `dev`, lalu tambahkan domain `hosted.app` dev ke
  **Authorized domains** Firebase Auth. Tanpa domain itu, login Google gagal.
- Biaya hampir nol: `minInstances: 0`, build hanya saat ada merge.
- Konsekuensi: functions dan Storage dipakai bersama. Karena itu setiap perubahan backend wajib
  **menambah**, tidak mengubah perilaku lama (lihat bagian 4).

**B. Proyek Firebase terpisah `soalskd-dev`**
- Terisolasi penuh, tapi semua penyiapan harus diulang: Blaze, Auth + Google OAuth, secret Mayar
  (sandbox), unggah bank dan ebook, aturan, dan service account. Terlalu berat untuk sekarang.
  Layak dipertimbangkan lagi kalau perubahan backend jadi sering.

**C. Emulator saja**: tetap wajib sebagai tes otomatis, tapi pemilik tidak bisa mencoba di HP.

**Saran: A + C.** Emulator menjaga logika, dan `soalskd-dev` dipakai pemilik untuk mengecek di HP.
Pola ini juga berlaku untuk fitur berikutnya yang butuh login, bukan hanya PDF.

## 4. Rancangan teknis (aman untuk functions bersama)

1. **Storage**: file baru di `ebook/paket/<id>.pdf` (p02–p07). Hanya menambah, file edisi tidak
   disentuh, dan `storage.rules` tidak berubah karena sudah menolak semua client.
2. **Unggah**: `tools/unggah-ebook.sh <bucket> paket p02` (dan `paket semua`). Memakai
   `buat-ebook.mjs` yang sama, dengan judul sampul mengikuti nama tampil app ("Latihan SKD 2").
3. **Hak**: `punyaPaket(milik, id)`, yaitu akun memiliki paket itu persis, bukan "satu paket dari
   bundel". Aturan ini lebih ketat dan tetap benar kalau nanti ada kode/paket satuan.
   Paket gratis (p01) ditolak, kecuali pemilik memutuskan lain (bagian 6).
4. **Function baru `unduhPdfPaket`** (onCall, `asia-southeast2`), bukan mengubah `unduhEbook`.
   Isinya: cek login, perangkat terdaftar, `punyaPaket`, file ada, lalu signed URL 10 menit
   `SoalSKD-Latihan-SKD-2.pdf`. Bagian signed URL dan cek perangkat dipindah ke satu helper yang
   juga dipakai `unduhEbook`, dan tes lama harus tetap lulus. Dengan begitu web produksi yang
   lama tetap bekerja persis seperti sebelumnya walaupun functions sudah di-deploy.
5. **Cermin konfigurasi**: `PDF_PAKET` diturunkan dari `PRODUK` (functions + web), jadi tidak ada
   daftar ketiga yang harus dijaga.
6. **UI (mobile-first)**: baris paket di "Paket saya" sudah berisi judul, status, dan tombol
   Mulai/Hasil. Menambah tombol kedua di setiap baris akan terlalu sesak di layar 360px. Usulan:
   baris "Ebook PDF Edisi n" yang sudah ada diberi pilihan **Semua paket (±450 hlm)** dan tiga
   tombol kecil **Latihan SKD 2 · 3 · 4** (target sentuh ≥44px). Kartu di /akun mengikuti.
   Komponen ini tetap tidak dirender di build statis.
7. **Teks**: detail di `landing.ts` menjadi "…juga bisa diunduh per paket". `syarat.md` sudah
   mencakup "file ebook PDF". Di `data-pribadi.md`, log `unduhPdfPaket` mencatat `uid` + `paket`.
8. **Tes**: emulator dengan skenario pemilik Bundel 1 bisa mengunduh p02 tapi tidak p05, tanpa
   login ditolak, perangkat lain ditolak, file belum diunggah = `not-found`, p01 ditolak, dan
   client tidak bisa membaca `ebook/paket/` langsung. Lalu `uji:unit`, build statis + `cek-bocor`.
   PDF tidak boleh ada di `out/`.

## 5. Urutan dev → produksi

| # | Langkah | Siapa | Menyentuh produksi? |
|---|---|---|---|
| 1 | Kode + tes di branch kerja → PR ke branch utama | Claude | Tidak |
| 2 | (sekali) Buat backend `soalskd-dev` + authorized domain | Pemilik | Tidak |
| 3 | Buat dan unggah PDF per paket ke `ebook/paket/` (perlu repo `SoalSKD-bank`) | Pemilik | File baru saja, tidak terlihat oleh produksi |
| 4 | "Deploy backend" target `functions` | Pemilik (izin) | Ya, tapi hanya menambah function baru |
| 5 | Merge PR → `soalskd-dev` build otomatis → cek di HP: login, unduh p02, buka PDF | Pemilik | Tidak |
| 6 | Oke → merge ke `produksi` | Pemilik (izin) | **Ya, fitur tampil ke pembeli** |

Rollback: revert merge di `produksi`. Function baru boleh tetap ada karena tidak dipanggil.

Catatan: PDF per paket harus dibuat dari bank versi kisi-kisi KepmenPANRB 674/2026. Bank dan
ebook edisi di Storage masih versi lama (`docs/langkah-berikutnya.md`), jadi sebaiknya langkah 3
dikerjakan bersamaan dengan unggah ulang bank dan edisi.

## 6. Perlu keputusan pemilik

1. **PDF per paket sebagai tambahan atau pengganti edisi gabungan?** Saran: tambahan. Edisi sudah
   dijanjikan di landing dan Mayar ("+ ebook PDF Edisi n").
2. **Backend dev `soalskd-dev` di proyek yang sama (pilihan A)?** Saran: ya.
3. **p01 gratis juga diberi PDF?** Bisa jadi pemikat, dan kuncinya memang sudah publik. Saran:
   nanti saja, setelah fitur berbayar berjalan.

## 7. Risiko

- **Lebih mudah disebar**: file 150 halaman lebih ringan dibagikan dibanding 450 halaman.
  Watermark per pembeli (email di tiap halaman) bisa dibuat, tapi butuh pembuatan PDF di function
  setiap unduh (biaya, lambat, dan ada data pribadi di file). Tidak disarankan untuk versi pertama.
- **Functions bersama dev/prod**: aman selama aturan "hanya menambah" dipegang. Kalau dilanggar,
  dev bisa merusak produksi. Pilihan B menghapus risiko ini dengan biaya penyiapan.
- **File tertinggal**: kalau satu soal diperbaiki, PDF paket **dan** edisinya harus dibuat ulang.
  Skrip `paket semua` + edisi sebaiknya dijalankan bersama.
