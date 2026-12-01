import "server-only";
import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { BUILD_STATIK } from "@/config/build";

const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;

/** Server bisa memeriksa token dan hak paket. Mati di build statis dan tanpa env Firebase. */
export const ADMIN_AKTIF = !BUILD_STATIK && Boolean(projectId);

function app(): App {
  const ada = getApps()[0];
  if (ada) return ada;
  // App Hosting / Cloud Run: kredensial otomatis (ADC). Hosting lain: isi
  // FIREBASE_SERVICE_ACCOUNT dengan JSON service account (secret, jangan di repo).
  const sa = process.env.FIREBASE_SERVICE_ACCOUNT;
  return initializeApp(sa ? { credential: cert(JSON.parse(sa)), projectId } : { projectId });
}

/** uid dari ID token Firebase, atau null kalau token kosong/tidak sah/kedaluwarsa. */
export async function uidDariToken(idToken: string | null | undefined): Promise<string | null> {
  if (!ADMIN_AKTIF || typeof idToken !== "string" || !idToken) return null;
  try {
    return (await getAuth(app()).verifyIdToken(idToken)).uid;
  } catch {
    return null;
  }
}

/** Paket yang dimiliki akun (`users/{uid}.paket`, ditulis Cloud Function). */
export async function paketMilik(uid: string): Promise<string[]> {
  const data = (await getFirestore(app()).doc(`users/${uid}`).get()).data();
  return Array.isArray(data?.paket) ? data.paket.filter((p): p is string => typeof p === "string") : [];
}

/**
 * Perangkat ini terdaftar di akun (`perangkat_akun/{uid}.daftar`, ditulis Cloud
 * Function `daftarPerangkat`; batas 3 perangkat, functions/src/perangkat.ts).
 */
export async function perangkatTerdaftar(uid: string, idPerangkat: string | null | undefined): Promise<boolean> {
  if (typeof idPerangkat !== "string" || !/^[A-Za-z0-9-]{16,64}$/.test(idPerangkat)) return false;
  const daftar = (await getFirestore(app()).doc(`perangkat_akun/${uid}`).get()).get("daftar");
  return Boolean(daftar) && typeof daftar === "object" && Object.prototype.hasOwnProperty.call(daftar, idPerangkat);
}

/**
 * Bucket Storage privat tempat bank soal berbayar (`bank/<id>.json`, diunggah
 * `tools/unggah-bank.sh`). Bawaan: bucket default proyek; App Hosting membacanya
 * dengan service account backend (ADC), client tidak pernah bisa (storage.rules).
 */
export async function bacaBerkasPrivat(jalur: string): Promise<Buffer | null> {
  if (!ADMIN_AKTIF) return null;
  const { getStorage } = await import("firebase-admin/storage");
  const nama = process.env.BANK_BUCKET || `${projectId}.firebasestorage.app`;
  const file = getStorage(app()).bucket(nama).file(jalur);
  try {
    const [isi] = await file.download();
    return isi;
  } catch (e) {
    if ((e as { code?: number }).code === 404) return null;
    throw e;
  }
}
