# Simulasi Bisnis Cabang (AI)

Simulasi bisnis cabang distribusi farmasi untuk Branch Management Development Program (BMDP) 2027. Mesin simulasinya adalah AI: setiap ronde AI memberi tantangan berbeda untuk tiap tim, memprediksi dan menghitung dampak keputusan, lalu merangkum bahan pembahasan untuk fasilitator.

## Alur sesi (±105 menit)

| Tahap | Menit | Yang terjadi |
|---|---|---|
| Briefing profil cabang | 5 | Kondisi awal 2026: laba tipis, kas terbatas, piutang tinggi |
| Rencana bisnis 2027 | 10 | Tim memilih indikator fokus, tingkat ambisi, dan 3 dari 6 inisiatif |
| Ronde 1–3 × 25 | 75 | Tantangan AI (3') → keputusan (10') → hasil AI (2') → pembahasan (10') |
| Debrief akhir | 15 | Leaderboard, kelas cabang, profil kompetensi, rencana aksi |

Tema ronde: Kas & Piutang, Tenaga Penjualan, Operasional & CDOB. Setiap tim mendapat sudut tantangan berbeda dalam tema yang sama, disesuaikan dengan angka dan rencana tim.

## Peran AI

1. **Tantangan**: situasi, 4 data kunci, pertanyaan, 3 opsi dengan trade-off, dan petunjuk.
2. **Keputusan tim**: memilih opsi dan/atau menulis strategi sendiri, plus alasan dan mitigasi (wajib).
3. **Prediksi dan kalkulasi**: narasi 4 bulan ke depan, kejadian tak terduga, dampak ke 5 indikator, umpan balik, dan nilai 1–5 untuk Business Acumen, Planning & Organizing, serta Problem Solving & Decision Making.
4. **Pembahasan**: pola keputusan semua tim, 2–3 tim yang disorot, pertanyaan diskusi, dan pelajaran kunci.

Agar adil, dampak dari AI dibatasi server (Laba/Layanan/Tim ±10, Kas ±12, Kepatuhan CDOB −25 s.d. +12). Skor dihitung dengan rumus tetap: Laba 25%, Kas 20%, Layanan 20%, CDOB 20%, Semangat tim 15%, ditambah bonus bila target rencana tercapai. Kelas: C < 54, B 54–63, A 64–73, Utama ≥ 74.

Bila AI gagal atau belum diatur, permainan tetap berjalan memakai skenario cadangan.

## Layar

- `/#tim` – layar tim (HP/laptop), masuk dengan kode sesi lalu pilih nomor tim
- `/#layar` – layar utama untuk proyektor
- `/#fasilitator` – panel fasilitator (PIN), membuat sesi, mengatur tahap dan timer, menjalankan AI, memilih model

## Deploy ke Netlify

1. Di Netlify: **Add new project → Import an existing project → GitHub →** pilih repo ini. Pengaturan build sudah ada di `netlify.toml`.
2. Di **Project configuration → Environment variables**, isi:

| Variabel | Isi |
|---|---|
| `AI_BASE_URL` | Alamat API router yang kompatibel OpenAI, sampai sebelum `/chat/completions` (mis. `https://router.example.com/v1`) |
| `AI_API_KEY` | API key router (hanya di server, tidak pernah dikirim ke browser) |
| `AI_MODEL` | Nama model default di router |
| `FASILITATOR_PIN` | PIN panel fasilitator (default `bmdp2027`, sebaiknya diganti) |

3. Deploy, buka `/#fasilitator`, masukkan PIN, lalu di **Pengaturan AI** klik **Tes koneksi AI**. Model bisa diganti dari panel ini tanpa deploy ulang.

Data sesi disimpan di Netlify Blobs. Setiap panggilan AI berjalan sebagai satu permintaan terpisah (maks. 50 detik), dan panel fasilitator menjalankan 4 panggilan bersamaan.

## Menjalankan lokal

```
npm install
npm run dev        # AI tiruan, tanpa router
AI_BASE_URL=... AI_API_KEY=... AI_MODEL=... npm run dev:ai
```

Lalu buka http://localhost:8888.

Kasus disusun dari pola umum distribusi farmasi, bukan data internal klien. Formula skor masih untuk uji coba.
