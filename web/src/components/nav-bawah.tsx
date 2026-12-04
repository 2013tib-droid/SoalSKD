"use client";

import { ChartBar, ClipboardText, User, type Icon } from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEM: { href: string; label: string; ikon: Icon }[] = [
  { href: "/try-out", label: "Try Out", ikon: ClipboardText },
  { href: "/riwayat", label: "Riwayat", ikon: ChartBar },
  { href: "/akun", label: "Akun", ikon: User },
];

/** Tinggi ruang kosong di bawah isi halaman supaya tidak tertutup nav (64px + safe area). */
export const RUANG_NAV = "pb-[calc(6rem+env(safe-area-inset-bottom))]";

/**
 * Bottom nav aplikasi (DESIGN.md): Try Out · Riwayat · Akun. Hanya di layar aplikasi
 * (/try-out, /riwayat, /akun), tidak di landing, layar ujian, atau layar masuk.
 */
export function NavBawah() {
  const pathname = usePathname().replace(/\/$/, "") || "/";
  return (
    <nav
      aria-label="Navigasi aplikasi"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto grid h-16 max-w-3xl grid-cols-3">
        {ITEM.map(({ href, label, ikon: Ikon }) => {
          const aktif = pathname === href;
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={aktif ? "page" : undefined}
                className={`caption-4 flex h-full flex-col items-center justify-center gap-1 ${
                  aktif ? "text-primary" : "text-text-muted hover:text-text"
                }`}
              >
                <Ikon size={24} weight={aktif ? "fill" : "regular"} aria-hidden />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
