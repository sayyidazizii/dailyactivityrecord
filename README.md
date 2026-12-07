# Daily Activity Record

Aplikasi pencatat aktivitas harian bergaya Notion: kalender 24 jam (Hari / Minggu / Bulan / Agenda), detail tiap aktivitas, foto opsional (boleh lebih dari satu), login multi-user dengan data terpisah, serta profil publik yang bisa dilihat orang lain.

**Stack:** Next.js 15 (App Router) · Supabase (Auth, Postgres + RLS, Storage) · Tailwind CSS v4 · deploy di Vercel.

## Fitur

- **Kalender 24 jam**
  - **Hari**: timeline 00:00–23:59, dengan panel daftar di samping: aktivitas yang *sedang berlangsung*, *berikutnya*, checklist selesai, dan ringkasan waktu per kategori.
  - **Minggu**: 7 kolom × 24 jam. Aktivitas yang bertabrakan ditampilkan berdampingan.
  - **Bulan**: grid bulanan. Klik tanggal untuk membuka tampilan Hari.
  - **Agenda**: daftar per hari dalam satu minggu.
  - Garis merah menandai jam sekarang. Klik slot kosong untuk membuat aktivitas di jam itu.
- **Kategori dinamis per pengguna**: setiap akun mendapat 7 kategori bawaan (Bekerja, Belajar, Olahraga, Istirahat, Pribadi, Sosial, Lainnya). Nama, emoji, warna (10 pilihan), dan urutannya bisa diubah, ditambah, atau dihapus di **Pengaturan → Kategori aktivitas**. Kategori baru juga bisa dibuat langsung dari panel aktivitas lewat tombol **+ Baru**. Jika sebuah kategori dihapus, aktivitasnya tetap ada dan menjadi "Tanpa kategori".
- **Detail aktivitas** (panel samping ala Notion): judul, kategori, status (Direncanakan, Sedang berjalan, Selesai, Dilewati), tanggal, jam mulai/selesai (bisa melewati tengah malam), dan catatan.
- **Foto & video opsional**: 0–10 media per aktivitas. Foto maks 5 MB; video (MP4/WebM/MOV) maks 50 MB, 3 menit, dan 3 video per aktivitas. Bisa diseret ke panel; klik untuk membuka lightbox.
- **Kalender fleksibel**:
  - klik kanan (di HP: tekan lama) membuka menu: edit, tandai selesai, status, kategori, duplikat, duplikat ke besok, pindah ke besok/kemarin/tanggal lain, posting atau batalkan posting, pilih, dan hapus;
  - Ctrl/⌘/Shift + klik untuk memilih beberapa aktivitas, lalu jalankan aksi sekaligus dari toolbar di bawah. Pintasan: Ctrl+A pilih semua, Ctrl+D duplikat, Delete hapus, Esc batal pilih;
  - geser (drag) blok aktivitas ke jam atau hari lain di tampilan Hari/Minggu; semua yang dipilih ikut bergeser. Tarik tepi bawah blok untuk mengubah durasi. Di tampilan Bulan, seret aktivitas ke tanggal lain. Pindah dan ubah durasi bisa diurungkan.
- **Postingan**: menu titik tiga (edit, tandai selesai, batalkan posting, bagikan, salin link, hapus), tombol Suka, Komentar, dan Bagikan. Link yang dibagikan membuka `/p/{id}`.
- **Multi-user**: setiap akun hanya bisa membaca dan mengubah datanya sendiri. Ini dijaga oleh Row Level Security di database, bukan hanya oleh UI.
- **Profil publik**: aktifkan di Pengaturan. Orang lain (termasuk yang belum login) bisa melihat kalender dan foto di `/u/username` tanpa bisa mengubahnya. Halaman `/explore` menampilkan semua profil publik.

## 1. Siapkan Supabase

