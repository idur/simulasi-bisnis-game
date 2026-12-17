import { getStore } from '@netlify/blobs';
import { NT, PH, R, IND, sim, phaseIndex, cleanDelta } from '../../public/shared.js';
import { makeChallenge, evaluate, summarize, aiConfig, setOverride, ping } from '../lib/ai.mjs';

// ---------- penyimpanan ----------
const mem = globalThis.__simMem || (globalThis.__simMem = new Map());
const store = () => process.env.LOCAL_STORE
  ? { get: async k => mem.has(k) ? structuredClone(mem.get(k)) : null, setJSON: async (k, v) => { mem.set(k, structuredClone(v)); } }
  : getStore({ name: 'simulasi', consistency: 'strong' });
const get = (s, k) => process.env.LOCAL_STORE ? s.get(k) : s.get(k, { type: 'json' });

const PIN = () => process.env.FASILITATOR_PIN || 'bmdp2027';
const json = (d, status = 200) => Response.json(d, { status, headers: { 'cache-control': 'no-store' } });
const bad = (m, status = 400) => json({ error: m }, status);
const codeOk = g => typeof g === 'string' && /^[A-Z0-9]{4,8}$/.test(g);

async function loadAll(s, g) {
  const keys = [`${g}/game`, `${g}/sum`];
  for (let t = 1; t <= NT; t++) keys.push(`${g}/t${t}/in`, `${g}/t${t}/ai`);
  const vals = await Promise.all(keys.map(k => get(s, k)));
  const game = vals[0]; if (!game) return null;
  const teams = {};
  for (let t = 1; t <= NT; t++) teams[t] = { n: t, input: vals[2 * t] || {}, ai: vals[2 * t + 1] || {} };
  return { game, sum: vals[1] || {}, teams };
}

// ---------- cadangan bila AI gagal ----------
const fallbackChallenge = r => ({ ...structuredClone(R[r].cadangan), opsi: R[r].cadangan.opsi.map(({ k, t, d }) => ({ k, t, d })), petunjuk: 'Cari akar masalahnya sebelum memilih opsi.', src: 'cadangan' });
function fallbackEval(ch, inp) {
  const o = ch.src === 'cadangan' && inp && (R[ch.r || 0]?.cadangan.opsi || []).find(x => x.k === inp.opsi);
  const reason = ((inp && inp.alasan) || '').trim().length;
  const dampak = o ? { ...o.e } : inp && (inp.opsi || inp.strategi) ? (reason >= 40 ? { L: 1, K: 2, S: 1, C: 0, T: 1 } : { L: 0, K: 0, S: 0, C: 0, T: -1 }) : { L: -2, K: -2, S: -2, C: 0, T: -4 };
  return { prediksi: 'Hasil dihitung dengan aturan cadangan karena AI tidak tersedia saat ini.', dampak, alasan_dampak: [], kejutan: { t: '', x: '' }, umpan: { kuat: '', risiko: '', refleksi: 'Apa akar masalah yang kalian tangani, dan apa trade-off-nya?' }, rubrik: { ba: 3, po: 3, psdm: reason >= 40 ? 3 : 2 }, src: 'cadangan' };
}

