import type { MetadataRoute } from "next";

export const dynamic = "force-static";

/** robots.txt: semua boleh dirayapi kecuali layar akun dan ujian (tidak berguna di hasil pencarian). */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/akun", "/riwayat", "/ujian/", "/beli", "/aktivasi"] } };
}
