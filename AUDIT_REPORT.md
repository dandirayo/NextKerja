# Full Repository Audit Report — NextKerja

**Tanggal Audit Awal:** 2026-12-18 (Update Progres: 2026-12-26)  
**Repositori:** `/data/data/com.termux/files/home/github/NextKerja` (Baseline `fbfb828` → Hardened v3.0)  
**Status Saat Ini:** **Fase 1, Fase 2, Tablet/DeX Scroll Fix, Fase 3, Fase 4 (CSP + Personal Mode + Performa + Playwright E2E Audit), & Sinkronisasi `.md` SELESAI (100% Terverifikasi)**.

---

## 1. Ringkasan Eksekutif & Inventaris File

### Ringkasan Temuan per Prioritas

| Prioritas | Jumlah Temuan Utama | Fokus Risiko |
| :--- | :---: | :--- |
| **Critical** | **8** | Stored XSS (`onclick` & PDF `<iframe>`), `server.js` path traversal prefix collision, base64 CV memenuhi `localStorage`, focus ring WCAG 1.26:1, OS Dark Mode rusak, mobile dropdown terpotong, z-index backdrop salah. |
| **High** | **26** | Unescaped `innerHTML`, `javascript:` URL scheme, unvalidated JSON restore, ZIP/PDF decompression bomb, `server.js` expose `.git`/crash `URIError`, GitHub Pages deploy seluruh root, bug PDF IndexedDB/Dialog/6-Rules/CSV/ICS/Calendar/Kanban/Batch/Warranty, kontras `--text-muted` & tombol, 205 `!important`, zero `<h1>` & keyboard a11y, CDN tanpa SRI. |
| **Medium** | **28** | Duplikasi kode & HTML root vs `src/`, 484 inline `style`, 73 inline `onclick`, 59 emoji melanggar kebijakan zero-emoji, brand leak (`Eduplex`/`TT-OFFER`), drift i18n EN/ID & klaim `zh` fiktif, full re-render tanpa debounce, incomplete `prefers-reduced-motion`, missing `rel="noopener noreferrer"`. |
| **Low** | **13** | Monolit CSS 4.921 baris & z-index sprawl (14 layer), token `--radius-xl` tak terpakai, 35+ SVG duplikat, file `.gitkeep` usang, dead CSS `.qa-box`, komentar/metadata basi. |

### Inventaris Lengkap 18 File yang Diaudit (100% Dibaca)

| # | File | Baris | Ukuran (Bytes) | Status |
|---:|---|---:|---:|:---:|
| 1 | `.editorconfig` | 15 | 212 | Audited 100% |
| 2 | `.github/workflows/deploy-pages.yml` | 34 | 699 | Audited 100% |
| 3 | `.gitignore` | 72 | 778 | Audited 100% |
| 4 | `README.md` | 76 | 4.769 | Audited 100% |
| 5 | `docs/.gitkeep` | 0 | 0 | Audited 100% |
| 6 | `docs/PRD.md` | 268 | 17.729 | Audited 100% |
| 7 | `docs/blueprint-perencanaan.md` | 80 | 11.860 | Audited 100% |
| 8 | `docs/core.md` | 260 | 15.279 | Audited 100% |
| 9 | `index.html` | 1.963 | 120.918 | Audited 100% |
| 10 | `package.json` | 18 | 381 | Audited 100% |
| 11 | `server.js` | 65 | 1.814 | Audited 100% |
| 12 | `src/.gitkeep` | 0 | 0 | Audited 100% |
| 13 | `src/css/style.css` | 4.921 | 106.839 | Audited 100% |
| 14 | `src/index.html` | 1.963 | 120.906 | Audited 100% |
| 15 | `src/js/app.js` | 8.142 | 336.901 | Audited 100% |
| 16 | `src/js/data.js` | 1.774 | 79.052 | Audited 100% |
| 17 | `src/tutorial.html` | 1.508 | 62.335 | Audited 100% |
| 18 | `tutorial.html` | 1.508 | 62.335 | Audited 100% |
| | **TOTAL** | **22.667** | **942.807** | **18/18 (100%)** |

---

## 2. Pilar 1 — Desain, UI/UX & Anti-Slop Audit

### 2.1 Breakdown Sistem Desain Saat Ini (`src/css/style.css`)

- **Palet Warna Inti (`src/css/style.css:8-162`)**:
  - **Canvas & Surface**: Light `#f5f6fa` / `#ffffff` / `#f8f9fd` / `#f1f3f9`; Dark `#0d1017` / `#161922` / `#1c202d` / `#222737`.
  - **Sidebar**: Selalu gelap `#161922` (Light) / `#11131a` (Dark).
  - **Teks**: `--text-primary` `#161922` (17.55:1) / `#f3f4f6` (15.95:1); `--text-secondary` `#5b6271` (6.12:1) / `#9ca3af` (6.91:1); `--text-muted` `#8c94a6` (**3.04:1 FAIL**) / `#6b7280` (**3.63:1 FAIL**).
  - **Brand Accent**: Neon Lime `--brand-primary: #ccf535` (dengan teks `--brand-primary-text: #121603`, 14.61:1) & `--brand-soft-text: #486000` (Light) / `#d4f938` (Dark).
  - **Warna Hardcoded di Luar Token**: Gradien lime `#d8ff3e → #b5e818` (`L541, 1292, 1488, 4126`), Tailwind Blue `#1e3a8a → #2563eb` (`L2833, 3123`), Google Blue `#1a73e8` / `#8ab4f8` (`L4283, 4304, 4317`), Emerald `#059669` (`L3092`), Coral `#ff6b4a` (`L909`), Red `#ef4444`/`#dc2626` (`L1316, 1358, 2444`).
