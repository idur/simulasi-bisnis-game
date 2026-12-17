import { IND, START, NT, INIT, AMB, PROFILE, R, PH, phaseIndex, sim, total, score, cls, cleanDelta } from './shared.js';

/* ================= STATE ================= */
const app = document.getElementById('app');
const qs = new URLSearchParams(location.search);
let G = (qs.get('g') || lsGet('sim-g') || '').toUpperCase();
let ST = null, offset = 0, lastErr = '', pin = ssGet('sim-pin') || '';
let myTeam = +(location.hash.match(/tim-(\d)/) || [])[1] || +ssGet('sim-team') || 0;
const busy = {};            // status pekerjaan AI di panel fasilitator: key -> 'run' | 'ok' | 'err:...'
let settings = null;

function lsGet(k) { try { return localStorage.getItem(k) } catch (e) { return null } }
function lsSet(k, v) { try { localStorage.setItem(k, v) } catch (e) { } }
function ssGet(k) { try { return sessionStorage.getItem(k) } catch (e) { return null } }
function ssSet(k, v) { try { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v) } catch (e) { } }

async function api(path, body) {
  const res = await fetch('/api/' + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' });
  const d = await res.json().catch(() => ({ error: 'Jawaban server tidak terbaca' }));
  if (!res.ok) throw Object.assign(new Error(d.error || res.statusText), { status: res.status });
  return d;
}
async function poll() {
  if (!G) return;
  try { const d = await api('state?g=' + encodeURIComponent(G)); offset = d.now - Date.now(); ST = d; lastErr = ''; }
  catch (e) { lastErr = e.message; if (e.status === 404) ST = null; }
  render(); orchestrate();
}
setInterval(poll, 2000);

const game = () => (ST && ST.game) || { pi: 0, paused: true, left: 0, end: 0, names: {} };
const ph = () => PH[game().pi] || PH[0];
const team = t => (ST && ST.teams[t]) || { n: t, input: {}, ai: {} };
const tname = t => (game().names || {})[t] || ('Tim ' + t);
const now = () => Date.now() + offset;
function tleft() { const g = game(); return g.paused ? (g.left || 0) : Math.max(0, Math.round((g.end - now()) / 1000)); }
function evaluated() { let n = 0; for (let r = 1; r <= 3; r++) { if (game().pi >= phaseIndex(r, 'result') && allEv(r)) n = r; } return n; }
const allEv = r => Array.from({ length: NT }, (_, i) => team(i + 1)).every(tm => tm.ai['r' + r] && tm.ai['r' + r].ev);
const tAll = () => Array.from({ length: NT }, (_, i) => team(i + 1));
function board(upTo) { const T = tAll(); return T.map(tm => ({ t: tm.n, ...total(tm, upTo), prev: upTo > 0 ? total(tm, upTo - 1).sc : null })).sort((a, b) => b.sc - a.sc); }

/* ================= HELPERS ================= */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sgn = n => n > 0 ? `<span class="up">+${n}</span>` : n < 0 ? `<span class="dn">${n}</span>` : '<span class="mut">0</span>';
const effTxt = e => Object.keys(e).filter(k => e[k]).map(k => `${IND[k]} ${e[k] > 0 ? '+' : ''}${e[k]}`).join(', ') || 'tanpa dampak';
const net = d => Object.values(cleanDelta(d)).reduce((a, b) => a + b, 0);
function toast(m) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = m; document.body.append(d); setTimeout(() => d.remove(), 2800) }
const fmt = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
const timer = (big) => ph().m ? `<div class="timer ${tleft() < 60 ? 'low' : ''}" id="tmr"${big ? '' : ' style="font-size:44px"'}>${fmt(tleft())}</div>` : '';
function indBars(v, prev) { return Object.keys(IND).map(k => `<div class="ind"><span>${IND[k]}</span><div class="bar"><i style="width:${v[k]}%"></i></div><b>${v[k]}</b><span>${prev ? sgn(v[k] - prev[k]) : ''}</span></div>`).join('') }
function stepsBar() { const p = game().pi; return `<div class="steps">${PH.slice(1).map((x, i) => `<span class="${i + 1 === p ? 'on' : i + 1 < p ? 'past' : ''}">${esc(x.t)}</span>`).join('')}</div>` }
function profileBlock() { return `<table><tbody>${PROFILE.map(p => `<tr><td class="mut">${p[0]}</td><td><b>${p[1]}</b></td><td class="mut small">${p[2]}</td></tr>`).join('')}</tbody></table>` }
const srcPill = x => x && x.src === 'cadangan' ? '<span class="pill">skenario cadangan</span>' : x && x.src === 'ai' ? '<span class="pill">AI</span>' : '';
function chBlock(ch, r) {
  return `<p class="mut">Ronde ${r} · ${R[r].t} · ${R[r].per}</p><h2>${esc(ch.judul)}${srcPill(ch)}</h2><p>${esc(ch.situasi)}</p>
  <table><tbody>${(ch.data || []).map(d => `<tr><td class="mut">${esc(d[0])}</td><td><b>${esc(d[1])}</b></td></tr>`).join('')}</tbody></table>
  <p style="margin-top:12px"><b>${esc(ch.pertanyaan)}</b></p>${ch.petunjuk ? `<p class="small mut">Petunjuk: ${esc(ch.petunjuk)}</p>` : ''}`
}
function submitted(t, p) { const s = team(t).input; return p.s === 'plan' ? !!(s.plan && s.plan.target) : !!s['r' + p.r] }
function teamGrid(p) { return `<div class="teams">${tAll().map(tm => { const ok = submitted(tm.n, p); return `<div class="tm ${ok ? 'done' : ''}">${esc(tname(tm.n))}<br><span class="small">${ok ? 'Sudah kirim' : 'Belum'}</span></div>` }).join('')}</div>` }
function leaderTable(upTo, big) {
  const b = board(upTo); return `<div class="scroll"><table class="lead"><thead><tr><th>#</th><th>Tim</th>${big ? Object.keys(IND).map(k => `<th class="n">${IND[k]}</th>`).join('') : ''}<th class="n">Skor</th><th class="n">Δ</th><th>Kelas</th></tr></thead><tbody>${b.map((x, i) => { const c = cls(x.sc); return `<tr><td>${i + 1}</td><td>${esc(tname(x.t))}</td>${big ? Object.keys(IND).map(k => `<td class="n">${x.v[k]}</td>`).join('') : ''}<td class="n"><b>${x.sc}</b>${x.bonus ? ` <span class="small up">(+${x.bonus} rencana)</span>` : ''}</td><td class="n">${x.prev == null ? '' : sgn(Math.round((x.sc - x.prev) * 10) / 10)}</td><td><span class="cls ${c[0]}">${c[1]}</span></td></tr>` }).join('')}</tbody></table></div>`
}
function answerTxt(tm, r) { const a = tm.ai['r' + r] || {}, inp = tm.input['r' + r]; if (!inp) return 'Tidak memutuskan'; const o = ((a.ch || {}).opsi || []).find(x => x.k === inp.opsi); return [o ? `${o.k}. ${o.t}` : '', inp.strategi ? `Strategi sendiri: ${inp.strategi}` : ''].filter(Boolean).join(' + ') }
function compProfile(tm) { const s = { ba: [], po: [], psdm: [] }; for (let r = 1; r <= 3; r++) { const ev = tm.ai['r' + r] && tm.ai['r' + r].ev; if (ev && ev.rubrik) for (const k in s) s[k].push(ev.rubrik[k]) } const avg = a => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length * 10) / 10 : 0; return { ba: avg(s.ba), po: avg(s.po), psdm: avg(s.psdm) } }
const COMP = { ba: 'Business Acumen', po: 'Planning & Organizing', psdm: 'Problem Solving & Decision Making' };
const compBars = c => Object.keys(COMP).map(k => `<div class="comp"><span class="small">${COMP[k]}</span><div class="bar"><i style="width:${c[k] * 20}%"></i></div><b>${c[k] || '–'}</b></div>`).join('');
function hdr(title) { return `<header><b>Simulasi Bisnis Cabang</b><span class="chip">${esc(title)}</span>${G ? `<span class="small">Kode ${esc(G)}</span>` : ''}<span class="sp"></span><span class="small">${ST ? esc(ph().t) : ''}</span><a class="small" href="./${G ? '?g=' + G : ''}#">Menu</a></header>${lastErr ? `<div class="card" style="margin:0">${esc(lastErr)}</div>` : ''}` }

