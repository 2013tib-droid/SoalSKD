// Uji regresi scripts/cek-bocor.mjs dengan paket berbayar SINTETIS (bukan konten produksi) dan paket gratis p01 dari
// repo. Setiap kasus menyuntikkan konten berbayar ke folder sementara, lalu pemindai harus menandainya BOCOR; konten
// publik yang sah (p01) harus tetap Aman. Jalankan dari web/: node --test test/cek-bocor.test.mjs
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

const WEB = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const ROOT = path.resolve(WEB, '..');
const p01 = JSON.parse(readFileSync(path.join(ROOT, 'bank/p01.json'), 'utf8'));
const svgP01 = (f) => readFileSync(path.join(ROOT, 'bank', f), 'utf8');
const b64 = (s) => Buffer.from(s).toString('base64');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// ---- paket berbayar sintetis "p91"
const bank = mkdtempSync(path.join(tmpdir(), 'bank-sintetis-'));
mkdirSync(path.join(bank, 'gambar'));
const perintahFigural = p01.soal.find((s) => s.gambar).pertanyaan; // kalimat perintah yang sama dengan soal gratis
const kalimat = (n) =>
  `Kalimat sintetis nomor ${n} tentang koperasi nelayan Pulau Seruni yang mencatat ${n * 37} kuintal ikan tongkol ` +
  `pada musim angin barat dan membaginya kepada ${n + 11} anggota secara bergiliran setiap pekan.`;
const svgSintetis = (n) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 352 276" role="img"><title>uji ${n}</title>` +
  `<rect width="352" height="276" fill="#FFFFFF"/>` +
  [0, 1, 2].map((k) => `<g transform="translate(${10 + k * 116},10)"><rect x="1" y="1" width="98" height="98" rx="8" fill="#FFFFFF" stroke="#6B7280" stroke-width="1.5"/>` +
    `<polygon points="${20 + n + k * 7},${80 - k * 3} ${50 + n},${15 + k * 4} ${80 - k * 2},${70 + n}" fill="#111827" stroke="#111827" stroke-width="3"/></g>`).join('') +
  `</svg>\n`;
const soal = [];
for (let n = 1; n <= 30; n++) {
  const tkp = n > 24;
  const s = {
    id: `p91-${String(n).padStart(3, '0')}`, nomor: n, kategori: tkp ? 'TKP' : 'TIU', subtopik: 'Uji', topik: `Uji ${n}`, tingkat: 'sedang',
    pertanyaan: n === 3 ? `${perintahFigural} Lalu tentukan pola sintetis ke-${n} pada lembar ${n * 13}.` : kalimat(n),
    opsi: Object.fromEntries('ABCDE'.split('').map((h, i) => [h, `Opsi ${h} sintetis ${n * 100 + i} untuk kasus kapal motor ${n}`])),
    pembahasan: { inti: `Pembahasan sintetis ${n}: ${kalimat(n + 50)} ${kalimat(n + 90)}`, opsi: {} },
    tips: `Tips sintetis ${n} untuk membaca tabel muatan kapal motor Seruni dengan teliti sebelum menjawab.`,
  };
  if (tkp) s.bobot = Object.fromEntries('ABCDE'.split('').map((h, i) => [h, ((n + i) % 5) + 1]));
  else s.kunci = 'ABCDE'[(n * 7) % 5];
  if (n <= 2) {
    s.gambar = [{ file: `gambar/p91-${n}.svg`, alt: 'uji' }];
    writeFileSync(path.join(bank, `gambar/p91-${n}.svg`), svgSintetis(n));
  }
  soal.push(s);
}
writeFileSync(path.join(bank, 'p91.json'), JSON.stringify({ skema: 1, meta: { id: 'p91', judul: 'Paket uji' }, soal }));

