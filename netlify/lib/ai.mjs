import { IND, R, PROFILE, INIT, AMB, START } from '../../public/shared.js';

// Penyedia AI apa pun yang kompatibel dengan format OpenAI (/chat/completions), mis. router AI milik sendiri.
// Diatur lewat environment variable di server: AI_BASE_URL, AI_API_KEY, AI_MODEL.
// Model juga bisa diganti dari panel fasilitator (disimpan di server, menimpa AI_MODEL).
export const aiConfig = (over = {}) => ({
  base: String(over.base || process.env.AI_BASE_URL || '').replace(/\/+$/, ''),
  model: over.model || process.env.AI_MODEL || '',
  key: process.env.AI_API_KEY || '',
  temp: over.temp ?? 0.7
});
let OVER = {};
export const setOverride = o => { OVER = o || {}; };

const SYSTEM = `Kamu adalah mesin simulasi bisnis untuk pelatihan Kepala Cabang di perusahaan distribusi farmasi (PBF) di Indonesia.
Peserta adalah Kepala Cabang dan calon penerusnya. Simulasi melatih 3 kompetensi: Business Acumen (membaca angka dan dampak bisnis), Planning & Organizing (target, prioritas, alokasi sumber daya), dan Problem Solving & Decision Making (akar masalah, opsi, trade-off, risiko).
Cabangnya fiktif. Jangan menyebut nama perusahaan, RS, atau orang nyata. Gunakan Bahasa Indonesia yang lugas dan konkret, dengan angka rupiah yang masuk akal untuk cabang beromzet sekitar Rp61 miliar per tahun.
Jawab HANYA dengan satu objek JSON valid, tanpa teks lain dan tanpa markdown.`;

const profileTxt = () => PROFILE.map(p => `- ${p[0]}: ${p[1]} (${p[2]})`).join('\n');
const indTxt = v => Object.keys(IND).map(k => `${IND[k]} ${v[k]}`).join(', ');
const planTxt = plan => {
  if (!plan || !plan.target) return 'Tim tidak mengirim rencana.';
  const A = AMB.find(a => a.v == plan.amb);
  return `Fokus: ${IND[plan.target]} ${A ? A.t : ''}. Inisiatif: ${(plan.ini || []).map(k => (INIT.find(i => i.k === k) || {}).t).join('; ')}.`;
};
function historyTxt(team, r) {
  const out = [];
  for (let i = 1; i < r; i++) {
    const a = team.ai?.['r' + i], inp = team.input?.['r' + i];
    if (!a?.ch) continue;
    out.push(`Ronde ${i} (${R[i].t}): tantangan "${a.ch.judul}". Keputusan: ${answerTxt(a.ch, inp)}. Hasil: ${a.ev?.prediksi || '-'}`);
  }
  return out.join('\n') || 'Belum ada.';
}
function answerTxt(ch, inp) {
  if (!inp) return 'tidak memutuskan';
  const o = (ch.opsi || []).find(x => x.k === inp.opsi);
  return [o ? `opsi ${o.k} (${o.t})` : '', inp.strategi ? `strategi sendiri: ${inp.strategi}` : '', inp.alasan ? `alasan & mitigasi: ${inp.alasan}` : ''].filter(Boolean).join('; ') || 'tidak memutuskan';
}

async function callJSON(prompt, maxTokens = 1400) {
  if (process.env.AI_MOCK) return mock(prompt);
  const c = aiConfig(OVER);
  if (!c.base || !c.key || !c.model) throw new Error('AI belum dikonfigurasi (AI_BASE_URL, AI_API_KEY, AI_MODEL)');
  let lastErr;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 50000);
      const res = await fetch(c.base + '/chat/completions', {
        method: 'POST', signal: ctl.signal,
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + c.key },
        body: JSON.stringify({ model: c.model, max_tokens: maxTokens, temperature: c.temp, messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: prompt }] })
      }).finally(() => clearTimeout(timer));
      if (!res.ok) throw new Error(`AI ${res.status}: ${(await res.text()).slice(0, 200)}`);
      const data = await res.json();
      const text = data.choices?.[0]?.message?.content || '';
      const m = text.match(/\{[\s\S]*\}/);
      if (!m) throw new Error('Jawaban AI bukan JSON');
      const json = JSON.parse(m[0]);
      json._model = data.model || c.model;
      return json;
    } catch (e) { lastErr = e; if (/AI 4\d\d/.test(e.message) && !/AI 429/.test(e.message)) break; }
  }
  throw lastErr;
}

export async function ping() {
  const j = await callJSON('Balas dengan JSON {"ok":true,"pesan":"siap"}', 50);
  return j;
}

const str = (x, n) => String(x ?? '').slice(0, n);

