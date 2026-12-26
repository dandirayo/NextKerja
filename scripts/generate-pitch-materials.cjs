/**
 * NextKerja Commercial Pitch Deck (.pptx) & Feature Guide Document (.docx) Generator
 * Embeds real Chromium screenshots from docs/screenshots/ into polished B2B deliverables.
 */
const path = require("path");
const fs = require("fs");

const SCRATCH_NODE_MODULES = "/data/data/com.termux/files/home/.gemini/antigravity-cli/brain/a0581c62-fcaf-40a3-a9c9-6a7bb3caf618/scratch/pitch-gen/node_modules";
const PptxGenJS = require(path.join(SCRATCH_NODE_MODULES, "pptxgenjs"));
const docxLib = require(path.join(SCRATCH_NODE_MODULES, "docx"));
const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType,
  Table, TableRow, TableCell, WidthType, BorderStyle, ImageRun, ShadingType
} = docxLib;

const ROOT = path.resolve(__dirname, "..");
const SHOTS_DIR = path.join(ROOT, "docs", "screenshots");
const PPTX_OUT = path.join(ROOT, "docs", "NextKerja_Product_Deck.pptx");
const DOCX_OUT = path.join(ROOT, "docs", "NextKerja_Feature_Guide.docx");

// NextKerja Brand Palette
const COLORS = {
  DARK: "161922",
  DARK_ALT: "1C202D",
  LIME: "CCF535",
  LIME_DARK: "486000",
  WHITE: "FFFFFF",
  BG_LIGHT: "F5F6FA",
  TEXT: "161922",
  MUTED: "5B6271",
  BORDER: "D9DEE8",
  SUCCESS: "15803D"
};

function shotPath(name) {
  const p = path.join(SHOTS_DIR, name);
  return fs.existsSync(p) ? p : null;
}

function addHeaderBar(slide, title, subtitle, pageNum) {
  slide.background = { color: COLORS.BG_LIGHT };
  // Top dark accent bar
  slide.addShape("rect", { x: 0, y: 0, w: 13.333, h: 0.92, fill: { color: COLORS.DARK } });
  // Lime vertical pill
  slide.addShape("rect", { x: 0.45, y: 0.22, w: 0.08, h: 0.48, fill: { color: COLORS.LIME } });
  slide.addText(title, {
    x: 0.65, y: 0.14, w: 10.8, h: 0.38,
    fontFace: "Calibri", fontSize: 20, bold: true, color: COLORS.WHITE
  });
  if (subtitle) {
    slide.addText(subtitle, {
      x: 0.65, y: 0.50, w: 10.8, h: 0.30,
      fontFace: "Calibri", fontSize: 11.5, color: "CBD5E1"
    });
  }
  // Brand pill right
  slide.addText("NextKerja ATS", {
    x: 11.4, y: 0.28, w: 1.5, h: 0.34, align: "right",
    fontFace: "Calibri", fontSize: 11, bold: true, color: COLORS.LIME
  });
  // Footer
  slide.addText(`NextKerja — Enterprise ATS & Resume Library  |  Slide ${pageNum}`, {
    x: 0.45, y: 7.12, w: 12.4, h: 0.28, align: "right",
    fontFace: "Calibri", fontSize: 9.5, color: COLORS.MUTED
  });
}

function addFeatureSlide(pptx, pageNum, { title, subtitle, bullets, screenshot, caption }) {
  const slide = pptx.addSlide();
  addHeaderBar(slide, title, subtitle, pageNum);

  const img = shotPath(screenshot);
  if (img) {
    // Left column: bullets card
    slide.addShape("roundRect", {
      x: 0.45, y: 1.15, w: 4.55, h: 5.75,
      fill: { color: COLORS.WHITE }, line: { color: COLORS.BORDER, pt: 1 }, rectRadius: 0.08
    });
    slide.addText("Keunggulan Utama", {
      x: 0.68, y: 1.35, w: 4.1, h: 0.35,
      fontFace: "Calibri", fontSize: 14, bold: true, color: COLORS.DARK
    });
    const bulletItems = bullets.map(b => ({
      text: b,
      options: { bullet: true, paraSpaceAfter: 9, fontFace: "Calibri", fontSize: 12, color: COLORS.TEXT }
    }));
    slide.addText(bulletItems, { x: 0.68, y: 1.78, w: 4.1, h: 4.9, valign: "top" });

    // Right column: framed screenshot
    slide.addShape("roundRect", {
      x: 5.2, y: 1.15, w: 7.68, h: 5.75,
      fill: { color: COLORS.WHITE }, line: { color: COLORS.BORDER, pt: 1 }, rectRadius: 0.08
    });
    slide.addImage({
      path: img,
      x: 5.34, y: 1.30, w: 7.40, h: 4.95,
      sizing: { type: "contain", w: 7.40, h: 4.95 }
    });
    if (caption) {
      slide.addText(caption, {
        x: 5.34, y: 6.38, w: 7.40, h: 0.38, align: "center",
        fontFace: "Calibri", fontSize: 10.5, italic: true, color: COLORS.MUTED
      });
    }
  } else {
    slide.addShape("roundRect", {
      x: 0.45, y: 1.15, w: 12.43, h: 5.75,
      fill: { color: COLORS.WHITE }, line: { color: COLORS.BORDER, pt: 1 }, rectRadius: 0.08
    });
    const bulletItems = bullets.map(b => ({
      text: b,
      options: { bullet: true, paraSpaceAfter: 10, fontFace: "Calibri", fontSize: 14, color: COLORS.TEXT }
    }));
    slide.addText(bulletItems, { x: 0.8, y: 1.5, w: 11.7, h: 5.0, valign: "top" });
  }
}