/* ================= HOME ================= */
function vHome() {
  return `<section class="hero"><p>Branch Management Development Program · Prototipe AI</p><h1>Simulasi Bisnis Cabang</h1><p style="max-width:62ch">Delapan tim mengelola cabang distribusi farmasi fiktif. Di setiap ronde, AI memberi tantangan yang berbeda untuk tiap tim, memprediksi dampak keputusan mereka, lalu menyiapkan bahan pembahasan.</p>
<div class="big"><div><b>105'</b>total durasi</div><div><b>3</b>ronde × 25 menit</div><div><b>8</b>tantangan berbeda per ronde</div><div><b>5</b>indikator kinerja</div></div></section>
<main><form id="codef" class="panel row"><label style="flex:1">Kode sesi<input type="text" name="g" value="${esc(G)}" placeholder="mis. K7XQ2" autocapitalize="characters" style="text-transform:uppercase"></label><button class="pri" type="submit">Masuk</button></form>
<div class="home">
<a href="?g=${esc(G)}#tim"><h2>Layar tim</h2><p class="mut">Untuk laptop/HP tiap tim: baca tantangan AI, kirim keputusan dan alasan, lihat prediksi hasil.</p></a>
<a href="?g=${esc(G)}#layar"><h2>Layar utama</h2><p class="mut">Untuk proyektor: kode sesi, timer, tantangan tiap tim, leaderboard dan rangkuman AI.</p></a>
<a href="?g=${esc(G)}#fasilitator"><h2>Panel fasilitator</h2><p class="mut">Buat sesi, atur tahap dan timer, jalankan AI, pilih model.</p></a>
</div><p class="small mut" style="margin-top:20px">Kasus disusun dari pola umum distribusi farmasi, bukan data internal klien. Formula skor masih untuk uji coba.</p></main>`
}
function bindHome() { const f = document.getElementById('codef'); f.onsubmit = e => { e.preventDefault(); setCode(new FormData(f).get('g')); } }
function setCode(c) { G = String(c || '').trim().toUpperCase(); lsSet('sim-g', G); const u = new URL(location.href); u.searchParams.set('g', G); history.replaceState(null, '', u); ST = null; poll(); force() }

