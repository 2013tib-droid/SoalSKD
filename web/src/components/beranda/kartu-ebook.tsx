"use client";

import { BookOpen, DownloadSimple, FilePdf } from "@phosphor-icons/react";
import { useState } from "react";
import { pesanGalat, useAkun } from "@/components/akun/auth";
import { Pesan, tombolSekunder } from "@/components/akun/ui";
import { tombolKecilSekunder } from "@/components/tombol";
import { BUILD_STATIK } from "@/config/build";
import { EBOOK_EDISI, edisiMilik, judulPdfPaket, pdfPaketMilik, type IdEdisi } from "@/config/akses";
import { PRODUK } from "@/config/produk";

type Kabar = { jenis: "galat" | "info"; teks: string } | null;

/**
 * Satu alur unduh untuk ebook edisi dan PDF per paket: minta signed URL saat diketuk,
 * lalu buka. `memuat` = kunci tombol yang sedang menyiapkan (satu unduhan sekaligus).
 */
function useUnduh(ulangi: string) {
  const [memuat, setMemuat] = useState<string | null>(null);
  const [kabar, setKabar] = useState<Kabar>(null);
  const jalankan = async (kunci: string, ambil: () => Promise<{ url: string }>) => {
    setMemuat(kunci);
    setKabar(null);
    try {
      const { url } = await ambil();
      // Server memaksa Content-Disposition: attachment, jadi halaman ini tidak ditinggalkan.
      window.location.assign(url);
      setKabar({ jenis: "info", teks: `Unduhan dimulai. Belum muncul? ${ulangi}` });
    } catch (err) {
      setKabar({ jenis: "galat", teks: pesanGalat(err, "Ebook belum bisa diunduh. Coba lagi sebentar lagi.") });
    } finally {
      setMemuat(null);
    }
  };
  return { memuat, kabar, jalankan };
}

/**
 * Tombol PDF per paket (tambahan di samping edisi), hanya paket edisi ini yang dimiliki akun.
 * Tanpa ikon supaya tiga tombol muat satu baris di HP 360px; tinggi 44px.
 */
function TombolPdfPaket({ edisi, memuat, onUnduh }: { edisi: IdEdisi; memuat: string | null; onUnduh: (paket: string) => void }) {
  const akun = useAkun();
  const paket = pdfPaketMilik(akun.paket, edisi);
  if (!paket.length) return null;
  return (
    <div className="flex flex-col gap-2">
      <p className="caption-4 text-text-muted">Atau unduh per paket (lebih ringan dibuka di HP)</p>
      <div className="grid grid-cols-3 gap-2">
        {paket.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onUnduh(p)}
            disabled={memuat !== null}
            aria-busy={memuat === p}
            aria-label={`Unduh PDF ${judulPdfPaket(p)}`}
            className={`${tombolKecilSekunder.replace("px-4", "px-2")} w-full whitespace-nowrap`}
          >
            {memuat === p ? "Memuat…" : judulPdfPaket(p)}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Kartu unduh ebook PDF (halaman akun), satu kartu per edisi yang dimiliki akun
 * (Edisi 1 untuk Bundel 1, Edisi 2 untuk Bundel 2), plus PDF per paket. Build statis dan
 * login mati tidak merender apa pun. Tautan diminta saat tombol diketuk (signed URL ±10 menit
 * dari `unduhEbook` / `unduhPdfPaket`, hak dicek server), tidak pernah ditanam di halaman.
 */
export function KartuEbook() {
  const akun = useAkun();
  if (BUILD_STATIK || akun.status !== "masuk") return null;
  return edisiMilik(akun.paket).map((e) => <KartuSatuEdisi key={e} edisi={e} />);
}

function KartuSatuEdisi({ edisi }: { edisi: IdEdisi }) {
  const akun = useAkun();
  const { memuat, kabar, jalankan } = useUnduh("Ketuk tombolnya lagi.");
  const ebook = EBOOK_EDISI[edisi];

  return (
    <li className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-4">
      <div className="flex items-start gap-3">
        <FilePdf size={24} className="mt-0.5 shrink-0 text-primary" aria-hidden />
        <div className="flex flex-col gap-1">
          <h3 className="title-3">{ebook.judul}</h3>
          <p className="body-6 text-text-muted">
            Soal, kunci, dan pembahasan {PRODUK[ebook.produk].labelPaket} dalam satu file.
          </p>
        </div>
      </div>
      {kabar && <Pesan jenis={kabar.jenis}>{kabar.teks}</Pesan>}
      <button
        type="button"
        onClick={() => jalankan(edisi, () => akun.unduhEbook(edisi))}
        disabled={memuat !== null}
        aria-busy={memuat === edisi}
        className={tombolSekunder}
      >
        <DownloadSimple size={20} aria-hidden />
        {memuat === edisi ? "Menyiapkan unduhan…" : `Unduh ${ebook.judul}`}
      </button>
      <TombolPdfPaket edisi={edisi} memuat={memuat} onUnduh={(p) => jalankan(p, () => akun.unduhPdfPaket(p))} />
    </li>
  );
}

/**
 * Baris ebook di kartu "Paket saya" (/try-out): ubin buku kuning, judul edisi, tombol "Unduh",
 * lalu tombol PDF per paket. Hanya untuk akun yang memiliki edisi itu (hak dicek lagi oleh
 * function); signed URL ±10 menit diminta saat diketuk, tidak pernah ditanam di halaman.
 * Build statis dan login mati: kosong.
 */
export function BarisEbook({ edisi }: { edisi: IdEdisi }) {
  const akun = useAkun();
  const { memuat, kabar, jalankan } = useUnduh("Ketuk Unduh lagi.");
  if (BUILD_STATIK || akun.status !== "masuk" || !edisiMilik(akun.paket).includes(edisi)) return null;
  const ebook = EBOOK_EDISI[edisi];

  return (
    <li className="flex flex-col gap-3 py-4">
      <div className="flex items-center gap-3">
        <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-warning">
          <BookOpen size={24} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h4 className="title-4">{ebook.judul}</h4>
          <p className="caption-4 text-text-muted">Bonus pembelian bundel</p>
        </div>
        <button
          type="button"
          onClick={() => jalankan(edisi, () => akun.unduhEbook(edisi))}
          disabled={memuat !== null}
          aria-busy={memuat === edisi}
          aria-label={`Unduh ${ebook.judul}`}
          className={tombolKecilSekunder.replace("text-text ", "text-primary ")}
        >
          <DownloadSimple size={18} aria-hidden />
          {memuat === edisi ? "Menyiapkan…" : "Unduh"}
        </button>
      </div>
      <TombolPdfPaket edisi={edisi} memuat={memuat} onUnduh={(p) => jalankan(p, () => akun.unduhPdfPaket(p))} />
      {kabar && <Pesan jenis={kabar.jenis}>{kabar.teks}</Pesan>}
    </li>
  );
}
