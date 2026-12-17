// Data dan aturan skor yang dipakai bersama oleh browser dan server.
export const IND = { L: 'Laba', K: 'Kas', S: 'Layanan', C: 'Kepatuhan CDOB', T: 'Semangat tim' };
export const W = { L: .25, K: .2, S: .2, C: .2, T: .15 };
export const START = { L: 45, K: 40, S: 55, C: 60, T: 55 };
export const NT = 8;

export const INIT = [
  { k: 'I1', t: 'Digitalisasi penagihan', d: 'e-invoice, pengingat otomatis, dashboard aging piutang.', e: { L: -1, K: 4 } },
  { k: 'I2', t: 'Retensi & coaching salesman', d: 'Coaching rutin, jalur karier, insentif berbasis kinerja.', e: { L: -1, T: 5 } },
  { k: 'I3', t: 'Segmentasi pelanggan & margin', d: 'Prioritaskan segmen bermargin, rapikan diskon.', e: { L: 4 } },
  { k: 'I4', t: 'Penguatan SOP & pelatihan CDOB', d: 'Refresh SOP, simulasi deviasi suhu, audit internal.', e: { L: -1, C: 5 } },
  { k: 'I5', t: 'Optimasi stok & rute armada', d: 'Review stok lambat laku, rute pengiriman lebih efisien.', e: { K: 3, S: 2 } },
  { k: 'I6', t: 'Program key account', d: 'PIC khusus RS dan apotek besar, review bulanan.', e: { L: -1, S: 5 } }
];
export const AMB = [{ v: 60, b: 3, t: 'Realistis (≥ 60)' }, { v: 65, b: 6, t: 'Menantang (≥ 65)' }, { v: 70, b: 9, t: 'Ambisius (≥ 70)' }];

export const PROFILE = [
  ['Omzet 2026', 'Rp61 M', 'tumbuh 4%, di bawah target 7%'],
  ['Laba bersih', 'Rp0,9 M', 'margin 1,5%, tipis'],
  ['Piutang', 'Rp14,2 M', 'DSO 85 hari, target 60'],
  ['Stok', 'Rp9,6 M', 'Rp2 M lambat laku > 6 bulan'],
  ['Tim', '6 salesman, 9 staf gudang', 'beban rute tidak merata'],
  ['Pelanggan', 'RS 38%, apotek 47%, PBF/lainnya 15%', '3 RS besar = 26% omzet']
];