/* ================= FACILITATOR ================= */
let fTeam = 1;
function vFacLogin() {
  return hdr('Fasilitator') + `<main><div class="panel" style="max-width:520px"><h2>Masuk sebagai fasilitator</h2><form id="pinf"><label>PIN fasilitator<input type="password" name="pin" autocomplete="current-password"></label>
<label style="margin-top:10px;display:block">Kode sesi (kosongkan untuk membuat sesi baru)<input type="text" name="g" value="${esc(G)}" style="text-transform:uppercase"></label>
<div class="row" style="margin-top:12px"><button class="pri" type="submit">Masuk</button></div><p class="small mut" id="msg"></p></form></div></main>`
}
function bindFacLogin() {
  const f = document.getElementById('pinf'); f.onsubmit = async e => {
    e.preventDefault(); const d = new FormData(f), m = document.getElementById('msg'); const p = String(d.get('pin')), g = String(d.get('g') || '').trim().toUpperCase();
    try {
      settings = await api('settings', { pin: p }); pin = p; ssSet('sim-pin', p);
      if (!g) { const r = await api('game', { pin, op: 'create' }); setCode(r.g); toast('Sesi baru dibuat: ' + r.g) } else setCode(g);
    } catch (err) { m.textContent = err.message }
  }
}
function vFac() {
  if (!pin) return vFacLogin();
  if (!ST) return hdr('Fasilitator') + `<main><div class="panel"><p>${lastErr ? esc(lastErr) : 'Memuat sesi…'}</p><button id="newg">Buat sesi baru</button> <button id="logout">Keluar</button></div></main>`;
  const g = game(), p = ph(), t = tleft(), up = evaluated(), r = p.r;
  let guide = '';
  if (p.s === 'lobby') guide = `<h3>Persiapan</h3><p>Tampilkan layar utama. Peserta membuka alamat situs ini, memasukkan kode <b>${esc(G)}</b>, memilih <b>Layar tim</b>, lalu memilih nomor tim.</p>`;
  else if (r === 0) guide = `<h3>${esc(p.t)}</h3><p>${p.s === 'read' ? 'Jelaskan profil cabang: laba tipis, kas terbatas, piutang tinggi. Tanyakan: "Apa 2 masalah terbesar cabang ini?"' : 'Tiap tim memilih 1 indikator fokus, tingkat ambisi, dan 3 dari 6 inisiatif. Rencana ini ikut dibaca AI saat menyusun tantangan.'}</p>`;
  else if (r <= 3) {
    const sm = ST.sum['r' + r];
    guide = `<h3>Ronde ${r}: ${R[r].t}</h3>` + (p.s === 'read' ? '<p>AI menyusun tantangan berbeda untuk tiap tim berdasarkan kondisi dan rencana mereka. Minta tim mencari akar masalah sebelum melihat opsi.</p>'
      : p.s === 'decide' ? '<p>Tim boleh memilih opsi atau menulis strategi sendiri. Dorong mereka menulis alasan dan mitigasi, karena AI menilai kualitas alasan.</p>'
        : p.s === 'result' ? '<p>AI menghitung dampak dan prediksi untuk tiap tim. Biarkan tim membaca prediksi dan umpan balik di layar masing-masing.</p>'
          : `<p><b>Alur 10 menit:</b> tim yang disorot menjelaskan alasan (4'), kaitkan ke konsep (4'), tutup dengan pelajaran kunci (2').</p>${sm ? summaryBlock(r, sm) : '<p class="mut">Rangkuman AI belum tersedia.</p>'}<p><b>Konsep</b></p><ul>${R[r].konsep.map(x => `<li>${x}</li>`).join('')}</ul>`)
  } else guide = `<h3>Debrief akhir</h3><ul><li>Umumkan peringkat dan kelas cabang.</li><li>Bahas profil kompetensi tim dari penilaian AI.</li><li>Tanyakan: keputusan mana yang paling menentukan hasil?</li><li>Minta tiap peserta menulis 3 rencana aksi di layar tim.</li></ul>`;
  const aiRound = r >= 1 && r <= 3 ? r : (p.s === 'plan' ? 1 : 0);
  return hdr('Fasilitator') + `<main>${stepsBar()}
<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr))">
<div class="panel"><p class="mut small">Tahap ${g.pi} dari ${PH.length - 1} · kode sesi <b>${esc(G)}</b></p><h2>${esc(p.t)}</h2>
<div class="timer ${t < 60 && p.m ? 'low' : ''}" id="tmr">${fmt(t)}</div>
<div class="row" style="margin-top:12px"><button id="prev" ${g.pi <= 0 ? 'disabled' : ''}>Kembali</button><button class="pri" id="next" ${g.pi >= PH.length - 1 ? 'disabled' : ''}>Lanjut: ${esc((PH[g.pi + 1] || {}).t || 'selesai')}</button></div>
<div class="row" style="margin-top:10px"><button id="tp">${g.paused ? 'Mulai timer' : 'Jeda timer'}</button><button id="t1">+1 menit</button><button id="t0">Reset timer</button></div></div>
<div class="panel">${guide}</div></div>
${aiRound ? aiPanel(aiRound, p) : ''}
${p.s === 'plan' || p.s === 'decide' ? `<div class="panel"><h3>Status kiriman</h3>${teamGrid(p)}</div>` : ''}
${up ? `<div class="panel"><h3>Leaderboard setelah ronde ${up}</h3>${leaderTable(up, true)}</div>` : ''}
${settingsPanel()}
<div class="panel"><h3>Nama tim & sesi</h3><div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))">${Array.from({ length: NT }, (_, i) => `<input type="text" data-nm="${i + 1}" value="${esc((g.names || {})[i + 1] || '')}" placeholder="Tim ${i + 1}" aria-label="Nama tim ${i + 1}">`).join('')}</div>
<div class="row" style="margin-top:12px"><button id="nsave">Simpan nama tim</button><button id="newg">Buat sesi baru</button><button id="logout">Keluar</button></div></div>
</main>`
}
function aiState(key, done, data) { const b = busy[key]; if (b === 'run') return ['run', '<span class="spin"></span> AI bekerja']; if (b && b.startsWith('err')) return ['err', 'Gagal']; if (done) return [data && data.src === 'cadangan' ? 'err' : 'ai', data && data.src === 'cadangan' ? 'Cadangan' : 'Siap']; return ['', 'Belum'] }
function aiPanel(r, p) {
  const ch = tAll().map(tm => { const a = tm.ai['r' + r] || {}; const [c1, l1] = aiState(`ch${r}-${tm.n}`, !!a.ch, a.ch); const [c2, l2] = aiState(`ev${r}-${tm.n}`, !!a.ev, a.ev); return `<div class="tm ${c2 || c1}"><span>${esc(tname(tm.n))}</span><br><span class="small">Tantangan: ${l1}</span><br><span class="small">Hasil: ${l2}</span>${a.ch ? `<br><span class="small mut">${esc(a.ch.judul)}</span>` : ''}</div>` }).join('');
  const sm = ST.sum['r' + r];
  return `<div class="panel"><h3>Mesin AI · ronde ${r}</h3><div class="teams">${ch}</div>
  <div class="row" style="margin-top:12px"><button data-run="ch" data-r="${r}">Buat tantangan</button><button data-run="chf" data-r="${r}">Buat ulang semua tantangan</button><button data-run="ev" data-r="${r}" ${PH[game().pi].s === 'result' || PH[game().pi].s === 'discuss' ? '' : 'disabled'}>Hitung hasil</button><button data-run="sum" data-r="${r}">${sm ? 'Rangkum ulang' : 'Rangkum untuk pembahasan'}</button></div>
  <p class="small mut" style="margin-top:8px">Berjalan otomatis: tantangan dibuat saat tahap "tantangan" dibuka (dan disiapkan lebih awal saat pembahasan ronde sebelumnya), hasil dihitung saat tahap "hasil" dibuka. Tombol di atas untuk mengulang bila ada yang gagal.</p>
  <details style="margin-top:8px"><summary>Input cadangan (jika tim tidak bisa memakai perangkat)</summary>${backupForm(r)}</details></div>`
}
function backupForm(r) { const a = team(fTeam).ai['r' + r] || {}, ch = a.ch; return `<div class="row" style="margin-top:10px"><label>Tim <select id="ft" style="width:auto">${tAll().map(tm => `<option value="${tm.n}" ${fTeam === tm.n ? 'selected' : ''}>${esc(tname(tm.n))}</option>`).join('')}</select></label></div>${ch ? `<p class="small" style="margin-top:8px"><b>${esc(ch.judul)}</b></p><label>Opsi<select id="fa"><option value="">–</option>${ch.opsi.map(o => `<option value="${o.k}">${o.k}. ${esc(o.t)}</option>`).join('')}</select></label><label>Alasan<textarea id="fw">(diinput fasilitator) </textarea></label><p class="small mut">Kiriman cadangan hanya bisa disimpan saat tahap keputusan dibuka.</p><button id="fsave">Simpan untuk ${esc(tname(fTeam))}</button>` : '<p class="small mut">Tantangan tim ini belum dibuat.</p>'}` }
function settingsPanel() {
  const s = settings; return `<details class="panel"><summary><b>Pengaturan AI</b> ${s ? `<span class="small mut">· model ${esc(s.model || 'belum diatur')}${s.mock ? ' (mode uji)' : ''}</span>` : ''}</summary>
  ${s ? `<p class="small mut" style="margin-top:10px">Alamat router: ${esc(s.base || 'belum diatur (AI_BASE_URL)')} · API key: ${s.hasKey ? 'tersimpan di server' : 'belum diatur (AI_API_KEY)'} · model default server: ${esc(s.envModel || '–')}</p>
  <div class="grid" style="margin-top:8px"><label>Model (kosongkan untuk memakai default server)<input type="text" id="smodel" value="${esc(s.model === s.envModel ? '' : s.model)}" placeholder="${esc(s.envModel || 'nama model di router')}"></label><label>Kreativitas (0–1,2)<input type="text" id="stemp" value="${esc(s.temp)}" inputmode="decimal"></label></div>
  <div class="row" style="margin-top:10px"><button id="ssave">Simpan</button><button id="stest">Tes koneksi AI</button><span class="small" id="smsg">${s.test ? (s.test.ok ? `<span class="up">Tersambung: ${esc(s.test.model)}</span>` : `<span class="dn">${esc(s.test.error)}</span>`) : ''}</span></div>` : '<p>Memuat…</p>'}</details>`
}
async function loadSettings(op, extra) { try { settings = await api('settings', { pin, op, ...extra }); force() } catch (e) { toast(e.message) } }
async function setGame(patch) { try { const d = await api('game', { pin, g: G, op: 'set', patch }); if (ST) ST.game = d.game; offset = d.now - Date.now(); force() } catch (e) { toast(e.message) } }
function goto(pi) { const p = PH[pi]; setGame({ pi, paused: !p.m, left: p.m * 60, end: now() + p.m * 60000 }) }
function bindFac() {
  const $ = id => document.getElementById(id);
  if (!pin) return bindFacLogin();
  $('logout') && ($('logout').onclick = () => { pin = ''; ssSet('sim-pin', null); force() });
  $('newg') && ($('newg').onclick = async e => { const b = e.target; if (!b.dataset.c) { b.dataset.c = 1; b.textContent = 'Klik lagi untuk membuat sesi baru'; return } try { const r = await api('game', { pin, op: 'create' }); setCode(r.g); toast('Sesi baru: ' + r.g) } catch (err) { toast(err.message) } });
  if (!ST) return;
  const g = game();
  $('next').onclick = () => goto(Math.min(PH.length - 1, g.pi + 1));
  $('prev').onclick = () => goto(Math.max(0, g.pi - 1));
  $('tp').onclick = () => { const l = tleft(); g.paused ? setGame({ paused: false, end: now() + l * 1000 }) : setGame({ paused: true, left: l }) };
  $('t1').onclick = () => { const l = tleft() + 60; setGame(g.paused ? { left: l } : { end: now() + l * 1000 }) };
  $('t0').onclick = () => { const m = ph().m * 60; setGame({ left: m, end: now() + m * 1000 }) };
  $('nsave').onclick = () => { const n = {}; document.querySelectorAll('[data-nm]').forEach(i => { if (i.value.trim()) n[i.dataset.nm] = i.value.trim() }); setGame({ names: n }); toast('Nama tim disimpan') };
  document.querySelectorAll('[data-run]').forEach(b => b.onclick = () => { const r = +b.dataset.r, k = b.dataset.run; if (k === 'ch' || k === 'chf') runChallenges(r, k === 'chf'); if (k === 'ev') runEval(r, true); if (k === 'sum') runSummary(r, true) });
  $('ft') && ($('ft').onchange = e => { fTeam = +e.target.value; force() });
  $('fsave') && ($('fsave').onclick = async () => { try { await api('team', { g: G, team: fTeam, kind: 'answer', data: { opsi: $('fa').value, alasan: $('fw').value } }); toast('Tersimpan'); poll() } catch (e) { toast(e.message) } });
  $('ssave') && ($('ssave').onclick = () => loadSettings('save', { model: $('smodel').value, temp: $('stemp').value }));
  $('stest') && ($('stest').onclick = () => { $('smsg').innerHTML = '<span class="spin"></span> menguji…'; loadSettings('test') });
}
/* ---- orkestrasi AI (berjalan di perangkat fasilitator) ---- */
async function pool(items, n, fn) { const q = [...items]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) await fn(q.shift()) })) }
async function job(key, body) { busy[key] = 'run'; force(); try { await api('ai', { pin, g: G, ...body }); busy[key] = 'ok' } catch (e) { busy[key] = 'err:' + e.message; toast(e.message) } await poll() }
async function runChallenges(r, force_) { await pool(tAll().filter(tm => force_ || !(tm.ai['r' + r] || {}).ch).map(tm => tm.n), 4, t => job(`ch${r}-${t}`, { task: 'challenge', r, team: t, force: force_ })) }
async function runEval(r, force_) { await pool(tAll().filter(tm => (tm.ai['r' + r] || {}).ch && (force_ || !tm.ai['r' + r].ev)).map(tm => tm.n), 4, t => job(`ev${r}-${t}`, { task: 'evaluate', r, team: t, force: force_ })); if (allEv(r)) await runSummary(r, force_) }
async function runSummary(r, force_) { if (!force_ && ST.sum['r' + r]) return; await job(`sum${r}`, { task: 'summary', r, force: force_ }) }
const started = {};
function orchestrate() {
  if (route() !== 'f' || !pin || !ST) return;
  const p = ph(), once = (k, f) => { if (started[G + k]) return; started[G + k] = 1; f() };
  if (p.r >= 1 && p.r <= 3 && (p.s === 'read' || p.s === 'decide')) once('ch' + p.r, () => runChallenges(p.r));
  if (p.r >= 1 && p.r <= 3 && (p.s === 'result' || p.s === 'discuss')) once('ev' + p.r, () => runEval(p.r));
  if (p.s === 'discuss' && p.r < 3) once('ch' + (p.r + 1), () => runChallenges(p.r + 1));
}

