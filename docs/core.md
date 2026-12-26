# Knowledge Core: Next Kerja (NextKerja)

Dokumen ini mendefinisikan seluruh arsitektur inti, struktur data, kamus status pipeline dua digit, aturan validasi bisnis rekrutmen, kontrol akses berbasis peran (RBAC), standar dialog & UX, serta sistem desain visual resmi untuk platform **Next Kerja (`NextKerja`)** (`https://dandirayo.github.io/NextKerja/`).

---

## 1. Identitas Visual & Design System Resmi

Platform mengadopsi identitas visual **NextKerja** bertema modern B2B Enterprise ATS:
- **Warna Primer (Brand Primary)**: Lime Green (`#ccf535`) — aksen tombol utama, indikator aktif, tab segmen, dan sorotan visual.
- **Warna Gelap Primer (Brand Dark)**: Dark Slate (`#121603`) — warna latar belakang sidebar dan elemen kontras tinggi.
- **Kontrol Bentuk (Pill Controls)**: Tombol (`.btn-solid`, `.btn-outlined`), tab segmen (`.stage-tab`, `.subtab-btn`), serta badge status menggunakan kurva melengkung halus (*rounded pill* / `border-radius: 9999px` atau `18px`).
- **Dual Theme & OS Fallback**: Mendukung penuh `Light Mode`, `Dark Mode` eksplisit (`[data-theme="dark"]`), serta fallback tema sistem (`@media (prefers-color-scheme: dark)`), dengan token kontras WCAG AA+ (`--text-muted` `#5e6678` Light / `#94a3b8` Dark, `--z-*` tokens, dan layout `.workspace-panel { flex: 1 0 auto }` untuk scroll mulus di tablet/DeX).
- **Aksesibilitas & Focus Ring**: Seluruh kontrol interaktif memiliki outline `:focus-visible` (2px solid `--focus-ring`: `#121603` pada Light Mode, `#ccf535` pada Dark Mode & sidebar gelap) dengan offset 2px (WCAG 2.1 AA).
- **Zero Decorative Emoji Policy**: Seluruh antarmuka dan presentasi (`index.html`, `tutorial.html`, `src/js/*`) memakai ikonografi vektor **Inline SVG** (`aria-hidden="true"`) tanpa emoji dekoratif.

---

## 2. Kamus Kode Status Dua Digit (Status Code Dictionary)

Sesuai spesifikasi PRD ATS, badge status pada tabel data menampilkan kode angka dua digit terstandardisasi dengan pemetaan dwibahasa (**Indonesia & English**):

