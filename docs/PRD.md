# PRD v3.0 — NextKerja (Enterprise ATS & Resume Library)

**Versi:** 3.0 (Production Offline-First + Personal SuperAdmin Mode + Multi-User RBAC Ready)  
**Pemilik Produk:** `AUL SuperAdmin` (@dandirayo)  
**URL Produksi / Demo:** `https://nextkerja.my.id` *(GitHub Pages mirror: `https://dandirayo.github.io/NextKerja/`)*  
**Tanggal Pembaruan:** 2026-12-26

---

## 1. Ringkasan Eksekutif & Arah Produk

**NextKerja** adalah sistem manajemen rekrutmen (*Applicant Tracking System*) dan pustaka resume (*Resume Library*) berstandar enterprise yang dirancang **Offline-First** (nol biaya server, data 100% privat di perangkat pengguna) namun siap ditingkatkan menjadi platform **Multi-User B2B / SaaS** untuk agensi rekrutmen dan tim HR.

### Masalah Utama yang Diselesaikan
1. **CV & Data Kandidat Tercecer**: Resume tersebar di WhatsApp, email, dan folder lokal tanpa pencarian terstruktur.
2. **Pipeline Rekrutmen Tidak Terukur**: Status seleksi (screening, interview, offer, probation) sulit dipantau secara menyeluruh.
3. **Risiko Rekomendasi Ganda (Double Submission)**: Kandidat yang sama diajukan ulang ke perusahaan klien yang sama atau oleh konsultan berbeda tanpa terdeteksi, merusak kredibilitas agensi.
4. **Administrasi Manual Lambat**: Penjadwalan wawancara, pembuatan surat penawaran (*Offer Letter*), perhitungan komisi/garansi 90 hari, dan *outreach* WhatsApp/Email memakan waktu lama.

### Peta Arah Produk (3 Tahap Strategis)

```mermaid
flowchart LR
    T1["Tahap 1 (Saat Ini)\nPersonal SuperAdmin Mode\nOffline-First • Zero Server Cost\n100% Privasi Lokal"] --> T2["Tahap 2 (B2B / Agensi)\nMulti-User Cloud Deployment\nBackend Auth + PostgreSQL\nS3/R2 Private CV + Server RBAC"]
    T2 --> T3["Tahap 3 (Enterprise SaaS)\nMulti-Tenant Subscription\nAI CV Matching + WA API\nWhite-Label Client Portal"]
```

| Tahap | Target Pengguna | Infrastruktur & Penyimpanan | Model Akses | Nilai Bisnis |
| :--- | :--- | :--- | :--- | :--- |
| **Tahap 1 (Aktif)** | Pemakaian pribadi / *solo recruiter* (`AUL SuperAdmin`) | Offline-First (`localStorage` + IndexedDB `CvFileDB`), GitHub Pages / `server.js` lokal | **Personal Mode (1 SuperAdmin)** secara default; *Multi-User RBAC Demo Mode* tersedia 1-klik di *Settings* | Zero biaya operasional, privasi penuh, siap dipakai harian & dipresentasikan ke klien |
| **Tahap 2 (Upgrade B2B / VPS)** | Agensi rekrutmen & tim HR (5–50 orang) di **`nextkerja.my.id`** | Backend API + **PostgreSQL Full di VPS** (HTTPS Nginx/Caddy) + **Google Drive API** sebagai *private file storage* CV & backup DB harian | **Server-Side RBAC** (SuperAdmin, Manager, Consultant, Client HR) | Penawaran lisensi *custom setup* / instalasi eksklusif dengan biaya storage hemat |
| **Tahap 3 (SaaS)** | Multi-agensi / *headhunter* | Multi-tenant cloud, integrasi WhatsApp Business API, Email SMTP, Google Calendar OAuth | Unlimited Tenant + White-Label Client Portal | Pendapatan berulang (*recurring subscription*) |

---

## 2. Mode Penggunaan & Matriks Hak Akses (Personal vs Multi-User)

NextKerja mendukung dua mode operasional yang dapat diubah kapan saja melalui **Pengaturan → Mode Penggunaan**:

