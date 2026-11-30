import path from "node:path";

/**
 * Folder akar data repo (berisi `bank/` dan `config/`).
 * Bawaan: satu tingkat di atas `web/`. Di App Hosting `AKAR_DATA=data-repo`: data publik disalin
 * ke `web/data-repo` sebelum build (`scripts/salin-data.mjs`) supaya ikut paket server, karena
 * adapter App Hosting tidak mendukung file di luar folder app.
 */
export const AKAR_REPO = process.env.AKAR_DATA
  ? path.join(process.cwd(), process.env.AKAR_DATA)
  : path.join(process.cwd(), "..");
