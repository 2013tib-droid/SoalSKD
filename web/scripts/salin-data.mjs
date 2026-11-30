// Dijalankan sebelum `next build` (prebuild). Hanya bila AKAR_DATA diisi (App Hosting):
// salin data PUBLIK (katalog, paket gratis, gambarnya, config) ke web/<AKAR_DATA>.
// Paket berbayar tidak pernah disalin: dibaca dari Storage privat saat request.
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";

const akar = process.env.AKAR_DATA;
if (akar) {
  // Satu sumber: PAKET_TERBUKA di src/config/akses.ts.
  const m = readFileSync("src/config/akses.ts", "utf8").match(/PAKET_TERBUKA = \[([^\]]*)\]/);
  if (!m) throw new Error("salin-data: PAKET_TERBUKA tidak ditemukan di src/config/akses.ts");
  const PAKET_TERBUKA = [...m[1].matchAll(/"([a-z0-9-]+)"/g)].map((x) => x[1]);
  const repo = path.resolve("..");
  const tujuan = path.resolve(akar);
  rmSync(tujuan, { recursive: true, force: true });
  mkdirSync(path.join(tujuan, "bank", "gambar"), { recursive: true });
  cpSync(path.join(repo, "config"), path.join(tujuan, "config"), { recursive: true });
  cpSync(path.join(repo, "bank", "katalog.json"), path.join(tujuan, "bank", "katalog.json"));
  for (const id of PAKET_TERBUKA) {
    cpSync(path.join(repo, "bank", `${id}.json`), path.join(tujuan, "bank", `${id}.json`));
    for (const f of readdirSync(path.join(repo, "bank", "gambar")).filter((f) => f.startsWith(`${id}-`))) {
      cpSync(path.join(repo, "bank", "gambar", f), path.join(tujuan, "bank", "gambar", f));
    }
  }
  console.log(`salin-data: data publik (${PAKET_TERBUKA.join(", ")}) disalin ke ${akar}/`);
}