async function generatePptx() {
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  pptx.author = "AUL SuperAdmin (NextKerja)";
  pptx.title = "NextKerja — Enterprise ATS & Resume Library Product Deck";
  pptx.subject = "Penjelasan Fitur, Arsitektur, Keamanan & Arah Pengembangan NextKerja";

  // SLIDE 1: COVER
  {
    const slide = pptx.addSlide();
    slide.background = { color: COLORS.DARK };
    slide.addShape("rect", { x: 0, y: 0, w: 0.28, h: 7.5, fill: { color: COLORS.LIME } });
    slide.addShape("roundRect", {
      x: 0.85, y: 0.85, w: 2.8, h: 0.42,
      fill: { color: COLORS.LIME }, rectRadius: 0.2
    });
    slide.addText("ENTERPRISE ATS SUITE v3.0", {
      x: 0.85, y: 0.88, w: 2.8, h: 0.36, align: "center",
      fontFace: "Calibri", fontSize: 11, bold: true, color: COLORS.DARK
    });
    slide.addText("NextKerja", {
      x: 0.85, y: 1.55, w: 7.0, h: 1.0,
      fontFace: "Calibri", fontSize: 48, bold: true, color: COLORS.WHITE
    });
    slide.addText("Platform Applicant Tracking System (ATS)\n& Pustaka Resume Modern Offline-First", {
      x: 0.85, y: 2.65, w: 6.5, h: 1.1,
      fontFace: "Calibri", fontSize: 20, color: "E2E8F0"
    });
    slide.addText(
      "Kelola database kandidat, cegah rekomendasi ganda dengan 6 aturan bisnis,\njadwalkan wawancara (.ics), terbitkan Offer Letter E-Sign, hingga pantau\ngaransi 90 hari — dalam satu sistem cepat, aman, dan responsif.",
      { x: 0.85, y: 3.95, w: 6.4, h: 1.3, fontFace: "Calibri", fontSize: 13.5, color: "94A3B8" }
    );
    slide.addText("Mode Default: Personal SuperAdmin (AUL SuperAdmin)  •  Siap Multi-User RBAC", {
      x: 0.85, y: 6.45, w: 7.5, h: 0.4,
      fontFace: "Calibri", fontSize: 11.5, bold: true, color: COLORS.LIME
    });
    const coverImg = shotPath("01-resume-lib-desktop-light.png");
    if (coverImg) {
      slide.addShape("roundRect", {
        x: 7.55, y: 1.15, w: 5.35, h: 4.85,
        fill: { color: COLORS.DARK_ALT }, line: { color: COLORS.LIME, pt: 1.5 }, rectRadius: 0.1
      });
      slide.addImage({
        path: coverImg,
        x: 7.70, y: 1.32, w: 5.05, h: 4.5,
        sizing: { type: "contain", w: 5.05, h: 4.5 }
      });
    }
  }

  // SLIDE 2: MASALAH & SOLUSI
  {
    const slide = pptx.addSlide();
    addHeaderBar(slide, "Tantangan Rekrutmen & Solusi NextKerja", "Mengapa tim rekrutmen & headhunter membutuhkan sistem terpusat", 2);

    const cards = [
      { h: "1. CV Tercecer & Sulit Dicari", p: "CV tersebar di WhatsApp, email, dan folder lokal tanpa filter terstruktur.", s: "Solusi: Resume Lib 12 kolom, filter lanjutan 10+ parameter, & pratinjau CV langsung di browser." },
      { h: "2. Risiko Rekomendasi Ganda", p: "Kandidat yang sama dikirim ulang ke klien yang sama merusak reputasi agensi.", s: "Solusi: Mesin 6 Aturan Anti-Duplikasi otomatis mendeteksi konflik klien & lintas konsultan." },
      { h: "3. Administrasi Lambat & Manual", p: "Input data CV, jadwal interview, offer letter, & garansi 90 hari dikerjakan terpisah.", s: "Solusi: Smart CV Parser offline, Kalender .ICS, Offer Letter E-Sign, & Warranty Tracker." },
      { h: "4. Biaya Server & Privasi Data", p: "ATS SaaS mahal per kursi dan data CV tersimpan di server pihak ketiga.", s: "Solusi: Arsitektur Offline-First (nol biaya server) untuk pribadi, siap scale ke Cloud Multi-User." }
    ];

    cards.forEach((c, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = 0.45 + col * 6.32;
      const y = 1.2 + row * 2.88;
      slide.addShape("roundRect", {
        x, y, w: 6.08, h: 2.65,
        fill: { color: COLORS.WHITE }, line: { color: COLORS.BORDER, pt: 1 }, rectRadius: 0.08
      });
      slide.addShape("rect", { x, y, w: 6.08, h: 0.09, fill: { color: COLORS.LIME } });
      slide.addText(c.h, { x: x + 0.25, y: y + 0.22, w: 5.6, h: 0.38, fontFace: "Calibri", fontSize: 15, bold: true, color: COLORS.DARK });
      slide.addText(c.p, { x: x + 0.25, y: y + 0.68, w: 5.6, h: 0.72, fontFace: "Calibri", fontSize: 12, color: COLORS.MUTED });
      slide.addText(c.s, { x: x + 0.25, y: y + 1.48, w: 5.6, h: 0.95, fontFace: "Calibri", fontSize: 12, bold: true, color: COLORS.LIME_DARK });
    });
  }

  // SLIDE 3: ALUR END-TO-END
  {
    const slide = pptx.addSlide();
    addHeaderBar(slide, "Alur Kerja End-to-End (17 Kode Status Pipeline)", "Satu alur terukur dari akuisisi CV hingga lulus probation 90 hari", 3);

    const stages = [
      { code: "0", name: "New", desc: "Input manual, Smart CV Parser, Impor CSV, atau Career Portal" },
      { code: "10–12", name: "Screening", desc: "Kirim ke klien (10), Ditinjau (11), CV Lolos (12) + 6-Rule Guard" },
      { code: "20–22", name: "Interview", desc: "Kalender Bulanan/Agenda, Link Meet/Zoom, & Ekspor .ICS" },
      { code: "30–31", name: "Offer", desc: "Offer Letter resmi siap PDF + E-Signature (Auto-close paralel)" },
      { code: "40–41", name: "Entry", desc: "Onboard kerja, estimasi Fee 18%, & Garansi Probation 90 hari" }
    ];

    stages.forEach((st, i) => {
      const x = 0.45 + i * 2.52;
      slide.addShape("roundRect", {
        x, y: 1.65, w: 2.34, h: 3.35,
        fill: { color: COLORS.WHITE }, line: { color: COLORS.BORDER, pt: 1 }, rectRadius: 0.08
      });
      slide.addShape("roundRect", {
        x: x + 0.22, y: 1.9, w: 1.9, h: 0.55,
        fill: { color: COLORS.DARK }, rectRadius: 0.08
      });
      slide.addText(`Kode ${st.code}`, {
        x: x + 0.22, y: 1.96, w: 1.9, h: 0.42, align: "center",
        fontFace: "Calibri", fontSize: 15, bold: true, color: COLORS.LIME
      });
      slide.addText(st.name, {
        x: x + 0.18, y: 2.65, w: 1.98, h: 0.42, align: "center",
        fontFace: "Calibri", fontSize: 16, bold: true, color: COLORS.DARK
      });
      slide.addText(st.desc, {
        x: x + 0.18, y: 3.15, w: 1.98, h: 1.6, align: "center",
        fontFace: "Calibri", fontSize: 11.5, color: COLORS.MUTED
      });
    });

    slide.addShape("roundRect", {
      x: 0.45, y: 5.35, w: 12.43, h: 1.35,
      fill: { color: COLORS.DARK }, rectRadius: 0.08
    });
    slide.addText("Kontrol Kode Gagal & Tata Kelola (19, 29, 39, 49, 90, 91 Blacklist)", {
      x: 0.72, y: 5.52, w: 11.9, h: 0.35,
      fontFace: "Calibri", fontSize: 13.5, bold: true, color: COLORS.LIME
    });
    slide.addText(
      "Setiap penolakan/kegagalan mewajibkan pengisian alasan evaluasi melalui dialog kustom dan tercatat otomatis di Audit Log. Status Blacklist (91) terkunci khusus Manager/SuperAdmin dan memblokir seluruh rekomendasi di masa depan.",
      { x: 0.72, y: 5.92, w: 11.9, h: 0.65, fontFace: "Calibri", fontSize: 11.5, color: "E2E8F0" }
    );
  }

  // SLIDES 4–12: FEATURE SLIDES WITH REAL SCREENSHOTS
  addFeatureSlide(pptx, 4, {
    title: "Pustaka Resume Enterprise (Resume Lib)",
    subtitle: "Pusat database kandidat dengan pencarian cepat, filter lanjutan & 8 tab pipeline",
    bullets: [
      "12 kolom data standar ATS dengan pengurutan multi-kolom dan paginasi fleksibel.",
      "Preset 1-klik: Ringkas (5 kolom inti tanpa scroll horizontal) atau Lengkap (12 kolom).",
      "Pencarian nama & kata kunci real-time (debounced 200ms) + filter lanjutan 10+ parameter.",
      "Operasi massal (Batch Recommend, Batch Tag, Batch Archive) dengan proteksi kode 40/41.",
      "Dwibahasa instan (Indonesia / English) serta Dual Theme (Light & Dark Mode)."
    ],
    screenshot: "01-resume-lib-desktop-light.png",
    caption: "Tampilan Desktop Resume Lib — Mode Pribadi (AUL SuperAdmin), Light Mode"
  });

  addFeatureSlide(pptx, 5, {
    title: "Dark Mode WCAG AA+ & Tampilan Ringkas",
    subtitle: "Nyaman dipakai berjam-jam dengan kontras tinggi & kustomisasi kolom",
    bullets: [
      "Mendukung Dark Mode eksplisit maupun deteksi otomatis tema sistem operasi (OS Auto).",
      "Seluruh teks, tombol, dan focus ring memenuhi standar kontras WCAG AA+.",
      "Mode Ringkas menampilkan 5 kolom prioritas agar fokus saat screening cepat.",
      "Kolom dapat disembunyikan langsung dari header dan preferensi tersimpan otomatis."
    ],
    screenshot: "02-resume-lib-desktop-dark.png",
    caption: "Tampilan Dark Mode — Kontras tinggi dengan aksen Lime & Dark Slate"
  });

  addFeatureSlide(pptx, 6, {
    title: "Papan Kanban Visual & Pipeline Drag-and-Drop",
    subtitle: "Pantau pergerakan kandidat lintas 7 tahapan rekrutmen secara intuitif",
    bullets: [
      "Beralih antara Tampilan Tabel dan Papan Kanban dalam 1 klik dari header.",
      "Pindahkan kandidat antar tahap via Drag-and-Drop maupun kontrol keyboard.",
      "Dilengkapi guard anti-downgrade agar status lanjutan tidak turun secara tak sengaja.",
      "Badge kode dua digit terhitung otomatis dari seluruh riwayat rekomendasi kandidat."
    ],
    screenshot: "04-kanban-board.png",
    caption: "Papan Kanban Visual lintas 7 tahapan pipeline rekrutmen"
  });

  addFeatureSlide(pptx, 7, {
    title: "Detail Profil Kandidat & Penampil CV Multi-Versi",
    subtitle: "4 sub-tab terintegrasi dengan penyimpanan biner CV di IndexedDB",
    bullets: [
      "Ringkasan profil, kontak WhatsApp/Email, ekspektasi gaji, tag, & catatan internal.",
      "Editor inline riwayat pengalaman kerja & pendidikan tanpa pindah halaman.",
      "Pratinjau dokumen PDF/teks langsung di dalam modal + dukungan multi-versi CV.",
      "Biner CV disimpan aman di IndexedDB (NextKerjaFileDB) agar browser tetap cepat."
    ],
    screenshot: "05-candidate-profile-modal.png",
    caption: "Modal Detail Profil Kandidat — 4 Sub-Tab & Riwayat Rekomendasi"
  });

  addFeatureSlide(pptx, 8, {
    title: "Smart CV Upload & Section-Aware Auto-Fill",
    subtitle: "Ekstraksi teks CV otomatis secara offline dari PDF, DOCX, DOC, TXT",
    bullets: [
      "Membaca berkas .PDF, .DOCX, .DOC, .TXT, .MD, dan .RTF langsung di browser.",
      "Pemisahan seksi otomatis (Header, Summary, Education, Experience, Skills, Languages).",
      "Deteksi jenjang pendidikan (D3/D4/S1/S2/S3 + status kelulusan) & total pengalaman.",
      "Indikator transparan menandai kolom yang sudah terisi otomatis vs perlu dicek manual."
    ],
    screenshot: "06-add-candidate-cv-parser.png",
    caption: "Modal Tambah Kandidat dengan Smart CV Upload & Auto-Fill Parser"
  });

  addFeatureSlide(pptx, 9, {
    title: "Perusahaan Klien & Portal Lowongan (Career Portal)",
    subtitle: "Kelola mitra perusahaan, posting lowongan, dan terima lamaran mandiri",
    bullets: [
      "Direktori Perusahaan Klien lengkap dengan jumlah lowongan aktif & kandidat berjalan.",
      "Manajemen Job Order (+ Post Job Order, Edit, dan Hapus lowongan).",
      "Portal Karir terintegrasi: kandidat eksternal dapat melamar langsung ke lowongan.",
      "Lamaran baru otomatis masuk ke Resume Lib dengan status Kode 0 (New Candidate)."
    ],
    screenshot: "07-career-portal-jobs.png",
    caption: "Portal Lowongan Kerja Klien & Manajemen Job Order"
  });

  addFeatureSlide(pptx, 10, {
    title: "Kalender Wawancara & Ekspor .ICS (RFC-5545)",
    subtitle: "Penjadwalan terpadu bergaya Google Calendar dengan tautan meeting aman",
    bullets: [
      "Tampilan Kalender Bulanan dan Daftar Agenda yang mudah dipantau harian.",
      "Mendukung Google Meet, Zoom (validasi URL https://), maupun wawancara onsite.",
      "Ekspor 1-klik berkas .ics standar RFC-5545 ke Google Calendar / Outlook / Apple Calendar.",
      "Guard otomatis mencegah jadwal ganda pada kandidat yang sudah bekerja (Kode 40/41)."
    ],
    screenshot: "09-interview-calendar.png",
    caption: "Kalender Wawancara Kandidat — Tampilan Bulanan & Agenda"
  });

  addFeatureSlide(pptx, 11, {
    title: "Offer Letter E-Signature & Pelacak Garansi 90 Hari",
    subtitle: "Dari penerbitan surat penawaran hingga penagihan fee penempatan",
    bullets: [
      "Generator Offer Letter resmi siap cetak/PDF dengan tabel kompensasi & benefit.",
      "Tanda Tangan Digital (E-Sign) & tanggal mulai kerja wajib mengubah status ke Kode 31.",
      "Menawarkan penutupan otomatis rekomendasi paralel di perusahaan lain (Kode 90).",
      "Placement Fee & 90-Day Warranty Tracker menghitung estimasi fee (18%) & jatuh tempo garansi."
    ],
    screenshot: "10-offer-letter-esign.png",
    caption: "Generator Surat Penawaran Kerja Resmi & Tanda Tangan Digital (E-Sign)"
  });

  addFeatureSlide(pptx, 12, {
    title: "Analitik Funnel, Inflow & Audit Log",
    subtitle: "Keputusan berbasis data & jejak audit transparan setiap perubahan",
    bullets: [
      "Visualisasi Funnel Konversi kandidat dari New hingga Entry secara real-time.",
      "Grafik tren Monthly Talent Inflow, rincian alasan gagal, & performa konsultan.",
      "Ekspor laporan CSV aman dengan penetralan formula Excel/Spreadsheet.",
      "Log Audit mencatat setiap aksi penting beserta pelaku, entitas, dan stempel waktu."
    ],
    screenshot: "12-data-analysis-funnel.png",
    caption: "Dashboard Analisis Data — Funnel Rekrutmen & Distribusi Klien"
  });

  // SLIDE 13: MODE PRIBADI vs MULTI-USER RBAC
  {
    const slide = pptx.addSlide();
    addHeaderBar(slide, "Fleksibel: Mode Pribadi Dulu, Multi-User Kapan Saja", "Dirancang untuk pemakaian personal AUL SuperAdmin namun siap tumbuh menjadi tim", 13);

    const imgPersonal = shotPath("13-settings-personal-mode.png");
    const imgMulti = shotPath("14-settings-multiuser-rbac.png");

    // Left: Personal
    slide.addShape("roundRect", { x: 0.45, y: 1.15, w: 6.08, h: 5.75, fill: { color: COLORS.WHITE }, line: { color: COLORS.BORDER, pt: 1 }, rectRadius: 0.08 });
    slide.addText("Mode Pribadi — Single SuperAdmin (Default)", { x: 0.68, y: 1.32, w: 5.6, h: 0.36, fontFace: "Calibri", fontSize: 14, bold: true, color: COLORS.DARK });
    slide.addText("Header bersih tanpa Role Switcher, 1 akun penuh (AUL SuperAdmin), 100% privat di perangkat sendiri.", { x: 0.68, y: 1.70, w: 5.6, h: 0.55, fontFace: "Calibri", fontSize: 11, color: COLORS.MUTED });
    if (imgPersonal) {
      slide.addImage({ path: imgPersonal, x: 0.65, y: 2.35, w: 5.68, h: 4.3, sizing: { type: "contain", w: 5.68, h: 4.3 } });
    }

    // Right: Multi-User
    slide.addShape("roundRect", { x: 6.80, y: 1.15, w: 6.08, h: 5.75, fill: { color: COLORS.WHITE }, line: { color: COLORS.BORDER, pt: 1 }, rectRadius: 0.08 });
    slide.addText("Mode Multi-User RBAC (Aktifkan 1-Klik)", { x: 7.03, y: 1.32, w: 5.6, h: 0.36, fontFace: "Calibri", fontSize: 14, bold: true, color: COLORS.DARK });
    slide.addText("4 Peran siap pakai: SuperAdmin, Team Manager, Consultant, & Client HR Portal terisolasi.", { x: 7.03, y: 1.70, w: 5.6, h: 0.55, fontFace: "Calibri", fontSize: 11, color: COLORS.MUTED });
    if (imgMulti) {
      slide.addImage({ path: imgMulti, x: 7.00, y: 2.35, w: 5.68, h: 4.3, sizing: { type: "contain", w: 5.68, h: 4.3 } });
    }
  }

  // SLIDE 14: RESPONSIVE (DESKTOP, TABLET, MOBILE)
  {
    const slide = pptx.addSlide();
    addHeaderBar(slide, "Responsif Penuh: Desktop, Tablet/DeX & Mobile", "Teruji 0 horizontal overflow di seluruh ukuran layar", 14);

    const imgTab = shotPath("17-tablet-resume-lib.png");
    const imgMob = shotPath("18-mobile-resume-lib.png");
    const imgSide = shotPath("19-mobile-sidebar.png");

    if (imgTab) {
      slide.addShape("roundRect", { x: 0.45, y: 1.2, w: 6.2, h: 5.6, fill: { color: COLORS.WHITE }, line: { color: COLORS.BORDER, pt: 1 }, rectRadius: 0.08 });
      slide.addImage({ path: imgTab, x: 0.6, y: 1.35, w: 5.9, h: 4.85, sizing: { type: "contain", w: 5.9, h: 4.85 } });
      slide.addText("Tablet / Android DeX (1024px)", { x: 0.6, y: 6.32, w: 5.9, h: 0.32, align: "center", fontFace: "Calibri", fontSize: 11, bold: true, color: COLORS.DARK });
    }
    if (imgMob) {
      slide.addShape("roundRect", { x: 6.9, y: 1.2, w: 2.9, h: 5.6, fill: { color: COLORS.WHITE }, line: { color: COLORS.BORDER, pt: 1 }, rectRadius: 0.08 });
      slide.addImage({ path: imgMob, x: 7.05, y: 1.35, w: 2.6, h: 4.85, sizing: { type: "contain", w: 2.6, h: 4.85 } });
      slide.addText("Mobile (390px)", { x: 7.05, y: 6.32, w: 2.6, h: 0.32, align: "center", fontFace: "Calibri", fontSize: 11, bold: true, color: COLORS.DARK });
    }
    if (imgSide) {
      slide.addShape("roundRect", { x: 10.0, y: 1.2, w: 2.9, h: 5.6, fill: { color: COLORS.WHITE }, line: { color: COLORS.BORDER, pt: 1 }, rectRadius: 0.08 });
      slide.addImage({ path: imgSide, x: 10.15, y: 1.35, w: 2.6, h: 4.85, sizing: { type: "contain", w: 2.6, h: 4.85 } });
      slide.addText("Mobile Drawer Nav", { x: 10.15, y: 6.32, w: 2.6, h: 0.32, align: "center", fontFace: "Calibri", fontSize: 11, bold: true, color: COLORS.DARK });
    }
  }

  // SLIDE 15: KEAMANAN WEBSITE & PRIVASI DATA
  {
    const slide = pptx.addSlide();
    addHeaderBar(slide, "Keamanan Website & Standar Kualitas Enterprise", "Hasil audit keamanan menyeluruh & kesiapan kepatuhan data", 15);

    const secItems = [
      ["Strict Content Security Policy (CSP)", "script-src 'self' tanpa 'unsafe-inline', 0 inline onclick, & 0 inline script pada aplikasi utama."],
      ["Proteksi XSS & Sanitasi Penuh", "100% output ter-escape (escapeHtml), event delegation data-*, validasi URL https://, & prefix PDF aman."],
      ["Hardening Server & File Isolation", "Blokir path traversal, blokir .git & file internal (403), header nosniff, SAMEORIGIN, COOP, & Permissions-Policy."],
      ["Privasi Data Lokal & Backup Aman", "Biner CV disimpan di IndexedDB (bukan localStorage); ekspor CSV anti-formula injection; Restore JSON tervalidasi."],
      ["Siap Upgrade Cloud & UU PDP", "Arsitektur siap migrasi ke autentikasi server (Argon2/JWT), PostgreSQL, & S3 Signed URL (UU PDP No. 27/2022)."]
    ];

    secItems.forEach((item, i) => {
      const y = 1.25 + i * 1.12;
      slide.addShape("roundRect", { x: 0.45, y, w: 12.43, h: 0.96, fill: { color: COLORS.WHITE }, line: { color: COLORS.BORDER, pt: 1 }, rectRadius: 0.06 });
      slide.addShape("rect", { x: 0.45, y, w: 0.12, h: 0.96, fill: { color: COLORS.LIME } });
      slide.addText(item[0], { x: 0.78, y: y + 0.12, w: 11.8, h: 0.32, fontFace: "Calibri", fontSize: 13.5, bold: true, color: COLORS.DARK });
      slide.addText(item[1], { x: 0.78, y: y + 0.46, w: 11.8, h: 0.38, fontFace: "Calibri", fontSize: 11.5, color: COLORS.MUTED });
    });
  }

  // SLIDE 16: ARAH PENGEMBANGAN & PENUTUP
  {
    const slide = pptx.addSlide();
    slide.background = { color: COLORS.DARK };
    slide.addShape("rect", { x: 0, y: 0, w: 13.333, h: 0.16, fill: { color: COLORS.LIME } });

    slide.addText("Arah Pengembangan & Kolaborasi", {
      x: 0.85, y: 0.75, w: 11.6, h: 0.65,
      fontFace: "Calibri", fontSize: 30, bold: true, color: COLORS.WHITE
    });

    const phases = [
      { tag: "TAHAP 1 — AKTIF", title: "Personal & Solo Recruiter", desc: "Offline-First, zero biaya server, 100% privasi lokal, seluruh 12 modul ATS siap pakai harian & demo." },
      { tag: "TAHAP 2 — VPS + GDRIVE", title: "nextkerja.my.id (Tim & Agensi)", desc: "Database PostgreSQL penuh di VPS + File Storage CV privat di Google Drive API, login Multi-User RBAC, & Portal HR Klien." },
      { tag: "TAHAP 3 — ENTERPRISE", title: "Skala SaaS & Otomasi AI", desc: "Multi-tenant, AI CV Matching, WhatsApp Business API, Email SMTP, & Google Calendar Sync dua arah." }
    ];

    phases.forEach((p, i) => {
      const x = 0.85 + i * 3.95;
      slide.addShape("roundRect", {
        x, y: 1.85, w: 3.68, h: 3.55,
        fill: { color: COLORS.DARK_ALT }, line: { color: i === 0 ? COLORS.LIME : "334155", pt: 1.5 }, rectRadius: 0.1
      });
      slide.addText(p.tag, { x: x + 0.25, y: 2.12, w: 3.18, h: 0.32, fontFace: "Calibri", fontSize: 10.5, bold: true, color: COLORS.LIME });
      slide.addText(p.title, { x: x + 0.25, y: 2.52, w: 3.18, h: 0.48, fontFace: "Calibri", fontSize: 17, bold: true, color: COLORS.WHITE });
      slide.addText(p.desc, { x: x + 0.25, y: 3.12, w: 3.18, h: 1.9, fontFace: "Calibri", fontSize: 12.5, color: "CBD5E1" });
    });

    slide.addText("Siap untuk Demo Langsung & Kustomisasi Sesuai Kebutuhan Tim Anda", {
      x: 0.85, y: 5.95, w: 11.6, h: 0.45, align: "center",
      fontFace: "Calibri", fontSize: 17, bold: true, color: COLORS.LIME
    });
    slide.addText("Domain Resmi: https://nextkerja.my.id   •   Owner: AUL SuperAdmin", {
      x: 0.85, y: 6.48, w: 11.6, h: 0.38, align: "center",
      fontFace: "Calibri", fontSize: 12, color: "94A3B8"
    });
  }

  await pptx.writeFile({ fileName: PPTX_OUT });
  console.log("Generated PPTX:", PPTX_OUT);
}

