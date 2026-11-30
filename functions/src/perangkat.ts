/**
 * Batas perangkat per akun (modul murni, diuji tanpa emulator di test/produk.mjs).
 *
 * Satu akun boleh dipakai di MAKS_PERANGKAT perangkat sekaligus. Tiap browser
 * membuat id acak sendiri (localStorage `soalskd:perangkat`, cermin di
 * web/src/config/perangkat.ts). Daftar disimpan di `perangkat_akun/{uid}`
 * (tertutup dari client) dan dicek server sebelum soal berbayar, penilaian,
 * dan ebook diberikan. Perangkat lain dirujuk lewat `ref` (hash pendek id),
 * bukan id-nya, supaya id perangkat lain tidak pernah bocor ke browser.
 *
 * Batasnya: id dibuat browser, jadi orang yang sengaja menyalin localStorage
 * bisa berbagi satu slot. Ini menahan berbagi akun biasa, bukan DRM.
 */
import { createHash } from 'node:crypto';

export const MAKS_PERANGKAT = 3;

/** Jeda minimum sebelum `terakhirPada` ditulis ulang (hemat tulis Firestore). */
export const JEDA_SEGAR_MS = 60 * 60 * 1000;

export type Perangkat = { nama: string; dibuatPada: number; terakhirPada: number };
export type Daftar = Record<string, Perangkat>;
export type PerangkatKlien = { ref: string; nama: string; terakhirPada: number; ini: boolean };

export function idPerangkatSah(x: unknown): x is string {
  return typeof x === 'string' && /^[A-Za-z0-9-]{16,64}$/.test(x);
}

export function namaAman(x: unknown): string {
  if (typeof x !== 'string') return 'Perangkat';
  const bersih = x.replace(/[^\p{L}\p{N} ·.,()/-]/gu, '').trim().slice(0, 60);
  return bersih || 'Perangkat';
}

export function refPerangkat(id: string): string {
  return createHash('sha256').update(id).digest('hex').slice(0, 16);
}

/** Isi dokumen Firestore → daftar bersih. Entri rusak dibuang. */
export function bacaDaftar(raw: unknown): Daftar {
  const hasil: Daftar = {};
  if (!raw || typeof raw !== 'object') return hasil;
  for (const [id, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!idPerangkatSah(id) || !v || typeof v !== 'object') continue;
    const p = v as Record<string, unknown>;
    const angka = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) ? n : 0);
    hasil[id] = { nama: namaAman(p.nama), dibuatPada: angka(p.dibuatPada), terakhirPada: angka(p.terakhirPada) };
  }
  return hasil;
}

export function terdaftar(raw: unknown, id: unknown): boolean {
  return idPerangkatSah(id) && Object.prototype.hasOwnProperty.call(bacaDaftar(raw), id);
}

/**
 * Daftarkan (atau segarkan) perangkat `id`. `gantiRef` = keluarkan perangkat itu
 * dulu (dipilih pengguna saat daftar penuh). `berubah` = perlu ditulis.
 */
export function daftarkan(
  daftar: Daftar,
  id: string,
  nama: string,
  sekarang: number,
  gantiRef?: string | null,
): { ok: true; daftar: Daftar; berubah: boolean } | { ok: false; daftar: Daftar } {
  const lama = daftar[id];
  if (lama) {
    const segar = sekarang - lama.terakhirPada >= JEDA_SEGAR_MS || lama.nama !== nama;
    if (!segar) return { ok: true, daftar, berubah: false };
    return { ok: true, daftar: { ...daftar, [id]: { ...lama, nama, terakhirPada: sekarang } }, berubah: true };
  }
  const baru: Daftar = { ...daftar };
  if (gantiRef) {
    for (const k of Object.keys(baru)) if (refPerangkat(k) === gantiRef) delete baru[k];
  }
  if (Object.keys(baru).length >= MAKS_PERANGKAT) return { ok: false, daftar };
  baru[id] = { nama, dibuatPada: sekarang, terakhirPada: sekarang };
  return { ok: true, daftar: baru, berubah: true };
}

/** Keluarkan perangkat berdasarkan id sendiri atau `ref` perangkat lain. */
export function lepaskan(daftar: Daftar, cari: { id?: string; ref?: string }): Daftar {
  const baru: Daftar = {};
  for (const [k, v] of Object.entries(daftar)) {
    const kena = (cari.id && k === cari.id) || (cari.ref && refPerangkat(k) === cari.ref);
    if (!kena) baru[k] = v;
  }
  return baru;
}

/** Bentuk yang dikirim ke browser: tanpa id, terbaru dulu. */
export function untukKlien(daftar: Daftar, idSaya: string | null): PerangkatKlien[] {
  return Object.entries(daftar)
    .map(([k, v]) => ({ ref: refPerangkat(k), nama: v.nama, terakhirPada: v.terakhirPada, ini: k === idSaya }))
    .sort((a, b) => Number(b.ini) - Number(a.ini) || b.terakhirPada - a.terakhirPada);
}