- **Tipografi (`src/css/style.css:1, 65-66, 202-204`)**:
  - Font utama `Plus Jakarta Sans` (400–800) via `@import` (`L1`), mono untuk CV preview (`L66`), serif Georgia untuk `.esign-script` (`L3970`).
  - Skala ukuran belum bertoken (16+ angka acak dari `9.5px`, `10px`, `10.5px`, `11px`, `11.5px`, `12px`, `12.5px`, `13px`, `13.5px`, `15px`, `16px`, `17px`, `19px`, `26px`, `42px`).
- **Spacing, Radius & Breakpoints (`src/css/style.css:50-60, 167-174`)**:
  - Tidak ada token spacing; radius memakai `--radius-sm` (`8px`), `--radius-md` (`12px`), `--radius-lg` (`18px`), `--radius-xl` (`22px` — **tidak pernah dipakai**), `--radius-pill` (`9999px`), tetapi komponen tetap mencampur `3px`, `4px`, `6px`, `20px`.
  - Breakpoints: `<=1024px` (tablet off-canvas sidebar), `<=960px`, `<=767px` (mobile + bottom nav), `@container (width < 680px)` (tabel jadi kartu), `<=640px`, `<=600px`.

### 2.2 Temuan Desain, UI/UX & Anti-Slop

| Prioritas | Lokasi | Temuan & Dampak |
| :---: | :--- | :--- |
| **Critical** | `src/css/style.css:4494-4506, 4554, 4667` | **Focus Ring WCAG Fail (1.26:1 di Light Mode)**: `:focus-visible` memaksa `outline: 2px solid var(--brand-primary) !important` (`#ccf535`) di atas `#ffffff` (**1.26:1**, syarat WCAG 1.4.11 $\ge 3.0:1$), menimpa `CanvasText` di `L251-254`. Input `.currency-input-wrap` & `.joined-input` menghapus `outline: none !important`. |
| **Critical** | `src/css/style.css:70-111` vs 38 selector `[data-theme="dark"]` (`L638..4872`) | **OS Dark Mode Rusak**: Token berubah ke gelap via `prefers-color-scheme: dark`, tetapi 38 override komponen hanya menargetkan `[data-theme="dark"]`. Hasilnya saat OS gelap tanpa atribut `data-theme="dark"`, `.mobile-nav-item.active` (`L3848`, ~1.03:1), `.profile-tab-btn.active` (`L2649`, 1.00:1), `.inflow-bar-fill` (`L4043`), dan `.parse-extracted-badge` (`L3358`, 2.46:1) hampir tidak terbaca. |
| **Critical** | `src/css/style.css:3631` vs `L1656-1671` | **Mobile Dropdown Terpotong**: Pada `<=767px`, `.pipeline-bar` memakai `overflow: hidden !important` sehingga dropdown `.col-dropdown-menu` di dalamnya terpotong. |
| **Critical** | `src/css/style.css:399, 656, 3452` | **Bug Stacking Z-Index Off-Canvas**: `.sidebar-backdrop` (`z-index: 90`) berada di bawah `.top-header` (`z-index: 95`), sehingga saat sidebar terbuka di tablet/mobile (`<=1024px`), header tetap terang di atas backdrop. |
| **High** | `src/css/style.css:21, 81, 126, 909-911, 1316-1317, 1358, 2444, 3092` | **Kontras Teks & Tombol Gagal WCAG AA**: `--text-muted` gagal di Light (**3.04:1**) & Dark (**3.63:1**); `.notif-badge` `#fff` di `#ff6b4a` (**2.82:1**); `.btn-danger` `#fff` di `#ef4444`/`#f87171` (**2.77–3.76:1**); `.interview-join-btn` `#fff` di `#059669` (**3.77:1**); `--danger-dot` di `--danger-bg` (**4.28:1**); indikator garis/bar `#ccf535` di Light Mode (`<1.3:1`). |
| **High** | `index.html:227, 297, 299, 1038`; `tutorial.html:377, 609-1268`; `src/js/data.js:371, 466, 805, 900`; `src/js/app.js:1589-1590, 1896, 2428, 2432, 2866-2871, 5647-5676, 6851, 6983` | **59 Emoji Dekoratif Melanggar Kebijakan Zero-Emoji**: Meskipun `docs/core.md:15` & `README.md:33-34` mewajibkan 100% Inline SVG tanpa emoji, ditemukan 4 emoji di `index.html`, 32 di `tutorial.html`, 4 di `data.js`, dan 19 di `app.js` (`👋`, `📖`, `⚡`, `📋`, `📁`, `📄`, `📕`, `📘`, `🏢`, `📅`, `👉`, dll.). |
| **High** | `src/css/style.css:256-261` vs `L807, 1460, 1525, 1628, 1791-1807, 2229, 3188` | **Touch Target `< 44px` & Tombol Hover-Only**: Aturan `:where()` 44px kalah spesifisitas oleh puluhan tombol `18px–34px` (`!important`). `.btn-hide-col` (`18x18px`) tersembunyi `opacity: 0` sampai `:hover`, mustahil dipakai di tablet/HP dan keyboard. |
| **Medium** | `src/css/style.css:338, 632-642, 646-670, 2833, 3092, 3123, 4051, 4283, 4396` | **Pola AI-Slop & Inkonsistensi Brand**: Glow ambient `background-attachment: fixed` di `.app-shell`, `backdrop-filter` sia-sia di `.top-header` yang 100% opaque, neon hairline `.top-header::after`, neon glow shadow, serta tabrakan 5 gaya warna (Lime Eduplex, Tailwind Blue, Google Blue, Emerald, Coral). |
| **Medium** | `tutorial.html:610, 679, 715, 767, 875, 928, 1075, 1085, 1118, 1242`; `src/js/app.js:5769, 6003, 6006` | **Brand Leak, Markdown Mentah & Klaim Klise**: Teks `"khas Eduplex"` (`tutorial.html:1085`), `"TT-OFFER"` / `"tt-meet"` (`app.js:5769, 6006`), sintaks Markdown mentah (`` `#roleSelect` ``, `*override*`, `*bottleneck*`), serta klaim tidak akurat untuk app `localStorage` (`"ISO/SOC2"`, `"enkripsi database terisolasi"`, `"45% Faster Time-to-Hire"`). |
| **Medium** | `index.html` (200x), `src/js/app.js` (256x), `tutorial.html` (28x) | **484 Inline `style="..."` & 550 Baris `<style>` di `tutorial.html`**: Menghambat konsistensi tema Light/Dark (contoh: `app.js:2407` hardcode `background: #fff`, `app.js:5640` hardcode `#1a73e8`). |

