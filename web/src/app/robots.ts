import type { MetadataRoute } from "next";
import { SITUS_DEV } from "@/config/build";

export const dynamic = "force-static";

/** robots.txt: semua boleh dirayapi kecuali layar akun dan ujian (tidak berguna di hasil pencarian). */
export default function robots(): MetadataRoute.Robots {
  // Situs dev: tidak boleh dirayapi sama sekali.
  if (SITUS_DEV) return { rules: { userAgent: "*", disallow: "/" } };
  return { rules: { userAgent: "*", allow: "/", disallow: ["/akun", "/ujian/", "/beli", "/aktivasi"] } };
}
