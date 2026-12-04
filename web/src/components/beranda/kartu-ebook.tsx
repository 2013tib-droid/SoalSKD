"use client";

import { BookOpen, DownloadSimple } from "@phosphor-icons/react";
import { useState } from "react";
import { pesanGalat, useAkun } from "@/components/akun/auth";
import { Pesan } from "@/components/akun/ui";
import { tombolKecilSekunder } from "@/components/tombol";
import { BUILD_STATIK } from "@/config/build";
import { EBOOK_EDISI, edisiMilik, type IdEdisi } from "@/config/akses";

type Kabar = { jenis: "galat" | "info"; teks: string } | null;

/**
 * Baris ebook di kartu "Paket saya" (/try-out): ubin buku kuning, judul edisi, tombol "Unduh".
 * Hanya untuk akun yang memiliki edisi itu (hak edisi dicek lagi oleh function `unduhEbook`); signed URL
 * ±10 menit diminta saat diketuk, tidak pernah ditanam di halaman. Build statis dan login mati: kosong.
 */
export function BarisEbook({ edisi }: { edisi: IdEdisi }) {
  const akun = useAkun();
  const [memuat, setMemuat] = useState(false);
  const [kabar, setKabar] = useState<Kabar>(null);
  if (BUILD_STATIK || akun.status !== "masuk" || !edisiMilik(akun.paket).includes(edisi)) return null;
  const ebook = EBOOK_EDISI[edisi];

  const unduh = async () => {
    setMemuat(true);
    setKabar(null);
    try {
      const { url } = await akun.unduhEbook(edisi);
      window.location.assign(url);
      setKabar({ jenis: "info", teks: "Unduhan dimulai. Belum muncul? Ketuk Unduh lagi." });
    } catch (err) {
      setKabar({ jenis: "galat", teks: pesanGalat(err, "Ebook belum bisa diunduh. Coba lagi sebentar lagi.") });
    } finally {
      setMemuat(false);
    }
  };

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
        <button type="button" onClick={unduh} disabled={memuat} aria-busy={memuat} className={tombolKecilSekunder.replace("text-text ", "text-primary ")}>
          <DownloadSimple size={18} aria-hidden />
          {memuat ? "Menyiapkan…" : "Unduh"}
        </button>
      </div>
      {kabar && <Pesan jenis={kabar.jenis}>{kabar.teks}</Pesan>}
    </li>
  );
}
