import type { Metadata } from "next";
import { LayarRiwayat } from "@/components/riwayat/layar-riwayat";
import { ambilFormatSkd } from "@/lib/format-skd";

export const metadata: Metadata = { title: "Riwayat try out · SoalSKD", robots: { index: false } };

export default async function Halaman() {
  // Ambang batas dan skor maksimum per subtes dari config/skd.json (satu sumber dengan penilaian).
  const format = await ambilFormatSkd();
  const subtes = Object.fromEntries(
    format.urutan.map((k) => [k, { maks: format.subtes[k].nilaiMaks, ambang: format.subtes[k].ambangBatas }]),
  );
  return <LayarRiwayat subtes={subtes} />;
}