/* ================= PROJECTOR ================= */
function summaryBlock(r, sm) {
  return `${sm.pola ? `<p>${esc(sm.pola)}</p>` : ''}${(sm.sorotan || []).length ? `<p><b>Tim yang disorot</b></p><ul>${sm.sorotan.map(s => `<li><b>${esc(tname(s.tim))}</b>: ${esc(s.x)}</li>`).join('')}</ul>` : ''}
  ${(sm.pertanyaan || []).length ? `<p><b>Pertanyaan diskusi</b></p><ul>${sm.pertanyaan.map(q => `<li>${esc(q)}</li>`).join('')}</ul>` : ''}<div class="card"><b>Pelajaran kunci</b><p style="margin:.3em 0 0">${esc(sm.pelajaran_kunci || R[r].kunci)}</p></div>`
}
function vProj() {
  if (!G) return `<div class="proj">${hdr('Layar utama')}<main><h1>Masukkan kode sesi di Menu.</h1></main></div>`;
  if (!ST) return `<div class="proj">${hdr('Layar utama')}<main><p>${esc(lastErr || 'Memuat…')}</p></main></div>`;
  const p = ph(), r = p.r, up = evaluated(); let body = '';
  const tm = timer(true);
  if (p.s === 'lobby') body = `<div class="grid"><div><p class="mut">Kode sesi</p><div class="code">${esc(G)}</div><p style="font-size:22px;margin-top:16px">Buka <b>${esc(location.host)}</b> di laptop/HP tim, masukkan kode di atas, pilih <b>Layar tim</b>, lalu pilih nomor tim.</p></div><div class="panel"><h3>Tim yang sudah bergabung</h3><div class="teams">${tAll().map(t => `<div class="tm ${t.input.joined ? 'done' : ''}">${esc(tname(t.n))}</div>`).join('')}</div></div></div>`;
  else if (r === 0 && p.s === 'read') body = `<div class="grid"><div><p class="mut">Kondisi awal 2026</p><h1>Cabang tumbuh, tapi napasnya pendek</h1><p>Omzet naik tipis, laba hanya 1,5%, dan piutang menahan kas. Tugas kalian: menaikkan kelas cabang dari <b>C</b> dalam tiga periode 2027. Di setiap periode, AI akan memberi tim kalian tantangan yang berbeda.</p>${tm}</div><div class="panel">${profileBlock()}</div></div>`;
  else if (p.s === 'plan') body = `<div class="grid"><div><h1>Susun rencana bisnis 2027</h1><p>Pilih <b>1 indikator fokus</b> dengan tingkat ambisinya, lalu <b>3 dari 6 inisiatif</b>. AI membaca rencana ini saat menyusun tantangan dan menghitung dampak.</p>${tm}</div><div class="panel"><h3>Kiriman tim</h3>${teamGrid(p)}</div></div>`;
  else if (r <= 3 && (p.s === 'read' || p.s === 'decide')) body = `<p class="mut">Ronde ${r} · ${R[r].per}</p><h1>${R[r].t}: delapan tim, delapan tantangan</h1><div class="grid" style="grid-template-columns:minmax(0,1.6fr) minmax(0,1fr)"><div class="cards">${tAll().map(t => { const a = t.ai['r' + r] || {}; const ok = submitted(t.n, p); return `<div class="panel"><b>${esc(tname(t.n))}</b>${p.s === 'decide' ? ` <span class="pill">${ok ? 'sudah kirim' : 'belum'}</span>` : ''}<br>${a.ch ? `<span>${esc(a.ch.judul)}</span>` : '<span class="mut"><span class="spin"></span> AI menyusun tantangan…</span>'}</div>` }).join('')}</div><div>${tm}<p class="mut" style="margin-top:12px">${p.s === 'read' ? 'Baca tantangan di layar tim. Apa akar masalahnya?' : 'Pilih opsi atau tulis strategi sendiri, lengkap dengan alasan dan mitigasi.'}</p></div></div>`;
  else if (p.s === 'result') body = allEv(r) ? `<div class="grid" style="grid-template-columns:minmax(0,1.6fr) minmax(0,1fr)"><div class="panel"><h2>Hasil ronde ${r}: ${R[r].t}</h2>${leaderTable(r, true)}</div><div>${tm}<div class="panel" style="margin-top:12px"><h3>Kejutan yang terjadi</h3><ul>${tAll().map(t => { const k = (t.ai['r' + r].ev || {}).kejutan || {}; return k.t ? `<li><b>${esc(tname(t.n))}</b>: ${esc(k.t)}</li>` : '' }).join('')}</ul></div></div></div>` : `<h1><span class="spin"></span> AI sedang memprediksi hasil tiap tim…</h1>${tm}`;
  else if (p.s === 'discuss') { const sm = ST.sum['r' + r]; body = `<p class="mut">Pembahasan ronde ${r}</p><h1>${R[r].t}: apa yang membedakan hasil tiap tim?</h1><div class="grid" style="grid-template-columns:minmax(0,1.5fr) minmax(0,1fr)"><div class="panel"><div class="scroll"><table><thead><tr><th>Tim</th><th>Tantangan</th><th>Keputusan</th><th class="n">Dampak</th></tr></thead><tbody>${tAll().map(t => { const a = t.ai['r' + r] || {}; return `<tr><td><b>${esc(tname(t.n))}</b></td><td>${esc((a.ch || {}).judul || '')}</td><td class="small">${esc(answerTxt(t, r))}</td><td class="n">${a.ev ? sgn(net(a.ev.dampak)) : ''}</td></tr>` }).join('')}</tbody></table></div></div><div>${tm}${sm ? summaryBlock(r, sm) : '<p><span class="spin"></span> AI sedang merangkum…</p>'}</div></div>` }
  else { const b = board(3), w = b[0], c = cls(w.sc); body = `<p class="mut">Debrief akhir</p><h1>${esc(tname(w.t))} memimpin dengan skor ${w.sc} (kelas ${c[1]})</h1><div class="panel">${leaderTable(3, true)}</div><div class="grid"><div class="panel"><h3>Rata-rata kompetensi semua tim (penilaian AI, 1–5)</h3>${compBars(avgComp())}</div><div class="card"><b>Renungkan</b><br>Keputusan mana yang paling menentukan hasil tim kalian? Apa yang akan kamu terapkan di cabang minggu depan?</div></div>${tm}` }
  return `<div class="proj">${hdr('Layar utama')}<main>${stepsBar()}${body}</main></div>`
}
function avgComp() { const all = tAll().map(compProfile).filter(c => c.ba); const o = {}; for (const k of Object.keys(COMP)) o[k] = all.length ? Math.round(all.reduce((a, c) => a + c[k], 0) / all.length * 10) / 10 : 0; return o }

