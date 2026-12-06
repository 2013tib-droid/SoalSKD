// Tes unit tanpa emulator: hak ebook per edisi, harga produk, dan keputusan
// verifikasi pembayaran Mayar (modul murni src/pembayaran.ts).
// Jalankan: cd functions && npm run build && node test/produk.mjs
import { createRequire } from 'node:module';

const require = createRequire(new URL('../package.json', import.meta.url));
const { punyaEdisi, isEdisi, paketDariProduk, PRODUK, EBOOK, PDF_PAKET, isPaketPdf, punyaPaket } = require('./lib/produk.js');
const { nilaiTransaksi, nilaiTransaksiTautan, nilaiPermintaanBayar, statusBerikut, refDariWebhook, statusWebhook, idAman, samarkanEmail } = require('./lib/pembayaran.js');

let lulus = 0;
const gagal = [];
function cek(nama, kondisi, info) {
  if (kondisi) {
    lulus++;
    console.log(`  ok   ${nama}`);
  } else {
    gagal.push(nama);
    console.log(`  GAGAL ${nama}`, info ?? '');
  }
}

console.log('Hak ebook per edisi');
cek('edisi dikenal', isEdisi('edisi-1') && isEdisi('edisi-2') && !isEdisi('edisi-3') && !isEdisi(2) && !isEdisi('__proto__'));
cek('edisi-1 dibuka p02–p04', ['p02', 'p03', 'p04'].every((p) => punyaEdisi([p], 'edisi-1')));
cek('edisi-2 dibuka p05–p07', ['p05', 'p06', 'p07'].every((p) => punyaEdisi([p], 'edisi-2')));
cek('Bundel 1 saja tidak membuka edisi-2', !punyaEdisi(['p02', 'p03', 'p04'], 'edisi-2'));
cek('Bundel 2 saja tidak membuka edisi-1', !punyaEdisi(['p05', 'p06', 'p07'], 'edisi-1'));
cek('paket gratis p01 tidak membuka ebook', !punyaEdisi(['p01'], 'edisi-1') && !punyaEdisi(['p01'], 'edisi-2'));
cek('pemilik dua bundel membuka keduanya', punyaEdisi(['p02', 'p05'], 'edisi-1') && punyaEdisi(['p02', 'p05'], 'edisi-2'));
cek('data rusak ditolak', !punyaEdisi('p02', 'edisi-1') && !punyaEdisi(null, 'edisi-1') && !punyaEdisi([2], 'edisi-1'));
cek('nama unduhan per edisi', EBOOK['edisi-1'].namaFile === 'SoalSKD-Edisi-1.pdf' && EBOOK['edisi-2'].namaFile === 'SoalSKD-Edisi-2.pdf');
cek('path Storage per edisi', EBOOK['edisi-1'].path === 'ebook/edisi-1.pdf' && EBOOK['edisi-2'].path === 'ebook/edisi-2.pdf');
cek('paket bundel tidak tumpang tindih', !PRODUK['bundel-3to'].paket.some((p) => PRODUK['bundel-3to-2'].paket.includes(p)));

console.log('PDF per paket');
cek('semua paket berbayar punya PDF', JSON.stringify(Object.keys(PDF_PAKET)) === '["p02","p03","p04","p05","p06","p07"]');
cek('paket gratis/asing bukan PDF', !isPaketPdf('p01') && !isPaketPdf('p99') && !isPaketPdf('__proto__') && !isPaketPdf(2));
cek('path dan nama file p02', PDF_PAKET.p02.path === 'ebook/paket/p02.pdf' && PDF_PAKET.p02.namaFile === 'SoalSKD-Paket-02.pdf');
cek('produk p05 = Bundel 2', PDF_PAKET.p05.produk === 'bundel-3to-2');
cek('hanya paket yang dimiliki', punyaPaket(['p03'], 'p03') && !punyaPaket(['p03'], 'p02') && !punyaPaket(['p02', 'p03', 'p04'], 'p05'));
cek('p01 milik tetap ditolak', !punyaPaket(['p01'], 'p01'));
cek('data rusak ditolak (paket)', !punyaPaket('p02', 'p02') && !punyaPaket(null, 'p02'));