1. **Mode Pribadi — Single SuperAdmin (Default)**
   - Dirancang khusus untuk pemakaian pribadi oleh pemilik (`AUL SuperAdmin`).
   - Header tampil bersih dengan lencana **`Pribadi • SuperAdmin`** (tanpa dropdown *Role Switcher* dan tanpa akun dummy lain).
   - Kendali penuh (*Full Control*) atas seluruh 8 modul, 14 modal kerja, backup JSON, dan manajemen master data.
2. **Mode Multi-User RBAC (Aktifkan Kapan Saja untuk Tim / Demo Klien)**
   - Mengaktifkan *Role Switcher* di header beserta 4 peran terisolasi:

| Peran (Role) | Identitas Preset | Cakupan Hak Akses |
| :--- | :--- | :--- |
| **Super Admin** | `USR-AUL` (`AUL SuperAdmin`) | **Full Control**: Seluruh modul rekrutmen, manajemen pengguna, master data, kebijakan agensi, audit log, backup/restore JSON, dan reset database. |
| **Team Manager** | `USR-02` (`Budi Hartono`) | Supervisi pipeline tim, persetujuan rekomendasi lintas konsultan (Rule 4), blacklist kandidat (Kode 91), ekspor CSV, dan analitik penuh. |
| **Consultant / Recruiter** | `USR-01` (`Rina Wijaya`), `USR-03` (`Hendra Kusuma`) | Input/edit kandidat, unggah & parsing CV, ajukan rekomendasi klien, jadwalkan interview, buat Offer Letter, dan *outreach* WhatsApp/Email. |
| **Client HR Portal** | `USR-04` (`David Chen — alauda`) | **Portal Terisolasi**: Hanya melihat kandidat yang direkomendasikan ke perusahaannya. Catatan internal, analitik, pengaturan, & aksi massal disembunyikan. Tersedia tombol 1-klik *Approve Interview* & *Reject CV*. |

---

## 3. Alur Operasional End-to-End (User Flow)

```mermaid
flowchart TD
    A["1. Akuisisi Kandidat\n(Form Tambah + Smart CV Parser / Impor CSV / Career Portal)"] --> B["2. Pustaka Resume (Resume Lib)\nStatus 0 (New) • 12 Kolom / Ringkas 5 Kolom"]
    B --> C["3. Kurasi & Rekomendasi Klien\nEvaluasi 6 Aturan Anti-Duplikasi\nStatus 10 (Recommended) → 11 (Reviewing) → 12 (CV Pass)"]
    C --> D["4. Penjadwalan Wawancara\nKalender Bulanan/Agenda + Ekspor .ICS\nStatus 20 → 21 → 22"]
    D --> E["5. Offer Letter & E-Signature\nSurat Penawaran Resmi + Tanda Tangan Digital\nStatus 30 → 31 (Auto-Close Paralel ke 90)"]
    E --> F["6. Penempatan & Garansi 90 Hari\nEstimasi Fee 18% + Status Invoice\nStatus 40 (Entry) → 41 (Passed Probation)"]
    C & D & E & F -. "Ditolak / Gagal / Mundur / Blacklist" .-> G["Pool Gagal (19, 29, 39, 49, 90, 91)\nWajib Alasan & Tercatat di Audit Log"]
```

---

## 4. Spesifikasi Modul & Fitur Lengkap (8 Panel + 14 Modal)

