# NextKerja — Dokumen Penjelasan Fitur & Proposal Produk

**Platform Enterprise Applicant Tracking System (ATS) & Resume Library**  
**Versi:** 3.0 | **Mode Default:** Personal SuperAdmin (`AUL SuperAdmin`) + Multi-User RBAC Siap Pakai  
**Domain Resmi:** `https://nextkerja.my.id` *(Demo mirror: `https://dandirayo.github.io/NextKerja/`)*

---

## 1. Ringkasan Eksekutif

**NextKerja** adalah solusi manajemen rekrutmen (*Applicant Tracking System*) dan bank resume terpadu yang dirancang khusus untuk **konsultan rekrutmen, headhunter independen, agensi staffing, dan tim HR perusahaan**.

Berbeda dengan ATS tradisional yang mahal, rumit, dan mengharuskan biaya langganan server sejak hari pertama, NextKerja dibangun dengan arsitektur **Offline-First**:
- **Langsung Jalan Tanpa Biaya Server**: Dapat dijalankan offline di perangkat sendiri maupun di-host statis, dengan penyimpanan metadata lokal (`localStorage`) dan biner dokumen CV di **IndexedDB (`NextKerjaFileDB`)**.
- **Fleksibel: Pribadi Dulu, Tim Kemudian**: Dimulai bersih dalam **Mode Pribadi (`AUL SuperAdmin`)** untuk penggunaan personal, dan dilengkapi sakelar 1-klik untuk mengaktifkan **Mode Multi-User RBAC (4 Peran)** saat siap dipakai tim atau dipresentasikan ke klien.
- **Siap Scale ke Cloud / SaaS**: Struktur data, 17 kode status, 6 aturan bisnis, dan arsitektur modulnya sudah terstandardisasi untuk migrasi mulus ke backend database (PostgreSQL/Supabase) & autentikasi server.

---

## 2. Permasalahan yang Diselesaikan

| Masalah Umum Rekrutmen | Solusi NextKerja |
| :--- | :--- |
| CV kandidat tercecer di WhatsApp, email, & folder lokal | **Pustaka Resume Terpusat (Resume Lib)** dengan pencarian instan, filter lanjutan 10+ parameter, dan pratinjau CV langsung di browser. |
| Rekomendasi ganda (*double submission*) ke perusahaan klien yang sama | **Mesin 6 Aturan Anti-Duplikasi** otomatis memblokir duplikat aktif, melacak jendela 6 bulan per klien, dan meminta persetujuan Manajer bila lintas konsultan. |
| Proses seleksi sulit dipantau secara visual | **17 Kode Status Dua Digit** + **8 Tab Pipeline** + **Papan Kanban Drag-and-Drop**. |
| Input data kandidat dari CV memakan waktu | **Smart CV Upload & Section-Aware Auto-Fill** membaca `.PDF`, `.DOCX`, `.DOC`, `.TXT` secara offline dan mengisi formulir otomatis. |
| Administrasi wawancara, offering, & garansi 90 hari manual | **Kalender Wawancara (`.ics`)**, **Offer Letter E-Signature**, **Pelacak Garansi 90 Hari & Komisi**, serta **Template WhatsApp/Email** terintegrasi. |

---

## 3. Penjelasan Lengkap Fitur Per Modul

### 3.1 Pustaka Resume Enterprise (`Resume Lib`)
- **12 Kolom Data Lengkap** (*Candidate, Nationality, Status, Gender, Age, Education, Language, Year of Service, Recommended Position, Recommended Company, Entry Time, Operation*).
- **Preset Tampilan 1-Klik**: **Ringkas (5 kolom inti)** agar muat 100% tanpa scroll horizontal, atau **Lengkap (12 kolom)**, ditambah sembunyikan kolom langsung dari header.
- **Pencarian & Filter Lanjutan (RL-06)**: Pencarian nama/kata kunci (*debounced* 200ms), filter 8 tab pipeline (`All, New, Pending, Original resume pass, Interview, Offer, Failed, Entry`), filter usia, pendidikan, bahasa, masa kerja, perusahaan, posisi, konsultan, dan rentang tanggal.
- **Operasi Massal (*Batch Actions*)**: Pilih banyak kandidat sekaligus untuk *Batch Recommend*, *Batch Tag*, dan *Batch Archive* (dengan proteksi otomatis terhadap kandidat yang sudah *Entry/Probation* Kode `40`/`41`).
- **Dual Theme & Dwibahasa**: Tersedia **Light Mode**, **Dark Mode** (+ deteksi otomatis tema OS), serta sakelar instan **Indonesia (`ID`) / English (`EN`)**.

