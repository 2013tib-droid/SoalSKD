import "server-only";
import { paketTerbuka } from "@/config/akses";
import { ADMIN_AKTIF, paketMilik, perangkatTerdaftar, uidDariToken } from "@/lib/firebase/admin";

export type AlasanTolak = "perlu-masuk" | "belum-punya" | "belum-dibuka" | "perangkat-lain";

/**
 * Satu-satunya keputusan akses paket di server. Dipakai server action soal ujian
 * dan penilaian. Paket terbuka (p01) tidak butuh token. Paket berbayar juga
 * butuh perangkat yang terdaftar di akun (maksimal 3, functions/src/perangkat.ts).
 */
export async function cekAksesPaket(
  paket: string,
  idToken: string | null | undefined,
  idPerangkat?: string | null,
): Promise<{ ok: true } | { ok: false; alasan: AlasanTolak }> {
  if (paketTerbuka(paket)) return { ok: true };
  // Server tanpa Firebase: paket berbayar tertutup untuk semua orang (gagal aman).
  if (!ADMIN_AKTIF) return { ok: false, alasan: "belum-dibuka" };
  const uid = await uidDariToken(idToken);
  if (!uid) return { ok: false, alasan: "perlu-masuk" };
  if (!(await paketMilik(uid)).includes(paket)) return { ok: false, alasan: "belum-punya" };
  return (await perangkatTerdaftar(uid, idPerangkat)) ? { ok: true } : { ok: false, alasan: "perangkat-lain" };
}