---

## 3. Pilar 2 — Arsitektur & Kualitas Kode

| Prioritas | Lokasi | Temuan & Dampak |
| :---: | :--- | :--- |
| **High** | `index.html` & `src/index.html` (1.963L); `tutorial.html` & `src/tutorial.html` (1.508L) | **Duplikasi Penuh 4 File HTML**: `index.html` dan `src/index.html` hanya berbeda pada 3 path aset (`L23, 1960-1961`); `tutorial.html` dan `src/tutorial.html` identik 100%. Risiko drift tinggi setiap kali diedit. |
| **High** | `src/css/style.css` (205x `!important`, `L731/1215/4629`, `L1315/1357/2443`, `L1455/4817`, `L2128/2156`, `L149-153`) | **Utang Spesifisitas CSS (205 `!important`) & Rule Bertabrakan**: Banyak selector didefinisikan ulang dan saling timpa (`.data-table tbody th`, `.search-actions-group`, `.stage-tab`, `.btn-danger`, `.active-view-btn`, serta duplikat `--success-bg`/`--warning-bg` di `:root[data-theme="dark"]`). |
| **High** | `src/js/app.js:9-29, 591-598, 600-602, 5394-5700, 7850-7866, 8135-8142` | **Monolit 8.142 Baris, Global State & Override `window.alert`**: 21 variabel mutable global + 25+ fungsi diekspos ke `window.*` demi 73 inline `onclick`. Baris `591-598` menimpa `window.alert` sinkron dengan modal asinkron. |
| **High** | `src/js/app.js:4128`; `src/js/data.js:1481` | **Tanggal Hardcoded 2026**: Analytics inflow mengunci `["2026-05".."2026-11"]` (`app.js:4128`), dan `calculateAge()` mengunci `new Date("2026-11-16")` (`data.js:1481`). |
| **High** | `src/js/data.js:3, 69-87, 89-958, 1548-1556`; `README.md:20`; `docs/PRD.md:20, 59`; `docs/blueprint-perencanaan.md:75, 78` | **Drift Dokumentasi vs Implementasi**: Klaim dukungan bahasa Mandarin (`zh` / "Tri-lingual SELESAI") tidak ada di `data.js` (hanya `en` & `id`). Juga drift Single-User vs 5 user RBAC, 7 vs 8 stage tabs, 12 vs 13 kolom, dan skema `core.md` (`age`/`isDeleted`/`JOB-1001`) vs `data.js` (`cvVersions`/`JOB-101`). |
| **Medium** | `src/js/app.js:280-588, 1705/1748/2123, 2962/3463/3484, 5454-5537, 7521/7635, 7147/7438` | **Duplikasi Logika Besar**: 3 fungsi dialog (~150 baris), helper download Blob (3x), scoping client (3x), loop kalender (3x), submit Post/Edit Job (~70 baris), auto-close Code 31 (2x), dan SuperAdmin lockout guard (3x). |
| **Medium** | `src/js/app.js` (EN & ID hardcoded campuran di 60+ baris) & `src/js/data.js:316, 318, 492, 493, 750, 752, 926, 927, 820` | **Inkonsistensi i18n & Kunci Duplikat**: 4 kunci `I18N` duplikat saling menimpa (`btnDeleteJob`, `btnPublishJob` di `en` & `id`); `id.msgCandidateRejected` (`data.js:820`) kontradiktif (*"Lolos Seleksi CV Ditolak"*); `openInterviewDetailsModal` (`app.js:5637-5692`) 100% Indonesia sedangkan `renderInterviewAgendaList` di atasnya Inggris; puluhan teks modal/toast/rule tidak memakai `t()`. |
| **Medium** | `src/js/app.js:845, 972, 1017, 1701, 2111, 3773-3788` | **Magic Strings & Hardcoded IDs**: `'USR-AUL'`, `"Rina Wijaya"` (11 tempat), kunci `localStorage` di luar `STORAGE_KEYS`, serta target KPI `10/12/5/2`. |
| **Low** | `src/css/style.css:54, 211`; `tutorial.html:382-394`; `index.html:328`; `docs/.gitkeep`; `src/.gitkeep`; `package.json`; `.editorconfig`; `.gitignore` | **Dead Code & Repo Hygiene**: `--radius-xl` tak terpakai, `.qa-box` tak terpakai, `<div empty>` di `index.html:328`, 14 layer z-index tanpa token, file `.gitkeep` di folder berisi, aturan Python/Java tak terpakai di `.editorconfig`/`.gitignore`, deskripsi lama `"smart matchmaking"` di `package.json`. |

