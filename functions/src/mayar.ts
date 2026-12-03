/**
 * Klien kecil Mayar Headless API V2 (docs.mayar.id/api-reference-v2):
 *   POST /products/payment-link/create   Payment Link, satu per pesanan (sejak 2026-12-03)
 *   GET  /products/{id}[/transactions]   calon transaksi sebuah tautan
 *   POST /products/{id}/close            tutup tautan setelah lunas
 *   GET  /transactions/{id}              detail transaksi (sumber kebenaran status bayar)
 *   GET  /payments/{id}                  hanya untuk pesanan lama (Single Payment Request)
 *
 * API key (Bearer) hanya ada di Secret Manager dan hanya dipakai di sini, di server.
 * Batas Mayar: 50 permintaan/menit per API key (docs: API Rate Limit).
 */

export class GalatMayar extends Error {
  constructor(
    readonly status: number,
    readonly pesanServer: string,
    /** Layak dicoba lagi (jaringan, 429, 5xx). */
    readonly sementara: boolean,
  ) {
    super(`Mayar ${status}: ${pesanServer}`);
  }
}

const BATAS_WAKTU_MS = 10_000;

async function panggil(base: string, kunci: string, jalur: string, init: RequestInit = {}): Promise<unknown> {
  let r: Response;
  try {
    r = await fetch(`${base.replace(/\/+$/, '')}${jalur}`, {
      ...init,
      headers: { authorization: `Bearer ${kunci}`, 'content-type': 'application/json', ...(init.headers ?? {}) },
      signal: AbortSignal.timeout(BATAS_WAKTU_MS),
    });
  } catch (e) {
    throw new GalatMayar(0, (e as Error).name || 'jaringan', true);
  }
  let json: unknown = null;
  try {
    json = await r.json();
  } catch {
    // Respons bukan JSON: ditangani lewat status HTTP di bawah.
  }
  const env = (json && typeof json === 'object' ? json : {}) as { statusCode?: unknown; messages?: unknown; message?: unknown; data?: unknown };
  const kode = typeof env.statusCode === 'number' ? env.statusCode : r.status;
  const pesan = String(env.messages ?? env.message ?? r.statusText ?? '').slice(0, 200);
  if (!r.ok || kode >= 400) throw new GalatMayar(kode, pesan, kode === 429 || kode >= 500 || kode === 0);
  return env.data;
}

export type TautanBayar = {
  name: string;
  amount: number;
  description?: string;
  redirectUrl?: string;
  /** URL gambar sampul (docs tidak menyebut formatnya; bila ditolak, dibuat ulang tanpa sampul). */
  coverImage?: string;
  expiredAt?: string;
  /** Batas pembelian. Satu tautan per pesanan → 1. */
  limit?: number;
};

export type HasilTautan = { id: string; link: string };

/**
 * Membuat Payment Link (`POST /products/payment-link/create`), satu per pesanan.
 * Halaman Payment Link menampilkan produk (nama, sampul, deskripsi), bukan tagihan
 * "From <nama akun>" seperti Single Payment Request. Payment Link tidak punya
 * `extraData`; pesanan diikat lewat id tautan (`paymentLink.id` di detail transaksi).
 * Bila Mayar menolak dengan 400 dan ada `coverImage`, diulang sekali tanpa sampul
 * supaya pembeli tetap bisa membayar.
 */
export async function buatTautanBayar(base: string, kunci: string, body: TautanBayar): Promise<HasilTautan> {
  let data: unknown;
  try {
    data = await panggil(base, kunci, '/products/payment-link/create', { method: 'POST', body: JSON.stringify(body) });
  } catch (e) {
    if (!(e instanceof GalatMayar) || e.status !== 400 || !body.coverImage) throw e;
    const { coverImage: _abaikan, ...tanpaSampul } = body;
    data = await panggil(base, kunci, '/products/payment-link/create', { method: 'POST', body: JSON.stringify(tanpaSampul) });
  }
  const d = (data ?? {}) as Record<string, unknown>;
  const id = typeof d.id === 'string' ? d.id : '';
  const link = typeof d.link === 'string' ? d.link : '';
  if (!id || !/^https:\/\//.test(link)) throw new GalatMayar(502, 'respons-buat-tidak-lengkap', false);
  return { id, link };
}

/**
 * Calon id transaksi sebuah Payment Link: `transactions[].id` dari `GET /products/{id}`
 * dan baris riwayat saldo `GET /products/{id}/transactions` (`paymentLinkTransactionId`,
 * `transactionId`). Hanya CALON: masing-masing tetap diperiksa lewat `GET /transactions/{id}`
 * dan wajib `paymentLink.id` sama dengan tautan pesanan. Null bila produk 404.
 */
export async function calonTransaksiTautan(base: string, kunci: string, id: string): Promise<string[] | null> {
  const hasil: string[] = [];
  const tambah = (v: unknown) => {
    if (typeof v === 'string' && /^[A-Za-z0-9_-]{1,100}$/.test(v) && !hasil.includes(v)) hasil.push(v);
  };
  let produk: unknown;
  try {
    produk = await panggil(base, kunci, `/products/${encodeURIComponent(id)}`);
  } catch (e) {
    if (e instanceof GalatMayar && e.status === 404) return null;
    throw e;
  }
  const trx = (produk as { transactions?: unknown } | null)?.transactions;
  if (Array.isArray(trx)) for (const t of trx) tambah((t as { id?: unknown } | null)?.id);
  try {
    const riwayat = await panggil(base, kunci, `/products/${encodeURIComponent(id)}/transactions?limit=10`);
    if (Array.isArray(riwayat)) {
      for (const r of riwayat) {
        const b = (r ?? {}) as Record<string, unknown>;
        tambah(b.paymentLinkTransactionId);
        tambah(b.transactionId);
      }
    }
  } catch (e) {
    // Riwayat saldo hanya pelengkap; galat sementara tetap dilempar supaya dicoba lagi.
    if (!(e instanceof GalatMayar) || e.sementara) throw e;
  }
  return hasil;
}

/** Tutup Payment Link (`POST /products/{id}/close`) supaya tidak bisa dibayar lagi. */
export async function tutupTautan(base: string, kunci: string, id: string): Promise<void> {
  await panggil(base, kunci, `/products/${encodeURIComponent(id)}/close`, { method: 'POST' });
}

/** Detail transaksi; null bila Mayar menjawab 404 (transaksi tidak ada). */
export async function ambilTransaksi(base: string, kunci: string, id: string): Promise<unknown | null> {
  try {
    return await panggil(base, kunci, `/transactions/${encodeURIComponent(id)}`);
  } catch (e) {
    if (e instanceof GalatMayar && e.status === 404) return null;
    throw e;
  }
}

/** Detail Single Payment Request (`GET /payments/{id}`); null bila 404. Field `status` mis. "unpaid". */
export async function ambilPermintaanBayar(base: string, kunci: string, id: string): Promise<unknown | null> {
  try {
    return await panggil(base, kunci, `/payments/${encodeURIComponent(id)}`);
  } catch (e) {
    if (e instanceof GalatMayar && e.status === 404) return null;
    throw e;
  }
}