/* ================= TEAM ================= */
function vTeam() {
  if (!G) return hdr('Layar tim') + `<main><div class="panel"><h2>Masukkan kode sesi</h2><form id="codef" class="row"><input type="text" name="g" style="flex:1;text-transform:uppercase" placeholder="Kode dari fasilitator"><button class="pri">Masuk</button></form></div></main>`;
  if (!ST) return hdr('Layar tim') + `<main><p>${esc(lastErr || 'Memuat…')}</p><p><a href="./#">Ganti kode</a></p></main>`;
  if (!myTeam) return hdr('Layar tim') + `<main><h1>Pilih tim kamu</h1><div class="teams">${tAll().map(t => `<button data-pick="${t.n}" style="min-height:64px">${esc(tname(t.n))}</button>`).join('')}</div></main>`;
  const p = ph(), me = team(myTeam), s = me.input, r = p.r, a = me.ai['r' + r] || {}, tm = timer();
  let body = '';
  if (p.s === 'lobby') body = `<h1>Halo, ${esc(tname(myTeam))}</h1><p>Tunggu fasilitator memulai simulasi. Layar ini akan berganti sendiri.</p><p class="small"><a href="#tim" data-unpick="1">Ganti tim</a></p>`;
  else if (r === 0 && p.s === 'read') body = `<h2>Profil cabang 2026</h2>${tm}<div class="panel">${profileBlock()}</div><div class="panel"><h3>Indikator awal</h3>${indBars(START)}<p class="small mut">Kelas awal: C. Skor = Laba 25% + Kas 20% + Layanan 20% + CDOB 20% + Semangat tim 15%, ditambah bonus bila target rencana tercapai.</p></div>`;
  else if (p.s === 'plan') {
    const pl = s.plan || { ini: [] }; body = `<h2>Rencana bisnis 2027</h2>${tm}<form id="planf"><div class="panel"><h3>1. Indikator fokus</h3>${Object.keys(IND).map(k => `<label class="opt"><input type="radio" name="tg" value="${k}" ${pl.target === k ? 'checked' : ''}>${IND[k]} <small>Saat ini ${START[k]}</small></label>`).join('')}
 <h3 style="margin-top:14px">2. Tingkat ambisi di akhir tahun</h3>${AMB.map(x => `<label class="opt"><input type="radio" name="am" value="${x.v}" ${pl.amb == x.v ? 'checked' : ''}>${x.t} <small>Bonus +${x.b} bila tercapai</small></label>`).join('')}</div>
 <div class="panel"><h3>3. Pilih tepat 3 inisiatif</h3>${INIT.map(i => `<label class="opt"><input type="checkbox" name="ini" value="${i.k}" ${(pl.ini || []).includes(i.k) ? 'checked' : ''}>${i.t}<small>${i.d} Dampak awal: ${effTxt(i.e)}.</small></label>`).join('')}</div>
 <button class="pri" type="submit">${pl.target ? 'Perbarui rencana' : 'Kirim rencana'}</button> <span id="msg" class="small mut">${pl.target ? 'Rencana sudah terkirim. Masih bisa diubah sampai fasilitator menutup tahap ini.' : ''}</span></form>`
  }
  else if (r <= 3 && (p.s === 'read' || p.s === 'decide')) {
    if (!a.ch) body = `${tm}<div class="panel"><h2><span class="spin"></span> AI sedang menyusun tantangan untuk tim kalian…</h2><p class="mut">Tantangan disesuaikan dengan kondisi angka dan rencana tim kalian.</p></div>`;
    else if (p.s === 'read') body = `${tm}<div class="panel">${chBlock(a.ch, r)}</div><p class="mut">Diskusikan akar masalahnya dulu. Pilihan keputusan muncul saat fasilitator membuka tahap keputusan.</p>`;
    else { const d = s['r' + r] || {}; body = `${tm}<details class="panel"><summary><b>Baca ulang tantangan</b></summary>${chBlock(a.ch, r)}</details><form id="decf"><div class="panel"><h3>${esc(a.ch.pertanyaan)}</h3>${a.ch.opsi.map(o => `<label class="opt"><input type="radio" name="opsi" value="${o.k}" ${d.opsi === o.k ? 'checked' : ''}><b>${o.k}.</b> ${esc(o.t)}<small>${esc(o.d)}</small></label>`).join('')}
 <label class="opt"><input type="radio" name="opsi" value="" ${d.strategi && !d.opsi ? 'checked' : ''}><b>Strategi kami sendiri</b><small>Tulis di kotak di bawah. Boleh juga menggabungkan opsi di atas dengan langkah tambahan.</small></label>
 <h3 style="margin-top:14px">Strategi sendiri atau langkah tambahan (opsional)</h3><textarea name="strategi" maxlength="500" placeholder="Apa yang kalian lakukan, siapa yang mengerjakan, kapan?">${esc(d.strategi || '')}</textarea>
 <h3 style="margin-top:14px">Alasan dan mitigasi risiko (wajib)</h3><textarea name="alasan" maxlength="600" placeholder="Apa akar masalahnya? Data mana yang kalian pakai? Risiko apa yang kalian antisipasi?">${esc(d.alasan || '')}</textarea>
 <p class="small mut">AI menilai kualitas alasan: akar masalah, trade-off, dan mitigasi yang konkret.</p></div>
 <button class="pri" type="submit">${s['r' + r] ? 'Perbarui keputusan' : 'Kirim keputusan'}</button> <span id="msg" class="small mut">${s['r' + r] ? 'Keputusan sudah terkirim. Masih bisa diubah sampai fasilitator menutup tahap ini.' : ''}</span></form>` }
  }
  else if (p.s === 'result' || p.s === 'discuss') {
    const ev = a.ev;
    if (!ev) body = `${tm}<div class="panel"><h2><span class="spin"></span> AI sedang memprediksi hasil keputusan kalian…</h2></div>`;
    else {
      const x = total(me, r), rank = allEv(r) ? board(r).findIndex(b => b.t === myTeam) + 1 : 0, cl = cls(x.sc), log = x.logs[r] || [];
      body = `<h2>Hasil ronde ${r}: ${esc(a.ch.judul)}${srcPill(ev)}</h2>${tm}<div class="grid"><div class="panel"><p>Skor <b style="font-size:28px">${x.sc}</b>${rank ? ` · peringkat ${rank} dari ${NT}` : ''} · kelas <span class="cls ${cl[0]}">${cl[1]}</span></p>${indBars(x.hist[r], x.hist[r - 1])}</div>
  <div class="panel"><h3>Prediksi 4 bulan ke depan</h3><p>${esc(ev.prediksi)}</p>${(ev.alasan_dampak || []).length ? `<ul class="small">${ev.alasan_dampak.map(z => `<li><b>${IND[z.ind]}</b>: ${esc(z.x)}</li>`).join('')}</ul>` : ''}
  <table class="small"><tbody>${log.map(l => `<tr><td>${esc(l.label)}</td><td>${Object.keys(l.e).filter(k => l.e[k]).map(k => `${IND[k]} ${sgn(l.e[k])}`).join(', ')}</td></tr>`).join('')}</tbody></table></div></div>
  ${ev.kejutan && ev.kejutan.t ? `<div class="card"><b>Kejutan: ${esc(ev.kejutan.t)}</b><p style="margin:.3em 0 0">${esc(ev.kejutan.x)}</p></div>` : ''}
  <div class="grid"><div class="panel"><h3>Umpan balik AI</h3>${ev.umpan.kuat ? `<p><b>Yang kuat:</b> ${esc(ev.umpan.kuat)}</p>` : ''}${ev.umpan.risiko ? `<p><b>Risiko yang terlewat:</b> ${esc(ev.umpan.risiko)}</p>` : ''}<p><b>Refleksi:</b> ${esc(ev.umpan.refleksi)}</p></div><div class="panel"><h3>Kualitas keputusan (1–5)</h3>${compBars(ev.rubrik)}</div></div>
  ${p.s === 'discuss' ? `<div class="card"><b>Pelajaran kunci</b><p style="margin:.3em 0 0">${esc((ST.sum['r' + r] || {}).pelajaran_kunci || R[r].kunci)}</p></div>` : ''}`
    }
  }
  else {
    const x = total(me, 3), cl = cls(x.sc), pl = x.plan || {}, A = AMB.find(z => z.v == pl.amb);
    body = `<h1>${esc(tname(myTeam))}: kelas <span class="cls ${cl[0]}">${cl[1]}</span></h1><div class="grid"><div class="panel"><p>Skor akhir <b style="font-size:28px">${x.sc}</b> (peringkat ${board(3).findIndex(b => b.t === myTeam) + 1})</p>${indBars(x.v, START)}<p class="small mut">Perubahan dibandingkan kondisi awal 2026.</p>
  <h3 style="margin-top:14px">Pencapaian rencana</h3>${pl.target ? `<p>Fokus <b>${IND[pl.target]}</b>, target ≥ ${A.v}. Hasil akhir: <b>${x.v[pl.target]}</b>. ${x.bonus ? `<span class="up">Tercapai, bonus +${x.bonus}</span>` : '<span class="dn">Belum tercapai</span>'}</p>` : '<p>Tim tidak mengirim rencana.</p>'}</div>
  <div class="panel"><h3>Profil kompetensi tim (penilaian AI)</h3>${compBars(compProfile(me))}
  <h3 style="margin-top:14px">Rencana aksi individu</h3><p class="small mut">Tulis 3 tindakan yang akan kamu terapkan di cabang. Tersimpan di perangkat ini saja.</p>${[1, 2, 3].map(i => `<input type="text" data-ra="${i}" placeholder="Tindakan ${i}" style="margin:4px 0" aria-label="Tindakan ${i}">`).join('')}<button id="copy" style="margin-top:8px">Salin rencana aksi</button></div></div>`
  }
  return hdr(tname(myTeam)) + `<main>${body}</main>`
}
function bindTeam() {
  const cf = document.getElementById('codef'); cf && (cf.onsubmit = e => { e.preventDefault(); setCode(new FormData(cf).get('g')) });
  document.querySelectorAll('[data-pick]').forEach(b => b.onclick = async () => { myTeam = +b.dataset.pick; ssSet('sim-team', myTeam); history.replaceState(null, '', location.search + '#tim-' + myTeam); force(); try { await api('team', { g: G, team: myTeam, kind: 'join' }); poll() } catch (e) { toast(e.message) } });
  const u = document.querySelector('[data-unpick]'); u && (u.onclick = e => { e.preventDefault(); myTeam = 0; ssSet('sim-team', null); history.replaceState(null, '', location.search + '#tim'); force() });
  const send = async (kind, data, msg) => { const m = document.getElementById('msg'); m.innerHTML = '<span class="spin"></span> mengirim…'; try { await api('team', { g: G, team: myTeam, kind, data }); toast(msg); m.textContent = ''; await poll(); force() } catch (e) { m.textContent = e.message } };
  const pf = document.getElementById('planf'); pf && (pf.onsubmit = e => {
    e.preventDefault(); const f = new FormData(pf), ini = f.getAll('ini'), m = document.getElementById('msg');
    if (!f.get('tg') || !f.get('am')) { m.textContent = 'Pilih indikator fokus dan tingkat ambisi.'; return } if (ini.length !== 3) { m.textContent = `Pilih tepat 3 inisiatif (sekarang ${ini.length}).`; return }
    send('plan', { target: f.get('tg'), amb: +f.get('am'), ini }, 'Rencana terkirim')
  });
  const df = document.getElementById('decf'); df && (df.onsubmit = e => {
    e.preventDefault(); const f = new FormData(df), m = document.getElementById('msg'), d = { opsi: f.get('opsi') || '', strategi: String(f.get('strategi') || ''), alasan: String(f.get('alasan') || '') };
    if (!d.opsi && !d.strategi.trim()) { m.textContent = 'Pilih opsi atau tulis strategi kalian.'; return } if (d.alasan.trim().length < 20) { m.textContent = 'Tulis alasan dan mitigasi (minimal 20 karakter).'; return }
    send('answer', d, 'Keputusan terkirim')
  });
  const ras = document.querySelectorAll('[data-ra]'); ras.forEach(i => { i.value = lsGet('sim-ra' + i.dataset.ra) || ''; i.oninput = () => lsSet('sim-ra' + i.dataset.ra, i.value) });
  const cp = document.getElementById('copy'); cp && (cp.onclick = () => { const txt = [...ras].map((i, n) => `${n + 1}. ${i.value}`).join('\n'); navigator.clipboard.writeText(txt).then(() => toast('Tersalin'), () => toast('Tidak bisa menyalin di sini')) });
}

