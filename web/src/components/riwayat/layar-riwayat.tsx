"use client";

import { CheckCircle, ClipboardText, Info, XCircle } from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAkun } from "@/components/akun/auth";
import { MenuAkun } from "@/components/akun/menu-akun";
import { LogoSoalSkd } from "@/components/logo";
import { NavBawah, RUANG_NAV } from "@/components/nav-bawah";
import { tombolSekunder, tombolUtama } from "@/components/tombol";
import { bacaRekaman } from "@/components/ujian/use-ujian";
import { bacaRiwayat, type EntriRiwayat } from "@/lib/riwayat";
import { EVENT_SINKRON } from "@/lib/sinkron";

/** Skor maksimum dan ambang batas per subtes dari config/skd.json. */
export type FormatRiwayat = Record<string, { maks: number; ambang: number | null }>;

type Baris = EntriRiwayat & {
  /** Ambang per subtes, atau null untuk paket mini (bukan paket penuh: tidak dibandingkan). */
  ambang: Record<string, number> | null;
  /** Percobaan terakhir paket ini yang hasilnya masih tersimpan, jadi pembahasannya bisa dibuka. */
  adaHasil: boolean;
};

const tanggal = (ms: number) => new Date(ms).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });

/** Ambang hanya berlaku kalau skor maksimum tiap subtes sama dengan paket penuh dan ambangnya diketahui. */
function ambangUntuk(e: EntriRiwayat, format: FormatRiwayat): Record<string, number> | null {
  const kode = Object.keys(format);
  const penuh = kode.every((k) => e.perSubtes.find((x) => x.subtes === k)?.maks === format[k].maks);
  if (!penuh || kode.some((k) => format[k].ambang === null)) return null;
  return Object.fromEntries(kode.map((k) => [k, format[k].ambang as number]));
}

