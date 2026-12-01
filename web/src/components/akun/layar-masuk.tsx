"use client";

import { EnvelopeSimple, LockSimple } from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { MAKS_PERANGKAT } from "@/config/perangkat";
import { dibatalkan, pesanGalat, useAkun } from "./auth";
import { KerangkaMasuk, Sorot } from "./kerangka-masuk";
import { DaftarPerangkat } from "./perangkat-akun";
import {
  Kartu,
  Kerangka,
  Kolom,
  KolomSandi,
  Pemisah,
  Pesan,
  TombolGoogle,
  tautanTeks,
  tombolSekunder,
  tombolUtama,
  tujuanAman,
} from "./ui";

type Mode = "masuk" | "daftar";
type Kabar = { jenis: "galat" | "sukses" | "info"; teks: string } | null;

/** Satu layar untuk /masuk dan /daftar: email + sandi, atau Google. */
export function LayarMasuk({ mode }: { mode: Mode }) {
  const akun = useAkun({ wajib: true });
  const router = useRouter();
  const params = useSearchParams();
  const lanjut = params.get("lanjut");
  const tujuan = tujuanAman(lanjut);
  const qLanjut = lanjut ? `?lanjut=${encodeURIComponent(tujuan)}` : "";

  const [email, setEmail] = useState("");
  const [sandi, setSandi] = useState("");
  const [proses, setProses] = useState<"form" | "google" | "lupa" | null>(null);
  const [kabar, setKabar] = useState<Kabar>(null);
  const [selesai, setSelesai] = useState(false);

  const daftar = mode === "daftar";
  const judul = daftar ? (
    <>
      Mulai perjalanan <Sorot>CPNS</Sorot>-mu.
    </>
  ) : (
    <>
      Lanjutkan latihan <Sorot>SKD</Sorot>-mu.
    </>
  );
  const keterangan = daftar
    ? "Buat akun gratis dan akses paket latihan SKD di semua perangkat."
    : "Masuk untuk membuka paket yang kamu beli dan melanjutkan ujian di perangkat lain.";
  const kerangka = { mode, judul, keterangan, qLanjut };
  const MIN_SANDI = 8;

  // Batas perangkat: setelah login, server mendaftarkan perangkat ini. Penuh = pengguna memilih
  // satu perangkat untuk dikeluarkan dulu; galat jaringan tidak menghalangi (server tetap menjaga paket berbayar).
  const berhasil = async () => {
    const p = akun.perangkat.status === "ok" ? akun.perangkat : await akun.daftarkanPerangkat();
    if (p.status === "penuh") {
      setProses(null);
      return;
    }
    setSelesai(true);
    router.replace(tujuan);
  };

  const kirim = async (e: FormEvent) => {
    e.preventDefault();
    setKabar(null);
    if (daftar && sandi.length < MIN_SANDI) {
      setKabar({ jenis: "galat", teks: `Kata sandi minimal ${MIN_SANDI} karakter.` });
      return;
    }
    setProses("form");
    try {
      if (daftar) await akun.daftar(email, sandi);
      else await akun.masuk(email, sandi);
      await berhasil();
    } catch (err) {
      setKabar({ jenis: "galat", teks: pesanGalat(err) });
      setProses(null);
    }
  };

  const google = async () => {
    setKabar(null);
    setProses("google");
    try {
      await akun.masukGoogle();
      await berhasil();
    } catch (err) {
      setKabar(dibatalkan(err) ? { jenis: "info", teks: "Masuk dengan Google dibatalkan." } : { jenis: "galat", teks: pesanGalat(err) });
      setProses(null);
    }
  };

  const lupa = async () => {
    if (!email.trim()) {
      setKabar({ jenis: "galat", teks: "Isi email dulu, lalu tekan Lupa kata sandi." });
      return;
    }
    setKabar(null);
    setProses("lupa");
    try {
      await akun.lupaSandi(email);
      setKabar({ jenis: "sukses", teks: `Tautan setel ulang dikirim ke ${email.trim()}. Cek juga folder spam.` });
    } catch (err) {
      setKabar({ jenis: "galat", teks: pesanGalat(err) });
    }
    setProses(null);
  };

  // Saat login baru saja berhasil, status sudah "masuk" sebelum pindah halaman: jangan kedipkan kartu "sudah masuk".
  const cekPerangkat = akun.status === "masuk" && akun.perangkat.status === "memeriksa";
  if (akun.status === "memuat" || selesai || cekPerangkat || (akun.status === "masuk" && proses !== null))
    return (
      <KerangkaMasuk {...kerangka}>
        <p className="sr-only" role="status">
          Memuat…
        </p>
        <Kerangka tinggi="h-80" />
      </KerangkaMasuk>
    );

  if (akun.status === "masuk" && akun.perangkat.status === "penuh")
    return (
      <KerangkaMasuk
        {...kerangka}
        judul="Akun dipakai di perangkat lain"
        keterangan={`Akun ${akun.pengguna?.email ?? "ini"} sudah aktif di ${MAKS_PERANGKAT} perangkat. Keluarkan satu perangkat supaya bisa dipakai di sini.`}
        sakelar={false}
      >
        <DaftarPerangkat
          daftar={akun.perangkat.daftar}
          aksi="Keluarkan"
          onAksi={async (ref) => {
            const p = await akun.daftarkanPerangkat(ref);
            if (p.status === "ok") {
              setSelesai(true);
              router.replace(tujuan);
            } else if (p.status === "galat") throw new Error("galat");
          }}
        />
        <button type="button" onClick={() => void akun.keluar()} className={tombolSekunder}>
          Batal, keluar dari akun
        </button>
      </KerangkaMasuk>
    );

  if (akun.status === "masuk")
    return (
      <KerangkaMasuk {...kerangka} judul="Kamu sudah masuk" keterangan={undefined} sakelar={false}>
        <Kartu>
          <p className="body-6">
            Masuk sebagai <span className="title-4 break-all">{akun.pengguna?.email}</span>.
          </p>
          <Link href={tujuan} className={tombolUtama}>
            Lanjutkan
          </Link>
          <button type="button" onClick={() => void akun.keluar()} className={tombolSekunder}>
            Keluar
          </button>
        </Kartu>
      </KerangkaMasuk>
    );

  const sibuk = proses !== null;
  const galatGoogle = akun.galatGoogle && !kabar ? { jenis: "galat" as const, teks: akun.galatGoogle } : null;
  const tampil = kabar ?? galatGoogle;

  return (
    <KerangkaMasuk {...kerangka}>
      <>
        <TombolGoogle onClick={google} memuat={proses === "google"} label="Lanjutkan dengan Google" />
        <Pemisah teks={daftar ? "atau daftar dengan email" : "atau masuk dengan email"} />
        <form onSubmit={kirim} className="flex flex-col gap-4" noValidate>
          <Kolom
            label="Email"
            ikon={EnvelopeSimple}
            placeholder="nama@email.com"
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <KolomSandi
            ikon={LockSimple}
            placeholder={daftar ? `Minimal ${MIN_SANDI} karakter` : "Kata sandimu"}
            autoComplete={daftar ? "new-password" : "current-password"}
            required
            minLength={daftar ? MIN_SANDI : 6}
            value={sandi}
            onChange={(e) => setSandi(e.target.value)}
          />
          {tampil && <Pesan jenis={tampil.jenis}>{tampil.teks}</Pesan>}
          <button type="submit" disabled={sibuk} className={tombolUtama}>
            {proses === "form" ? (daftar ? "Mendaftarkan…" : "Memeriksa…") : daftar ? "Buat akun gratis" : "Masuk"}
          </button>
        </form>
        {daftar && (
          <p className="caption-4 text-center text-pretty text-text-muted">
            Dengan mendaftar, kamu menyetujui{" "}
            <Link href="/syarat" className="text-primary underline underline-offset-4">
              Syarat &amp; Ketentuan
            </Link>{" "}
            dan{" "}
            <Link href="/privasi" className="text-primary underline underline-offset-4">
              Kebijakan Privasi
            </Link>
            .
          </p>
        )}
        {!daftar && (
          <button type="button" onClick={lupa} disabled={sibuk} className={`${tautanTeks} self-start`}>
            {proses === "lupa" ? "Mengirim tautan…" : "Lupa kata sandi?"}
          </button>
        )}
      </>
    </KerangkaMasuk>
  );
}
