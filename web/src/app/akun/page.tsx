import type { Metadata } from "next";
import { Suspense } from "react";
import { LayarAkunSaya } from "@/components/akun/layar-akun-saya";

export const metadata: Metadata = { title: "Akun saya · SoalSKD", robots: { index: false } };

export default function Halaman() {
  return (
    <Suspense>
      <LayarAkunSaya />
    </Suspense>
  );
}