export async function makeChallenge(team, r, v) {
  const th = R[r], angle = th.sudut[(team.n - 1) % th.sudut.length];
  const weakest = Object.keys(IND).sort((a, b) => v[a] - v[b])[0];
  const prompt = `Buat tantangan ronde ${r} untuk Tim ${team.n}.

Tema ronde: ${th.t} (${th.per}). Fokus: ${th.fokus}.
Sudut tantangan khusus untuk tim ini (berbeda untuk tiap tim): ${angle}.
Contoh tingkat kesulitan (jangan disalin): ${th.cadangan.situasi}

Profil awal cabang 2026:
${profileTxt()}
Indikator tim saat ini (skala 0–100, awal ${indTxt(START)}): ${indTxt(v)}. Indikator terlemah: ${IND[weakest]}.
Rencana tim: ${planTxt(team.input?.plan)}
Riwayat keputusan tim:
${historyTxt(team, r)}

Aturan:
- Situasi 80–130 kata, konkret, ada tekanan waktu dan kepentingan yang bertabrakan, dan nyambung dengan kondisi tim di atas.
- 4 data kunci berupa angka yang relevan untuk dianalisis.
- 3 opsi yang masing-masing punya trade-off jelas. Tidak ada opsi yang jelas sempurna. Minimal satu opsi menggoda tetapi berisiko${r === 3 ? ' (misalnya melanggar CDOB atau membahayakan pasien)' : ''}.
- Tingkat kesulitan setara dengan tim lain.

Format JSON:
{"judul":"maks 8 kata","situasi":"...","data":[["label","nilai"],["label","nilai"],["label","nilai"],["label","nilai"]],"pertanyaan":"satu kalimat","opsi":[{"k":"A","t":"maks 14 kata","d":"maks 18 kata, sebut trade-off"},{"k":"B","t":"...","d":"..."},{"k":"C","t":"...","d":"..."}],"petunjuk":"satu kalimat tentang apa yang perlu dipertimbangkan, tanpa memberi jawaban"}`;
  const j = await callJSON(prompt, 1200);
  if (!j) return null;
  return {
    judul: str(j.judul, 80), situasi: str(j.situasi, 1200), pertanyaan: str(j.pertanyaan, 240), petunjuk: str(j.petunjuk, 240),
    data: (Array.isArray(j.data) ? j.data : []).slice(0, 5).map(d => [str(d[0], 60), str(d[1], 60)]),
    opsi: (Array.isArray(j.opsi) ? j.opsi : []).slice(0, 3).map((o, i) => ({ k: 'ABC'[i], t: str(o.t, 140), d: str(o.d, 200) })),
    src: 'ai', model: j._model
  };
}

export async function evaluate(team, r, v) {
  const ch = team.ai['r' + r].ch, inp = team.input?.['r' + r];
  const prompt = `Hitung dampak keputusan Tim ${team.n} pada ronde ${r} (${R[r].t}, ${R[r].per}).

Tantangan: ${ch.judul}. ${ch.situasi}
Data: ${(ch.data || []).map(d => d.join(': ')).join('; ')}
Pertanyaan: ${ch.pertanyaan}
Opsi yang tersedia: ${(ch.opsi || []).map(o => `${o.k}. ${o.t} (${o.d})`).join(' | ')}

Keputusan tim: ${answerTxt(ch, inp)}
Indikator tim sebelum keputusan: ${indTxt(v)}
Rencana tim: ${planTxt(team.input?.plan)}
Riwayat:
${historyTxt(team, r)}

Rubrik dampak (bilangan bulat per indikator untuk 4 bulan ke depan):
- Laba L, Kas K, Layanan S, Semangat tim T: antara -10 dan +10. Kepatuhan CDOB C: antara -25 dan +12.
- Keputusan unggul (akar masalah tepat, trade-off dikelola, ada mitigasi konkret): total dampak sekitar +8 sampai +15.
- Keputusan wajar tapi kurang mitigasi: total 0 sampai +7.
- Keputusan lemah, alasan kosong/umum, atau tidak memutuskan: total -10 sampai 0.
- Melanggar CDOB atau membahayakan pasien: C antara -15 dan -25, meski laba naik.
- Selalu ada trade-off: jangan semua indikator naik. Beri +1 sampai +3 bila inisiatif tim mendukung keputusan.
- Masukkan satu kejadian tak terduga yang masuk akal dalam 4 bulan berikutnya (bisa baik atau buruk), dan sudah ikut dihitung dalam dampak.
- Nilai kompetensi 1–5: ba = membaca angka dan dampak bisnis, po = prioritas dan alokasi sumber daya, psdm = akar masalah, opsi, dan risiko.

Format JSON:
{"prediksi":"60–100 kata: apa yang terjadi di cabang 4 bulan ke depan akibat keputusan ini","dampak":{"L":0,"K":0,"S":0,"C":0,"T":0},"alasan_dampak":[{"ind":"K","x":"maks 15 kata"}],"kejutan":{"t":"maks 8 kata","x":"maks 35 kata"},"umpan_balik":{"kuat":"maks 30 kata","risiko":"risiko yang terlewat, maks 30 kata","refleksi":"satu pertanyaan refleksi"},"rubrik":{"ba":3,"po":3,"psdm":3}}`;
  const j = await callJSON(prompt, 1300);
  if (!j) return null;
  const rb = j.rubrik || {}, ub = j.umpan_balik || {}, kj = j.kejutan || {};
  const r15 = x => Math.max(1, Math.min(5, Math.round(Number(x) || 3)));
  return {
    prediksi: str(j.prediksi, 900), dampak: j.dampak || {},
    alasan_dampak: (Array.isArray(j.alasan_dampak) ? j.alasan_dampak : []).slice(0, 5).map(a => ({ ind: IND[a.ind] ? a.ind : 'L', x: str(a.x, 140) })),
    kejutan: { t: str(kj.t, 80), x: str(kj.x, 300) },
    umpan: { kuat: str(ub.kuat, 260), risiko: str(ub.risiko, 260), refleksi: str(ub.refleksi, 200) },
    rubrik: { ba: r15(rb.ba), po: r15(rb.po), psdm: r15(rb.psdm) }, src: 'ai', model: j._model
  };
}

