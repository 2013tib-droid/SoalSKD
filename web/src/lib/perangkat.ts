/**
 * Identitas perangkat ini untuk batas perangkat per akun (functions/src/perangkat.ts).
 * Id acak disimpan di localStorage; hilang kalau data situs dihapus (lalu
 * perangkat ini dihitung sebagai perangkat baru).
 */
const KUNCI = "soalskd:perangkat";
let cadangan: string | null = null;

function idBaru() {
  const c = globalThis.crypto;
  if (c?.randomUUID) return c.randomUUID();
  const b = new Uint8Array(16);
  c.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

export function idPerangkat(): string | null {
  if (typeof window === "undefined") return null;
  try {
    let id = localStorage.getItem(KUNCI);
    if (!id || !/^[A-Za-z0-9-]{16,64}$/.test(id)) {
      id = idBaru();
      localStorage.setItem(KUNCI, id);
    }
    return id;
  } catch {
    // localStorage diblokir: id hanya berlaku selama halaman terbuka.
    cadangan ??= idBaru();
    return cadangan;
  }
}

/** Nama pendek untuk daftar perangkat, mis. "Android · Chrome". */
export function namaPerangkat(): string {
  if (typeof navigator === "undefined") return "Perangkat";
  const ua = navigator.userAgent;
  const os = /Android/.test(ua)
    ? "Android"
    : /iPhone/.test(ua)
      ? "iPhone"
      : /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
        ? "iPad"
        : /Windows/.test(ua)
          ? "Windows"
          : /Mac OS X/.test(ua)
            ? "Mac"
            : /CrOS/.test(ua)
              ? "Chromebook"
              : /Linux/.test(ua)
                ? "Linux"
                : "Perangkat";
  const br = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\//.test(ua)
      ? "Opera"
      : /SamsungBrowser/.test(ua)
        ? "Samsung Internet"
        : /Firefox|FxiOS/.test(ua)
          ? "Firefox"
          : /Chrome|CriOS/.test(ua)
            ? "Chrome"
            : /Safari/.test(ua)
              ? "Safari"
              : "";
  return br ? `${os} · ${br}` : os;
}