function makeHeading(text, level = HeadingLevel.HEADING_1) {
  return new Paragraph({
    text,
    heading: level,
    spacing: { before: 260, after: 120 }
  });
}

function makePara(text, opts = {}) {
  return new Paragraph({
    children: [new TextRun({ text, size: opts.size || 22, bold: Boolean(opts.bold), italics: Boolean(opts.italic), color: opts.color || "1F2937" })],
    spacing: { after: 120 },
    alignment: opts.align
  });
}

function makeBullet(boldPrefix, rest) {
  return new Paragraph({
    bullet: { level: 0 },
    spacing: { after: 80 },
    children: [
      new TextRun({ text: boldPrefix, bold: true, size: 21, color: "111827" }),
      new TextRun({ text: rest, size: 21, color: "374151" })
    ]
  });
}

function makeImageBlock(filename, caption, widthPx = 560, heightPx = 350) {
  const p = shotPath(filename);
  if (!p) return [];
  const buf = fs.readFileSync(p);
  return [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 120, after: 60 },
      children: [new ImageRun({ data: buf, transformation: { width: widthPx, height: heightPx } })]
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 180 },
      children: [new TextRun({ text: caption, italics: true, size: 18, color: "6B7280" })]
    })
  ];
}

function makeSimpleTable(headers, rows) {
  const border = { style: BorderStyle.SINGLE, size: 4, color: "D1D5DB" };
  const borders = { top: border, bottom: border, left: border, right: border };
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        tableHeader: true,
        children: headers.map(h => new TableCell({
          borders,
          shading: { type: ShadingType.CLEAR, fill: "161922" },
          children: [new Paragraph({ children: [new TextRun({ text: h, bold: true, color: "CCF535", size: 20 })], spacing: { before: 80, after: 80 } })]
        }))
      }),
      ...rows.map(r => new TableRow({
        children: r.map(cell => new TableCell({
          borders,
          children: [new Paragraph({ children: [new TextRun({ text: cell, size: 20, color: "1F2937" })], spacing: { before: 60, after: 60 } })]
        }))
      }))
    ]
  });
}