console.log('Produk dan harga');
cek('harga bilangan bulat rupiah', Object.values(PRODUK).every((p) => Number.isInteger(p.harga) && p.harga > 0));
cek('harga perkenalan Rp9.900', PRODUK['bundel-3to'].harga === 9900 && PRODUK['bundel-3to-2'].harga === 9900);
cek('paketDariProduk gabung tanpa dobel', JSON.stringify(paketDariProduk(['bundel-3to', 'bundel-3to', 'x'])) === '["p02","p03","p04"]');

console.log('Verifikasi transaksi Mayar');
const pesanan = { orderId: 'ord_abc12345', mayarTransactionId: 'trx-1', mayarPaymentId: 'pay-1', amount: 9900 };
const trx = (x = {}) => ({
  id: 'trx-1', status: 'paid', amount: 9900, extraData: { orderId: 'ord_abc12345' },
  paymentLink: { id: 'pay-1', amount: 9900 }, customer: { email: 'Budi@Contoh.Test' }, ...x,
});
const v = (x) => nilaiTransaksi(pesanan, x);
cek('lunas + semua cocok → lunas, email dinormalkan', v(trx()).jenis === 'lunas' && v(trx()).emailPembayar === 'budi@contoh.test');
cek('status "PAID" huruf besar tetap lunas', v(trx({ status: 'PAID' })).jenis === 'lunas');
cek('extraData null (seperti contoh docs) tetap lunas', v(trx({ extraData: null })).jenis === 'lunas');
cek('tanpa paymentLink tetap lunas (id transaksi sudah mengikat)', v(trx({ paymentLink: undefined })).jenis === 'lunas');
cek('status Boolean true → tidak-diketahui (bukan lunas)', v(trx({ status: true })).jenis === 'tidak-diketahui');
cek('status Boolean false → tidak-diketahui', v(trx({ status: false })).jenis === 'tidak-diketahui');
cek('status unpaid → menunggu', v(trx({ status: 'unpaid' })).jenis === 'menunggu');
cek('status created → menunggu', v(trx({ status: 'created' })).jenis === 'menunggu');
cek('status expired → kedaluwarsa', v(trx({ status: 'expired' })).jenis === 'kedaluwarsa');
cek('status asing (refunded) → tidak-diketahui', v(trx({ status: 'refunded' })).jenis === 'tidak-diketahui');
cek('nominal kurang → tidak-cocok nominal', v(trx({ amount: 990 })).alasan === 'nominal');
cek('nominal lebih → tidak-cocok nominal', v(trx({ amount: 99000 })).alasan === 'nominal');
cek('nominal teks "9900" → tidak-cocok', v(trx({ amount: '9900' })).jenis === 'tidak-cocok');
cek('mata uang USD → tidak-cocok', v(trx({ currency: 'USD' })).alasan === 'mata-uang');
cek('mata uang IDR → lunas', v(trx({ currency: 'IDR' })).jenis === 'lunas');
cek('paymentLink lain (produk tidak sesuai) → tidak-cocok', v(trx({ paymentLink: { id: 'pay-lain' } })).alasan === 'produk');
cek('extraData.orderId lain → tidak-cocok', v(trx({ extraData: { orderId: 'ord_lain' } })).alasan === 'order-id');
cek('id transaksi lain (transaksi palsu) → tidak-cocok', v(trx({ id: 'trx-palsu' })).alasan === 'id-transaksi');
cek('respons kosong → tidak-diketahui', v(null).jenis === 'tidak-diketahui' && v('x').jenis === 'tidak-diketahui');
cek('belum lunas tidak pernah memeriksa nominal', v(trx({ status: 'unpaid', amount: 1 })).jenis === 'menunggu');