// ---------- handler ----------
export default async (req) => {
  const url = new URL(req.url), path = url.pathname.replace(/^\/api\/?/, ''), s = store();
  try {
    if (req.method === 'GET' && path === 'state') {
      const g = (url.searchParams.get('g') || '').toUpperCase();
      if (!codeOk(g)) return bad('Kode sesi tidak valid');
      const all = await loadAll(s, g);
      return all ? json({ ...all, now: Date.now() }) : bad('Sesi tidak ditemukan', 404);
    }
    if (req.method !== 'POST') return bad('Metode tidak didukung', 405);
    const body = await req.json().catch(() => ({}));
    const g = String(body.g || '').toUpperCase();

    if (path === 'game') {
      if (body.pin !== PIN()) return bad('PIN fasilitator salah', 403);
      if (body.op === 'create') {
        let code = codeOk(g) ? g : Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');
        if (await get(s, `${code}/game`) && !body.overwrite) return bad('Kode sesi sudah dipakai', 409);
        await s.setJSON(`${code}/game`, { pi: 0, end: 0, left: 0, paused: true, names: {}, created: Date.now() });
        await s.setJSON(`${code}/sum`, {});
        for (let t = 1; t <= NT; t++) { await s.setJSON(`${code}/t${t}/in`, {}); await s.setJSON(`${code}/t${t}/ai`, {}); }
        return json({ g: code });
      }
      if (!codeOk(g)) return bad('Kode sesi tidak valid');
      const game = await get(s, `${g}/game`); if (!game) return bad('Sesi tidak ditemukan', 404);
      const p = body.patch || {}, next = { ...game };
      for (const k of ['pi', 'end', 'left']) if (k in p) next[k] = Math.max(0, Number(p[k]) || 0);
      if ('paused' in p) next.paused = !!p.paused;
      if (p.names && typeof p.names === 'object') { next.names = {}; for (let t = 1; t <= NT; t++) if (p.names[t]) next.names[t] = String(p.names[t]).slice(0, 24); }
      next.pi = Math.min(next.pi, PH.length - 1);
      await s.setJSON(`${g}/game`, next);
      return json({ game: next, now: Date.now() });
    }

    if (path === 'team') {
      if (!codeOk(g)) return bad('Kode sesi tidak valid');
      const t = Number(body.team); if (!(t >= 1 && t <= NT)) return bad('Nomor tim tidak valid');
      const game = await get(s, `${g}/game`); if (!game) return bad('Sesi tidak ditemukan', 404);
      const ph = PH[game.pi], key = `${g}/t${t}/in`, inp = (await get(s, key)) || {};
      const d = body.data || {};
      if (body.kind === 'join') inp.joined = Date.now();
      else if (body.kind === 'plan') {
        if (ph.s !== 'plan') return bad('Tahap rencana sudah ditutup', 409);
        const ini = Array.isArray(d.ini) ? d.ini.filter(x => /^I[1-6]$/.test(x)).slice(0, 3) : [];
        if (!IND[d.target] || ![60, 65, 70].includes(Number(d.amb)) || ini.length !== 3) return bad('Rencana belum lengkap');
        inp.plan = { target: d.target, amb: Number(d.amb), ini };
      } else if (body.kind === 'answer') {
        if (ph.s !== 'decide') return bad('Tahap keputusan sudah ditutup', 409);
        const opsi = ['A', 'B', 'C'].includes(d.opsi) ? d.opsi : '';
        const strategi = String(d.strategi || '').trim().slice(0, 500), alasan = String(d.alasan || '').trim().slice(0, 600);
        if (!opsi && !strategi) return bad('Pilih opsi atau tulis strategi kalian');
        if (alasan.length < 20) return bad('Tulis alasan dan langkah mitigasi (minimal 20 karakter)');
        inp['r' + ph.r] = { opsi, strategi, alasan, at: Date.now() };
      } else return bad('Jenis kiriman tidak dikenal');
      await s.setJSON(key, inp);
      return json({ ok: true, input: inp });
    }

    if (path === 'settings') {
      if (body.pin !== PIN()) return bad('PIN fasilitator salah', 403);
      const cur = (await get(s, 'settings')) || {};
      if (body.op === 'save') {
        const nx = { model: String(body.model || '').trim().slice(0, 120), temp: Math.max(0, Math.min(1.2, Number(body.temp ?? 0.7))) };
        await s.setJSON('settings', nx); Object.assign(cur, nx);
      }
      const c = aiConfig(cur);
      const out = { model: c.model, envModel: process.env.AI_MODEL || '', base: c.base ? c.base.replace(/^(https?:\/\/[^/]+).*/, '$1') : '', hasKey: !!c.key, temp: c.temp, mock: !!process.env.AI_MOCK };
      if (body.op === 'test') { setOverride(cur); try { const j = await ping(); out.test = { ok: true, model: j._model }; } catch (e) { out.test = { ok: false, error: String(e.message || e).slice(0, 300) }; } }
      return json(out);
    }

    if (path === 'ai') {
      if (body.pin !== PIN()) return bad('PIN fasilitator salah', 403);
      setOverride((await get(s, 'settings')) || {});
      if (!codeOk(g)) return bad('Kode sesi tidak valid');
      const r = Number(body.r); if (!(r >= 1 && r <= 3)) return bad('Ronde tidak valid');
      const all = await loadAll(s, g); if (!all) return bad('Sesi tidak ditemukan', 404);

      if (body.task === 'summary') {
        const sum = all.sum;
        if (sum['r' + r] && !body.force) return json({ ok: true, sum: sum['r' + r] });
        const rows = Object.values(all.teams).filter(tm => tm.ai['r' + r]?.ev).map(tm => {
          const a = tm.ai['r' + r], inp = tm.input['r' + r] || {}, o = (a.ch.opsi || []).find(x => x.k === inp.opsi);
          const dl = cleanDelta(a.ev.dampak);
          return { n: tm.n, judul: a.ch.judul, jawab: [o ? `opsi ${o.k}: ${o.t}` : '', inp.strategi, inp.alasan ? 'alasan: ' + inp.alasan : ''].filter(Boolean).join('; ') || 'tidak memutuskan', dampak: Object.keys(dl).map(k => `${k}${dl[k] >= 0 ? '+' : ''}${dl[k]}`).join(' '), prediksi: a.ev.prediksi };
        });
        if (!rows.length) return bad('Belum ada hasil untuk dirangkum', 409);
        let out; try { out = await summarize(r, rows); } catch (e) { out = null; }
        out = out || { pola: '', sorotan: [], pelajaran_kunci: R[r].kunci, pertanyaan: [], src: 'cadangan' };
        sum['r' + r] = out; await s.setJSON(`${g}/sum`, sum);
        return json({ ok: true, sum: out });
      }

      const t = Number(body.team); if (!(t >= 1 && t <= NT)) return bad('Nomor tim tidak valid');
      const team = all.teams[t], aiKey = `${g}/t${t}/ai`, ai = team.ai, slot = ai['r' + r] || {};
      const before = sim(team, r - 1).v;

      if (body.task === 'challenge') {
        if (slot.ch && !body.force) return json({ ok: true, ch: slot.ch });
        let ch = null, err = '';
        try { ch = await makeChallenge(team, r, before); if (ch && ch.opsi.length < 3) ch = null; } catch (e) { err = String(e.message || e); }
        ch = ch || { ...fallbackChallenge(r), r, err };
        ai['r' + r] = { ch }; await s.setJSON(aiKey, ai);
        return json({ ok: true, ch });
      }
      if (body.task === 'evaluate') {
        if (!slot.ch) return bad('Tantangan belum dibuat', 409);
        if (slot.ev && !body.force) return json({ ok: true, ev: slot.ev });
        const inp = team.input['r' + r];
        let ev = null, err = '';
        if (inp && slot.ch.src === 'ai') { try { ev = await evaluate(team, r, before); } catch (e) { err = String(e.message || e); } }
        ev = ev || { ...fallbackEval({ ...slot.ch, r }, inp), err };
        ev.dampak = cleanDelta(ev.dampak);
        slot.ev = ev; ai['r' + r] = slot; await s.setJSON(aiKey, ai);
        return json({ ok: true, ev });
      }
      return bad('Tugas AI tidak dikenal');
    }
    return bad('Alamat tidak dikenal', 404);
  } catch (e) {
    return bad('Kesalahan server: ' + (e.message || e), 500);
  }
};

export const config = { path: '/api/*' };