function pindai(berkas) {
  const d = mkdtempSync(path.join(tmpdir(), 'cek-bocor-'));
  for (const [f, isi] of Object.entries(berkas)) {
    mkdirSync(path.dirname(path.join(d, f)), { recursive: true });
    writeFileSync(path.join(d, f), isi);
  }
  const r = spawnSync('node', ['scripts/cek-bocor.mjs', d], { cwd: WEB, encoding: 'utf8', env: { ...process.env, BANK_PRIVAT_DIR: bank, CEK_BOCOR_SEMUA: '1' } });
  return { bocor: r.status !== 0, keluaran: r.stdout + r.stderr };
}
const harusBocor = (berkas, ket) => {
  const r = pindai(berkas);
  assert.ok(r.bocor, `${ket}: seharusnya BOCOR\n${r.keluaran}`);
  assert.match(r.keluaran, /p91/, `${ket}: temuan harus menyebut paket sintetis`);
};
const harusAman = (berkas, ket) => {
  const r = pindai(berkas);
  assert.ok(!r.bocor, `${ket}: seharusnya Aman\n${r.keluaran}`);
};
const halamanP01 = `<html><body>${p01.soal.map((s) => `<p>${esc(s.pertanyaan)}</p><p>${esc(s.pembahasan.inti)}</p>`).join('')}</body></html>`;
const svgP01Semua = Object.fromEntries(p01.soal.flatMap((s) => (s.gambar ?? []).map((g) => [path.basename(g.file), svgP01(g.file)])));

test('konten gratis yang sah tetap Aman (p01 lengkap: JSON, HTML, JS, SVG mentah dan base64)', () => {
  harusAman({
    'p01.json': JSON.stringify(p01),
    'p01.js': `self.d=${JSON.stringify(JSON.stringify(p01))}`,
    'p01.html': halamanP01 + Object.values(svgP01Semua).map((s) => `<img src="data:image/svg+xml;base64,${b64(s)}">`).join(''),
    ...Object.fromEntries(Object.entries(svgP01Semua).map(([f, s]) => [`media/${f}`, s])),
  }, 'p01');
});
test('kalimat perintah figural yang sama dengan soal gratis saja tidak dianggap bocor', () => {
  harusAman({ 'a.html': `<p>${esc(perintahFigural)}</p>` }, 'perintah figural');
});
test('stem berbayar utuh (HTML)', () => harusBocor({ 'a.html': `<p>${esc(soal[0].pertanyaan)}</p>` }, 'stem'));
test('potongan unik stem (JS)', () => harusBocor({ 'a.js': `x=${JSON.stringify(soal[4].pertanyaan.slice(30, 140))}` }, 'potongan'));
test('pembahasan berbayar (JSON)', () => harusBocor({ 'a.json': JSON.stringify({ x: soal[5].pembahasan.inti.slice(120, 330) }) }, 'pembahasan'));
test('urutan kunci tanpa id (JS)', () => harusBocor({ 'k.js': `k=${JSON.stringify(soal.filter((s) => s.kunci).map((s) => s.kunci).slice(3, 21))}` }, 'kunci'));
test('urutan bobot TKP tanpa id (JSON)', () =>
  harusBocor({ 'b.json': JSON.stringify(soal.filter((s) => s.bobot).map((s) => 'ABCDE'.split('').map((h) => s.bobot[h]))) }, 'bobot'));
test('id soal berbayar (pola id)', () => harusBocor({ 'k.json': JSON.stringify({ 'p91-001': 'C' }) }, 'id'));
test('SVG berbayar utuh (aset .svg)', () => harusBocor({ 'm/x.svg': svgSintetis(1) }, 'svg utuh'));
test('SVG berbayar dengan whitespace berbeda (base64 di HTML)', () =>
  harusBocor({ 'a.html': `<img src="data:image/svg+xml;base64,${b64(svgSintetis(2).replace(/></g, '>\n   <').replace(/ /g, '  '))}">` }, 'svg spasi'));
test('SVG berbayar diserialisasi ulang (URL-encoded di RSC)', () => {
  const ulang = svgSintetis(1).replace(/<([a-z]+)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>/g, (_, t, at, sl) => {
    const a = [...at.matchAll(/([\w:-]+)="([^"]*)"/g)].reverse().map(([, n, v]) => ` ${n}='${v}'`).join('');
    return sl ? `<${t}${a}></${t}>` : `<${t}${a}>`;
  });
  harusBocor({ 'a.rsc': `0:{"src":"data:image/svg+xml,${encodeURIComponent(ulang)}"}` }, 'svg ulang');
});
test('soal berbayar berawalan sama dengan soal gratis (stem figural + lanjutan berbeda)', () =>
  harusBocor({ 'a.html': `<p>${esc(soal[2].pertanyaan)}</p><p>${esc(soal[2].pembahasan.inti)}</p>` }, 'awalan sama'));
test('kombinasi konten gratis dan berbayar dalam satu berkas', () =>
  harusBocor({ 'a.html': halamanP01.replace('</body>', `<p>${esc(soal[6].pembahasan.inti)}</p></body>`) }, 'kombinasi'));