// Tema tiap ronde. "sudut" memberi variasi tantangan AI antar tim; "cadangan" dipakai bila AI tidak tersedia.
export const R = {
  1: {
    t: 'Kas & Piutang', per: 'Januari–April 2027',
    fokus: 'arus kas, piutang, kebijakan kredit, penagihan, dana belanja stok',
    sudut: ['RS swasta besar telat bayar berbulan-bulan namun terus order', 'jaringan apotek minta tambahan tempo pembayaran', 'pembayaran RS pemerintah tertunda karena proses klaim', 'dana belanja stok dipotong kantor pusat', 'calon pelanggan besar baru minta plafon kredit tinggi', 'diskon akhir periode menggerus margin', 'banyak piutang kecil apotek macet', 'prinsipal memperketat termin pembayaran ke cabang'],
    cadangan: {
      judul: 'RS Medika Utama menunggak', situasi: 'RS Medika Utama, pelanggan terbesar (12% omzet), sudah 120 hari belum membayar tagihan Rp4,8 M, tetapi terus mengirim PO baru. Dana belanja bulan depan hanya cukup untuk 70% kebutuhan stok. Tim sales khawatir kehilangan RS bila pengiriman dihentikan, sementara admin keuangan mengingatkan aging piutang sudah disorot kantor pusat.',
      data: [['Piutang RS', 'Rp4,8 M, umur 120 hari'], ['Histori bayar', '75–90 hari'], ['PO menunggu kirim', 'Rp1,1 M'], ['DSO cabang', '85 hari (target 60)']],
      pertanyaan: 'Apa yang kalian lakukan terhadap RS Medika Utama?',
      opsi: [
        { k: 'A', t: 'Tagih tegas dan hentikan pengiriman sampai ada pembayaran', d: 'Melindungi kas, berisiko merusak hubungan.', e: { L: -4, K: 10, S: -8 } },
        { k: 'B', t: 'Negosiasi cicilan 3 bulan dengan jaminan, kirim terbatas', d: 'Kas masuk bertahap, obat kritis tetap dikirim.', e: { L: 2, K: 8, S: 3 } },
        { k: 'C', t: 'Tetap kirim normal, eskalasi ke direksi RS', d: 'Menjaga penjualan, kas makin tertekan.', e: { L: 3, K: -10, S: 6 } }]
    },
    kunci: 'Penjualan yang tidak tertagih hanya memindahkan kas cabang ke pelanggan. Keputusan kredit yang baik dimulai dari data: aging, histori bayar, dan porsi omzet.',
    konsep: ['Siklus kas (cash conversion cycle) dan DSO', 'Trade-off pertumbuhan omzet vs kesehatan kas', 'Analisis akar masalah sebelum memilih solusi']
  },
  2: {
    t: 'Tenaga Penjualan', per: 'Mei–Agustus 2027',
    fokus: 'kapasitas tim penjualan, alokasi rute dan outlet, model layanan, kepemimpinan tim',
    sudut: ['dua salesman resign bersamaan ke kompetitor', 'salesman senior burnout dan kinerjanya turun', 'kompetitor masuk wilayah dengan diskon agresif', 'target semester dinaikkan kantor pusat tanpa tambahan orang', 'konflik pembagian outlet antar salesman', 'outlet kecil menuntut kunjungan lebih sering', 'salesman baru belum produktif setelah 3 bulan', 'rencana pindah ke order digital ditolak sebagian tim'],
    cadangan: {
      judul: 'Dua salesman mengundurkan diri', situasi: 'Dua dari enam salesman mengundurkan diri bersamaan dan pindah ke kompetitor. Mereka memegang 35% outlet, sebagian besar apotek kecil dan menengah. Empat salesman yang tersisa sudah bekerja penuh dan mulai mengeluh soal beban rute. Kantor pusat meminta target semester tetap tercapai.',
      data: [['Outlet tanpa salesman', '142 outlet (35%)'], ['Omzet outlet tersebut', 'Rp1,6 M per bulan'], ['Waktu rekrut', '3–5 minggu'], ['Lembur saat ini', '8 jam/minggu']],
      pertanyaan: 'Bagaimana kalian mengisi kekosongan ini?',
      opsi: [
        { k: 'A', t: 'Rekrut cepat 2 salesman baru lewat agensi', d: 'Kapasitas pulih, ada biaya dan masa adaptasi.', e: { L: -3, S: 1, T: 6 } },
        { k: 'B', t: 'Redistribusi rute ke 4 salesman + insentif lembur', d: 'Hemat biaya, beban tim naik tajam.', e: { L: 2, S: -4, T: -8 } },
        { k: 'C', t: 'Outlet kecil dilayani via telesales/order digital', d: 'Salesman fokus akun besar; butuh sistem yang siap.', e: { L: 3, K: 1, S: 2, T: -2 } }]
    },
    kunci: 'Kapasitas tim adalah batasan nyata dari setiap rencana. Saat sumber daya berkurang, pemimpin memilih prioritas lalu mengomunikasikannya agar tim tetap bergerak.',
    konsep: ['Alokasi sumber daya berdasarkan segmen dan nilai pelanggan', 'Kapasitas vs beban kerja dalam perencanaan', 'Kepemimpinan saat krisis: komunikasi dan keterlibatan tim']
  },
  3: {
    t: 'Operasional & CDOB', per: 'September–Desember 2027',
    fokus: 'operasional gudang dan distribusi, kepatuhan CDOB (Cara Distribusi Obat yang Baik), rantai dingin, stok, armada',
    sudut: ['AC ruang dingin mati dan suhu batch vaksin/insulin keluar batas', 'stok mendekati kedaluwarsa dalam jumlah besar', 'armada rusak saat permintaan RS memuncak', 'ditemukan selisih stok saat stock opname', 'permintaan kirim obat keras ke pelanggan tanpa izin lengkap', 'data logger suhu tidak terpasang di satu kendaraan', 'gudang penuh oleh stok lambat laku', 'keluhan RS soal produk rusak dalam pengiriman'],
    cadangan: {
      judul: 'Suhu ruang dingin keluar batas', situasi: 'AC ruang dingin mati 6 jam pada malam hari. Data logger mencatat suhu naik ke 11°C (batas 2–8°C) untuk batch insulin dan vaksin senilai Rp350 juta. Besok pagi ada jadwal kirim batch tersebut ke 3 RS. Di saat yang sama stok lambat laku Rp2 M menahan dana belanja.',
      data: [['Nilai batch terdampak', 'Rp350 jt'], ['Durasi di luar batas', '6 jam, puncak 11°C'], ['Pesanan RS besok', '3 RS'], ['Stok lambat laku', 'Rp2 M']],
      pertanyaan: 'Apa yang kalian lakukan terhadap batch terdampak?',
      opsi: [
        { k: 'A', t: 'Karantina batch, lapor QA dan prinsipal, investigasi', d: 'Patuh penuh; pengiriman ke RS tertunda.', e: { L: -3, C: 14, S: -2 } },
        { k: 'B', t: 'Karantina dan ajukan retur/penggantian ke prinsipal', d: 'Patuh sambil menegosiasikan beban kerugian.', e: { L: -1, K: 3, C: 10, S: -1 } },
        { k: 'C', t: 'Tetap kirim, suhu "hanya sebentar" di luar batas', d: 'Tepat waktu, risiko kepatuhan dan keselamatan pasien.', e: { L: 3, S: 3, C: -25 } }]
    },
    kunci: 'Kepatuhan CDOB adalah syarat izin dan keselamatan pasien, bukan opsi. Tidak ada laba yang sepadan dengan produk tidak layak sampai ke pasien.',
    konsep: ['Manajemen risiko: dampak x kemungkinan', 'Prinsip CDOB: rantai dingin dan penanganan deviasi', 'Keputusan etis di bawah tekanan target']
  }
};