---

## 4. Pilar 3 — Fungsionalitas & Bug

| Prioritas | Lokasi | Temuan & Dampak |
| :---: | :--- | :--- |
| **High** | `src/js/app.js:2408, 2516` | **PDF Viewer IndexedDB Tidak Pernah Memuat File**: `<iframe src="">` membuat `pdfFrame.src` otomatis bernilai `window.location.href` (selalu truthy), sehingga kondisi `if (pdfFrame && !pdfFrame.src && activeCvObj.fileKey)` di `L2516` **selalu `false`**. PDF yang disimpan di `CvFileDB` tidak pernah di-hydrate ke viewer. |
| **High** | `src/js/app.js:265-278, 334-354, 404-426, 546-560` | **Race Condition Dialog Beruntun (`#customPromptModal`)**: Promise resolve langsung saat klik, sementara `closeDialogSmooth()` memanggil `dialog.close()` via `setTimeout(..., 180)`. Jika dialog ke-2 langsung dibuka setelah `await`, timeout dialog ke-1 menutup dialog ke-2 secara paksa. |
| **High** | `src/js/app.js:2999-3037, 3081-3099` | **Bug 6-Rule `evaluateRecRepeatRules` & Modal Repeat**: (1) `TypeError` jika `r.timestamp`/`company`/`position` null; (2) `setMonth` overflow akhir bulan; (3) beda zona waktu UTC vs lokal (WIB); (4) gagal cek `isFailed` bila `isActive` tidak `false`; (5) bandingkan nama konsultan secara ketat bukan `isConsultantMatch()`; (6) form `#recRepeatManagerCheck` & input tidak di-reset antar kandidat, dan clear company meninggalkan `submitBtn.disabled = true`. |
| **High** | `src/js/app.js:4273-4281` & `L3549, 3573, 3612` | **Bug CSV Export & Import**: `exportAnalyticsCsv` tidak meng-quote label berkoma (`"Pending Review (10, 11)"`) sehingga kolom rusak; `processCsvData` memecah `\n` sebelum parsing kutip, mengubah `0` tahun pengalaman menjadi `3`, dan menghasilkan ID `REC-...` duplikat dalam loop sinkron. |
| **High** | `src/js/app.js:5402-5405` & `L5937-5957` | **Bug Kalender & Ekspor `.ics`**: `changeCalendarMonth` memakai `setMonth` tanpa set tanggal ke `1` (melompati bulan di tgl 29–31); `downloadIcsCalendar` tidak meng-escape `,`, `;`, `\`, `\n` sesuai RFC 5545 (catatan multi-baris merusak file `.ics`) dan hardcode label `"WIB"` sementara ekspor memakai offset browser lokal. |
| **High** | `src/js/app.js:4515-4517, 4559-4561` | **Cross-Company Mutation di Client Portal**: Fallback `|| c.recommendations?.[0]` memungkinkan Client HR menyetujui/menolak rekomendasi milik perusahaan klien lain. |
| **High** | `src/js/app.js:5991, 6008, 6082, 6104, 6112, 7430, 7446` | **Bug Offer Letter & E-Sign**: Selalu menargetkan `recommendations[0]` (meski sudah gagal/tutup), `TypeError` jika `recommendations` undefined, dan `c.digitalSignature` disimpan global di kandidat sehingga offer perusahaan lain ikut tampil `"SIGNED & ACCEPTED"`. |
| **High** | `src/js/app.js:7275-7286` | **Bug Kanban Drag-and-Drop**: Drop ke kolom sendiri tetap memanggil `transitionCandidateStage` dan menurunkan status (mis. `21/31/41` turun ke `20/30/40`); `dragleave` tidak mengecek `!colEl.contains(e.relatedTarget)` sehingga dropzone berkedip. |
| **High** | `src/js/app.js:7933, 7963, 8025-8034` | **Bug Batch Operations**: `handleBatchTag` menyuntikkan tag palsu `["Siap Relokasi", "Verified"]`; `handleBatchArchive` memblokir `badge >= 40` (ikut mengunci status `49/90/91`); `handleBatchRecommend` menimpa `c.entryTime` asli dan membypass justifikasi Rule 3. |
| **High** | `src/js/app.js:7305-7313, 7338` | **Bug Kalkulasi Fee Warranty 10x Lipat**: `parseMonthlySalaryIDR` menghapus titik `.` sebelum mendeteksi `M`, sehingga `"25.5M"` dibaca `255.000.000` (10x); gaji kosong/`"Negotiable"` otomatis dianggap `25.000.000` IDR. |
| **High** | `src/js/data.js:1410-1453, 1701-1711` | **Interview Tidak Bisa Dihapus Total & Data Yatim**: `getStoredInterviews()` mengembalikan `INITIAL_SCHEDULED_INTERVIEWS` setiap kali array kosong, serta mem-preseed 3 interview untuk kandidat `CND-1001..1003` yang belum ada saat `INITIAL_CANDIDATES = []`. Skema `PRESET_DEMO_SCHEDULED_INTERVIEWS` juga tidak kompatibel dengan `INITIAL_SCHEDULED_INTERVIEWS`. |
| **High** | `tutorial.html:1334` | **Broken Anchor Link**: `<a href="#sec4">` di daftar isi manual tidak memiliki target `#sec4` (dokumen berhenti di `#sec3`). |
| **High** | `src/js/app.js:19, 1672, 1688, 1706, 1749, 2124, 2754, 2966, 3759` | **Risiko Runtime `TypeError` & `NaN`**: Akses `.toLowerCase()`, `.replace()`, `atob()` tanpa guard null; `undefined >= 0` menyembunyikan kandidat tanpa `yearsOfService`. |
| **Medium** | `index.html:1958-1961, 1651-1656`; `tutorial.html:837-838, 945, 1047, 1102` | **`defer` Mismatch, Form Tanpa `name`, & Instruksi Tutorial Usang**: `pdf.min.js`/`mammoth` memakai `defer` sementara `data.js`/`app.js` tidak; 12 `<form>` tanpa atribut `name`; tombol offer di luar `<form>`; skenario demo & nama menu sidebar di `tutorial.html` tidak cocok dengan `index.html`. |
| **Medium** | `src/js/data.js:44-55, 1490-1501, 1521-1774` | **Bug Storage, Shared Mutable Reference & Quota**: `getStored*()` mengembalikan referensi langsung `INITIAL_*`; 12 fungsi `save*()` menelan `QuotaExceededError` diam-diam; `migrateLegacyStorageKeys()` tidak menghapus key `temutalenta_*` lama; `computeCandidateBadge()` mengembalikan `recs[0]` tanpa cek timestamp. |
| **Medium** | `src/js/app.js:2772-2855, 4873, 5829, 5911-5918, 6236, 6531-6677, 7787-7847, 8108-8116` | **Edge Cases Lain**: `CvFileDB` tidak menangani `onblocked`/`onabort` & gagal permanen di `_dbPromise`; `resetAllDemoData()` memanggil `localStorage.clear()` tanpa hapus IndexedDB; Onsite interview membuat `<a href="Onsite Client Office">`; `markInterviewComplete` bisa menurunkan status `30/40` ke `21`; DOCX fallback gagal pada ZIP Data-Descriptor (Google Docs/LibreOffice); regex CV parser false-positive (`\bGo\b`, tanggal lulus jadi tanggal lahir); outreach fallback ke nomor HP dummy `"6281200000000"` & meng-encode `@` di `mailto:`; JSON backup tidak menyertakan `masterLanguages`/`masterCountries` & tidak memulihkan `auditLogs`. |

