"use client";

import { ArrowCounterClockwise, ArrowRight, Check, CheckCircle, ClipboardText, ClockCountdown, Info, Play } from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { bacaRekaman, hapusRekaman } from "@/components/ujian/use-ujian";
import { bacaRiwayat, type EntriRiwayat } from "@/lib/riwayat";
import { EVENT_SINKRON } from "@/lib/sinkron";
import { useAkun } from "@/components/akun/auth";
import { MenuAkun } from "@/components/akun/menu-akun";
import { KartuEbook } from "@/components/beranda/kartu-ebook";
import { LogoSoalSkd } from "@/components/logo";
import { penawaranUntuk, tautanBeli } from "@/config/landing";
import { DAFTAR_PRODUK, produkDariPaket, type IdProduk } from "@/config/produk";
import { EBOOK_EDISI } from "@/config/akses";
import { tombolNonaktif, tombolSekunder, tombolUtama } from "@/components/tombol";

export type PaketBeranda = {
  id: string;
  judul: string;
  status: string;
  jumlahSoal: number;
  durasiMenit: number;
  perSubtes: { subtes: string; jumlah: number }[];
  /** Boleh dikerjakan tanpa login (paket gratis, atau build statis). */
  terbuka: boolean;
  /** Paket gratis untuk semua orang (`PAKET_TERBUKA`). */
  gratis: boolean;
  /** Jumlah soal per subtes sama dengan format SKD di config (bukan paket mini). */
  lengkap: boolean;
};

const chip = "caption-4 flex items-center gap-1 rounded-full px-2 py-0.5";
const chipNetral = `${chip} border border-border text-text-muted`;

type Sesi =
  | { jenis: "baru" }
  | { jenis: "berjalan"; terjawab: number; sisaDetik: number }
  | { jenis: "selesai" };


function sesiDari(paket: PaketBeranda, sekarang: number): Sesi {
  const r = bacaRekaman(paket.id);
  if (!r) return { jenis: "baru" };
  if (r.selesai) return { jenis: "selesai" };
  return {
    jenis: "berjalan",
    terjawab: Object.keys(r.jawaban).filter((id) => r.jawaban[id]).length,
    sisaDetik: Math.max(0, Math.ceil((r.berakhirPada - sekarang) / 1000)),
  };
}

function formatSisa(detik: number) {
  const m = Math.floor(detik / 60);
  const d = detik % 60;
  return `${String(m).padStart(2, "0")}:${String(d).padStart(2, "0")}`;
}