### 3.2 Papan Kanban Pipeline Visual
- Visualisasi seluruh kandidat lintas 7 tahapan rekrutmen dalam bentuk kartu interaktif.
- Mendukung *drag-and-drop* maupun pemindahan keyboard-accessible dengan proteksi *anti-downgrade* agar status kandidat tidak turun secara tidak sengaja.

### 3.3 Detail Profil Kandidat (4 Sub-Tab) & Multi-Versi CV
- **Ringkasan & Kontak**: Profil lengkap, ekspektasi gaji, gaji saat ini, ketersediaan kerja, tag keahlian, dan catatan internal.
- **Pengalaman & Pendidikan**: Editor inline untuk menambah riwayat kerja dan pendidikan secara terstruktur.
- **Penampil CV & Multi-Versi**: Pratinjau PDF/teks langsung di dalam modal tanpa mengunduh ulang, didukung penyimpanan biner **IndexedDB** agar `localStorage` tetap ringan.
- **Riwayat Rekomendasi & Linimasa**: Ubah status per perusahaan klien dengan validasi alasan wajib untuk kode gagal (`19, 29, 39, 49, 90`) dan catatan audit otomatis.

### 3.4 Smart CV Upload & Section-Aware Auto-Fill
- Unggah berkas **`.PDF`, `.DOCX`, `.DOC`, `.TXT`, `.MD`, `.RTF`** langsung di browser (100% offline).
- Memisahkan seksi CV secara cerdas (*Header, Summary, Education, Experience, Skills, Languages*) untuk mengisi nama, email, HP/WhatsApp, jenjang pendidikan (D3/D4/S1/S2/S3 + status kelulusan), total tahun pengalaman, dan ringkasan profil secara otomatis.

### 3.5 Perusahaan Klien & Career Portal (Job Board)
- **Direktori Perusahaan Klien**: Kelola daftar mitra perusahaan beserta jumlah lowongan aktif dan kandidat berjalan.
- **Portal Lowongan Kerja**: Buat lowongan baru (`+ Post Job Order`), edit, atau tutup lowongan.
- **Lamaran Mandiri**: Kandidat dapat melamar langsung pada lowongan terbuka dan otomatis masuk ke *Resume Lib* sebagai *New Candidate* (Kode `0`).

### 3.6 Kalender Wawancara & Ekspor `.ICS`
- Tampilan **Kalender Bulanan** bergaya Google Calendar dan **Daftar Agenda**.
- Mendukung tautan *virtual room* (Google Meet / Zoom) tervalidasi aman (`https://`) serta alamat wawancara *onsite*.
- Ekspor 1-klik file kalender **`.ics` (RFC-5545)** yang dapat langsung diimpor ke Google Calendar, Outlook, maupun Apple Calendar.

### 3.7 Offer Letter Resmi & E-Signature (Kode 30 → 31)
- Pembuatan **Surat Penawaran Kerja** formal lengkap dengan rincian kompensasi (gaji, bonus, BPJS, asuransi) dan tombol **Print / Save PDF**.
- **Tanda Tangan Digital (E-Signature)** & tanggal mulai kerja wajib: saat kandidat menerima penawaran (Kode `31`), sistem menawarkan penutupan otomatis rekomendasi paralel di perusahaan lain (Kode `90`).