---

## 5. Pilar 4 — Performa & Optimasi

| Prioritas | Lokasi | Temuan & Dampak |
| :---: | :--- | :--- |
| **Critical** | `src/js/app.js:5286-5323, 5344` | **Full Base64 CV Disimpan di `localStorage`**: `handleApplyJobSubmit` menyimpan file ke `CvFileDB`, tetapi tetap menaruh `fileDataUrl` penuh di `newCand.cvVersions[0]` lalu menyimpannya ke `localStorage`. Satu CV PDF 2–4 MB dapat langsung memicu `QuotaExceededError`. |
| **High** | `src/js/app.js:1145-1158, 1298-1299, 3683-3696, 5089` | **Full Re-render 11 View & 0 Debouncing**: Setiap ketikan di 10+ filter input menjalankan `renderResumeTable()` penuh tanpa debounce; `renderAllViews()` merender ulang seluruh 11 panel (termasuk yang tersembunyi) di 16+ aksi. |
| **Medium** | `src/css/style.css:1, 291-295, 386..4198, 483-486, 2303-2304`; `tutorial.html:9` | **Render-Blocking Font & Layout-Thrashing CSS**: `@import` Google Fonts di `style.css:1` & `<link>` render-blocking di `tutorial.html:9`; 19 deklarasi `transition: all`; animasi `width`/`max-height` + `will-change: width` permanen pada `.app-sidebar`; `backdrop-filter` berat pada mobile GPU. |
| **Medium** | `src/js/app.js:1628-1641, 1794-1858, 2479-2662, 4070-4082, 6184, 6716-6731` | **DOM Thrashing & Forced Reflow**: `flashInputHighlight` memicu hingga 12x `void el.offsetWidth` beruntun saat autofill CV; edit kecil di modal profil membongkar ulang seluruh `innerHTML` (termasuk reload `<iframe>` PDF); `getAnalyticsStageSummary` memanggil `computeCandidateBadge()` 7x per kandidat. |
| **Low** | `index.html` (35+ SVG); `src/js/app.js:5461-5518, 5614-5617` | **Payload & Render Berlebih**: 35+ inline `<svg>` duplikat (bisa digabung `<symbol>` sprite); kalender memfilter `scheduledInterviews` 35–42x per render dan merender Grid + Agenda sekaligus. |