export const PH = [{ r: 0, s: 'lobby', t: 'Persiapan', m: 0 }, { r: 0, s: 'read', t: 'Briefing: profil cabang', m: 5 }, { r: 0, s: 'plan', t: 'Rencana bisnis 2027', m: 10 }];
for (let r = 1; r <= 3; r++) PH.push({ r, s: 'read', t: `R${r}: tantangan`, m: 3 }, { r, s: 'decide', t: `R${r}: keputusan`, m: 10 }, { r, s: 'result', t: `R${r}: hasil`, m: 2 }, { r, s: 'discuss', t: `R${r}: pembahasan`, m: 10 });
PH.push({ r: 4, s: 'debrief', t: 'Debrief akhir', m: 15 });

export const phaseIndex = (r, s) => PH.findIndex(x => x.r === r && x.s === s);
export const clamp = v => Math.max(0, Math.min(100, Math.round(v)));
// Batas dampak per indikator per ronde dari AI.
export const LIM = { L: [-10, 10], K: [-12, 12], S: [-10, 10], C: [-25, 14], T: [-10, 10] };
export function cleanDelta(d) {
  const o = {};
  for (const k of Object.keys(IND)) { const n = Math.round(Number(d && d[k]) || 0); o[k] = Math.max(LIM[k][0], Math.min(LIM[k][1], n)); }
  return o;
}
// Pertumbuhan dasar tiap periode bila tim dan layanan sehat.
export const routine = v => ({ L: 3 + (v.T >= 60 ? 2 : 0) + (v.S >= 60 ? 2 : 0), S: 1 });

// Hitung perjalanan indikator satu tim sampai ronde upTo (hanya ronde yang sudah dievaluasi).
export function sim(team, upTo) {
  const inp = team.input || {}, ai = team.ai || {}, plan = inp.plan || {}, ini = plan.ini || [];
  const v = { ...START }, hist = [{ ...v }], logs = {};
  for (let r = 1; r <= upTo; r++) {
    const log = logs[r] = [], add = (e, label) => { for (const k in e) v[k] += e[k] || 0; if (Object.values(e).some(Boolean)) log.push({ label, e }); };
    if (r === 1) for (const k of ini) { const I = INIT.find(x => x.k === k); if (I) add(I.e, 'Inisiatif: ' + I.t); }
    const ev = ai['r' + r] && ai['r' + r].ev;
    if (ev) add(cleanDelta(ev.dampak), 'Dampak keputusan (dihitung AI)');
    else add({ L: -2, K: -2, S: -2, T: -4 }, 'Belum ada hasil evaluasi');
    const op = routine(v); add(op, 'Operasi rutin periode ini');
    for (const k in v) v[k] = clamp(v[k]);
    hist.push({ ...v });
  }
  return { hist, logs, plan, v };
}
export const score = v => Math.round(Object.keys(W).reduce((a, k) => a + W[k] * v[k], 0) * 10) / 10;
export function planBonus(plan, v) { if (!plan || !plan.target || !plan.amb) return 0; const A = AMB.find(x => x.v == plan.amb); return A && v[plan.target] >= A.v ? A.b : 0; }
export function total(team, upTo) { const s = sim(team, upTo); const base = score(s.v); const bonus = upTo === 3 ? planBonus(s.plan, s.v) : 0; return { ...s, base, bonus, sc: Math.round((base + bonus) * 10) / 10 }; }
export const cls = s => s >= 74 ? ['U', 'Utama'] : s >= 64 ? ['A', 'A'] : s >= 54 ? ['B', 'B'] : ['C', 'C'];
