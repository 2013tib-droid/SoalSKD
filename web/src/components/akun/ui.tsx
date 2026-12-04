"use client";

import { ArrowLeft, CheckCircle, Eye, EyeSlash, Info, WarningCircle, type Icon } from "@phosphor-icons/react";
import Link from "next/link";
import { useId, useState, type InputHTMLAttributes, type ReactNode } from "react";

import { LogoSoalSkd } from "@/components/logo";
import { NavBawah, RUANG_NAV } from "@/components/nav-bawah";
import { tombolSekunder as sekunder, tombolUtama as utama } from "@/components/tombol";

export const tombolUtama = `${utama} w-full`;
export const tombolSekunder = `${sekunder} w-full`;
export const tautanTeks = "title-4 inline-flex min-h-11 items-center rounded-lg px-1 text-primary underline-offset-4 hover:underline";

/** Kerangka layar akun: tautan kembali, judul, isi satu kolom (nyaman satu tangan). */
export function LayarAkun({
  judul,
  keterangan,
  kembali = { href: "/", label: "Halaman utama" },
  nav = false,
  children,
}: {
  judul: string;
  keterangan?: ReactNode;
  kembali?: { href: string; label: string };
  /** Layar aplikasi (/akun): logo di atas dan bottom nav, tanpa tautan kembali. */
  nav?: boolean;
  children: ReactNode;
}) {
  return (
    <main className={`mx-auto flex min-h-dvh w-full max-w-md flex-col gap-6 px-4 ${nav ? `pt-4 ${RUANG_NAV}` : "pt-6 pb-10"}`}>
      {nav && <LogoSoalSkd besar />}
      <header className="flex flex-col gap-1">
        {!nav && (
        <Link
          href={kembali.href}
          className="caption-4 -ml-2 flex h-11 items-center gap-1 self-start rounded-lg px-2 text-text-muted hover:bg-surface-muted"
        >
          <ArrowLeft size={16} aria-hidden />
          {kembali.label}
        </Link>
        )}
        <h1 className="heading-5">{judul}</h1>
        {keterangan && <p className="body-6 text-text-muted">{keterangan}</p>}
      </header>
      {children}
      {nav && <NavBawah />}
    </main>
  );
}

export function Kartu({ children, aksen = false }: { children: ReactNode; aksen?: boolean }) {
  return (
    <section className={`flex flex-col gap-4 rounded-xl border bg-surface p-4 ${aksen ? "border-primary" : "border-border"}`}>
      {children}
    </section>
  );
}

type PropsKolom = InputHTMLAttributes<HTMLInputElement> & { label: string; petunjuk?: string; ikon?: Icon };

/** Ikon dekoratif di sisi kiri input. */
function IkonKolom({ ikon: Ikon }: { ikon?: Icon }) {
  if (!Ikon) return null;
  return <Ikon size={20} aria-hidden className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-text-muted" />;
}

/** Input 48px, teks 16px (iOS tidak zoom), label di atas, ikon kiri opsional. */
export function Kolom({ label, petunjuk, ikon, className = "", ...props }: PropsKolom) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="title-4">
        {label}
      </label>
      <div className="relative">
        <IkonKolom ikon={ikon} />
        <input
          id={id}
          aria-describedby={petunjuk ? `${id}-p` : undefined}
          className={`body-5 h-12 w-full rounded-lg border border-border bg-surface pr-4 text-text placeholder:text-text-muted ${ikon ? "pl-12" : "pl-4"} ${className}`}
          {...props}
        />
      </div>
      {petunjuk && (
        <p id={`${id}-p`} className="caption-4 text-text-muted">
          {petunjuk}
        </p>
      )}
    </div>
  );
}

export function KolomSandi({
  label = "Kata sandi",
  ikon,
  ...props
}: Omit<PropsKolom, "type" | "label"> & { label?: string }) {
  const id = useId();
  const [lihat, setLihat] = useState(false);
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="title-4">
        {label}
      </label>
      <div className="relative">
        <IkonKolom ikon={ikon} />
        <input
          id={id}
          type={lihat ? "text" : "password"}
          className={`body-5 h-12 w-full rounded-lg border border-border bg-surface pr-12 text-text placeholder:text-text-muted ${ikon ? "pl-12" : "pl-4"}`}
          {...props}
        />
        <button
          type="button"
          onClick={() => setLihat((v) => !v)}
          aria-label={lihat ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
          aria-pressed={lihat}
          className="absolute top-0.5 right-0.5 flex size-11 items-center justify-center rounded-lg text-text-muted hover:bg-surface-muted"
        >
          {lihat ? <EyeSlash size={20} aria-hidden /> : <Eye size={20} aria-hidden />}
        </button>
      </div>
    </div>
  );
}

export function Pesan({ jenis, children }: { jenis: "galat" | "sukses" | "info"; children: ReactNode }) {
  const Ikon = jenis === "galat" ? WarningCircle : jenis === "sukses" ? CheckCircle : Info;
  const warna = jenis === "galat" ? "text-danger" : jenis === "sukses" ? "text-success" : "text-text-muted";
  return (
    <p role={jenis === "galat" ? "alert" : "status"} className="body-6 flex items-start gap-2">
      <Ikon size={20} weight={jenis === "info" ? "regular" : "fill"} className={`mt-px shrink-0 ${warna}`} aria-hidden />
      <span>{children}</span>
    </p>
  );
}

/** Logo "G" Google berwarna (pedoman merek tombol login Google). */
function LogoGoogle() {
  return (
    <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

export function TombolGoogle({
  onClick,
  memuat,
  label = "Masuk dengan Google",
}: {
  onClick: () => void;
  memuat: boolean;
  label?: string;
}) {
  return (
    <button type="button" onClick={onClick} disabled={memuat} className={tombolSekunder}>
      <LogoGoogle />
      {memuat ? "Menghubungkan ke Google…" : label}
    </button>
  );
}

export function Pemisah({ teks = "atau" }: { teks?: string }) {
  return (
    <div className="caption-4 flex items-center gap-3 text-text-muted" aria-hidden>
      <span className="h-px flex-1 bg-border" />
      {teks}
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}

export function Kerangka({ tinggi = "h-48" }: { tinggi?: string }) {
  return <div className={`${tinggi} animate-pulse rounded-xl border border-border bg-surface`} aria-hidden />;
}

/** Tujuan setelah login dari `?lanjut=`; hanya jalur internal. */
export function tujuanAman(lanjut: string | null, cadangan = "/try-out") {
  return lanjut && lanjut.startsWith("/") && !lanjut.startsWith("//") && !lanjut.startsWith("/\\") ? lanjut : cadangan;
}
