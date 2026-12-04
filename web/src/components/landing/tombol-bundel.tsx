"use client";

import { PlayCircle } from "@phosphor-icons/react";
import Link from "next/link";
import type { ReactNode } from "react";
import { useAkun } from "@/components/akun/auth";
import { PRODUK, type IdProduk } from "@/config/produk";

/**
 * Tombol di kartu harga landing: bundel yang sudah dimiliki akun yang login diganti "Mulai try out" (→ /try-out).
 * Selain itu (belum login, masih memuat, belum punya) tampil `children` (tombol beli / segera dibuka).
 * SDK Firebase tidak dipaksa dimuat: landing tetap ringan, perangkat yang pernah login memuatnya sendiri.
 */
export function TombolBundel({
  produk,
  kelas,
  children,
}: {
  produk: IdProduk;
  kelas: string;
  children: ReactNode;
}) {
  const akun = useAkun();
  const milik =
    akun.status === "masuk" &&
    akun.paket !== null &&
    PRODUK[produk].paket.every((p) => akun.paket!.includes(p));
  if (!milik) return <>{children}</>;
  return (
    <Link href="/try-out" className={`${kelas} w-full`}>
      <PlayCircle size={20} aria-hidden />
      Mulai try out
    </Link>
  );
}