console.log('Jalur Payment Link (satu tautan per pesanan)');
const psTautan = { orderId: 'ord_abc12345', mayarTransactionId: '', mayarPaymentId: 'pl-1', amount: 9900, jalur: 'tautan' };
const tt = (x = {}) => ({ id: 'trx-9', status: 'paid', amount: 9900, extraData: null, paymentLink: { id: 'pl-1', amount: 9900 }, customer: { email: 'a@b.test' }, ...x });
const vt = (daftar) => nilaiTransaksiTautan(psTautan, daftar);
cek('tautan: lunas + paymentLink cocok → lunas dengan id transaksi', vt([tt()]).jenis === 'lunas' && vt([tt()]).transaksiId === 'trx-9');
cek('tautan: tanpa paymentLink → tidak-cocok (tidak ada pengikat lain)', nilaiTransaksi(psTautan, tt({ paymentLink: undefined })).alasan === 'produk');
cek('tautan: calon milik tautan lain diabaikan → menunggu, bukan gagal', vt([tt({ paymentLink: { id: 'pl-lain' } })]).jenis === 'menunggu');
cek('tautan: belum ada transaksi → menunggu', vt([]).jenis === 'menunggu');
cek('tautan: unpaid + lunas → lunas', vt([tt({ id: 'trx-a', status: 'unpaid' }), tt()]).jenis === 'lunas');
cek('tautan: dua transaksi lunas → lunas + ganda', vt([tt({ id: 'trx-a' }), tt({ id: 'trx-b' })]).ganda === true);
cek('tautan: transaksi sama dua kali → bukan ganda', vt([tt(), tt()]).ganda !== true);
cek('tautan: lunas nominal salah → tidak-cocok nominal', vt([tt({ amount: 100 })]).alasan === 'nominal');
cek('tautan: expired saja → kedaluwarsa', vt([tt({ status: 'expired' })]).jenis === 'kedaluwarsa');
cek('tautan: expired + unpaid → menunggu', vt([tt({ status: 'expired' }), tt({ id: 'x', status: 'unpaid' })]).jenis === 'menunggu');

console.log('Cadangan status permintaan bayar (transaksi 404)');
cek('permintaan unpaid → menunggu', nilaiPermintaanBayar({ status: 'unpaid' }).jenis === 'menunggu');
cek('permintaan expired/closed → kedaluwarsa', nilaiPermintaanBayar({ status: 'expired' }).jenis === 'kedaluwarsa' && nilaiPermintaanBayar({ status: 'closed' }).jenis === 'kedaluwarsa');
cek('permintaan "paid" tanpa detail transaksi → TIDAK lunas', nilaiPermintaanBayar({ status: 'paid' }).jenis === 'tidak-diketahui');
cek('permintaan rusak → tidak-diketahui', nilaiPermintaanBayar(null).jenis === 'tidak-diketahui');

console.log('Transisi status pesanan');
const lunas = { jenis: 'lunas', emailPembayar: null };
cek('menunggu + lunas → aktif + beri akses', JSON.stringify(statusBerikut('menunggu', lunas, false)) === '{"status":"aktif","berikanAkses":true}');
cek('kedaluwarsa + lunas (bayar terlambat) → aktif', statusBerikut('kedaluwarsa', lunas, true).status === 'aktif');
cek('aktif + lunas lagi → tetap aktif tanpa beri ulang', statusBerikut('aktif', lunas, false).berikanAkses === false);
cek('aktif + kedaluwarsa (webhook tidak berurutan) → tetap aktif', statusBerikut('aktif', { jenis: 'kedaluwarsa' }, true).status === 'aktif');
cek('dicabut + lunas → tetap dicabut', statusBerikut('dicabut', lunas, false).status === 'dicabut');
cek('gagal + lunas → tetap gagal (tinjau manual)', statusBerikut('gagal', lunas, false).status === 'gagal');
cek('menunggu + tidak-cocok → gagal', statusBerikut('menunggu', { jenis: 'tidak-cocok', alasan: 'nominal' }, false).status === 'gagal');
cek('menunggu + menunggu lewat waktu → kedaluwarsa', statusBerikut('menunggu', { jenis: 'menunggu' }, true).status === 'kedaluwarsa');
cek('menunggu + tidak-diketahui → tetap menunggu', statusBerikut('menunggu', { jenis: 'tidak-diketahui', alasan: 'x' }, true).status === 'menunggu');