---

## 6. Pilar 5 — Keamanan & Best Practices

| Prioritas | Lokasi | Temuan & Dampak |
| :---: | :--- | :--- |
| **Critical** | `src/js/app.js:3953, 3970-3971, 5211` | **Stored XSS via `encodeURIComponent` di Single-Quoted `onclick`**: `encodeURIComponent()` tidak meng-encode tanda petik tunggal `'`. Nama perusahaan seperti `O'Reilly` atau payload `');alert(1)//` memutus string JS dan mengeksekusi kode arbitrer. |
| **Critical** | `src/js/app.js:2408` | **XSS / Attribute Injection pada `<iframe src>` PDF**: `activeCvObj.fileDataUrl` disisipkan langsung ke `src` tanpa validasi prefix `data:application/pdf;base64,` dan tanpa atribut `sandbox`. |
| **Critical** | `server.js:11, 30-37` | **Path Traversal Prefix Collision**: `if (!filePath.startsWith(ROOT))` tanpa `path.sep` mengizinkan akses direktori saudara berawalan sama (mis. `../NextKerja2/...`). |
| **High** | `server.js:11, 25, 30-56` | **Eksposur File Sensitif (`.git/config`, `server.js`) & DoS `URIError`**: `server.js` melayani seluruh isi repo (termasuk `/.git/HEAD`, `/.git/config`, `/server.js`, `/package.json`), dan `decodeURI()` tanpa `try/catch` membuat request seperti `/%ZZ` langsung mematikan server. |
| **High** | `.github/workflows/deploy-pages.yml:28-31` | **GitHub Pages Deploy Seluruh Root (`.`)**: Mempublikasikan `server.js`, `package.json`, `README.md`, `.editorconfig`, `.gitignore`, `docs/*` ke publik. |
| **High** | `src/js/app.js:1974-2037, 2140-2449, 2374-2418, 3813, 4210, 4340-4363, 5203-5207, 5465-5739, 6006, 7223-7371` | **Unescaped `innerHTML` & Inline Handler Injection**: Banyak field (`c.id`, `u.id`, `job.id`, `item.id`, `c.nationality`, `c.domicile`, `item.dateTime`, `fld.name`) disisipkan ke `innerHTML` / `onclick` tanpa `escapeHtml()`. |
| **High** | `src/js/app.js:5594, 5681, 5825` | **XSS via Skema URL `javascript:` di `meetingLink`**: `escapeHtml()` tidak memblokir `javascript:` / `data:` pada `<a href>`. Validasi `isValidHttpUrl` dilewati untuk Onsite dan bypass via JSON import. |
| **High** | `src/js/app.js:7819-7847` | **Unvalidated JSON Restore (Prototype Pollution & Lockout)**: Tidak ada validasi skema, batas ukuran, atau guard RBAC; `parsed.users = []` dapat mengunci akses admin dan `parsed.systemSettings` rentan `__proto__`. |
| **High** | `src/js/app.js:6242-6246, 6286-6291, 6347, 6787-6877` | **Unbounded Upload & Decompression Bomb**: Tidak ada batas ukuran file sebelum membaca ke memori maupun batas ukuran dekompresi `DecompressionStream` pada parser ZIP/PDF. |
| **High** | `src/js/app.js:3444-3462` | **CSV Formula Injection & Unescaped Quotes**: Nilai berawalan `=`, `+`, `-`, `@` (termasuk nomor `+62...`) tidak dinetralkan, dan 9 kolom tidak meng-escape `"`. |
| **High** | `index.html:1958-1959`; `src/js/app.js:6364-6366`; `tutorial.html:582, 1478` | **CDN Tanpa SRI & `target="_blank"` Tanpa `noopener`**: `pdf.min.js`, `pdf.worker.min.js`, dan `mammoth` dimuat tanpa `integrity`/`crossorigin`; `tutorial.html` membuka tab baru tanpa `rel="noopener noreferrer"`. |
| **Medium** | `server.js:24-59`; `src/js/app.js:1317, 2895, 2900, 3149, 3285, 3495, 4375-4507` | **Hardening Server & Guard RBAC**: `server.js` belum punya handler `stream.on('error')`, belum membatasi method HTTP (`GET`/`HEAD`), bind ke `0.0.0.0` alih-alih `127.0.0.1`, dan tanpa header keamanan (`nosniff`, `X-Frame-Options`, `CSP`). Handler mutasi di `app.js` tidak mengecek `activeUser.role`. |

