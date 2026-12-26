# Next Kerja (`NextKerja`) — Enterprise Recruitment & Resume Library

Sistem manajemen rekrutmen konsultan dan pustaka resume (*Applicant Tracking System & Resume Library*) berstandar enterprise yang berjalan mandiri (*Offline-First*) dan siap deploy di GitHub Pages (`https://dandirayo.github.io/NextKerja/`).

---

## Fitur Utama (Versi 3.0)

1. **Mode Pribadi `AUL SuperAdmin` (Default) + Toggle Multi-User RBAC**:
   - Berjalan bersih secara default sebagai **1 akun pribadi (`AUL SuperAdmin`)** tanpa distraksi *Role Switcher* di header.
   - Dilengkapi sakelar 1-klik di **Pengaturan → Mode Penggunaan** untuk mengaktifkan **Mode Multi-User RBAC** (5 akun preset lintas 4 peran: **SuperAdmin**, **Manager**, **Consultant**, dan **Client HR** terisolasi) kapan saja saat dipakai tim atau demo ke klien.
   - Mencakup kendali penuh atas modul rekrutmen: pengelolaan kandidat, portal lowongan & klien, kalender wawancara, offering letter e-sign, pelacak garansi 90 hari, master data, audit log, dan analitik.
2. **Tata Letak Interaktif & Resizable Sidebar**:
   - Menu samping (*sidebar*) kiri dapat diubah lebarnya secara fleksibel dengan menarik pembatas ke arah tengah (*min 175px, max min(450px, 45vw)*), tombol keyboard (`ArrowLeft`/`ArrowRight`/`Home`), atau reset ke *215px* melalui *double-click* / `Home`.
   - Navigasi mencakup 3 pilar: **Talent Management**, **Consultant Business**, dan **Data Analysis**, serta halaman panduan interaktif **Tutorial & Blueprint** ([tutorial.html](./tutorial.html)).
3. **Portal Lowongan Kerja Klien & Manajemen Lowongan**:
   - Menampilkan peluang karir aktif lintas klien, formulir input lowongan baru (`+ Post Job Order`), edit lowongan yang sudah ada, serta opsi penutupan/penghapusan lowongan.
4. **Tata Letak Enterprise Resume Library (`Resume Lib`)**:
   - Tabel kandidat kepadatan tinggi dengan **12 kolom standar** (`Candidate`, `Nationality`, `Status`, `Gender`, `Age`, `Education`, `Language`, `Year of service`, `Recommended Position`, `Recommended Company`, `Entry time`, `Operation`), dilengkapi preset tampilan **Ringkas (5 kolom inti)** & **Lengkap (12 kolom)**.
   - Tampilan ganda: **Tampilan Tabel** dan **Papan Kanban** dengan *drag-and-drop* serta pemindahan keyboard-accessible.
5. **Bilingual Instant Switcher (`Indonesia` / `English`)**:
   - Sakelar dwibahasa interaktif (`ID` / `EN`) di bilah atas yang menerjemahkan seluruh menu, filter, header kolom, dialog, dan tombol operasi secara instan tanpa muat ulang.
6. **Dual Theme (`Light Mode` & `Dark Mode`) + WCAG AA+**:
   - Mendukung skema warna terang, gelap eksplisit (`[data-theme="dark"]`), dan fallback otomatis tema OS (`@media (prefers-color-scheme: dark)`), dengan token kontras WCAG AA+ (`--focus-ring`: `#121603` Light / `#ccf535` Dark) dan tata letak responsif HP, Tablet/DeX, dan Desktop.
7. **Filter Pipeline 8 Tahapan & Pencarian Lanjutan**:
   - Filter cepat berdasarkan **8 tahapan seleksi**: `All`, `New`, `Pending`, `Original resume pass`, `Interview`, `Offer`, `Failed`, dan `Entry`.
   - Pengaturan visibilitas kolom dinamis dan pengurutan multi-kolom (*Sortable Headers*), serta penyimpanan biner CV aman di **IndexedDB (`NextKerjaFileDB` / `CvFileDB`)** agar `localStorage` tetap ringan.
8. **Operasi Kandidat Fungsional Lengkap**:
   - **`Download Resume`**: Mengunduh berkas CV asli dari IndexedDB (`.pdf`, `.docx`, `.txt`, dll.) atau ringkasan teks terstruktur.
   - **`Recommended Repeat`**: Mengajukan kandidat ke posisi dan perusahaan klien baru dengan penegakan 6 aturan bisnis.
   - **`Schedule Interview`**: Penjadwalan interview terintegrasi dengan ekspor kalender `.ics` berstandar RFC-5545.
   - **`Offer Letter Generator`**: Pembuatan surat penawaran kerja resmi per rekomendasi dengan e-signature digital (`Code 31`).
   - **`Outreach Generator`**: Template pesan instan ke WhatsApp (`wa.me`) dan Email (`mailto:`).