console.log('Isi webhook');
cek('ref dari transactionId, id, productId', JSON.stringify(refDariWebhook({ transactionId: 't1', id: 't1', productId: 'p1' })) === '["t1","p1"]');
cek('ref berbahaya dibuang', refDariWebhook({ id: '../orders/x', productId: 'a/b', transactionId: 'x'.repeat(101) }).length === 0);
cek('data bukan objek → tanpa ref', refDariWebhook(null).length === 0 && refDariWebhook('x').length === 0);
cek('status webhook Boolean false → bukan-sukses', statusWebhook(false) === 'bukan-sukses');
cek('status webhook true / "SUCCESS" → sukses', statusWebhook(true) === 'sukses' && statusWebhook('success') === 'sukses');
cek('status webhook "PENDING" → bukan-sukses', statusWebhook('PENDING') === 'bukan-sukses');
cek('idAman', idAman(' abc_D-1 ') === 'abc_D-1' && idAman('a b') === null && idAman(5) === null);
cek('samarkanEmail', samarkanEmail('budi.santoso@gmail.com') === 'bu***@gmail.com' && samarkanEmail(null) === null);

console.log('\nBatas perangkat per akun');
{
  const P = require('./lib/perangkat.js');
  const id = (n) => `perangkat-uji-${String(n).padStart(4, '0')}`;
  const jam = 60 * 60 * 1000;
  let d = {};
  for (let i = 1; i <= P.MAKS_PERANGKAT; i++) {
    const r = P.daftarkan(d, id(i), `HP ${i}`, i * 1000);
    cek(`perangkat ${i} diterima`, r.ok && r.berubah);
    d = r.daftar;
  }
  cek('maksimal 3 perangkat', P.MAKS_PERANGKAT === 3 && Object.keys(d).length === 3);
  const penuh = P.daftarkan(d, id(9), 'Laptop', 5000);
  cek('perangkat ke-4 ditolak', !penuh.ok && Object.keys(penuh.daftar).length === 3);
  const lagi = P.daftarkan(d, id(2), 'HP 2', 6000);
  cek('perangkat lama tetap boleh, tanpa tulis ulang dalam satu jam', lagi.ok && !lagi.berubah);
  const segar = P.daftarkan(d, id(2), 'HP 2', 2000 + jam);
  cek('perangkat lama disegarkan setelah satu jam', segar.ok && segar.berubah && segar.daftar[id(2)].terakhirPada === 2000 + jam);
  const ganti = P.daftarkan(d, id(9), 'Laptop', 7000, P.refPerangkat(id(1)));
  cek('ganti: perangkat 1 keluar, perangkat baru masuk', ganti.ok && !ganti.daftar[id(1)] && ganti.daftar[id(9)] && Object.keys(ganti.daftar).length === 3);
  const gantiSalah = P.daftarkan(d, id(9), 'Laptop', 7000, 'ffffffffffffffff');
  cek('ref tak dikenal tidak membuka slot', !gantiSalah.ok);
  cek('terdaftar', P.terdaftar(d, id(1)) && !P.terdaftar(d, id(9)) && !P.terdaftar(d, '__proto__') && !P.terdaftar(null, id(1)));
  const lepas = P.lepaskan(d, { id: id(1) });
  cek('lepas id sendiri', Object.keys(lepas).length === 2 && !lepas[id(1)]);
  cek('lepas lewat ref', !P.lepaskan(d, { ref: P.refPerangkat(id(3)) })[id(3)]);
  const klien = P.untukKlien(d, id(2));
  cek('klien: tanpa id, perangkat ini di atas', klien[0].ini && klien.every((k) => !JSON.stringify(k).includes('perangkat-uji')));
  cek('id tidak sah ditolak', !P.idPerangkatSah('pendek') && !P.idPerangkatSah('a'.repeat(65)) && !P.idPerangkatSah('a b'.repeat(8)) && P.idPerangkatSah(id(1)));
  cek('nama dibersihkan', P.namaAman('<script>HP</script>') === 'scriptHP/script' && P.namaAman(5) === 'Perangkat' && P.namaAman('x'.repeat(99)).length === 60);
  cek('data rusak dibuang', Object.keys(P.bacaDaftar({ pendek: {}, [id(1)]: 'x', [id(2)]: { nama: 'A' } })).length === 1);
}

console.log(`\n${lulus} lulus, ${gagal.length} gagal`);
if (gagal.length) {
  console.log('Gagal:', gagal.join('; '));
  process.exit(1);
}