| # | Modul / Halaman | Fitur Inti yang Terimplementasi |
|---:|---|---|
| 1 | **Pustaka Resume (`Resume Lib`)** | Tabel 12 kolom dengan preset **Ringkas (5 kolom)** & **Lengkap (12 kolom)**, pencarian nama & kata kunci (*debounced* 200ms), filter lanjutan RL-06 (kebangsaan, gender, usia, pendidikan, bahasa, masa kerja, posisi, perusahaan, rentang tanggal, konsultan), 8 tab tahapan pipeline, pengurutan multi-kolom, paginasi, seleksi massal (*Batch Recommend, Batch Tag, Batch Archive*), serta sinkronisasi filter ke URL (`RL-07`). |
| 2 | **Papan Kanban Visual** | Tampilan drag-and-drop & keyboard-accessible lintas 7 kolom pipeline untuk memindahkan status kandidat secara visual dengan guard anti-downgrade. |
| 3 | **Detail Profil Kandidat (4 Sub-Tab)** | Ringkasan & Kontak (`DK-01`), Editor Inline Pengalaman & Pendidikan (`DK-02`), Pratinjau CV PDF/Teks + Multi-Versi CV di IndexedDB (`DK-03`), Riwayat Rekomendasi & Transisi Status Tervalidasi (`DK-04`), Linimasa Aktivitas (`DK-05`), serta Tag & Catatan Internal (`DK-06`). |
| 4 | **Smart CV Upload & Auto-Fill Parser** | Mendukung `.PDF`, `.DOCX`, `.DOC`, `.TXT`, `.MD`, `.RTF` secara offline. Pemisahan seksi otomatis (*Header, Summary, Education, Experience, Skills, Languages*), deteksi jenjang D3/D4/S1/S2/S3 + status kelulusan, dan kalkulasi lama pengalaman akurat. |
| 5 | **Perusahaan Klien & Career Portal** | Direktori perusahaan mitra, manajemen lowongan kerja klien (`+ Post Job Order`, edit, hapus), pencarian lowongan publik, dan formulir lamaran mandiri yang langsung masuk ke Resume Lib (Status 0). |
| 6 | **Kalender Wawancara & `.ICS`** | Tampilan Kalender Bulanan (*Google Calendar style*) & daftar Agenda, tautan Google Meet/Zoom tervalidasi (`https://`), ekspor kalender standar RFC-5545 (`.ics`), serta guard anti-downgrade status. |
| 7 | **Offer Letter & E-Signature** | Generator Surat Penawaran Kerja resmi siap cetak/PDF, tabel kompensasi lengkap, tanda tangan digital (*E-Signature*) & tanggal mulai kerja wajib (Kode 31) yang otomatis menawarkan penutupan rekomendasi paralel (Kode 90). |
| 8 | **Bisnis Konsultan & Garansi 90 Hari** | Rekap rekomendasi per konsultan, *Leaderboard*, serta **Placement Fee & 90-Day Warranty Tracker** (kalkulasi otomatis fee agensi default 18%, jatuh tempo garansi 90 hari, status invoice, dan transisi cepat Kode 40 → 41/49). |
| 9 | **Outreach Hub (WhatsApp & Email)** | Template pesan otomatis (undangan interview, update status, follow-up offer) dengan tautan langsung `wa.me` dan `mailto:`. |
| 10 | **Analisis Data & Log Audit** | Grafik Funnel Konversi (`DA-01`), tren *Monthly Talent Inflow* (`DA-02`), rincian kode gagal, distribusi perusahaan & konsultan (`DA-04`), ekspor CSV aman (anti-formula injection), serta **Audit Log** kronologis setiap aksi penting. |
| 11 | **Pengaturan & Tata Kelola (`Settings`)** | Toggle **Mode Pribadi vs Multi-User RBAC**, Manajemen Pengguna (`PG-01`), Kamus Master Data (Perusahaan, Posisi, Bahasa, Negara, Kamus 17 Kode Status `PG-02`), Kebijakan Agensi (*Duplicate Window* & *Fee Rate*), serta **Backup & Restore JSON** tervalidasi. |
| 12 | **Dek Presentasi & Panduan (`tutorial.html`)** | Halaman panduan interaktif & 18 skenario demo terotomasi untuk presentasi langsung ke klien. |

---

## 5. Kamus 17 Kode Status & 6 Aturan Rekomendasi

- **17 Kode Status Dua Digit**: `0` (New), `10–11` (Pending), `12` (Original Resume Pass), `20–22` (Interview), `30–31` (Offer), `40–41` (Entry/Probation), serta kode gagal `19, 29, 39, 49, 90, 91 (Blacklist)`.
- **6 Aturan Bisnis (`evaluateRecRepeatRules`)**:
  1. Blokir rekomendasi aktif duplikat (perusahaan + posisi sama).
  2. Blokir kandidat yang sedang *Entry / Passed Probation* (`40`/`41`).
  3. Wajib justifikasi jika pernah gagal (`19`/`29`/`39`) di perusahaan sama dalam jendela waktu (default 6 bulan).
  4. Wajib persetujuan Manajer jika diajukan konsultan berbeda ke perusahaan sama dalam jendela waktu.
  5. Izinkan siklus baru jika sudah melewati jendela waktu (default 6 bulan).
  6. Izinkan rekomendasi paralel ke perusahaan berbeda selama belum mencapai penempatan (`40`/`41`).

