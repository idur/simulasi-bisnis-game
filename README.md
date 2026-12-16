# Simulasi Bisnis Cabang

Prototipe aplikasi web simulasi bisnis cabang untuk Branch Management Development Program (BMDP) 2027.

- **Format:** ±105 menit. Briefing 5', rencana bisnis 10', 3 ronde × 25' (baca kasus 3', keputusan 10', hasil 2', pembahasan 10'), debrief 15'.
- **Ronde:** Kas & Piutang, Tenaga Penjualan, Operasional & CDOB.
- **Indikator:** Laba 25%, Kas 20%, Layanan 20%, Kepatuhan CDOB 20%, Semangat tim 15%, ditambah bonus bila target rencana tercapai. Kelas: C < 54, B 54–63, A 64–73, Utama ≥ 74.

## Menjalankan

Satu file statis, tanpa build. Buka `index.html` lewat server statis apa pun:

```
python3 -m http.server 8000
```

Lalu buka `#fasilitator`, `#layar`, dan `#tim` (atau `#tim-3`) di tab terpisah.

Sinkronisasi saat ini: antar tab di browser yang sama (BroadcastChannel + localStorage), atau database claude.ai bila dibuka sebagai artifact. Untuk acara dengan banyak perangkat, perlu backend bersama (mis. Netlify + database).

Kasus disusun dari pola umum distribusi farmasi, bukan data internal klien. Formula skor masih untuk uji coba.
