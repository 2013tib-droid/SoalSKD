/**
 * Build statis untuk GitHub Pages (dev saja): `STATIK=1 npm run build`.
 * Di mode ini tidak ada server, jadi kunci dan pembahasan ikut terkirim ke browser.
 * Jangan dipakai untuk situs pembeli.
 */
export const BUILD_STATIK = process.env.STATIK === "1";

/**
 * Situs dev dengan login (backend App Hosting `soalskd-dev`, `apphosting.dev.yaml`): sama dengan
 * situs pembeli, tapi tidak diindeks dan pembelian ditutup supaya tidak ada transaksi sungguhan
 * dari situs uji. Auth, Firestore, Storage, dan functions sama dengan produksi.
 */
export const SITUS_DEV = process.env.NEXT_PUBLIC_SITUS_DEV === "1";
