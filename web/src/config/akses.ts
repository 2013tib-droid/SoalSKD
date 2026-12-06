import { PRODUK, type IdProduk } from "@/config/produk";

/**
 * Paket yang boleh dikerjakan tanpa login. Paket lain di `bank/` hanya untuk akun
 * yang memilikinya (`users/{uid}.paket`, ditulis Cloud Function `redeemActivationCode`).
 * Daftar produk → paket ada di functions/src/produk.ts (`PRODUK`), cerminnya di config/produk.ts.
 */
export const PAKET_TERBUKA = ["p01"] as const;

/**
 * Saklar lama untuk cek ulang pemilik. WAJIB `false` di semua deployment publik (keputusan
 * pemilik 2026-11-24). Walau `true`, soal berbayar tetap tidak ikut build statis: `lib/soal.ts`
 * tidak pernah membaca paket berbayar saat STATIK=1, dan `scripts/cek-bocor.mjs` menggagalkan
 * build yang memuatnya.
 */
export const DEV_BUKA_SEMUA = false;

/**
 * Paket yang terbuka untuk semua orang. Build statis (GitHub Pages dev) ikut aturan yang sama:
 * paket berbayar tampil terkunci dan soalnya tidak ditanam di halaman (kecuali `DEV_BUKA_SEMUA`).
 */
export function paketTerbuka(paket: string): boolean {
  if (DEV_BUKA_SEMUA && process.env.STATIK === "1") return true;
  return (PAKET_TERBUKA as readonly string[]).includes(paket);
}

/**
 * Edisi ebook PDF → paket yang membukanya (cukup satu dimiliki). Cermin `EBOOK` di
 * functions/src/produk.ts: ubah juga di functions. Hanya untuk menampilkan tombol
 * unduh; haknya dicek Cloud Function `unduhEbook` per edisi. Build statis tidak
 * pernah menampilkannya.
 */
export const EBOOK_EDISI = {
  "edisi-1": { judul: "Ebook PDF Edisi 1", produk: "bundel-3to", paket: PRODUK["bundel-3to"].paket },
  "edisi-2": { judul: "Ebook PDF Edisi 2", produk: "bundel-3to-2", paket: PRODUK["bundel-3to-2"].paket },
} as const satisfies Record<string, { judul: string; produk: IdProduk; paket: readonly string[] }>;

export type IdEdisi = keyof typeof EBOOK_EDISI;

/** Edisi ebook yang boleh diunduh akun ini, urut dari Edisi 1. */
export function edisiMilik(milik: readonly string[] | null | undefined): IdEdisi[] {
  const punya = milik ?? [];
  return (Object.keys(EBOOK_EDISI) as IdEdisi[]).filter((e) =>
    (EBOOK_EDISI[e].paket as readonly string[]).some((p) => punya.includes(p)),
  );
}

/**
 * PDF per paket, tambahan di samping edisi. Cermin `PDF_PAKET` di functions/src/produk.ts
 * (semua paket berbayar, nama "Paket 02" dst.). Mengembalikan paket edisi ini yang dimiliki
 * akun; haknya dicek lagi oleh Cloud Function `unduhPdfPaket` (hanya paket yang dimiliki).
 */
export function pdfPaketMilik(milik: readonly string[] | null | undefined, edisi: IdEdisi): string[] {
  const punya = milik ?? [];
  return (EBOOK_EDISI[edisi].paket as readonly string[]).filter((p) => punya.includes(p));
}

/** Nama tampil PDF paket, sama dengan judul di bank/katalog.json ("Paket 02"). */
export const judulPdfPaket = (paket: string) => `Paket ${paket.slice(1)}`;