9. **Smart CV Upload & Section-Aware Auto-Fill (`.PDF`, `.DOCX`, `.DOC`, `.TXT`, `.MD`, `.RTF`)**:
   - Ekstraksi teks sisi klien (*offline-capable*) dengan pemisahan seksi otomatis (*Header, Summary, Education, Experience, Courses, Skills, Languages, Projects*), jenjang D3/D4/S1/S2/S3 + status kelulusan, perusahaan tujuan opsional (*allowEmptyCompany*), dan indikator transparan untuk kolom yang belum terisi.
10. **Ikonografi Vektor Inline SVG (Zero-Emoji Policy)**:
   - Seluruh antarmuka dan presentasi menggunakan ikon **Inline SVG** (`aria-hidden="true"`) tanpa emoji dekoratif untuk tampilan B2B enterprise yang bersih.

---

## Struktur Repositori & Dokumentasi

```text
NextKerja/
├── .github/
│   └── workflows/
│       └── deploy-pages.yml      # Staging _site publik-only untuk GitHub Pages
├── docs/
│   ├── PRD.md                    # Product Requirements Document (Spesifikasi Produk Awal MVP)
│   ├── blueprint-perencanaan.md  # Blueprint arsitektur, alur operasional & roadmap
│   └── core.md                   # Knowledge core: skema data, 17 status, 6 rules & parser CV
├── src/
│   ├── css/
│   │   └── style.css             # Stylesheet B2B Enterprise (Light/Dark, WCAG AA+, Tablet scroll)
│   ├── js/
│   │   ├── modules/
│   │   │   ├── ui-dialogs.js     # Sanitizer, validator, Blob download, CvFileDB & custom <dialog>
│   │   │   ├── rules-csv.js      # Mesin 6 aturan rekomendasi & parser CSV RFC-4180
│   │   │   └── cv-parser.js      # Unggah CV offline & section-aware auto-fill parser
│   │   ├── data.js               # Dataset default, preset demo & kamus dwibahasa EN/ID
│   │   └── app.js                # State controller, tabel, kanban, kalender, offer & analitik
│   ├── index.html                # Salinan tersinkronisasi untuk entri langsung dari src/
│   └── tutorial.html             # Salinan tersinkronisasi untuk dek presentasi
├── index.html                    # Entri point utama (aman dibuka langsung via file://)
├── tutorial.html                 # Dek presentasi klien & buku panduan eksekutif interaktif
├── server.js                     # Server HTTP lokal hardened (127.0.0.1:3000, GET/HEAD, blokir dotfiles)
├── package.json                  # Konfigurasi npm script
└── README.md                     # Dokumentasi utama repositori
```

---

## Cara Menjalankan Secara Offline

1. **Langsung Buka di Browser (`file://`)**:
   Buka berkas `index.html` langsung di peramban Anda (seluruh skrip dimuat sebagai classic `<script defer>` berurutan agar tetap berjalan tanpa error CORS).
2. **Melalui Local Server Node.js**:
   ```bash
   npm start
   ```
   Buka **`http://127.0.0.1:3000`** (atau `/tutorial.html` untuk presentasi & manual). Server mengikat ke `127.0.0.1`, hanya melayani metode `GET`/`HEAD`, serta memblokir akses ke dotfiles dan file internal (`/server.js`, `/package.json`, dll.).

> **Konvensi Pemeliharaan Repo**: Setiap kali dilakukan modifikasi kode atau *commit/push* pada proyek ini, berkas `.md` yang relevan (`README.md`, `docs/core.md`, `docs/blueprint-perencanaan.md`) wajib ikut disinkronkan.

---

## 📖 Dokumentasi Perencanaan, Spesifikasi & Materi Penawaran
- [docs/PRD.md](./docs/PRD.md) – Product Requirements Document (PRD v3.0).
- [docs/blueprint-perencanaan.md](./docs/blueprint-perencanaan.md) – Blueprint Perencanaan Sistem.
- [docs/core.md](./docs/core.md) – Knowledge Core: Skema Data, Status Pipeline & Aturan Bisnis.
- [docs/NextKerja_Feature_Guide.md](./docs/NextKerja_Feature_Guide.md) & `docs/NextKerja_Feature_Guide.docx` – Dokumen Penjelasan Fitur & Proposal Produk.
- `docs/NextKerja_Product_Deck.pptx` – PowerPoint Pitch Deck (16 Slide dengan Screenshot Asli Per Halaman).
- `docs/screenshots/` – Galeri Screenshot Desktop, Tablet, & Mobile + Laporan Audit E2E.
