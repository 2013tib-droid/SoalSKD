#!/usr/bin/env node
// Gagal bila soal paket BERBAYAR ikut ke berkas yang bisa diunduh browser:
// `out/` (build statis GitHub Pages) dan `.next/static` (bundel client build server).
//
//   node scripts/cek-bocor.mjs [folder ...]       (bawaan: out .next/static yang ada)
//   CEK_BOCOR_SEMUA=1 node scripts/cek-bocor.mjs   (cetak semua temuan, bukan 30 pertama)
//
// Sumber pembanding: bank/*.json di repo, BANK_PRIVAT_DIR (bila diisi), dan repo privat ../SoalSKD-bank
// (bila ada). Paket gratis = PAKET_TERBUKA di src/config/akses.ts. Tanpa salinan bank berbayar (mis. di CI),
// hanya pola id soal (p02-001 dst.) yang dapat diperiksa.
//
// Yang dicari pada setiap berkas (html, js, json, txt, rsc, css, svg, map):
// 1. Id soal berbayar (pola pXX-NNN, XX bukan paket gratis).
// 2. Teks berbayar: stem, opsi, pembahasan (inti, per opsi, konsep), dan tips. Teks dinormalisasi (escape JS/JSON/RSC
//    dan entitas HTML diurai, lalu hanya huruf dan angka yang disimpan), kemudian dipotong menjadi jendela 40 karakter
//    yang menutupi seluruh teks (langkah 20). Temuan teks dilaporkan bila >= 2 jendela berbeda dari soal yang sama
//    cocok dengan jarak >= 20 (kesamaan >= 60 huruf/angka berturut-turut; potongan sekitar 80 huruf/angka atau lebih
//    pasti tertangkap di mana pun letaknya), supaya kutipan pendek yang lazim
//    (judul undang-undang di halaman privasi, misalnya) tidak dianggap bocor tanpa memperluas daftar pengecualian.
//    Medan yang pendek (30–79 huruf/angka, mis. stem "Hasil dari ... adalah") dicocokkan utuh; satu kecocokan utuh cukup.
// 3. Urutan kunci TWK/TIU (16 jawaban berurutan) dan bobot TKP (5 soal berurutan) setiap paket berbayar.
// 4. SVG berbayar dalam bentuk apa pun (berkas .svg, inline, data URI base64 atau URL-encoded, base64 tanpa prefiks).
//    Setiap SVG dikanonikalisasi per sel (isi grup <g> beserta atributnya; urutan atribut, kutip, spasi, dan format
//    angka diabaikan). Kandidat dianggap bocor bila memuat >= 2 sel pembeda suatu SVG berbayar (sel yang tidak ada di
//    SVG paket gratis mana pun) atau kemiripan seluruh elemennya (Jaccard) >= 0,9.
//
// Pengecualian hanya untuk jendela teks yang juga ada di paket gratis (kalimat perintah seragam, judul undang-undang).
// Pengecualian dilakukan per jendela, bukan per soal, sehingga soal berbayar yang awalnya sama dengan soal gratis
// tetap terdeteksi lewat jendela lain. Batasan: lihat SoalSKD-bank/audit/p01/release/P01_SECURITY_REGRESSION_REPORT.md.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const WEB = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const ROOT = path.resolve(WEB, '..');
const akses = readFileSync(path.join(WEB, 'src/config/akses.ts'), 'utf8');
const gratis = new Set([...akses.match(/PAKET_TERBUKA\s*=\s*\[([^\]]*)\]/)[1].matchAll(/"([a-z0-9-]+)"/g)].map((m) => m[1]));

const L_TEKS = 40; // panjang jendela teks (huruf dan angka saja)
const LANGKAH = 20; // jarak antarjendela jarum
const L_KUNCI = 16; // jumlah kunci berurutan
const L_BOBOT = 25; // 5 soal TKP x 5 bobot
const MIN_UTUH = 30; // medan pendek dicocokkan utuh bila panjangnya >= 30 dan < 2 x L_TEKS
const KUNCI_UTUH = 24; // indeks awalan untuk pencarian medan utuh

