# Panduan Aktivasi Backend Supabase — Cordova Super Store

Website ini mendukung **mode hybrid otomatis**:
- Jika `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY` **kosong**, website berjalan di mode lokal (`localStorage` + `BroadcastChannel`).
- Begitu kedua variabel diisi, website otomatis beralih ke **Supabase Realtime Database, Supabase Auth, dan Supabase Storage (`cms-media`)** sehingga artikel, kategori, foto unggahan, dan analitik pengunjung tersinkronisasi lintas semua perangkat.

## Langkah Setup (5 Menit)

1. **Buat Project Supabase**
   - Masuk ke [supabase.com](https://supabase.com) dan buat project baru (pilih region terdekat, misalnya **Singapore**).

2. **Jalankan Schema SQL**
   - Buka **SQL Editor → New Query** di dashboard Supabase.
   - Salin seluruh isi file [`supabase/schema.sql`](./schema.sql) lalu klik **Run**.
   - Script ini otomatis membuat:
     - Tabel `cms_categories`, `cms_articles`, `cms_activities`, `cms_analytics_events` (dengan constraint unik `1 perangkat = 1 hitungan`)
     - RPC aman `record_unique_analytics_event`
     - Kebijakan **Row Level Security (RLS)**
     - Bucket publik `cms-media` untuk unggah gambar WebP
     - Publikasi **Supabase Realtime** + data awal 8 kategori & 5 artikel SEO

3. **Buat Akun Admin Pertama**
   - Buka **Authentication → Users → Add user → Create new user**.
   - Masukkan email dan password admin resmi Cordova, lalu centang **Auto Confirm User**.

4. **Isi Environment Variables**
   - Buka **Project Settings → API** di Supabase, salin **Project URL** dan **anon / public key**.
   - Masukkan ke file `.env` (lokal) dan **Vercel → Settings → Environment Variables** (produksi):

   ```env
   VITE_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
   ```

   - Restart server dev (`npm run dev`) atau redeploy di Vercel. Login admin di `/#login` kini menggunakan akun Supabase Auth nyata.
