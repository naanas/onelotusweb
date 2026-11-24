# One Lotus — Formulir Booking Web

Formulir booking terapi tanpa login (pengganti Google Form lama), untuk pasien yang tidak ingin install aplikasi.
Next.js 16 (App Router) + Tailwind 4.

## Alur
1. Pasien mengisi data diri & keluhan (isian sama dengan Google Form Laravel), memilih layanan + harga, tanggal, dan jam kosong.
2. Pembayaran online diatur owner di aplikasi: **Kelola lainnya → Formulir booking web**.
   - **On** → pasien memilih QRIS / VA / e-wallet (biaya admin dari Dupay), jadwal langsung terkunci, lalu diarahkan ke
     `/bayar/[id]?t=token`. Halaman itu memantau status tiap 5 detik sampai lunas, atau menawarkan bayar ulang bila gagal/kedaluwarsa.
   - **Off** → booking masuk sebagai permintaan (`pending`) dan menunggu konfirmasi klinik; pembayaran di klinik.
3. Data pasien dicocokkan ke pasien lama bila nama mirip + tanggal lahir sama; selain itu dibuat pasien baru.

## Arsitektur
Browser hanya memanggil `/api/form/*` di domain ini. Route handler meneruskan ke endpoint publik backend
`/v1/public/booking-form/*` (daftar path diizinkan), jadi backend tidak perlu CORS. Halaman bayar memakai token
bertanda tangan HMAC dari backend (berlaku 30 hari, terikat ke satu tagihan).

## Menjalankan
```bash
cp .env.example .env.local   # atur API_URL
npm install
npm run dev                  # http://localhost:3000
```
Backend harus sudah memuat endpoint `/v1/public/booking-form` (deploy backend terbaru dulu).

## Deploy
Vercel / Cloudflare / Render (Node). Set env `API_URL`. Backend: opsional `WEB_FORM_SECRET` (kunci token halaman bayar;
bila kosong diturunkan dari kunci JWT).