// ---------------------------------------------------------------- normalisasi
function urai(s) {
  let x = s;
  for (let i = 0, lalu; i < 4 && x !== lalu; i++) {
    lalu = x;
    x = x
      .replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
      .replace(/\\[nrt]/g, ' ')
      .replace(/\\(["'\\/])/g, '$1')
      .replace(/&(?:quot|#34|#x22);/gi, '"')
      .replace(/&(?:apos|#39|#x27);/gi, "'")
      .replace(/&(?:lt|#60|#x3c);/gi, '<')
      .replace(/&(?:gt|#62|#x3e);/gi, '>')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d)))
      .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
      .replace(/&amp;/gi, '&');
  }
  return x;
}
const kanon = (s) => urai(String(s)).normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '');
function* jendela(c, panjang, langkah) {
  if (c.length < panjang) return;
  for (let i = 0; i + panjang <= c.length; i += langkah) yield c.slice(i, i + panjang);
  if ((c.length - panjang) % langkah) yield c.slice(c.length - panjang);
}

// ---------------------------------------------------------------- SVG
const angka = (v) => v.replace(/-?\d*\.?\d+(?:e-?\d+)?/gi, (x) => String(Math.round(Number(x) * 10) / 10));
const kanonElemen = (tag, attr) =>
  `${tag.toLowerCase()}|${[...attr.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)]
    .map(([, n, v1, v2]) => `${n.toLowerCase()}=${angka((v1 ?? v2).trim().replace(/\s+/g, ' ').toLowerCase())}`)
    .sort()
    .join(';')}`;
/** Sel = grup <g> tingkat atas (isi diurutkan) atau elemen tingkat atas; plus multiset seluruh elemen. */
function tandaSvg(svg) {
  const s = svg.replace(/<title[\s\S]*?<\/title>/gi, '').replace(/<\?xml[\s\S]*?\?>/g, '');
  const sel = [];
  const elemen = new Map();
  const tumpuk = [];
  for (const [, tutup, tag, attr = '', sendiri, teks] of s.matchAll(/<(\/?)([a-zA-Z][\w:-]*)\b([^>]*?)(\/?)>|([^<]+)/g)) {
    if (teks !== undefined) {
      if (tumpuk.length && teks.trim()) tumpuk[tumpuk.length - 1].isi.push(`#${teks.trim()}`);
      continue;
    }
    const t = tag.toLowerCase();
    if (tutup) {
      if (t === 'g' && tumpuk.length) {
        const g = tumpuk.pop();
        const k = `${g.kepala}{${g.isi.sort().join(',')}}`;
        if (tumpuk.length) tumpuk[tumpuk.length - 1].isi.push(k);
        else sel.push(k);
      }
      continue;
    }
    if (t === 'svg') continue;
    const k = kanonElemen(t, attr);
    if (t === 'g' && !sendiri) {
      tumpuk.push({ kepala: k, isi: [] });
      continue;
    }
    elemen.set(k, (elemen.get(k) ?? 0) + 1);
    if (tumpuk.length) tumpuk[tumpuk.length - 1].isi.push(k);
    else sel.push(k);
  }
  return { sel, elemen };
}
function jaccard(a, b) {
  let iris = 0;
  let gab = 0;
  for (const k of new Set([...a.keys(), ...b.keys()])) {
    const x = a.get(k) ?? 0;
    const y = b.get(k) ?? 0;
    iris += Math.min(x, y);
    gab += Math.max(x, y);
  }
  return gab ? iris / gab : 0;
}
function* svgDalam(raw, isSvg) {
  if (isSvg) yield raw;
  const u = urai(raw);
  for (const m of u.matchAll(/(?:PHN2Zy|PD94bWwg)[A-Za-z0-9+/]+=*/g)) {
    const s = Buffer.from(m[0], 'base64').toString('utf8');
    if (/<svg/i.test(s)) yield s;
  }
  // URL-encoded: encodeURIComponent tidak meng-encode ' ( ) sehingga data URI hanya dibatasi " spasi < >.
  // %XX diurai per bait (UTF-8) agar sisa teks sesudah data URI tidak menggagalkan penguraian.
  for (const m of u.matchAll(/data:image\/svg\+xml(;[^,"\s]*)?,([^"\s<>]+)/g)) {
    if ((m[1] ?? '').includes('base64')) continue;
    const s = Buffer.from(m[2].replace(/%([0-9a-fA-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16))), 'latin1').toString('utf8');
    const svg = s.match(/<svg\b[\s\S]*?<\/svg>/i);
    if (svg) yield svg[0];
  }
  for (const m of u.matchAll(/<svg\b[\s\S]*?<\/svg>/gi)) yield m[0];
}

// ---------------------------------------------------------------- sumber
const sumber = [path.join(ROOT, 'bank'), process.env.BANK_PRIVAT_DIR, path.join(ROOT, '..', 'SoalSKD-bank')].filter(
  (d) => d && existsSync(d),
);
const paket = [];
for (const d of sumber) {
  for (const f of readdirSync(d).filter((n) => /^p\d+\.json$/.test(n))) {
    const data = JSON.parse(readFileSync(path.join(d, f), 'utf8'));
    if (data.skema === 1) paket.push({ dir: d, data });
  }
}
const urutNomor = (a, b) => a.nomor - b.nomor;
const deretKunci = (soal) => soal.filter((s) => s.kunci).sort(urutNomor).map((s) => s.kunci).join('').toLowerCase();
const deretBobot = (soal) =>
  soal.filter((s) => s.bobot).sort(urutNomor).map((s) => 'ABCDE'.split('').map((h) => s.bobot[h]).join('')).join('');

// Jendela publik (paket gratis): teks, kunci, bobot; sel SVG publik.
const publik = new Map([[L_TEKS, new Set()], [L_KUNCI, new Set()], [L_BOBOT, new Set()]]);
const selPublik = new Set();
for (const { dir, data } of paket.filter((p) => gratis.has(p.data.meta.id))) {
  for (const w of jendela(kanon(JSON.stringify(data)), L_TEKS, 1)) publik.get(L_TEKS).add(w);
  for (const w of jendela(deretKunci(data.soal), L_KUNCI, 1)) publik.get(L_KUNCI).add(w);
  for (const w of jendela(deretBobot(data.soal), L_BOBOT, 1)) publik.get(L_BOBOT).add(w);
  for (const s of data.soal)
    for (const g of s.gambar ?? []) {
      const f = path.join(dir, g.file);
      if (existsSync(f)) for (const c of tandaSvg(readFileSync(f, 'utf8')).sel) selPublik.add(c);
    }
}

// Jarum dari paket berbayar.
const jarum = new Map([[L_TEKS, new Map()], [L_KUNCI, new Map()], [L_BOBOT, new Map()]]);
const svgBerbayar = [];
const idBerbayar = new Set();
let dibuang = 0;
const utuh = new Map(); // awalan 24 karakter -> [{teks, ket}]
const kanonPublik = paket.filter((p) => gratis.has(p.data.meta.id)).map((p) => kanon(JSON.stringify(p.data))).join('|');
const tambah = (panjang, w, ket) => {
  if (publik.get(panjang).has(w)) dibuang++;
  else if (typeof ket === 'string') {
    if (!jarum.get(panjang).has(w)) jarum.get(panjang).set(w, ket);
  } else {
    // Jendela teks bisa dimiliki beberapa soal (kalimat templat bersama): simpan semua soal pemiliknya.
    const ada = jarum.get(panjang).get(w) ?? new Map();
    if (!ada.has(ket.soal)) ada.set(ket.soal, ket.ket);
    jarum.get(panjang).set(w, ada);
  }
};
for (const { dir, data } of paket.filter((p) => !gratis.has(p.data.meta.id))) {
  const pid = data.meta.id;
  idBerbayar.add(pid);
  for (const s of data.soal) {
    const pb = s.pembahasan ?? {};
    const medan = [
      ['teks soal', s.pertanyaan],
      ...Object.values(s.opsi ?? {}).map((v) => ['opsi', v]),
      ['pembahasan', pb.inti],
      ...Object.values(pb.opsi ?? {}).map((v) => ['pembahasan opsi', v]),
      ['konsep', pb.konsep],
      ['tips', s.tips],
    ];
    for (const [jenis, teks] of medan) {
      if (!teks) continue;
      const c = kanon(teks);
      for (const w of jendela(c, L_TEKS, LANGKAH)) tambah(L_TEKS, w, { soal: s.id, ket: `${jenis} ${s.id}` });
      if (c.length >= MIN_UTUH && c.length < 2 * L_TEKS) {
        if (kanonPublik.includes(c)) dibuang++;
        else {
          const k = c.slice(0, KUNCI_UTUH);
          utuh.set(k, [...(utuh.get(k) ?? []), { teks: c, ket: `${jenis} ${s.id} (utuh)` }]);
        }
      }
    }
    for (const g of s.gambar ?? []) {
      const f = path.join(dir, g.file);
      if (!existsSync(f)) continue;
      const t = tandaSvg(readFileSync(f, 'utf8'));
      svgBerbayar.push({ file: g.file, pembeda: [...new Set(t.sel.filter((c) => !selPublik.has(c)))], elemen: t.elemen });
    }
  }
  for (const w of jendela(deretKunci(data.soal), L_KUNCI, 1)) tambah(L_KUNCI, w, `urutan kunci ${pid}`);
  for (const w of jendela(deretBobot(data.soal), L_BOBOT, 1)) tambah(L_BOBOT, w, `urutan bobot TKP ${pid}`);
}
const polaId = /\bp(\d{2})-\d{3}\b/g;

// ---------------------------------------------------------------- pindai
const target = (process.argv.slice(2).length ? process.argv.slice(2) : ['out', '.next/static'])
  .map((t) => path.resolve(WEB, t))
  .filter((t) => existsSync(t));
if (target.length === 0) {
  console.error('Tidak ada folder build untuk diperiksa (out/ atau .next/static). Jalankan build dulu.');
  process.exit(1);
}
function* berkas(dir) {
  for (const n of readdirSync(dir)) {
    const p = path.join(dir, n);
    if (statSync(p).isDirectory()) yield* berkas(p);
    else if (/\.(html|js|json|txt|rsc|css|svg|map)$/.test(n)) yield p;
  }
}

const temuan = [];
let diperiksa = 0;
for (const t of target) {
  for (const f of berkas(t)) {
    diperiksa++;
    const lokasi = path.relative(WEB, f);
    const raw = readFileSync(f, 'utf8');
    for (const m of `${raw}\n${urai(raw)}`.matchAll(polaId)) if (!gratis.has(`p${m[1]}`)) temuan.push(`${lokasi}: id soal ${m[0]}`);
    const h = kanon(raw);
    const perSoal = new Map(); // soal -> {cocok: [[posisi, jendela]], ket}
    for (const [panjang, peta] of jarum) {
      if (!peta.size) continue;
      for (let i = 0; i + panjang <= h.length; i++) {
        const w = h.slice(i, i + panjang);
        const j = peta.get(w);
        if (!j) continue;
        if (typeof j === 'string') temuan.push(`${lokasi}: ${j}`);
        else
          for (const [soal, ket] of j) {
            const x = perSoal.get(soal) ?? { cocok: [], ket };
            x.cocok.push([i, w]);
            perSoal.set(soal, x);
          }
      }
    }
    for (let i = 0; utuh.size && i + MIN_UTUH <= h.length; i++) {
      for (const n of utuh.get(h.slice(i, i + KUNCI_UTUH)) ?? []) if (h.startsWith(n.teks, i)) temuan.push(`${lokasi}: ${n.ket}`);
    }
    // Dua jendela BERBEDA dari soal yang sama, berjarak >= LANGKAH (kesamaan >= 60 huruf/angka berturut-turut;
    // teks yang sama diulang tidak dihitung dua kali).
    for (const { cocok, ket } of perSoal.values()) {
      const kuat = cocok.some(([p1, w1]) => cocok.some(([p2, w2]) => w1 !== w2 && p2 - p1 >= LANGKAH));
      if (kuat) temuan.push(`${lokasi}: ${ket}`);
    }
    if (svgBerbayar.length) {
      for (const svg of svgDalam(raw, f.endsWith('.svg'))) {
        const t2 = tandaSvg(svg);
        const sel = new Set(t2.sel);
        for (const b of svgBerbayar) {
          const kena = b.pembeda.filter((c) => sel.has(c)).length;
          if ((b.pembeda.length && kena >= Math.min(2, b.pembeda.length)) || jaccard(b.elemen, t2.elemen) >= 0.9)
            temuan.push(`${lokasi}: gambar ${b.file}`);
        }
      }
    }
  }
}

const unik = [...new Set(temuan)];
const nUtuh = [...utuh.values()].reduce((n, x) => n + x.length, 0);
const info = `jarum: ${jarum.get(L_TEKS).size} jendela teks, ${nUtuh} medan pendek utuh, ${jarum.get(L_KUNCI).size} kunci, ${jarum.get(L_BOBOT).size} bobot, ${svgBerbayar.length} SVG; ${dibuang} jendela publik (paket gratis) dikecualikan`;
if (unik.length) {
  console.error(`BOCOR: ${unik.length} temuan soal berbayar di berkas publik (${info}):`);
  for (const x of process.env.CEK_BOCOR_SEMUA ? unik : unik.slice(0, 30)) console.error(`  ${x}`);
  process.exitCode = 1; // bukan process.exit(): biarkan stderr selesai ditulis agar daftar temuan tidak terpotong
} else {
  console.log(
    `Aman: ${diperiksa} berkas di ${target.map((t) => path.relative(WEB, t)).join(', ')} tanpa soal berbayar (${idBerbayar.size} paket berbayar dibandingkan: ${[...idBerbayar].join(', ') || '-'}; ${info}).`,
  );
}
