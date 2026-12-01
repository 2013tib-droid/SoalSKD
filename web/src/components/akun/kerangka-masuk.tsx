import { ArrowLeft, ChartBar, Devices, Info, Lightning, LockSimple } from "@phosphor-icons/react";
import Link from "next/link";
import type { ReactNode } from "react";
import { LogoSoalSkd } from "@/components/logo";
import { MAKS_PERANGKAT } from "@/config/perangkat";

type Mode = "masuk" | "daftar";

const MANFAAT = [
  { Ikon: Devices, teks: "Akses di semua perangkat", sorot: false },
  { Ikon: LockSimple, teks: `Maksimal ${MAKS_PERANGKAT} perangkat`, sorot: true },
  { Ikon: Lightning, teks: "Paket aktif otomatis", sorot: false },
  { Ikon: ChartBar, teks: "Pantau kemajuan belajar", sorot: false },
];

/** Ilustrasi papan klip + toga (dekoratif, warna dari token). */
function Ilustrasi() {
  return (
    <svg aria-hidden viewBox="0 0 120 120" className="size-24 shrink-0 sm:size-28" fill="none">
      <circle cx="68" cy="56" r="50" className="fill-primary/8" />
      <rect x="22" y="22" width="62" height="80" rx="8" className="fill-surface stroke-primary/50" strokeWidth="3" />
      <rect x="40" y="14" width="26" height="14" rx="5" className="fill-primary" />
      {[42, 60, 78].map((y, i) => (
        <g key={y}>
          <rect x="32" y={y - 6} width="12" height="12" rx="3" className={i < 2 ? "fill-primary" : "fill-surface stroke-primary/40"} strokeWidth="2" />
          {i < 2 && <path d={`M35 ${y} l3 3 l5 -6`} className="stroke-on-primary" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />}
          <rect x="50" y={y - 3} width="24" height="4" rx="2" className="fill-primary/25" />
        </g>
      ))}
      <path d="M64 88 L92 78 L118 88 L92 98 Z" className="fill-primary" />
      <path d="M76 93 v10 c0 4 8 7 16 7 s16 -3 16 -7 v-10 l-16 5 Z" className="fill-primary-hover" />
      <path d="M112 90 v14" className="stroke-accent" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="112" cy="106" r="3" className="fill-accent" />
    </svg>
  );
}

/** Sakelar Masuk / Daftar; `?lanjut=` ikut dibawa. */
function Sakelar({ mode, qLanjut }: { mode: Mode; qLanjut: string }) {
  return (
    <nav aria-label="Masuk atau daftar" className="grid grid-cols-2 gap-1 rounded-lg bg-surface-muted p-1">
      {(["masuk", "daftar"] as const).map((m) => {
        const aktif = m === mode;
        return (
          <Link
            key={m}
            href={`/${m}${qLanjut}`}
            replace
            aria-current={aktif ? "page" : undefined}
            className={`title-4 flex h-11 items-center justify-center rounded-md transition-colors duration-200 ease-[var(--ease-out-house)] ${
              aktif ? "bg-primary text-on-primary" : "text-text-muted hover:text-text"
            }`}
          >
            {m === "masuk" ? "Masuk" : "Daftar"}
          </Link>
        );
      })}
    </nav>
  );
}

function StripManfaat() {
  return (
    <ul className="grid grid-cols-4 gap-1 rounded-xl border border-border bg-surface p-1.5 sm:gap-2 sm:p-2">
      {MANFAAT.map(({ Ikon, teks, sorot }) => (
        <li
          key={teks}
          className={`caption-4 flex flex-col items-center gap-2 rounded-lg px-1 py-3 text-center text-text sm:px-2 ${sorot ? "bg-accent-soft" : ""}`}
        >
          <Ikon size={28} className="text-primary" aria-hidden />
          <span className="text-balance">{teks}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Kerangka /masuk dan /daftar (satu kolom, juga di desktop): logo + kembali,
 * judul berilustrasi, kartu form (sakelar + isi), strip manfaat, catatan batas perangkat.
 */
export function KerangkaMasuk({
  mode,
  judul,
  keterangan,
  qLanjut = "",
  sakelar = true,
  children,
}: {
  mode: Mode;
  judul: ReactNode;
  keterangan?: ReactNode;
  qLanjut?: string;
  sakelar?: boolean;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col gap-6 px-4 pt-4 pb-10 sm:pt-8">
      <div className="flex items-center justify-between gap-2">
        <LogoSoalSkd besar />
        <Link
          href="/"
          className="caption-4 -mr-2 flex h-11 items-center gap-1 rounded-lg px-2 text-text-muted hover:bg-surface-muted"
        >
          <ArrowLeft size={16} aria-hidden />
          Halaman utama
        </Link>
      </div>

      <div className="masuk-naik flex flex-col gap-6">
        <header className="flex items-center gap-3">
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <h1 className="heading-5 sm:heading-4 text-balance">{judul}</h1>
            {keterangan && <p className="body-6 text-pretty text-text-muted">{keterangan}</p>}
          </div>
          <Ilustrasi />
        </header>

        <section className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-4 sm:p-6">
          {sakelar && <Sakelar mode={mode} qLanjut={qLanjut} />}
          {children}
        </section>
      </div>

      <StripManfaat />

      <p className="body-6 flex items-start gap-3 rounded-xl bg-primary/8 px-4 py-3 text-text">
        <Info size={20} className="mt-0.5 shrink-0 text-primary" aria-hidden />
        Satu akun SoalSKD dapat digunakan di maksimal {MAKS_PERANGKAT} perangkat (HP, tablet, atau laptop) secara bersamaan.
      </p>
    </main>
  );
}

/** Kata dengan garis bawah aksen kuning (judul layar masuk). */
export function Sorot({ children }: { children: ReactNode }) {
  return (
    <span className="relative inline-block">
      {children}
      <svg aria-hidden viewBox="0 0 100 8" preserveAspectRatio="none" className="absolute -bottom-1.5 left-0 h-2 w-full text-accent">
        <path d="M2 6 C 30 1, 70 1, 98 4" stroke="currentColor" strokeWidth="3" strokeLinecap="round" fill="none" />
      </svg>
    </span>
  );
}