| Kode | Stage Tab | Nama (EN) | Nama (ID) | Kategori & Sifat | Keterangan & Aturan Bisnis |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **0** | `new` | New Candidate | Kandidat Baru | Inflow (Awal) | Baru diinput, belum diajukan ke klien mana pun. |
| **10** | `pending` | Recommended to Client | Direkomendasikan | Active Pipeline | CV telah dikirimkan ke PIC perusahaan klien. |
| **11** | `pending` | Client Reviewing | Ditinjau Klien | Active Pipeline | Klien sedang meninjau resume untuk persetujuan interview. |
| **12** | `pass` | Original Resume Pass | CV Lolos | Active Pipeline | Klien menyetujui CV dan meminta koordinasi jadwal interview. |
| **19** | `failed` | Resume Rejected | CV Ditolak | Final (Failed) | Klien menolak CV (wajib mengisi alasan penolakan via dialog input). |
| **20** | `interview` | Interview Scheduled | Interview Dijadwalkan | Active Pipeline | Putaran dan jadwal wawancara telah disepakati (sinkron ke kalender). |
| **21** | `interview` | Initial Interview Passed | Lolos Interview Awal | Active Pipeline | Kandidat lolos babak teknis/HR awal, siap masuk tahap lanjutan. |
| **22** | `interview` | Final Interview | Interview Final | Active Pipeline | Wawancara tahap akhir bersama manajemen eksekutif/direksi. |
| **29** | `failed` | Interview Failed | Gagal Interview | Final (Failed) | Kandidat tidak lolos tahapan wawancara (wajib catatan evaluasi). |
| **30** | `offer` | Offer Proposed | Offer Diajukan | Active Pipeline | Klien menerbitkan penawaran kerja (Offer Letter resmi). |
| **31** | `offer` | Offer Accepted | Offer Diterima | Active Pipeline | Kandidat menandatangani offering letter (menutup pipeline lain). |
| **39** | `failed` | Offer Cancelled / Declined | Offer Batal / Ditolak | Final (Failed) | Penawaran dibatalkan atau ditolak kandidat (wajib alasan). |
| **40** | `entry` | Started Work (Entry) | Mulai Bekerja (Entry) | Active Placement | Kandidat resmi mulai bekerja (onboard) di perusahaan klien. |
| **41** | `entry` | Passed Probation | Lulus Probation | Final (Success) | Kandidat menyelesaikan masa percobaan 90 hari, garansi tuntas. |
| **49** | `failed` | Failed Probation / Resigned | Gagal Probation/Resign | Final (Failed) | Kandidat keluar sebelum masa garansi probation berakhir. |
| **90** | `failed` | Candidate Withdrew | Kandidat Mundur | Final (Failed) | Kandidat mengundurkan diri atas inisiatif pribadi. |
| **91** | `failed` | Blacklisted | Masuk Daftar Hitam | Final (Blocked) | Kandidat diblacklist permanen (hanya oleh Manager/SuperAdmin). |

---

## 3. Enam Aturan Bisnis Rekomendasi Ulang & Proteksi Penjadwalan

Fungsi `evaluateRecRepeatRules(candidate, targetCompany, targetPosition, currentConsultant)` di `src/js/modules/rules-csv.js` menggunakan `subtractMonthsSafe()`, `parseLocalDateOnly()`, dan `isConsultantMatch()` untuk menegakkan integritas data:

1. **Rule 1 (Duplicate Active Block)**:
   Jika kandidat memiliki status aktif (`10` s/d `31`) pada perusahaan dan posisi yang sama, pengajuan **diblokir** untuk mencegah duplikasi proses seleksi.
2. **Rule 2 (Recent Entry / Active Placement Block)**:
   Jika kandidat sedang berstatus `40` (Entry / Mulai Bekerja) atau `41` (Lolos Probation), pengajuan ke perusahaan mana pun **diblokir permanen** hingga status placement selesai.
3. **Rule 3 (Re-apply after Failure Justification)**:
   Jika kandidat sebelumnya gagal (`19`, `29`, `39`) pada perusahaan yang sama dalam kurun waktu 6 bulan terakhir, sistem mewajibkan pengisian **alasan justifikasi peningkatan kompetensi**.
4. **Rule 4 (Cross-Consultant Conflict & Manager Approval)**:
   Jika kandidat diajukan ke perusahaan yang sama oleh konsultan berbeda dalam kurun waktu 6 bulan (dikonfigurasi di `duplicateWindowMonths`), pengajuan mewajibkan **persetujuan Manajer** dan justifikasi.
5. **Rule 5 (Passed Configured Window)**:
   Pengajuan ke perusahaan yang sama setelah melewati masa *duplicate window* (default 6 bulan) diperbolehkan sebagai siklus rekrutmen baru.
6. **Rule 6 (Parallel Multi-Company)**:
   Kandidat diperbolehkan diajukan ke beberapa perusahaan berbeda secara paralel asalkan belum mencapai tahap penempatan kerja (Code `40`/`41`).