---

## 7. Pilar 6 — SEO & Aksesibilitas (a11y)

| Prioritas | Lokasi | Temuan & Dampak |
| :---: | :--- | :--- |
| **High** | `index.html` (seluruh dokumen, `L339-596, 1641-1648, 1927`); `tutorial.html:1324-1326` | **Zero `<h1>` & Hierarki Heading Rusak**: `index.html` tidak punya satu pun `<h1>`; panel default `#panel-resumeLib` tanpa heading; modal melompat `<h2> → <h4>` dan memakai `<h3>` alih-alih `<h2>`. |
| **High** | `index.html:348, 350, 582, 590, 592, 620-629, 727, 757-760, 779, 869-899, 948-956, 1259, 1264, 1790, 1860` | **20+ Form Input & Tombol Simbol Tanpa Label**: Input pencarian, filter, pagination `<`/`>`, dan tombol `✕` tidak memiliki `<label>` maupun `aria-label`. |
| **High** | `index.html:48, 90, 144, 248, 288, 365, 474-507, 533, 1240-1254`; `tutorial.html:593-595, 1442-1445, 1494-1503` | **ARIA Rusak, Nested Interactive & Keyboard Trap**: `role="tablist"` tanpa `role="tab"`/`aria-selected`; dropdown/accordion tanpa `aria-expanded`; `<div role="button">` dropzone membungkus `<button>`; titik navigasi tutorial pakai `<div>` non-keyboard; `keydown` Spacebar membajak scroll & aktivasi tombol. |
| **High** | `src/js/app.js:280-588, 964-1030, 1628-1641, 1845-1858, 2040-2059, 3655-3677, 5465-5530` | **Elemen Non-Keyboard & Focus Loss**: `.gcal-cell`, `.gcal-event`, `.notif-item` memakai `<div>` tanpa `tabindex`/`role`/`keydown`; sidebar resizer hanya mouse; custom dialog tidak memulihkan fokus; re-render `innerHTML` membuang fokus keyboard ke `document.body`. |
| **Medium** | `src/css/style.css:1187-1196`; `src/js/app.js:4900, 5109-5121, 5575, 7237-7299` | **A11y Motion, Toast & Kanban**: `prefers-reduced-motion` hanya mematikan 2 animasi; `.toast-stack` tanpa `role="status"`/`aria-live="polite"`; tombol `✕` master data tanpa `aria-label`; link `href="javascript:void(0)"` alih-alih `<button>`. |
| **Medium** | `index.html:2, 642-961`; `tutorial.html:2, 1344, 1383` | **SEO Meta & Tabel A11y**: `<html lang="en">` tidak cocok dengan konten default Indonesia; `index.html` belum punya `canonical`, `og:image`, Twitter Card; `tutorial.html` belum punya `description`, `favicon`, `canonical`, OG/Twitter; 9 tabel statis tanpa `scope="col"` dan `<caption>`. |

---

## 8. Rencana Perbaikan Bertahap (Phased Fix Plan)

> **Catatan:** Kode aplikasi belum diubah. Setelah Anda menyetujui fase mana yang ingin dijalankan, eksekusi akan dilakukan bertahap dengan verifikasi `node --check`, smoke-test server, dan pemeriksaan diff sebelum commit.

### Fase 1 — Critical Security, Data Safety & Core UI Blockers — **[SELESAI]**
1. **Patch XSS & Validasi URL/Iframe (`src/js/app.js`)**: Ganti semua inline `onclick` dinamis (`renderClientCompaniesView`, `renderCareerPortal`, profil, kalender, user management) ke event delegation dengan `data-*` + `escapeHtml()`; validasi ketat prefix `data:application/pdf;base64,` pada PDF `<iframe>`; validasi skema `https?://` pada `meetingLink`.
2. **Harden `server.js`**: Fix path traversal (`path.relative`), blokir dotfiles & file non-publik (`/.git`, `/server.js`, `/package.json`, `/AUDIT_REPORT.md`), bungkus `decodeURIComponent` dengan `try/catch` (`400`), tambah `stream.on('error')`, batasi `GET`/`HEAD`, bind `127.0.0.1`, tambah security headers & MIME `.md`/`.pdf`/`.ics`/`.csv`.
3. **Stop Base64 CV di `localStorage` (`src/js/data.js`, `src/js/modules/ui-dialogs.js`, `src/js/app.js`)**: Simpan biner CV hanya di `CvFileDB` (IndexedDB), hapus `fileDataUrl` saat menyimpan ke `localStorage`, dan perbaiki bug loader `!pdfFrame.getAttribute("src")`.
4. **Fix 4 Blocker Visual/A11y Kritis + Scroll Tablet/DeX (`src/css/style.css`)**: Perbaiki warna `:focus-visible` di Light Mode (`--focus-ring: #121603`), sinkronkan seluruh dark override untuk `prefers-color-scheme: dark`, ubah `.pipeline-bar` mobile agar tidak memotong dropdown, naikkan `.sidebar-backdrop` di atas `.top-header`, dan perbaiki `flex: 1 0 auto` + `min-block-size` tabel agar Android Tablet/DeX bisa di-scroll mulus.