1. Buat project di [supabase.com](https://supabase.com).
2. Buka **SQL Editor → New query**, tempel seluruh isi [`supabase/schema.sql`](supabase/schema.sql), lalu **Run**. Skrip ini membuat:
   - tabel `profiles`, `categories`, `activities`, `activity_photos` beserta RLS;
   - trigger yang membuat profil dan kategori bawaan otomatis saat user mendaftar;
   - migrasi otomatis dari versi lama (kolom teks `category` → `category_id`). Skrip ini aman dijalankan ulang;
   - bucket storage privat `activity-photos` beserta policy-nya.
3. Buka **Project Settings → API**, salin **Project URL** dan **anon / publishable key**.
4. **Verifikasi email** (aktif secara default):
   - **Authentication → URL Configuration**: isi **Site URL** dengan `http://localhost:3000` saat pengembangan, lalu ganti ke domain Vercel saat production. Tambahkan juga `http://localhost:3000/**` dan `https://<app>.vercel.app/**` ke **Redirect URLs**.
   - **Authentication → Emails → Templates → Confirm signup**: isi subject `Verifikasi dailyactivityrecord`, lalu tempel isi [`supabase/email-templates/confirm-signup.html`](supabase/email-templates/confirm-signup.html) ke kolom body. Template ini memakai alur `token_hash` ke `/auth/confirm`, sehingga link verifikasi bisa dibuka dari browser atau perangkat lain.
   - **Authentication → Emails → Templates → Reset Password**: isi subject `Reset password dailyactivityrecord`, lalu tempel isi [`supabase/email-templates/reset-password.html`](supabase/email-templates/reset-password.html). Link-nya membuka `/reset-password` untuk membuat password baru.
   - Email bawaan Supabase hanya terkirim ke alamat anggota tim di organisasi Supabase kamu, dan jumlahnya dibatasi per jam. Untuk pengguna sungguhan, pasang SMTP sendiri (mis. Resend, Brevo, atau Gmail SMTP) di **Authentication → Emails → SMTP Settings**.
   - Jika ingin langsung masuk tanpa verifikasi saat testing, matikan *Confirm email* di **Authentication → Sign In / Providers → Email**.

## 2. Jalankan secara lokal

```bash
npm install
cp .env.example .env.local   # lalu isi URL & key dari Supabase
npm run dev
```

Buka http://localhost:3000.

## 3. Push ke GitHub

```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/<username>/daily-activity-record.git
git push -u origin main
```

File `.env.local` sudah ada di `.gitignore`, jadi key tidak ikut ter-push.

## 4. Deploy ke Vercel

1. Di [vercel.com/new](https://vercel.com/new), import repo GitHub tadi. Framework akan terdeteksi otomatis sebagai Next.js.
2. Di **Environment Variables**, isi:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
3. Klik **Deploy**.
4. Kembali ke Supabase, buka **Authentication → URL Configuration**:
   - **Site URL**: `https://nama-app.vercel.app`
   - **Redirect URLs**: tambahkan `https://nama-app.vercel.app/auth/callback` dan `http://localhost:3000/auth/callback`

## Struktur

```
app/
  page.tsx              landing
  login/                masuk & daftar
  auth/callback|signout route handler auth
  calendar/             kalender milik sendiri (perlu login)
  settings/             profil, username, publik/privat
  explore/              daftar profil publik
  u/[username]/         profil publik (hanya lihat)
components/
  AppShell.tsx          sidebar ala Notion
  calendar/
    CalendarApp.tsx     toolbar, navigasi, pengambilan data
    TimeGrid.tsx        grid 24 jam (Hari & Minggu)
    DayPanel.tsx        daftar + ringkasan di tampilan Hari
    MonthView.tsx, AgendaView.tsx, ActivityRow.tsx
    ActivityPanel.tsx   detail/edit aktivitas + upload foto
lib/
  supabase/             client browser, server, middleware
  categories.ts         kategori & status (label, warna)
  date.ts               util tanggal (minggu dimulai Senin)
supabase/schema.sql     skema + RLS + storage
```

## Keamanan data

- Semua tabel memakai RLS. `select` hanya diizinkan untuk pemilik data atau bila profil pemilik `is_public = true`. `insert`, `update`, dan `delete` hanya untuk pemilik.
- Foto disimpan di bucket **privat** dengan path `{user_id}/{activity_id}/…`, lalu ditampilkan lewat *signed URL* yang berlaku 1 jam. Saat profil dijadikan privat lagi, foto langsung tidak bisa diakses orang lain.