### Proteksi Tambahan pada Penjadwalan Wawancara (Interview Guard):
- **Entry Guard**: Sistem menolak penjadwalan wawancara jika kandidat telah berstatus Onboard (`40`) atau Lolos Probation (`41`) pada perusahaan yang sama.
- **Anti-Downgrade Guard**: Penjadwalan wawancara tambahan tidak boleh menurunkan status kandidat yang sudah berada di tahapan lebih tinggi (misal: kandidat di status `22` Final Interview atau `30` Offer tidak akan diturunkan kembali ke status `20`).

---

## 4. Mode Penggunaan & Hak Akses Berbasis Peran (RBAC)

Sistem berjalan secara default pada **Mode Pribadi (`usageMode: "personal"`)** dengan 1 akun tunggal **`AUL SuperAdmin`** (header bersih tanpa *Role Switcher*), dan dapat dialihkan ke **Mode Multi-User RBAC (`usageMode: "multiuser"`)** 1-klik melalui **Settings → Mode Penggunaan**:

| Peran (Role) | Pengguna Default | Hak Akses & Pembatasan Khusus |
| :--- | :--- | :--- |
| **SuperAdmin** | `USR-AUL` (AUL SuperAdmin) | **Full Control**: Akses tak terbatas ke seluruh modul, manajemen pengguna, kamus master data, reset database, cadangan/pemulihan JSON, dan audit log. |
| **Manager** | `USR-02` (Budi Hartono) | **Supervisi & Analitik**: Akses modul Talent & Analisis, menyetujui rekomendasi lintas konsultan (Rule 4), serta ekspor data ke Excel/CSV. |
| **Consultant** | `USR-01` (Rina Wijaya)<br>`USR-03` (Hendra Kusuma) | **Operasional Rekruter**: Menambah/mengedit kandidat, mengunggah CV, menjadwalkan wawancara, menerbitkan offer letter, serta kontak cepat WhatsApp/Email. |
| **Client HR** | `USR-04` (David Chen - alauda) | **Client Portal Terisolasi**: Mode khusus perwakilan HR klien. Menu Tambah Kandidat, Analisis Data, Pengaturan, Operasi Massal, dan Catatan Internal Konsultan disembunyikan. Hanya dapat melihat kandidat yang diajukan ke perusahaannya, serta memiliki tombol cepat *Approve Interview* dan *Reject CV* (dengan dialog alasan). |

### Proteksi Keamanan Akun & Pemulihan Backup:
- Akun yang sedang aktif digunakan (termasuk SuperAdmin terakhir) **tidak dapat dihapus atau dinonaktifkan** oleh dirinya sendiri.
- Akun berstatus tidak aktif (`active: false`) otomatis disaring dari *role switcher* header dan dicegah login ke dalam sistem.
- `importFullDatabaseJson` membatasi akses hanya untuk `superadmin`, memvalidasi ukuran (maks 15 MB) & struktur skema JSON, menolak payload yang menghilangkan akun `superadmin` aktif, serta mensanitasi `systemSettings`.

---

## 5. Skema Data Inti (Core Data Schemas)