const rtf = new Intl.RelativeTimeFormat("id", { numeric: "auto" });
function waktuRelatif(ms: number, sekarang: number) {
  const menit = Math.round((ms - sekarang) / 60_000);
  if (Math.abs(menit) < 1) return "baru saja";
  if (Math.abs(menit) < 60) return rtf.format(menit, "minute");
  const jam = Math.round(menit / 60);
  if (Math.abs(jam) < 24) return rtf.format(jam, "hour");
  return rtf.format(Math.round(jam / 24), "day");
}
const tanggalLengkap = (ms: number) =>
  new Date(ms).toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export function LayarBeranda({ paket, panduan }: { paket: PaketBeranda[]; panduan?: ReactNode }) {
  const router = useRouter();
  const [dimuat, setDimuat] = useState(false);
  const [sekarang, setSekarang] = useState(0);
  const [sesi, setSesi] = useState<Record<string, Sesi>>({});
  const [riwayat, setRiwayat] = useState<EntriRiwayat[]>([]);

  const akun = useAkun();

  useEffect(() => {
    const baca = () => {
      const t = Date.now();
      setSekarang(t);
      setSesi(Object.fromEntries(paket.map((p) => [p.id, sesiDari(p, t)])));
      setRiwayat(bacaRiwayat());
      setDimuat(true);
    };
    baca();
    // Data dari akun (perangkat lain) baru tiba, atau baru keluar.
    window.addEventListener(EVENT_SINKRON, baca);
    return () => window.removeEventListener(EVENT_SINKRON, baca);
  }, [paket]);

  const aksesDimuat = akun.status !== "memuat" && !(akun.status === "masuk" && akun.paket === null);
  const terkunci = (p: PaketBeranda) => !p.terbuka && !(akun.paket ?? []).includes(p.id);
  const tujuanBuka = akun.status === "mati" ? "/#harga" : akun.status === "masuk" ? "/akun" : "/masuk?lanjut=/try-out";

  // Paket berbayar yang belum dimiliki dikelompokkan per bundel (config/produk.ts): satu kartu
  // per bundel dengan harga dan tombolnya sendiri. Paket yang sudah dibuka tampil biasa.
  const masihMemuat = !dimuat || !aksesDimuat;
  const tampil = paket.filter((p) => p.terbuka || (!masihMemuat && !terkunci(p)));
  const terkunciSemua = paket.filter((p) => !tampil.includes(p));
  const kelompok: { produk: IdProduk | null; paket: PaketBeranda[] }[] = [
    ...DAFTAR_PRODUK.map((id) => ({ produk: id, paket: terkunciSemua.filter((p) => produkDariPaket(p.id) === id) })),
    // Paket berbayar yang belum masuk bundel mana pun (misalnya paket baru yang belum dijual).
    { produk: null, paket: terkunciSemua.filter((p) => produkDariPaket(p.id) === null) },
  ].filter((k) => k.paket.length > 0);
  const berjalan = paket.find((p) => sesi[p.id]?.jenis === "berjalan");
  const sesiBerjalan = berjalan ? (sesi[berjalan.id] as Extract<Sesi, { jenis: "berjalan" }>) : null;

  const ulangi = (id: string) => {
    hapusRekaman(id);
    router.push(`/ujian/${id}`);
  };

  // Ringkasan belajar dari riwayat. Skor paket mini dan paket lengkap punya skor maksimum berbeda,
  // jadi tertinggi dipilih per persentase dan rata-rata jadi persen kalau skor maksimumnya campur.
  const paketSelesai = new Set(riwayat.map((e) => e.paket)).size;
  const tertinggi = riwayat.reduce<EntriRiwayat | null>(
    (a, e) => (!a || e.total / e.totalMaks > a.total / a.totalMaks ? e : a),
    null,
  );
  const maksSama = riwayat.length > 0 && riwayat.every((e) => e.totalMaks === riwayat[0].totalMaks);
  const rataRata =
    riwayat.length === 0
      ? null
      : maksSama
        ? { angka: Math.round(riwayat.reduce((n, e) => n + e.total, 0) / riwayat.length), maks: riwayat[0].totalMaks }
        : { angka: Math.round((riwayat.reduce((n, e) => n + e.total / e.totalMaks, 0) / riwayat.length) * 100), maks: null };
  const totalSoal = paket.reduce((n, p) => n + p.jumlahSoal, 0);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-8 px-4 pt-4 pb-10">
      <header className="flex items-center justify-between gap-2">
        <LogoSoalSkd besar />
        <MenuAkun />
      </header>

      <section aria-labelledby="judul-hero" className="flex flex-col gap-5 rounded-xl bg-primary p-5 text-on-primary">
        <div className="flex flex-col gap-2">
          <p className="caption-4 uppercase tracking-wide opacity-85">Persiapan SKD CPNS</p>
          <h1 id="judul-hero" className="heading-5 text-balance">
            Selangkah lebih siap menghadapi SKD.
          </h1>
          <p className="body-6 text-pretty opacity-85">Latihan, evaluasi kemampuan, dan tingkatkan skor terbaikmu.</p>
        </div>
        {paket.length > 0 && (
          <dl className="grid grid-cols-3 gap-3 border-t border-on-primary/20 pt-4">
            {[
              { angka: totalSoal, label: "Total soal" },
              { angka: paket.length, label: "Paket latihan" },
              { angka: Object.keys(EBOOK_EDISI).length, label: "Ebook PDF" },
            ].map((x) => (
              <div key={x.label} className="flex flex-col-reverse gap-0.5">
                <dt className="caption-4 opacity-85">{x.label}</dt>
                <dd className="heading-5 tabular-nums">{x.angka}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      {berjalan && sesiBerjalan && (
        <section
          aria-labelledby="judul-lanjutkan"
          className="flex flex-col gap-4 rounded-xl border border-primary bg-surface p-4"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-1">
              <h2 id="judul-lanjutkan" className="title-3">
                Lanjutkan {berjalan.judul}
              </h2>
              <p className="body-6 text-text-muted">
                <span className="mono-number">
                  {sesiBerjalan.terjawab}/{berjalan.jumlahSoal}
                </span>{" "}
                soal dijawab
              </p>
            </div>
            <p
              className={`flex items-center gap-1 ${sesiBerjalan.sisaDetik === 0 ? "text-danger" : "text-text"}`}
              aria-label={sesiBerjalan.sisaDetik === 0 ? "Waktu habis" : `Sisa waktu ${formatSisa(sesiBerjalan.sisaDetik)}`}
            >
              <ClockCountdown size={20} aria-hidden />
              <span className="mono-timer">
                {sesiBerjalan.sisaDetik === 0 ? "Habis" : formatSisa(sesiBerjalan.sisaDetik)}
              </span>
            </p>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-surface-muted" aria-hidden>
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${(sesiBerjalan.terjawab / berjalan.jumlahSoal) * 100}%` }}
            />
          </div>
          <Link href={`/ujian/${berjalan.id}`} className={tombolUtama}>
            {sesiBerjalan.sisaDetik === 0 ? "Waktu habis, lihat hasil" : "Lanjutkan ujian"}
            <ArrowRight size={20} aria-hidden />
          </Link>
        </section>
      )}

      <section aria-labelledby="judul-perkembangan" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="judul-perkembangan" className="title-3">
            Perkembangan belajar
          </h2>
          {riwayat.length > 0 && (
            <a href="#riwayat" className="caption-4 -mr-2 flex h-11 items-center rounded-lg px-2 text-text-muted hover:text-text">
              Riwayat skor
            </a>
          )}
        </div>
        <dl className="grid grid-cols-3 gap-3">
          {[
            {
              label: "Paket selesai",
              isi: (
                <>
                  {paketSelesai}
                  <span className="text-text-muted">/{paket.length}</span>
                </>
              ),
            },
            {
              label: "Skor tertinggi",
              isi: tertinggi && (
                <>
                  {tertinggi.total}
                  <span className="text-text-muted">/{tertinggi.totalMaks}</span>
                </>
              ),
            },
            {
              label: "Rata-rata skor",
              isi: rataRata && (
                <>
                  {rataRata.angka}
                  <span className="text-text-muted">{rataRata.maks === null ? "%" : `/${rataRata.maks}`}</span>
                </>
              ),
            },
          ].map((x) => (
            <div key={x.label} className="flex flex-col-reverse gap-1 rounded-xl border border-border bg-surface p-3">
              <dt className="caption-4 text-text-muted">{x.label}</dt>
              <dd className="title-2 font-bold tabular-nums">
                {!dimuat ? (
                  <span className="block h-6 w-10 animate-pulse rounded bg-surface-muted" aria-hidden />
                ) : (
                  (x.isi ?? <span aria-label="Belum ada">—</span>)
                )}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="judul-paket" className="flex flex-col gap-3">
        <h2 id="judul-paket" className="title-3">
          Mulai latihan
        </h2>
        {paket.length === 0 ? (
          <p className="body-6 rounded-xl border border-border bg-surface p-4 text-text-muted">
            Belum ada paket soal. Paket muncul di sini setelah ditambahkan ke bank soal.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {tampil.map((p) => {
              const s = sesi[p.id];
              const terakhir = riwayat.find((e) => e.paket === p.id);
              const mini = p.gratis && !p.lengkap;
              return (
                <li
                  key={p.id}
                  className={`flex flex-col gap-4 rounded-xl border bg-surface p-4 ${p.gratis ? "border-primary/40" : "border-border"}`}
                >
                  <div className="flex items-start gap-3">
                    <span
                      aria-hidden
                      className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
                    >
                      <ClipboardText size={24} />
                    </span>
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <h3 className="title-3">{mini ? "Mini Try Out SKD" : p.judul}</h3>
                      <p className="caption-4 text-text-muted">
                        {mini && `${p.judul} · `}
                        <span className="mono-number">{p.jumlahSoal}</span> soal ·{" "}
                        <span className="mono-number">{p.durasiMenit}</span> menit
                        {!mini && ` · ${p.perSubtes.map((x) => `${x.subtes} ${x.jumlah}`).join(" · ")}`}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      {p.gratis && <span className={`${chip} bg-success/10 text-success`}>Gratis</span>}
                      {!p.gratis && (akun.paket ?? []).includes(p.id) && <span className={chipNetral}>Dimiliki</span>}
                      {dimuat && s?.jenis === "berjalan" && (
                        <span className={`${chip} bg-surface-muted text-text`}>
                          <ClockCountdown size={12} aria-hidden />
                          Dikerjakan
                        </span>
                      )}
                      {dimuat && s?.jenis === "selesai" && (
                        <span className={`${chip} bg-surface-muted text-text`}>
                          <CheckCircle size={12} weight="fill" aria-hidden />
                          Selesai
                        </span>
                      )}
                    </div>
                  </div>
                  {mini && <p className="body-6 text-pretty">Ukur kemampuan awalmu sebelum mengikuti simulasi lengkap.</p>}
                  {terakhir && (
                    <p className="caption-4 -mt-2 text-text-muted" title={tanggalLengkap(terakhir.dicatatPada)}>
                      Skor terakhir{" "}
                      <span className="mono-number text-xs text-text">
                        {terakhir.total}/{terakhir.totalMaks}
                      </span>{" "}
                      · {waktuRelatif(terakhir.dicatatPada, sekarang)}
                    </p>
                  )}
                  {!dimuat ? (
                    <div className="h-12 animate-pulse rounded-lg bg-surface-muted" aria-hidden />
                  ) : s?.jenis === "selesai" ? (
                    <div className="grid grid-cols-2 gap-3">
                      <Link href={`/ujian/${p.id}/hasil`} className={tombolSekunder}>
                        Lihat hasil
                      </Link>
                      <button type="button" onClick={() => ulangi(p.id)} className={tombolUtama}>
                        <ArrowCounterClockwise size={20} aria-hidden />
                        Ulangi
                      </button>
                    </div>
                  ) : s?.jenis === "berjalan" ? (
                    <Link href={`/ujian/${p.id}`} className={tombolUtama}>
                      Lanjutkan
                      <ArrowRight size={20} aria-hidden />
                    </Link>
                  ) : (
                    <Link href={`/ujian/${p.id}`} className={tombolUtama}>
                      <Play size={20} aria-hidden />
                      {p.gratis ? "Mulai try out gratis" : "Mulai try out"}
                    </Link>
                  )}
                </li>
              );
            })}
            {/* Build statis: dibandingkan langsung (bukan BUILD_STATIK) supaya minifier membuang kartu ebook dari bundel. */}
            {process.env.STATIK !== "1" && <KartuEbook />}
          </ul>
        )}
      </section>

      {kelompok.length > 0 && (
        <section aria-labelledby="judul-bundel" className="flex flex-col gap-3">
          <h2 id="judul-bundel" className="title-3">
            Paket try out lengkap
          </h2>
          <ul className="grid grid-cols-2 gap-3">
            {kelompok.map(({ produk, paket: isi }) => {
              const tawar = produk ? penawaranUntuk(produk) : undefined;
              const beli = produk ? tautanBeli(produk) : null;
              const nomor = produk ? DAFTAR_PRODUK.indexOf(produk) + 1 : 0;
              // Bundel ganjil biru, genap kuning (pemilik: kartu bundel dibedakan warna).
              const kuning = nomor > 0 && nomor % 2 === 0;
              const fitur = [
                `${isi.length} paket try out`,
                `${isi.reduce((n, p) => n + p.jumlahSoal, 0)} soal latihan`,
                "Pembahasan soal",
                "Simulasi CAT",
                ...(produk ? ["Bonus ebook PDF"] : []),
              ];
              return (
                <li
                  key={produk ?? "lainnya"}
                  className={`flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-surface ${kelompok.length === 1 ? "col-span-2" : ""}`}
                >
                  <div className={`flex flex-col gap-1 p-3 sm:p-4 ${kuning ? "bg-accent-soft text-warning" : "bg-primary/10 text-primary"}`}>
                    <p className="caption-4 uppercase tracking-wide">
                      {produk ? `Bundel ${String(nomor).padStart(2, "0")}` : "Berbayar"}
                    </p>
                    <h3 className="title-2 font-bold">{produk ? `Latihan SKD ${nomor}` : "Paket lainnya"}</h3>
                    <p className="caption-4">
                      {isi.length > 0 && `Paket ${isi.map((p) => p.id.replace(/^p/, "")).join(", ")}`}
                    </p>
                  </div>
                  <div className="flex flex-1 flex-col gap-3 p-3 sm:p-4">
                    {tawar && <p className="title-2 border-b border-border pb-3 font-bold tabular-nums">{tawar.harga}</p>}
                    <ul className="flex flex-1 flex-col gap-2">
                      {fitur.map((f) => (
                        <li key={f} className="caption-4 flex items-start gap-1.5">
                          <Check size={16} className="mt-px shrink-0 text-success" aria-hidden />
                          {f}
                        </li>
                      ))}
                    </ul>
                    {masihMemuat ? (
                      <div className="h-12 animate-pulse rounded-lg bg-surface-muted" aria-hidden />
                    ) : beli ? (
                      <Link href={beli} className={`${tombolUtama} px-2`}>
                        Beli paket
                      </Link>
                    ) : (
                      <span role="link" aria-disabled="true" className={`${tombolNonaktif} px-2 text-center`}>
                        Segera dibuka
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          {!masihMemuat && (
            <p className="body-6 text-center text-text-muted">
              {akun.status === "masuk"
                ? "Sudah melakukan pembayaran? "
                : akun.status === "mati"
                  ? "Ingin tahu isi paketnya? "
                  : "Sudah membeli paket? "}
              <Link href={tujuanBuka} className="title-4 inline-flex min-h-11 items-center text-primary hover:underline">
                {akun.status === "masuk" ? "Cek status" : akun.status === "mati" ? "Lihat penawaran" : "Masuk"}
              </Link>
            </p>
          )}
        </section>
      )}

      {dimuat && riwayat.length > 0 && (
        <section id="riwayat" aria-labelledby="judul-riwayat" className="flex scroll-mt-4 flex-col gap-3">
          <h2 id="judul-riwayat" className="title-3">
            Riwayat skor
          </h2>
          <ol className="divide-y divide-border rounded-xl border border-border bg-surface">
            {riwayat.slice(0, 10).map((e) => (
              <li key={`${e.paket}-${e.percobaan}`}>
                <Link
                  href={`/ujian/${e.paket}/hasil`}
                  className="flex min-h-14 items-center justify-between gap-4 px-4 py-3 hover:bg-surface-muted"
                >
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="title-4 truncate">{e.judul}</span>
                    <span className="caption-4 text-text-muted" title={tanggalLengkap(e.dicatatPada)}>
                      {waktuRelatif(e.dicatatPada, sekarang)} · {e.perSubtes.map((x) => `${x.subtes} ${x.skor}`).join(" · ")}
                    </span>
                  </span>
                  <span className="mono-number shrink-0 text-right">
                    {e.total}
                    <span className="text-text-muted">/{e.totalMaks}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
          <p className="caption-4 text-text-muted">
            {akun.status === "masuk" ? "Riwayat tersimpan di akunmu." : "Riwayat tersimpan di perangkat ini."}
          </p>
        </section>
      )}

      {panduan}

      <p className="caption-4 -mt-4 flex items-start gap-2 text-text-muted">
        <Info size={16} className="shrink-0" aria-hidden />
        Soal latihan orisinal dari platform independen, bukan soal resmi dan tidak berafiliasi dengan BKN,
        KemenPAN-RB, atau SSCASN. Format dan passing grade mengikuti konfigurasi; cek aturan BKN/KemenPAN-RB terbaru.
      </p>

      <footer className="-mt-4 flex gap-2 border-t border-border pt-2">
        <Link href="/privasi" className="caption-4 -ml-2 flex h-11 items-center rounded-lg px-2 text-text-muted hover:text-text">
          Privasi
        </Link>
        <Link href="/syarat" className="caption-4 flex h-11 items-center rounded-lg px-2 text-text-muted hover:text-text">
          Syarat
        </Link>
      </footer>
    </main>
  );
}
