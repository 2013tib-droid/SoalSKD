import type { Metadata } from "next";
import { Suspense } from "react";
import { BUILD_STATIK } from "@/config/build";
import { paketTerbuka } from "@/config/akses";
import { LayarHasil, type DataStatik } from "@/components/hasil/layar-hasil";
import type { IsiBundel } from "@/components/hasil/tawaran-bundel";
import { DAFTAR_PRODUK, PRODUK } from "@/config/produk";
import { ambilFormatSkd } from "@/lib/format-skd";
import { ambilJudulPaket, ambilSoalPembahasan, daftarPaket } from "@/lib/soal";

export const metadata: Metadata = { title: "Hasil · SoalSKD" };

export async function generateStaticParams() {
  return (await daftarPaket()).map((p) => ({ paket: p.id }));
}

/**
 * Build statis saja: soal lengkap ikut ke halaman karena tidak ada server untuk menilai.
 * Hanya paket terbuka; kunci paket berbayar tidak pernah ditanam di halaman statis.
 */
async function muatDataStatik(paket: string): Promise<DataStatik | undefined> {
  if (!BUILD_STATIK || !paketTerbuka(paket)) return undefined;
  const [soal, judul, format] = await Promise.all([ambilSoalPembahasan(paket), ambilJudulPaket(paket), ambilFormatSkd()]);
  return soal && judul ? { soal, judul, format } : undefined;
}

/** Paket gratis saja: jumlah soal per bundel dari katalog (metadata, tanpa soal) untuk tawaran di hasil. */
async function muatIsiBundel(paket: string): Promise<IsiBundel[]> {
  if (!paketTerbuka(paket)) return [];
  const katalog = await daftarPaket();
  return DAFTAR_PRODUK.flatMap((produk) => {
    const isi = katalog.filter((p) => (PRODUK[produk].paket as readonly string[]).includes(p.id));
    if (isi.length === 0) return [];
    const perSubtes: Record<string, number> = {};
    for (const p of isi) for (const x of p.perSubtes) perSubtes[x.subtes] = (perSubtes[x.subtes] ?? 0) + x.jumlah;
    return [{ produk, jumlahSoal: isi.reduce((n, p) => n + p.jumlahSoal, 0), perSubtes }];
  });
}

export default async function HalamanHasil({ params }: { params: Promise<{ paket: string }> }) {
  const { paket } = await params;
  const [dataStatik, isiBundel] = await Promise.all([muatDataStatik(paket), muatIsiBundel(paket)]);
  return (
    <Suspense>
      <LayarHasil paket={paket} dataStatik={dataStatik} isiBundel={isiBundel} />
    </Suspense>
  );
}