### A. Skema Data Kandidat (`CandidateRecord`)
*(Catatan: `INITIAL_CANDIDATES = []` kosong secara default; data demo tersedia melalui `PRESET_DEMO_CANDIDATES`. Umur tidak disimpan statis — dihitung dinamis melalui `calculateAge(birthDate)` dan mengembalikan `null` bila kosong/tidak valid. Biner file CV disimpan di IndexedDB `NextKerjaFileDB` melalui `fileKey`, sedangkan `saveCandidates()` menghapus `fileDataUrl` dari `localStorage`.)*
```json
{
  "id": "CND-1001",
  "name": "Andi Candera",
  "nationality": "Indonesia",
  "gender": "Male",
  "birthDate": "2000-04-12",
  "education": "undergraduate",
  "educationStatus": "graduated",
  "language": "Indonesian, English, Chinese",
  "yearsOfService": 9,
  "recommendedPosition": "Indonesia Pre sales",
  "recommendedCompany": "alauda",
  "entryTime": "2026-09-26 17:55:00",
  "email": "andi.candera@example.id",
  "phone": "+62 812-3456-7801",
  "whatsapp": "+62 812-3456-7801",
  "domicile": "Jakarta Selatan",
  "salaryExpectation": "IDR 35.000.000",
  "currentSalary": "IDR 28.000.000",
  "availability": "1 Month Notice",
  "ownerId": "USR-01",
  "ownerName": "Rina Wijaya",
  "skills": ["Kubernetes", "DevOps", "Solution Architecture", "Presales"],
  "tags": ["Mandarin fasih", "Enterprise Cloud"],
  "summary": "Senior Pre-Sales specialist with 9 years in enterprise cloud platforms.",
  "isUnviewed": true,
  "isDeleted": false,
  "cvVersions": [
    {
      "version": "v1.0",
      "fileName": "CV_Andi_Candera_2026.pdf",
      "fileSize": 154280,
      "fileType": "application/pdf",
      "fileKey": "cv_CND-1001_v1_1700000000000",
      "uploadedBy": "Rina Wijaya",
      "uploadedAt": "2026-09-26 17:55:00",
      "content": "Ringkasan teks CV..."
    }
  ],
  "workHistory": [
    {
      "role": "Senior Solutions Engineer",
      "company": "PT Cloud Aksara Nusantara",
      "period": "2021 - 2026",
      "desc": "Leading technical demonstrations and architecture designs."
    }
  ],
  "educationHistory": [
    {
      "degree": "Bachelor of Computer Science",
      "institution": "Institut Teknologi Bandung",
      "year": "2017"
    }
  ],
  "recommendations": [
    {
      "id": "REC-101",
      "company": "alauda",
      "position": "Indonesia Pre sales",
      "statusCode": 21,
      "consultantId": "USR-01",
      "consultantName": "Rina Wijaya",
      "timestamp": "2026-09-26 17:55:00",
      "notes": "Submitted profile to Client HR.",
      "isActive": true
    }
  ]
}
```

### B. Skema Lowongan Kerja Klien (`JobOrder`)
```json
{
  "id": "JOB-101",
  "title": "Senior Pre sales Specialist",
  "company": "alauda",
  "department": "Enterprise Cloud Solutions",
  "location": "Jakarta (Hybrid)",
  "salaryRange": "IDR 20,000,000 - 32,000,000",
  "experienceReq": "5+ Years",
  "educationReq": "Bachelor Degree",
  "tags": ["Kubernetes", "DevOps", "Bilingual", "Enterprise IT"],
  "description": "Lead technical discovery, solution architecture presentations, and POC delivery.",
  "postedDate": "2026-11-10",
  "status": "Active"
}
```

### C. Skema Wawancara Terjadwal (`InterviewRecord`)
*(Catatan: `INITIAL_SCHEDULED_INTERVIEWS = []` kosong secara default dan `getStoredInterviews()` menjaga array kosong saat semua jadwal dihapus. Link virtual room divalidasi dengan `isValidHttpUrl()` dan ekspor `.ics` memakai `escapeIcsText()` standar RFC-5545.)*
```json
{
  "id": "INT-1001",
  "candidateId": "CND-1001",
  "candidateName": "Andi Candera",
  "company": "alauda",
  "position": "Indonesia Pre sales",
  "round": "Round 1 - Technical Interview",
  "dateTime": "2026-11-20T14:00",
  "platform": "Google Meet",
  "interviewers": "David Chen (alauda HR), Kevin (Lead Architect)",
  "meetingLink": "https://meet.google.com/nk-demo-room",
  "notes": "Focus on Kubernetes multi-cluster networking.",
  "status": "Scheduled"
}
```

---

## 6. Standar Dialog Kustom & Zero Native Browser Dialogs