### 3.8 Bisnis Konsultan, Komisi & Pelacak Garansi 90 Hari
- Rekap performa konsultan, *Leaderboard*, serta pelacakan kandidat berstatus *Entry* (`40`) hingga *Passed Probation* (`41`).
- Menghitung estimasi **Placement Fee** otomatis (default 18%, dapat diatur di *Settings*), jatuh tempo garansi 90 hari, dan status penagihan (*Invoice Status*).

### 3.9 Outreach Hub (WhatsApp & Email)
- Template pesan otomatis untuk undangan interview, tindak lanjut status, maupun penawaran kerja yang langsung membuka **WhatsApp (`wa.me`)** atau **Email (`mailto:`)** tanpa perlu mengetik ulang.

### 3.10 Analisis Data & Log Audit
- **Grafik Funnel Rekrutmen** (konversi dari *New* hingga *Entry*), **Monthly Talent Inflow**, rincian alasan kegagalan (`19/29/39/49/90/91`), serta capaian per perusahaan & konsultan.
- **Ekspor CSV Aman** (dilengkapi penetralan formula Excel/Spreadsheet) dan **Audit Log** kronologis setiap aktivitas penting.

---

## 4. Mode Penggunaan: Pribadi Dulu, Multi-User Kapan Saja

1. **Mode Pribadi — Single SuperAdmin (Default)**:
   - Cocok untuk pemakaian pribadi/independen oleh **`AUL SuperAdmin`**.
   - Tampilan bersih tanpa dropdown pindah akun, kendali penuh seluruh modul, dan data tersimpan privat di perangkat.
2. **Mode Multi-User RBAC (1-Klik di Settings)**:
   - Mengaktifkan 4 peran lengkap: **Super Admin**, **Team Manager**, **Consultant (Recruiter)**, dan **Client HR Portal** (terisolasi per perusahaan klien).
   - Ideal untuk presentasi ke calon klien agensi maupun persiapan migrasi tim.

---

## 5. Keamanan Website & Kualitas Teknis (Terverifikasi Audit)

- **Strict Content Security Policy (CSP)**: `script-src 'self' https://cdnjs.cloudflare.com` tanpa `'unsafe-inline'`; **0 inline `onclick`** dan **0 inline `<script>`** pada aplikasi utama.
- **Proteksi XSS & Validasi Data**: Seluruh output menggunakan `escapeHtml()`, event delegation `data-*`, validasi skema URL `https://`, validasi prefix PDF `data:application/pdf;base64,`, penetralan formula CSV, serta validasi skema JSON Backup/Restore (maks 15 MB).
- **Hardening Server Lokal (`server.js`)**: Binding lokal `127.0.0.1`, proteksi *path traversal*, pemblokiran akses `.git` & file internal (`403 Forbidden`), serta header `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, dan `Cross-Origin-Opener-Policy`.
- **Aksesibilitas & Responsif Penuh**: Kontras warna **WCAG AA+** (Light/Dark), navigasi keyboard, serta teruji **0 horizontal overflow** di Desktop (`1440px`), Tablet (`1024px`), dan Mobile (`390px`).

---

## 6. Roadmap Pengembangan Selanjutnya

1. **Fase Saat Ini (Ready to Use / Ready to Pitch)**: Offline-First Personal SuperAdmin + Multi-User RBAC Demo Mode + Paket Dokumentasi & Presentasi.
2. **Fase Cloud B2B (`https://nextkerja.my.id` — VPS + Google Drive Storage)**: Integrasi backend REST API + **Database PostgreSQL penuh di VPS**, autentikasi server (bcrypt/Argon2), penyimpanan file CV privat & backup otomatis di **Google Drive API** (di-proxy aman lewat backend tanpa link publik), serta kepatuhan UU PDP No. 27/2022.
3. **Fase Enterprise SaaS**: Multi-tenant agency, AI CV matching & scoring, integrasi WhatsApp Business API, Email SMTP, dan sinkronisasi dua arah Google Calendar.