export async function summarize(r, rows) {
  const prompt = `Susun bahan pembahasan fasilitator untuk ronde ${r} (${R[r].t}). Setiap tim mendapat tantangan berbeda dengan tema yang sama.

${rows.map(x => `Tim ${x.n}: tantangan "${x.judul}". Keputusan: ${x.jawab}. Dampak: ${x.dampak}. Prediksi: ${x.prediksi}`).join('\n')}

Konsep ronde ini: ${R[r].konsep.join('; ')}.

Format JSON:
{"pola":"60–90 kata: pola keputusan yang muncul di semua tim, apa yang membedakan hasil baik dan buruk","sorotan":[{"tim":1,"x":"maks 30 kata, mengapa keputusan tim ini layak dibahas"}],"pelajaran_kunci":"satu kalimat yang mudah diingat","pertanyaan":["pertanyaan diskusi 1","2","3"]}
Pilih 2–3 tim untuk sorotan: setidaknya satu contoh yang baik dan satu yang bisa dipelajari dari kesalahannya.`;
  const j = await callJSON(prompt, 1000);
  if (!j) return null;
  return {
    pola: str(j.pola, 900), pelajaran_kunci: str(j.pelajaran_kunci, 300),
    sorotan: (Array.isArray(j.sorotan) ? j.sorotan : []).slice(0, 3).map(s => ({ tim: Math.max(1, Math.min(8, Number(s.tim) || 1)), x: str(s.x, 260) })),
    pertanyaan: (Array.isArray(j.pertanyaan) ? j.pertanyaan : []).slice(0, 3).map(q => str(q, 240)), src: 'ai', model: j._model
  };
}

// Jawaban palsu untuk uji lokal tanpa AI (AI_MOCK=1).
function mock(p) {
  const n = Number((p.match(/Tim (\d)/) || [])[1] || 1);
  if (p.startsWith('Buat tantangan')) return { judul: `Tantangan uji tim ${n}`, situasi: 'Situasi uji: pelanggan besar menunda pembayaran sementara dana belanja menipis. '.repeat(3), data: [['Piutang', 'Rp3 M'], ['DSO', '90 hari'], ['Dana belanja', 'Rp1,2 M'], ['Porsi omzet', '10%']], pertanyaan: 'Apa keputusan kalian?', opsi: [{ t: 'Opsi aman', d: 'kas aman, layanan turun' }, { t: 'Opsi tengah', d: 'seimbang' }, { t: 'Opsi berisiko', d: 'laba naik, risiko besar' }], petunjuk: 'Lihat akar masalahnya.', _model: 'mock' };
  if (p.startsWith('Hitung dampak')) { const good = /alasan & mitigasi: .{25,}/.test(p); return { prediksi: good ? 'Kas membaik bertahap dan pelanggan tetap loyal.' : 'Masalah berlanjut karena tidak ada mitigasi.', dampak: good ? { L: 3, K: 6, S: 2, C: 1, T: 1 } : { L: -2, K: -3, S: -1, C: 0, T: -2 }, alasan_dampak: [{ ind: 'K', x: 'penagihan lebih disiplin' }], kejutan: { t: 'Prinsipal memberi tambahan tempo', x: 'Prinsipal memberi tambahan tempo 15 hari.' }, umpan_balik: { kuat: 'Alasan berbasis data.', risiko: 'Belum memikirkan dampak ke tim.', refleksi: 'Apa indikator awal yang kalian pantau?' }, rubrik: { ba: good ? 4 : 2, po: 3, psdm: good ? 4 : 2 }, _model: 'mock' }; }
  return { pola: 'Sebagian tim fokus kas, sebagian fokus layanan.', sorotan: [{ tim: 1, x: 'Mitigasi konkret.' }, { tim: 2, x: 'Tidak ada alasan.' }], pelajaran_kunci: 'Data dulu, baru keputusan.', pertanyaan: ['Apa akar masalahnya?', 'Apa trade-off-nya?', 'Apa yang akan kalian ubah?'], _model: 'mock' };
}