Platform mengeliminasi 100% dialog bawaan peramban (`alert()`, `confirm()`, dan `prompt()`):
1. **Glassmorphism Backdrop & Centered Overlay**:
   - Seluruh modal menggunakan `<dialog>` modern dengan efek *frosted blur* (`backdrop-filter: blur(8px) saturate(180%)`), bayangan elevasi dalam, dan sudut melengkung `18px`.
2. **Komponen Pengganti Dialog & Guard (`src/js/modules/ui-dialogs.js`)**:
   - `showAlertDialog({ title, message, type })`: Pemberitahuan sistem dengan ikon tematik (sukses, peringatan, bahaya).
   - `showConfirmDialog({ title, message, type, confirmText, cancelText })`: Konfirmasi aksi penting (reset database, hapus kandidat, hapus lowongan, batch archive).
   - `showInputDialog({ title, message, fields, confirmText, cancelText, type })`: Dialog input kustom pengganti `window.prompt()` dengan array `fields` (`input`, `select`, `textarea`), error inline `aria-live="assertive"`, timer tutup aman (`closeDialogSmooth` + `cancelPendingDialogClose`), serta pemulihan fokus keyboard. Digunakan pada:
     - Input alasan penolakan CV klien (Kode 19).
     - Input alasan kegagalan kandidat (Kode 29, 39, 49, 90).
     - Input tanggal mulai kerja resmi saat penerimaan penawaran kerja (Kode 31) dengan validasi format ISO (`YYYY-MM-DD`).
     - Input penambahan label massal (*Batch Tagging*).
     - Input justifikasi pengajuan berulang (*Batch Recommend*).

---

## 7. Penanganan Berkas & Parser Dokumen (CSV & CV File Parser)

### Parser CSV Standar RFC-4180 (`src/js/modules/rules-csv.js`)
Fungsi `splitCsvRecords(csvText)`, `parseCsvLine(line)`, `escapeCsvCell(val)`, dan `processCsvData(csvText)` mengurai serta mengekspor CSV secara aman:
- Mendukung kolom kutip ganda (`"..."`) berisi koma maupun baris ganda (*multi-line fields*).
- Menetralkan injeksi formula spreadsheet (`=`, `+`, `-`, `@`) saat ekspor dengan awalan `'`, dan mengembalikan nomor telepon `+62...` secara utuh saat impor ulang.
- Menjaga angka `0` untuk *years of service* tanpa tertimpa nilai default, serta menghasilkan ID unik `CND-...` dan `REC-...-${i}` per baris.

### Validasi Ekstensi, Keamanan Data URL & Penyimpanan CV (`src/js/modules/ui-dialogs.js`)
- `isSupportedCvFile(fileName)` mengizinkan ekstensi `.pdf`, `.docx`, `.doc`, `.txt`, `.md`, `.rtf`.
- `isSafePdfDataUrl(url)` & `isSafeCvDataUrl(url)` memvalidasi prefix MIME aman sebelum dirender ke `<iframe id="cvPdfViewerFrame" referrerpolicy="no-referrer">` atau dibuka ke tab baru (`noopener,noreferrer`).
- Biner file disimpan di IndexedDB `CvFileDB` (`NextKerjaFileDB` / `cvFiles`) dan dihapus dari payload `localStorage` oleh `saveCandidates()`.

