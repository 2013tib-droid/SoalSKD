"use client";

import { CaretRight, DeviceMobile, FileText, Headset, SealCheck, ShieldCheck, ShoppingBag, SignOut, User } from "@phosphor-icons/react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { dibatalkan, pesanGalat, useAkun, type Pembelian } from "./auth";
import { DaftarPerangkat } from "./perangkat-akun";
import { KartuPembelian } from "./status-pembelian";
import { Kartu, Kerangka, LayarAkun, Pemisah, Pesan, tautanTeks, TombolGoogle, tombolSekunder } from "./ui";
import { EMAIL_KONTAK, WA_KONTAK } from "@/config/legal";

const JUDUL = "Akun saya";

function Bagian({ id, judul, children }: { id: string; judul: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`judul-${id}`} id={id} className="flex scroll-mt-6 flex-col gap-3">
      <h2 id={`judul-${id}`} className="title-3">
        {judul}
      </h2>
      {children}
    </section>
  );
}

export function LayarAkunSaya() {
  const akun = useAkun({ wajib: true });
  const params = useSearchParams();
  const pesananBaru = params.get("pesanan");
  const [pembelian, setPembelian] = useState<Pembelian[] | null>(null);
  const [galatMuat, setGalatMuat] = useState<string | null>(null);
  const [proses, setProses] = useState(false);
  const [kabar, setKabar] = useState<string | null>(null);
  const { status, muatPembelian } = akun;
  const uid = akun.pengguna?.uid;

  const muat = useCallback(() => {
    setGalatMuat(null);
    muatPembelian()
      .then(setPembelian)
      .catch((e) => {
        setPembelian([]);
        setGalatMuat(pesanGalat(e, "Riwayat pembelian belum bisa dimuat."));
      });
  }, [muatPembelian]);

  useEffect(() => {
    if (status === "masuk" && uid) muat();
  }, [status, uid, muat]);

  if (status === "memuat" || (status === "masuk" && akun.paket === null))
    return (
      <LayarAkun judul={JUDUL} nav>
        <p className="sr-only" role="status">
          Memuat…
        </p>
        <Kerangka />
      </LayarAkun>
    );

  if (status === "keluar" || status === "mati") {
    const lanjut = `/akun${pesananBaru ? `?pesanan=${encodeURIComponent(pesananBaru)}` : ""}`;
    return (
      <LayarAkun judul={JUDUL} nav>
        <Kartu>
          <p className="body-6">
            {pesananBaru
              ? "Masuk dengan akun yang dipakai saat membeli untuk melihat status pembayaranmu."
              : "Masuk untuk melihat pembelian dan mengatur akunmu."}
          </p>
          {kabar && <Pesan jenis="galat">{kabar}</Pesan>}
          <TombolGoogle
            memuat={proses}
            onClick={async () => {
              setKabar(null);
              setProses(true);
              try {
                await akun.masukGoogle();
              } catch (e) {
                if (!dibatalkan(e)) setKabar(pesanGalat(e));
              }
              setProses(false);
            }}
          />
          <Pemisah />
          <Link href={`/masuk?lanjut=${encodeURIComponent(lanjut)}`} className={tombolSekunder}>
            Masuk dengan email
          </Link>
        </Kartu>
        <Bagian id="bantuan" judul="Bantuan pembelian">
          <IsiBantuan />
        </Bagian>
      </LayarAkun>
    );
  }

  const disorot = pembelian?.find((p) => p.orderId === pesananBaru);
  const lainnya = (pembelian ?? []).filter((p) => p.orderId !== pesananBaru);

  return (
    <LayarAkun judul={JUDUL} nav>
      <section aria-label="Profil" className="flex items-center gap-4 rounded-xl border border-border bg-surface p-4">
        <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
          <User size={24} />
        </span>
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="title-4 break-all">{akun.pengguna?.email ?? "Akun Google"}</span>
          {akun.pengguna?.perluVerifikasi ? (
            <span className="caption-4 text-text-muted">Email belum diverifikasi</span>
          ) : (
            <span className="caption-4 flex items-center gap-1 text-success">
              <SealCheck size={14} aria-hidden />
              Terverifikasi
            </span>
          )}
        </span>
      </section>

      {pesananBaru && (
        <Bagian id="status" judul="Status pembayaran">
          {pembelian === null ? (
            <Kerangka tinggi="h-32" />
          ) : disorot ? (
            <ul className="flex flex-col gap-3">
              <KartuPembelian awal={disorot} otomatis sorot />
            </ul>
          ) : (
            <Kartu>
              <Pesan jenis="info">
                Pesanan ini tidak ada di akun {akun.pengguna?.email}. Masuk dengan akun yang dipakai saat menekan Bayar.
              </Pesan>
            </Kartu>
          )}
        </Bagian>
      )}

      <Bagian id="pembelian" judul={pesananBaru ? "Pembelian lainnya" : "Pembelian saya"}>
        {galatMuat && <Pesan jenis="galat">{galatMuat}</Pesan>}
        {pembelian === null ? (
          <Kerangka tinggi="h-24" />
        ) : lainnya.length === 0 ? (
          <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4">
            <p className="body-6 text-text-muted">
              {disorot ? "Tidak ada pembelian lain selain pesanan di atas." : "Belum ada pembelian di akun ini."}
            </p>
            {!disorot && (
              <Link href="/try-out" className={tombolSekunder}>
                <ShoppingBag size={20} aria-hidden />
                Lihat paket try out
              </Link>
            )}
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {lainnya.map((p) => (
              <KartuPembelian key={p.orderId} awal={p} />
            ))}
          </ul>
        )}
      </Bagian>

      <Bagian id="pengaturan" judul="Pengaturan">
        <div className="flex flex-col divide-y divide-border rounded-xl border border-border bg-surface">
          {akun.perangkat.daftar.length > 0 && (
            <details id="perangkat" className="group scroll-mt-6">
              <summary className={barisPengaturan}>
                <DeviceMobile size={20} aria-hidden />
                <span className="flex-1">Perangkat terhubung</span>
                <CaretRight size={16} className="text-text-muted transition-transform group-open:rotate-90" aria-hidden />
              </summary>
              <div className="px-4 pb-4">
                <DaftarPerangkat daftar={akun.perangkat.daftar} aksi="Keluarkan" onAksi={akun.keluarkanPerangkat} />
              </div>
            </details>
          )}
          <details id="bantuan" className="group scroll-mt-6">
            <summary className={barisPengaturan}>
              <Headset size={20} aria-hidden />
              <span className="flex-1">Bantuan &amp; dukungan</span>
              <CaretRight size={16} className="text-text-muted transition-transform group-open:rotate-90" aria-hidden />
            </summary>
            <div className="flex flex-col gap-3 px-4 pb-4">
              <IsiBantuan />
            </div>
          </details>
          <Link href="/privasi" className={barisPengaturan}>
            <ShieldCheck size={20} aria-hidden />
            <span className="flex-1">Kebijakan privasi</span>
            <CaretRight size={16} className="text-text-muted" aria-hidden />
          </Link>
          <Link href="/syarat" className={barisPengaturan}>
            <FileText size={20} aria-hidden />
            <span className="flex-1">Syarat &amp; ketentuan</span>
            <CaretRight size={16} className="text-text-muted" aria-hidden />
          </Link>
        </div>
      </Bagian>

      <button
        type="button"
        onClick={() => void akun.keluar()}
        className={`${tombolSekunder} text-danger hover:bg-danger/5`}
      >
        <SignOut size={20} aria-hidden />
        Keluar dari akun
      </button>
    </LayarAkun>
  );
}

