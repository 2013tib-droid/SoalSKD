# Langkah berikutnya (catatan serah terima)

## Status deploy 2026-12-01

- Proyek Firebase `soalskd-id` (Blaze, kredit uji coba $300 / 90 hari: aktifkan akun penuh sebelum jualan).
  Firestore, Storage, Functions di Jakarta; Auth email + Google aktif.
- Situs App Hosting `soalskd-web` (live branch `produksi`) jalan di
  `https://soalskd-web--soalskd-id.asia-southeast1.hosted.app`. Domain `soalskd.web.id`: DNS di
  Cloudflare (semua DNS only), nameserver IDwebhost → Cloudflare sudah diganti; tunggu status Connected.
- Sudah deploy: aturan Firestore dan Storage. Bank p02–p07 dan ebook Edisi 1/2 sudah di Storage
  (tombol Actions "Unggah ke Storage" di `SoalSKD-bank`).
- Belum: Cloud Functions (menunggu KYC Mayar + secret `MAYAR_API_KEY`, `MAYAR_WEBHOOK_TOKEN`), peran
  Token Creator untuk `680694390638-compute@developer.gserviceaccount.com` (muncul setelah Functions
  pertama), OAuth consent (tautan /privasi, /syarat), isi `web/src/config/legal.ts`, repo SoalSKD privat,
  uji beli, `PENJUALAN_DIBUKA`.

Status per 2026-11-25. Baca ini dulu di sesi baru.

## PDF per paket (2026-12-06): butuh tindakan pemilik

Kode selesai dan di branch utama (dev Pages `/development/main/`: hanya teks landing yang terlihat,
tombol PDF butuh login jadi tidak tampil di dev statis). Ke produksi, urutannya wajib:

1. Unggah PDF per paket: repo `SoalSKD-bank` → Actions → **Unggah ke Storage** → "Yang diunggah"
   `paket` (dry run dulu, lalu tanpa dry run). Bank kisi-kisi 2026 sudah di `main`.
2. **Deploy backend** target `functions` (menambah `unduhPdfPaket`; `unduhEbook` tidak berubah).
3. Baru merge ke `produksi`. Kalau terbalik, tombol Paket 02 dst. menjawab galat.
4. Cek di situs pembeli dari HP: /try-out → Paket saya → Paket 02.

## Checkout Payment Link (2026-12-03): butuh tindakan pemilik

Halaman bayar diganti dari Single Payment Request ke Payment Link per pesanan supaya nama pribadi
tidak tampil di "From" (`docs/laporan-pembelian-otomatis.md`, bagian paling atas). Urutan:

1. Nama akun Mayar **tidak bisa diubah** (terikat nama rekening, info pemilik 2026-12-03). Yang bisa
   dicoba: isi **nama toko/bisnis** (bukan nama akun) dengan "EduPay" atau "SoalSKD", kalau dasbor menyediakannya.
2. Deploy backend (functions) **dan** situs pembeli (`web/public/sampul-mayar.png` harus sudah
   bisa dibuka di `${URL_SITUS}/sampul-mayar.png`), lalu satu uji beli Rp9.900: cek halaman bayar
   (nama, sampul), paket aktif otomatis, dan tautan tertutup di daftar Produk Mayar.

## Kisi-kisi SKD 2026 (2026-11-28): butuh tindakan pemilik

Soal sudah mengikuti KepmenPANRB 674/2026 (p01 di repo ini, p02–p07 di `SoalSKD-bank` branch
`claude/cool-cray-illzma`), dan `config/skd.json` memakai ambang batas 65/80/166. Situs pembeli dan
ebook di Storage **masih versi lama** sampai pemilik menjalankan (setelah branch bank di-merge):

1. `sh tools/unggah-bank.sh <bucket>`: unggah p02–p07 baru ke Storage privat.
2. `sh tools/unggah-ebook.sh <bucket> edisi-1` dan `sh tools/unggah-ebook.sh <bucket> edisi-2`:
   buat ulang dan unggah ebook (sudah dicoba dengan `--cuma-buat`: 446 dan 479 halaman, matriks
   dan tabel tampil benar).

`bank/katalog.json` tidak berubah (judul dan jumlah soal tetap).

## Batas 3 perangkat per akun (2026-11-30): urutan deploy

Server Next.js sekarang menolak paket berbayar dari perangkat yang belum terdaftar. Saat
deploy: **Deploy backend target `functions` + `firestore` dulu** (function `daftarPerangkat`,
`lepasPerangkat`, `unduhEbook` baru, rules `perangkat_akun`), **baru** situs pembeli. Kalau
urutannya terbalik, pembeli tidak bisa membuka paket sampai functions ter-deploy.

## Sudah selesai

- Pembelian otomatis lewat Mayar tanpa Gmail dan tanpa kode manual: kode, tes (emulator + Mayar tiruan), dan dokumen. Ringkasan lengkap: `docs/laporan-pembelian-otomatis.md`.
- GitHub Pages dev bersih dari soal berbayar (hanya p01).
- Bank soal berbayar p02–p07 + gambar figural dipindah ke repo **privat** `2013tib-droid/SoalSKD-bank`. Repo publik tinggal `bank/p01.json` + `bank/katalog.json`. Untuk mengerjakan soal berbayar atau membuat ebook, sesi perlu kedua repo (`SoalSKD-bank` di-clone di sebelah `SoalSKD`, lihat README di repo itu).

## Belum dilakukan (dan kenapa)

- Integrasi Mayar dan Firebase **belum pernah berjalan sungguhan**. Belum ada deploy backend dan belum ada transaksi asli.
- History git repo publik masih memuat p02–p07 lama. Keputusan pemilik: repo `SoalSKD` dijadikan privat saat deploy.
- 2026-12-03: `PENJUALAN_DIBUKA` dinyalakan untuk kedua bundel (Deploy backend sungguhan sukses 2026-12-02,
  secret Mayar terpasang, URL webhook di Mayar dan peran Token Creator sudah diisi pemilik). Berlaku di situs
  pembeli setelah branch `produksi` diperbarui. Uji beli Rp9.900 sungguhan (`docs/firebase.md` langkah 11) belum.

## Langkah berikutnya (satu per satu)

1. **Sekarang:** ajukan verifikasi toko (KYC) di dashboard Mayar. Menu API key dan webhook biasanya baru muncul setelah disetujui.
2. Setelah KYC disetujui: buat API key **Read & Write** dan salin Webhook Token (`docs/firebase.md` langkah 6). Jangan tempel kunci ke chat.

Sisanya sudah urut di `docs/firebase.md` (langkah 1–13) dan checklist di `docs/laporan-pembelian-otomatis.md` bagian 8–12. Kerjakan dua langkah sekali jalan, jangan semuanya sekaligus.

## Untuk sesi Claude berikutnya

- Pemilik ingin dipandu **1–2 langkah per giliran**, tidak banyak sekaligus.
- Jangan deploy backend, merge ke branch `produksi`, transaksi sungguhan, ubah visibilitas repo, atau force push tanpa izin pemilik.
- Tes: `cd web && npm run uji:unit` · `cd functions && npm run uji` · `cd web && STATIK=1 npm run build && npm run cek-bocor && npm run uji:e2e`.