### Mesin Ekstraksi & Auto-Fill CV Berbasis Seksi (*Section-Aware CV Parser*)
Fungsi `extractTextFromCvFile(file)`, `parseCvTextToStructuredData(rawText, fileName)`, dan `autoFillAddCandidateForm(extracted, sourceLabel)` mendukung tata letak CV ATS maupun kreatif berbahasa Indonesia, Inggris, dan Mandarin:
1. **Rekonstruksi Baris PDF Presisi**: Pengelompokan koordinat vertikal berbasis toleransi (`≤ 3.5px`) dan penghitungan jarak horizontal antar token teks untuk mencegah kata, email, atau tanggal terpotong saat membaca `.pdf` melalui `pdf.js`.
2. **Pemisahan Seksi Otomatis (`splitCvIntoSections`)**: Memisahkan teks CV ke dalam blok `header`, `summary`, `education`, `experience`, `courses`, `skills`, `languages`, dan `projects` agar tanggal pendidikan/kursus tidak mencemari masa kerja dan kata insidental pada deskripsi kerja tidak membajak posisi kandidat.
3. **Prioritas Deteksi Posisi**: Mengutamakan label eksplisit (`Posisi`/`Target Position`/`Role`), diikuti *headline* di bawah nama kandidat, lalu posisi terbaru pada `workHistory`, pencocokan `masterPositions`, dan terakhir skor berbobot kata kunci (*weighted keyword scoring*).
4. **Kalkulasi Masa Kerja & Riwayat Kerja Akurat**: Mendukung rentang `Bulan YYYY - Bulan YYYY` (ID/EN) maupun `YYYY - Present/Sekarang`, menggabungkan interval tumpang tindih (`computeUniqueExperienceFromRanges`), serta mengekstrak daftar `workHistory` lengkap beserta deskripsi tanggung jawab.
5. **Pendidikan (D3/D4, S1, S2, S3 + Status), Bahasa, Keahlian & Ringkasan**:
   - Jenjang pendidikan mendukung `Diploma (D3 / D4)`, `Sarjana (S1)`, `Magister (S2)`, dan `Doktor (S3)` dengan deteksi status `Lulus (Graduated)` vs `Sedang Berjalan (On Progress)` (mis. S1 lulus, S2 sedang berjalan) serta format institusi prefiks (`Universitas ...`, `Institut ...`) maupun sufiks (`... University`, `... Institute`).
   - Deteksi bahasa mencakup kata kunci eksplisit, sertifikasi (`TOEFL`, `IELTS`, `TOEIC`, `LIA`, `HSK`, `JLPT`, `TOPIK`), dan inferensi bahasa prosa CV.
   - Pencocokan skill aman terhadap karakter simbol (`C#`, `C++`, `UI/UX`, `.NET`, `Node.js`) ditambah pembacaan langsung daftar di seksi `Skills`/`Tools`.
   - Ringkasan profesional menangkap blok `Summary/Profile` maupun paragraf pembuka tanpa judul di bawah kontak.
6. **Reset Bersih, Perusahaan Tujuan Opsional & Transparansi Kolom Kosong**:
   - `#formAddCandidate` di-reset penuh saat modal dibuka (`openAddCandidateModal`); kolom `Perusahaan Tujuan` (`#addCompanySelect`) default kosong (*opsional*) saat unggah CV agar tidak otomatis memilih klien pertama kecuali disebutkan eksplisit di CV.
   - Kolom yang tidak tercantum di CV (seperti Tanggal Lahir atau Jenis Kelamin) dibiarkan kosong alih-alih memakai nilai *hardcoded* lama, dan lencana ringkasan (`#cvParseExtractedPills`) menampilkan daftar kolom yang perlu diisi manual.

---

## 8. Persistensi Status, URL Deep-Linking & Transisi Tampilan

1. **Sinkronisasi Parameter URL**:
   Fungsi `syncFiltersToUrl()` dan `restoreFiltersFromUrl()` menjaga status navigasi di URL peramban:
   - Tampilan aktif (`?view=clientList`, `?view=resumeLib`, `?view=interviewCalendar`, dll.).
   - Subtab aktif (`&subtab=jobs` vs `&subtab=clients`).
   - Kata kunci pencarian, filter nama, dan tab tahapan seleksi.
   - Status tetap utuh saat halaman direfresh (*full page reload*).
2. **Safe View Transitions**:
   Pemanfaatan Document View Transitions API (`document.startViewTransition`) dilengkapi penanganan *error catch* pada `transition.ready`, `transition.updateCallbackDone`, dan `transition.finished` guna mencegah `AbortError` saat pengguna beralih menu dengan cepat.