async function generateDocx() {
  const children = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 400, after: 120 },
      children: [new TextRun({ text: "NEXTKERJA", bold: true, size: 56, color: "161922" })]
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 },
      children: [new TextRun({ text: "Dokumen Penjelasan Fitur, Arsitektur & Proposal Produk", bold: true, size: 28, color: "486000" })]
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 360 },
      children: [new TextRun({ text: "Enterprise Applicant Tracking System (ATS) & Resume Library — Versi 3.0\nMode Default: Personal SuperAdmin (AUL SuperAdmin) + Multi-User RBAC Ready\nDomain Resmi: https://nextkerja.my.id", size: 20, color: "5B6271" })]
    }),

    makeHeading("1. Ringkasan Eksekutif"),
    makePara("NextKerja adalah platform manajemen rekrutmen (Applicant Tracking System) dan pustaka resume terpadu yang dirancang untuk konsultan rekrutmen, headhunter independen, agensi staffing, dan tim HR perusahaan. Dibangun dengan arsitektur Offline-First, NextKerja berjalan cepat tanpa biaya server, menjaga privasi CV di perangkat pengguna, dan siap ditingkatkan ke arsitektur Cloud Multi-User B2B kapan saja."),

    makeHeading("2. Nilai Jual & Permasalahan yang Diselesaikan"),
    makeSimpleTable(
      ["Tantangan Rekrutmen", "Solusi NextKerja"],
      [
        ["CV tercecer di WhatsApp, email, & folder lokal", "Pustaka Resume Terpusat (12 kolom / Ringkas 5 kolom) + filter lanjutan 10+ parameter & pratinjau PDF di browser."],
        ["Rekomendasi ganda ke klien yang sama", "Mesin 6 Aturan Anti-Duplikasi otomatis memblokir konflik aktif & lintas konsultan dalam jendela 6 bulan."],
        ["Status seleksi sulit dipantau", "17 Kode Status dua digit + 8 Tab Pipeline + Papan Kanban Drag-and-Drop."],
        ["Administrasi CV, interview, & offer lambat", "Smart CV Parser offline, Kalender .ICS, Offer Letter E-Signature, Warranty 90 Hari, & Outreach WA/Email."]
      ]
    ),

    makeHeading("3. Penjelasan Fitur Lengkap Per Modul"),

    makeHeading("3.1 Pustaka Resume Enterprise (Resume Lib)", HeadingLevel.HEADING_2),
    makeBullet("Tabel 12 Kolom & Mode Ringkas: ", "Menampilkan data kandidat lengkap dengan tombol 1-klik Ringkas (5 kolom inti) agar pas di layar tanpa scroll horizontal."),
    makeBullet("Pencarian & Filter Lanjutan (RL-06): ", "Pencarian debounced 200ms, 8 tab pipeline, filter usia, pendidikan, bahasa, masa kerja, perusahaan, posisi, konsultan, dan rentang tanggal."),
    makeBullet("Batch Operations & Dual Theme: ", "Seleksi massal (Recommend, Tag, Archive), Light/Dark Mode WCAG AA+, dan dwibahasa Indonesia/English instan."),
    ...makeImageBlock("01-resume-lib-desktop-light.png", "Gambar 1: Tampilan Desktop Pustaka Resume (Resume Lib) — Mode Pribadi AUL SuperAdmin"),
    ...makeImageBlock("02-resume-lib-desktop-dark.png", "Gambar 2: Tampilan Dark Mode WCAG AA+"),

    makeHeading("3.2 Papan Kanban Visual & Detail Profil Kandidat", HeadingLevel.HEADING_2),
    makeBullet("Kanban Drag-and-Drop: ", "Pindahkan kandidat lintas 7 tahapan rekrutmen secara visual dengan guard anti-downgrade."),
    makeBullet("Profil 4 Sub-Tab & Multi-Versi CV: ", "Ringkasan kontak, editor inline pengalaman & pendidikan, pratinjau CV PDF dari IndexedDB, dan linimasa aktivitas."),
    ...makeImageBlock("04-kanban-board.png", "Gambar 3: Papan Kanban Visual lintas 7 tahapan pipeline"),
    ...makeImageBlock("05-candidate-profile-modal.png", "Gambar 4: Modal Detail Profil Kandidat & Riwayat Rekomendasi"),

    makeHeading("3.3 Smart CV Upload & Auto-Fill Parser", HeadingLevel.HEADING_2),
    makeBullet("Dukungan Multi-Format Offline: ", "Membaca .PDF, .DOCX, .DOC, .TXT, .MD, dan .RTF langsung di browser tanpa kirim file ke server eksternal."),
    makeBullet("Ekstraksi Berbasis Seksi: ", "Mengenali nama, email, HP/WA, jenjang pendidikan (D3–S3 + status kelulusan), total pengalaman, dan keahlian otomatis."),
    ...makeImageBlock("06-add-candidate-cv-parser.png", "Gambar 5: Modal Tambah Kandidat dengan Smart CV Parser"),

    makeHeading("3.4 Perusahaan Klien, Career Portal & Kalender Wawancara", HeadingLevel.HEADING_2),
    makeBullet("Career Portal & Job Orders: ", "Kelola perusahaan mitra, buat/edit/tutup lowongan kerja (+ Post Job Order), dan terima lamaran mandiri langsung masuk Status 0."),
    makeBullet("Kalender Wawancara & .ICS: ", "Tampilan Google Calendar Bulanan & Agenda, tautan Meet/Zoom tervalidasi, serta ekspor file .ics standar RFC-5545."),
    ...makeImageBlock("07-career-portal-jobs.png", "Gambar 6: Portal Lowongan Kerja Klien (Career Portal)"),
    ...makeImageBlock("09-interview-calendar.png", "Gambar 7: Kalender Wawancara Bulanan & Agenda"),

    makeHeading("3.5 Offer Letter E-Signature, Garansi 90 Hari & Analitik", HeadingLevel.HEADING_2),
    makeBullet("Offer Letter & E-Sign (Kode 30 → 31): ", "Surat penawaran kerja resmi siap cetak/PDF, tanda tangan digital, dan penutupan otomatis rekomendasi paralel (Kode 90)."),
    makeBullet("Garansi 90 Hari & Fee Tracker: ", "Estimasi komisi agensi (default 18%), jatuh tempo masa probation 90 hari, dan status penagihan invoice."),
    makeBullet("Data Analysis & Audit Log: ", "Grafik Funnel Konversi, Monthly Talent Inflow, rincian alasan gagal, ekspor CSV aman, dan jejak Audit Log."),
    ...makeImageBlock("10-offer-letter-esign.png", "Gambar 8: Generator Offer Letter Resmi & Tanda Tangan Digital"),
    ...makeImageBlock("12-data-analysis-funnel.png", "Gambar 9: Dashboard Analitik Funnel & Distribusi Klien"),

    makeHeading("4. Mode Penggunaan: Pribadi SuperAdmin vs Multi-User RBAC"),
    makePara("NextKerja dirancang fleksibel: langsung berjalan dalam Mode Pribadi (1 akun AUL SuperAdmin) yang bersih tanpa distraksi untuk pemakaian sendiri, namun menyediakan sakelar 1-klik di menu Pengaturan untuk mengaktifkan Mode Multi-User RBAC (SuperAdmin, Team Manager, Consultant, Client HR Portal) saat dibutuhkan untuk tim atau demo klien."),
    ...makeImageBlock("13-settings-personal-mode.png", "Gambar 10: Pengaturan Mode Pribadi SuperAdmin"),
    ...makeImageBlock("14-settings-multiuser-rbac.png", "Gambar 11: Mode Multi-User RBAC Aktif (Role Switcher & 4 Peran)"),

    makeHeading("5. Tampilan Responsif (Desktop, Tablet & Mobile)"),
    makePara("Seluruh antarmuka telah diaudit pada ukuran layar Desktop (1440px), Tablet/Android DeX (1024px), dan Mobile (390px) dengan hasil 0 horizontal overflow dan navigasi ramah sentuhan."),
    ...makeImageBlock("17-tablet-resume-lib.png", "Gambar 12: Tampilan Responsif Tablet (1024px)", 480, 360),
    ...makeImageBlock("18-mobile-resume-lib.png", "Gambar 13: Tampilan Responsif Mobile (390px)", 240, 520),

    makeHeading("6. Keamanan Website & Arah Pengembangan"),
    makeSimpleTable(
      ["Aspek Keamanan & Arsitektur", "Status Implementasi Terverifikasi"],
      [
        ["Content Security Policy (CSP)", "Strict CSP aktif (script-src 'self' tanpa 'unsafe-inline'), 0 inline onclick, 0 inline script."],
        ["Proteksi XSS & Sanitasi", "escapeHtml() pada seluruh output dinamis, event delegation data-*, validasi URL https://, & penetralan formula CSV."],
        ["Hardening Server Lokal", "Bind 127.0.0.1, proteksi path traversal, blokir .git & file internal (403), header nosniff, SAMEORIGIN, COOP, Permissions-Policy."],
        ["Privasi CV & Backup", "Biner CV di IndexedDB lokal, backup/restore JSON tervalidasi skema (maks 15 MB)."],
        ["Roadmap VPS + Google Drive", "Siap ditingkatkan ke https://nextkerja.my.id dengan Database PostgreSQL penuh di VPS, Auth server (Argon2/JWT), & File Storage CV privat via Google Drive API (UU PDP No. 27/2022)."]
      ]
    )
  ];

  const doc = new Document({
    creator: "AUL SuperAdmin (NextKerja)",
    title: "NextKerja — Dokumen Penjelasan Fitur & Proposal Produk",
    description: "Panduan lengkap fitur, alur kerja, keamanan, dan arah pengembangan NextKerja ATS.",
    sections: [{ children }]
  });

  const buffer = await Packer.toBuffer(doc);
  fs.writeFileSync(DOCX_OUT, buffer);
  console.log("Generated DOCX:", DOCX_OUT, `(${(buffer.length / 1024).toFixed(1)} KB)`);
}

(async () => {
  await generatePptx();
  await generateDocx();
})().catch(err => {
  console.error(err);
  process.exit(1);
});
