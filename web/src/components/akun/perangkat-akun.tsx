"use client";

import { DeviceMobile, Desktop, DeviceTablet } from "@phosphor-icons/react";
import { useState } from "react";
import { MAKS_PERANGKAT } from "@/config/perangkat";
import { pesanGalat, type PerangkatAkun } from "./auth";
import { Pesan } from "./ui";

function IkonPerangkat({ nama }: { nama: string }) {
  const Ikon = /Android|iPhone/.test(nama) ? DeviceMobile : /iPad/.test(nama) ? DeviceTablet : Desktop;
  return <Ikon size={20} aria-hidden />;
}

function waktuRelatif(ms: number) {
  if (!ms) return "";
  const menit = Math.round((Date.now() - ms) / 60000);
  if (menit < 60) return "Aktif baru saja";
  const jam = Math.round(menit / 60);
  if (jam < 24) return `Aktif ${jam} jam lalu`;
  const hari = Math.round(jam / 24);
  if (hari < 30) return `Aktif ${hari} hari lalu`;
  return `Aktif ${new Date(ms).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })}`;
}

/**
 * Daftar perangkat di akun. `aksi` = teks tombol per perangkat lain ("Keluarkan"),
 * dijalankan dengan `ref` perangkat itu. Perangkat ini ditandai dan tidak bisa dikeluarkan di sini.
 */
export function DaftarPerangkat({
  daftar,
  aksi,
  onAksi,
}: {
  daftar: PerangkatAkun[];
  aksi: string;
  onAksi: (ref: string) => Promise<void>;
}) {
  const [proses, setProses] = useState<string | null>(null);
  const [galat, setGalat] = useState<string | null>(null);

  const jalankan = async (ref: string) => {
    setGalat(null);
    setProses(ref);
    try {
      await onAksi(ref);
    } catch (e) {
      setGalat(pesanGalat(e, "Perangkat belum bisa dikeluarkan. Coba lagi sebentar lagi."));
    }
    setProses(null);
  };

  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col divide-y divide-border rounded-xl border border-border bg-surface">
        {daftar.map((p) => (
          <li key={p.ref} className="flex items-center gap-3 px-4 py-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-primary">
              <IkonPerangkat nama={p.nama} />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="title-4 truncate">{p.nama}</span>
              <span className="caption-4 text-text-muted">{p.ini ? "Perangkat ini" : waktuRelatif(p.terakhirPada)}</span>
            </span>
            {!p.ini && (
              <button
                type="button"
                disabled={proses !== null}
                onClick={() => void jalankan(p.ref)}
                className="title-4 flex h-11 shrink-0 items-center rounded-lg border border-border px-3 text-text hover:bg-surface-muted disabled:opacity-50"
              >
                {proses === p.ref ? "Memproses…" : aksi}
              </button>
            )}
          </li>
        ))}
      </ul>
      {galat && <Pesan jenis="galat">{galat}</Pesan>}
      <p className="caption-4 text-text-muted">
        Satu akun bisa dipakai di maksimal {MAKS_PERANGKAT} perangkat. Keluar dari akun di sebuah perangkat juga
        mengosongkan tempatnya.
      </p>
    </div>
  );
}