### Fase 2 — High Functional Bugs, CI/CD & Accessibility — **[SELESAI]**
1. **Perbaiki Bug Inti `app.js` & `data.js`**: Race condition `closeDialogSmooth`, 6-rule `evaluateRecRepeatRules` (`subtractMonthsSafe`, `parseLocalDateOnly`, `isConsultantMatch`), CSV quote & formula neutralization, RFC-5545 `.ics` escaping, `changeCalendarMonth` (set day `1`), Client Portal strict company filter, Offer Letter active-rec & per-rec signature, Kanban same-column guard, Batch ops (`40`/`41` only, jaga `entryTime`), Warranty `parseMonthlySalaryIDR`, `calculateAge()` real `new Date()`, `getStoredInterviews()` empty handling, dan validasi skema JSON restore.
2. **Perbaiki CI/CD & Keamanan Aset**: Update `.github/workflows/deploy-pages.yml` (`_site` staging publik-only); tambah SRI `integrity` SHA-384 + `crossorigin` + `defer` pada CDN & skrip lokal; tambah `rel="noopener noreferrer"` di `tutorial.html` & `window.open`; perbaiki broken anchor `#sec4` di `tutorial.html`.
3. **A11y & SEO Kritis**: Tambah `<h1>` & rapikan hierarki heading, lengkapi `<label>`/`aria-label`, ubah elemen klik `<div>` (Kalender, Notifikasi, Tutorial dots) menjadi `<button>` aksesibel keyboard, tambah `scope="col"` tabel, perbaiki `role="tab"`/`aria-expanded`/`aria-live`, dan lengkapi meta SEO + `<html lang="id">` sinkron.

### Fase 3 — Desain Anti-Slop, Arsitektur & Konsistensi i18n — **[SELESAI]**
1. **Eliminasi AI-Slop & Brand Leak**: Ganti emoji dekoratif UI (`index.html`, `tutorial.html`, `data.js`, `cv-parser.js`, `app.js`) dengan Inline SVG `aria-hidden="true"`, bersihkan `Eduplex`/`tt-meet-rec`/`ISO/SOC2`/`45% Faster`/Markdown mentah, naikkan kontras `--text-muted`, `.notif-badge`, `.btn-danger`, dan `.interview-join-btn` ke WCAG AA+, dan pastikan `.btn-hide-col` aksesibel via fokus & touch.
2. **Rapikan Arsitektur CSS & HTML**: Tambah token `--z-*`, hapus dead `.qa-box` & `--radius-xl`, hapus radial gradient ambient/filter berlebih, perluas `prefers-reduced-motion`, tambah kelas utilitas CV/badge/empty-state, dan jaga paritas HTML `root` ↔ `src/`.
3. **Modularisasi Aman `file://` & Sinkronisasi i18n/Docs**: Pecah `src/js/app.js` ke `src/js/modules/ui-dialogs.js`, `rules-csv.js`, dan `cv-parser.js` sebagai classic `<script defer>`, hapus 4 duplikat `I18N`, perbaiki `id.msgCandidateRejected`, konversi sisa 22 `onclick=` di `app.js`, dan sinkronkan seluruh berkas `.md` (`README.md`, `docs/core.md`, `docs/blueprint-perencanaan.md`, `docs/PRD.md`, `AUDIT_REPORT.md`).

### Fase 4 — Strict CSP, Mode Pribadi SuperAdmin, Performa & Playwright E2E Audit — **[SELESAI]**
1. **Strict CSP & Zero Inline Handlers**: Migrasi 31 inline `onclick=` di `index.html` ke event delegation `[data-action]` (0 inline `onclick`, 0 inline `<script>` lewat `src/js/theme-init.js`), penambahan `<meta http-equiv="Content-Security-Policy">` dan header `Content-Security-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy` di `server.js`.
2. **Mode Pribadi SuperAdmin (`usageMode: "personal"`)**: Default 1 akun pribadi (`AUL SuperAdmin`) dengan header bersih tanpa Role Switcher, dilengkapi toggle 1-klik ke **Mode Multi-User RBAC (4 Peran)** di *Settings*.
3. **Optimasi Performa**: Debounce `200ms` pada input live search (`#searchCandidateName`, `#searchKeyword`) dan *selective view rendering* di `renderSecondaryViews()`.
4. **Playwright Chromium E2E Audit & 19 Screenshot Asli**: Terverifikasi **0 console errors**, **0 page/CSP errors**, **0 horizontal overflow** di Desktop (`1440/1440`), Tablet (`1024/1024`), dan Mobile (`390/390`), serta 19 screenshot tersimpan di `docs/screenshots/`.