/* ================= ROUTER ================= */
let lastSig = '', lastView = '', lastPi = -1;
function route() { const h = location.hash.slice(1); return h === 'fasilitator' ? 'f' : h === 'layar' ? 'p' : h.startsWith('tim') ? 't' : 'h' }
function sig(v) { return [v, G, myTeam, pin ? 1 : 0, JSON.stringify(ST && { g: { ...ST.game, end: 0, left: 0 }, t: ST.teams, s: ST.sum }), ST && ST.game.paused, lastErr, JSON.stringify(busy), JSON.stringify(settings), fTeam].join('|') }
function render() {
  const v = route(), s = sig(v), ae = document.activeElement;
  if (s === lastSig) return tick();
  const typing = ae && (ae.tagName === 'TEXTAREA' || (ae.tagName === 'INPUT' && ae.type !== 'radio' && ae.type !== 'checkbox'));
  if (typing && v === lastView && ST && ST.game.pi === lastPi && lastSig) return tick();
  lastSig = s; lastPi = ST ? ST.game.pi : -1; const y = scrollY;
  app.innerHTML = v === 'f' ? vFac() : v === 'p' ? vProj() : v === 't' ? vTeam() : vHome();
  if (v === 'f') bindFac(); if (v === 't') bindTeam(); if (v === 'h') bindHome();
  if (lastView === v) scrollTo(0, y); lastView = v;
}
function force() { lastSig = ''; render() }
function tick() { const e = document.getElementById('tmr'); if (e) { const t = tleft(); e.textContent = fmt(t); e.classList.toggle('low', t < 60 && ph().m > 0) } }
window.addEventListener('hashchange', () => { const m = location.hash.match(/tim-(\d)/); if (m) myTeam = +m[1]; force(); scrollTo(0, 0); if (route() === 'f' && pin && !settings) loadSettings() });
setInterval(tick, 500);
if (route() === 'f' && pin) loadSettings();
render(); poll();