const barisPengaturan =
  "body-6 flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 text-text hover:bg-surface-muted [&::-webkit-details-marker]:hidden";

const TANYA: { t: string; j: React.ReactNode }[] = [
  {
    t: "Sudah bayar, tapi paket belum aktif?",
    j: "Tekan Cek Status Pembayaran pada pesananmu. Verifikasi ke Mayar biasanya beberapa detik sampai beberapa menit. Jangan membayar ulang. Kalau lebih dari 1 jam masih menunggu, hubungi kami dengan nomor pesanan.",
  },
  {
    t: "Salah mengisi email di halaman pembayaran?",
    j: "Tidak masalah. Paket terikat ke akun yang menekan Bayar, bukan ke email yang diisi di Mayar.",
  },
  {
    t: "Pembayaran tidak muncul di riwayat?",
    j: "Pastikan kamu masuk dengan akun yang sama saat membeli. Kalau kamu membayar lewat tautan lain, hubungi kami dari email yang dipakai saat membayar. Kami mencocokkannya dengan catatan Mayar; akses tidak diberikan hanya dari screenshot atau nomor transaksi.",
  },
  {
    t: "Pembayaran kedaluwarsa?",
    j: "Tagihan yang kedaluwarsa tidak ditagih lagi. Buat pembayaran baru dari pesanan tersebut atau dari halaman harga.",
  },
  {
    t: "Pengembalian dana",
    j: (
      <>
        Lihat{" "}
        <Link href="/syarat#pengembalian-dana" className={tautanTeks}>
          Syarat &amp; pengembalian dana
        </Link>
        .
      </>
    ),
  },
];

/** Tanya-jawab pembelian + kontak. Dipakai di bawah form masuk dan di "Bantuan & dukungan". */
function IsiBantuan() {
  return (
    <>
      <div className="flex flex-col divide-y divide-border rounded-xl border border-border bg-surface">
        {TANYA.map((x) => (
          <details key={x.t} className="group px-4">
            <summary className="title-4 flex min-h-12 cursor-pointer items-center py-3">{x.t}</summary>
            <p className="body-6 pb-4 text-text-muted">{x.j}</p>
          </details>
        ))}
      </div>
      {(EMAIL_KONTAK || WA_KONTAK) && (
        <p className="body-6 text-text-muted">
          Kontak:{" "}
          {EMAIL_KONTAK && (
            <a href={`mailto:${EMAIL_KONTAK}`} className={tautanTeks}>
              {EMAIL_KONTAK}
            </a>
          )}
          {EMAIL_KONTAK && WA_KONTAK && " · "}
          {WA_KONTAK && (
            <a href={`https://wa.me/${WA_KONTAK}`} rel="noopener" className={tautanTeks}>
              WhatsApp
            </a>
          )}
        </p>
      )}
    </>
  );
}
