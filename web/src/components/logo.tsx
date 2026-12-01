import Image from "next/image";
import Link from "next/link";
import logoSkd from "@/aset/logo-skd.png";

/**
 * Logo SoalSKD: monogram "SKD" (navy + emas, berkas dari pemilik) di ubin putih
 * (tetap putih di mode gelap supaya warna merek terbaca) + nama "SoalSKD".
 */
export function LogoSoalSkd({ besar = false }: { besar?: boolean }) {
  return (
    <Link href="/" className="-ml-1 flex min-h-11 items-center gap-2 self-start rounded-lg px-1 text-text">
      <span
        aria-hidden
        className={`flex items-center justify-center rounded-lg bg-white ring-1 ring-border ${besar ? "h-10 px-1.5" : "h-8 px-1"}`}
      >
        <Image src={logoSkd} alt="" className={besar ? "h-[22px] w-auto" : "h-[18px] w-auto"} priority />
      </span>
      <span className={`${besar ? "title-2" : "title-3"} font-bold tracking-tight`}>SoalSKD</span>
    </Link>
  );
}