---

## 9. Standar Centering & Keselarasan Tombol (Flex Centering Standard)

Untuk menjamin kenyamanan visual pada seluruh resolusi layar:
1. **Aturan Dasar Tombol**:
   Semua elemen tombol interaktif (`:where(button)`, `.btn-solid`, `.btn-outlined`, `.stage-tab`, `.op-btn`) wajib menggunakan:
   ```css
   display: inline-flex;
   align-items: center;
   justify-content: center;
   text-align: center;
   line-height: 1;
   vertical-align: middle;
   box-sizing: border-box;
   ```
2. **Penyelarasan Komponen Toolbar**:
   Input teks, selektor dropdown, dan tombol aksi pada toolbar pencarian memiliki tinggi seragam (32px pada desktop) dan dibungkus dalam wadah flex dengan `align-items: center` untuk memastikan sumbu vertikal sejajar sempurna (selisih atas-bawah = 0px).

---

## 10. Arsitektur Modul & Protokol Verifikasi Kualitas (QA Verification)

### Modularisasi Skrip (Offline `file://` Compatible)
Aplikasi dimuat sebagai `<script defer>` klasik berurutan (tanpa `type="module"` agar tetap bisa dibuka langsung via protokol `file://` maupun `http://127.0.0.1:3000`):
1. `src/js/data.js` — `I18N` (`en` / `id`), `STATUS_CODES`, `ALL_COLUMNS`, `STORAGE_KEYS`, `INITIAL_*`, `PRESET_DEMO_*`, `calculateAge`, `computeCandidateBadge`, `save*`/`getStored*`.
2. `src/js/modules/ui-dialogs.js` — `escapeHtml`, sanitizers/validators, `triggerBlobDownload`, `CvFileDB` (IndexedDB), serta dialog `<dialog>` kustom (`showConfirmDialog`, `showAlertDialog`, `showInputDialog`).
3. `src/js/modules/rules-csv.js` — Mesin 6 aturan rekomendasi ulang (`evaluateRecRepeatRules`), modal pengulangan, dan parser/ekspor CSV RFC-4180.
4. `src/js/modules/cv-parser.js` — Ekstraksi PDF (`pdf.js` + fallback), DOCX, & Section-Aware CV Auto-Fill.
5. `src/js/app.js` — State global, event delegation, render tabel/kanban/kalender/offer/warranty/analitik/portal klien.

### Protokol Pengujian Kualitas
Integritas aplikasi diverifikasi sebelum setiap commit melalui pengecekan terotomasi berbasis Node.js (`node --check` + VM test harness + parity/server test):
- **Syntax & Build Check**: `node --check` pada `server.js`, `src/js/data.js`, `src/js/modules/*.js`, dan `src/js/app.js`.
- **Unit & Regression Tests (VM)**: Mencakup `calculateAge`, `getStoredInterviews`, 6 kondisi `evaluateRecRepeatRules` + `subtractMonthsSafe`, injeksi/impor CSV RFC-4180, `parseMonthlySalaryIDR`, `escapeIcsText`, `changeCalendarMonth`, isolasi perusahaan Client HR, kunci arsip `40`/`41`, hardening `importFullDatabaseJson`, `formatEducationLabel` S1–S3, `splitCvIntoSections`, `allowEmptyCompany`, serta paritas key `I18N` (`en` ≡ `id`, 0 duplikat).
- **Parity, Keamanan & Live Server Check**: Paritas `index.html` ↔ `src/index.html` dan `tutorial.html` ↔ `src/tutorial.html`, validasi kurung CSS + token WCAG/tablet scroll, nol emoji/inline `onclick` dinamis, serta verifikasi HTTP server `127.0.0.1:3000` (`200` publik, `403` berkas internal & dotfiles) dan staging `_site` di `.github/workflows/deploy-pages.yml`.