export function LayarRiwayat({ subtes }: { subtes: FormatRiwayat }) {
  const akun = useAkun();
  const [baris, setBaris] = useState<Baris[] | null>(null);

  useEffect(() => {
    const baca = () => {
      const terakhir = new Set<string>();
      setBaris(
        bacaRiwayat().map((e) => {
          const r = bacaRekaman(e.paket);
          // Halaman hasil hanya menampilkan percobaan yang rekamannya masih ada di perangkat.
          const adaHasil = !terakhir.has(e.paket) && !!r?.selesai && r.berakhirPada === e.percobaan;
          terakhir.add(e.paket);
          return { ...e, ambang: ambangUntuk(e, subtes), adaHasil };
        }),
      );
    };
    baca();
    // Riwayat dari akun (perangkat lain) baru tiba, atau baru keluar.
    window.addEventListener(EVENT_SINKRON, baca);
    return () => window.removeEventListener(EVENT_SINKRON, baca);
  }, [subtes]);

  // Skor maksimum paket mini dan paket penuh berbeda, jadi tertinggi dipilih per persentase.
  const tertinggi = (baris ?? []).reduce<Baris | null>(
    (a, e) => (!a || e.total / e.totalMaks > a.total / a.totalMaks ? e : a),
    null,
  );

  return (
    <main className={`mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-6 px-4 pt-4 ${RUANG_NAV}`}>
      <header className="flex items-center justify-between gap-2">
        <LogoSoalSkd besar />
        <MenuAkun />
      </header>

      <div className="flex flex-col gap-1">
        <h1 className="heading-5">Riwayat Try Out</h1>
        <p className="body-6 text-text-muted">Pantau perkembangan hasil belajarmu.</p>
      </div>

      <dl className="grid grid-cols-2 gap-3">
        {[
          { label: "Try out selesai", isi: baris && baris.length > 0 ? baris.length : null },
          {
            label: "Skor tertinggi",
            isi: tertinggi && (
              <>
                {tertinggi.total}
                <span className="body-6 text-text-muted">/{tertinggi.totalMaks}</span>
              </>
            ),
          },
        ].map((x) => (
          <div key={x.label} className="flex flex-col-reverse gap-1 rounded-xl border border-border bg-surface p-4">
            <dt className="caption-4 text-text-muted">{x.label}</dt>
            <dd className="heading-5 tabular-nums text-primary">
              {baris === null ? (
                <span className="block h-7 w-12 animate-pulse rounded bg-surface-muted" aria-hidden />
              ) : (
                (x.isi ?? <span aria-label="Belum ada">—</span>)
              )}
            </dd>
          </div>
        ))}
      </dl>

      {baris === null ? (
        <div className="h-56 animate-pulse rounded-xl bg-surface-muted" aria-hidden />
      ) : baris.length === 0 ? (
        <section className="flex flex-col items-center gap-3 rounded-xl border border-border bg-surface p-6 text-center">
          <ClipboardText size={32} className="text-text-muted" aria-hidden />
          <p className="title-4">Belum ada try out yang selesai</p>
          <p className="body-6 text-text-muted">Skor dan pembahasan muncul di sini setelah kamu mengumpulkan try out.</p>
          <Link href="/try-out" className={`${tombolUtama} w-full sm:w-auto`}>
            Pilih try out
          </Link>
        </section>
      ) : (
        <ol className="flex flex-col gap-3">
          {baris.map((e) => {
            const lulus = e.ambang && e.perSubtes.every((x) => x.skor >= (e.ambang?.[x.subtes] ?? 0));
            return (
              <li key={`${e.paket}-${e.percobaan}`} className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <h2 className="title-3">{e.judul}</h2>
                    <p className="caption-4 text-text-muted">{tanggal(e.dicatatPada)}</p>
                  </div>
                  {e.ambang ? (
                    <span
                      className={`caption-4 flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 ${
                        lulus ? "bg-success/15 text-success" : "bg-danger/10 text-danger"
                      }`}
                    >
                      {lulus ? <CheckCircle size={14} weight="fill" aria-hidden /> : <XCircle size={14} weight="fill" aria-hidden />}
                      {lulus ? "Memenuhi PG" : "Belum memenuhi PG"}
                    </span>
                  ) : (
                    <span className="caption-4 shrink-0 rounded-full border border-border px-2 py-0.5 text-text-muted">
                      Paket mini
                    </span>
                  )}
                </div>

                <p className="flex flex-col gap-0.5">
                  <span className="caption-4 text-text-muted">Total skor</span>
                  <span className="heading-5 tabular-nums text-primary">
                    {e.total}
                    <span className="body-6 text-text-muted"> / {e.totalMaks}</span>
                  </span>
                </p>

                <dl className="grid grid-cols-3 gap-2 border-t border-border pt-4 text-center">
                  {e.perSubtes.map((x) => {
                    const ambang = e.ambang?.[x.subtes];
                    const warna = ambang === undefined ? "text-text" : x.skor >= ambang ? "text-success" : "text-danger";
                    return (
                      <div key={x.subtes} className="flex flex-col gap-0.5">
                        <dt className="caption-4 text-text-muted">{x.subtes}</dt>
                        <dd className={`title-2 font-bold tabular-nums ${warna}`}>{x.skor}</dd>
                        <dd className="caption-4 tabular-nums text-text-muted">
                          {ambang === undefined ? `maks ${x.maks}` : `PG ${ambang}`}
                        </dd>
                      </div>
                    );
                  })}
                </dl>

                {e.adaHasil ? (
                  <Link href={`/ujian/${e.paket}/hasil`} className={`${tombolSekunder} border-primary text-primary`}>
                    Lihat hasil &amp; pembahasan
                  </Link>
                ) : (
                  <p className="caption-4 text-text-muted">
                    Pembahasan hanya tersimpan untuk percobaan terakhir paket ini di perangkat ini.
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      )}

      <p className="caption-4 flex items-start gap-2 text-text-muted">
        <Info size={16} className="shrink-0" aria-hidden />
        {akun.status === "masuk" ? "Riwayat tersimpan di akunmu." : "Riwayat tersimpan di perangkat ini."} PG = passing grade
        (ambang batas) dari konfigurasi; paket mini tidak dibandingkan. Cek aturan BKN/KemenPAN-RB terbaru.
      </p>

      <NavBawah />
    </main>
  );
}