*(Rincian teknis skema data & fungsi lihat [docs/core.md](./core.md)).*

---

## 6. Keamanan Website, Privasi Data & Kinerja

| Aspek | Implementasi Aktual (Terverifikasi) | Catatan Upgrade Tahap 2 (Multi-User Cloud) |
| :--- | :--- | :--- |
| **Content Security Policy (CSP)** | Strict CSP aktif di `index.html` & `server.js`: `script-src 'self' https://cdnjs.cloudflare.com` (**0 inline `onclick`**, **0 inline `<script>`**). | Pertahankan CSP ketat + tambah `nonce` jika perlu skrip dinamis server. |
| **Proteksi XSS & Sanitasi** | Seluruh input/rendering memakai `escapeHtml()`, event delegation `data-*`, validasi URL `https?://`, validasi prefix `data:application/pdf;base64,`, dan penetralan formula CSV (`=`, `+`, `-`, `@`). | Tambah sanitasi & validasi skema server-side (Zod/Joi). |
| **Hardening Server Lokal** | `server.js` bind ke `127.0.0.1`, hanya `GET`/`HEAD`, proteksi path traversal, blokir dotfiles & file internal (`/.git`, `/server.js`, `/package.json`), header `nosniff`, `SAMEORIGIN`, `no-referrer`, `Permissions-Policy`, `COOP`. | Deploy di balik HTTPS/TLS reverse proxy (Cloudflare/Nginx) + HSTS. |
| **Penyimpanan & Privasi CV** | Biner CV disimpan di IndexedDB lokal (`NextKerjaFileDB`), tidak disimpan sebagai base64 di `localStorage`. Data tidak pernah dikirim ke server pihak ketiga. | Migrasi ke S3/R2 privat dengan *Pre-Signed URL* kedaluwarsa 5 menit + kepatuhan UU PDP No. 27/2022. |
| **Autentikasi & RBAC** | Mode Pribadi berjalan lokal tanpa login; Mode Multi-User mensimulasikan RBAC untuk operasional tim lokal/demo. | Tambahkan autentikasi server (Argon2/bcrypt, HTTP-only session cookie, RBAC middleware di API). |
| **Aksesibilitas & Responsif** | WCAG AA+ contrast (Light/Dark/OS Auto), `:focus-visible` kontras tinggi, navigasi keyboard, serta responsif di Desktop (`1440px`), Tablet/DeX (`1024px`), dan Mobile (`390px`) tanpa *horizontal overflow*. | — |

---

## 7. Galeri Screenshot Per Halaman

Seluruh screenshot aktual hasil verifikasi Chromium disimpan di folder [`docs/screenshots/`](./screenshots/):

- **Resume Lib (Desktop Light & Dark)**: `01-resume-lib-desktop-light.png`, `02-resume-lib-desktop-dark.png`, `03-resume-lib-compact.png`
- **Kanban & Profil Kandidat**: `04-kanban-board.png`, `05-candidate-profile-modal.png`, `06-add-candidate-cv-parser.png`
- **Portal Lowongan & Klien**: `07-career-portal-jobs.png`, `08-client-companies.png`
- **Kalender, Offer Letter & Garansi**: `09-interview-calendar.png`, `10-offer-letter-esign.png`, `11-consultant-business-warranty.png`
- **Analitik, Pengaturan & Audit Log**: `12-data-analysis-funnel.png`, `13-settings-personal-mode.png`, `14-settings-multiuser-rbac.png`, `15-audit-logs.png`
- **Presentasi & Tampilan Responsif**: `16-tutorial-deck.png`, `17-tablet-resume-lib.png`, `18-mobile-resume-lib.png`, `19-mobile-sidebar.png`
