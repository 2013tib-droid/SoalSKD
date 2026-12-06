"use client";

import { ShoppingBag } from "@phosphor-icons/react";
import Link from "next/link";
import { useAkun } from "@/components/akun/auth";
import { tombolKecilSekunder, tombolNonaktif, tombolUtama } from "@/components/tombol";
import { PENAWARAN, tautanBeli } from "@/config/landing";
import { PRODUK, type IdProduk } from "@/config/produk";

/** Jumlah soal per bundel, dihitung server dari `bank/katalog.json` (metadata saja). */
export type IsiBundel = { produk: IdProduk; jumlahSoal: number; perSubtes: Record<string, number> };

/**
 * Tawaran bundel di hasil paket gratis: tepat setelah pengguna melihat subtes terlemahnya.
 * Bundel yang sudah dimiliki akun yang login disembunyikan; semua dimiliki = section hilang.
 * SDK Firebase tidak dipaksa dimuat (sama seperti `TombolBundel` di landing).
 */
export function TawaranBundel({
  isi,
  subtesLemah,
}: {
  isi: IsiBundel[];
  /** Subtes berpersentase terendah yang masih punya soal salah/kosong; null = kalimat subtes tidak tampil. */
  subtesLemah: string | null;
}) {
  const akun = useAkun();
  const milik = (produk: IdProduk) =>
    akun.status === "masuk" && akun.paket !== null && PRODUK[produk].paket.every((p) => akun.paket!.includes(p));
  const daftar = isi.filter((b) => !milik(b.produk));
  if (daftar.length === 0) return null;

  return (
    <section
      aria-labelledby="judul-tawaran"
      className="flex flex-col gap-4 rounded-xl border border-primary/40 bg-primary/[0.06] p-4"
    >
      <div className="flex flex-col gap-1">
        <h2 id="judul-tawaran" className="title-3">
          Siap mencoba simulasi lengkap?
        </h2>
        <p className="body-6 text-pretty text-text-muted">
          Paket ini versi mini. Setiap bundel berisi 3 try out dengan jumlah soal dan durasi SKD sebenarnya, lengkap dengan
          pembahasan dan ebook PDF.
        </p>
      </div>
      <ul className="flex flex-col gap-3">
        {daftar.map((b) => {
          const tawaran = PENAWARAN.find((x) => x.produk === b.produk);
          if (!tawaran) return null;
          const nama = tawaran.nama.split(":")[0];
          const beli = tautanBeli(b.produk);
          const soalLemah = subtesLemah ? (b.perSubtes[subtesLemah] ?? 0) : 0;
          return (
            <li key={b.produk} className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="title-3">{nama}</h3>
                <p className="title-3 tabular-nums">{tawaran.harga}</p>
              </div>
              <p className="body-6 text-pretty text-text-muted">
                {PRODUK[b.produk].labelPaket} · <span className="mono-number">{b.jumlahSoal}</span> soal
                {soalLemah > 0 && (
                  <>
                    , termasuk <span className="mono-number">{soalLemah}</span> soal{" "}
                    <strong className="font-semibold text-text">{subtesLemah}</strong>, subtes yang paling perlu kamu latih
                  </>
                )}
                .
              </p>
              {beli ? (
                <Link href={beli} className={`${tombolUtama} w-full`}>
                  <ShoppingBag size={20} aria-hidden />
                  Beli {nama} {tawaran.harga}
                </Link>
              ) : (
                <span role="link" aria-disabled="true" className={`${tombolNonaktif} w-full`}>
                  <ShoppingBag size={20} aria-hidden />
                  Pembelian segera dibuka
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <Link href="/#harga" className={`${tombolKecilSekunder} self-start`}>
        Bandingkan bundel
      </Link>
    </section>
  );
}
